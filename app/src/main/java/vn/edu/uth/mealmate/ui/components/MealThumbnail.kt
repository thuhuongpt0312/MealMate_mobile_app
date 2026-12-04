package vn.edu.uth.mealmate.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import coil.compose.AsyncImage
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.MealImages

/**
 * Ảnh món ăn: link ảnh Admin nhập → ảnh AI / ảnh chụp đúng món → hình minh họa emoji theo loại món.
 * Không bao giờ hiện ảnh của một món khác.
 * Khi [MealImages.SHOW_MEAL_PHOTOS] = false (mặc định hiện nay) luôn dùng hình minh họa, kể cả khi món có link ảnh.
 */
@Composable
fun MealThumbnail(
    mealId: String?,
    imageUrl: String? = null,
    contentDescription: String? = null,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
) {
    val photo = MealImages.photoFor(mealId)
    var urlFailed by remember(imageUrl) { mutableStateOf(false) }

    when {
        !MealImages.SHOW_MEAL_PHOTOS -> MealIllustration(mealId, contentDescription, modifier)
        !imageUrl.isNullOrBlank() && !urlFailed -> {
            val fallback = photo?.let { painterResource(it) }
            AsyncImage(
                model = imageUrl,
                contentDescription = contentDescription,
                placeholder = fallback,
                error = fallback,
                onError = { if (fallback == null) urlFailed = true },
                contentScale = contentScale,
                modifier = modifier,
            )
        }
        photo != null -> Image(
            painter = painterResource(photo),
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier,
        )
        else -> MealIllustration(mealId, contentDescription, modifier)
    }
}

/** Ô màu nhạt với emoji theo loại món, cỡ chữ tự co theo kích thước ô. */
@Composable
private fun MealIllustration(mealId: String?, contentDescription: String?, modifier: Modifier) {
    BoxWithConstraints(
        modifier = modifier
            .background(AppColors.GreenSoft)
            .semantics { this.contentDescription = contentDescription ?: "Món ăn" },
        contentAlignment = Alignment.Center,
    ) {
        val size = with(LocalDensity.current) { (minOf(maxWidth, maxHeight) * 0.45f).toSp() }
        Box(contentAlignment = Alignment.Center) {
            Text(text = MealImages.illustrationFor(mealId), fontSize = size)
        }
    }
}
