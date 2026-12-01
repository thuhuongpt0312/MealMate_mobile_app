package vn.edu.uth.mealmate.ui.screens.shopping

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.remote.ShoppingListDto
import vn.edu.uth.mealmate.data.repository.MealMateRepository

sealed interface ShoppingUiState {
    data object Loading : ShoppingUiState
    data class Success(
        val plan: MealPlanDto,
        val list: ShoppingListDto,
        /** Lỗi khi tick một món, hiển thị nhưng vẫn giữ danh sách. */
        val message: String? = null,
        /** Các món đang chờ server xác nhận, chạm lại vào món này bị bỏ qua. */
        val pending: Set<String> = emptySet(),
    ) : ShoppingUiState
    data object NoPlan : ShoppingUiState
    data class Error(val message: String) : ShoppingUiState
}

/** S09 · Danh sách mua sắm của thực đơn đang chọn. */
class ShoppingViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow<ShoppingUiState>(ShoppingUiState.Loading)
    val uiState: StateFlow<ShoppingUiState> = _uiState.asStateFlow()

    private var loadJob: Job? = null

    init {
        viewModelScope.launch {
            kotlinx.coroutines.flow.combine(repository.activePlanId, repository.planRevision) { _, _ -> }.collect { load() }
        }
    }

    /** Hủy lần tải trước (nếu còn chạy) để kết quả cũ không đè lên kết quả mới. */
    fun load() {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            _uiState.value = ShoppingUiState.Loading
            val plan = repository.getActivePlan().getOrElse {
                _uiState.value = ShoppingUiState.Error(it.message.orEmpty())
                return@launch
            }
            if (plan == null) {
                _uiState.value = ShoppingUiState.NoPlan
                return@launch
            }
            repository.getShoppingList(plan.id)
                .onSuccess { list ->
                    // Chỉ sắp xếp (món chưa mua lên trước) khi tải lại; khi tick giữ nguyên vị trí để chạm lần 2 không trúng món khác
                    val sorted = list.copy(items = list.items.sortedBy { it.bought })
                    _uiState.value = ShoppingUiState.Success(plan, sorted)
                }
                .onFailure { _uiState.value = ShoppingUiState.Error(it.message.orEmpty()) }
        }
    }

    /**
     * Đổi trạng thái ngay trên màn hình, gọi API sau. Món đang chờ server thì bỏ qua lần chạm tiếp theo;
     * lỗi thì trả về đúng giá trị TRƯỚC khi bấm và báo cho người dùng.
     */
    fun toggleBought(itemId: String) {
        val current = _uiState.value as? ShoppingUiState.Success ?: return
        if (itemId in current.pending) return
        val item = current.list.items.find { it.id == itemId } ?: return
        val previous = item.bought
        val planId = current.plan.id
        setBought(itemId, !previous, message = null, pending = true)
        viewModelScope.launch {
            repository.setBought(planId, itemId, !previous)
                .onSuccess { markDone(itemId) }
                .onFailure {
                    setBought(itemId, previous, message = it.message, pending = false)
                }
        }
    }

    private fun markDone(itemId: String) {
        _uiState.update { if (it is ShoppingUiState.Success) it.copy(pending = it.pending - itemId) else it }
    }

    fun clearMessage() {
        _uiState.update { if (it is ShoppingUiState.Success) it.copy(message = null) else it }
    }

    private fun setBought(itemId: String, bought: Boolean, message: String?, pending: Boolean) {
        _uiState.update { state ->
            if (state !is ShoppingUiState.Success) return@update state
            val items = state.list.items.map { if (it.id == itemId) it.copy(bought = bought) else it }
            state.copy(
                list = state.list.copy(items = items, remaining = items.filterNot { it.bought }.sumOf { it.cost }),
                message = message,
                pending = if (pending) state.pending + itemId else state.pending - itemId,
            )
        }
    }
}
