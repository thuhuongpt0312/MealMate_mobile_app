package vn.edu.uth.mealmate.ui.screens.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.AdminAuditLogDto
import vn.edu.uth.mealmate.data.remote.AdminCostReportDto
import vn.edu.uth.mealmate.data.remote.AdminDailyActivityDto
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
import vn.edu.uth.mealmate.data.remote.PopularRecipeDto
import vn.edu.uth.mealmate.data.remote.SaveIngredientRequest
import vn.edu.uth.mealmate.data.remote.SaveRecipeRequest
import vn.edu.uth.mealmate.data.repository.AdminRepository
import vn.edu.uth.mealmate.data.repository.ApiException
import vn.edu.uth.mealmate.data.repository.MealMateRepository

data class AdminUiState(
    val isLoading: Boolean = false,
    val error: String? = null,
    val message: String? = null,
    /** Server báo 403 ADMIN_REQUIRED: tài khoản không còn quyền admin, màn hình quay về giao diện người dùng. */
    val adminRevoked: Boolean = false,

    // Tổng quan
    val overview: AdminOverviewDto = AdminOverviewDto(),
    val activity: List<AdminDailyActivityDto> = emptyList(),
    val popularRecipes: List<PopularRecipeDto> = emptyList(),
    val recentPlans: List<AdminMealPlanSummaryDto> = emptyList(),

    // Món ăn
    val recipes: List<AdminRecipeDto> = emptyList(),
    val recipeQuery: String = "",
    val recipeSlotFilter: String? = null,
    val recipeStatusFilter: String? = null,
    val recipeTotal: Int = 0,
    val recipePage: Int = 1,

    // Nguyên liệu
    val ingredients: List<AdminIngredientDto> = emptyList(),
    val ingredientQuery: String = "",
    val ingredientGroupFilter: String? = null,
    val ingredientTotal: Int = 0,
    val ingredientPage: Int = 1,

    // Người dùng
    val users: List<AdminUserDto> = emptyList(),
    val userQuery: String = "",
    val userStatusFilter: String? = null,
    val userRoleFilter: String? = null,
    val userTotal: Int = 0,
    val userPage: Int = 1,
    val selectedUserDetail: AdminUserDetailDto? = null,

    // Báo cáo & Thông báo
    val reportPeriod: String = "month",
    val costReport: AdminCostReportDto = AdminCostReportDto(),
    val retention: AdminRetentionDto = AdminRetentionDto(),
    val exportedCsv: AdminExportCsvDto? = null,
    val notifications: List<AdminNotificationDto> = emptyList(),

    // Cài đặt & Audit Logs
    val settings: AdminSystemSettingsDto = AdminSystemSettingsDto(),
    val auditLogs: List<AdminAuditLogDto> = emptyList(),
)

