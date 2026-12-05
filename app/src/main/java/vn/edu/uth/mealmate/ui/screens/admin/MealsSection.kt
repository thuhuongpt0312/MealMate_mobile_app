package vn.edu.uth.mealmate.ui.screens.admin

import androidx.compose.foundation.Image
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.VisibilityOff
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import vn.edu.uth.mealmate.data.remote.AdminRecipeDto
import vn.edu.uth.mealmate.data.remote.IngredientDto
import vn.edu.uth.mealmate.data.remote.SaveRecipeRequest
import vn.edu.uth.mealmate.ui.components.MealThumbnail
import vn.edu.uth.mealmate.util.MealImages
import vn.edu.uth.mealmate.util.formatVnd

@Composable
fun MealsSection(
    uiState: AdminUiState,
    vm: AdminViewModel,
) {
    var showEditor by remember { mutableStateOf(false) }
    var editingRecipe by remember { mutableStateOf<AdminRecipeDto?>(null) }
    var deletingRecipe by remember { mutableStateOf<AdminRecipeDto?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Header + nút Thêm món
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Quản Lý Công Thức (${uiState.recipes.size}/${uiState.recipeTotal})",
                        fontSize = 19.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF1C1917),
                    )
                    Text(
                        text = "Thêm, sửa, duyệt hiển thị hoặc ẩn món ăn",
                        fontSize = 12.sp,
                        color = Color.Gray,
                    )
                }
                Button(
                    onClick = {
                        editingRecipe = null
                        showEditor = true
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
                    shape = RoundedCornerShape(12.dp),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Thêm món", fontSize = 12.sp)
                }
            }
        }

        // Thanh tìm kiếm
        item {
            OutlinedTextField(
                value = uiState.recipeQuery,
                onValueChange = { vm.updateRecipeFilters(query = it) },
                placeholder = { Text("Tìm kiếm tên món ăn...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                trailingIcon = {
                    if (uiState.recipeQuery.isNotEmpty()) {
                        IconButton(onClick = { vm.updateRecipeFilters(query = "") }) {
                            Icon(Icons.Default.Close, contentDescription = "Xóa")
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            )
        }

        // Chip lọc theo bữa ăn & trạng thái
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    item {
                        FilterChip(
                            selected = uiState.recipeSlotFilter == null,
                            onClick = { vm.updateRecipeFilters(slot = null) },
                            label = { Text("Mọi bữa", fontSize = 12.sp) },
                        )
                    }
                    items(AdminLabels.slotOptions) { (code, label) ->
                        FilterChip(
                            selected = uiState.recipeSlotFilter == code,
                            onClick = {
                                vm.updateRecipeFilters(slot = if (uiState.recipeSlotFilter == code) null else code)
                            },
                            label = { Text(label, fontSize = 12.sp) },
                        )
                    }
                }

                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    item {
                        FilterChip(
                            selected = uiState.recipeStatusFilter == null,
                            onClick = { vm.updateRecipeFilters(status = null) },
                            label = { Text("Mọi trạng thái", fontSize = 12.sp) },
                        )
                    }
                    items(AdminLabels.statusOptions) { (code, label) ->
                        FilterChip(
                            selected = uiState.recipeStatusFilter == code,
                            onClick = {
                                vm.updateRecipeFilters(status = if (uiState.recipeStatusFilter == code) null else code)
                            },
                            label = { Text(label, fontSize = 12.sp) },
                        )
                    }
                }
            }
        }

        if (uiState.recipes.isEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Text(
                        text = "Không có món ăn nào khớp với bộ lọc hiện tại.",
                        modifier = Modifier.padding(20.dp),
                        fontSize = 13.sp,
                        color = Color.Gray,
                    )
                }
            }
        } else {
            items(uiState.recipes, key = { it.id }) { recipe ->
                RecipeAdminCard(
                    recipe = recipe,
                    onTogglePublish = {
                        val next = if (recipe.status == "published") "hidden" else "published"
                        vm.setRecipeStatus(recipe.id, next)
                    },
                    onEdit = {
                        editingRecipe = recipe
                        showEditor = true
                    },
                    onDelete = { deletingRecipe = recipe },
                )
            }
            if (uiState.recipes.size < uiState.recipeTotal) {
                item { LoadMoreButton(uiState.recipes.size, uiState.recipeTotal, vm::loadMoreRecipes) }
            }
        }
    }

    if (showEditor) {
        RecipeEditorDialog(
            initial = editingRecipe,
            onDismiss = { showEditor = false },
            onSave = { req ->
                vm.saveRecipe(editingRecipe?.id, req) {
                    showEditor = false
                }
            },
        )
    }

    deletingRecipe?.let { target ->
        AlertDialog(
            onDismissRequest = { deletingRecipe = null },
            title = { Text("Xóa món ăn?") },
            text = { Text("Bạn có chắc muốn xóa vĩnh viễn món \"${target.name}\" (${target.id}) khỏi kho công thức?") },
            confirmButton = {
                Button(
                    onClick = {
                        vm.deleteRecipe(target.id)
                        deletingRecipe = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = AdminColors.RedText),
                ) {
                    Text("Xóa món")
                }
            },
            dismissButton = {
                TextButton(onClick = { deletingRecipe = null }) {
                    Text("Hủy")
                }
            },
        )
    }
}

