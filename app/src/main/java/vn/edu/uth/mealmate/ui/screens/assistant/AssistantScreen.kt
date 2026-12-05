package vn.edu.uth.mealmate.ui.screens.assistant

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import vn.edu.uth.mealmate.data.remote.AssistantButtonDto
import vn.edu.uth.mealmate.data.remote.AssistantOptionDto
import vn.edu.uth.mealmate.ui.components.HeaderBar
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.formatAmount
import vn.edu.uth.mealmate.util.formatVnd

private val SUGGESTIONS = listOf(
    "Lên thực đơn tuần này giúp mình",
    "Hôm nay ăn gì?",
    "Mình vừa đi chợ xong, mua đủ hết rồi",
    "Bữa tối nay cho 4 người, có người bị gout",
    "Trong tủ có gì sắp hết hạn không?",
    "Đổi bữa tối mai sang món cá",
    "Tuần này tiêu bao nhiêu so với ngân sách?",
)

private val ErrorBg = Color(0xFFFBEAE7)
private val ErrorInk = Color(0xFFA8372A)

/** Màn chat với trợ lý AI. [onNavigate] nhận route Android khi trợ lý/nút trên thẻ yêu cầu mở màn. */
@Composable
fun AssistantScreen(onBack: () -> Unit, onNavigate: (route: String) -> Unit) {
    val vm: AssistantViewModel = viewModel()
    val state by vm.state.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()
    var input by remember { mutableStateOf("") }

    LaunchedEffect(vm) {
        vm.navigation.collect { onNavigate(it) }
    }

    val extraItems = (if (state.messages.isEmpty()) 1 else 0) + (if (state.busy) 1 else 0) + (if (state.enabled == false) 1 else 0)
    val itemCount = state.messages.size + extraItems
    LaunchedEffect(itemCount, state.busy) {
        if (itemCount > 0) listState.animateScrollToItem(itemCount - 1)
    }

    val canSend = !state.busy && state.enabled != false
    val submit = {
        val text = input.trim()
        if (text.isNotEmpty() && canSend) {
            vm.send(text)
            input = ""
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .imePadding(),
    ) {
        HeaderBar(
            title = "Trợ lý MealMate",
            subtitle = "Nhờ mình làm mọi việc trong app",
            onBack = onBack,
            modifier = Modifier.padding(horizontal = 20.dp),
            rightContent = {
                IconButton(onClick = vm::newConversation, enabled = !state.busy && state.messages.isNotEmpty()) {
                    Icon(Icons.Outlined.Refresh, contentDescription = "Cuộc trò chuyện mới", tint = AppColors.Ink)
                }
            },
        )

        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (state.messages.isEmpty()) {
                item(key = "welcome") { Welcome(onPick = { if (canSend) vm.send(it) }) }
            }
            items(state.messages, key = { it.id }) { message ->
                MessageItem(
                    message = message,
                    busy = state.busy,
                    onRunAction = vm::runCardAction,
                    onDismiss = vm::dismissCard,
                    onToggleHealth = vm::toggleHealth,
                    onOtherText = vm::setOtherText,
                    onAnswer = vm::answerHousehold,
                    onNavigate = onNavigate,
                )
            }
            if (state.busy) {
                item(key = "busy") {
                    BotBubble {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = AppColors.Green)
                            Spacer(Modifier.width(8.dp))
                            Text("Đang trả lời…", fontSize = 13.sp, color = AppColors.Muted)
                        }
                    }
                }
            }
            if (state.enabled == false && state.messages.lastOrNull()?.isError != true) {
                item(key = "disabled") {
                    BotBubble(background = ErrorBg, border = ErrorBg) {
                        Text("Trợ lý AI chưa được bật trên máy chủ, nên mình chưa trả lời được.", fontSize = 14.sp, color = ErrorInk)
                    }
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(AppColors.Surface)
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            OutlinedTextField(
                value = input,
                onValueChange = { input = it.take(2000) },
                modifier = Modifier.weight(1f),
                placeholder = { Text("Nhắn việc cần làm…", fontSize = 14.sp) },
                enabled = state.enabled != false,
                maxLines = 4,
                shape = RoundedCornerShape(20.dp),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = AppColors.Green,
                    unfocusedBorderColor = AppColors.Line,
                    focusedContainerColor = Color.White,
                    unfocusedContainerColor = Color.White,
                ),
            )
            Spacer(Modifier.width(8.dp))
            Box(
                modifier = Modifier
                    .padding(bottom = 4.dp)
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(if (canSend && input.isNotBlank()) AppColors.Green else AppColors.Line),
                contentAlignment = Alignment.Center,
            ) {
                IconButton(onClick = submit, enabled = canSend && input.isNotBlank()) {
                    Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Gửi", tint = Color.White, modifier = Modifier.size(22.dp))
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Welcome(onPick: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        BotBubble {
            Text(
                buildAnnotatedString {
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append("Chào bạn! ") }
                    append("Mình là trợ lý của MealMate. Bạn cứ nói việc cần làm, mình sẽ tự thao tác trong app: lên thực đơn, đổi món, đánh dấu đã mua/đã nấu, quản lý tủ bếp, chỉnh ngân sách…")
                },
                fontSize = 14.sp, lineHeight = 20.sp, color = AppColors.Ink,
            )
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(0.dp)) {
            SUGGESTIONS.forEach { s ->
                AssistChip(
                    onClick = { onPick(s) },
                    label = { Text(s, fontSize = 13.sp) },
                    colors = AssistChipDefaults.assistChipColors(containerColor = Color.White, labelColor = AppColors.GreenDark),
                    border = AssistChipDefaults.assistChipBorder(enabled = true, borderColor = AppColors.Line),
                )
            }
        }
    }
}

@Composable
private fun MessageItem(
    message: ChatMessage,
    busy: Boolean,
    onRunAction: (Long, AssistantButtonDto) -> Unit,
    onDismiss: (Long) -> Unit,
    onToggleHealth: (Long, String) -> Unit,
    onOtherText: (Long, String) -> Unit,
    onAnswer: (Long, AssistantButtonDto) -> Unit,
    onNavigate: (String) -> Unit,
) {
    if (message.role == ChatRole.USER) {
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
            Text(
                text = message.text,
                modifier = Modifier
                    .widthIn(max = 300.dp)
                    .clip(RoundedCornerShape(18.dp, 18.dp, 4.dp, 18.dp))
                    .background(AppColors.Green)
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                color = Color.White,
                fontSize = 14.sp,
                lineHeight = 20.sp,
            )
        }
        return
    }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (message.text.isNotBlank() || message.steps.isNotEmpty()) {
            BotBubble(
                background = if (message.isError) ErrorBg else AppColors.Surface,
                border = if (message.isError) ErrorBg else AppColors.Line,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (message.text.isNotBlank()) {
                        Text(
                            text = remember(message.text) { renderMarkdown(message.text) },
                            fontSize = 14.sp,
                            lineHeight = 20.sp,
                            color = if (message.isError) ErrorInk else AppColors.Ink,
                        )
                    }
                    message.steps.forEach { StepRow(it) }
                }
            }
        }
        message.cards.forEach { card ->
            when (card.dto.type) {
                "meal_options", "plan_options" -> MealOptionsCard(card, busy, onRunAction, onDismiss, onNavigate)
                "choices" -> ChoicesCard(card, busy, onRunAction, onDismiss, onNavigate)
                "ask_household" -> AskHouseholdCard(card, busy, onToggleHealth, onOtherText, onAnswer)
            }
        }
    }
}

