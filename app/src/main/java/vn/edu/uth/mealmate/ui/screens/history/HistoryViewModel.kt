package vn.edu.uth.mealmate.ui.screens.history

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.repository.MealMateRepository

sealed interface HistoryUiState {
    data object Loading : HistoryUiState
    data class Success(val plans: List<MealPlanDto>, val total: Int, val message: String? = null) : HistoryUiState
    data class Error(val message: String) : HistoryUiState
}

class HistoryViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow<HistoryUiState>(HistoryUiState.Loading)
    val uiState: StateFlow<HistoryUiState> = _uiState.asStateFlow()

    private var loadJob: Job? = null

    init {
        // Tạo thực đơn mới (đổi thực đơn đang chọn) thì tải lại danh sách, không nháy màn hình đang tải
        viewModelScope.launch {
            kotlinx.coroutines.flow.combine(repository.activePlanId, repository.planRevision) { _, _ -> }.collect { loadHistory(showLoading = _uiState.value !is HistoryUiState.Success) }
        }
    }

    fun loadHistory(showLoading: Boolean = true) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            if (showLoading) _uiState.value = HistoryUiState.Loading
            repository.getPlans()
                .onSuccess { _uiState.value = HistoryUiState.Success(it, it.size) }
                .onFailure { _uiState.value = HistoryUiState.Error(it.message.orEmpty()) }
        }
    }

    /** Xóa thực đơn (và danh sách mua sắm của nó). Xóa thực đơn đang xem thì repository tự reset activePlanId. */
    fun deletePlan(id: String) {
        viewModelScope.launch {
            repository.deletePlan(id)
                .onSuccess {
                    _uiState.update { st ->
                        if (st is HistoryUiState.Success) {
                            val plans = st.plans.filterNot { it.id == id }
                            st.copy(plans = plans, total = plans.size, message = "Đã xóa thực đơn")
                        } else st
                    }
                }
                .onFailure { e ->
                    _uiState.update { st -> if (st is HistoryUiState.Success) st.copy(message = e.message) else st }
                }
        }
    }

    fun clearMessage() {
        _uiState.update { st -> if (st is HistoryUiState.Success) st.copy(message = null) else st }
    }

    /** Chọn một tuần để xem lại ở tab Thực đơn và Mua sắm. */
    fun openPlan(id: String) = repository.selectPlan(id)
}
