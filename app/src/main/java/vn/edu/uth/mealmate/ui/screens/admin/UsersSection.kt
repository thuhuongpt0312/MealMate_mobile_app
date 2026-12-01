package vn.edu.uth.mealmate.ui.screens.admin

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.data.remote.AdminUserDetailDto
import vn.edu.uth.mealmate.data.remote.AdminUserDto
import vn.edu.uth.mealmate.util.formatVnd

@Composable
fun UsersSection(
    uiState: AdminUiState,
    vm: AdminViewModel,
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Text(
                text = "Quản Lý Tài Khoản (${uiState.users.size}/${uiState.userTotal})",
                fontSize = 19.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF1C1917),
            )
            Text(
                text = "Chạm vào người dùng để xem sở thích, ngân sách & thực đơn",
                fontSize = 12.sp,
                color = Color.Gray,
            )
        }

        item {
            OutlinedTextField(
                value = uiState.userQuery,
                onValueChange = { vm.updateUserFilters(query = it) },
                placeholder = { Text("Tìm theo tên hoặc email...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                trailingIcon = {
                    if (uiState.userQuery.isNotEmpty()) {
                        IconButton(onClick = { vm.updateUserFilters(query = "") }) {
                            Icon(Icons.Default.Close, contentDescription = "Xóa")
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            )
        }

        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        selected = uiState.userStatusFilter == null && uiState.userRoleFilter == null,
                        onClick = { vm.updateUserFilters(status = null, role = null) },
                        label = { Text("Tất cả", fontSize = 12.sp) },
                    )
                }
                item {
                    FilterChip(
                        selected = uiState.userStatusFilter == "active",
                        onClick = {
                            vm.updateUserFilters(
                                status = if (uiState.userStatusFilter == "active") null else "active",
                                role = null,
                            )
                        },
                        label = { Text("Đang hoạt động", fontSize = 12.sp) },
                    )
                }
                item {
                    FilterChip(
                        selected = uiState.userStatusFilter == "locked",
                        onClick = {
                            vm.updateUserFilters(
                                status = if (uiState.userStatusFilter == "locked") null else "locked",
                                role = null,
                            )
                        },
                        label = { Text("Đã khóa", fontSize = 12.sp) },
                    )
                }
                item {
                    FilterChip(
                        selected = uiState.userRoleFilter == "admin",
                        onClick = {
                            vm.updateUserFilters(
                                status = null,
                                role = if (uiState.userRoleFilter == "admin") null else "admin",
                            )
                        },
                        label = { Text("Quản trị viên", fontSize = 12.sp) },
                    )
                }
            }
        }

        items(uiState.users, key = { it.id }) { user ->
            UserAdminCard(
                user = user,
                onClickDetail = { vm.loadUserDetail(user.id) },
                onToggleLock = { vm.toggleUserLock(user) },
                onToggleRole = { vm.toggleUserRole(user) },
            )
        }

        if (uiState.users.size < uiState.userTotal) {
            item { LoadMoreButton(uiState.users.size, uiState.userTotal, vm::loadMoreUsers) }
        }
    }

    uiState.selectedUserDetail?.let { detail ->
        UserDetailDialog(
            detail = detail,
            onDismiss = { vm.dismissUserDetail() },
        )
    }
}

@Composable
private fun UserAdminCard(
    user: AdminUserDto,
    onClickDetail: () -> Unit,
    onToggleLock: () -> Unit,
    onToggleRole: () -> Unit,
) {
    val isLocked = user.status == "locked"
    val isAdmin = user.role == "admin"

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClickDetail() },
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = user.name,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        color = Color(0xFF1C1917),
                    )
                    Text(
                        text = user.email,
                        fontSize = 12.sp,
                        color = Color.Gray,
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (isAdmin) {
                        Surface(shape = RoundedCornerShape(6.dp), color = AdminColors.AmberBg) {
                            Text(
                                text = "ADMIN",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = AdminColors.AmberText,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                            )
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = if (isLocked) AdminColors.RedBg else AdminColors.MintSoft,
                    ) {
                        Text(
                            text = if (isLocked) "Đã khóa" else "Hoạt động",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isLocked) AdminColors.RedText else AdminColors.Forest,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        )
                    }
                }
            }

            Spacer(Modifier.height(6.dp))
            Text(
                text = "Tủ bếp: ${user.pantryCount} món • Thực đơn đã tạo: ${user.mealPlanCount}",
                fontSize = 12.sp,
                color = Color(0xFF455A64),
            )

            Spacer(Modifier.height(8.dp))
            HorizontalDivider(color = Color(0xFFF0F2F1))
            Spacer(Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                OutlinedButton(
                    onClick = onToggleLock,
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Icon(
                        imageVector = if (isLocked) Icons.Default.LockOpen else Icons.Default.Lock,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp),
                        tint = if (isLocked) AdminColors.Forest else AdminColors.RedText,
                    )
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = if (isLocked) "Mở khóa" else "Khóa TK",
                        fontSize = 11.sp,
                        color = if (isLocked) AdminColors.Forest else AdminColors.RedText,
                    )
                }

                OutlinedButton(
                    onClick = onToggleRole,
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Default.AdminPanelSettings,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp),
                        tint = AdminColors.ForestMid,
                    )
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = if (isAdmin) "Hạ xuống User" else "Cấp quyền Admin",
                        fontSize = 11.sp,
                        color = AdminColors.ForestMid,
                    )
                }
            }
        }
    }
}

@Composable
private fun UserDetailDialog(
    detail: AdminUserDetailDto,
    onDismiss: () -> Unit,
) {
    val prefs = detail.preferences
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(detail.name, fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Email: ${detail.email}", fontSize = 13.sp)
                Text("Vai trò: ${detail.role.uppercase()} • Trạng thái: ${detail.status}", fontSize = 13.sp)
                HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))
                Text("Hồ sơ dinh dưỡng & ngân sách:", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                if (prefs != null) {
                    Text("• Mục tiêu: ${prefs.goal}", fontSize = 12.sp)
                    Text("• Số người ăn: ${prefs.servings} người", fontSize = 12.sp)
                    Text("• Ngân sách tuần: ${formatVnd(prefs.weeklyBudget)}", fontSize = 12.sp)
                    Text(
                        text = "• Dị ứng / cần tránh: ${prefs.avoid.takeIf { it.isNotEmpty() }?.joinToString(", ") ?: "Không có"}",
                        fontSize = 12.sp,
                    )
                }
                HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))
                Text("• Nguyên liệu trong tủ bếp: ${detail.pantryCount}", fontSize = 12.sp)
                Text("• Tổng thực đơn đã lập: ${detail.mealPlanCount}", fontSize = 12.sp)
                detail.lastPlanAt?.let {
                    Text("• Lần tạo gần nhất: ${it.take(10)}", fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
            ) {
                Text("Đóng")
            }
        },
    )
}
