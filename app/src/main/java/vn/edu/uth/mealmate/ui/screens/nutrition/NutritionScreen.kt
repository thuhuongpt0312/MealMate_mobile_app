package vn.edu.uth.mealmate.ui.screens.nutrition

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.data.remote.effectiveSlots
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.components.LoadingView
import vn.edu.uth.mealmate.ui.components.MessageView
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatDateRange
import vn.edu.uth.mealmate.util.parseApiDate
import vn.edu.uth.mealmate.util.shortLabel

@Composable
fun NutritionScreen(onBack: () -> Unit = {}) {
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var plan by remember { mutableStateOf<MealPlanDto?>(null) }
    var goal by remember { mutableStateOf("Ăn uống cân bằng") }

    fun loadData() {
        loading = true
        error = null
    }

    LaunchedEffect(loading) {
        if (!loading) return@LaunchedEffect
        val repo = MealMateRepository.instance
        repo.getPreferences().onSuccess { goal = it.goal }
        repo.getActivePlan()
            .onSuccess {
                plan = it
                loading = false
            }
            .onFailure {
                error = it.message
                loading = false
            }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
    ) {
        val currentPlan = plan
        HeaderBar(
            title = "Dinh dưỡng",
            subtitle = currentPlan?.let { "Thực đơn ${formatDateRange(it.startDate, it.endDate)}" }
                ?: "Tổng quan năng lượng thực đơn",
            onBack = onBack,
        )

        Spacer(Modifier.height(14.dp))

        when {
            loading -> LoadingView()
            error != null -> MessageView(
                title = "Không tải được dữ liệu dinh dưỡng",
                message = error.orEmpty(),
                actionLabel = "Thử lại",
                onAction = ::loadData,
            )
            currentPlan == null || currentPlan.days.isEmpty() -> MessageView(
                title = "Chưa có thực đơn để phân tích",
                message = "Hãy tạo thực đơn tuần để xem biểu đồ năng lượng (kcal) và tỷ lệ cân bằng từng bữa ăn.",
            )
            else -> {
                val recipes = currentPlan.recipes.orEmpty()
                val targetCalories = when {
                    goal.lowercase().contains("giảm") -> 1500
                    goal.lowercase().contains("tăng") -> 2100
                    else -> 1750
                }

                val dailyCalories = currentPlan.days.map { day ->
                    val label = parseApiDate(day.date)?.dayOfWeek?.shortLabel() ?: day.date.takeLast(2)
                    val kcal = day.effectiveSlots(recipes).sumOf { (_, dishIds) ->
                        dishIds.sumOf { id -> recipes[id]?.calories ?: 0 }
                    }
                    label to kcal
                }

                val maxKcal = (dailyCalories.maxOfOrNull { it.second } ?: targetCalories).coerceAtLeast(1)
                val avgKcal = if (dailyCalories.isNotEmpty()) dailyCalories.sumOf { it.second } / dailyCalories.size else 0
                val balancedDays = dailyCalories.count { (_, kcal) ->
                    kcal in (targetCalories - 350)..(targetCalories + 350)
                }
                val matchPercent = ((avgKcal.toFloat() / targetCalories.toFloat()) * 100f)
                    .toInt()
                    .coerceIn(0, 120)

                // Card xanh đậm tổng quan thật
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(22.dp))
                        .background(AppColors.GreenDark)
                        .padding(20.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(70.dp)
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.12f))
                                .border(3.dp, Color(0xFFA3E2BC), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(
                                    text = "$matchPercent%",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                )
                                Text(
                                    text = "Mục tiêu",
                                    fontSize = 8.sp,
                                    color = Color.White.copy(alpha = 0.75f),
                                )
                            }
                        }

                        Spacer(Modifier.width(16.dp))

                        Column {
                            Text(
                                text = goal.uppercase(),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFFA3E2BC),
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "Trung bình $avgKcal kcal/ngày",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "$balancedDays/${dailyCalories.size} ngày cân đối quanh ngưỡng $targetCalories kcal/người.",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.85f),
                            )
                        }
                    }
                }

                Spacer(Modifier.height(24.dp))

                Text(
                    text = "Năng lượng mỗi ngày (kcal/người)",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )

                Spacer(Modifier.height(14.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(AppColors.Surface)
                        .border(1.dp, AppColors.Line, RoundedCornerShape(20.dp))
                        .padding(18.dp),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(168.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        dailyCalories.forEach { (dayLabel, kcal) ->
                            val fraction = (kcal.toFloat() / maxKcal.toFloat()).coerceIn(0.15f, 1f)
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Bottom,
                            ) {
                                Text(
                                    text = "$kcal",
                                    fontSize = 9.sp,
                                    color = AppColors.Muted,
                                )
                                Spacer(Modifier.height(4.dp))
                                Box(
                                    modifier = Modifier
                                        .width(26.dp)
                                        .height((112 * fraction).dp)
                                        .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                                        .background(if (kcal > targetCalories + 350) AppColors.Orange else AppColors.Green),
                                )
                                Spacer(Modifier.height(8.dp))
                                Text(
                                    text = dayLabel,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = AppColors.Ink,
                                )
                            }
                        }
                    }
                }

                Spacer(Modifier.height(22.dp))

                // Phân bổ năng lượng theo từng bữa trong ngày
                Text(
                    text = "Phân bổ năng lượng theo bữa ăn",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )

                Spacer(Modifier.height(12.dp))

                val slotEntries = currentPlan.days.flatMap { it.effectiveSlots(recipes) }
                val totalPlanKcal = slotEntries.sumOf { (_, dishIds) -> dishIds.sumOf { recipes[it]?.calories ?: 0 } }.coerceAtLeast(1)

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(AppColors.Surface)
                        .border(1.dp, AppColors.Line, RoundedCornerShape(18.dp))
                        .padding(16.dp),
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        MealSlot.entries.forEach { slot ->
                            val slotKcal = slotEntries
                                .filter { it.first == slot.name }
                                .sumOf { (_, dishIds) -> dishIds.sumOf { recipes[it]?.calories ?: 0 } }
                            val avgSlotKcal = slotKcal / currentPlan.days.size
                            val ratio = (slotKcal.toFloat() / totalPlanKcal.toFloat()).coerceIn(0f, 1f)

                            Column {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(slot.label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Ink)
                                    Text(
                                        text = "~$avgSlotKcal kcal/ngày (${(ratio * 100).toInt()}%)",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = AppColors.GreenDark,
                                    )
                                }
                                Spacer(Modifier.height(6.dp))
                                LinearProgressIndicator(
                                    progress = { ratio },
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
