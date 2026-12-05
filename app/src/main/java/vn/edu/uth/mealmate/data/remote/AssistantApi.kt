package vn.edu.uth.mealmate.data.remote

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path

/**
 * Trợ lý AI (Gemini). Mọi trường của DTO đều nullable + có giá trị mặc định để Gson không làm app
 * crash khi server thiếu trường hoặc thêm loại thẻ mới.
 */
interface AssistantApi {
    @GET("assistant/status")
    suspend fun status(): AssistantStatusDto

    @POST("assistant/chat")
    suspend fun chat(@Body body: AssistantChatRequest): AssistantReplyDto

    @POST("assistant/actions/{id}")
    suspend fun runAction(@Path("id") id: String, @Body body: AssistantActionRequest): AssistantReplyDto

    @DELETE("assistant/conversations/{id}")
    suspend fun reset(@Path("id") id: String): Response<Unit>

    companion object {
        val instance: AssistantApi by lazy { ApiClient.retrofit.create(AssistantApi::class.java) }
    }
}

data class AssistantStatusDto(val enabled: Boolean? = null)

/** Trạng thái phía app gửi kèm để trợ lý biết đang xem gì. */
data class AssistantClientState(
    val page: String? = null,
    val activePlanId: String? = null,
    val favorites: List<String> = emptyList(),
)

data class AssistantChatRequest(
    val message: String,
    val conversationId: String? = null,
    val client: AssistantClientState = AssistantClientState(),
)

data class AssistantActionRequest(val client: AssistantClientState = AssistantClientState())

data class AssistantReplyDto(
    val conversationId: String? = null,
    val reply: String? = null,
    val actions: List<AssistantActionDto>? = null,
    val changed: List<String>? = null,
    val clientActions: List<AssistantClientActionDto>? = null,
    val cards: List<AssistantCardDto>? = null,
)

/** Thao tác trợ lý đã làm (tạo thực đơn, đánh dấu đã mua…). */
data class AssistantActionDto(
    val tool: String? = null,
    val label: String? = null,
    val ok: Boolean? = null,
    val error: String? = null,
)

/** Việc phía app cần làm: loại activePlan (planId), favorite (recipeId, favorite), navigate (path). */
data class AssistantClientActionDto(
    val type: String? = null,
    val planId: String? = null,
    val recipeId: String? = null,
    val favorite: Boolean? = null,
    val path: String? = null,
)

/**
 * Thẻ của trợ lý. Gộp mọi loại thẻ vào một lớp (phân biệt bằng [type]):
 * meal_options, choices, ask_household. Loại lạ thì giao diện bỏ qua.
 */
data class AssistantCardDto(
    val type: String? = null,
    val title: String? = null,
    val question: String? = null,
    val note: String? = null,
    val disclaimer: String? = null,
    val advice: List<AssistantAdviceDto>? = null,
    val options: List<AssistantOptionDto>? = null,
    val buttons: List<AssistantButtonDto>? = null,
    // ask_household
    val reason: String? = null,
    val context: String? = null,
)

data class AssistantAdviceDto(val label: String? = null, val advice: String? = null)

/**
 * Với meal_options: một phương án mâm (label, recipes, purchaseCost, warnings, buttons…).
 * Với ask_household: một tình trạng sức khỏe (code, label).
 */
data class AssistantOptionDto(
    val code: String? = null,
    val label: String? = null,
    val recipes: List<AssistantRecipeDto>? = null,
    val purchaseCost: Double? = null,
    val kcal: Double? = null,
    val protein: Double? = null,
    val vegGrams: Double? = null,
    val minutes: Double? = null,
    val shoppingCount: Int? = null,
    val tripsCount: Int? = null,
    val sampleDishes: List<String>? = null,
    val warnings: List<AssistantWarningDto>? = null,
    val buttons: List<AssistantButtonDto>? = null,
)

data class AssistantRecipeDto(val id: String? = null, val name: String? = null, val role: String? = null)

/** type: warn (cam), good (xanh), info (xám). */
data class AssistantWarningDto(val type: String? = null, val text: String? = null)

/** Nút trên thẻ: actionId (chạy thao tác), navigate (mở màn), dismiss (bỏ qua), reply (ask_household). */
data class AssistantButtonDto(
    val label: String? = null,
    val primary: Boolean? = null,
    val actionId: String? = null,
    val navigate: String? = null,
    val dismiss: Boolean? = null,
    val reply: String? = null,
)
