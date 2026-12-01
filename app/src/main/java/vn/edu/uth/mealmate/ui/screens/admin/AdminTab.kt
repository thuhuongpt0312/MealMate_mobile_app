package vn.edu.uth.mealmate.ui.screens.admin

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Analytics
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.RestaurantMenu
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector

enum class AdminTab(
    val title: String,
    val icon: ImageVector,
) {
    DASHBOARD(title = "Tổng quan", icon = Icons.Outlined.Dashboard),
    MEALS(title = "Món ăn", icon = Icons.Outlined.RestaurantMenu),
    INGREDIENTS(title = "Nguyên liệu", icon = Icons.Outlined.Inventory2),
    USERS(title = "Người dùng", icon = Icons.Outlined.People),
    REPORTS(title = "Báo cáo", icon = Icons.Outlined.Analytics),
    SETTINGS(title = "Hệ thống", icon = Icons.Outlined.Settings),
}

object AdminColors {
    val Forest = Color(0xFF1B4332)
    val ForestMid = Color(0xFF2D6A4F)
    val MintSoft = Color(0xFFE8F5E9)
    val MintText = Color(0xFF86EFAC)
    val Bg = Color(0xFFF6F8F7)
    val AmberBg = Color(0xFFFFF8E1)
    val AmberText = Color(0xFFE65100)
    val RedBg = Color(0xFFFFEBEE)
    val RedText = Color(0xFFC62828)
    val GrayBg = Color(0xFFECEFF1)
    val GrayText = Color(0xFF455A64)
}

object AdminLabels {
    val slotOptions = listOf(
        "BREAKFAST" to "Bữa sáng",
        "LUNCH" to "Bữa trưa",
        "DINNER" to "Bữa tối",
        "SNACK" to "Bữa phụ",
    )

    val statusOptions = listOf(
        "published" to "Đã duyệt",
        "draft" to "Bản nháp",
        "hidden" to "Đang ẩn",
    )

    val foodGroupOptions = listOf(
        "PROTEIN" to "Thịt & đạm",
        "VEGETABLES" to "Rau củ",
        "PANTRY" to "Đồ khô",
        "DAIRY" to "Sữa & trứng",
        "OTHER" to "Khác",
    )

    fun slotLabel(slot: String): String =
        slotOptions.firstOrNull { it.first == slot }?.second ?: slot

    fun statusLabel(status: String): String =
        statusOptions.firstOrNull { it.first == status }?.second ?: status

    fun groupLabel(group: String): String =
        foodGroupOptions.firstOrNull { it.first == group }?.second ?: group

    fun actionLabel(action: String): String = when (action) {
        "CREATE_RECIPE" -> "Thêm món mới"
        "UPDATE_RECIPE" -> "Cập nhật món"
        "CHANGE_RECIPE_STATUS" -> "Đổi trạng thái món"
        "DELETE_RECIPE" -> "Xóa món ăn"
        "CREATE_INGREDIENT" -> "Thêm nguyên liệu"
        "UPDATE_INGREDIENT" -> "Sửa nguyên liệu"
        "DELETE_INGREDIENT" -> "Xóa nguyên liệu"
        "LOCK_USER" -> "Khóa tài khoản"
        "UNLOCK_USER" -> "Mở khóa tài khoản"
        "UPDATE_USER_ROLE" -> "Phân quyền tài khoản"
        "SEND_NOTIFICATION" -> "Gửi thông báo"
        "UPDATE_SETTINGS" -> "Lưu cài đặt hệ thống"
        "EXPORT_REPORT" -> "Xuất báo cáo CSV"
        else -> action
    }
}
