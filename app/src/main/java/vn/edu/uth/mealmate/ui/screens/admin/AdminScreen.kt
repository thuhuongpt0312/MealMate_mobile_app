package vn.edu.uth.mealmate.ui.screens.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminScreen(
    onSwitchToUserApp: () -> Unit = {},
    onLoggedOut: () -> Unit = {},
    onAdminRevoked: () -> Unit = onSwitchToUserApp,
    vm: AdminViewModel = viewModel(),
) {
    var selectedTab by rememberSaveable { mutableStateOf(AdminTab.DASHBOARD) }
    val uiState by vm.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }
    var confirmLogout by remember { mutableStateOf(false) }

    // 403 ADMIN_REQUIRED: không còn quyền admin → làm mới vai trò rồi về giao diện người dùng
    LaunchedEffect(uiState.adminRevoked) {
        if (uiState.adminRevoked) {
            vn.edu.uth.mealmate.data.repository.MealMateRepository.instance.getMe()
            onAdminRevoked()
        }
    }

    LaunchedEffect(uiState.message) {
        val msg = uiState.message
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            vm.clearMessage()
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "Trung tâm điều hành MealMate",
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 17.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = selectedTab.title,
                            fontSize = 11.sp,
                            color = AdminColors.MintText,
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { vm.refreshAll() }) {
                        Icon(
                            imageVector = Icons.Outlined.Refresh,
                            contentDescription = "Làm mới dữ liệu",
                            tint = Color.White,
                        )
                    }
                    IconButton(onClick = { confirmLogout = true }) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.Logout,
                            contentDescription = "Đăng xuất",
                            tint = Color(0xFFFFCDD2),
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = AdminColors.Forest,
                    titleContentColor = Color.White,
                ),
            )
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                AdminTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = selectedTab == tab,
                        onClick = { selectedTab = tab },
                        icon = {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = tab.title,
                                modifier = Modifier.size(20.dp),
                            )
                        },
                        label = {
                            Text(
                                text = tab.title,
                                fontSize = 10.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = AdminColors.Forest,
                            selectedTextColor = AdminColors.Forest,
                            indicatorColor = AdminColors.MintSoft,
                        ),
                    )
                }
            }
        },
    ) { innerPadding ->
        if (confirmLogout) {
            androidx.compose.material3.AlertDialog(
                onDismissRequest = { confirmLogout = false },
                title = { Text("Đăng xuất?") },
                text = { Text("Bạn sẽ quay về màn hình Đăng nhập.") },
                confirmButton = {
                    androidx.compose.material3.TextButton(onClick = {
                        confirmLogout = false
                        vm.logout(onLoggedOut)
                    }) { Text("Đăng xuất") }
                },
                dismissButton = {
                    androidx.compose.material3.TextButton(onClick = { confirmLogout = false }) { Text("Hủy") }
                },
            )
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(AdminColors.Bg)
                .padding(innerPadding),
        ) {
            if (uiState.isLoading) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = AdminColors.ForestMid,
                )
            }

            uiState.error?.let { err ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(AdminColors.RedBg)
                        .clickable { vm.refreshAll() }
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "$err • Chạm để tải lại",
                        color = AdminColors.RedText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
            }

            Box(modifier = Modifier.fillMaxSize()) {
                when (selectedTab) {
                    AdminTab.DASHBOARD -> DashboardSection(
                        uiState = uiState,
                        onJumpToTab = { selectedTab = it },
                    )
                    AdminTab.MEALS -> MealsSection(
                        uiState = uiState,
                        vm = vm,
                    )
                    AdminTab.INGREDIENTS -> IngredientsSection(
                        uiState = uiState,
                        vm = vm,
                    )
                    AdminTab.USERS -> UsersSection(
                        uiState = uiState,
                        vm = vm,
                    )
                    AdminTab.REPORTS -> ReportsSection(
                        uiState = uiState,
                        vm = vm,
                    )
                    AdminTab.SETTINGS -> SettingsSection(
                        uiState = uiState,
                        vm = vm,
                    )
                }
            }
        }
    }
}

/** Nút "Tải thêm" cuối danh sách phân trang, ghi rõ đã hiển thị bao nhiêu trên tổng số. */
@Composable
internal fun LoadMoreButton(shown: Int, total: Int, onClick: () -> Unit) {
    if (shown >= total) return
    androidx.compose.material3.OutlinedButton(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Text("Tải thêm ($shown/$total)")
    }
}
