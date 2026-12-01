package vn.edu.uth.mealmate.ui.screens.admin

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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import vn.edu.uth.mealmate.data.remote.AdminIngredientDto
import vn.edu.uth.mealmate.data.remote.SaveIngredientRequest
import vn.edu.uth.mealmate.util.formatVnd

@Composable
fun IngredientsSection(
    uiState: AdminUiState,
    vm: AdminViewModel,
) {
    var showEditor by remember { mutableStateOf(false) }
    var editingItem by remember { mutableStateOf<AdminIngredientDto?>(null) }
    var deletingItem by remember { mutableStateOf<AdminIngredientDto?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Kho Nguyên Liệu (${uiState.ingredients.size}/${uiState.ingredientTotal})",
                        fontSize = 19.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF1C1917),
                    )
                    Text(
                        text = "Đơn giá tham chiếu thị trường & hạn bảo quản chuẩn",
                        fontSize = 12.sp,
                        color = Color.Gray,
                    )
                }
                Button(
                    onClick = {
                        editingItem = null
                        showEditor = true
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
                    shape = RoundedCornerShape(12.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Thêm mới", fontSize = 12.sp)
                }
            }
        }

        item {
            OutlinedTextField(
                value = uiState.ingredientQuery,
                onValueChange = { vm.updateIngredientFilters(query = it) },
                placeholder = { Text("Tìm kiếm nguyên liệu...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                trailingIcon = {
                    if (uiState.ingredientQuery.isNotEmpty()) {
                        IconButton(onClick = { vm.updateIngredientFilters(query = "") }) {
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
                        selected = uiState.ingredientGroupFilter == null,
                        onClick = { vm.updateIngredientFilters(group = null) },
                        label = { Text("Tất cả nhóm", fontSize = 12.sp) },
                    )
                }
                items(AdminLabels.foodGroupOptions) { (code, label) ->
                    FilterChip(
                        selected = uiState.ingredientGroupFilter == code,
                        onClick = {
                            vm.updateIngredientFilters(group = if (uiState.ingredientGroupFilter == code) null else code)
                        },
                        label = { Text(label, fontSize = 12.sp) },
                    )
                }
            }
        }

        items(uiState.ingredients, key = { it.id }) { ing ->
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = ing.name,
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp,
                                color = Color(0xFF1C1917),
                            )
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = AdminColors.MintSoft,
                            ) {
                                Text(
                                    text = AdminLabels.groupLabel(ing.group),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = AdminColors.Forest,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                )
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Ngăn mát: ${ing.shelfLifeFridgeDays} ngày • Ngăn đông: ${ing.shelfLifeFreezerDays} ngày",
                            fontSize = 12.sp,
                            color = Color.Gray,
                        )
                        Text(
                            text = "${formatVnd(ing.unitPrice)} / ${ing.unit}",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = AdminColors.ForestMid,
                        )
                    }

                    Row {
                        IconButton(onClick = {
                            editingItem = ing
                            showEditor = true
                        }) {
                            Icon(Icons.Default.Edit, contentDescription = "Sửa", tint = AdminColors.ForestMid)
                        }
                        IconButton(onClick = { deletingItem = ing }) {
                            Icon(Icons.Default.DeleteOutline, contentDescription = "Xóa", tint = AdminColors.RedText)
                        }
                    }
                }
            }
        }

        if (uiState.ingredients.size < uiState.ingredientTotal) {
            item { LoadMoreButton(uiState.ingredients.size, uiState.ingredientTotal, vm::loadMoreIngredients) }
        }
    }

    if (showEditor) {
        IngredientEditorDialog(
            initial = editingItem,
            onDismiss = { showEditor = false },
            onSave = { req ->
                vm.saveIngredient(editingItem?.id, req) {
                    showEditor = false
                }
            },
        )
    }

    deletingItem?.let { item ->
        AlertDialog(
            onDismissRequest = { deletingItem = null },
            title = { Text("Xóa nguyên liệu?") },
            text = { Text("Xóa \"${item.name}\" khỏi danh mục nguyên liệu chuẩn?") },
            confirmButton = {
                Button(
                    onClick = {
                        vm.deleteIngredient(item.id)
                        deletingItem = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.RedText),
                ) {
                    Text("Xóa")
                }
            },
            dismissButton = {
                TextButton(onClick = { deletingItem = null }) { Text("Hủy") }
            },
        )
    }
}

@Composable
private fun IngredientEditorDialog(
    initial: AdminIngredientDto?,
    onDismiss: () -> Unit,
    onSave: (SaveIngredientRequest) -> Unit,
) {
    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var unit by remember { mutableStateOf(initial?.unit ?: "g") }
    var group by remember { mutableStateOf(initial?.group ?: "PROTEIN") }
    var unitPrice by remember { mutableStateOf((initial?.unitPrice ?: 100L).toString()) }
    var fridgeDays by remember { mutableStateOf((initial?.shelfLifeFridgeDays ?: 5).toString()) }
    var freezerDays by remember { mutableStateOf((initial?.shelfLifeFreezerDays ?: 30).toString()) }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initial == null) "Thêm Nguyên Liệu Chuẩn" else "Cập Nhật Giá & Hạn Bảo Quản") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Tên nguyên liệu *") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = unit,
                        onValueChange = { unit = it },
                        label = { Text("Đơn vị (g, quả, bó)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = unitPrice,
                        onValueChange = { unitPrice = it.filter(Char::isDigit) },
                        label = { Text("Đơn giá (VNĐ)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }
                Text("Nhóm thực phẩm", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(AdminLabels.foodGroupOptions) { (code, label) ->
                        FilterChip(
                            selected = group == code,
                            onClick = { group = code },
                            label = { Text(label, fontSize = 11.sp) },
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = fridgeDays,
                        onValueChange = { fridgeDays = it.filter(Char::isDigit) },
                        label = { Text("Ngăn mát (ngày)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = freezerDays,
                        onValueChange = { freezerDays = it.filter(Char::isDigit) },
                        label = { Text("Ngăn đông (ngày)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }
                error?.let {
                    Text(it, color = AdminColors.RedText, fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val price = unitPrice.toLongOrNull() ?: 0L
                    when {
                        name.isBlank() || unit.isBlank() -> error = "Vui lòng nhập đầy đủ tên và đơn vị"
                        price <= 0 -> error = "Đơn giá phải lớn hơn 0"
                        else -> onSave(
                            SaveIngredientRequest(
                                name = name.trim(),
                                unit = unit.trim(),
                                group = group,
                                unitPrice = price,
                                shelfLifeFridgeDays = fridgeDays.toIntOrNull() ?: 0,
                                shelfLifeFreezerDays = freezerDays.toIntOrNull() ?: 0,
                            ),
                        )
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
            ) {
                Text("Lưu")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Hủy") }
        },
    )
}