@Composable
private fun BotBubble(
    background: Color = AppColors.Surface,
    border: Color = AppColors.Line,
    content: @Composable () -> Unit,
) {
    Box(
        modifier = Modifier
            .widthIn(max = 320.dp)
            .clip(RoundedCornerShape(18.dp, 18.dp, 18.dp, 4.dp))
            .background(background)
            .border(1.dp, border, RoundedCornerShape(18.dp, 18.dp, 18.dp, 4.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) { content() }
}

@Composable
private fun StepRow(step: ChatStep) {
    Row(verticalAlignment = Alignment.Top) {
        Icon(
            imageVector = if (step.ok) Icons.Outlined.CheckCircle else Icons.Outlined.ErrorOutline,
            contentDescription = null,
            tint = if (step.ok) AppColors.Green else ErrorInk,
            modifier = Modifier.size(15.dp).padding(top = 1.dp),
        )
        Spacer(Modifier.width(6.dp))
        Text(
            text = if (step.ok || step.error.isNullOrBlank()) step.label else "${step.label}: ${step.error}",
            fontSize = 12.sp,
            lineHeight = 16.sp,
            color = if (step.ok) AppColors.GreenDark else ErrorInk,
        )
    }
}

// ---------- Thẻ ----------

@Composable
private fun CardContainer(content: @Composable () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color.White)
            .border(1.dp, AppColors.Line, RoundedCornerShape(16.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) { content() }
}

@Composable
private fun CardTitle(icon: ImageVector, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, contentDescription = null, tint = AppColors.Green, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(6.dp))
        Text(text, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = AppColors.Ink, lineHeight = 19.sp)
    }
}

