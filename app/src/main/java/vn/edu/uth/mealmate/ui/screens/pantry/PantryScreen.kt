package vn.edu.uth.mealmate.ui.screens.pantry

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import vn.edu.uth.mealmate.data.remote.PantryItemDto
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.components.LoadingView
import vn.edu.uth.mealmate.ui.components.MessageView
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatQuantity
import kotlin.math.abs

/** Màu ô vuông đầu dòng, chọn theo tên để mỗi nguyên liệu luôn giữ một màu. */
private val badgeColors = listOf(
    Color(0xFFDCC8B4),
    Color(0xFFF7E4A8),
    Color(0xFFE8B2A6),
    Color(0xFFAFD6BE),
    Color(0xFFF2BA8C),
    Color(0xFFD8D2C5),
)

private fun badgeColorOf(name: String) = badgeColors[abs(name.trim().lowercase().hashCode()) % badgeColors.size]

@Composable
fun PantryScreen(
    onBack: () -> Unit = {},
    vm: PantryViewModel = viewModel(),
) {
    val uiState by vm.uiState.collectAsStateWithLifecycle()
    val quick by vm.quick.collectAsStateWithLifecycle()
    var showAddDialog by rememberSaveable { mutableStateOf(false) }
    var quickText by rememberSaveable { mutableStateOf("") }

    val loaded = uiState as? PantryUiState.Success
    if (showAddDialog && loaded != null) {
        AddPantryItemDialog(
            saving = loaded.saving,
            error = loaded.message,
            onAdd = { name, amount, unit -> vm.addPantryItem(name, amount, unit) { showAddDialog = false } },
            onDismiss = {
                showAddDialog = false
                vm.clearMessage()
            },
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .padding(horizontal = 20.dp)
            .verticalScroll(rememberScrollState()),
    ) {
        HeaderBar(
            title = "Tủ bếp",
            subtitle = "MealMate lên món từ nguyên liệu bạn có",
            onBack = onBack,
            rightContent = {
                if (loaded != null) {
                    IconButton(
                        onClick = { showAddDialog = true },
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(AppColors.Surface)
                            .border(1.dp, AppColors.Line, CircleShape),
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = "Thêm nguyên liệu", tint = AppColors.Ink)
                    }
                }
            },
        )

        Spacer(Modifier.height(12.dp))

        when (val state = uiState) {
            PantryUiState.Loading -> LoadingView()
            is PantryUiState.Error -> MessageView(
                title = "Không tải được tủ bếp",
                message = state.message,
                actionLabel = "Thử lại",
                onAction = vm::loadPantry,
            )
            is PantryUiState.Success -> PantryContent(
                state = if (showAddDialog) state.copy(message = null) else state,
                onDelete = vm::deletePantryItem,
                onDismissMessage = vm::clearMessage,
                quick = quick,
                quickText = quickText,
                onQuickTextChange = { quickText = it },
                onQuickSubmit = { vm.quickAdd(quickText) { leftover -> quickText = leftover } },
            )
        }

        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun PantryContent(
    state: PantryUiState.Success,
    onDelete: (String) -> Unit,
    onDismissMessage: () -> Unit,
    quick: QuickAddState,
    quickText: String,
    onQuickTextChange: (String) -> Unit,
    onQuickSubmit: () -> Unit,
) {
    QuickAddCard(quick, quickText, onQuickTextChange, onQuickSubmit)
    Spacer(Modifier.height(14.dp))

    // Banner Tiết kiệm hơn với tủ bếp
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(AppColors.GreenSoft.copy(alpha = 0.6f))
            .padding(16.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Icon(
                imageVector = Icons.Outlined.AutoAwesome,
                contentDescription = null,
                tint = AppColors.Green,
                modifier = Modifier.size(20.dp),
            )
            Spacer(Modifier.width(10.dp))
            Column {
                Text(
                    text = "Tiết kiệm hơn với tủ bếp",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.GreenDark,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "${state.items.size} nguyên liệu sẽ được trừ khỏi danh sách mua sắm khi bạn tạo thực đơn mới.",
                    fontSize = 13.sp,
                    color = AppColors.Muted,
                )
            }
        }
    }

    if (state.message != null) {
        Spacer(Modifier.height(10.dp))
        Text(
            text = state.message,
            fontSize = 13.sp,
            color = AppColors.Orange,
            modifier = Modifier.clickable { onDismissMessage() },
        )
    }

    Spacer(Modifier.height(20.dp))

    if (state.items.isEmpty()) {
        MessageView(title = "Tủ bếp đang trống", message = "Thêm nguyên liệu bạn đang có để tiết kiệm khi đi chợ.")
    }

    // Danh sách nguyên liệu trong tủ bếp
    state.items.forEach { item ->
        PantryRow(item, onDelete = { onDelete(item.id) })
        Spacer(Modifier.height(10.dp))
    }
}

/** Ô nhập nhanh: một dòng chữ, server tự nhận ra nguyên liệu, số lượng và hạn dùng. */
@Composable
private fun QuickAddCard(
    quick: QuickAddState,
    text: String,
    onTextChange: (String) -> Unit,
    onSubmit: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(AppColors.Surface)
            .border(1.dp, AppColors.Line, RoundedCornerShape(18.dp))
            .padding(14.dp),
    ) {
        Text(
            text = "Nhập nhanh đồ đang có",
            fontSize = 14.sp,
            fontWeight = FontWeight.Bold,
            color = AppColors.Ink,
        )
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = text,
                onValueChange = onTextChange,
                placeholder = { Text("trứng 10, 4 quả cà chua, 3 lạng thịt…", fontSize = 13.sp) },
                singleLine = true,
                enabled = !quick.busy,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { onSubmit() }),
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            TextButton(onClick = onSubmit, enabled = !quick.busy) {
                Text(
                    text = if (quick.busy) "Đang thêm…" else "Thêm",
                    color = AppColors.GreenDark,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
        if (quick.addedText != null) {
            Spacer(Modifier.height(8.dp))
            Text(
                text = "Đã thêm: ${quick.addedText}",
                fontSize = 13.sp,
                color = AppColors.GreenDark,
            )
        }
        if (quick.unknown.isNotEmpty()) {
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Chưa nhận ra: ${quick.unknown.joinToString(", ") { "“$it”" }}. Sửa lại tên hoặc thêm tay bằng nút +.",
                fontSize = 13.sp,
                color = AppColors.Orange,
            )
        }
        if (quick.error != null) {
            Spacer(Modifier.height(6.dp))
            Text(text = quick.error, fontSize = 13.sp, color = AppColors.Orange)
        }
    }
}

