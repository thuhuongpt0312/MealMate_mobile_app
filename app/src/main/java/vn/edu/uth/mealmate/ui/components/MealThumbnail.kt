package vn.edu.uth.mealmate.ui.components

import androidx.compose.foundation.Image
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import coil.compose.AsyncImage
import vn.edu.uth.mealmate.util.MealImages

/**
 * Hiển thị hình ảnh món ăn: ưu tiên tải từ [imageUrl] (nếu Admin có gắn link ảnh riêng),
 * đồng thời dùng ảnh drawable đóng gói sẵn làm ảnh chờ / ảnh dự phòng khi không có link.
 */
@Composable
fun MealThumbnail(
    mealId: String?,
    imageUrl: String? = null,
    contentDescription: String? = null,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
) {
    val fallback = painterResource(MealImages.forMeal(mealId))
    if (!imageUrl.isNullOrBlank()) {
        AsyncImage(
            model = imageUrl,
            contentDescription = contentDescription,
            placeholder = fallback,
            error = fallback,
            contentScale = contentScale,
            modifier = modifier,
        )
    } else {
        Image(
            painter = fallback,
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier,
        )
    }
}
