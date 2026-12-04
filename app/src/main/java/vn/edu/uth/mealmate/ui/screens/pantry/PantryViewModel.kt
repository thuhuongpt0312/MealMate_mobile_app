package vn.edu.uth.mealmate.ui.screens.pantry

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.PantryItemDto
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.util.formatQuantity

sealed interface PantryUiState {
    data object Loading : PantryUiState
    data class Success(
        val items: List<PantryItemDto>,
        /** Lỗi khi thêm/xóa, vẫn giữ danh sách đang có. */
        val message: String? = null,
        val saving: Boolean = false,
    ) : PantryUiState
    data class Error(val message: String) : PantryUiState
}

/** Trạng thái ô nhập nhanh bằng chữ ("trứng 10, 4 quả cà chua"). */
data class QuickAddState(
    val busy: Boolean = false,
    /** "Trứng gà 10 quả, Cà chua 4 quả" – những món vừa cất vào tủ. */
    val addedText: String? = null,
    /** Các cụm server chưa nhận ra. */
    val unknown: List<String> = emptyList(),
    val error: String? = null,
)

/** S10 · Tủ bếp. Nguyên liệu trong tủ được trừ ra khi tạo thực đơn mới. */
class PantryViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow<PantryUiState>(PantryUiState.Loading)
    val uiState: StateFlow<PantryUiState> = _uiState.asStateFlow()

    private val _quick = MutableStateFlow(QuickAddState())
    val quick: StateFlow<QuickAddState> = _quick.asStateFlow()

    init {
        loadPantry()
    }

    /**
     * Nhập nhanh một dòng chữ. [onDone] nhận phần chưa hiểu (nối bằng dấu phẩy, rỗng nếu hiểu hết)
     * để màn hình giữ lại trong ô cho người dùng sửa.
     */
    fun quickAdd(text: String, onDone: (leftover: String) -> Unit) {
        val clean = text.trim()
        if (_quick.value.busy) return
        if (clean.isEmpty()) {
            _quick.value = QuickAddState(error = "Nhập đồ bạn đang có, ví dụ: trứng 10, 4 quả cà chua")
            return
        }
        _quick.value = QuickAddState(busy = true)
        viewModelScope.launch {
            repository.quickAddPantry(clean)
                .onSuccess { res ->
                    val added = res.added.orEmpty().filter { !it.name.isNullOrBlank() }
                    val unknown = res.unknown.orEmpty().filter { it.isNotBlank() }
                    _quick.value = QuickAddState(
                        addedText = added.takeIf { it.isNotEmpty() }?.joinToString(", ") { a ->
                            val qty = a.amount?.let { formatQuantity(it, a.unit.orEmpty()) }.orEmpty()
                            listOf(a.name, qty).filter { !it.isNullOrBlank() }.joinToString(" ") +
                                if (a.guessed == true) " (ước lượng)" else ""
                        },
                        unknown = unknown,
                    )
                    if (added.isNotEmpty()) {
                        repository.getPantry().onSuccess { items ->
                            _uiState.update { st -> if (st is PantryUiState.Success) st.copy(items = items) else st }
                        }
                    }
                    onDone(unknown.joinToString(", "))
                }
                .onFailure { e -> _quick.value = QuickAddState(error = e.message) }
        }
    }

    fun loadPantry() {
        viewModelScope.launch {
            _uiState.value = PantryUiState.Loading
            repository.getPantry()
                .onSuccess { _uiState.value = PantryUiState.Success(it) }
                .onFailure { _uiState.value = PantryUiState.Error(it.message.orEmpty()) }
        }
    }

    /** [onSuccess] dùng để đóng hộp thoại thêm nguyên liệu. */
    fun addPantryItem(name: String, amount: Double?, unit: String, onSuccess: () -> Unit = {}) {
        val current = _uiState.value as? PantryUiState.Success ?: return
        if (current.saving) return
        when {
            name.isBlank() -> return showMessage("Nhập tên nguyên liệu")
            amount == null || amount <= 0 -> return showMessage("Số lượng phải lớn hơn 0")
            unit.isBlank() -> return showMessage("Nhập đơn vị (g, quả, bó…)")
        }
        _uiState.value = current.copy(saving = true, message = null)
        viewModelScope.launch {
            repository.addPantryItem(name.trim(), amount!!, unit.trim())
                .onSuccess { item ->
                    // Server có thể cộng dồn vào dòng cũ (200 + merged:true) nên tải lại cả danh sách
                    val note = if (item.merged == true) "Đã cộng thêm vào ${item.name}" else null
                    val fresh = repository.getPantry().getOrNull()
                    _uiState.update { st ->
                        if (st !is PantryUiState.Success) return@update st
                        val items = fresh ?: if (item.merged == true) st.items.map { if (it.id == item.id) item else it } else st.items + item
                        st.copy(items = items, saving = false, message = note)
                    }
                    onSuccess()
                }
                .onFailure { error ->
                    _uiState.update { if (it is PantryUiState.Success) it.copy(saving = false, message = error.message) else it }
                }
        }
    }

    /** Xóa ngay trên màn hình, lỗi thì đưa nguyên liệu trở lại vị trí cũ. */
    fun deletePantryItem(id: String) {
        val current = _uiState.value as? PantryUiState.Success ?: return
        val index = current.items.indexOfFirst { it.id == id }
        if (index < 0) return
        val removed = current.items[index]
        _uiState.value = current.copy(items = current.items - removed, message = null)
        viewModelScope.launch {
            repository.deletePantryItem(id).onFailure { error ->
                _uiState.update { state ->
                    if (state !is PantryUiState.Success) return@update state
                    val items = state.items.toMutableList().apply { add(index.coerceAtMost(size), removed) }
                    state.copy(items = items, message = error.message)
                }
            }
        }
    }

    fun clearMessage() {
        _uiState.update { if (it is PantryUiState.Success) it.copy(message = null) else it }
    }

    private fun showMessage(message: String) {
        _uiState.update { if (it is PantryUiState.Success) it.copy(message = message) else it }
    }
}