@Composable
private fun RecipeAdminCard(
    recipe: AdminRecipeDto,
    onTogglePublish: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    val (statusBg, statusFg) = when (recipe.status) {
        "published" -> AdminColors.MintSoft to Color(0xFF2E7D32)
        "draft" -> AdminColors.AmberBg to AdminColors.AmberText
        else -> AdminColors.GrayBg to AdminColors.GrayText
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                MealThumbnail(
                    mealId = recipe.id,
                    imageUrl = recipe.imageUrl,
                    contentDescription = recipe.name,
                    modifier = Modifier
                        .size(72.dp)
                        .clip(RoundedCornerShape(12.dp)),
                    contentScale = ContentScale.Crop,
                )

                Column(modifier = Modifier.weight(1f)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Surface(shape = RoundedCornerShape(6.dp), color = Color(0xFFE0F2F1)) {
                            Text(
                                text = AdminLabels.slotLabel(recipe.slot),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = AdminColors.ForestMid,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                            )
                        }
                        Surface(shape = RoundedCornerShape(6.dp), color = statusBg) {
                            Text(
                                text = AdminLabels.statusLabel(recipe.status),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = statusFg,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                            )
                        }
                    }

                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = recipe.name,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = "${recipe.minutes} phút • ${recipe.calories} kcal • ${recipe.ingredients.size} nguyên liệu",
                        fontSize = 11.sp,
                        color = Color.Gray,
                    )
                }

                Text(
                    text = formatVnd(recipe.pricePerServing),
                    fontSize = 14.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = AdminColors.Forest,
                )
            }

            Spacer(Modifier.height(8.dp))
            HorizontalDivider(color = Color(0xFFF0F2F1))
            Spacer(Modifier.height(6.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedButton(
                    onClick = onTogglePublish,
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Icon(
                        imageVector = if (recipe.status == "published") Icons.Default.VisibilityOff else Icons.Default.CheckCircle,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp),
                        tint = if (recipe.status == "published") AdminColors.GrayText else AdminColors.Forest,
                    )
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = if (recipe.status == "published") "Ẩn món" else "Duyệt hiển thị",
                        fontSize = 11.sp,
                        color = if (recipe.status == "published") AdminColors.GrayText else AdminColors.Forest,
                    )
                }

                Row {
                    IconButton(onClick = onEdit) {
                        Icon(Icons.Default.Edit, contentDescription = "Sửa", tint = AdminColors.ForestMid)
                    }
                    IconButton(onClick = onDelete) {
                        Icon(Icons.Default.DeleteOutline, contentDescription = "Xóa", tint = AdminColors.RedText)
                    }
                }
            }
        }
    }
}

