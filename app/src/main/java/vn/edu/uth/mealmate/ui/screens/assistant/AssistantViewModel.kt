package vn.edu.uth.mealmate.ui.screens.assistant

import androidx.lifecycle.ViewModel
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.URLDecoder
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import org.json.JSONObject
import retrofit2.HttpException
import vn.edu.uth.mealmate.data.local.FavoritesStore
import vn.edu.uth.mealmate.data.remote.ApiClient
import vn.edu.uth.mealmate.data.remote.AssistantActionRequest
import vn.edu.uth.mealmate.data.remote.AssistantApi
import vn.edu.uth.mealmate.data.remote.AssistantButtonDto
import vn.edu.uth.mealmate.data.remote.AssistantCardDto
import vn.edu.uth.mealmate.data.remote.AssistantChatRequest
import vn.edu.uth.mealmate.data.remote.AssistantClientState
import vn.edu.uth.mealmate.data.remote.AssistantReplyDto
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.data.session.SessionManager
import vn.edu.uth.mealmate.navigation.Routes

enum class ChatRole { USER, BOT }

/** Một thao tác trợ lý đã làm (hiện dưới câu trả lời: dấu tick hoặc dấu x kèm lỗi). */
data class ChatStep(val label: String, val ok: Boolean, val error: String? = null)

/** Một thẻ trên màn chat kèm trạng thái chọn/bấm (chỉ sống trong bộ nhớ). */
data class CardUi(
    val id: Long,
    val dto: AssistantCardDto,
    val chosenActionId: String? = null,
    val runningActionId: String? = null,
    val dismissed: Boolean = false,
    val error: String? = null,
    // ask_household
    val selectedCodes: Set<String> = emptySet(),
    val otherText: String = "",
    val answered: Boolean = false,
)

data class ChatMessage(
    val id: Long,
    val role: ChatRole,
    val text: String,
    val isError: Boolean = false,
    val steps: List<ChatStep> = emptyList(),
    val cards: List<CardUi> = emptyList(),
)

data class AssistantUiState(
    val messages: List<ChatMessage> = emptyList(),
    val busy: Boolean = false,
    /** null = chưa biết; false = server chưa cấu hình trợ lý. */
    val enabled: Boolean? = null,
    val conversationId: String? = null,
)

/**
 * Hội thoại với trợ lý, sống cùng tiến trình app (không mất khi rời màn rồi quay lại, giống bản web)
 * và tự xóa khi đổi tài khoản.
 */
internal object AssistantChat {
    private const val MAX_MESSAGES = 60
    private const val CARD_REPLY_PREFIX = "[Trả lời thẻ] "

    private val api: AssistantApi get() = AssistantApi.instance
    private val repository: MealMateRepository get() = MealMateRepository.instance

    private val _state = MutableStateFlow(AssistantUiState())
    val state: StateFlow<AssistantUiState> = _state.asStateFlow()

    /** Đường dẫn route Android màn cần mở theo yêu cầu của trợ lý. */
    private val _navigation = MutableSharedFlow<String>(extraBufferCapacity = 0)
    val navigation: SharedFlow<String> = _navigation.asSharedFlow()

    private val ids = java.util.concurrent.atomic.AtomicLong(1)
    private var lastUserId: String? = SessionManager.userId.value

    init {
        repository.appScope.launch {
            SessionManager.userId.collect { id ->
                if (id != lastUserId) {
                    lastUserId = id
                    // Đổi tài khoản trên cùng máy → không lộ hội thoại của người trước
                    _state.update { AssistantUiState(enabled = it.enabled) }
                }
            }
        }
    }

    private fun newId() = ids.getAndIncrement()

    private fun clientState() = AssistantClientState(
        page = "/assistant",
        activePlanId = repository.activePlanId.value,
        favorites = FavoritesStore.ids.value.take(200),
    )

    fun checkStatus() {
        if (_state.value.enabled != null) return
        repository.appScope.launch {
            val enabled = try {
                api.status().enabled != false
            } catch (e: CancellationException) {
                throw e
            } catch (_: Throwable) {
                true // để server trả lỗi cụ thể khi gửi
            }
            _state.update { it.copy(enabled = enabled) }
        }
    }

