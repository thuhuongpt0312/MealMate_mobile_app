package vn.edu.uth.mealmate.data.remote

import com.google.gson.JsonElement
import okhttp3.RequestBody
import retrofit2.http.Body
import retrofit2.http.POST
import retrofit2.http.Path

/** Quét hóa đơn / ảnh đồ ăn. Mọi trường đều nullable để thiếu trường thì bỏ qua, không crash. */
interface ScanApi {
    @POST("me/pantry/scan")
    suspend fun scan(@Body body: ScanRequest): ScanDraftDto

    /** Body dựng tay (JSON) để gửi được `expiresOn: null` = bỏ hạn dùng. */
    @POST("me/pantry/scan/{id}/commit")
    suspend fun commit(@Path("id") id: String, @Body body: RequestBody): ScanCommitResponse
}

/** `image` = "data:image/jpeg;base64,…" */
data class ScanRequest(val image: String)

data class ScanDraftDto(
    val id: String? = null,
    /** receipt | order | groceries | other */
    val kind: String? = null,
    val store: String? = null,
    val date: String? = null,
    val total: Long? = null,
    val items: List<ScanItemDto>? = null,
    val skipped: List<ScanSkippedDto>? = null,
)

data class ScanItemDto(
    val key: String? = null,
    val text: String? = null,
    val name: String? = null,
    val ingredientId: String? = null,
    val isNew: Boolean? = null,
    val amount: Double? = null,
    val unit: String? = null,
    val price: Long? = null,
    val expiresOn: String? = null,
    val confident: Boolean? = null,
    val usable: Boolean? = null,
)

data class ScanSkippedDto(val text: String? = null, val reason: String? = null)

data class ScanCommitResponse(
    val added: List<JsonElement>? = null,
    val ticked: Int? = null,
)

val scanApi: ScanApi by lazy { ApiClient.retrofit.create(ScanApi::class.java) }
