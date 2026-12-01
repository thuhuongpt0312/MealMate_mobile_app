package vn.edu.uth.mealmate.data.session

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Giữ token và role đăng nhập, lưu vào SharedPreferences để mở lại app vẫn vào đúng phân hệ (Admin / User).
 * Gọi [init] một lần trong MainActivity trước khi dùng API.
 */
object SessionManager {
    private const val PREFS_NAME = "mealmate_session"
    private const val KEY_TOKEN = "token"
    private const val KEY_ROLE = "role"
    private const val KEY_USER_ID = "user_id"

    private var prefs: SharedPreferences? = null

    private val _token = MutableStateFlow<String?>(null)
    val token: StateFlow<String?> = _token.asStateFlow()

    private val _role = MutableStateFlow<String?>(null)
    val role: StateFlow<String?> = _role.asStateFlow()

    /** Lý do bị đăng xuất tự động (401 / tài khoản bị khóa), màn Đăng nhập hiển thị rồi gọi [consumeLogoutReason]. */
    private val _logoutReason = MutableStateFlow<String?>(null)
    val logoutReason: StateFlow<String?> = _logoutReason.asStateFlow()

    fun consumeLogoutReason() {
        _logoutReason.value = null
    }

    private val _userId = MutableStateFlow<String?>(null)
    /** Id người dùng đang đăng nhập, để lưu dữ liệu cục bộ (yêu thích, cài đặt thông báo) riêng cho từng tài khoản. */
    val userId: StateFlow<String?> = _userId.asStateFlow()

    val isLoggedIn: Boolean
        get() = _token.value != null

    val isAdmin: Boolean
        get() = _role.value == "admin"

    fun init(context: Context) {
        if (prefs != null) return
        prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).also {
            _token.value = it.getString(KEY_TOKEN, null)
            _role.value = it.getString(KEY_ROLE, null)
            _userId.value = it.getString(KEY_USER_ID, null)
        }
    }

    fun save(token: String, role: String = "user", userId: String? = null) {
        _logoutReason.value = null
        _token.value = token
        _role.value = role
        _userId.value = userId
        prefs?.edit {
            putString(KEY_TOKEN, token)
            putString(KEY_ROLE, role)
            if (userId != null) putString(KEY_USER_ID, userId) else remove(KEY_USER_ID)
        }
    }

    fun saveUserId(userId: String) {
        _userId.value = userId
        prefs?.edit { putString(KEY_USER_ID, userId) }
    }

    fun saveRole(role: String) {
        _role.value = role
        prefs?.edit { putString(KEY_ROLE, role) }
    }

    /** Đăng xuất hoặc token hết hạn (server trả 401). */
    fun clear(reason: String? = null) {
        if (reason != null) _logoutReason.value = reason
        _token.value = null
        _role.value = null
        _userId.value = null
        prefs?.edit {
            remove(KEY_TOKEN)
            remove(KEY_ROLE)
            remove(KEY_USER_ID)
        }
    }
}
