package vn.edu.uth.mealmate.ui.screens.scan

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.util.Base64
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.io.ByteArrayOutputStream
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import vn.edu.uth.mealmate.data.remote.ScanDraftDto
import vn.edu.uth.mealmate.data.remote.ScanRequest
import vn.edu.uth.mealmate.data.remote.scanApi
import vn.edu.uth.mealmate.data.remote.toUserErrorMessage
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.util.formatAmount
import vn.edu.uth.mealmate.util.parseAmount

enum class ScanMode(val apiValue: String, val label: String) {
    Purchase("purchase", "Vừa mua"),
    Inventory("inventory", "Đang có sẵn"),
}

/** Một dòng trên màn xác nhận. [amount] giữ dạng chữ để người dùng gõ dở được; [expiresOn] dạng YYYY-MM-DD. */
data class ScanRow(
    val key: String,
    val name: String,
    val text: String,
    val price: Long?,
    val isNew: Boolean,
    val recognized: Boolean,
    /** Không chắc: `!confident` hoặc chưa nhận ra nguyên liệu. */
    val unsure: Boolean,
    val keep: Boolean = true,
    val amount: String,
    val unit: String,
    val expiresOn: String?,
)

sealed interface ScanUiState {
    /** Chưa chọn ảnh (hoặc vừa lỗi). */
    data class Idle(val error: String? = null) : ScanUiState

    data object Reading : ScanUiState

    data class Review(
        val draftId: String,
        val kind: String,
        val store: String?,
        val date: String?,
        val total: Long?,
        val rows: List<ScanRow>,
        val skipped: List<String>,
        val mode: ScanMode,
        val committing: Boolean = false,
        val error: String? = null,
    ) : ScanUiState {
        val keptCount: Int get() = rows.count { it.keep }
        val unsureCount: Int get() = rows.count { it.unsure }
    }
}

/** Quét hóa đơn / ảnh đồ ăn → xác nhận → cất vào tủ bếp. Server không lưu ảnh. */
class ScanViewModel : ViewModel() {

    private val _uiState = MutableStateFlow<ScanUiState>(ScanUiState.Idle())
    val uiState: StateFlow<ScanUiState> = _uiState.asStateFlow()

    /** Số món đã cất (kèm số món tick bên danh sách đi chợ); màn hình đọc một lần rồi gọi [consumeDone]. */
    private val _done = MutableStateFlow<Pair<Int, Int>?>(null)
    val done: StateFlow<Pair<Int, Int>?> = _done.asStateFlow()

    fun consumeDone() {
        _done.value = null
        _uiState.value = ScanUiState.Idle()
    }

    fun showError(message: String) {
        _uiState.value = ScanUiState.Idle(message)
    }

    /** Thu nhỏ ảnh rồi gửi lên server đọc. [cleanup] chạy ngay khi đọc xong ảnh (xóa file chụp tạm). */
    fun scan(resolver: ContentResolver, uri: Uri, cleanup: (() -> Unit)? = null) {
        if (_uiState.value is ScanUiState.Reading) return
        _uiState.value = ScanUiState.Reading
        viewModelScope.launch {
            try {
                val dataUrl = withContext(Dispatchers.IO) {
                    try {
                        prepareImage(resolver, uri)
                    } finally {
                        runCatching { cleanup?.invoke() }
                    }
                }
                if (dataUrl == null) {
                    _uiState.value = ScanUiState.Idle("Không đọc được ảnh này. Hãy thử ảnh JPEG hoặc chụp lại.")
                    return@launch
                }
                val draft = scanApi.scan(ScanRequest(dataUrl))
                _uiState.value = draft.toReview()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Throwable) {
                _uiState.value = ScanUiState.Idle(e.toUserErrorMessage())
            }
        }
    }

    fun setMode(mode: ScanMode) = updateReview { it.copy(mode = mode) }

    fun toggleKeep(key: String) = updateRow(key) { it.copy(keep = !it.keep) }

    fun editRow(key: String, amount: String, unit: String, expiresOn: String?) =
        updateRow(key) { it.copy(amount = amount, unit = unit.trim(), expiresOn = expiresOn) }

    /** Bỏ bản nháp, quay lại bước chọn ảnh. */
    fun discard() {
        if (_uiState.value is ScanUiState.Review && (_uiState.value as ScanUiState.Review).committing) return
        _uiState.value = ScanUiState.Idle()
    }

