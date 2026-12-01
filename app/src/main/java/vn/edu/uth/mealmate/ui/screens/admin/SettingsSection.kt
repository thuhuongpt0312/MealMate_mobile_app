package vn.edu.uth.mealmate.ui.screens.admin

import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Save
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import vn.edu.uth.mealmate.data.remote.AdminSystemSettingsDto

@Composable
fun SettingsSection(
    uiState: AdminUiState,
    vm: AdminViewModel,
) {
    val serverSettings = uiState.settings

    var budgetText by remember { mutableStateOf(serverSettings.defaultWeeklyBudget.toString()) }
    var maxServingsText by remember { mutableStateOf(serverSettings.maxServings.toString()) }
    var warningDays by remember { mutableFloatStateOf(serverSettings.warningDays.toFloat()) }
    var autoDeduplicate by remember { mutableStateOf(serverSettings.autoDeduplicate) }
    var aiProvider by remember { mutableStateOf(serverSettings.aiProvider) }
    var maintenanceMode by remember { mutableStateOf(serverSettings.maintenanceMode) }

    LaunchedEffect(serverSettings) {
        budgetText = serverSettings.defaultWeeklyBudget.toString()
        maxServingsText = serverSettings.maxServings.toString()
        warningDays = serverSettings.warningDays.toFloat()
        autoDeduplicate = serverSettings.autoDeduplicate
        aiProvider = serverSettings.aiProvider
        maintenanceMode = serverSettings.maintenanceMode
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Text(
                text = "Cài Đặt Hệ Thống & Nhật Ký",
                fontSize = 19.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF1C1917),
            )
            Text(
                text = "Cấu hình tham số mặc định trên máy chủ & theo dõi lịch sử thao tác Admin",
                fontSize = 12.sp,
                color = Color.Gray,
            )
        }

        // 1. Tham số ngân sách & khẩu phần
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text("Tham Số Mặc Định Cho Người Dùng Mới", fontWeight = FontWeight.Bold, fontSize = 15.sp)

                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(
                            value = budgetText,
                            onValueChange = { budgetText = it.filter(Char::isDigit) },
                            label = { Text("Ngân sách tuần (VNĐ)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.weight(1.4f),
                        )
                        OutlinedTextField(
                            value = maxServingsText,
                            onValueChange = { maxServingsText = it.filter(Char::isDigit) },
                            label = { Text("Khẩu phần tối đa") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                        )
                    }

                    Column {
                        Text(
                            text = "Ngưỡng cảnh báo nguyên liệu sắp hết hạn: ${warningDays.toInt()} ngày (chưa áp dụng)",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Slider(
                            value = warningDays,
                            onValueChange = { warningDays = it },
                            valueRange = 1f..7f,
                            steps = 5,
                        )
                    }

                    Text("Bộ tạo thực đơn (AI Engine)", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        val supported = serverSettings.supportedAiProviders ?: listOf("mock")
                        listOf("mock" to "Thuật toán nội bộ", "gemini" to "Google Gemini", "openai" to "OpenAI").forEach { (code, label) ->
                            FilterChip(
                                selected = aiProvider == code,
                                onClick = { aiProvider = code },
                                label = {
                                    Text(
                                        if (code in supported) label else "$label (chưa hỗ trợ)",
                                        fontSize = 11.sp,
                                    )
                                },
                            )
                        }
                    }

                    HorizontalDivider()

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Tự động khấu trừ nguyên liệu tủ bếp", fontWeight = FontWeight.Medium, fontSize = 13.sp)
                            Text("Trừ lượng nguyên liệu đang có sẵn khỏi danh sách đi chợ", fontSize = 11.sp, color = Color.Gray)
                        }
                        Switch(checked = autoDeduplicate, onCheckedChange = { autoDeduplicate = it })
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Chế độ bảo trì hệ thống", fontWeight = FontWeight.Medium, fontSize = 13.sp)
                            Text("Tạm ngưng tạo thực đơn mới để nâng cấp dữ liệu", fontSize = 11.sp, color = Color.Gray)
                        }
                        Switch(checked = maintenanceMode, onCheckedChange = { maintenanceMode = it })
                    }

                    Button(
                        onClick = {
                            vm.saveSettings(
                                AdminSystemSettingsDto(
                                    defaultWeeklyBudget = budgetText.toLongOrNull()?.coerceAtLeast(50_000L) ?: 700_000L,
                                    maxServings = (maxServingsText.toIntOrNull() ?: 10).coerceIn(1, 30),
                                    warningDays = warningDays.toInt().coerceIn(1, 7),
                                    autoDeduplicate = autoDeduplicate,
                                    aiProvider = aiProvider,
                                    maintenanceMode = maintenanceMode,
                                ),
                            )
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Default.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Lưu cài đặt lên máy chủ")
                    }
                }
            }
        }

        // 2. Nhật ký thao tác Admin (Audit Logs)
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.History, contentDescription = null, tint = AdminColors.Forest, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "Nhật Ký Thao Tác Quản Trị (${uiState.auditLogs.size})",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF1C1917),
                )
            }
        }

        if (uiState.auditLogs.isEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text(
                        text = "Chưa có thao tác quản trị nào được ghi nhận trong phiên này.",
                        modifier = Modifier.padding(16.dp),
                        fontSize = 12.sp,
                        color = Color.Gray,
                    )
                }
            }
        } else {
            items(uiState.auditLogs, key = { it.id }) { log ->
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = AdminLabels.actionLabel(log.action),
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = AdminColors.Forest,
                            )
                            Text(
                                text = log.createdAt.take(19).replace('T', ' '),
                                fontSize = 11.sp,
                                color = Color.Gray,
                            )
                        }
                        Text(
                            text = "Đối tượng: ${log.target}" + if (log.detail.isNotBlank()) " • ${log.detail}" else "",
                            fontSize = 12.sp,
                            color = Color.DarkGray,
                        )
                        Text(
                            text = "Thực hiện bởi: ${log.adminEmail}",
                            fontSize = 11.sp,
                            color = Color.Gray,
                        )
                    }
                }
            }
        }
    }
}
