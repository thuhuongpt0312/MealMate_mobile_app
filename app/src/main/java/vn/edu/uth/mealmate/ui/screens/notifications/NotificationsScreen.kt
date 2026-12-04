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
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.ShoppingBag
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import kotlinx.coroutines.async
import vn.edu.uth.mealmate.data.repository.MealMateRepository
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatVnd

private data class UserNotificationItem(
    val id: String,
    val category: String,
    val title: String,
    val body: String,
    val time: String,
    val isAlert: Boolean = false,
)

@Composable
fun NotificationsScreen(
    onBack: () -> Unit = {},
    onSettings: () -> Unit = {},
    onMockup: () -> Unit = {},
    vm: NotificationsViewModel = viewModel(),
) {

    val repo = remember { MealMateRepository.instance }
    var selectedFilter by remember { mutableStateOf("Tất cả") }
    val filters = listOf("Tất cả", "Hệ thống", "Bữa ăn", "Mua sắm", "Ngân sách")

    var items by remember { mutableStateOf<List<UserNotificationItem>>(emptyList()) }
    var readIds by remember { mutableStateOf<Set<String>>(emptySet()) }

    LaunchedEffect(Unit) {
        val sysDef = async { repo.getMyNotifications().getOrDefault(emptyList()) }
        val planDef = async { repo.getActivePlan().getOrNull() }
        val prefsDef = async { repo.getPreferences().getOrNull() }

        val sysNotifications = sysDef.await()
        val plan = planDef.await()
        val prefs = prefsDef.await()
        val shopping = plan?.let { repo.getShoppingList(it.id).getOrNull() }

        val built = mutableListOf<UserNotificationItem>()

        // 1. Thông báo từ Quản trị viên (Admin Broadcast)
        sysNotifications.forEach { n ->
            built += UserNotificationItem(
                id = "sys_${n.id}",
                category = "Hệ thống",
                title = n.title,
                body = n.body.orEmpty(),
                time = n.sentAt.take(16).replace('T', ' '),
            )
        }

        // 2. Nhắc bữa ăn từ thực đơn đang chọn
        val firstMealName = plan?.days?.firstOrNull()?.meals
            ?.firstOrNull()
            ?.let { plan.recipes?.get(it)?.name }
        built += UserNotificationItem(
            id = "meal_today",
            category = "Bữa ăn",
            title = "Nhắc bữa ăn",
            body = if (firstMealName != null) {
                "Thực đơn đang chọn đã sẵn sàng: $firstMealName và các bữa trong ngày."
            } else {
                "Bạn chưa có thực đơn tuần này. Hãy tạo thực đơn 7 ngày để nhận nhắc bữa tự động."
            },
            time = "Hôm nay",
        )

        // 3. Nhắc đi chợ theo danh sách mua sắm thực tế
        val unboughtCount = shopping?.items?.count { !it.bought } ?: 0
        built += UserNotificationItem(
            id = "shopping_remind",
            category = "Mua sắm",
            title = "Nhắc đi chợ",
            body = when {
                shopping == null -> "Tạo thực đơn để MealMate tự gộp danh sách đi chợ cho bạn."
                unboughtCount > 0 -> "Bạn còn $unboughtCount nguyên liệu chưa mua (${formatVnd(shopping.remaining)})."
                else -> "Tuyệt vời! Bạn đã mua đủ toàn bộ nguyên liệu cho tuần này."
            },
            time = "Hôm nay",
        )

        // 4. Cảnh báo / theo dõi ngân sách thực tế
        val budget = plan?.budget ?: prefs?.weeklyBudget ?: 700_000L
        val cost = plan?.totalCost ?: 0L
        val ratio = if (budget > 0) (cost * 100 / budget).toInt() else 0
        built += UserNotificationItem(
            id = "budget_status",
            category = "Ngân sách",
            title = if (ratio >= 85) "Cảnh báo ngân sách" else "Theo dõi ngân sách tuần",
            body = if (plan != null) {
                "Thực đơn hiện tại dùng $ratio% ngân sách tuần (${formatVnd(cost)} / ${formatVnd(budget)})."
            } else {
                "Ngân sách mục tiêu hiện tại của bạn là ${formatVnd(budget)}/tuần."
            },
            time = "Cập nhật tự động",
            isAlert = ratio >= 85,
        )

        items = built
    }

    val filteredItems = remember(items, selectedFilter) {
        if (selectedFilter == "Tất cả") items else items.filter { it.category == selectedFilter }
    }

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

                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .clickable { readIds = items.map { it.id }.toSet() }
                            .padding(horizontal = 4.dp, vertical = 2.dp),

                        modifier = Modifier.clickable { vm.markAllRead() },

                    )
                    Spacer(Modifier.width(6.dp))
                    IconButton(onClick = onSettings, modifier = Modifier.size(28.dp)) {
                        Icon(
                            Icons.Outlined.Settings,
                            contentDescription = "Cài đặt thông báo",
                            tint = AppColors.Ink,
                            modifier = Modifier.size(18.dp),
                        )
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


        Spacer(Modifier.height(18.dp))

        if (filteredItems.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(AppColors.Surface)
                    .border(1.dp, AppColors.Line, RoundedCornerShape(16.dp))
                    .padding(20.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "Chưa có thông báo nào trong mục \"$selectedFilter\".",
                    fontSize = 13.sp,
                    color = AppColors.Muted,
                )
            }
        } else {
            filteredItems.forEach { item ->
                val unread = item.id !in readIds
                if (item.isAlert) {
                    AlertNotificationCard(
                        title = item.title,
                        body = item.body,
                        time = item.time,
                        unread = unread,
                        onClick = { readIds = readIds + item.id },
                    )
                } else {
                    NotificationCard(
                        icon = iconForCategory(item.category),
                        title = item.title,
                        body = item.body,
                        time = item.time,
                        unread = unread,
                        onClick = { readIds = readIds + item.id },
                    )
                }
                Spacer(Modifier.height(10.dp))
            }
        }

        Spacer(Modifier.height(24.dp))
    }
}

private fun iconForCategory(category: String): ImageVector = when (category) {
    "Hệ thống" -> Icons.Outlined.Campaign
    "Bữa ăn" -> Icons.Outlined.AccessTime
    "Mua sắm" -> Icons.Outlined.ShoppingBag
    "Ngân sách" -> Icons.Outlined.WarningAmber
    else -> Icons.Outlined.AutoAwesome
}

@Composable
private fun AlertNotificationCard(
    title: String,
    body: String,
    time: String,
    unread: Boolean,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFFFBEAE8))
            .border(1.dp, Color(0xFFF5C6CB), RoundedCornerShape(16.dp))
            .clickable { onClick() }
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFFC0392B),
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = body,
                    fontSize = 13.sp,
                    color = AppColors.Ink,
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = time,
                    fontSize = 11.sp,
                    color = AppColors.Muted,
                )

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
            if (unread) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(Color(0xFFC0392B)),
                )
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

private fun NotificationCard(
    icon: ImageVector,
    title: String,
    body: String,
    time: String,
    unread: Boolean,
    onClick: () -> Unit,
) {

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
            .clickable { onClick() }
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