    fun commit() {
        val review = _uiState.value as? ScanUiState.Review ?: return
        if (review.committing || review.keptCount == 0) return

        val items = JSONArray()
        for (row in review.rows) {
            if (!row.keep) continue
            val amount = parseAmount(row.amount)
            if (amount == null || amount <= 0) {
                return updateReview { it.copy(error = "Số lượng của \"${row.name}\" phải lớn hơn 0") }
            }
            if (row.unit.isBlank()) {
                return updateReview { it.copy(error = "Nhập đơn vị cho \"${row.name}\"") }
            }
            items.put(
                JSONObject()
                    .put("key", row.key)
                    .put("amount", amount)
                    .put("unit", row.unit.trim())
                    .put("expiresOn", row.expiresOn ?: JSONObject.NULL),
            )
        }
        val body = JSONObject().put("mode", review.mode.apiValue).put("items", items)
            .toString().toRequestBody("application/json".toMediaType())

        updateReview { it.copy(committing = true, error = null) }
        viewModelScope.launch {
            try {
                val result = scanApi.commit(review.draftId, body)
                if (review.mode == ScanMode.Purchase) {
                    val repo = MealMateRepository.instance
                    repo.selectPlan(repo.activePlanId.value)
                }
                _done.value = (result.added?.size ?: review.keptCount) to (result.ticked ?: 0)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Throwable) {
                updateReview { it.copy(committing = false, error = e.toUserErrorMessage()) }
            }
        }
    }

    private fun updateRow(key: String, transform: (ScanRow) -> ScanRow) = updateReview { review ->
        review.copy(rows = review.rows.map { if (it.key == key) transform(it) else it }, error = null)
    }

    private fun updateReview(transform: (ScanUiState.Review) -> ScanUiState.Review) {
        _uiState.update { if (it is ScanUiState.Review) transform(it) else it }
    }
}

private fun ScanDraftDto.toReview(): ScanUiState.Review {
    val rows = items.orEmpty().mapIndexedNotNull { index, item ->
        val name = item.name?.trim().orEmpty().ifEmpty { item.text?.trim().orEmpty() }
        if (name.isEmpty()) return@mapIndexedNotNull null
        val recognized = !item.ingredientId.isNullOrBlank()
        ScanRow(
            key = item.key ?: index.toString(),
            name = name.replaceFirstChar { it.uppercase() },
            text = item.text.orEmpty(),
            price = item.price?.takeIf { it > 0 },
            isNew = item.isNew == true,
            recognized = recognized,
            unsure = item.confident == false || !recognized,
            amount = formatAmount(item.amount ?: 1.0),
            unit = item.unit.orEmpty(),
            expiresOn = item.expiresOn?.takeIf { it.isNotBlank() },
        )
    }
    // Dòng không chắc xếp đầu để người dùng kiểm tra trước (sortedBy ổn định, giữ nguyên thứ tự còn lại)
    val ordered = rows.sortedBy { if (it.unsure) 0 else 1 }
    val kind = kind ?: "receipt"
    return ScanUiState.Review(
        draftId = id.orEmpty(),
        kind = kind,
        store = store?.takeIf { it.isNotBlank() },
        date = date,
        total = total?.takeIf { it > 0 } ?: ordered.sumOf { it.price ?: 0L }.takeIf { it > 0 },
        rows = ordered,
        skipped = skipped.orEmpty().mapNotNull { it.text?.takeIf { t -> t.isNotBlank() } },
        // Hóa đơn / đơn online / ảnh đồ vừa mua = vừa mua; còn lại (tủ lạnh/kệ bếp/khác) = đang có sẵn
        mode = if (kind in setOf("groceries", "receipt", "order")) ScanMode.Purchase else ScanMode.Inventory,
    )
}

private const val MAX_SIDE = 1600
private const val JPEG_QUALITY = 85

/**
 * Thu nhỏ cạnh dài về tối đa 1600 px, xoay đúng chiều theo EXIF, nén JPEG rồi trả "data:image/jpeg;base64,…".
 * null nếu không đọc được ảnh (ví dụ định dạng máy không giải mã được).
 */
private fun prepareImage(resolver: ContentResolver, uri: Uri): String? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    // Với inJustDecodeBounds, decodeStream luôn trả null – chỉ đọc kích thước vào bounds
    (resolver.openInputStream(uri) ?: return null).use { BitmapFactory.decodeStream(it, null, bounds) }
    val longest = maxOf(bounds.outWidth, bounds.outHeight)
    if (longest <= 0) return null

    var sample = 1
    while (longest / (sample * 2) >= MAX_SIDE) sample *= 2
    val decoded = resolver.openInputStream(uri)?.use {
        BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
    } ?: return null

    val orientation = runCatching {
        resolver.openInputStream(uri)?.use {
            ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        }
    }.getOrNull() ?: ExifInterface.ORIENTATION_NORMAL

    val scale = minOf(1f, MAX_SIDE.toFloat() / maxOf(decoded.width, decoded.height))
    val matrix = Matrix().apply {
        postScale(scale, scale)
        when (orientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> postRotate(270f)
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> postScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> postScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> { postRotate(90f); postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_TRANSVERSE -> { postRotate(270f); postScale(-1f, 1f) }
        }
    }
    val result = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    val out = ByteArrayOutputStream()
    result.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
    if (result !== decoded) decoded.recycle()
    result.recycle()
    return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
}