@Composable
private fun CardError(text: String?) {
    if (!text.isNullOrBlank()) Text(text, fontSize = 12.sp, color = ErrorInk)
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MealOptionsCard(
    card: CardUi,
    busy: Boolean,
    onRunAction: (Long, AssistantButtonDto) -> Unit,
    onDismiss: (Long) -> Unit,
    onNavigate: (String) -> Unit,
) {
    val dto = card.dto
    CardContainer {
        CardTitle(Icons.Outlined.Restaurant, dto.title ?: "Gợi ý bữa ăn")
        dto.options.orEmpty().forEach { option ->
            val chosen = card.chosenActionId != null && option.buttons.orEmpty().any { it.actionId == card.chosenActionId }
            MealOption(option, note = dto.note, chosen = chosen, card = card, busy = busy, onRunAction = onRunAction, onDismiss = onDismiss, onNavigate = onNavigate)
        }
        val advice = dto.advice.orEmpty().filter { !it.advice.isNullOrBlank() }
        if (advice.isNotEmpty()) {
            var open by remember { mutableStateOf(false) }
            Column {
                Text(
                    text = (if (open) "▾ " else "▸ ") + "Lưu ý chế biến theo sức khỏe",
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickableNoRipple { open = !open }
                        .padding(vertical = 4.dp),
                    fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.GreenDark,
                )
                if (open) {
                    advice.forEach { a ->
                        Text(
                            buildAnnotatedString {
                                append("• ")
                                if (!a.label.isNullOrBlank()) withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append("${a.label}: ") }
                                append(a.advice.orEmpty())
                            },
                            fontSize = 13.sp, lineHeight = 18.sp, color = AppColors.Ink,
                            modifier = Modifier.padding(top = 2.dp),
                        )
                    }
                }
            }
        }
        if (!dto.disclaimer.isNullOrBlank()) {
            Row(verticalAlignment = Alignment.Top) {
                Icon(Icons.Outlined.Info, contentDescription = null, tint = AppColors.Muted, modifier = Modifier.size(14.dp).padding(top = 2.dp))
                Spacer(Modifier.width(4.dp))
                Text(dto.disclaimer, fontSize = 12.sp, lineHeight = 16.sp, color = AppColors.Muted)
            }
        }
        CardError(card.error)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MealOption(
    option: AssistantOptionDto,
    note: String?,
    chosen: Boolean,
    card: CardUi,
    busy: Boolean,
    onRunAction: (Long, AssistantButtonDto) -> Unit,
    onDismiss: (Long) -> Unit,
    onNavigate: (String) -> Unit,
) {
    val shape = RoundedCornerShape(12.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (chosen) AppColors.GreenSoft else AppColors.Cream)
            .border(if (chosen) 1.5.dp else 1.dp, if (chosen) AppColors.Green else AppColors.Line, shape)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (!option.label.isNullOrBlank()) {
            Text(
                text = option.label,
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(AppColors.GreenSoft)
                    .padding(horizontal = 10.dp, vertical = 3.dp),
                fontSize = 12.sp, fontWeight = FontWeight.Bold, color = AppColors.GreenDark,
            )
        }
        val recipes = option.recipes.orEmpty().filter { !it.name.isNullOrBlank() }
        val sampleDishes = option.sampleDishes.orEmpty().filter { it.isNotBlank() }
        if (recipes.isNotEmpty()) {
            Text(
                text = buildAnnotatedString {
                    recipes.forEachIndexed { i, r ->
                        if (i > 0) append(" + ")
                        if (r.role == "RICE") withStyle(SpanStyle(color = AppColors.Muted)) { append(r.name.orEmpty()) }
                        else append(r.name.orEmpty())
                    }
                },
                fontSize = 14.sp, fontWeight = FontWeight.SemiBold, lineHeight = 19.sp, color = AppColors.Ink,
            )
        } else if (sampleDishes.isNotEmpty()) {
            Text(
                text = "Món tiêu biểu: " + sampleDishes.joinToString(", "),
                fontSize = 13.sp, lineHeight = 18.sp, color = AppColors.Ink,
            )
        }
        option.purchaseCost?.let { cost ->
            Text(
                text = buildAnnotatedString {
                    withStyle(SpanStyle(fontWeight = FontWeight.Bold, color = AppColors.Ink)) { append(formatVnd(cost.roundToLong())) }
                    append(" tiền đi chợ")
                    if (!note.isNullOrBlank()) append(" · $note")
                },
                fontSize = 13.sp, lineHeight = 18.sp, color = AppColors.Muted,
            )
        }
        val stats = listOfNotNull(
            option.kcal?.let { "${it.roundToInt()} kcal" },
            option.protein?.let { "${formatAmount((it * 10).roundToInt() / 10.0)} g đạm/người" },
            option.vegGrams?.let { "${it.roundToInt()} g rau" },
            option.minutes?.let { "${it.roundToInt()} phút" },
        )
        if (stats.isNotEmpty()) Text(stats.joinToString(" · "), fontSize = 12.sp, color = AppColors.Muted)

        option.warnings.orEmpty().filter { !it.text.isNullOrBlank() }.take(3).forEach { w ->
            val (icon, tint) = when (w.type) {
                "good" -> Icons.Filled.Check to AppColors.Green
                "warn" -> Icons.Outlined.WarningAmber to AppColors.Orange
                else -> Icons.Outlined.Info to AppColors.Muted
            }
            Row(verticalAlignment = Alignment.Top) {
                Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(15.dp).padding(top = 2.dp))
                Spacer(Modifier.width(6.dp))
                Text(w.text.orEmpty(), fontSize = 12.sp, lineHeight = 16.sp, color = tint)
            }
        }
        CardButtons(card, option.buttons.orEmpty(), busy, onRunAction, onDismiss, onNavigate)
    }
}

