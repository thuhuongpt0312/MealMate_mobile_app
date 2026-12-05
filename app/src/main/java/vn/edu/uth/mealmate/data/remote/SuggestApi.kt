package vn.edu.uth.mealmate.data.remote

import retrofit2.http.Body
import retrofit2.http.POST

/**
 * Gợi ý mâm cơm từ tủ bếp (POST me/meal-suggestions) và chọn nhanh 1 bữa (POST meal-plans/choose).
 * Mọi trường khai báo nullable vì Gson không áp giá trị mặc định của Kotlin: thiếu trường thì bỏ qua, không crash.
 */
interface SuggestApi {
    @POST("me/meal-suggestions")
    suspend fun suggestMeals(@Body body: SuggestRequest): SuggestResponse

    @POST("meal-plans/choose")
    suspend fun chooseMeal(@Body body: ChooseMealRequest): ChooseMealResponse

    companion object {
        val instance: SuggestApi by lazy { ApiClient.retrofit.create(SuggestApi::class.java) }
    }
}

data class SuggestRequest(
    val slot: String,
    val servings: Int,
    val limit: Int = 3,
    /** Ngân sách cho cả bữa (đồng), null = không giới hạn. */
    val budget: Long? = null,
)

data class SuggestResponse(
    val hasBasicSeasonings: Boolean? = null,
    val items: List<SuggestionDto>? = null,
)

data class SuggestionDto(
    val label: String? = null,
    val warnings: List<SuggestionWarningDto>? = null,
    val dishes: List<String>? = null,
    val recipes: List<SuggestionRecipeDto>? = null,
    val purchaseCost: Long? = null,
    val ready: Boolean? = null,
    val toBuy: List<SuggestionBuyDto>? = null,
    val kcal: Int? = null,
    val minutes: Int? = null,
)

data class SuggestionWarningDto(
    /** "warn" | "good" | "info" */
    val type: String? = null,
    val text: String? = null,
)

data class SuggestionRecipeDto(
    val id: String? = null,
    val name: String? = null,
    /** "RICE" cho cơm, còn lại là món chính/phụ. */
    val role: String? = null,
    val imageUrl: String? = null,
    val minutes: Int? = null,
)

data class SuggestionBuyDto(
    val name: String? = null,
    val amount: Double? = null,
    val unit: String? = null,
    val cost: Long? = null,
)

data class ChooseMealRequest(
    val slot: String,
    val dishes: List<String>,
    val servings: Int,
)

data class ChosenPlanRefDto(val id: String? = null)

data class ChooseMealResponse(
    val plan: ChosenPlanRefDto? = null,
    val toBuy: List<SuggestionBuyDto>? = null,
)