    fun send(message: String, display: String = message) {
        val text = message.trim()
        if (text.isEmpty()) return
        var accepted = false
        _state.update {
            accepted = !it.busy && it.enabled != false
            if (!accepted) it
            else it.copy(
                busy = true,
                messages = (it.messages + ChatMessage(newId(), ChatRole.USER, display.trim())).takeLast(MAX_MESSAGES),
            )
        }
        if (!accepted) return
        val conversationId = _state.value.conversationId
        repository.appScope.launch {
            try {
                val reply = api.chat(AssistantChatRequest(text, conversationId, clientState()))
                _state.update { it.copy(conversationId = reply.conversationId ?: it.conversationId) }
                appendBotReply(reply)
                applyClientActions(reply)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Throwable) {
                appendError(e)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    /** Bấm nút có actionId trên thẻ: server chạy ngay thao tác đã gắn, không gọi lại Gemini. */
    fun runCardAction(cardId: Long, button: AssistantButtonDto) {
        val actionId = button.actionId ?: return
        val card = findCard(cardId) ?: return
        if (_state.value.busy || card.runningActionId != null || card.chosenActionId != null || card.dismissed) return
        updateCard(cardId) { it.copy(runningActionId = actionId, error = null) }
        repository.appScope.launch {
            try {
                val reply = api.runAction(actionId, AssistantActionRequest(clientState()))
                updateCard(cardId) { it.copy(chosenActionId = actionId, runningActionId = null) }
                appendBotReply(reply)
                applyClientActions(reply)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Throwable) {
                val info = describeError(e)
                // 409 = đã chọn ở nơi khác, 404 = nút hết hạn → bỏ thẻ này
                updateCard(cardId) {
                    it.copy(
                        runningActionId = null,
                        error = info.message.takeIf { _ -> info.status != 401 },
                        dismissed = it.dismissed || info.status == 409 || info.status == 404,
                    )
                }
            }
        }
    }

    fun dismissCard(cardId: Long) = updateCard(cardId) { it.copy(dismissed = true) }

    fun toggleHealth(cardId: Long, code: String) = updateCard(cardId) { card ->
        if (card.answered) return@updateCard card
        val selected = card.selectedCodes
        val next = when {
            code == NONE_CODE -> if (code in selected) emptySet() else setOf(NONE_CODE)
            code in selected -> selected - code
            else -> (selected - NONE_CODE) + code
        }
        card.copy(selectedCodes = next, otherText = if (code == NONE_CODE && NONE_CODE in next) "" else card.otherText)
    }

    fun setOtherText(cardId: Long, text: String) = updateCard(cardId) { if (it.answered) it else it.copy(otherText = text.take(80)) }

    /** Bấm nút của thẻ ask_household: gửi lại một tin chat đúng mẫu. */
    fun answerHousehold(cardId: Long, button: AssistantButtonDto) {
        val card = findCard(cardId) ?: return
        if (_state.value.busy || card.answered) return
        val isSkip = button.reply == "skip"
        val options = card.dto.options.orEmpty()
        val health = if (isSkip) {
            "(bỏ qua)"
        } else {
            options
                .filter { it.code != null && it.code in card.selectedCodes }
                .mapNotNull { it.label }
                .ifEmpty { listOf("(chưa chọn)") }
                .joinToString(", ")
        }
        val other = if (isSkip) "(trống)" else card.otherText.replace(Regex("[\\r\\n\\[\\]]+"), " ").trim().take(80).ifEmpty { "(trống)" }
        val save = when (button.reply) {
            "once" -> "chỉ lần này"
            "save" -> "lưu luôn"
            "skip" -> "bỏ qua"
            else -> button.label.orEmpty().lowercase()
        }
        val body = "Sức khỏe: $health · Khác: $other · Lưu: $save"
        updateCard(cardId) { it.copy(answered = true) }
        send(CARD_REPLY_PREFIX + body, display = body)
    }

    /** "Cuộc trò chuyện mới": xóa hội thoại ở máy và ở server. */
    fun newConversation() {
        val old = _state.value.conversationId
        if (_state.value.busy) return
        _state.update { AssistantUiState(enabled = it.enabled) }
        if (old != null) {
            repository.appScope.launch { runCatching { api.reset(old) } }
        }
    }

    // ---------- Nội bộ ----------

    private fun findCard(cardId: Long): CardUi? =
        _state.value.messages.asSequence().flatMap { it.cards }.firstOrNull { it.id == cardId }

    private fun updateCard(cardId: Long, transform: (CardUi) -> CardUi) {
        _state.update { st ->
            st.copy(messages = st.messages.map { m ->
                if (m.cards.none { it.id == cardId }) m
                else m.copy(cards = m.cards.map { if (it.id == cardId) transform(it) else it })
            })
        }
    }

    private fun appendBotReply(reply: AssistantReplyDto) {
        val steps = reply.actions.orEmpty().mapNotNull { a ->
            val label = a.label?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
            ChatStep(label, a.ok != false, a.error)
        }
        val cards = reply.cards.orEmpty().filter { it.type in SUPPORTED_CARDS }.map { CardUi(newId(), it) }
        val text = reply.reply.orEmpty().trim().ifEmpty { if (steps.isEmpty() && cards.isEmpty()) "Xong rồi nhé." else "" }
        _state.update {
            it.copy(messages = (it.messages + ChatMessage(newId(), ChatRole.BOT, text, steps = steps, cards = cards)).takeLast(MAX_MESSAGES))
        }
    }

    private fun appendError(e: Throwable) {
        val info = describeError(e)
        if (info.status == 401) return // phiên hết hạn: app tự đưa về đăng nhập
        _state.update {
            it.copy(
                enabled = if (info.notConfigured) false else it.enabled,
                messages = (it.messages + ChatMessage(newId(), ChatRole.BOT, info.message, isError = true, steps = info.steps)).takeLast(MAX_MESSAGES),
            )
        }
        if (info.changed) bumpData()
    }

    /** Việc phía app mà trợ lý yêu cầu: đổi thực đơn đang xem, yêu thích, mở màn. */
    private fun applyClientActions(reply: AssistantReplyDto) {
        var route: String? = null
        var refresh = !reply.changed.isNullOrEmpty()
        for (a in reply.clientActions.orEmpty()) {
            when (a.type) {
                "activePlan" -> a.planId?.let { repository.selectPlan(it); refresh = false }
                "favorite" -> {
                    val id = a.recipeId
                    if (id != null && a.favorite != null && FavoritesStore.isFavorite(id) != a.favorite) FavoritesStore.toggle(id)
                }
                "navigate" -> assistantRouteFor(a.path)?.let { route = it }
            }
        }
        if (route != null && _navigation.subscriptionCount.value > 0) _navigation.tryEmit(route!!) else if (refresh) bumpData()
    }

    /** Báo các màn đang giữ dữ liệu thực đơn tải lại. */
    private fun bumpData() = repository.selectPlan(repository.activePlanId.value)

    private data class ErrorInfo(
        val message: String,
        val status: Int? = null,
        val notConfigured: Boolean = false,
        val steps: List<ChatStep> = emptyList(),
        val changed: Boolean = false,
    )

    private fun describeError(e: Throwable): ErrorInfo = when (e) {
        is HttpException -> {
            val status = e.code()
            val json = runCatching {
                e.response()?.errorBody()?.string()?.takeIf { it.isNotBlank() }?.let(::JSONObject)
            }.getOrNull()
            val code = json?.optString("code").orEmpty()
            val serverMessage = json?.optString("error")?.takeIf { it.isNotBlank() }
            val details = json?.optJSONObject("details")
            val steps = buildList {
                val arr = details?.optJSONArray("actions")
                if (arr != null) for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val label = o.optString("label").takeIf { it.isNotBlank() } ?: continue
                    add(ChatStep(label, o.optBoolean("ok", true), o.optString("error").takeIf { it.isNotBlank() }))
                }
            }
            val changed = (details?.optJSONArray("changed")?.length() ?: 0) > 0
            when {
                code == ApiClient.CODE_MAINTENANCE -> ErrorInfo(serverMessage ?: "Hệ thống đang bảo trì, bạn thử lại sau nhé.", status, steps = steps, changed = changed)
                status == 503 -> ErrorInfo("Trợ lý AI chưa được cấu hình trên máy chủ nên mình chưa trả lời được.", status, notConfigured = true)
                status == 429 -> ErrorInfo(serverMessage ?: "Bạn nhắn hơi nhiều, nghỉ vài phút rồi thử lại nhé.", status)
                status == 401 -> ErrorInfo(ApiClient.MSG_SESSION_EXPIRED, status)
                else -> ErrorInfo(serverMessage ?: "Có lỗi xảy ra (mã $status), bạn thử lại nhé.", status, steps = steps, changed = changed)
            }
        }
        is SocketTimeoutException -> ErrorInfo("Trợ lý trả lời hơi lâu. Bạn thử lại nhé.")
        is IOException -> ErrorInfo("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại nhé.")
        else -> ErrorInfo("Có lỗi xảy ra, bạn thử lại nhé.")
    }

    const val NONE_CODE = "NONE"
    private val SUPPORTED_CARDS = setOf("meal_options", "plan_options", "choices", "ask_household")
}

class AssistantViewModel : ViewModel() {
    val state: StateFlow<AssistantUiState> = AssistantChat.state
    val navigation: SharedFlow<String> = AssistantChat.navigation

    init {
        AssistantChat.checkStatus()
    }

    fun send(text: String) = AssistantChat.send(text)
    fun runCardAction(cardId: Long, button: AssistantButtonDto) = AssistantChat.runCardAction(cardId, button)
    fun dismissCard(cardId: Long) = AssistantChat.dismissCard(cardId)
    fun toggleHealth(cardId: Long, code: String) = AssistantChat.toggleHealth(cardId, code)
    fun setOtherText(cardId: Long, text: String) = AssistantChat.setOtherText(cardId, text)
    fun answerHousehold(cardId: Long, button: AssistantButtonDto) = AssistantChat.answerHousehold(cardId, button)
    fun newConversation() = AssistantChat.newConversation()
}

/**
 * Đổi đường dẫn của bản web (/plan, /meal/ID?servings=4…) sang route Android.
 * Không khớp màn nào thì trả null (bỏ qua).
 */
internal fun assistantRouteFor(path: String?): String? {
    val raw = path?.trim().orEmpty()
    if (!raw.startsWith("/")) return null
    val pathPart = raw.substringBefore('?').trimEnd('/')
    val params = raw.substringAfter('?', "").split('&')
        .filter { it.contains('=') }
        .associate { it.substringBefore('=') to decode(it.substringAfter('=')) }
    return when {
        pathPart == "/home" -> Routes.HOME
        pathPart == "/plan" -> Routes.MEAL_PLAN
        pathPart == "/shopping" -> Routes.SHOPPING
        pathPart == "/pantry" -> Routes.PANTRY
        pathPart == "/nutrition" -> Routes.NUTRITION
        pathPart == "/favorites" -> Routes.FAVORITES
        pathPart == "/history" -> Routes.HISTORY
        pathPart == "/cost-stats" -> Routes.COST_STATS
        pathPart == "/profile" -> Routes.PROFILE
        pathPart == "/create-plan" -> Routes.CREATE_PLAN
        pathPart == "/notifications" -> Routes.NOTIFICATIONS
        pathPart == "/notification-settings" -> Routes.NOTIFICATION_SETTINGS
        pathPart == "/setup" -> Routes.setup(edit = params["edit"] == "1" || params["edit"] == "true")
        pathPart.startsWith("/meal/") -> {
            val id = decode(pathPart.removePrefix("/meal/"))
            if (id.isBlank() || id.contains('/')) null else Routes.mealDetail(id, params["servings"]?.toIntOrNull() ?: 0)
        }
        else -> null
    }
}

private fun decode(s: String): String = runCatching { URLDecoder.decode(s, "UTF-8") }.getOrDefault(s)
