package vn.edu.uth.mealmate.data.local

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit

/** Cài đặt thông báo (màn S14), lưu theo từng tài khoản. */
data class NotificationSettings(
    val mealReminderOn: Boolean = true,
    val mealLeadMinutes: Int = 30,
    val marketReminderOn: Boolean = true,
    val budgetAlertOn: Boolean = true,
    val budgetThreshold: Int = 85,
    val weeklySummaryOn: Boolean = true,
    val recipeSuggestionOn: Boolean = true,
)

/** Lưu cài đặt thông báo và các id thông báo đã đọc vào SharedPreferences, riêng cho từng userId. */
object NotificationPrefsStore {
    private const val PREFS_NAME = "mealmate_notifications"

    private var prefs: SharedPreferences? = null

    fun init(context: Context) {
        if (prefs != null) return
        prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    private fun k(userId: String?, name: String) = "${userId ?: "guest"}_$name"

    fun load(userId: String?): NotificationSettings {
        val p = prefs ?: return NotificationSettings()
        val d = NotificationSettings()
        return NotificationSettings(
            mealReminderOn = p.getBoolean(k(userId, "meal_on"), d.mealReminderOn),
            mealLeadMinutes = p.getInt(k(userId, "meal_lead"), d.mealLeadMinutes),
            marketReminderOn = p.getBoolean(k(userId, "market_on"), d.marketReminderOn),
            budgetAlertOn = p.getBoolean(k(userId, "budget_on"), d.budgetAlertOn),
            budgetThreshold = p.getInt(k(userId, "budget_threshold"), d.budgetThreshold),
            weeklySummaryOn = p.getBoolean(k(userId, "weekly_on"), d.weeklySummaryOn),
            recipeSuggestionOn = p.getBoolean(k(userId, "suggest_on"), d.recipeSuggestionOn),
        )
    }

    fun save(userId: String?, s: NotificationSettings) {
        prefs?.edit {
            putBoolean(k(userId, "meal_on"), s.mealReminderOn)
            putInt(k(userId, "meal_lead"), s.mealLeadMinutes)
            putBoolean(k(userId, "market_on"), s.marketReminderOn)
            putBoolean(k(userId, "budget_on"), s.budgetAlertOn)
            putInt(k(userId, "budget_threshold"), s.budgetThreshold)
            putBoolean(k(userId, "weekly_on"), s.weeklySummaryOn)
            putBoolean(k(userId, "suggest_on"), s.recipeSuggestionOn)
        }
    }

    fun readIds(userId: String?): Set<String> =
        prefs?.getStringSet(k(userId, "read_ids"), emptySet()).orEmpty().toSet()

    fun markRead(userId: String?, ids: Collection<String>) {
        val next = readIds(userId) + ids
        prefs?.edit { putStringSet(k(userId, "read_ids"), next) }
    }
}
