package vn.edu.uth.mealmate.data.remote

import org.json.JSONObject
import retrofit2.HttpException
import vn.edu.uth.mealmate.data.model.FoodGroup
import vn.edu.uth.mealmate.data.model.Ingredient
import vn.edu.uth.mealmate.data.model.Meal
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.data.model.PantryItem
import vn.edu.uth.mealmate.data.model.ShoppingItem
import java.io.IOException
import kotlin.math.roundToLong

fun IngredientDto.toDomain(): Ingredient = Ingredient(
    name = name,
    amount = amount,
    unit = unit,
    group = runCatching { FoodGroup.valueOf(group) }.getOrDefault(FoodGroup.OTHER),
    unitPrice = unitPrice.roundToLong(),
)

fun RecipeDto.toDomain(): Meal = Meal(
    id = id,
    name = name,
    slot = runCatching { MealSlot.valueOf(slot) }.getOrDefault(MealSlot.LUNCH),
    minutes = minutes,
    pricePerServing = pricePerServing,
    calories = calories,
    ingredients = ingredients.map { it.toDomain() },
    imageUrl = imageUrl,
    available = available != false,
)

fun PantryItemDto.toDomain(): PantryItem = PantryItem(
    name = name,
    amount = amount,
    unit = unit,
)

fun ShoppingItemDto.toDomain(): ShoppingItem = ShoppingItem(
    name = name,
    amount = amount,
    unit = unit,
    group = runCatching { FoodGroup.valueOf(group) }.getOrDefault(FoodGroup.OTHER),
    cost = cost,
    bought = bought,
)

const val NETWORK_ERROR_MESSAGE = "Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại."

/** Kết quả đọc lỗi: câu thông báo cho người dùng + mã HTTP + `code` trong body (nếu có). */
data class ParsedError(val message: String, val httpCode: Int? = null, val code: String? = null)

/**
 * Xử lý lỗi trả về từ API backend theo quy ước:
 * JSON { "error": "thông báo tiếng Việt", "code": "MÃ"?, "details": ... }
 * IOException: lỗi mạng hoặc server chưa bật.
 * Body lỗi chỉ đọc được một lần nên hàm này đọc một lần và trả cả message lẫn code.
 */
fun Throwable.parseError(): ParsedError {
    return when (this) {
        is HttpException -> {
            val http = code()
            val json = runCatching {
                val body = response()?.errorBody()?.string()
                if (body.isNullOrBlank()) null else JSONObject(body)
            }.getOrNull()
            val code = json?.optString("code")?.ifBlank { null }
            val message = when {
                code == "MAINTENANCE" ->
                    "Hệ thống đang bảo trì, tạm thời chưa tạo được thực đơn. Vui lòng thử lại sau."
                code == "ACCOUNT_LOCKED" -> "Tài khoản đã bị khóa"
                else -> json?.optString("error")?.ifBlank { null } ?: "Lỗi phản hồi từ máy chủ ($http)"
            }
            ParsedError(message, http, code)
        }
        is IOException -> ParsedError(NETWORK_ERROR_MESSAGE)
        else -> ParsedError(message ?: "Đã xảy ra lỗi không xác định")
    }
}

fun Throwable.toUserErrorMessage(): String = parseError().message
