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
import vn.edu.uth.mealmate.data.repository.MealMateRepository

data class AdminUiState(
    val isLoading: Boolean = false,
    val error: String? = null,
    val message: String? = null,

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

    // Nguyên liệu
    val ingredients: List<AdminIngredientDto> = emptyList(),
    val ingredientQuery: String = "",
    val ingredientGroupFilter: String? = null,

    // Người dùng
    val users: List<AdminUserDto> = emptyList(),
    val userQuery: String = "",
    val userStatusFilter: String? = null,
    val userRoleFilter: String? = null,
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
            val firstError = overviewRes.exceptionOrNull()?.message

            _uiState.update { cur ->
                cur.copy(
                    isLoading = false,
                    error = firstError,
                    overview = overviewRes.getOrElse { cur.overview },
                    activity = activityRes.map { it.items }.getOrElse { cur.activity },
                    popularRecipes = popularRes.getOrElse { cur.popularRecipes },
                    recentPlans = plansRes.getOrElse { cur.recentPlans },
                    recipes = recipesRes.getOrElse { cur.recipes },
                    ingredients = ingredientsRes.getOrElse { cur.ingredients },
                    users = usersRes.getOrElse { cur.users },
                    costReport = costRes.getOrElse { cur.costReport },
                    retention = retentionRes.getOrElse { cur.retention },
                    notifications = notifRes.getOrElse { cur.notifications },
                    settings = settingsRes.getOrElse { cur.settings },
                    auditLogs = logsRes.getOrElse { cur.auditLogs },
                )
            }
        }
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
                .onSuccess { list -> _uiState.update { it.copy(recipes = list) } }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                // Nếu tạo mới kèm trạng thái khác draft (ví dụ published), cập nhật luôn
                if (editingId == null && !request.status.isNullOrBlank() && request.status != saved.status) {
                    adminRepo.setRecipeStatus(saved.id, request.status)
                }
                _uiState.update {
                    it.copy(message = if (editingId == null) "Đã thêm món \"${saved.name}\"" else "Đã cập nhật món \"${saved.name}\"")
                }
                onSuccess()
                refreshAfterMutation()
            }.onFailure { e ->
                _uiState.update { it.copy(message = e.message ?: "Không thể lưu món ăn") }
            }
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
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
        }
    }

    fun deleteRecipe(id: String) {
        viewModelScope.launch {
            adminRepo.deleteRecipe(id)
                .onSuccess {
                    _uiState.update { it.copy(message = "Đã xóa món ăn") }
                    refreshAfterMutation()
                }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onSuccess { list -> _uiState.update { it.copy(ingredients = list) } }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
            }.onFailure { e ->
                _uiState.update { it.copy(message = e.message ?: "Không thể lưu nguyên liệu") }
            }
        }
    }

    fun deleteIngredient(id: String) {
        viewModelScope.launch {
            adminRepo.deleteIngredient(id)
                .onSuccess {
                    _uiState.update { it.copy(message = "Đã xóa nguyên liệu") }
                    refreshAfterMutation()
                }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onSuccess { list -> _uiState.update { it.copy(users = list) } }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
        }
    }

    fun loadUserDetail(userId: String) {
        viewModelScope.launch {
            adminRepo.getUserDetail(userId)
                .onSuccess { detail -> _uiState.update { it.copy(selectedUserDetail = detail) } }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
        }
    }

    // --- Báo cáo & Thông báo ---
    fun selectReportPeriod(period: String) {
        _uiState.update { it.copy(reportPeriod = period) }
        viewModelScope.launch {
            adminRepo.getCostReport(period)
                .onSuccess { report -> _uiState.update { it.copy(costReport = report) } }
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                .onFailure { e -> _uiState.update { it.copy(message = e.message) } }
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
                    recipes = recRes.getOrElse { state.recipes },
                    ingredients = ingRes.getOrElse { state.ingredients },
                    users = usrRes.getOrElse { state.users },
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
