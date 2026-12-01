package vn.edu.uth.mealmate.ui.screens.notifications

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.ShoppingBag
import androidx.compose.material.icons.outlined.Warning
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import vn.edu.uth.mealmate.ui.components.LoadingView
import vn.edu.uth.mealmate.ui.components.MessageView
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.theme.AppColors

@Composable
fun NotificationsScreen(
    onBack: () -> Unit = {},
    onSettings: () -> Unit = {},
    onMockup: () -> Unit = {},
    vm: NotificationsViewModel = viewModel(),
) {
    val state by vm.uiState.collectAsStateWithLifecycle()
    var selectedFilter by rememberSaveable { mutableStateOf<String?>(null) }
    val filters = NotificationKind.entries

    val visible = state.items.filter { item ->
        selectedFilter == null || item.kind.name == selectedFilter
    }
    val mine = visible.filter { it.kind != NotificationKind.ADMIN }
    val fromAdmin = visible.filter { it.kind == NotificationKind.ADMIN }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
    ) {
        HeaderBar(
            title = "Thông báo",
            onBack = onBack,
            rightContent = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Đánh dấu đã đọc tất cả",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = AppColors.Green,
                        modifier = Modifier.clickable { vm.markAllRead() },
                    )
                    Spacer(Modifier.width(8.dp))
                    IconButton(onClick = onSettings, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Outlined.Settings, contentDescription = "Cài đặt thông báo", tint = AppColors.Ink, modifier = Modifier.size(18.dp))
                    }
                }
            },
        )

        Spacer(Modifier.height(8.dp))

        // Filter chips: lọc thật theo loại thông báo
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            item { FilterPill("Tất cả", selectedFilter == null) { selectedFilter = null } }
            items(filters) { kind ->
                FilterPill(kind.filterLabel, selectedFilter == kind.name) { selectedFilter = kind.name }
            }
        }

        Spacer(Modifier.height(20.dp))

        when {
            state.loading -> LoadingView()
            visible.isEmpty() -> MessageView(
                title = if (state.error != null) "Không tải được thông báo" else "Chưa có thông báo nào",
                message = state.error ?: if (selectedFilter == null) {
                    "Nhắc nhở bữa ăn, đi chợ, ngân sách và thông báo từ MealMate sẽ xuất hiện ở đây."
                } else {
                    "Không có thông báo thuộc mục này."
                },
                actionLabel = if (state.error != null) "Thử lại" else null,
                onAction = vm::load,
            )
            else -> {
                if (mine.isNotEmpty()) {
                    SectionLabel("HÔM NAY")
                    mine.forEach { item ->
                        NotificationCard(item)
                        Spacer(Modifier.height(10.dp))
                    }
                    Spacer(Modifier.height(10.dp))
                }
                if (fromAdmin.isNotEmpty()) {
                    SectionLabel("TỪ MEALMATE")
                    fromAdmin.forEach { item ->
                        NotificationCard(item)
                        Spacer(Modifier.height(10.dp))
                    }
                }
            }
        }

        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(
        text = text,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        color = AppColors.Muted,
        letterSpacing = 0.5.sp,
    )
    Spacer(Modifier.height(10.dp))
}

@Composable
private fun FilterPill(label: String, isSelected: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(if (isSelected) AppColors.Ink else AppColors.Surface)
            .border(1.dp, if (isSelected) AppColors.Ink else AppColors.Line, RoundedCornerShape(20.dp))
            .clickable { onClick() }
            .padding(horizontal = 14.dp, vertical = 8.dp),
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
            color = if (isSelected) Color.White else AppColors.Ink,
        )
    }
}

@Composable
private fun NotificationCard(item: NotificationItem) {
    val icon = when (item.kind) {
        NotificationKind.MEAL -> Icons.Outlined.AccessTime
        NotificationKind.SHOPPING -> Icons.Outlined.ShoppingBag
        NotificationKind.BUDGET -> Icons.Outlined.Warning
        NotificationKind.ADMIN -> Icons.Outlined.AutoAwesome
    }
    val title = item.title
    val body = item.body
    val time = item.time
    val unread = item.unread
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(AppColors.Surface)
            .border(1.dp, AppColors.Line, RoundedCornerShape(16.dp))
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(AppColors.GreenSoft),
                contentAlignment = Alignment.Center,
            ) {
                Icon(imageVector = icon, contentDescription = null, tint = AppColors.Green, modifier = Modifier.size(20.dp))
            }

            Spacer(Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Text(text = title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
                Spacer(Modifier.height(2.dp))
                Text(text = body, fontSize = 13.sp, color = AppColors.Muted, lineHeight = 18.sp)
                Spacer(Modifier.height(4.dp))
                Text(text = time, fontSize = 11.sp, color = AppColors.Muted)
            }

            if (unread) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(AppColors.Green),
                )
            }
        }
    }
}