private data class EditableIngredient(
    var name: String = "",
    var amount: String = "100",
    var unit: String = "g",
    var group: String = "PROTEIN",
    var unitPrice: String = "100",
)

@Composable
private fun RecipeEditorDialog(
    initial: AdminRecipeDto?,
    onDismiss: () -> Unit,
    onSave: (SaveRecipeRequest) -> Unit,
) {
    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var customId by remember { mutableStateOf(initial?.id.orEmpty()) }
    var slot by remember { mutableStateOf(initial?.slot ?: "LUNCH") }
    var status by remember { mutableStateOf(initial?.status ?: "draft") }
    var minutes by remember { mutableStateOf((initial?.minutes ?: 20).toString()) }
    var calories by remember { mutableStateOf((initial?.calories ?: 450).toString()) }
    var pricePerServing by remember { mutableStateOf((initial?.pricePerServing ?: 35_000L).toString()) }
    var imageUrl by remember { mutableStateOf(initial?.imageUrl.orEmpty()) }
    var formError by remember { mutableStateOf<String?>(null) }

    val ingredientRows = remember {
        mutableStateListOf<EditableIngredient>().apply {
            if (initial != null && initial.ingredients.isNotEmpty()) {
                initial.ingredients.forEach {
                    add(
                        EditableIngredient(
                            name = it.name,
                            amount = if (it.amount % 1.0 == 0.0) it.amount.toInt().toString() else it.amount.toString(),
                            unit = it.unit,
                            group = it.group,
                            unitPrice = it.unitPrice.toString(),
                        ),
                    )
                }
            } else {
                add(EditableIngredient(name = "Thịt nạc", amount = "120", unit = "g", group = "PROTEIN", unitPrice = "130"))
                add(EditableIngredient(name = "Rau cải xanh", amount = "1", unit = "bó", group = "VEGETABLES", unitPrice = "10000"))
            }
        }
    }

    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 16.dp),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color.White),
        ) {
            Column(
                modifier = Modifier
                    .padding(18.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    text = if (initial == null) "Thêm Món Ăn Mới" else "Chỉnh Sửa Món Ăn",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = AdminColors.Forest,
                )

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Tên món ăn *") },
                    placeholder = { Text("VD: Canh chua cá lóc") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )

                if (initial == null) {
                    OutlinedTextField(
                        value = customId,
                        onValueChange = { customId = it },
                        label = { Text("Mã món (để trống tự tạo từ tên)") },
                        placeholder = { Text("canh-chua-ca-loc") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                Text("Bữa ăn", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(AdminLabels.slotOptions) { (code, label) ->
                        FilterChip(
                            selected = slot == code,
                            onClick = { slot = code },
                            label = { Text(label, fontSize = 11.sp) },
                        )
                    }
                }

                Text("Trạng thái hiển thị", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(AdminLabels.statusOptions) { (code, label) ->
                        FilterChip(
                            selected = status == code,
                            onClick = { status = code },
                            label = { Text(label, fontSize = 11.sp) },
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = minutes,
                        onValueChange = { minutes = it.filter(Char::isDigit) },
                        label = { Text("Phút") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = calories,
                        onValueChange = { calories = it.filter(Char::isDigit) },
                        label = { Text("Kcal") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }

                OutlinedTextField(
                    value = pricePerServing,
                    onValueChange = { pricePerServing = it.filter(Char::isDigit) },
                    label = { Text("Giá mỗi khẩu phần (VNĐ)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )

                OutlinedTextField(
                    value = imageUrl,
                    onValueChange = { imageUrl = it },
                    label = { Text("Link ảnh món ăn (URL https://... tùy chọn)") },
                    placeholder = { Text("Để trống để tự dùng ảnh minh họa theo món") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )

                HorizontalDivider()

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Nguyên liệu định lượng", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    TextButton(onClick = { ingredientRows.add(EditableIngredient()) }) {
                        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                        Text("Thêm dòng", fontSize = 12.sp)
                    }
                }

                ingredientRows.forEachIndexed { idx, row ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = Color(0xFFF8FAF9)),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                OutlinedTextField(
                                    value = row.name,
                                    onValueChange = { ingredientRows[idx] = row.copy(name = it) },
                                    label = { Text("Tên nguyên liệu") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                                if (ingredientRows.size > 1) {
                                    IconButton(onClick = { ingredientRows.removeAt(idx) }) {
                                        Icon(Icons.Default.Close, contentDescription = "Xóa dòng", tint = AdminColors.RedText)
                                    }
                                }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                OutlinedTextField(
                                    value = row.amount,
                                    onValueChange = { ingredientRows[idx] = row.copy(amount = it) },
                                    label = { Text("SL") },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                                OutlinedTextField(
                                    value = row.unit,
                                    onValueChange = { ingredientRows[idx] = row.copy(unit = it) },
                                    label = { Text("Đơn vị") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                                OutlinedTextField(
                                    value = row.unitPrice,
                                    onValueChange = { ingredientRows[idx] = row.copy(unitPrice = it.filter(Char::isDigit)) },
                                    label = { Text("Đơn giá") },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.weight(1.2f),
                                )
                            }
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                items(AdminLabels.foodGroupOptions) { (gCode, gLabel) ->
                                    FilterChip(
                                        selected = row.group == gCode,
                                        onClick = { ingredientRows[idx] = row.copy(group = gCode) },
                                        label = { Text(gLabel, fontSize = 10.sp) },
                                    )
                                }
                            }
                        }
                    }
                }

                formError?.let {
                    Text(text = it, color = AdminColors.RedText, fontSize = 12.sp)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                ) {
                    TextButton(onClick = onDismiss) { Text("Hủy") }
                    Spacer(Modifier.width(8.dp))
                    Button(
                        onClick = {
                            val minVal = minutes.toIntOrNull() ?: 0
                            val calVal = calories.toIntOrNull() ?: 0
                            val priceVal = pricePerServing.toLongOrNull() ?: 0L
                            var badRow = -1
                            val validIngs = ingredientRows.mapIndexedNotNull { i, r ->
                                val amt = r.amount.toDoubleOrNull()
                                val uPrice = r.unitPrice.toLongOrNull() ?: 0L
                                if (r.name.isBlank() || r.unit.isBlank() || amt == null || amt <= 0) {
                                    if (badRow < 0) badRow = i + 1
                                    null
                                } else {
                                    IngredientDto(
                                        name = r.name.trim(),
                                        amount = amt,
                                        unit = r.unit.trim(),
                                        group = r.group,
                                        unitPrice = uPrice.toDouble(),
                                    )
                                }
                            }
                            when {
                                name.isBlank() -> formError = "Vui lòng nhập tên món ăn"
                                minVal <= 0 || calVal <= 0 || priceVal <= 0 -> formError = "Thời gian, calo và giá phải lớn hơn 0"
                                badRow > 0 -> formError = "Dòng nguyên liệu $badRow chưa hợp lệ: cần tên, đơn vị và số lượng lớn hơn 0"
                                validIngs.isEmpty() -> formError = "Cần ít nhất 1 nguyên liệu hợp lệ"
                                else -> onSave(
                                    SaveRecipeRequest(
                                        id = customId.trim().takeIf { it.isNotEmpty() },
                                        name = name.trim(),
                                        slot = slot,
                                        minutes = minVal,
                                        pricePerServing = priceVal,
                                        calories = calVal,
                                        ingredients = validIngs,
                                        status = status,
                                        imageUrl = imageUrl.trim().takeIf { it.isNotEmpty() },
                                    ),
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = AdminColors.Forest),
                    ) {
                        Text(if (initial == null) "Tạo món" else "Lưu thay đổi")
                    }
                }
            }
        }
    }
}