@Composable
private fun ChoicesCard(
    card: CardUi,
    busy: Boolean,
    onRunAction: (Long, AssistantButtonDto) -> Unit,
    onDismiss: (Long) -> Unit,
    onNavigate: (String) -> Unit,
) {
    CardContainer {
        CardTitle(Icons.Filled.AutoAwesome, card.dto.question ?: card.dto.title ?: "Bạn chọn nhé")
        CardButtons(card, card.dto.buttons.orEmpty(), busy, onRunAction, onDismiss, onNavigate)
        if (card.dismissed) Text("Đã bỏ qua", fontSize = 12.sp, color = AppColors.Muted)
        CardError(card.error)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CardButtons(
    card: CardUi,
    buttons: List<AssistantButtonDto>,
    busy: Boolean,
    onRunAction: (Long, AssistantButtonDto) -> Unit,
    onDismiss: (Long) -> Unit,
    onNavigate: (String) -> Unit,
) {
    if (buttons.isEmpty()) return
    val done = card.chosenActionId != null || card.dismissed
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        buttons.forEach { b ->
            val label = b.label?.takeIf { it.isNotBlank() } ?: return@forEach
            when {
                !b.navigate.isNullOrBlank() -> {
                    val route = assistantRouteFor(b.navigate) ?: return@forEach // không có màn tương ứng trên Android
                    CardActionButton(label = label, primary = false, enabled = true, onClick = { onNavigate(route) })
                }
                b.dismiss == true -> CardActionButton(
                    label = label, primary = false, enabled = !done && card.runningActionId == null && !busy,
                    onClick = { onDismiss(card.id) },
                )
                !b.actionId.isNullOrBlank() -> {
                    val chosen = card.chosenActionId == b.actionId
                    CardActionButton(
                        label = if (chosen) "Đã chọn: $label" else label,
                        primary = chosen || (b.primary == true && !done),
                        enabled = !done && card.runningActionId == null && !busy,
                        running = card.runningActionId == b.actionId,
                        chosen = chosen,
                        onClick = { onRunAction(card.id, b) },
                    )
                }
            }
        }
    }
}

@Composable
private fun CardActionButton(
    label: String,
    primary: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    running: Boolean = false,
    chosen: Boolean = false,
) {
    val shape = RoundedCornerShape(12.dp)
    val padding = androidx.compose.foundation.layout.PaddingValues(horizontal = 14.dp, vertical = 0.dp)
    val content: @Composable () -> Unit = {
        if (running) {
            CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp, color = Color.White)
            Spacer(Modifier.width(6.dp))
        } else if (chosen) {
            Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(4.dp))
        }
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
    }
    if (primary) {
        Button(
            onClick = onClick,
            enabled = enabled,
            shape = shape,
            contentPadding = padding,
            modifier = Modifier.height(38.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = AppColors.Green,
                disabledContainerColor = if (chosen || running) AppColors.Green else AppColors.Line,
                disabledContentColor = if (chosen || running) Color.White else AppColors.Muted,
            ),
        ) { content() }
    } else {
        OutlinedButton(
            onClick = onClick,
            enabled = enabled,
            shape = shape,
            contentPadding = padding,
            modifier = Modifier.height(38.dp),
            border = BorderStroke(1.dp, if (enabled) AppColors.Green else AppColors.Line),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = AppColors.GreenDark, disabledContentColor = AppColors.Muted),
        ) { content() }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AskHouseholdCard(
    card: CardUi,
    busy: Boolean,
    onToggleHealth: (Long, String) -> Unit,
    onOtherText: (Long, String) -> Unit,
    onAnswer: (Long, AssistantButtonDto) -> Unit,
) {
    val dto = card.dto
    val options = dto.options.orEmpty().filter { !it.code.isNullOrBlank() && !it.label.isNullOrBlank() }
    CardContainer {
        CardTitle(Icons.Filled.AutoAwesome, "Cả nhà mình có ai cần ăn riêng không?")
        if (!dto.reason.isNullOrBlank()) Text(dto.reason, fontSize = 13.sp, lineHeight = 18.sp, color = AppColors.Muted)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(0.dp)) {
            options.forEach { o ->
                FilterChip(
                    selected = o.code in card.selectedCodes,
                    onClick = { onToggleHealth(card.id, o.code.orEmpty()) },
                    enabled = !card.answered,
                    label = { Text(o.label.orEmpty(), fontSize = 13.sp) },
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = Color.White,
                        selectedContainerColor = AppColors.GreenSoft,
                        selectedLabelColor = AppColors.GreenDark,
                    ),
                )
            }
        }
        OutlinedTextField(
            value = card.otherText,
            onValueChange = { onOtherText(card.id, it) },
            modifier = Modifier.fillMaxWidth(),
            enabled = !card.answered,
            singleLine = true,
            placeholder = { Text("Bệnh khác…", fontSize = 13.sp) },
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = AppColors.Green,
                unfocusedBorderColor = AppColors.Line,
                focusedContainerColor = Color.White,
                unfocusedContainerColor = Color.White,
            ),
        )
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            dto.buttons.orEmpty().forEach { b ->
                val label = b.label?.takeIf { it.isNotBlank() } ?: return@forEach
                CardActionButton(
                    label = label,
                    primary = b.primary == true && !card.answered,
                    enabled = !card.answered && !busy,
                    onClick = { onAnswer(card.id, b) },
                )
            }
        }
        if (card.answered) Text("Đã trả lời", fontSize = 12.sp, color = AppColors.Muted)
    }
}

