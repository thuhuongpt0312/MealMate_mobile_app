package vn.edu.uth.mealmate.ui.screens.plan

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.repository.MealMateRepository

/** S05 · Số người và ngân sách lấy từ tùy chọn cá nhân, người dùng có thể đổi số người cho riêng tuần này. */
data class CreatePlanUiState(
    val servings: Int = 2,
    val weeklyBudget: Long? = null,
    val maxServings: Int = MealMateRepository.DEFAULT_MAX_SERVINGS,
    val loading: Boolean = true,
    /** Không tải được tùy chọn: không cho tạo thực đơn bằng giá trị mặc định. */
    val loadError: String? = null,
)

class CreatePlanViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow(CreatePlanUiState())
    val uiState: StateFlow<CreatePlanUiState> = _uiState.asStateFlow()

    init {
        load()
    }

    fun load() {
        _uiState.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            val max = repository.getMaxServings()
            repository.getPreferences()
                .onSuccess { prefs ->
                    _uiState.value = CreatePlanUiState(
                        servings = prefs.servings.coerceIn(MIN_SERVINGS, max),
                        weeklyBudget = prefs.weeklyBudget,
                        maxServings = max,
                        loading = false,
                    )
                }
                .onFailure { e ->
                    _uiState.update { it.copy(loading = false, loadError = e.message.orEmpty(), maxServings = max) }
                }
        }
    }

    fun changeServings(delta: Int) {
        _uiState.update { it.copy(servings = (it.servings + delta).coerceIn(MIN_SERVINGS, it.maxServings)) }
    }

    companion object {
        const val MIN_SERVINGS = 1
    }
}

sealed interface GeneratingUiState {
    data object Idle : GeneratingUiState
    data object Running : GeneratingUiState
    data class Done(val planId: String) : GeneratingUiState
    data class Error(val message: String) : GeneratingUiState
}

/**
 * S06 · Gọi POST /meal-plans, server tạo thực đơn và danh sách mua sắm đi kèm.
 *
 * - `requestId` (UUID) giữ trong [SavedStateHandle]: xoay màn hình, thử lại hay tiến trình bị hệ thống
 *   tạo lại đều gửi cùng một requestId nên server không tạo trùng.
 * - Request chạy trong `appScope` của repository để không bị hủy khi người dùng bấm Back. Nếu người dùng
 *   rời màn mà chưa nhận thực đơn thì thực đơn tạo xong sẽ bị xóa (DELETE meal-plans/{id}), tránh thực đơn "ma".
 */
class GeneratingViewModel(
    private val savedStateHandle: SavedStateHandle,
) : ViewModel() {

    private val repository = MealMateRepository.instance

    private val requestId: String = savedStateHandle.get<String>(KEY_REQUEST_ID)
        ?: UUID.randomUUID().toString().also { savedStateHandle[KEY_REQUEST_ID] = it }

    private val _uiState = MutableStateFlow<GeneratingUiState>(GeneratingUiState.Idle)
    val uiState: StateFlow<GeneratingUiState> = _uiState.asStateFlow()

    private var days = 7
    private var servings: Int? = null

    private val lock = Any()
    private var abandoned = false
    private var accepted = false
    private var createdId: String? = null

    /** Gọi nhiều lần (xoay màn hình, recompose) vẫn chỉ tạo một thực đơn. */
    fun start(days: Int, servings: Int?) {
        if (_uiState.value != GeneratingUiState.Idle) return
        this.days = days
        this.servings = servings
        generate()
    }

    fun retry() {
        if (_uiState.value is GeneratingUiState.Error) generate()
    }

    /** Màn hình gọi ngay trước khi chuyển sang thực đơn: giữ lại thực đơn và chọn nó làm thực đơn đang xem. */
    fun accept(planId: String) {
        synchronized(lock) { accepted = true }
        repository.selectPlan(planId)
    }

    private fun generate() {
        _uiState.value = GeneratingUiState.Running
        // appScope (sống cùng tiến trình) có chủ đích: request phải chạy xong dù màn hình đã bị đóng.
        repository.appScope.launch {
            val result = repository.createPlan(
                days = days,
                servings = servings,
                startDate = LocalDate.now().toString(),
                requestId = requestId,
            )
            result
                .onSuccess { plan ->
                    val dropIt = synchronized(lock) {
                        createdId = plan.id
                        abandoned && !accepted
                    }
                    if (dropIt) {
                        repository.deletePlan(plan.id) // người dùng đã rời màn: dọn thực đơn vừa tạo
                    } else {
                        _uiState.value = GeneratingUiState.Done(plan.id)
                    }
                }
                .onFailure { e ->
                    if (!synchronized(lock) { abandoned }) _uiState.value = GeneratingUiState.Error(e.message.orEmpty())
                }
        }
    }

    override fun onCleared() {
        val toDelete = synchronized(lock) {
            if (accepted) return
            abandoned = true
            createdId
        }
        // Đã tạo xong nhưng chưa nhận: xóa ngay. Đang tạo: generate() sẽ tự xóa khi request hoàn tất.
        if (toDelete != null) repository.appScope.launch { repository.deletePlan(toDelete) }
    }

    companion object {
        private const val KEY_REQUEST_ID = "requestId"
    }
}
