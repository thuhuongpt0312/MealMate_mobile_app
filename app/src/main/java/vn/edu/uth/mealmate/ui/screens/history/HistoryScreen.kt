package vn.edu.uth.mealmate.ui.screens.history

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.outlined.CalendarToday
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.IconButton
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import vn.edu.uth.mealmate.util.formatCreatedDate
import androidx.compose.runtime.Composable
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import java.time.LocalDate
import vn.edu.uth.mealmate.data.remote.MealPlanDto
import vn.edu.uth.mealmate.ui.components.LoadingView
import vn.edu.uth.mealmate.ui.components.MessageView
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.MealImages
import vn.edu.uth.mealmate.util.formatDateRange
import vn.edu.uth.mealmate.util.formatVnd
import vn.edu.uth.mealmate.util.parseApiDate

@Composable
fun HistoryScreen(
    onOpenPlan: () -> Unit = {},
    onCreatePlan: () -> Unit = {},
    vm: HistoryViewModel = viewModel(),
) {
    val uiState by vm.uiState.collectAsStateWithLifecycle()
    val open: (MealPlanDto) -> Unit = { plan ->
        vm.openPlan(plan.id)
        onOpenPlan()
    }
    var deleting by remember { mutableStateOf<MealPlanDto?>(null) }
    val snackbar = remember { SnackbarHostState() }
    val message = (uiState as? HistoryUiState.Success)?.message
    LaunchedEffect(message) {
        if (message != null) {
            snackbar.showSnackbar(message)
            vm.clearMessage()
        }
    }
    deleting?.let { plan ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("Xóa thực đơn?") },
            text = { Text("${planTitle(plan)} (${formatDateRange(plan.startDate, plan.endDate)}) và danh sách mua sắm của nó sẽ bị xóa.") },
            confirmButton = {
                TextButton(onClick = {
                    vm.deletePlan(plan.id)
                    deleting = null
                }) { Text("Xóa", color = Color.Red) }
            },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("Hủy") } },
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

        Text(
            text = "Lịch sử thực đơn",
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            color = AppColors.Ink,
        )
        Text(
            text = "Dùng lại một tuần phù hợp với bạn",
            fontSize = 13.sp,
            color = AppColors.Muted,
        )

        Spacer(Modifier.height(16.dp))

        when (val state = uiState) {
            HistoryUiState.Loading -> LoadingView()
            is HistoryUiState.Error -> MessageView(
                title = "Không tải được lịch sử",
                message = state.message,
                actionLabel = "Thử lại",
                onAction = { vm.loadHistory() },
            )
            is HistoryUiState.Success -> if (state.plans.isEmpty()) {
                MessageView(
                    title = "Chưa có thực đơn nào",
                    message = "Các tuần bạn đã lên thực đơn sẽ được lưu ở đây để dùng lại.",
                    actionLabel = "Tạo thực đơn",
                    onAction = onCreatePlan,
                )
            } else {
                HistoryContent(state.plans, onOpen = open, onDelete = { deleting = it })
            }
        }

        Spacer(Modifier.height(24.dp))
        SnackbarHost(snackbar)
    }
}

/** "Thực đơn 7 ngày · Ăn uống cân bằng" */
private fun planTitle(plan: MealPlanDto): String =
    "Thực đơn ${plan.days.size} ngày" + (plan.goal?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: "")

private fun createdLine(plan: MealPlanDto): String? = formatCreatedDate(plan.createdAt)?.let { "Tạo ngày $it" }

@Composable
private fun HistoryContent(plans: List<MealPlanDto>, onOpen: (MealPlanDto) -> Unit, onDelete: (MealPlanDto) -> Unit) {
    val latest = plans.first()
    val today = LocalDate.now()
    val isCurrent = parseApiDate(latest.startDate)?.let { !today.isBefore(it) } == true &&
        parseApiDate(latest.endDate)?.let { !today.isAfter(it) } == true

    run {
        // Featured Card: thực đơn gần nhất
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(AppColors.Surface)
                .border(1.dp, AppColors.Line, RoundedCornerShape(20.dp))
                .clickable { onOpen(latest) },
        ) {
            Column {
                Image(
                    painter = painterResource(MealImages.ComGiaDinh),
                    contentDescription = "Thực đơn gần nhất",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(130.dp),
                )

                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(AppColors.GreenSoft)
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(
                                text = if (isCurrent) "TUẦN NÀY" else "GẦN NHẤT",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = AppColors.GreenDark,
                            )
                        }
                        IconButton(onClick = { onDelete(latest) }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Outlined.DeleteOutline, contentDescription = "Xóa thực đơn", tint = AppColors.Muted)
                        }
                    }

                    Spacer(Modifier.height(8.dp))

                    Text(
                        text = planTitle(latest),
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Ink,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${formatDateRange(latest.startDate, latest.endDate)} · ${latest.servings} người",
                        fontSize = 13.sp,
                        color = AppColors.Muted,
                    )
                    createdLine(latest)?.let {
                        Text(text = it, fontSize = 12.sp, color = AppColors.Muted)
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${formatVnd(latest.totalCost)} · ${latest.days.sumOf { it.meals.size }} bữa",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = AppColors.GreenDark,
                    )
                }
            }
        }

        if (plans.size == 1) return

        Spacer(Modifier.height(24.dp))

        Text(
            text = "Các tuần trước",
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            color = AppColors.Ink,
        )

        Spacer(Modifier.height(12.dp))

        plans.drop(1).forEach { plan ->
            val title = "${planTitle(plan)} · ${formatDateRange(plan.startDate, plan.endDate)}"
            val cost = "${formatVnd(plan.totalCost)} · ${plan.servings} người" + (createdLine(plan)?.let { " · $it" } ?: "")
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(AppColors.Surface)
                    .border(1.dp, AppColors.Line, RoundedCornerShape(16.dp))
                    .clickable { onOpen(plan) }
                    .padding(14.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(AppColors.GreenSoft.copy(alpha = 0.5f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.CalendarToday,
                            contentDescription = null,
                            tint = AppColors.Green,
                            modifier = Modifier.size(20.dp),
                        )
                    }

                    Spacer(Modifier.width(14.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = title,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = AppColors.Ink,
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = cost,
                            fontSize = 12.sp,
                            color = AppColors.Muted,
                        )
                    }

                    IconButton(onClick = { onDelete(plan) }, modifier = Modifier.size(32.dp)) {
                        Icon(Icons.Outlined.DeleteOutline, contentDescription = "Xóa thực đơn", tint = AppColors.Muted)
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}
