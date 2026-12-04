package vn.edu.uth.mealmate.data.remote

data class AdminUsersSummaryDto(
    val total: Int = 0,
    val active: Int = 0,
    val locked: Int = 0,
    val newLast7Days: Int = 0,
    val admins: Int = 0,
)

data class AdminRecipesSummaryDto(
    val total: Int = 0,
    val byStatus: Map<String, Int> = emptyMap(),
)

data class AdminPlansSummaryDto(
    val total: Int = 0,
    val createdToday: Int = 0,
    val averageCost: Long = 0,
    val overBudget: Int = 0,
)

data class AdminOverviewDto(
    val users: AdminUsersSummaryDto = AdminUsersSummaryDto(),
    val recipes: AdminRecipesSummaryDto = AdminRecipesSummaryDto(),
    val mealPlans: AdminPlansSummaryDto = AdminPlansSummaryDto(),
)

data class AdminDailyActivityDto(
    val date: String,
    val mealPlans: Int = 0,
    val newUsers: Int = 0,
)

data class AdminActivityResponse(
    val days: Int = 7,
    val items: List<AdminDailyActivityDto> = emptyList(),
)

data class PopularRecipeDto(
    val id: String,
    val name: String,
    val timesPlanned: Int = 0,
)

data class AdminUserDto(
    val id: String,
    val name: String,
    val email: String,
    val role: String,
    val status: String,
    val createdAt: String? = null,
    val pantryCount: Int = 0,
    val mealPlanCount: Int = 0,
)

data class AdminUserDetailDto(
    val id: String,
    val name: String,
    val email: String,
    val role: String,
    val status: String,
    val createdAt: String? = null,
    val preferences: PreferencesDto? = null,
    val pantryCount: Int = 0,
    val mealPlanCount: Int = 0,
    val lastPlanAt: String? = null,
)

data class UpdateUserAdminRequest(
    val status: String? = null,
    val role: String? = null,
)

data class AdminRecipeDto(
    val id: String,
    val name: String,
    val slot: String,
    val minutes: Int,
    val pricePerServing: Long,
    val calories: Int,
    val status: String = "draft",
    val ingredients: List<IngredientDto> = emptyList(),
    val imageUrl: String? = null,
)

data class SaveRecipeRequest(
    val id: String? = null,
    val name: String,
    val slot: String,
    val minutes: Int,
    val pricePerServing: Long,
    val calories: Int,
    val ingredients: List<IngredientDto>,
    val status: String? = null,
    val imageUrl: String? = null,
)

data class RecipeStatusRequest(val status: String)

data class AdminIngredientDto(
    val id: String,
    val name: String,
    val unit: String,
    val group: String,
    val unitPrice: Long,
    val shelfLifeFridgeDays: Int = 7,
    val shelfLifeFreezerDays: Int = 0,
)

data class SaveIngredientRequest(
    val name: String,
    val unit: String,
    val group: String,
    val unitPrice: Long,
    val shelfLifeFridgeDays: Int,
    val shelfLifeFreezerDays: Int,
)

data class AdminMealPlanSummaryDto(
    val id: String,
    val userId: String,
    val userName: String? = null,
    val startDate: String,
    val endDate: String,
    val servings: Int,
    val dayCount: Int = 7,
    val totalCost: Long,
    val budget: Long? = null,
    val createdAt: String,
)

data class AdminGroupCostDto(
    val group: String,
    val label: String,
    val amount: Long,
)

data class AdminCostReportDto(
    val period: String = "month",
    val planCount: Int = 0,
    val withinBudgetCount: Int = 0,
    val totalPlanCost: Long = 0,
    val totalSpent: Long = 0,
    val savedByPantry: Long = 0,
    val averagePerPlan: Long = 0,
    val byGroup: List<AdminGroupCostDto> = emptyList(),
)

data class AdminRetentionDto(
    val totalUsers: Int = 0,
    val usersWithPlans: Int = 0,
    /** Tỉ lệ 0..1, null = chưa đủ dữ liệu. */
    val day1: Double? = null,
    val day7: Double? = null,
    val day30: Double? = null,
    val eligible: AdminRetentionEligibleDto? = null,
)

data class AdminRetentionEligibleDto(
    val day1: Int = 0,
    val day7: Int = 0,
    val day30: Int = 0,
)

data class AdminExportCsvDto(
    val format: String,
    val filename: String,
    val content: String,
)

data class AdminNotificationDto(
    val id: String,
    val title: String,
    val body: String? = null,
    val target: String = "all",
    val sentAt: String,
    val delivered: Int = 0,
)

data class SendNotificationRequest(
    val title: String,
    val body: String,
    val target: String = "all",
)

data class AdminSystemSettingsDto(
    val defaultWeeklyBudget: Long = 700_000,
    val maxServings: Int = 10,
    val warningDays: Int = 2,
    val autoDeduplicate: Boolean = true,
    val aiProvider: String = "mock",
    val maintenanceMode: Boolean = false,
    /** Chỉ đọc từ server, các provider khác chỉ lưu cấu hình, chưa được dùng. */
    val supportedAiProviders: List<String>? = null,
)

data class AdminAuditLogDto(
    val id: String,
    val adminEmail: String,
    val action: String,
    val target: String,
    val detail: String = "",
    val createdAt: String,
)
