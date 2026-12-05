package vn.edu.uth.mealmate.ui.screens.notifications

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.local.NotificationPrefsStore
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.remote.ShoppingListDto
import vn.edu.uth.mealmate.data.remote.UserNotificationDto
import vn.edu.uth.mealmate.data.remote.effectiveSlots
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.data.session.SessionManager
import vn.edu.uth.mealmate.domain.mealSlotForHour
import vn.edu.uth.mealmate.util.budgetPercent
import vn.edu.uth.mealmate.util.formatCreatedDate
import vn.edu.uth.mealmate.util.formatVnd
import vn.edu.uth.mealmate.util.parseApiDate

enum class NotificationKind(val filterLabel: String) {
    MEAL("Bữa ăn"),
    SHOPPING("Mua sắm"),
    BUDGET("Ngân sách"),
    ADMIN("Hệ thống"),
}

data class NotificationItem(
    val id: String,
    val kind: NotificationKind,
    val title: String,
    val body: String,
    val time: String,
    val unread: Boolean,
)

data class NotificationsUiState(
    val loading: Boolean = true,
    val items: List<NotificationItem> = emptyList(),
    val error: String? = null,
)

/**
 * S13 · Thông báo gồm (a) thông báo admin từ GET /api/me/notifications và
 * (b) thông báo tính từ dữ liệu thật: ngân sách, số món chưa mua, bữa tiếp theo hôm nay.
 */
class NotificationsViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow(NotificationsUiState())
    val uiState: StateFlow<NotificationsUiState> = _uiState.asStateFlow()

    private var loadJob: Job? = null

    init {
        load()
    }

    fun load() {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            _uiState.update { it.copy(loading = true, error = null) }
            val meRes = repository.getMe()
            val userId = meRes.getOrNull()?.id ?: SessionManager.userId.value
            val settings = NotificationPrefsStore.load(userId)
            val read = NotificationPrefsStore.readIds(userId)

            val adminDef = async { repository.getMyNotifications() }
            val planRes = repository.getActivePlan()
            val plan = planRes.getOrNull()
            val shopping = plan?.let { repository.getShoppingList(it.id).getOrNull() }
            val adminRes = adminDef.await()

            val items = mutableListOf<NotificationItem>()
            if (plan != null) {
                if (settings.budgetAlertOn) budgetItem(plan, settings.budgetThreshold)?.let { items += it }
                if (settings.marketReminderOn) shoppingItem(plan, shopping)?.let { items += it }
                if (settings.mealReminderOn) mealItem(plan)?.let { items += it }
            }
            adminRes.getOrNull().orEmpty().forEach { n -> items += adminItem(n) }

            val firstError = (planRes.exceptionOrNull() ?: adminRes.exceptionOrNull() ?: meRes.exceptionOrNull())?.message
            _uiState.value = NotificationsUiState(
                loading = false,
                items = items.map { it.copy(unread = it.id !in read) },
                error = if (items.isEmpty()) firstError else null,
            )
        }
    }

    /** Lưu id của mọi thông báo đang hiển thị vào danh sách đã đọc. */
    fun markAllRead() {
        val ids = _uiState.value.items.map { it.id }
        NotificationPrefsStore.markRead(SessionManager.userId.value, ids)
        _uiState.update { st -> st.copy(items = st.items.map { it.copy(unread = false) }) }
    }

    private fun budgetItem(plan: MealPlanDto, threshold: Int): NotificationItem? {
        val budget = plan.budget ?: return null
        if (budget <= 0) return null
        val percent = budgetPercent(plan.totalCost, budget)
        if (percent < threshold && plan.totalCost <= budget) return null
        val body = if (plan.totalCost > budget) {
            "Thực đơn đang xem vượt ngân sách ${formatVnd(plan.totalCost - budget)} " +
                "($percent%: ${formatVnd(plan.totalCost)}/${formatVnd(budget)})."
        } else {
            "Thực đơn đang xem đã dùng $percent% ngân sách (${formatVnd(plan.totalCost)}/${formatVnd(budget)})."
        }
        return NotificationItem("budget:${plan.id}", NotificationKind.BUDGET, "Cảnh báo ngân sách", body, "Hôm nay", true)
    }

    private fun shoppingItem(plan: MealPlanDto, list: ShoppingListDto?): NotificationItem? {
        val left = list?.items?.count { !it.bought } ?: return null
        if (left == 0) return null
        return NotificationItem(
            id = "shopping:${plan.id}:$left",
            kind = NotificationKind.SHOPPING,
            title = "Nhắc đi chợ",
            body = "Bạn còn $left món chưa mua cho thực đơn này.",
            time = "Hôm nay",
            unread = true,
        )
    }

    private fun mealItem(plan: MealPlanDto): NotificationItem? {
        val today = LocalDate.now()
        val day = plan.days.find { parseApiDate(it.date) == today } ?: return null
        val recipes = plan.recipes.orEmpty()
        val slots = day.effectiveSlots(recipes)
        val currentSlot = mealSlotForHour(LocalTime.now().hour).name
        val (slotKey, dishIds) = slots.find { it.first == currentSlot } ?: slots.firstOrNull() ?: return null
        val dishRecipes = dishIds.mapNotNull { recipes[it] }
        val meal = dishRecipes.firstOrNull { it.role != "RICE" } ?: dishRecipes.firstOrNull() ?: return null
        val slotLabel = MealSlot.entries.find { it.name == slotKey }?.label ?: "Bữa ăn"
        return NotificationItem(
            id = "meal:$today:${meal.id}",
            kind = NotificationKind.MEAL,
            title = "Bữa tiếp theo hôm nay",
            body = "$slotLabel: ${meal.name} · ${meal.minutes} phút để nấu.",
            time = "Hôm nay",
            unread = true,
        )
    }

    private fun adminItem(n: UserNotificationDto) = NotificationItem(
        id = "admin:${n.id}",
        kind = NotificationKind.ADMIN,
        title = n.title,
        body = n.body,
        time = formatCreatedDate(n.sentAt) ?: "",
        unread = true,
    )
}
