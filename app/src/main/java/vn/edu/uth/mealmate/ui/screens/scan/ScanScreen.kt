package vn.edu.uth.mealmate.ui.screens.scan

import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatAmount
import vn.edu.uth.mealmate.util.formatVnd
import vn.edu.uth.mealmate.util.parseAmount
import vn.edu.uth.mealmate.util.parseApiDate

private val UnsureBg = Color(0xFFFFF4CC)
private val UnsureBorder = Color(0xFFF0D77A)

/** Quét hóa đơn / ảnh đồ ăn: chọn ảnh → đọc → xác nhận từng dòng → cất vào tủ bếp. */
@Composable
fun ScanScreen(onBack: () -> Unit, onDone: () -> Unit) {
    val viewModel: ScanViewModel = viewModel()
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val done by viewModel.done.collectAsStateWithLifecycle()
    val context = LocalContext.current

    LaunchedEffect(done) {
        done?.let { (added, ticked) ->
            val message = "Đã cất $added món vào tủ" + if (ticked > 0) ", tick $ticked món trong danh sách đi chợ" else ""
            Toast.makeText(context.applicationContext, message, Toast.LENGTH_LONG).show()
            viewModel.consumeDone()
            onDone()
        }
    }

    if (state is ScanUiState.Review) {
        BackHandler { viewModel.discard() }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp),
    ) {
        HeaderBar(
            title = "Quét hóa đơn",
            subtitle = "Hóa đơn, đơn hàng online hoặc ảnh đồ vừa mua",
            onBack = {
                if (state is ScanUiState.Review) viewModel.discard() else onBack()
            },
        )
        when (val current = state) {
            is ScanUiState.Idle -> PickStep(viewModel, current.error)
            ScanUiState.Reading -> ReadingStep()
            is ScanUiState.Review -> ReviewStep(viewModel, current)
        }
    }
}

