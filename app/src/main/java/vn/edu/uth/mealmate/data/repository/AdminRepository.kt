package vn.edu.uth.mealmate.data.repository

import kotlin.coroutines.cancellation.CancellationException
import retrofit2.HttpException
import retrofit2.Response
import vn.edu.uth.mealmate.data.remote.AdminActivityResponse
import vn.edu.uth.mealmate.data.remote.AdminAuditLogDto
import vn.edu.uth.mealmate.data.remote.AdminCostReportDto
import vn.edu.uth.mealmate.data.remote.AdminExportCsvDto
import vn.edu.uth.mealmate.data.remote.AdminIngredientDto
import vn.edu.uth.mealmate.data.remote.AdminMealPlanSummaryDto
import vn.edu.uth.mealmate.data.remote.AdminNotificationDto
import vn.edu.uth.mealmate.data.remote.AdminOverviewDto
import vn.edu.uth.mealmate.data.remote.AdminRecipeDto
import vn.edu.uth.mealmate.data.remote.AdminRetentionDto
import vn.edu.uth.mealmate.data.remote.AdminSystemSettingsDto
import vn.edu.uth.mealmate.data.remote.AdminUserDetailDto
import vn.edu.uth.mealmate.data.remote.AdminUserDto
import vn.edu.uth.mealmate.data.remote.ApiClient
import vn.edu.uth.mealmate.data.remote.MealMateApi
import vn.edu.uth.mealmate.data.remote.PopularRecipeDto
import vn.edu.uth.mealmate.data.remote.RecipeStatusRequest
import vn.edu.uth.mealmate.data.remote.SaveIngredientRequest
import vn.edu.uth.mealmate.data.remote.SaveRecipeRequest
import vn.edu.uth.mealmate.data.remote.SendNotificationRequest
import vn.edu.uth.mealmate.data.remote.UpdateUserAdminRequest
import vn.edu.uth.mealmate.data.remote.parseError

/** Một trang kết quả: [total] là tổng số bản ghi trên server. */
data class PagedList<T>(val items: List<T>, val total: Int, val page: Int)

class AdminRepository(private val api: MealMateApi = ApiClient.api) {

    // --- Tổng quan ---
    suspend fun getOverview(): Result<AdminOverviewDto> = call { adminOverview() }

    suspend fun getActivity(days: Int = 7): Result<AdminActivityResponse> = call { adminActivity(days) }

    suspend fun getPopularRecipes(limit: Int = 5): Result<List<PopularRecipeDto>> =
        call { adminPopularRecipes(limit).items }

    suspend fun getMealPlans(userId: String? = null): Result<List<AdminMealPlanSummaryDto>> =
        call { adminMealPlans(userId = userId).items }

    // --- Người dùng ---
    suspend fun getUsers(
        query: String? = null,
        status: String? = null,
        role: String? = null,
        page: Int = 1,
    ): Result<PagedList<AdminUserDto>> = call {
        adminUsers(
            query = query?.takeIf { it.isNotBlank() },
            status = status?.takeIf { it.isNotBlank() },
            role = role?.takeIf { it.isNotBlank() },
            page = page,
        ).let { PagedList(it.items, it.total, page) }
    }

    suspend fun getUserDetail(id: String): Result<AdminUserDetailDto> = call { adminUserDetail(id) }

    suspend fun updateUser(id: String, status: String? = null, role: String? = null): Result<AdminUserDto> =
        call { adminUpdateUser(id, UpdateUserAdminRequest(status = status, role = role)) }

    // --- Công thức món ăn ---
    suspend fun getRecipes(
        query: String? = null,
        slot: String? = null,
        status: String? = null,
        page: Int = 1,
    ): Result<PagedList<AdminRecipeDto>> = call {
        adminRecipes(
            query = query?.takeIf { it.isNotBlank() },
            slot = slot?.takeIf { it.isNotBlank() },
            status = status?.takeIf { it.isNotBlank() },
            page = page,
        ).let { PagedList(it.items, it.total, page) }
    }

    suspend fun createRecipe(request: SaveRecipeRequest): Result<AdminRecipeDto> =
        call { adminCreateRecipe(request) }

    suspend fun updateRecipe(id: String, request: SaveRecipeRequest): Result<AdminRecipeDto> =
        call { adminUpdateRecipe(id, request) }

    suspend fun setRecipeStatus(id: String, status: String): Result<AdminRecipeDto> =
        call { adminSetRecipeStatus(id, RecipeStatusRequest(status)) }

    suspend fun deleteRecipe(id: String): Result<Unit> =
        call { adminDeleteRecipe(id).requireSuccess() }

    // --- Kho nguyên liệu ---
    suspend fun getIngredients(
        query: String? = null,
        group: String? = null,
        page: Int = 1,
    ): Result<PagedList<AdminIngredientDto>> = call {
        adminIngredients(
            query = query?.takeIf { it.isNotBlank() },
            group = group?.takeIf { it.isNotBlank() },
            page = page,
        ).let { PagedList(it.items, it.total, page) }
    }

    suspend fun createIngredient(request: SaveIngredientRequest): Result<AdminIngredientDto> =
        call { adminCreateIngredient(request) }

    suspend fun updateIngredient(id: String, request: SaveIngredientRequest): Result<AdminIngredientDto> =
        call { adminUpdateIngredient(id, request) }

    suspend fun deleteIngredient(id: String): Result<Unit> =
        call { adminDeleteIngredient(id).requireSuccess() }

    // --- Báo cáo, Thông báo, Cài đặt & Audit Logs ---
    suspend fun getCostReport(period: String = "month"): Result<AdminCostReportDto> =
        call { adminCostReport(period) }

    suspend fun getRetentionReport(): Result<AdminRetentionDto> = call { adminRetentionReport() }

    suspend fun exportCsv(period: String = "month"): Result<AdminExportCsvDto> =
        call { adminExportCsv(period) }

    suspend fun getNotifications(): Result<List<AdminNotificationDto>> =
        call { adminNotifications().items }

    suspend fun sendNotification(title: String, body: String): Result<AdminNotificationDto> =
        call { adminSendNotification(SendNotificationRequest(title = title, body = body)) }

    suspend fun getSettings(): Result<AdminSystemSettingsDto> = call { adminGetSettings() }

    suspend fun updateSettings(settings: AdminSystemSettingsDto): Result<AdminSystemSettingsDto> =
        call { adminUpdateSettings(settings) }

    suspend fun getAuditLogs(): Result<List<AdminAuditLogDto>> =
        call { adminAuditLogs().items }

    private suspend fun <T> call(block: suspend MealMateApi.() -> T): Result<T> =
        try {
            Result.success(api.block())
        } catch (e: CancellationException) {
            throw e
        } catch (e: Throwable) {
            val parsed = e.parseError()
            Result.failure(ApiException(parsed.message, e, parsed.httpCode, parsed.code))
        }

    private fun Response<*>.requireSuccess() {
        if (!isSuccessful) throw HttpException(this)
    }

    companion object {
        val instance: AdminRepository by lazy { AdminRepository() }
    }
}
