package vn.edu.uth.mealmate.ui.screens.admin

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.FileDownload
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.util.formatVnd

@Composable
fun ReportsSection(
    uiState: AdminUiState,
    vm: AdminViewModel,
) {
    val context = LocalContext.current
    val report = uiState.costReport
    val retention = uiState.retention

    var notifTitle by remember { mutableStateOf("") }
    var notifBody by remember { mutableStateOf("") }

    val periods = listOf(
        "week" to "7 ngày",
        "month" to "30 ngày",
        "quarter" to "90 ngày",
    )

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // 1. Tiêu đề + Bộ chọn kỳ + Nút xuất CSV
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Báo Cáo & Thông Báo",
                        fontSize = 19.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF1C1917),
                    )
                    Text(
                        text = "Phân tích chi tiêu nhóm thực phẩm & gửi thông báo",
                        fontSize = 12.sp,
                        color = Color.Gray,
                    )
                }

                OutlinedButton(
                    onClick = { vm.exportCsv() },
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                ) {
                    Icon(Icons.Default.FileDownload, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Xuất CSV", fontSize = 12.sp)
                }
            }

            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                periods.forEach { (code, label) ->
                    FilterChip(
                        selected = uiState.reportPeriod == code,
                        onClick = { vm.selectReportPeriod(code) },
                        label = { Text(label, fontSize = 12.sp) },
                    )
                }
            }
        }

        // 2. Thẻ tổng hợp hiệu quả chi phí & tiết kiệm tủ bếp
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text("Tổng Hợp Chi Tiêu & Tiết Kiệm", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    ReportStatRow("Số thực đơn trong kỳ", "${report.planCount} thực đơn (${report.withinBudgetCount} đạt ngân sách)")
                    ReportStatRow("Tổng giá trị thực đơn", formatVnd(report.totalPlanCost))
                    ReportStatRow("Thực chi đi chợ (đã trừ tủ bếp)", formatVnd(report.totalSpent))
                    ReportStatRow(
                        label = "Tiết kiệm nhờ tận dụng tủ bếp",
                        value = formatVnd(report.savedByPantry),
                        highlightColor = AdminColors.Forest,
                    )
                    HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))
                    Text(
                        text = "Tỉ lệ duy trì người dùng: D1 ${retentionText(retention.day1)} • D7 ${retentionText(retention.day7)} • D30 ${retentionText(retention.day30)}",
                        fontSize = 12.sp,
                        color = Color.DarkGray,
                    )
                }
            }
        }

        // 3. Biểu đồ thanh ngang theo nhóm thực phẩm
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text("Cơ Cấu Chi Phí Đi Chợ Theo Nhóm Thực Phẩm", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    val maxAmount = (report.byGroup.maxOfOrNull { it.amount } ?: 1L).coerceAtLeast(1L)

                    report.byGroup.forEach { g ->
                        val ratio = (g.amount.toFloat() / maxAmount.toFloat()).coerceIn(0.03f, 1f)
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(g.label, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                                Text(formatVnd(g.amount), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = AdminColors.Forest)
                            }
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(Color(0xFFECEFF1)),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth(if (g.amount == 0L) 0.02f else ratio)
                                        .height(8.dp)
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(AdminColors.ForestMid),
                                )
                            }
                        }
                    }
                }
            }
        }

        // 4. Gửi thông báo hàng loạt tới người dùng (/api/admin/notifications)
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text("Phát Hành Thông Báo Hệ Thống", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    OutlinedTextField(
                        value = notifTitle,
                        onValueChange = { notifTitle = it },
                        label = { Text("Tiêu đề thông báo") },
                        placeholder = { Text("VD: Thực đơn tiết kiệm cuối tuần!") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = notifBody,
                        onValueChange = { notifBody = it },
                        label = { Text("Nội dung gửi tới người dùng") },
                        placeholder = { Text("Nhập nội dung nhắc đi chợ hoặc giới thiệu món mới...") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            if (notifTitle.isNotBlank() && notifBody.isNotBlank()) {
                                vm.sendNotification(notifTitle.trim(), notifBody.trim()) {
                                    notifTitle = ""
                                    notifBody = ""
                                }
                            }
                        },
                        enabled = notifTitle.isNotBlank() && notifBody.isNotBlank(),
                        colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.align(Alignment.End),
                    ) {
                        Icon(Icons.AutoMirrored.Filled.Send, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Gửi toàn hệ thống")
                    }
                }
            }
        }

        // 5. Lịch sử thông báo đã gửi
        item {
            Text(
                text = "Lịch Sử Thông Báo Đã Gửi (${uiState.notifications.size})",
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
            )
        }

        items(uiState.notifications, key = { it.id }) { n ->
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(n.title, fontWeight = FontWeight.Bold, fontSize = 14.sp, modifier = Modifier.weight(1f))
                        Text("${n.delivered} người nhận", fontSize = 11.sp, color = AdminColors.ForestMid, fontWeight = FontWeight.SemiBold)
                    }
                    n.body?.let {
                        Spacer(Modifier.height(2.dp))
                        Text(it, fontSize = 12.sp, color = Color.DarkGray)
                    }
                    Spacer(Modifier.height(4.dp))
                    Text("Thời gian: ${n.sentAt.take(16).replace('T', ' ')}", fontSize = 11.sp, color = Color.Gray)
                }
            }
        }
    }

    uiState.exportedCsv?.let { csv ->
        AlertDialog(
            onDismissRequest = { vm.dismissExportedCsv() },
            title = { Text(csv.filename, fontWeight = FontWeight.Bold) },
            text = {
                Text(
                    text = csv.content,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val sendIntent = Intent(Intent.ACTION_SEND).apply {
                            type = "text/csv"
                            putExtra(Intent.EXTRA_SUBJECT, csv.filename)
                            putExtra(Intent.EXTRA_TEXT, csv.content)
                        }
                        context.startActivity(Intent.createChooser(sendIntent, "Chia sẻ báo cáo CSV"))
                        vm.dismissExportedCsv()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
                ) {
                    Icon(Icons.Default.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Chia sẻ CSV")
                }
            },
            dismissButton = {
                TextButton(onClick = { vm.dismissExportedCsv() }) { Text("Đóng") }
            },
        )
    }
}

@Composable
private fun ReportStatRow(
    label: String,
    value: String,
    highlightColor: Color = Color(0xFF1C1917),
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, fontSize = 12.sp, color = Color.Gray)
        Text(value, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = highlightColor)
    }
}

/** Tỉ lệ 0..1 → "xx%", null (server báo chưa đủ dữ liệu) → "chưa đủ dữ liệu". */
private fun retentionText(value: Double?): String =
    if (value == null) "chưa đủ dữ liệu" else "${(value * 100).toInt()}%"
