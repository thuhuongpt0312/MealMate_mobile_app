package vn.edu.uth.mealmate.ui.screens.setup

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.remote.PreferencesDto
import vn.edu.uth.mealmate.data.repository.MealMateRepository

/** S03 · Ba bước: số người → mục tiêu → ngân sách và món cần tránh. */
data class SetupUiState(
    val step: Int = 1,
    val servings: Int = 2,
    val goal: String = GOALS.first(),
    val weeklyBudget: Long = 700_000,
    val avoid: Set<String> = emptySet(),
    /** Giữ nguyên khẩu vị đã lưu trên server (màn này chưa cho sửa). */
    val tastes: List<String> = emptyList(),
    val saving: Boolean = false,
    val error: String? = null,
    /** Đang tải tùy chọn hiện có từ server. */
    val loading: Boolean = true,
    /** Tải tùy chọn thất bại: không cho lưu để khỏi ghi đè bằng giá trị mặc định. */
    val loadError: String? = null,
    val maxServings: Int = MealMateRepository.DEFAULT_MAX_SERVINGS,
    /** Tình trạng sức khỏe đang chọn (mã như server: GOUT, LIVER...). */
    val healthConditions: Set<String> = emptySet(),
    /** Danh sách tình trạng để chọn: lấy từ server, lỗi thì dùng [DEFAULT_HEALTH_OPTIONS]. */
    val healthOptions: List<HealthOption> = DEFAULT_HEALTH_OPTIONS,
    val healthDisclaimer: String = DEFAULT_HEALTH_DISCLAIMER,
    val healthTouched: Boolean = false,
    val healthNone: Boolean = false,
) {
    companion object {
        const val STEPS = 3
        val GOALS = listOf("Ăn uống cân bằng", "Giảm cân lành mạnh", "Tăng cơ", "Tiết kiệm chi phí")
        val AVOID_OPTIONS = listOf("Hải sản", "Thịt bò", "Thịt heo", "Thịt gà", "Trứng", "Sữa", "Đậu phộng", "Đồ cay")
        /** Khớp danh sách ở web (setup.js) và GET me/health-conditions. */
        val DEFAULT_HEALTH_OPTIONS = listOf(
            HealthOption("OBESITY", "Thừa cân / béo phì"),
            HealthOption("GOUT", "Gout"),
            HealthOption("LIVER", "Bệnh gan"),
            HealthOption("TODDLER", "Có trẻ dưới 3 tuổi"),
            HealthOption("DIABETES", "Tiểu đường"),
            HealthOption("HYPERTENSION", "Cao huyết áp"),
        )
        const val DEFAULT_HEALTH_DISCLAIMER = "Gợi ý dinh dưỡng chỉ để tham khảo, không thay thế tư vấn của bác sĩ."
        const val BUDGET_STEP = 50_000L
        const val MIN_BUDGET = 100_000L
        const val MAX_BUDGET = 5_000_000L
    }
}

data class HealthOption(val key: String, val label: String)

class SetupViewModel(
    private val repository: MealMateRepository = MealMateRepository.instance,
) : ViewModel() {

    private val _uiState = MutableStateFlow(SetupUiState())
    val uiState: StateFlow<SetupUiState> = _uiState.asStateFlow()

    init {
        load()
    }

    /** Điền sẵn tùy chọn đang có; lỗi thì báo và cho thử lại, không cho lưu đè giá trị mặc định. */
    fun load() {
        _uiState.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            val max = repository.getMaxServings()
            // Danh sách tình trạng sức khỏe là phần phụ: lỗi thì dùng danh sách có sẵn
            val health = repository.getHealthConditions().getOrNull()
            val options = health?.items.orEmpty()
                .mapNotNull { dto -> dto.key?.takeIf { it.isNotBlank() }?.let { HealthOption(it, dto.label?.takeIf { l -> l.isNotBlank() } ?: it) } }
                .ifEmpty { SetupUiState.DEFAULT_HEALTH_OPTIONS }
            repository.getPreferences()
                .onSuccess { prefs ->
                    _uiState.update {
                        it.copy(
                            loading = false,
                            maxServings = max,
                            servings = prefs.servings.coerceIn(1, max),
                            goal = prefs.goal,
                            weeklyBudget = prefs.weeklyBudget,
                            avoid = prefs.avoid.toSet(),
                            tastes = prefs.tastes,
                            healthConditions = prefs.healthConditions.orEmpty().toSet(),
                            healthOptions = options,
                            healthDisclaimer = health?.disclaimer?.takeIf { d -> d.isNotBlank() } ?: SetupUiState.DEFAULT_HEALTH_DISCLAIMER,
                            healthTouched = prefs.healthConfirmed == true || !prefs.healthConditions.isNullOrEmpty(),
                            healthNone = prefs.healthConfirmed == true && prefs.healthConditions.isNullOrEmpty(),
                        )
                    }
                }
                .onFailure { e -> _uiState.update { it.copy(loading = false, loadError = e.message.orEmpty(), maxServings = max) } }
        }
    }

    fun setServings(value: Int) = _uiState.update { it.copy(servings = value.coerceIn(1, it.maxServings)) }

    fun setGoal(value: String) = _uiState.update { it.copy(goal = value) }

    fun changeBudget(delta: Long) = _uiState.update {
        it.copy(weeklyBudget = (it.weeklyBudget + delta).coerceIn(SetupUiState.MIN_BUDGET, SetupUiState.MAX_BUDGET))
    }

    fun toggleAvoid(item: String) = _uiState.update {
        it.copy(avoid = if (item in it.avoid) it.avoid - item else it.avoid + item)
    }

    fun toggleHealth(key: String) = _uiState.update {
        it.copy(
            healthConditions = if (key in it.healthConditions) it.healthConditions - key else it.healthConditions + key,
            healthTouched = true,
            healthNone = false,
        )
    }

    fun selectNoHealth() = _uiState.update {
        it.copy(healthConditions = emptySet(), healthTouched = true, healthNone = true)
    }

    /** Trả về false nếu đang ở bước đầu (để màn hình tự đóng). */
    fun back(): Boolean {
        val step = _uiState.value.step
        if (step <= 1) return false
        _uiState.update { it.copy(step = step - 1, error = null) }
        return true
    }

    /** Sang bước sau; ở bước cuối thì lưu lên server rồi gọi [onFinished]. */
    fun next(onFinished: () -> Unit) {
        val state = _uiState.value
        if (state.saving || state.loading || state.loadError != null) return
        if (state.step < SetupUiState.STEPS) {
            _uiState.update { it.copy(step = it.step + 1) }
            return
        }
        _uiState.update { it.copy(saving = true, error = null) }
        viewModelScope.launch {
            val prefs = PreferencesDto(
                servings = state.servings,
                goal = state.goal,
                weeklyBudget = state.weeklyBudget,
                tastes = state.tastes,
                avoid = state.avoid.toList(),
                // Chỉ gửi healthConditions khi người dùng đã chọn (kể cả "Không ai bị bệnh"), để không bật nhầm healthConfirmed
                healthConditions = if (state.healthTouched) state.healthConditions.toList() else null,
            )
            repository.updatePreferences(prefs)
                .onSuccess {
                    _uiState.update { it.copy(saving = false) }
                    onFinished()
                }
                .onFailure { e -> _uiState.update { it.copy(saving = false, error = e.message) } }
        }
    }
}
