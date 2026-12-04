package vn.edu.uth.mealmate.ui.screens.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.data.remote.SuggestionBuyDto
import vn.edu.uth.mealmate.data.remote.SuggestionDto
import vn.edu.uth.mealmate.data.remote.SuggestionRecipeDto
import vn.edu.uth.mealmate.ui.components.MealThumbnail
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatQuantity
import vn.edu.uth.mealmate.util.formatVnd

/** "Thịt kho + Canh chua + cơm" */
internal fun comboName(recipes: List<SuggestionRecipeDto>): String {
    val core = recipes.filter { it.role != "RICE" }.mapNotNull { it.name }
    val rice = recipes.any { it.role == "RICE" }
    return core.joinToString(" + ") + if (rice) (if (core.isEmpty()) "cơm" else " + cơm") else ""
}

private fun buyText(items: List<SuggestionBuyDto>): String = items.joinToString(", ") {
    val name = (it.name ?: "").replace(Regex("\\s*\\(.*\\)$"), "")
    "$name ${formatQuantity(it.amount ?: 0.0, it.unit.orEmpty())}".trim()
}

private val WarnColor = Color(0xFF8A4A0B)

/** Bảng gợi ý bữa: mỗi phương án (rẻ nhất / cân bằng nhất / ít phải mua nhất) một thẻ. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SuggestionsSheet(
    slot: MealSlot,
    servings: Int,
    options: List<SuggestionDto>,
    hasBasicSeasonings: Boolean,
    choosingIndex: Int?,
    error: String?,
    onChoose: (index: Int) -> Unit,
    onViewRecipe: (mealId: String) -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = AppColors.Cream,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Column {
                Text(
                    text = "Gợi ý ${slot.label.lowercase()} từ tủ bếp",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )
                Text(
                    text = "Cho $servings người · chọn 1 trong ${options.size} cách nấu",
                    fontSize = 12.sp,
                    color = AppColors.Muted,
                )
            }
            if (error != null) {
                Text(text = error, fontSize = 13.sp, color = AppColors.Orange, fontWeight = FontWeight.Medium)
            }
            options.forEachIndexed { index, option ->
                SuggestionCard(
                    option = option,
                    primary = index == 0,
                    hasBasicSeasonings = hasBasicSeasonings,
                    choosing = choosingIndex == index,
                    enabled = choosingIndex == null,
                    onChoose = { onChoose(index) },
                    onViewRecipe = onViewRecipe,
                )
            }
        }
    }
}

@Composable
private fun SuggestionCard(
    option: SuggestionDto,
    primary: Boolean,
    hasBasicSeasonings: Boolean,
    choosing: Boolean,
    enabled: Boolean,
    onChoose: () -> Unit,
    onViewRecipe: (mealId: String) -> Unit,
) {
    val recipes = option.recipes.orEmpty()
    val main = recipes.firstOrNull { it.role != "RICE" } ?: recipes.firstOrNull()
    val ready = option.ready == true
    val toBuy = option.toBuy.orEmpty()
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(AppColors.Surface)
            .border(1.dp, if (ready) AppColors.Green else AppColors.Line, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            MealThumbnail(
                mealId = main?.id,
                imageUrl = main?.imageUrl,
                contentDescription = main?.name ?: "Món ăn",
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(54.dp).clip(RoundedCornerShape(12.dp)),
            )
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                option.label?.takeIf { it.isNotBlank() }?.let { label ->
                    Text(
                        text = label,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.GreenDark,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(AppColors.GreenSoft)
                            .padding(horizontal = 10.dp, vertical = 2.dp),
                    )
                    Spacer(Modifier.height(4.dp))
                }
                Text(
                    text = comboName(recipes).ifBlank { "Mâm gợi ý" },
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )
                option.purchaseCost?.let { cost ->
                    Text(
                        text = buildString {
                            append(formatVnd(cost)).append(" tiền đi chợ")
                            if (hasBasicSeasonings) append(" · chưa tính gạo, gia vị có sẵn")
                        },
                        fontSize = 13.sp,
                        color = AppColors.Ink,
                    )
                }
                val meta = listOfNotNull(
                    option.minutes?.let { "$it phút" },
                    option.kcal?.let { "$it kcal/người" },
                ).joinToString(" · ")
                if (meta.isNotEmpty()) Text(text = meta, fontSize = 12.sp, color = AppColors.Muted)
            }
        }

        option.warnings.orEmpty().filter { !it.text.isNullOrBlank() }.take(3).forEach { w ->
            val good = w.type == "good"
            val warn = w.type == "warn"
            val color = when {
                good -> AppColors.GreenDark
                warn -> WarnColor
                else -> AppColors.Muted
            }
            Row(verticalAlignment = Alignment.Top) {
                Icon(
                    imageVector = if (good) Icons.Filled.Check else Icons.Filled.Info,
                    contentDescription = null,
                    tint = if (warn) AppColors.Orange else color,
                    modifier = Modifier.padding(top = 2.dp).size(14.dp),
                )
                Spacer(Modifier.width(6.dp))
                Text(text = w.text.orEmpty(), fontSize = 13.sp, color = color, lineHeight = 18.sp)
            }
        }

        if (toBuy.isNotEmpty()) {
            Text(text = "Cần mua: ${buyText(toBuy)}", fontSize = 12.sp, color = AppColors.Muted, lineHeight = 17.sp)
        }

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Button(
            onClick = onChoose,
            enabled = enabled,
            shape = RoundedCornerShape(20.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = if (primary) AppColors.Green else AppColors.GreenSoft,
                contentColor = if (primary) Color.White else AppColors.GreenDark,
                disabledContainerColor = AppColors.GreenSoft,
                disabledContentColor = AppColors.Muted,
            ),
        ) {
            if (choosing) {
                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = AppColors.GreenDark)
            } else {
                Icon(
                    imageVector = if (ready) Icons.Filled.Check else Icons.Filled.ShoppingBag,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                )
            }
            Spacer(Modifier.width(6.dp))
            Text(
                text = if (ready) "Nấu món này" else "Chọn, ghi vào đi chợ",
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
            )
        }
        main?.id?.let { id ->
            Text(
                text = "Xem cách nấu",
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                color = AppColors.Green,
                modifier = Modifier.clickable { onViewRecipe(id) }.padding(vertical = 8.dp),
            )
        }
        }
    }
}
