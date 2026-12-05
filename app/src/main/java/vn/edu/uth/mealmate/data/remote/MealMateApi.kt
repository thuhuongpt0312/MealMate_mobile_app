package vn.edu.uth.mealmate.data.remote

import retrofit2.http.*
import vn.edu.uth.mealmate.data.model.MealSlot

data class LoginRequest(val email: String, val password: String)
data class RegisterRequest(val name: String, val email: String, val password: String)
data class UserDto(val id: String, val name: String, val email: String, val role: String, val status: String)
data class AuthResponse(val user: UserDto, val token: String, val expiresAt: String)
data class MeResponse(val user: UserDto)

data class PreferencesDto(
    val servings: Int,
    val goal: String,
    val weeklyBudget: Long,
    val tastes: List<String>,
    val avoid: List<String>,
    /**
     * Tình trạng sức khỏe trong nhà (mã như GET me/health-conditions). Khi lưu luôn gửi trường này;
     * backend cũ không có thì đọc về null. Các trường mealSlots, maxMinutes, hasBasicSeasonings của server
     * không đụng tới: PUT chỉ ghi đè trường được gửi.
     */
    val healthConditions: List<String>? = null,
    val healthConfirmed: Boolean? = null,
    val mealSlots: List<String>? = null,
)

data class HealthConditionDto(
    val key: String? = null,
    val label: String? = null,
    val advice: String? = null,
)

data class HealthConditionsResponse(
    val items: List<HealthConditionDto>? = null,
    val disclaimer: String? = null,
)

data class IngredientDto(
    val name: String,
    val amount: Double,
    val unit: String,
    val group: String,
    val unitPrice: Double,
)

data class RecipeDto(
    val id: String,
    val name: String,
    val slot: String,
    val minutes: Int,
    val pricePerServing: Long,
    val calories: Int,
    val ingredients: List<IngredientDto>,
    val imageUrl: String? = null,
    val available: Boolean? = null,
    /** Các bữa món này hợp (backend mới); `slot` chỉ là bữa chính. */
    val slots: List<String>? = null,
    val role: String? = null,
)

data class PantryItemDto(
    val id: String,
    val name: String,
    val amount: Double,
    val unit: String,
    val merged: Boolean? = null,
    val expiresOn: String? = null,
    /** Số ngày còn lại tới hạn dùng; âm = đã quá hạn; null = không có hạn. */
    val daysLeft: Int? = null,
    /** "ok", "soon" (sắp hết hạn) hoặc "expired". */
    val status: String? = null,
)

data class MetaDto(
    val maxServings: Int? = null,
    val maintenanceMode: Boolean? = null,
    val defaultWeeklyBudget: Long? = null,
)

data class UpdateProfileRequest(val name: String)

data class UserNotificationDto(
    val id: String,
    val title: String,
    val body: String,
    val sentAt: String? = null,
)

data class QuickPantryRequest(val text: String, val dryRun: Boolean? = null)

data class QuickPantryAddedDto(
    val name: String? = null,
    val amount: Double? = null,
    val unit: String? = null,
    /** Server phải ước lượng số lượng (người dùng không nói rõ). */
    val guessed: Boolean? = null,
)

data class QuickPantryResponse(
    val added: List<QuickPantryAddedDto>? = null,
    /** Các cụm chưa nhận ra. */
    val unknown: List<String>? = null,
)

data class NewPantryItem(
    val name: String,
    val amount: Double,
    val unit: String,
)

/** Món của một bữa trong ngày (backend mới); cùng một món có thể ở bữa trưa hôm nay, bữa tối ngày mai. */
data class PlanDaySlotDto(
    val slot: String? = null,
    val dishes: List<String>? = null,
)

data class PlanDayDto(
    val date: String,
    val meals: List<String>,
    val slots: List<PlanDaySlotDto>? = null,
)