class AdminViewModel(
    private val adminRepo: AdminRepository = AdminRepository.instance,
    private val userRepo: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AdminUiState())
    val uiState: StateFlow<AdminUiState> = _uiState.asStateFlow()

    init {
        refreshAll()
    }

    fun refreshAll() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, error = null) }
            val state = _uiState.value

            val overviewDef = async { adminRepo.getOverview() }
            val activityDef = async { adminRepo.getActivity(7) }
            val popularDef = async { adminRepo.getPopularRecipes(5) }
            val plansDef = async { adminRepo.getMealPlans() }
            val recipesDef = async {
                adminRepo.getRecipes(state.recipeQuery, state.recipeSlotFilter, state.recipeStatusFilter)
            }
            val ingredientsDef = async {
                adminRepo.getIngredients(state.ingredientQuery, state.ingredientGroupFilter)
            }
            val usersDef = async {
                adminRepo.getUsers(state.userQuery, state.userStatusFilter, state.userRoleFilter)
            }
            val costDef = async { adminRepo.getCostReport(state.reportPeriod) }
            val retentionDef = async { adminRepo.getRetentionReport() }
            val notifDef = async { adminRepo.getNotifications() }
            val settingsDef = async { adminRepo.getSettings() }
            val logsDef = async { adminRepo.getAuditLogs() }

            val overviewRes = overviewDef.await()
            val activityRes = activityDef.await()
            val popularRes = popularDef.await()
            val plansRes = plansDef.await()
            val recipesRes = recipesDef.await()
            val ingredientsRes = ingredientsDef.await()
            val usersRes = usersDef.await()
            val costRes = costDef.await()
            val retentionRes = retentionDef.await()
            val notifRes = notifDef.await()
            val settingsRes = settingsDef.await()
            val logsRes = logsDef.await()
            listOf(
                overviewRes, activityRes, popularRes, plansRes, recipesRes, ingredientsRes,
                usersRes, costRes, retentionRes, notifRes, settingsRes, logsRes,
            ).forEach { r -> r.exceptionOrNull()?.let { checkRevoked(it) } }
            val firstError = overviewRes.exceptionOrNull()?.message

            _uiState.update { cur ->
                cur.copy(
                    isLoading = false,
                    error = firstError,
                    overview = overviewRes.getOrElse { cur.overview },
                    activity = activityRes.map { it.items }.getOrElse { cur.activity },
                    popularRecipes = popularRes.getOrElse { cur.popularRecipes },
                    recentPlans = plansRes.getOrElse { cur.recentPlans },
                    recipes = recipesRes.map { it.items }.getOrElse { cur.recipes },
                    recipeTotal = recipesRes.map { it.total }.getOrElse { cur.recipeTotal },
                    recipePage = 1,
                    ingredients = ingredientsRes.map { it.items }.getOrElse { cur.ingredients },
                    ingredientTotal = ingredientsRes.map { it.total }.getOrElse { cur.ingredientTotal },
                    ingredientPage = 1,
                    users = usersRes.map { it.items }.getOrElse { cur.users },
                    userTotal = usersRes.map { it.total }.getOrElse { cur.userTotal },
                    userPage = 1,
                    costReport = costRes.getOrElse { cur.costReport },
                    retention = retentionRes.getOrElse { cur.retention },
                    notifications = notifRes.getOrElse { cur.notifications },
                    settings = settingsRes.getOrElse { cur.settings },
                    auditLogs = logsRes.getOrElse { cur.auditLogs },
                )
            }
        }
    }

    // --- Phân trang ("Tải thêm") ---
    fun loadMoreRecipes() {
        val cur = _uiState.value
        if (cur.recipes.size >= cur.recipeTotal) return
        viewModelScope.launch {
            adminRepo.getRecipes(cur.recipeQuery, cur.recipeSlotFilter, cur.recipeStatusFilter, cur.recipePage + 1)
                .onSuccess { r ->
                    _uiState.update { it.copy(recipes = it.recipes + r.items, recipeTotal = r.total, recipePage = r.page) }
                }
                .onFailure { e -> fail(e) }
        }
    }

    fun loadMoreIngredients() {
        val cur = _uiState.value
        if (cur.ingredients.size >= cur.ingredientTotal) return
        viewModelScope.launch {
            adminRepo.getIngredients(cur.ingredientQuery, cur.ingredientGroupFilter, cur.ingredientPage + 1)
                .onSuccess { r ->
                    _uiState.update {
                        it.copy(ingredients = it.ingredients + r.items, ingredientTotal = r.total, ingredientPage = r.page)
                    }
                }
                .onFailure { e -> fail(e) }
        }
    }

    fun loadMoreUsers() {
        val cur = _uiState.value
        if (cur.users.size >= cur.userTotal) return
        viewModelScope.launch {
            adminRepo.getUsers(cur.userQuery, cur.userStatusFilter, cur.userRoleFilter, cur.userPage + 1)
                .onSuccess { r ->
                    _uiState.update { it.copy(users = it.users + r.items, userTotal = r.total, userPage = r.page) }
                }
                .onFailure { e -> fail(e) }
        }
    }

    private fun checkRevoked(e: Throwable) {
        if ((e as? ApiException)?.isAdminRequired == true) _uiState.update { it.copy(adminRevoked = true) }
    }

    private fun fail(e: Throwable, fallback: String? = null) {
        checkRevoked(e)
        _uiState.update { it.copy(message = e.message ?: fallback) }
    }

    // --- Món ăn ---
    fun updateRecipeFilters(
        query: String = _uiState.value.recipeQuery,
        slot: String? = _uiState.value.recipeSlotFilter,
        status: String? = _uiState.value.recipeStatusFilter,
    ) {
        _uiState.update {
            it.copy(recipeQuery = query, recipeSlotFilter = slot, recipeStatusFilter = status)
        }
        viewModelScope.launch {
            adminRepo.getRecipes(query, slot, status)
                .onSuccess { r -> _uiState.update { it.copy(recipes = r.items, recipeTotal = r.total, recipePage = 1) } }
                .onFailure { e -> fail(e) }
        }
    }

    fun saveRecipe(editingId: String?, request: SaveRecipeRequest, onSuccess: () -> Unit = {}) {
        viewModelScope.launch {
            val res = if (editingId == null) {
                adminRepo.createRecipe(request)
            } else {
                adminRepo.updateRecipe(editingId, request)
            }
            res.onSuccess { saved ->
                _uiState.update {
                    it.copy(message = if (editingId == null) "Đã thêm món \"${saved.name}\"" else "Đã cập nhật món \"${saved.name}\"")
                }
                onSuccess()
                refreshAfterMutation()
            }.onFailure { e -> fail(e, "Không thể lưu món ăn") }
        }
    }

    fun setRecipeStatus(id: String, status: String) {
        viewModelScope.launch {
            adminRepo.setRecipeStatus(id, status)
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(message = "Đã chuyển \"${updated.name}\" sang ${AdminLabels.statusLabel(updated.status)}")
                    }
                    refreshAfterMutation()
                }
                .onFailure { e -> fail(e) }
        }
    }

    fun deleteRecipe(id: String) {
        viewModelScope.launch {
            adminRepo.deleteRecipe(id)
                .onSuccess {
                    _uiState.update { it.copy(message = "Đã xóa món ăn") }
                    refreshAfterMutation()
                }
                .onFailure { e -> fail(e) }
        }
    }

    // --- Nguyên liệu ---
    fun updateIngredientFilters(
        query: String = _uiState.value.ingredientQuery,
        group: String? = _uiState.value.ingredientGroupFilter,
    ) {
        _uiState.update { it.copy(ingredientQuery = query, ingredientGroupFilter = group) }
        viewModelScope.launch {
            adminRepo.getIngredients(query, group)
                .onSuccess { r -> _uiState.update { it.copy(ingredients = r.items, ingredientTotal = r.total, ingredientPage = 1) } }
                .onFailure { e -> fail(e) }
        }
    }

    fun saveIngredient(editingId: String?, request: SaveIngredientRequest, onSuccess: () -> Unit = {}) {
        viewModelScope.launch {
            val res = if (editingId == null) {
                adminRepo.createIngredient(request)
            } else {
                adminRepo.updateIngredient(editingId, request)
            }
            res.onSuccess { saved ->
                _uiState.update {
                    it.copy(message = if (editingId == null) "Đã thêm \"${saved.name}\"" else "Đã cập nhật \"${saved.name}\"")
                }
                onSuccess()
                refreshAfterMutation()
            }.onFailure { e -> fail(e, "Không thể lưu nguyên liệu") }
        }
    }

    fun deleteIngredient(id: String) {
        viewModelScope.launch {
            adminRepo.deleteIngredient(id)
                .onSuccess {
                    _uiState.update { it.copy(message = "Đã xóa nguyên liệu") }
                    refreshAfterMutation()
                }
                .onFailure { e -> fail(e) }
        }
    }

    // --- Người dùng ---
    fun updateUserFilters(
        query: String = _uiState.value.userQuery,
        status: String? = _uiState.value.userStatusFilter,
        role: String? = _uiState.value.userRoleFilter,
    ) {
        _uiState.update {
            it.copy(userQuery = query, userStatusFilter = status, userRoleFilter = role)
        }
        viewModelScope.launch {
            adminRepo.getUsers(query, status, role)
                .onSuccess { r -> _uiState.update { it.copy(users = r.items, userTotal = r.total, userPage = 1) } }
                .onFailure { e -> fail(e) }
        }
    }

    fun loadUserDetail(userId: String) {
        viewModelScope.launch {
            adminRepo.getUserDetail(userId)
                .onSuccess { detail -> _uiState.update { it.copy(selectedUserDetail = detail) } }
                .onFailure { e -> fail(e) }
        }
    }

    fun dismissUserDetail() {
        _uiState.update { it.copy(selectedUserDetail = null) }
    }

    fun toggleUserLock(user: AdminUserDto) {
        val nextStatus = if (user.status == "locked") "active" else "locked"
        viewModelScope.launch {
            adminRepo.updateUser(user.id, status = nextStatus)
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            message = if (updated.status == "locked") {
                                "Đã khóa tài khoản ${updated.email}"
                            } else {
                                "Đã mở khóa tài khoản ${updated.email}"
                            },
                            selectedUserDetail = it.selectedUserDetail?.takeIf { d -> d.id == updated.id }
                                ?.copy(status = updated.status),
                        )
                    }
                    refreshAfterMutation()
                }
                .onFailure { e -> fail(e) }
        }
    }

    fun toggleUserRole(user: AdminUserDto) {
        val nextRole = if (user.role == "admin") "user" else "admin"
        viewModelScope.launch {
            adminRepo.updateUser(user.id, role = nextRole)
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            message = "Đã đổi quyền ${updated.email} sang ${updated.role.uppercase()}",
                            selectedUserDetail = it.selectedUserDetail?.takeIf { d -> d.id == updated.id }
                                ?.copy(role = updated.role),
                        )
                    }
                    refreshAfterMutation()
                }
                .onFailure { e -> fail(e) }
        }
    }

    // --- Báo cáo & Thông báo ---
    fun selectReportPeriod(period: String) {
        _uiState.update { it.copy(reportPeriod = period) }
        viewModelScope.launch {
            adminRepo.getCostReport(period)
                .onSuccess { report -> _uiState.update { it.copy(costReport = report) } }
                .onFailure { e -> fail(e) }
        }
    }

    fun exportCsv() {
        val period = _uiState.value.reportPeriod
        viewModelScope.launch {
            adminRepo.exportCsv(period)
                .onSuccess { csv ->
                    _uiState.update { it.copy(exportedCsv = csv, message = "Đã xuất ${csv.filename}") }
                    refreshAuditLogs()
                }
                .onFailure { e -> fail(e) }
        }
    }

    fun dismissExportedCsv() {
        _uiState.update { it.copy(exportedCsv = null) }
    }

    fun sendNotification(title: String, body: String, onSuccess: () -> Unit = {}) {
        viewModelScope.launch {
            adminRepo.sendNotification(title, body)
                .onSuccess { notif ->
                    _uiState.update {
                        it.copy(
                            notifications = listOf(notif) + it.notifications,
                            message = "Đã gửi thông báo tới ${notif.delivered} người dùng",
                        )
                    }
                    onSuccess()
                    refreshAuditLogs()
                }
                .onFailure { e -> fail(e) }
        }
    }

    // --- Cài đặt hệ thống ---
    fun saveSettings(settings: AdminSystemSettingsDto) {
        viewModelScope.launch {
            adminRepo.updateSettings(settings)
                .onSuccess { saved ->
                    _uiState.update {
                        it.copy(settings = saved, message = "Đã lưu cài đặt hệ thống lên máy chủ")
                    }
                    refreshAuditLogs()
                }
                .onFailure { e -> fail(e) }
        }
    }

    fun clearMessage() {
        _uiState.update { it.copy(message = null) }
    }

    fun logout(onLoggedOut: () -> Unit = {}) {
        viewModelScope.launch {
            userRepo.logout()
            onLoggedOut()
        }
    }

    private fun refreshAfterMutation() {
        viewModelScope.launch {
            val cur = _uiState.value
            val ov = async { adminRepo.getOverview() }
            val rec = async { adminRepo.getRecipes(cur.recipeQuery, cur.recipeSlotFilter, cur.recipeStatusFilter) }
            val ing = async { adminRepo.getIngredients(cur.ingredientQuery, cur.ingredientGroupFilter) }
            val usr = async { adminRepo.getUsers(cur.userQuery, cur.userStatusFilter, cur.userRoleFilter) }
            val logs = async { adminRepo.getAuditLogs() }
            val ovRes = ov.await()
            val recRes = rec.await()
            val ingRes = ing.await()
            val usrRes = usr.await()
            val logsRes = logs.await()
            _uiState.update { state ->
                state.copy(
                    overview = ovRes.getOrElse { state.overview },
                    recipes = recRes.map { it.items }.getOrElse { state.recipes },
                    recipeTotal = recRes.map { it.total }.getOrElse { state.recipeTotal },
                    recipePage = 1,
                    ingredients = ingRes.map { it.items }.getOrElse { state.ingredients },
                    ingredientTotal = ingRes.map { it.total }.getOrElse { state.ingredientTotal },
                    ingredientPage = 1,
                    users = usrRes.map { it.items }.getOrElse { state.users },
                    userTotal = usrRes.map { it.total }.getOrElse { state.userTotal },
                    userPage = 1,
                    auditLogs = logsRes.getOrElse { state.auditLogs },
                )
            }
        }
    }

    private fun refreshAuditLogs() {
        viewModelScope.launch {
            adminRepo.getAuditLogs()
                .onSuccess { logs -> _uiState.update { it.copy(auditLogs = logs) } }
        }
    }
}