/** "hết hạn hôm nay" / "hết hạn mai" / "còn 3 ngày" / "đã quá hạn"; null nếu không có hạn. */
private fun expiryText(daysLeft: Int?): String? = when {
    daysLeft == null -> null
    daysLeft < 0 -> "đã quá hạn"
    daysLeft == 0 -> "hết hạn hôm nay"
    daysLeft == 1 -> "hết hạn mai"
    else -> "còn $daysLeft ngày"
}

@Composable
private fun PantryRow(item: PantryItemDto, onDelete: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(AppColors.Surface)
            .border(1.dp, AppColors.Line, RoundedCornerShape(16.dp))
            .padding(start = 14.dp, top = 4.dp, bottom = 4.dp, end = 4.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(badgeColorOf(item.name)),
            )

            Spacer(Modifier.width(14.dp))

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${item.name} · ${formatQuantity(item.amount, item.unit)}",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = AppColors.Ink,
                )
                expiryText(item.daysLeft)?.let { expiry ->
                    Text(
                        text = expiry,
                        fontSize = 12.sp,
                        color = if (item.status == "soon" || item.status == "expired") AppColors.Orange else AppColors.Muted,
                    )
                }
            }

            IconButton(onClick = onDelete) {
                Icon(Icons.Outlined.DeleteOutline, contentDescription = "Xóa ${item.name}", tint = AppColors.Muted)
            }
        }
    }
}