/** Danh sách các bữa trong ngày kèm mã món: ưu tiên `slots` của backend mới, thực đơn cũ thì gom theo `recipe.slot`. */
fun PlanDayDto.effectiveSlots(recipes: Map<String, RecipeDto>): List<Pair<String, List<String>>> {
    val fromV2 = slots.orEmpty().mapNotNull { s ->
        val slot = s.slot?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
        val dishes = s.dishes.orEmpty().filter { it.isNotBlank() }
        if (dishes.isEmpty()) null else slot to dishes
    }
    if (fromV2.isNotEmpty()) return fromV2
    val bySlot = LinkedHashMap<String, MutableList<String>>()
    meals.forEach { id ->
        val slot = recipes[id]?.slot ?: "LUNCH"
        bySlot.getOrPut(slot) { mutableListOf() }.add(id)
    }
    return MealSlot.entries.mapNotNull { s -> bySlot[s.name]?.let { s.name to it } }
}

data class MealPlanDto(
    val id: String,
    val servings: Int,
    val startDate: String,
    val endDate: String,
    val days: List<PlanDayDto>,
    val totalCost: Long,
    val budget: Long?,
    val weeklyBudget: Long? = null,
    val goal: String? = null,
    val createdAt: String? = null,
    val recipes: Map<String, RecipeDto>? = null, // chỉ có khi GET /meal-plans/{id}
)

/** Trường null không được gửi lên, server dùng giá trị mặc định (hôm nay, số người trong tùy chọn, 7 ngày). */
data class CreatePlanRequest(
    val startDate: String? = null,
    val servings: Int? = null,
    val days: Int? = null,
    val requestId: String? = null,
)

data class ShoppingItemDto(
    val id: String,
    val name: String,
    val amount: Double,
    val unit: String,
    val group: String,
    val cost: Long,
    val bought: Boolean,
)

data class ShoppingListDto(
    val items: List<ShoppingItemDto>,
    val total: Long,
    val remaining: Long,
)

data class BoughtRequest(val bought: Boolean)

data class ListResponse<T>(val items: List<T>, val total: Int, val page: Int? = null, val limit: Int? = null)

interface MealMateApi {
    @POST("auth/register")
    suspend fun register(@Body body: RegisterRequest): AuthResponse

    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponse

    @POST("auth/logout")
    suspend fun logout(): retrofit2.Response<Unit>

    @GET("auth/me")
    suspend fun me(): MeResponse

    @GET("meta")
    suspend fun meta(): MetaDto

    @PATCH("me/profile")
    suspend fun updateProfile(@Body body: UpdateProfileRequest): MeResponse

    @GET("me/notifications")
    suspend fun myNotifications(): ListResponse<UserNotificationDto>

    @DELETE("meal-plans/{id}")
    suspend fun deletePlan(@Path("id") id: String): retrofit2.Response<Unit>

    @GET("me/preferences")
    suspend fun preferences(): PreferencesDto

    @PUT("me/preferences")
    suspend fun updatePreferences(@Body body: PreferencesDto): PreferencesDto

    @GET("me/health-conditions")
    suspend fun healthConditions(): HealthConditionsResponse

    @GET("me/pantry")
    suspend fun pantry(): ListResponse<PantryItemDto>

    @POST("me/pantry")
    suspend fun addPantry(@Body body: NewPantryItem): PantryItemDto

    /** Nhập nhanh bằng một dòng chữ ("trứng 10, 4 quả cà chua"), server tự nhận ra nguyên liệu. */
    @POST("me/pantry/quick")
    suspend fun quickPantry(@Body body: QuickPantryRequest): QuickPantryResponse

    @DELETE("me/pantry/{id}")
    suspend fun deletePantry(@Path("id") id: String): retrofit2.Response<Unit>

    @GET("recipes")
    suspend fun recipes(@Query("slot") slot: String? = null): ListResponse<RecipeDto>

    @GET("recipes/{id}")
    suspend fun recipe(@Path("id") id: String): RecipeDto

    @POST("meal-plans")
    suspend fun createPlan(@Body body: CreatePlanRequest = CreatePlanRequest()): MealPlanDto

    @GET("meal-plans")
    suspend fun plans(): ListResponse<MealPlanDto>

    @GET("meal-plans/{id}")
    suspend fun plan(@Path("id") id: String): MealPlanDto

    @GET("meal-plans/{id}/shopping-list")
    suspend fun shoppingList(@Path("id") planId: String): ShoppingListDto

    @PATCH("meal-plans/{id}/shopping-list/{itemId}")
    suspend fun setBought(
        @Path("id") planId: String,
        @Path("itemId") itemId: String,
        @Body body: BoughtRequest,
    ): ShoppingItemDto

