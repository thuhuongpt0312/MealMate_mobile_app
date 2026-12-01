package vn.edu.uth.mealmate.ui.screens.stats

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
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.time.LocalDate
import vn.edu.uth.mealmate.data.model.FoodGroup
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.remote.ShoppingItemDto
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatDateRange
import vn.edu.uth.mealmate.util.formatVnd
import vn.edu.uth.mealmate.util.parseApiDate
import vn.edu.uth.mealmate.util.shortLabel

enum class StatsPeriod(val label: String, val daysWindow: Long, val budgetMultiplier: Int) {
    WEEK("Tuần", 7, 1),
    MONTH("Tháng", 30, 4),
    QUARTER("3 tháng", 90, 12),
    YEAR("Năm", 365, 52),
}

private data class LoadedStats(
    val plans: List<MealPlanDto> = emptyList(),
    val activePlanDetail: MealPlanDto? = null,
    val shoppingItems: List<ShoppingItemDto> = emptyList(),
    val weeklyBudget: Long = 700_000L,
)

@Composable
fun CostStatsScreen(onBack: () -> Unit = {}) {
    var period by remember { mutableStateOf(StatsPeriod.WEEK) }
    var loading by remember { mutableStateOf(true) }
    var data by remember { mutableStateOf(LoadedStats()) }

    LaunchedEffect(period) {
        loading = true
        val repo = MealMateRepository.instance
        val weeklyBudget = repo.getPreferences().getOrNull()?.weeklyBudget ?: 700_000L
        val allPlans = repo.getPlans().getOrDefault(emptyList())
        val cutoff = LocalDate.now().minusDays(period.daysWindow)

        val filteredPlans = if (period == StatsPeriod.WEEK) {
            val active = repo.getActivePlan().getOrNull()
            if (active != null) listOf(active) else allPlans.take(1)
        } else {
            allPlans.filter { plan ->
                val start = parseApiDate(plan.startDate)
                start == null || !start.isBefore(cutoff)
            }
        }

        val activeDetail = if (filteredPlans.isNotEmpty()) {
            repo.getPlan(filteredPlans.first().id).getOrNull() ?: filteredPlans.first()
        } else {
            null
        }

        val allShopping = filteredPlans.flatMap { p ->
            repo.getShoppingList(p.id).getOrNull()?.items.orEmpty()
        }

        data = LoadedStats(
            plans = filteredPlans,
            activePlanDetail = activeDetail,
            shoppingItems = allShopping,
            weeklyBudget = weeklyBudget,
        )
        loading = false
    }

    val plans = data.plans
    val periodBudget = data.weeklyBudget * period.budgetMultiplier
    val totalPlanCost = plans.sumOf { it.totalCost }
    val totalShoppingCost = data.shoppingItems.sumOf { it.cost }
    val savedByPantry = (totalPlanCost - totalShoppingCost).coerceAtLeast(0L)
    val budgetRatio = if (periodBudget > 0) (totalPlanCost.toFloat() / periodBudget.toFloat()) else 0f
    val budgetPct = (budgetRatio * 100).toInt()
    val isWithinBudget = totalPlanCost <= periodBudget

    val totalMealsCount = plans.sumOf { p -> p.days.sumOf { it.meals.size } }.coerceAtLeast(1)
    val totalPersonDays = plans.sumOf { p -> (p.days.size * p.servings) }.coerceAtLeast(1)
    val avgPerMeal = totalPlanCost / totalMealsCount
    val avgPerPersonDay = totalPlanCost / totalPersonDays

    val subtitle = when (period) {
        StatsPeriod.WEEK -> data.activePlanDetail?.let { formatDateRange(it.startDate, it.endDate) } ?: "7 ngày gần nhất"
        StatsPeriod.MONTH -> "30 ngày gần nhất (${plans.size} thực đơn)"
        StatsPeriod.QUARTER -> "90 ngày gần nhất (${plans.size} thực đơn)"
        StatsPeriod.YEAR -> "365 ngày gần nhất (${plans.size} thực đơn)"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
    ) {
        HeaderBar(
            title = "Thống kê chi phí",
            subtitle = subtitle,
            onBack = onBack,
        )

        Spacer(Modifier.height(8.dp))

        // Segmented Control 4 tabs
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(AppColors.Surface)
                .border(1.dp, AppColors.Line, RoundedCornerShape(12.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            StatsPeriod.entries.forEach { p ->
                val isSelected = p == period
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (isSelected) AppColors.Ink else Color.Transparent)
                        .clickable { period = p }
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = p.label,
                        fontSize = 12.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) Color.White else AppColors.Ink,
                    )
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        when {
            loading -> {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(180.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .background(AppColors.Line.copy(alpha = 0.5f)),
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(140.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .background(AppColors.Line.copy(alpha = 0.5f)),
                    )
                }
            }

            plans.isEmpty() -> {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(AppColors.Surface)
                        .border(1.dp, AppColors.Line, RoundedCornerShape(20.dp))
                        .padding(vertical = 48.dp, horizontal = 24.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier
                                .size(64.dp)
                                .clip(CircleShape)
                                .background(AppColors.GreenSoft),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.BarChart,
                                contentDescription = null,
                                tint = AppColors.Green,
                                modifier = Modifier.size(32.dp),
                            )
                        }
                        Spacer(Modifier.height(16.dp))
                        Text(
                            text = "Chưa có dữ liệu chi tiêu cho giai đoạn này",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppColors.Ink,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Hãy tạo thực đơn tuần để hệ thống tự động thống kê chi phí thực tế.",
                            fontSize = 13.sp,
                            color = AppColors.Muted,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }

            else -> {
                // Card Tổng chi thực tế
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(AppColors.Surface)
                        .border(1.dp, AppColors.Line, RoundedCornerShape(20.dp))
                        .padding(18.dp),
                ) {
                    Column {
                        Text(
                            text = "TỔNG CHI DỰ KIẾN",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppColors.Muted,
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = formatVnd(totalPlanCost),
                            fontSize = 28.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = AppColors.Ink,
                        )

                        Spacer(Modifier.height(6.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(text = "Ngân sách ${formatVnd(periodBudget)}", fontSize = 12.sp, color = AppColors.Muted)
                            Text(
                                text = "$budgetPct%",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (isWithinBudget) AppColors.Green else AppColors.Orange,
                            )
                        }

                        Spacer(Modifier.height(6.dp))

                        LinearProgressIndicator(
                            progress = { budgetRatio.coerceIn(0f, 1f) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(3.dp)),
                            color = if (isWithinBudget) AppColors.Green else AppColors.Orange,
                            trackColor = AppColors.Line,
                        )

                        Spacer(Modifier.height(12.dp))

                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(Color(0xFFE8F5E9))
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(
                                text = "Đi chợ thực tế: ${formatVnd(totalShoppingCost)} • Tiết kiệm nhờ tủ bếp: ${formatVnd(savedByPantry)}",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = AppColors.GreenDark,
                            )
                        }

                        Spacer(Modifier.height(14.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(AppColors.Cream)
                                    .padding(12.dp),
                            ) {
                                Column {
                                    Text(text = formatVnd(avgPerMeal), fontSize = 15.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
                                    Text(text = "Trung bình/bữa", fontSize = 11.sp, color = AppColors.Muted)
                                }
                            }

                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(AppColors.Cream)
                                    .padding(12.dp),
                            ) {
                                Column {
                                    Text(text = formatVnd(avgPerPersonDay), fontSize = 15.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
                                    Text(text = "TB/người/ngày", fontSize = 11.sp, color = AppColors.Muted)
                                }
                            }
                        }
                    }
                }

                // Biểu đồ chi tiêu từng ngày của thực đơn đang chọn
                val detail = data.activePlanDetail
                if (detail != null && detail.days.isNotEmpty()) {
                    Spacer(Modifier.height(20.dp))
                    Text(
                        text = if (period == StatsPeriod.WEEK) "Chi phí theo từng ngày trong tuần" else "Chi phí theo các thực đơn",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Ink,
                    )
                    Spacer(Modifier.height(12.dp))

                    val bars: List<Pair<String, Long>> = if (period == StatsPeriod.WEEK && detail.recipes != null) {
                        detail.days.map { d ->
                            val lbl = parseApiDate(d.date)?.dayOfWeek?.shortLabel() ?: d.date.takeLast(2)
                            val dayCost = d.meals.sumOf { id -> (detail.recipes[id]?.pricePerServing ?: 0L) * detail.servings }
                            lbl to dayCost
                        }
                    } else {
                        plans.take(7).reversed().mapIndexed { idx, p ->
                            p.startDate.takeLast(5) to p.totalCost
                        }
                    }

                    val maxBar = (bars.maxOfOrNull { it.second } ?: 1L).coerceAtLeast(1L)

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(AppColors.Surface)
                            .border(1.dp, AppColors.Line, RoundedCornerShape(18.dp))
                            .padding(18.dp),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(145.dp),
                            horizontalArrangement = Arrangement.SpaceEvenly,
                            verticalAlignment = Alignment.Bottom,
                        ) {
                            bars.forEach { (label, cost) ->
                                val fraction = (cost.toFloat() / maxBar.toFloat()).coerceIn(0.15f, 1f)
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.Bottom,
                                ) {
                                    Text(
                                        text = "${cost / 1000}k",
                                        fontSize = 9.sp,
                                        color = AppColors.Muted,
                                    )
                                    Spacer(Modifier.height(4.dp))
                                    Box(
                                        modifier = Modifier
                                            .width(24.dp)
                                            .height((105 * fraction).dp)
                                            .clip(RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp))
                                            .background(if (fraction > 0.92f) AppColors.Orange else AppColors.Green),
                                    )
                                    Spacer(Modifier.height(6.dp))
                                    Text(
                                        text = label,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = AppColors.Muted,
                                    )
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(20.dp))

                // Chi tiêu đi chợ thật theo nhóm thực phẩm
                Text(
                    text = "Chi tiêu đi chợ theo nhóm thực phẩm",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )

                Spacer(Modifier.height(12.dp))

                val totalShopNonZero = totalShoppingCost.coerceAtLeast(1L)
                val groupAmounts = FoodGroup.entries.map { fg ->
                    val sum = data.shoppingItems.filter { it.group == fg.name }.sumOf { it.cost }
                    Triple(fg.label, sum, (sum.toFloat() / totalShopNonZero.toFloat()).coerceIn(0f, 1f))
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(AppColors.Surface)
                        .border(1.dp, AppColors.Line, RoundedCornerShape(18.dp))
                        .padding(16.dp),
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        groupAmounts.forEach { (name, cost, percent) ->
                            Column {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(text = name, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Ink)
                                    Text(text = formatVnd(cost), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
                                }
                                Spacer(Modifier.height(6.dp))
                                LinearProgressIndicator(
                                    progress = { percent },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(3.dp)),
                                    color = AppColors.Green,
                                    trackColor = AppColors.Line,
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(24.dp))
    }
}