@Composable
private fun PickStep(viewModel: ScanViewModel, error: String?) {
    val context = LocalContext.current
    var cameraUri by rememberSaveable { mutableStateOf<Uri?>(null) }

    val takePicture = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val uri = cameraUri
        cameraUri = null
        if (uri == null) return@rememberLauncherForActivityResult
        val resolver = context.applicationContext.contentResolver
        if (ok) {
            viewModel.scan(resolver, uri, cleanup = { runCatching { resolver.delete(uri, null, null) } })
        } else {
            runCatching { resolver.delete(uri, null, null) }
        }
    }
    val pickImage = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) viewModel.scan(context.applicationContext.contentResolver, uri)
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(top = 8.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text(
            "Chụp hóa đơn, ảnh chụp màn hình đơn hàng hoặc đồ vừa mua về. MealMate đọc giúp từng món và cất vào tủ bếp cho bạn.",
            fontSize = 14.sp,
            lineHeight = 20.sp,
            color = AppColors.Muted,
        )
        Text(
            "Chụp thẳng, đủ sáng, thấy rõ cả tên hàng lẫn số lượng. MealMate không lưu ảnh của bạn.",
            fontSize = 13.sp,
            lineHeight = 18.sp,
            color = AppColors.Muted,
        )
        if (error != null) {
            Text(error, color = AppColors.Orange, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        }
        Button(
            onClick = {
                try {
                    val dir = File(context.cacheDir, "scan").apply { mkdirs() }
                    val file = File.createTempFile("scan_", ".jpg", dir)
                    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
                    cameraUri = uri
                    takePicture.launch(uri)
                } catch (_: Exception) {
                    cameraUri = null
                    viewModel.showError("Không mở được máy ảnh. Bạn thử chọn ảnh từ thư viện nhé.")
                }
            },
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.buttonColors(containerColor = AppColors.Green),
        ) {
            Icon(Icons.Filled.CameraAlt, contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.size(8.dp))
            Text("Chụp ảnh", fontWeight = FontWeight.Bold)
        }
        OutlinedButton(
            onClick = { pickImage.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, AppColors.Green),
        ) {
            Icon(Icons.Filled.PhotoLibrary, contentDescription = null, tint = AppColors.GreenDark, modifier = Modifier.size(20.dp))
            Spacer(Modifier.size(8.dp))
            Text("Chọn từ thư viện", color = AppColors.GreenDark, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun ReadingStep() {
    Column(
        modifier = Modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        CircularProgressIndicator(color = AppColors.Green)
        Spacer(Modifier.height(16.dp))
        Text("Đang đọc ảnh…", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
        Spacer(Modifier.height(6.dp))
        Text(
            "Thường mất 5–15 giây. MealMate không lưu ảnh của bạn.",
            fontSize = 13.sp,
            color = AppColors.Muted,
            textAlign = TextAlign.Center,
        )
    }
}

private fun kindLabel(kind: String) = when (kind) {
    "receipt" -> "Hóa đơn"
    "order" -> "Đơn hàng online"
    "groceries" -> "Ảnh đồ mua"
    else -> "Ảnh"
}

/** "2026-12-08" → "08/12" */
private fun shortDate(iso: String?): String? =
    iso?.let(::parseApiDate)?.let { "%02d/%02d".format(it.dayOfMonth, it.monthValue) }

/** "2026-12-08" → "08/12/2026" */
private fun fullDate(iso: String?): String? =
    iso?.let(::parseApiDate)?.let { "%02d/%02d/%d".format(it.dayOfMonth, it.monthValue, it.year) }

/** `Thịt heo xay · 352 g · hạn 08/12 · 45.000đ` */
private fun rowLine(row: ScanRow): String {
    val amount = parseAmount(row.amount)?.let { formatAmount(it) } ?: row.amount.trim()
    val quantity = listOf(amount, row.unit.trim()).filter { it.isNotEmpty() }.joinToString(" ")
    return listOfNotNull(
        row.name,
        quantity.ifEmpty { null },
        shortDate(row.expiresOn)?.let { "hạn $it" },
        row.price?.let { formatVnd(it) },
    ).joinToString(" · ")
}

@Composable
private fun ReviewStep(viewModel: ScanViewModel, review: ScanUiState.Review) {
    var editingKey by rememberSaveable { mutableStateOf<String?>(null) }
    val editing = review.rows.firstOrNull { it.key == editingKey }

    Column(modifier = Modifier.fillMaxSize()) {
        val title = kindLabel(review.kind) + (review.store?.let { " · $it" } ?: "")
        val subtitle = listOfNotNull(
            fullDate(review.date),
            review.total?.let { "Tổng ${formatVnd(it)}" },
            "${review.rows.size} món ăn được",
        ).joinToString(" · ")
        Text(title, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink)
        Text(subtitle, fontSize = 13.sp, color = AppColors.Muted)
        Spacer(Modifier.height(10.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            ScanMode.entries.forEach { mode ->
                FilterChip(
                    selected = review.mode == mode,
                    onClick = { viewModel.setMode(mode) },
                    label = { Text(mode.label) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AppColors.GreenSoft,
                        selectedLabelColor = AppColors.GreenDark,
                    ),
                )
            }
        }
        Text(
            if (review.mode == ScanMode.Purchase) "Ghi vào chi tiêu và tick các món đã mua trong danh sách đi chợ."
            else "Chỉ cất vào tủ bếp, không tính vào chi tiêu.",
            fontSize = 12.sp,
            color = AppColors.Muted,
            modifier = Modifier.padding(top = 4.dp),
        )
        Spacer(Modifier.height(8.dp))

        if (review.rows.isEmpty()) {
            Box(Modifier.weight(1f).fillMaxWidth().padding(top = 32.dp), contentAlignment = Alignment.TopCenter) {
                Text(
                    "Không thấy món ăn nào trong ảnh. Hãy chụp rõ hơn, đủ sáng và thẳng hóa đơn.",
                    color = AppColors.Muted,
                    fontSize = 14.sp,
                    textAlign = TextAlign.Center,
                )
            }
        } else {
            if (review.unsureCount > 0) {
                Text(
                    "${review.unsureCount} dòng MealMate không chắc (tô vàng). Chạm vào dòng để kiểm tra trước khi cất.",
                    fontSize = 13.sp,
                    color = AppColors.Orange,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(bottom = 6.dp),
                )
            }
            LazyColumn(
                modifier = Modifier.weight(1f).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(review.rows, key = { it.key }) { row ->
                    ScanRowItem(
                        row = row,
                        onToggle = { viewModel.toggleKeep(row.key) },
                        onEdit = { editingKey = row.key },
                    )
                }
                if (review.skipped.isNotEmpty()) {
                    item {
                        Text(
                            "Đã bỏ qua: ${review.skipped.joinToString(", ")}",
                            fontSize = 12.sp,
                            color = AppColors.Muted,
                            modifier = Modifier.padding(vertical = 6.dp),
                        )
                    }
                }
            }
        }

        if (review.error != null) {
            Text(
                review.error,
                color = AppColors.Orange,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(top = 6.dp),
            )
        }
        Spacer(Modifier.height(10.dp))
        Button(
            onClick = viewModel::commit,
            enabled = review.keptCount > 0 && !review.committing,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(16.dp),
            colors = ButtonDefaults.buttonColors(containerColor = AppColors.Green),
        ) {
            Text(
                when {
                    review.committing -> "Đang cất…"
                    review.keptCount == 0 -> "Chọn ít nhất 1 món"
                    else -> "Cất ${review.keptCount} món vào tủ"
                },
                fontWeight = FontWeight.Bold,
            )
        }
        Spacer(Modifier.height(12.dp))
    }

    if (editing != null) {
        EditRowDialog(
            row = editing,
            onSave = { amount, unit, expiresOn ->
                viewModel.editRow(editing.key, amount, unit, expiresOn)
                editingKey = null
            },
            onDismiss = { editingKey = null },
        )
    }
}

@Composable
private fun ScanRowItem(row: ScanRow, onToggle: () -> Unit, onEdit: () -> Unit) {
    val shape = RoundedCornerShape(14.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (row.unsure) UnsureBg else AppColors.Surface)
            .border(1.dp, if (row.unsure) UnsureBorder else AppColors.Line, shape)
            .clickable(onClick = onEdit)
            .padding(end = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Checkbox(
            checked = row.keep,
            onCheckedChange = { onToggle() },
            colors = CheckboxDefaults.colors(checkedColor = AppColors.Green),
        )
        Column(modifier = Modifier.weight(1f).padding(vertical = 10.dp)) {
            Text(
                rowLine(row),
                fontSize = 14.sp,
                lineHeight = 19.sp,
                fontWeight = FontWeight.Medium,
                color = if (row.keep) AppColors.Ink else AppColors.Muted,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
            )
            if (!row.recognized) {
                Text("Chưa nhận ra nguyên liệu này", fontSize = 11.sp, color = AppColors.Muted)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EditRowDialog(
    row: ScanRow,
    onSave: (amount: String, unit: String, expiresOn: String?) -> Unit,
    onDismiss: () -> Unit,
) {
    var amount by rememberSaveable { mutableStateOf(row.amount) }
    var unit by rememberSaveable { mutableStateOf(row.unit) }
    var expiresOn by rememberSaveable { mutableStateOf(row.expiresOn) }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    var pickingDate by rememberSaveable { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AppColors.Surface,
        title = { Text(row.name, fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (row.text.isNotBlank() && !row.text.equals(row.name, ignoreCase = true)) {
                    Text("Trên ảnh: ${row.text}", fontSize = 12.sp, color = AppColors.Muted)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = amount,
                        onValueChange = { amount = it },
                        label = { Text("Số lượng") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = unit,
                        onValueChange = { unit = it.take(20) },
                        label = { Text("Đơn vị") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedButton(
                        onClick = { pickingDate = true },
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, AppColors.Line),
                    ) {
                        Text(
                            fullDate(expiresOn)?.let { "Hạn dùng: $it" } ?: "Chọn hạn dùng",
                            color = AppColors.Ink,
                        )
                    }
                    if (expiresOn != null) {
                        TextButton(onClick = { expiresOn = null }) { Text("Bỏ hạn", color = AppColors.Muted) }
                    }
                }
                if (error != null) Text(error!!, color = AppColors.Orange, fontSize = 13.sp)
            }
        },
        confirmButton = {
            TextButton(onClick = {
                val value = parseAmount(amount)
                when {
                    value == null || value <= 0 -> error = "Số lượng phải lớn hơn 0"
                    unit.isBlank() -> error = "Nhập đơn vị (g, quả, bó…)"
                    else -> onSave(amount.trim(), unit.trim(), expiresOn)
                }
            }) { Text("Xong", color = AppColors.GreenDark, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Hủy", color = AppColors.Muted) } },
    )

    if (pickingDate) {
        val initial = expiresOn?.let(::parseApiDate) ?: LocalDate.now()
        val pickerState = rememberDatePickerState(
            initialSelectedDateMillis = initial.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli(),
        )
        DatePickerDialog(
            onDismissRequest = { pickingDate = false },
            confirmButton = {
                TextButton(onClick = {
                    pickerState.selectedDateMillis?.let { millis ->
                        expiresOn = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate().toString()
                    }
                    pickingDate = false
                }) { Text("Chọn", color = AppColors.GreenDark, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { pickingDate = false }) { Text("Hủy", color = AppColors.Muted) } },
        ) {
            DatePicker(state = pickerState)
        }
    }
}
