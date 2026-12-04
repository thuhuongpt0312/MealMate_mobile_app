package vn.edu.uth.mealmate.data.local

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import vn.edu.uth.mealmate.data.session.SessionManager

/**
 * S12 · Món yêu thích, lưu id món trên máy theo từng tài khoản (key "recipe_ids_<userId>"),
 * nên hai tài khoản dùng chung một máy không thấy tim của nhau. Backend chưa có API yêu thích.
 * Gọi [init] một lần trong MainActivity.
 */
object FavoritesStore {
    private const val PREFS_NAME = "mealmate_favorites"
    private const val KEY_PREFIX = "recipe_ids_"

    private var prefs: SharedPreferences? = null

    private val _ids = MutableStateFlow<Set<String>>(emptySet())
    val ids: StateFlow<Set<String>> = _ids.asStateFlow()

    // Scope của tiến trình: theo dõi đổi tài khoản suốt vòng đời app, không gắn với màn hình nào.
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    private fun key(userId: String?) = KEY_PREFIX + (userId ?: "guest")

    fun init(context: Context) {
        if (prefs != null) return
        prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        scope.launch {
            SessionManager.userId.collect { userId -> _ids.value = read(userId) }
        }
    }

    private fun read(userId: String?): Set<String> =
        // Copy ra Set mới: Set trả về từ getStringSet không được sửa trực tiếp
        prefs?.getStringSet(key(userId), emptySet()).orEmpty().toSet()

    fun isFavorite(id: String): Boolean = id in _ids.value

    fun toggle(id: String) {
        val next = if (id in _ids.value) _ids.value - id else _ids.value + id
        _ids.value = next
        prefs?.edit { putStringSet(key(SessionManager.userId.value), next) }
    }
}