    // --- Quản trị hệ thống (Admin) ---
    @GET("admin/dashboard/overview")
    suspend fun adminOverview(): AdminOverviewDto

    @GET("admin/dashboard/activity")
    suspend fun adminActivity(@Query("days") days: Int = 7): AdminActivityResponse

    @GET("admin/dashboard/popular-recipes")
    suspend fun adminPopularRecipes(@Query("limit") limit: Int = 5): ListResponse<PopularRecipeDto>

    @GET("admin/users")
    suspend fun adminUsers(
        @Query("q") query: String? = null,
        @Query("status") status: String? = null,
        @Query("role") role: String? = null,
        @Query("limit") limit: Int = 20,
        @Query("page") page: Int = 1,
    ): ListResponse<AdminUserDto>

    @GET("admin/users/{id}")
    suspend fun adminUserDetail(@Path("id") id: String): AdminUserDetailDto

    @PATCH("admin/users/{id}")
    suspend fun adminUpdateUser(
        @Path("id") id: String,
        @Body body: UpdateUserAdminRequest,
    ): AdminUserDto

    @GET("admin/recipes")
    suspend fun adminRecipes(
        @Query("q") query: String? = null,
        @Query("slot") slot: String? = null,
        @Query("status") status: String? = null,
        @Query("limit") limit: Int = 20,
        @Query("page") page: Int = 1,
    ): ListResponse<AdminRecipeDto>

    @POST("admin/recipes")
    suspend fun adminCreateRecipe(@Body body: SaveRecipeRequest): AdminRecipeDto

    @PUT("admin/recipes/{id}")
    suspend fun adminUpdateRecipe(
        @Path("id") id: String,
        @Body body: SaveRecipeRequest,
    ): AdminRecipeDto

    @PATCH("admin/recipes/{id}/status")
    suspend fun adminSetRecipeStatus(
        @Path("id") id: String,
        @Body body: RecipeStatusRequest,
    ): AdminRecipeDto

    @DELETE("admin/recipes/{id}")
    suspend fun adminDeleteRecipe(@Path("id") id: String): retrofit2.Response<Unit>

    @GET("admin/ingredients")
    suspend fun adminIngredients(
        @Query("q") query: String? = null,
        @Query("group") group: String? = null,
        @Query("limit") limit: Int = 20,
        @Query("page") page: Int = 1,
    ): ListResponse<AdminIngredientDto>

    @POST("admin/ingredients")
    suspend fun adminCreateIngredient(@Body body: SaveIngredientRequest): AdminIngredientDto

    @PUT("admin/ingredients/{id}")
    suspend fun adminUpdateIngredient(
        @Path("id") id: String,
        @Body body: SaveIngredientRequest,
    ): AdminIngredientDto

    @DELETE("admin/ingredients/{id}")
    suspend fun adminDeleteIngredient(@Path("id") id: String): retrofit2.Response<Unit>

    @GET("admin/meal-plans")
    suspend fun adminMealPlans(
        @Query("userId") userId: String? = null,
        @Query("limit") limit: Int = 50,
    ): ListResponse<AdminMealPlanSummaryDto>

    @GET("admin/reports/cost")
    suspend fun adminCostReport(@Query("period") period: String = "month"): AdminCostReportDto

    @GET("admin/reports/retention")
    suspend fun adminRetentionReport(): AdminRetentionDto

    @GET("admin/reports/export")
    suspend fun adminExportCsv(@Query("period") period: String = "month"): AdminExportCsvDto

    @GET("admin/notifications")
    suspend fun adminNotifications(): ListResponse<AdminNotificationDto>

    @POST("admin/notifications")
    suspend fun adminSendNotification(@Body body: SendNotificationRequest): AdminNotificationDto

    @GET("admin/settings")
    suspend fun adminGetSettings(): AdminSystemSettingsDto

    @PUT("admin/settings")
    suspend fun adminUpdateSettings(@Body body: AdminSystemSettingsDto): AdminSystemSettingsDto

    @GET("admin/audit-logs")
    suspend fun adminAuditLogs(@Query("limit") limit: Int = 50): ListResponse<AdminAuditLogDto>
}
