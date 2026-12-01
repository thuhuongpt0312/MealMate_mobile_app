package vn.edu.uth.mealmate.ui.screens.admin

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.RestaurantMenu
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.ui.components.MealThumbnail
import vn.edu.uth.mealmate.util.MealImages
import vn.edu.uth.mealmate.util.formatVnd

@Composable
fun DashboardSection(
    uiState: AdminUiState,
    onJumpToTab: (AdminTab) -> Unit = {},
) {
    val ov = uiState.overview
    val publishedCount = ov.recipes.byStatus["published"] ?: 0
    val draftCount = ov.recipes.byStatus["draft"] ?: 0

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // 1. Hero Banner
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(AdminColors.Forest, AdminColors.ForestMid),
                            ),
                        )
                        .padding(20.dp),
                ) {
                    Column {
                        Text(
                            text = "BẢNG ĐIỀU KHIỂN QUẢN TRỊ",
                            color = AdminColors.MintText,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Trung tâm điều hành MealMate",
                            color = Color.White,
                            fontSize = 21.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Dữ liệu trực tuyến từ máy chủ • Quản lý thực đơn, nguyên liệu & người dùng",
                            color = Color(0xFFD1FAE5),
                            fontSize = 12.sp,
                        )
                    }
                }
            }
        }

        // 2. 4 KPI Cards (Dữ liệu thật từ /api/admin/dashboard/overview)
        item {
            Text(
                text = "Chỉ Số Hệ Thống Thời Gian Thực",
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF1C1917),
            )
            Spacer(Modifier.height(10.dp))

            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    KpiCard(
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onJumpToTab(AdminTab.USERS) },
                        icon = Icons.Outlined.People,
                        label = "Người dùng",
                        value = "${ov.users.total} tài khoản",
                        sub = "(không tính ${ov.users.admins} admin) • +${ov.users.newLast7Days} mới • ${ov.users.locked} bị khóa",
                        bgColor = Color(0xFFE8F5E9),
                        accentColor = Color(0xFF2E7D32),
                    )
                    KpiCard(
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onJumpToTab(AdminTab.MEALS) },
                        icon = Icons.Outlined.RestaurantMenu,
                        label = "Kho công thức",
                        value = "${ov.recipes.total} món",
                        sub = "$publishedCount đã duyệt • $draftCount nháp",
                        bgColor = Color(0xFFE0F2F1),
                        accentColor = Color(0xFF00695C),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    KpiCard(
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onJumpToTab(AdminTab.REPORTS) },
                        icon = Icons.Outlined.CalendarMonth,
                        label = "Thực đơn đã tạo",
                        value = "${ov.mealPlans.total} tuần",
                        sub = "Hôm nay: +${ov.mealPlans.createdToday} thực đơn",
                        bgColor = AdminColors.AmberBg,
                        accentColor = AdminColors.AmberText,
                    )
                    KpiCard(
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onJumpToTab(AdminTab.REPORTS) },
                        icon = Icons.Outlined.WarningAmber,
                        label = "Chi phí TB / tuần",
                        value = if (ov.mealPlans.averageCost > 0) formatVnd(ov.mealPlans.averageCost) else "0 ₫",
                        sub = "${ov.mealPlans.overBudget} thực đơn vượt ngân sách",
                        bgColor = if (ov.mealPlans.overBudget > 0) AdminColors.RedBg else Color(0xFFF3E5F5),
                        accentColor = if (ov.mealPlans.overBudget > 0) AdminColors.RedText else Color(0xFF6A1B9A),
                    )
                }
            }
        }

        // 3. Biểu đồ cột hoạt động 7 ngày gần nhất (/api/admin/dashboard/activity)
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Hoạt động 7 ngày gần nhất",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF1C1917),
                        )
                        Text(
                            text = "Thực đơn / User mới",
                            fontSize = 11.sp,
                            color = Color.Gray,
                        )
                    }
                    Spacer(Modifier.height(14.dp))

                    val items = uiState.activity
                    val maxVal = (items.maxOfOrNull { maxOf(it.mealPlans, it.newUsers) } ?: 1).coerceAtLeast(1)

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(110.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        items.forEach { day ->
                            val planHeight = ((day.mealPlans.toFloat() / maxVal) * 72f).coerceAtLeast(6f)
                            val userHeight = ((day.newUsers.toFloat() / maxVal) * 72f).coerceAtLeast(6f)
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Bottom,
                            ) {
                                Text(
                                    text = "${day.mealPlans}/${day.newUsers}",
                                    fontSize = 9.sp,
                                    color = Color.Gray,
                                )
                                Spacer(Modifier.height(4.dp))
                                Row(
                                    verticalAlignment = Alignment.Bottom,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .width(10.dp)
                                            .height(planHeight.dp)
                                            .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp))
                                            .background(AdminColors.ForestMid),
                                    )
                                    Box(
                                        modifier = Modifier
                                            .width(10.dp)
                                            .height(userHeight.dp)
                                            .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp))
                                            .background(Color(0xFF81C784)),
                                    )
                                }
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = day.date.takeLast(5),
                                    fontSize = 10.sp,
                                    color = Color.DarkGray,
                                )
                            }
                        }
                    }
                }
            }
        }

        // 4. Món ăn nổi bật / Kho công thức hiện tại
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = if (uiState.popularRecipes.isNotEmpty()) "Top Món Lên Thực Đơn Nhiều Nhất" else "Công Thức Trong Hệ Thống",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF1C1917),
                )
                Text(
                    text = "Quản lý →",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = AdminColors.ForestMid,
                    modifier = Modifier.clickable { onJumpToTab(AdminTab.MEALS) },
                )
            }
            Spacer(Modifier.height(10.dp))

            LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                items(uiState.recipes.take(6)) { recipe ->
                    val plannedCount = uiState.popularRecipes.firstOrNull { it.id == recipe.id }?.timesPlanned ?: 0
                    Card(
                        modifier = Modifier.width(200.dp),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                    ) {
                        Column {
                            MealThumbnail(
                                mealId = recipe.id,
                                imageUrl = recipe.imageUrl,
                                contentDescription = recipe.name,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(110.dp)
                                    .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp)),
                                contentScale = ContentScale.Crop,
                            )
                            Column(modifier = Modifier.padding(12.dp)) {
                                Text(
                                    text = AdminLabels.slotLabel(recipe.slot).uppercase(),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AdminColors.ForestMid,
                                )
                                Text(
                                    text = recipe.name,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Spacer(Modifier.height(4.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(
                                        text = if (plannedCount > 0) "$plannedCount lượt chọn" else "${recipe.minutes}p • ${recipe.calories} kcal",
                                        fontSize = 11.sp,
                                        color = Color.Gray,
                                    )
                                    Text(
                                        text = formatVnd(recipe.pricePerServing),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = AdminColors.Forest,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 5. Danh sách thực đơn người dùng vừa tạo (/api/admin/meal-plans)
        item {
            Text(
                text = "Giám Sát Thực Đơn Gần Đây (${uiState.recentPlans.size})",
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF1C1917),
            )
        }

        if (uiState.recentPlans.isEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Text(
                        text = "Chưa có thực đơn nào được người dùng tạo trong phiên hiện tại.",
                        modifier = Modifier.padding(16.dp),
                        fontSize = 13.sp,
                        color = Color.Gray,
                    )
                }
            }
        } else {
            items(uiState.recentPlans.take(5)) { plan ->
                val isOverBudget = plan.budget != null && plan.totalCost > plan.budget
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = plan.userName ?: "Người dùng",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                            )
                            Text(
                                text = "${plan.startDate} → ${plan.endDate} • ${plan.servings} người (${plan.dayCount} ngày)",
                                fontSize = 12.sp,
                                color = Color.Gray,
                            )
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(
                                text = formatVnd(plan.totalCost),
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = if (isOverBudget) AdminColors.RedText else AdminColors.Forest,
                            )
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = if (isOverBudget) AdminColors.RedBg else AdminColors.MintSoft,
                            ) {
                                Text(
                                    text = if (isOverBudget) "Vượt ngân sách" else "Đạt ngân sách",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (isOverBudget) AdminColors.RedText else AdminColors.Forest,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCard(
    modifier: Modifier = Modifier,
    icon: ImageVector,
    label: String,
    value: String,
    sub: String,
    bgColor: Color,
    accentColor: Color,
) {
    Card(
        modifier = modifier,
        colors = CardDefaults.cardColors(containerColor = bgColor),
        shape = RoundedCornerShape(16.dp),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accentColor,
                modifier = Modifier.size(22.dp),
            )
            Spacer(Modifier.height(8.dp))
            Text(text = label, fontSize = 11.sp, color = accentColor)
            Text(
                text = value,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF1C1917),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = sub,
                fontSize = 10.sp,
                color = accentColor.copy(alpha = 0.85f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
