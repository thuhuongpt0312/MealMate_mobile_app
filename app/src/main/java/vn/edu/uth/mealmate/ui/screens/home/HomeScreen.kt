package vn.edu.uth.mealmate.ui.screens.home

import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.AutoGraph
import androidx.compose.material.icons.outlined.DocumentScanner
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Kitchen
import androidx.compose.material.icons.outlined.PieChart
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import java.time.LocalDate
import java.time.LocalTime
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.domain.displayName
import vn.edu.uth.mealmate.ui.components.MealThumbnail
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.MealImages
import vn.edu.uth.mealmate.util.budgetPercent
import vn.edu.uth.mealmate.util.formatDateRange
import vn.edu.uth.mealmate.util.formatFullDate
import vn.edu.uth.mealmate.util.formatVnd
import vn.edu.uth.mealmate.util.greeting

@Composable
fun HomeScreen(
    onCreatePlan: () -> Unit = {},
    onNotifications: () -> Unit = {},
    onPantry: () -> Unit = {},
    onNutrition: () -> Unit = {},
    onFavorites: () -> Unit = {},
    onCostStats: () -> Unit = {},
    onOpenWeek: () -> Unit = {},
    onOpenMeal: (mealId: String, servings: Int) -> Unit = { _, _ -> },
    onOpenAssistant: () -> Unit = {},
    onOpenScan: () -> Unit = {},
    vm: HomeViewModel = viewModel(),
) {
    val state by vm.uiState.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { vm.load() }
    val plan = state.plan
    val nextMeal = state.nextMeal
    val spent = plan?.totalCost ?: 0L
    val percent = budgetPercent(spent, state.weeklyBudget)
    val overBudget = state.weeklyBudget != null && spent > state.weeklyBudget!!
    val topSuggestion = if (nextMeal == null) state.suggestions.firstOrNull() else null
    val topRecipes = topSuggestion?.recipes.orEmpty()
    val topMain = topRecipes.firstOrNull { it.role != "RICE" } ?: topRecipes.firstOrNull()

    val context = LocalContext.current
    LaunchedEffect(state.message) {
        state.message?.let {
            Toast.makeText(context, it, Toast.LENGTH_LONG).show()
            vm.messageShown()
        }
    }
    if (state.showSuggestions && state.suggestions.isNotEmpty()) {
        SuggestionsSheet(
            slot = state.suggestSlot,
            servings = state.servings ?: 2,
            options = state.suggestions,
            hasBasicSeasonings = state.hasBasicSeasonings,
            choosingIndex = state.choosingIndex,
            error = state.chooseError,
            onChoose = vm::choose,
            onViewRecipe = { id ->
                vm.closeSuggestions()
                onOpenMeal(id, state.servings ?: 2)
            },
            onDismiss = vm::closeSuggestions,
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
    ) {
        Spacer(Modifier.height(16.dp))

        // --- Header ---
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text(
                    text = formatFullDate(LocalDate.now()),
                    fontSize = 12.sp,
                    color = AppColors.Muted,
                    fontWeight = FontWeight.Medium,
                )
                Text(
                    text = greeting(LocalTime.now().hour) + (state.userName?.let { ", ${displayName(it)}" } ?: ""),
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )
            }

            Box {
                IconButton(
                    onClick = onNotifications,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(AppColors.Surface)
                        .border(1.dp, AppColors.Line, CircleShape),
                ) {
                    Icon(
                        imageVector = Icons.Filled.Notifications,
                        contentDescription = "Thông báo",
                        tint = AppColors.Ink,
                        modifier = Modifier.size(20.dp),
                    )
                }
                // Notification unread dot
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(AppColors.Green)
                        .align(Alignment.TopEnd)
                        .padding(2.dp),
                )
            }
        }

        Spacer(Modifier.height(18.dp))

        // --- Hero Banner (Xanh đậm) ---
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(AppColors.GreenDark)
                .padding(20.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    // Badge
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.White.copy(alpha = 0.15f))
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                    ) {
                        Text(
                            text = "TUẦN MỚI THẬT NHẸ NHÀNG",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFA3E2BC),
                            letterSpacing = 0.5.sp,
                        )
                    }

                    Spacer(Modifier.height(12.dp))

                    Text(
                        text = "Ăn ngon mà\nchẳng cần đắn\nđo.",
                        fontSize = 24.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White,
                        lineHeight = 30.sp,
                    )

                    Spacer(Modifier.height(8.dp))

                    Text(
                        text = buildString {
                            val parts = mutableListOf<String>()
                            plan?.let { parts += "${it.days.size} ngày" }
                            state.servings?.let { parts += "$it người" }
                            state.weeklyBudget?.let { parts += "ngân sách ${formatVnd(it)}" }
                            append(parts.joinToString(" · "))
                        },
                        fontSize = 13.sp,
                        color = Color.White.copy(alpha = 0.8f),
                    )

                    Spacer(Modifier.height(16.dp))

                    Button(
                        onClick = onCreatePlan,
                        colors = ButtonDefaults.buttonColors(containerColor = AppColors.Surface),
                        shape = RoundedCornerShape(20.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Add,
                            contentDescription = null,
                            tint = AppColors.GreenDark,
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "Tạo thực đơn",
                            color = AppColors.GreenDark,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                        )
                    }
                }

                Spacer(Modifier.width(12.dp))

                Image(
                    painter = painterResource(MealImages.ComGaGung),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(110.dp)
                        .clip(RoundedCornerShape(18.dp)),
                )
            }
        }

        Spacer(Modifier.height(22.dp))

        // --- Thực đơn hôm nay ---
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Thực đơn hôm nay",
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                color = AppColors.Ink,
            )
            Text(
                text = "Xem cả tuần",
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                color = AppColors.Green,
                modifier = Modifier.clickable { onOpenWeek() },
            )
        }

        Spacer(Modifier.height(12.dp))

        // Thẻ món ăn hôm nay: bữa sắp tới, chưa có thực đơn thì mời tạo
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(AppColors.Surface)
                .border(1.dp, AppColors.Line, RoundedCornerShape(18.dp))
                .clickable {
                    when {
                        nextMeal != null && plan != null -> onOpenMeal(nextMeal.id, plan.servings)
                        topSuggestion != null -> vm.openSuggestions()
                        plan != null -> onOpenWeek()
                        else -> onCreatePlan()
                    }
                }
                .padding(14.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                // Dish thumbnail
                MealThumbnail(
                    mealId = nextMeal?.id ?: topMain?.id,
                    imageUrl = nextMeal?.imageUrl ?: topMain?.imageUrl,
                    contentDescription = nextMeal?.name ?: topMain?.name ?: "Món ăn",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(54.dp)
                        .clip(RoundedCornerShape(12.dp)),
                )

                Spacer(Modifier.width(14.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = when {
                            nextMeal != null -> MealSlot.entries.find { it.name == nextMeal.slot }?.label?.uppercase() ?: "HÔM NAY"
                            topSuggestion != null -> "GỢI Ý ${state.suggestSlot.label.uppercase()}" + if (topSuggestion.ready == true) " · ĐỦ ĐỒ" else ""
                            state.loading -> "ĐANG TẢI"
                            else -> "HÔM NAY"
                        },
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Green,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = when {
                            nextMeal != null -> nextMeal.name
                            topSuggestion != null -> comboName(topRecipes).ifBlank { "Mâm gợi ý" }
                            state.loading -> "…"
                            plan != null -> "Hôm nay không có trong thực đơn"
                            else -> "Bạn chưa có thực đơn"
                        },
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Ink,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = when {
                            nextMeal != null -> "${nextMeal.minutes} phút · ${formatVnd(nextMeal.pricePerServing)}/phần"
                            topSuggestion != null ->
                                (if (topSuggestion.ready == true) "Nấu được ngay bằng đồ trong tủ"
                                else "Mua thêm ${topSuggestion.toBuy.orEmpty().size} thứ" +
                                    (topSuggestion.purchaseCost?.let { " · ~${formatVnd(it)}" } ?: "")) + " · Chạm để chọn"
                            plan != null -> "Xem thực đơn ${formatDateRange(plan.startDate, plan.endDate)}"
                            state.error != null -> state.error.orEmpty()
                            else -> "Chạm để tạo thực đơn tuần này"
                        },
                        fontSize = 12.sp,
                        color = AppColors.Muted,
                    )
                }

                Icon(
                    imageVector = Icons.Filled.ChevronRight,
                    contentDescription = null,
                    tint = AppColors.Muted,
                )
            }
        }

        Spacer(Modifier.height(20.dp))

        // --- Chi tiêu tuần này ---
        Text(
            text = "Chi phí thực đơn",
            fontSize = 13.sp,
            color = AppColors.Muted,
            fontWeight = FontWeight.Medium,
        )
        Spacer(Modifier.height(4.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = formatVnd(spent),
                fontSize = 24.sp,
                fontWeight = FontWeight.ExtraBold,
                color = AppColors.Ink,
            )
            LinearProgressIndicator(
                progress = { (percent / 100f).coerceIn(0f, 1f) },
                modifier = Modifier
                    .width(100.dp)
                    .height(6.dp)
                    .clip(RoundedCornerShape(3.dp)),
                color = if (overBudget) AppColors.Orange else AppColors.Green,
                trackColor = AppColors.Line,
            )
        }
        if (state.weeklyBudget != null && plan != null) {
            Text(
                text = if (overBudget) "Vượt ngân sách ${formatVnd(spent - state.weeklyBudget!!)}" else "$percent% ngân sách ${formatVnd(state.weeklyBudget!!)}",
                fontSize = 12.sp,
                color = if (overBudget) AppColors.Orange else AppColors.Muted,
            )
        }

        if (state.remaining != null && plan != null) {
            Text(
                text = "Cần mua thêm ${formatVnd(state.remaining!!)}",
                fontSize = 12.sp,
                color = AppColors.Muted,
            )
        }
        // Lỗi tải thông tin (tên, tùy chọn, thực đơn) hiển thị thay vì nuốt im lặng
        if (state.error != null && plan != null) {
            Spacer(Modifier.height(8.dp))
            Text(
                text = "${state.error} · Chạm để thử lại",
                fontSize = 12.sp,
                color = AppColors.Orange,
                modifier = Modifier.clickable { vm.load() },
            )
        }

        Spacer(Modifier.height(22.dp))

        // --- Lối tắt tiện ích ---
        Text(
            text = "Tiện ích & Khám phá",
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            color = AppColors.Ink,
        )
        Spacer(Modifier.height(12.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            ShortcutItem(icon = Icons.Outlined.Kitchen, label = "Tủ bếp", onClick = onPantry)
            ShortcutItem(icon = Icons.Outlined.PieChart, label = "Dinh dưỡng", onClick = onNutrition)
            ShortcutItem(icon = Icons.Outlined.FavoriteBorder, label = "Yêu thích", onClick = onFavorites)
            ShortcutItem(icon = Icons.Outlined.AutoGraph, label = "Thống kê", onClick = onCostStats)
        }

        Spacer(Modifier.height(14.dp))

        // --- Lối vào Trợ lý và Quét hóa đơn ---
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            EntryChip(
                icon = Icons.Outlined.AutoAwesome,
                label = "Trợ lý",
                sub = "Hỏi gì cũng được",
                onClick = onOpenAssistant,
                modifier = Modifier.weight(1f),
            )
            EntryChip(
                icon = Icons.Outlined.DocumentScanner,
                label = "Quét hóa đơn",
                sub = "Ghi nhanh đồ vừa mua",
                onClick = onOpenScan,
                modifier = Modifier.weight(1f),
            )
        }

        Spacer(Modifier.height(30.dp))
    }
}

@Composable
private fun EntryChip(
    icon: ImageVector,
    label: String,
    sub: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(16.dp)
    Row(
        modifier = modifier
            .clip(shape)
            .background(AppColors.Surface)
            .border(1.dp, AppColors.Line, shape)
            .clickable { onClick() }
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier.size(36.dp).clip(CircleShape).background(AppColors.GreenSoft),
            contentAlignment = Alignment.Center,
        ) {
            Icon(imageVector = icon, contentDescription = null, tint = AppColors.Green, modifier = Modifier.size(20.dp))
        }
        Spacer(Modifier.width(10.dp))
        Column {
            Text(text = label, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
            Text(text = sub, fontSize = 11.sp, color = AppColors.Muted)
        }
    }
}

@Composable
private fun ShortcutItem(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .clickable { onClick() }
            .padding(8.dp),
    ) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(AppColors.Surface)
                .border(1.dp, AppColors.Line, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Icon(imageVector = icon, contentDescription = label, tint = AppColors.Green, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.height(6.dp))
        Text(text = label, fontSize = 12.sp, color = AppColors.Ink, fontWeight = FontWeight.Medium)
    }
}
