package vn.edu.uth.mealmate.data.repository

import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.MetaDto
import vn.edu.uth.mealmate.data.remote.UpdateProfileRequest
import vn.edu.uth.mealmate.data.remote.UserNotificationDto
import vn.edu.uth.mealmate.data.remote.parseError
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import vn.edu.uth.mealmate.data.model.Meal
import vn.edu.uth.mealmate.data.remote.ApiClient
import vn.edu.uth.mealmate.data.remote.BoughtRequest
import vn.edu.uth.mealmate.data.remote.CreatePlanRequest
import vn.edu.uth.mealmate.data.remote.LoginRequest
import vn.edu.uth.mealmate.data.remote.MealMateApi
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.remote.NewPantryItem
import vn.edu.uth.mealmate.data.remote.PantryItemDto
import vn.edu.uth.mealmate.data.remote.HealthConditionsResponse
import vn.edu.uth.mealmate.data.remote.PreferencesDto
import vn.edu.uth.mealmate.data.remote.QuickPantryRequest
import vn.edu.uth.mealmate.data.remote.QuickPantryResponse
import vn.edu.uth.mealmate.data.remote.RegisterRequest
import vn.edu.uth.mealmate.data.remote.ShoppingItemDto
import vn.edu.uth.mealmate.data.remote.ShoppingListDto
import vn.edu.uth.mealmate.data.remote.UserDto
import vn.edu.uth.mealmate.data.remote.toDomain
import vn.edu.uth.mealmate.data.remote.toUserErrorMessage
import vn.edu.uth.mealmate.data.session.SessionManager

/**
 * Nơi duy nhất ViewModel lấy dữ liệu từ backend. Mọi hàm trả [Result],
 * lỗi đã được đổi sang câu thông báo tiếng Việt (xem toUserErrorMessage).
 */
class MealMateRepository private constructor(private val api: MealMateApi = ApiClient.api) {

    private val _currentUser = MutableStateFlow<UserDto?>(null)
    val currentUser: StateFlow<UserDto?> = _currentUser.asStateFlow()

    /**
     * Thực đơn đang xem ở S07/S09. null = thực đơn mới nhất.
     * Chọn một tuần ở Lịch sử (S12b) thì Thực đơn và Mua sắm cùng chuyển sang tuần đó.
     */
    private val _activePlanId = MutableStateFlow<String?>(null)
    val activePlanId: StateFlow<String?> = _activePlanId.asStateFlow()

    val isLoggedIn: Boolean
        get() = SessionManager.isLoggedIn

    /**
     * Scope sống cùng tiến trình app (không gắn với màn hình), dùng cho việc phải chạy nốt khi
     * người dùng rời màn, ví dụ dọn thực đơn "ma" sau khi bấm Back lúc đang tạo.
     */
    val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    init {
        // Phiên bị xóa (đăng xuất, 401, tài khoản khóa) → xóa trạng thái của người dùng cũ
        appScope.launch {
            SessionManager.token.collect { token ->
                if (token == null) {
                    _currentUser.value = null
                    _activePlanId.value = null
                }
            }
        }
    }

    /** Tăng mỗi khi danh sách thực đơn đổi (xóa thực đơn...) để các màn tự tải lại dù activePlanId không đổi. */
    private val _planRevision = MutableStateFlow(0)
    val planRevision: StateFlow<Int> = _planRevision.asStateFlow()

    fun selectPlan(id: String?) {
        _activePlanId.value = id
        _planRevision.value++
    }

    // --- Tài khoản ---

    suspend fun login(email: String, password: String): Result<UserDto> = call {
        val res = login(LoginRequest(email = email, password = password))
        onSignedIn(res.token, res.user)
    }

    suspend fun register(name: String, email: String, password: String): Result<UserDto> = call {
        val res = register(RegisterRequest(name = name, email = email, password = password))
        onSignedIn(res.token, res.user)
    }

    /** Luôn xóa phiên ở máy, kể cả khi gọi server thất bại. */
    suspend fun logout() {
        call { logout() }
        SessionManager.clear()
        _currentUser.value = null
        _activePlanId.value = null
    }

    suspend fun getMe(): Result<UserDto> = call {
        me().user.also {
            _currentUser.value = it
            SessionManager.saveRole(it.role)
            SessionManager.saveUserId(it.id)
        }
    }

    suspend fun updateProfileName(name: String): Result<UserDto> = call {
        updateProfile(UpdateProfileRequest(name)).user.also { _currentUser.value = it }
    }

    suspend fun getMeta(): Result<MetaDto> = call { meta() }

    /** Giới hạn số người ăn từ GET /api/meta, mặc định 10 nếu gọi lỗi. */
    suspend fun getMaxServings(): Int =
        getMeta().getOrNull()?.maxServings?.takeIf { it >= 1 } ?: DEFAULT_MAX_SERVINGS

    suspend fun getMyNotifications(): Result<List<UserNotificationDto>> = call { myNotifications().items }

    suspend fun getPreferences(): Result<PreferencesDto> = call { preferences() }

    suspend fun updatePreferences(prefs: PreferencesDto): Result<PreferencesDto> = call { updatePreferences(prefs) }

