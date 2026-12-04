package vn.edu.uth.mealmate.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColors = lightColorScheme(
    primary = AppColors.Green,
    onPrimary = Color.White,
    primaryContainer = AppColors.GreenSoft,
    onPrimaryContainer = AppColors.GreenDark,
    // Khai báo đủ các màu phụ để Material 3 không dùng tông tím mặc định (chip chọn, thanh tab, thẻ…)
    secondary = AppColors.GreenDark,
    onSecondary = Color.White,
    secondaryContainer = AppColors.GreenSoft,
    onSecondaryContainer = AppColors.GreenDark,
    tertiary = AppColors.Orange,
    onTertiary = Color.White,
    surfaceVariant = AppColors.GreenSoft,
    onSurfaceVariant = AppColors.Muted,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = AppColors.Surface,
    surfaceContainer = AppColors.Surface,
    surfaceContainerHigh = AppColors.Cream,
    surfaceContainerHighest = AppColors.Line,
    surfaceTint = AppColors.Green,
    background = AppColors.Cream,
    surface = AppColors.Surface,
    onBackground = AppColors.Ink,
    onSurface = AppColors.Ink,
    outline = AppColors.Line,
)

// TODO: thêm font Be Vietnam Pro (res/font) vào Type.kt để chữ tiếng Việt giống Figma.
@Composable
fun MealMateTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = LightColors, content = content)
}
