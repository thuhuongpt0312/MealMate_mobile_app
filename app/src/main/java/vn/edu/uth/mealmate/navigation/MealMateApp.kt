package vn.edu.uth.mealmate.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.ShoppingBag
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import vn.edu.uth.mealmate.ui.theme.AppColors
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import vn.edu.uth.mealmate.data.session.SessionManager
import vn.edu.uth.mealmate.ui.screens.admin.AdminScreen
import vn.edu.uth.mealmate.ui.screens.auth.RegisterScreen
import vn.edu.uth.mealmate.ui.screens.favorites.FavoritesScreen
import vn.edu.uth.mealmate.ui.screens.history.HistoryScreen
import vn.edu.uth.mealmate.ui.screens.home.HomeScreen
import vn.edu.uth.mealmate.ui.screens.assistant.AssistantScreen
import vn.edu.uth.mealmate.ui.screens.scan.ScanScreen
import vn.edu.uth.mealmate.ui.screens.mealplan.MealDetailScreen
import vn.edu.uth.mealmate.ui.screens.mealplan.MealPlanScreen
import vn.edu.uth.mealmate.ui.screens.notifications.NotificationMockupScreen
import vn.edu.uth.mealmate.ui.screens.notifications.NotificationSettingsScreen
import vn.edu.uth.mealmate.ui.screens.notifications.NotificationsScreen
import vn.edu.uth.mealmate.ui.screens.nutrition.NutritionScreen
import vn.edu.uth.mealmate.ui.screens.onboarding.OnboardingScreen
import vn.edu.uth.mealmate.ui.screens.pantry.PantryScreen
import vn.edu.uth.mealmate.ui.screens.plan.CreatePlanScreen
import vn.edu.uth.mealmate.ui.screens.plan.GeneratingScreen
import vn.edu.uth.mealmate.ui.screens.profile.ImageCreditsScreen
import vn.edu.uth.mealmate.ui.screens.profile.ProfileScreen
import vn.edu.uth.mealmate.ui.screens.setup.SetupScreen
import vn.edu.uth.mealmate.ui.screens.shopping.ShoppingScreen
import vn.edu.uth.mealmate.ui.screens.stats.CostStatsScreen

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab(Routes.HOME, "Trang chủ", Icons.Outlined.Home),
    Tab(Routes.MEAL_PLAN, "Thực đơn", Icons.Outlined.CalendarMonth),
    Tab(Routes.SHOPPING, "Mua sắm", Icons.Outlined.ShoppingBag),
    Tab(Routes.HISTORY, "Lịch sử", Icons.Outlined.History),
    Tab(Routes.PROFILE, "Cá nhân", Icons.Outlined.Person),
)

private fun NavHostController.goToTab(route: String) {
    if (currentDestination?.route == route) return
    if (route == Routes.HOME) {
        val popped = popBackStack(Routes.HOME, inclusive = false)
        if (!popped) {
            navigate(Routes.HOME) {
                popUpTo(graph.id) { inclusive = true }
                launchSingleTop = true
            }
        }
        return
    }
    navigate(route) {
        popUpTo(Routes.HOME) { inclusive = false }
        launchSingleTop = true
    }
}

