package vn.edu.uth.mealmate.data.remote

import okhttp3.OkHttpClient
import org.json.JSONObject
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import vn.edu.uth.mealmate.BuildConfig
import vn.edu.uth.mealmate.data.session.SessionManager

object ApiClient {
    const val CODE_ACCOUNT_LOCKED = "ACCOUNT_LOCKED"
    const val CODE_ADMIN_REQUIRED = "ADMIN_REQUIRED"
    const val CODE_MAINTENANCE = "MAINTENANCE"
    const val MSG_SESSION_EXPIRED = "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại"
    const val MSG_ACCOUNT_LOCKED = "Tài khoản đã bị khóa"

    /** Lấy từ BuildConfig (xem app/build.gradle.kts), luôn có dấu / ở cuối. */
    val BASE_URL: String = BuildConfig.API_BASE_URL

    private val client = OkHttpClient.Builder()
        .addInterceptor { chain ->
            val token = SessionManager.token.value
            val request = chain.request().newBuilder().apply {
                token?.let { header("Authorization", "Bearer $it") }
            }.build()
            val response = chain.proceed(request)
            // Token hết hạn / tài khoản bị khóa → xóa phiên để app quay về đăng nhập kèm lý do
            if (token != null && token == SessionManager.token.value) {
                if (response.code == 401) {
                    SessionManager.clear(MSG_SESSION_EXPIRED)
                } else if (response.code == 403) {
                    val code = runCatching {
                        JSONObject(response.peekBody(8192).string()).optString("code")
                    }.getOrDefault("")
                    if (code == CODE_ACCOUNT_LOCKED) SessionManager.clear(MSG_ACCOUNT_LOCKED)
                }
            }
            response
        }
        .apply {
            // Chỉ log request ở bản debug để không lộ token/mật khẩu trong logcat của bản release
            if (BuildConfig.DEBUG) addInterceptor(HttpLoggingInterceptor().setLevel(HttpLoggingInterceptor.Level.BODY))
        }
        .build()

    val api: MealMateApi = Retrofit.Builder()
        .baseUrl(BASE_URL)
        .client(client)
        .addConverterFactory(GsonConverterFactory.create())
        .build()
        .create(MealMateApi::class.java)
}