    /** Danh sách tình trạng sức khỏe hỗ trợ + câu lưu ý (GET me/health-conditions). */
    suspend fun getHealthConditions(): Result<HealthConditionsResponse> = call { healthConditions() }

    // --- Tủ bếp ---

    suspend fun getPantry(): Result<List<PantryItemDto>> = call { pantry().items }

    suspend fun addPantryItem(name: String, amount: Double, unit: String): Result<PantryItemDto> =
        call { addPantry(NewPantryItem(name = name, amount = amount, unit = unit)) }

    /** Nhập nhanh bằng một dòng chữ; server tự nhận ra nguyên liệu, số lượng và hạn dùng. */
    suspend fun quickAddPantry(text: String): Result<QuickPantryResponse> = call { quickPantry(QuickPantryRequest(text = text)) }

    suspend fun deletePantryItem(id: String): Result<Unit> = call { deletePantry(id).requireSuccess() }

    // --- Công thức ---

    suspend fun getRecipes(slot: String? = null): Result<List<Meal>> = call { recipes(slot).items.map { it.toDomain() } }

    suspend fun getRecipe(id: String): Result<Meal> = call { recipe(id).toDomain() }

    // --- Thực đơn, mua sắm ---

    /** Không tự chọn thực đơn vừa tạo: nơi gọi quyết định (xem GeneratingViewModel). */
    suspend fun createPlan(
        days: Int? = null,
        servings: Int? = null,
        startDate: String? = null,
        requestId: String? = null,
    ): Result<MealPlanDto> =
        call {
            createPlan(CreatePlanRequest(startDate = startDate, servings = servings, days = days, requestId = requestId))
        }

    suspend fun deletePlan(id: String): Result<Unit> = call { deletePlan(id).requireSuccess() }
        .onSuccess {
            if (_activePlanId.value == id) _activePlanId.value = null
            _planRevision.value++
        }

    suspend fun getPlans(): Result<List<MealPlanDto>> = call { plans().items }

    suspend fun getPlan(id: String): Result<MealPlanDto> = call { plan(id).withPlanSlots() }

    /** Thực đơn đang chọn, không có thì lấy thực đơn mới nhất. null nếu người dùng chưa tạo thực đơn nào. */
    suspend fun getActivePlan(): Result<MealPlanDto?> = call {
        val id = _activePlanId.value ?: plans().items.firstOrNull()?.id
        id?.let { plan(it).withPlanSlots() }
    }

    suspend fun getShoppingList(planId: String): Result<ShoppingListDto> = call { shoppingList(planId) }

    suspend fun setBought(planId: String, itemId: String, bought: Boolean): Result<ShoppingItemDto> =
        call { setBought(planId, itemId, BoughtRequest(bought)) }

    /**
     * Backend mới chỉ gắn mỗi món một bữa chính (món bữa tối thường ghi là LUNCH), còn bữa thật nằm ở
     * `days[].slots`. Màn Thực đơn, Trang chủ, Dinh dưỡng đang nhóm theo `recipe.slot`, nên ở đây đặt lại `slot`
     * của từng món trong thực đơn thành bữa nó xuất hiện nhiều nhất (hòa thì bữa gặp trước).
     */
    private fun MealPlanDto.withPlanSlots(): MealPlanDto {
        val recipes = recipes ?: return this
        val counts = LinkedHashMap<String, LinkedHashMap<String, Int>>()
        days.forEach { day ->
            day.slots.orEmpty().forEach { s ->
                val slot = s.slot ?: return@forEach
                s.dishes.orEmpty().forEach { id -> counts.getOrPut(id) { LinkedHashMap() }.merge(slot, 1, Int::plus) }
            }
        }
        if (counts.isEmpty()) return this
        return copy(
            recipes = recipes.mapValues { (id, r) ->
                val best = counts[id]?.maxByOrNull { it.value }?.key
                if (best != null) r.copy(slot = best) else r
            },
        )
    }

    private fun onSignedIn(token: String, user: UserDto): UserDto {
        SessionManager.save(token, user.role, user.id)
        _currentUser.value = user
        _activePlanId.value = null
        return user
    }

    private suspend fun <T> call(block: suspend MealMateApi.() -> T): Result<T> =
        try {
            Result.success(api.block())
        } catch (e: CancellationException) {
            throw e // để coroutine bị hủy đúng cách khi rời màn hình
        } catch (e: Throwable) {
            val parsed = e.parseError()
            Result.failure(ApiException(parsed.message, e, parsed.httpCode, parsed.code))
        }

    private fun retrofit2.Response<*>.requireSuccess() {
        if (!isSuccessful) throw retrofit2.HttpException(this)
    }

    companion object {
        const val DEFAULT_MAX_SERVINGS = 10
        val instance: MealMateRepository by lazy { MealMateRepository() }
    }
}

/** Lỗi gọi API, [message] là câu tiếng Việt hiển thị được cho người dùng. */
class ApiException(
    message: String,
    cause: Throwable? = null,
    val httpCode: Int? = null,
    val code: String? = null,
) : Exception(message, cause) {
    val isAdminRequired: Boolean get() = httpCode == 403 && code == "ADMIN_REQUIRED"
}
