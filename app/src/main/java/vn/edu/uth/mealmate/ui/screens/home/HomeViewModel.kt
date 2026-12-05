package vn.edu.uth.mealmate.ui.screens.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.remote.ChooseMealRequest
import vn.edu.uth.mealmate.data.remote.RecipeDto
import vn.edu.uth.mealmate.data.remote.SuggestApi
import vn.edu.uth.mealmate.data.remote.SuggestRequest
import vn.edu.uth.mealmate.data.remote.SuggestionDto
import vn.edu.uth.mealmate.data.remote.effectiveSlots
import vn.edu.uth.mealmate.data.remote.toUserErrorMessage
import vn.edu.uth.mealmate.util.formatVnd
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.domain.mealSlotForHour
import vn.edu.uth.mealmate.util.parseApiDate

/** S04 · Trang chủ gom tên người dùng, tùy chọn và thực đơn đang chọn. */
data class HomeUiState(
    val loading: Boolean = true,
    val userName: String? = null,
    val servings: Int? = null,
    val weeklyBudget: Long? = null,
    val plan: MealPlanDto? = null,
    /** Món của bữa sắp tới hôm nay, null nếu hôm nay không nằm trong thực đơn. */
    val nextMeal: RecipeDto? = null,
    /** Số tiền còn phải mua theo danh sách mua sắm, null nếu chưa có. */
    val remaining: Long? = null,
    val error: String? = null,
    /** Bữa đang gợi ý (bữa phụ gộp vào bữa tối, giống web). */
    val suggestSlot: MealSlot = MealSlot.DINNER,
    /** Các phương án gợi ý từ tủ bếp, chỉ tải khi hôm nay chưa có món. */
    val suggestions: List<SuggestionDto> = emptyList(),
    val hasBasicSeasonings: Boolean = true,
    val showSuggestions: Boolean = false,
    /** Chỉ số phương án đang gửi lệnh chọn, null nếu không có. */
    val choosingIndex: Int? = null,
    /** Thông báo ngắn một lần (toast) sau khi chọn; màn hình đọc xong gọi [HomeViewModel.messageShown]. */
    val message: String? = null,
    /** Lỗi chọn món, hiện ngay trong bảng gợi ý. */
    val chooseError: String? = null,
    val mealSlots: List<String> = emptyList(),
)

class HomeViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
    private val suggestApi: SuggestApi = SuggestApi.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow(HomeUiState())
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    /** Màn hình gọi mỗi lần hiện ra, để thấy ngay thực đơn vừa tạo hoặc ngân sách vừa sửa. */
    fun load() {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(loading = true, error = null)
            val me = async { repository.getMe() }
            val prefs = async { repository.getPreferences() }
            val plan = async { repository.getActivePlan() }

            val planResult = plan.await()
            val activePlan = planResult.getOrNull()
            val prefsResult = prefs.await()
            val meResult = me.await()
            val preferences = prefsResult.getOrNull()
            val remaining = activePlan?.let { repository.getShoppingList(it.id).getOrNull()?.remaining }
            val nextMeal = activePlan?.let(::nextMealToday)
            _uiState.value = _uiState.value.copy(
                loading = false,
                remaining = remaining,
                userName = meResult.getOrNull()?.name,
                servings = preferences?.servings,
                weeklyBudget = activePlan?.budget ?: preferences?.weeklyBudget,
                plan = activePlan,
                nextMeal = nextMeal,
                error = (planResult.exceptionOrNull() ?: meResult.exceptionOrNull() ?: prefsResult.exceptionOrNull())?.message,
                suggestions = if (nextMeal == null) _uiState.value.suggestions else emptyList(),
                mealSlots = preferences?.mealSlots.orEmpty(),
            )
            // Hôm nay chưa có món: gợi ý mâm từ đồ trong tủ cho thẻ "Thực đơn hôm nay"
            if (nextMeal == null) loadSuggestions()
        }
    }

    private suspend fun loadSuggestions() {
        val preferred = mealSlotForHour(LocalTime.now().hour).let { if (it == MealSlot.SNACK) MealSlot.DINNER else it }
        val userSlots = _uiState.value.mealSlots
        val slot = if (userSlots.isNotEmpty() && preferred.name !in userSlots) {
            MealSlot.entries.firstOrNull { it.name in userSlots } ?: preferred
        } else {
            preferred
        }
        val servings = _uiState.value.servings ?: 2
        runCatching { suggestApi.suggestMeals(SuggestRequest(slot = slot.name, servings = servings, limit = 3)) }
            .onSuccess { res ->
                _uiState.value = _uiState.value.copy(
                    suggestSlot = slot,
                    suggestions = res.items.orEmpty().filter { !it.recipes.isNullOrEmpty() },
                    hasBasicSeasonings = res.hasBasicSeasonings != false,
                )
            }
            // Gợi ý chỉ là phần thêm: lỗi thì giữ thẻ mời tạo thực đơn, không báo lỗi to
            .onFailure { _uiState.value = _uiState.value.copy(suggestSlot = slot, suggestions = emptyList()) }
    }

    fun openSuggestions() {
        if (_uiState.value.suggestions.isNotEmpty()) {
            _uiState.value = _uiState.value.copy(showSuggestions = true, chooseError = null)
        }
    }

    fun closeSuggestions() {
        if (_uiState.value.choosingIndex == null) {
            _uiState.value = _uiState.value.copy(showSuggestions = false, chooseError = null)
        }
    }

    fun messageShown() {
        _uiState.value = _uiState.value.copy(message = null)
    }

    /** Chọn một phương án: ghi vào thực đơn hôm nay + danh sách đi chợ (giống nút trên web). */
    fun choose(index: Int) {
        val state = _uiState.value
        val option = state.suggestions.getOrNull(index) ?: return
        val dishes = option.dishes.orEmpty().ifEmpty { option.recipes.orEmpty().mapNotNull { it.id } }
        if (state.choosingIndex != null || dishes.isEmpty()) return
        _uiState.value = state.copy(choosingIndex = index, chooseError = null)
        viewModelScope.launch {
            runCatching {
                suggestApi.chooseMeal(ChooseMealRequest(slot = state.suggestSlot.name, dishes = dishes, servings = state.servings ?: 2))
            }.onSuccess { res ->
                res.plan?.id?.let { repository.selectPlan(it) }
                val toBuy = res.toBuy.orEmpty()
                val message = if (toBuy.isNotEmpty()) {
                    "Đã chọn. Cần mua ${toBuy.size} thứ (~${formatVnd(toBuy.sumOf { it.cost ?: 0L })}), đã ghi vào danh sách mua sắm."
                } else {
                    "Đã chọn. Đủ đồ trong tủ, nấu thôi!"
                }
                _uiState.value = _uiState.value.copy(choosingIndex = null, showSuggestions = false, message = message)
                load()
            }.onFailure { e ->
                _uiState.value = _uiState.value.copy(choosingIndex = null, chooseError = e.toUserErrorMessage())
            }
        }
    }

    private fun nextMealToday(plan: MealPlanDto): RecipeDto? {
        val today = LocalDate.now()
        val day = plan.days.find { parseApiDate(it.date) == today } ?: return null
        val recipes = plan.recipes.orEmpty()
        val slots = day.effectiveSlots(recipes)
        val currentSlot = mealSlotForHour(LocalTime.now().hour).name
        val slotEntry = slots.find { it.first == currentSlot } ?: slots.firstOrNull() ?: return null
        val dishRecipes = slotEntry.second.mapNotNull { recipes[it] }
        return dishRecipes.firstOrNull { it.role != "RICE" } ?: dishRecipes.firstOrNull()
    }
}