// ---------- Markdown tối giản: **đậm**, *nghiêng*, gạch đầu dòng, tiêu đề ----------

private val INLINE = Regex("""\*\*(.+?)\*\*|(?<![*\w])\*([^*\n]+)\*(?![*\w])""")
private val BULLET = Regex("""^\s*(?:[-*•]|\d+\.)\s+(.*)$""")
private val HEADING = Regex("""^\s*#{1,6}\s+(.*)$""")

private fun renderMarkdown(text: String): AnnotatedString = buildAnnotatedString {
    var first = true
    for (raw in text.lines()) {
        val line = raw.trimEnd()
        if (line.isBlank()) continue
        // Bỏ vạch kẻ bảng / đường kẻ
        if (Regex("""^\s*(?:---+|\|.*\|)\s*$""").matches(line) && line.none { it.isLetterOrDigit() }) continue
        if (!first) append("\n")
        first = false
        val heading = HEADING.find(line)
        val bullet = BULLET.find(line)
        when {
            heading != null -> withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { appendInline(heading.groupValues[1].replace("**", "")) }
            bullet != null -> {
                append("• ")
                appendInline(bullet.groupValues[1])
            }
            else -> appendInline(line)
        }
    }
}

private fun AnnotatedString.Builder.appendInline(s: String) {
    var last = 0
    for (m in INLINE.findAll(s)) {
        append(s.substring(last, m.range.first))
        val bold = m.groups[1]?.value
        if (bold != null) withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(bold) }
        else withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(m.groups[2]?.value.orEmpty()) }
        last = m.range.last + 1
    }
    append(s.substring(last))
}

private fun Modifier.clickableNoRipple(onClick: () -> Unit): Modifier = this.then(
    Modifier.clickable(
        interactionSource = androidx.compose.foundation.interaction.MutableInteractionSource(),
        indication = null,
        onClick = onClick,
    ),
)