@Composable
fun MealMateApp() {
    val nav = rememberNavController()
    val current = nav.currentBackStackEntryAsState().value?.destination?.route
    val showBottomBar = tabs.any { it.route == current }

    // Đã đăng nhập từ lần trước: nếu là Admin thì vào thẳng Bảng điều khiển Quản trị, còn User vào Trang chủ
    val startDestination = remember {
        when {
            !SessionManager.isLoggedIn -> Routes.ONBOARDING
            SessionManager.isAdmin -> Routes.ADMIN
            else -> Routes.HOME
        }
    }

    // Đăng xuất, token hết hạn (401) hay tài khoản bị khóa → quay về màn Đăng nhập (chế độ đăng nhập),
    // xóa toàn bộ back stack. Đây là nơi DUY NHẤT điều hướng khi đăng xuất.
    val token by SessionManager.token.collectAsStateWithLifecycle()
    var wasLoggedIn by remember { mutableStateOf(token != null) }
    LaunchedEffect(token) {
        if (token == null && wasLoggedIn) {
            nav.navigate(Routes.register(login = true)) { popUpTo(nav.graph.id) { inclusive = true } }
        } else if (token != null) {
            // Luôn làm mới vai trò từ server: tài khoản vừa bị hạ quyền admin thì không được ở lại màn Admin
            vn.edu.uth.mealmate.data.repository.MealMateRepository.instance.getMe().onSuccess { user ->
                val onAdmin = nav.currentDestination?.route == Routes.ADMIN
                if (user.role != "admin" && onAdmin) {
                    nav.navigate(Routes.HOME) { popUpTo(nav.graph.id) { inclusive = true } }
                }
            }
        }
        wasLoggedIn = token != null
    }

    Scaffold(
        bottomBar = {
            if (showBottomBar) {
                NavigationBar(containerColor = AppColors.Surface) {
                    tabs.forEach { tab ->
                        NavigationBarItem(
                            selected = current == tab.route,
                            onClick = { nav.goToTab(tab.route) },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = AppColors.GreenDark,
                                selectedTextColor = AppColors.GreenDark,
                                indicatorColor = AppColors.GreenSoft,
                                unselectedIconColor = AppColors.Muted,
                                unselectedTextColor = AppColors.Muted,
                            ),
                        )
                    }
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = nav,
            startDestination = startDestination,
            modifier = Modifier.padding(padding),
        ) {
            // --- Bắt đầu ---
            composable(Routes.ONBOARDING) {
                OnboardingScreen(onFinish = {
                    nav.navigate(Routes.register()) { popUpTo(Routes.ONBOARDING) { inclusive = true } }
                })
            }
            composable(
                route = Routes.REGISTER,
                arguments = listOf(navArgument("login") { type = NavType.BoolType; defaultValue = false }),
            ) { entry ->
                RegisterScreen(
                    startInLoginMode = entry.arguments?.getBoolean("login") ?: false,
                    onRegister = {
                        nav.navigate(Routes.setup(edit = false)) { popUpTo(Routes.REGISTER) { inclusive = true } }
                    },
                    // Tài khoản Admin tự động vào Bảng điều khiển Quản trị, tài khoản thường vào Trang chủ
                    onLogin = { user ->
                        val target = if (user.role == "admin") Routes.ADMIN else Routes.HOME
                        nav.navigate(target) { popUpTo(nav.graph.id) { inclusive = true } }
                    },
                )
            }
            composable(
                route = Routes.SETUP,
                arguments = listOf(navArgument("edit") { type = NavType.BoolType; defaultValue = false }),
            ) { entry ->
                // edit=true (mở từ màn Cá nhân): lưu xong quay lại; lần đầu sau đăng ký thì vào Trang chủ
                val editing = entry.arguments?.getBoolean("edit") ?: false
                SetupScreen(
                    onFinish = {
                        if (editing) {
                            nav.popBackStack()
                        } else {
                            nav.navigate(Routes.HOME) { popUpTo(nav.graph.id) { inclusive = true } }
                        }
                    },
                    onBack = if (editing) ({ nav.popBackStack() }) else null,
                )
            }

            // --- Trải nghiệm chính ---
            composable(Routes.HOME) {
                HomeScreen(
                    onCreatePlan = { nav.navigate(Routes.CREATE_PLAN) },
                    onNotifications = { nav.navigate(Routes.NOTIFICATIONS) },
                    onPantry = { nav.navigate(Routes.PANTRY) },
                    onNutrition = { nav.navigate(Routes.NUTRITION) },
                    onFavorites = { nav.navigate(Routes.FAVORITES) },
                    onCostStats = { nav.navigate(Routes.COST_STATS) },
                    onOpenWeek = { nav.goToTab(Routes.MEAL_PLAN) },
                    onOpenMeal = { mealId, servings -> nav.navigate(Routes.mealDetail(mealId, servings)) },
                    onOpenAssistant = { nav.navigate(Routes.ASSISTANT) },
                    onOpenScan = { nav.navigate(Routes.SCAN) },
                )
            }
            composable(Routes.ASSISTANT) {
                AssistantScreen(
                    onBack = { nav.popBackStack() },
                    onNavigate = { route -> if (tabs.any { it.route == route }) nav.goToTab(route) else nav.navigate(route) },
                )
            }
            composable(Routes.SCAN) {
                ScanScreen(onBack = { nav.popBackStack() }, onDone = { nav.popBackStack() })
            }
            composable(Routes.CREATE_PLAN) {
                CreatePlanScreen(
                    onBack = { nav.popBackStack() },
                    onCreate = { days, servings -> nav.navigate(Routes.generating(days, servings)) },
                )
            }
            composable(
                route = Routes.GENERATING,
                arguments = listOf(
                    navArgument("days") { type = NavType.IntType; defaultValue = 7 },
                    navArgument("servings") { type = NavType.IntType; defaultValue = 0 },
                ),
            ) { entry ->
                GeneratingScreen(
                    days = entry.arguments?.getInt("days") ?: 7,
                    servings = entry.arguments?.getInt("servings")?.takeIf { it > 0 },
                    onDone = { nav.goToTab(Routes.MEAL_PLAN) },
                    onBack = { nav.popBackStack() },
                )
            }

            // --- Bữa ăn ---
            composable(Routes.MEAL_PLAN) {
                MealPlanScreen(
                    onOpenMeal = { mealId, servings -> nav.navigate(Routes.mealDetail(mealId, servings)) },
                    onShopping = { nav.goToTab(Routes.SHOPPING) },
                    onCreatePlan = { nav.navigate(Routes.CREATE_PLAN) },
                )
            }
            composable(
                route = Routes.MEAL_DETAIL,
                arguments = listOf(
                    navArgument("mealId") { type = NavType.StringType },
                    navArgument("servings") { type = NavType.IntType; defaultValue = 0 },
                ),
            ) { entry ->
                MealDetailScreen(
                    mealId = entry.arguments?.getString("mealId").orEmpty(),
                    servings = entry.arguments?.getInt("servings")?.coerceAtLeast(0) ?: 0,
                    onBack = { nav.popBackStack() },
                )
            }

            // --- Tiện ích, thư viện ---
            composable(Routes.SHOPPING) {
                ShoppingScreen(
                    onPantry = { nav.navigate(Routes.PANTRY) },
                    onCreatePlan = { nav.navigate(Routes.CREATE_PLAN) },
                )
            }
            composable(Routes.PANTRY) { PantryScreen(onBack = { nav.popBackStack() }) }
            composable(Routes.NUTRITION) { NutritionScreen(onBack = { nav.popBackStack() }) }
            composable(Routes.FAVORITES) {
                FavoritesScreen(
                    onBack = { nav.popBackStack() },
                    onOpenMeal = { mealId -> nav.navigate(Routes.mealDetail(mealId)) },
                )
            }
            composable(Routes.HISTORY) {
                HistoryScreen(
                    onOpenPlan = { nav.goToTab(Routes.MEAL_PLAN) },
                    onCreatePlan = { nav.navigate(Routes.CREATE_PLAN) },
                )
            }

            // --- Thông báo ---
            composable(Routes.NOTIFICATIONS) {
                NotificationsScreen(
                    onBack = { nav.popBackStack() },
                    onSettings = { nav.navigate(Routes.NOTIFICATION_SETTINGS) },
                    onMockup = { nav.navigate(Routes.NOTIFICATION_MOCKUP) },
                )
            }
            composable(Routes.NOTIFICATION_SETTINGS) {
                NotificationSettingsScreen(
                    onBack = { nav.popBackStack() },
                    onMockup = { nav.navigate(Routes.NOTIFICATION_MOCKUP) },
                )
            }
            composable(Routes.NOTIFICATION_MOCKUP) {
                NotificationMockupScreen(onBack = { nav.popBackStack() })
            }

            // --- Thống kê, tài khoản, quản trị ---
            composable(Routes.COST_STATS) { CostStatsScreen(onBack = { nav.popBackStack() }) }
            composable(Routes.PROFILE) {
                ProfileScreen(
                    onNotificationSettings = { nav.navigate(Routes.NOTIFICATION_SETTINGS) },
                    onCostStats = { nav.navigate(Routes.COST_STATS) },
                    onImageCredits = { nav.navigate(Routes.IMAGE_CREDITS) },
                    onEditPreferences = { nav.navigate(Routes.setup(edit = true)) },
                    onOpenAdmin = { nav.navigate(Routes.ADMIN) },
                )
            }
            composable(Routes.IMAGE_CREDITS) { ImageCreditsScreen(onBack = { nav.popBackStack() }) }
            composable(Routes.ADMIN) {
                AdminScreen(
                    onSwitchToUserApp = {
                        nav.navigate(Routes.HOME) {
                            popUpTo(Routes.ADMIN) { inclusive = false }
                            launchSingleTop = true
                        }
                    },
                    // Điều hướng khi đăng xuất do LaunchedEffect(token) ở trên đảm nhiệm
                    onLoggedOut = {},
                    onAdminRevoked = {
                        nav.navigate(Routes.HOME) { popUpTo(nav.graph.id) { inclusive = true } }
                    },
                )
            }
        }
    }
}
