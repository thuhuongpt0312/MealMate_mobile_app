package vn.edu.uth.mealmate.ui.screens.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import vn.edu.uth.mealmate.data.session.SessionManager
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import vn.edu.uth.mealmate.data.remote.UserDto
import vn.edu.uth.mealmate.ui.components.MealMateBrandBadge
import vn.edu.uth.mealmate.ui.components.PrimaryButton
import vn.edu.uth.mealmate.ui.theme.AppColors
import vn.edu.uth.mealmate.util.MealImages

@Composable
fun RegisterScreen(
    startInLoginMode: Boolean = false,
    onRegister: () -> Unit = {},
    onLogin: (UserDto) -> Unit = { onRegister() },
    vm: AuthViewModel = viewModel(),
) {
    // rememberSaveable để xoay màn hình không mất chữ đang gõ (mật khẩu thì không lưu)
    var isLoginMode by rememberSaveable { mutableStateOf(startInLoginMode) }
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    val uiState by vm.uiState.collectAsStateWithLifecycle()
    // Lý do bị đăng xuất tự động (phiên hết hạn / tài khoản bị khóa)
    val logoutReason by SessionManager.logoutReason.collectAsStateWithLifecycle()

    // Lỗi kiểm tra tại chỗ, hiển thị ngay dưới ô liên quan
    var nameError by remember { mutableStateOf<String?>(null) }
    var emailError by remember { mutableStateOf<String?>(null) }
    var passwordError by remember { mutableStateOf<String?>(null) }

    // imePadding + verticalScroll: bàn phím không che form, người dùng cuộn tới ô đang nhập được
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AppColors.Cream)
            .imePadding()
            .verticalScroll(rememberScrollState()),
    ) {
        // --- Phần hình ảnh trên ---
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(220.dp)
                .background(AppColors.GreenDark),
        ) {
            Image(
                painter = painterResource(MealImages.BunThitNuong),
                contentDescription = "Món ngon dinh dưỡng mỗi ngày",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )

            // Lớp phủ nhẹ tăng độ tương phản cho badge
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.2f)),
            )

            MealMateBrandBadge(
                modifier = Modifier
                    .padding(start = 20.dp, top = 20.dp)
                    .align(Alignment.TopStart),
            )
        }

        // --- Card form dưới (trắng, bo tròn đỉnh) ---
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp))
                .background(AppColors.Surface)
                .padding(horizontal = 24.dp, vertical = 20.dp),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = if (isLoginMode) "Đăng nhập" else "Tạo tài khoản",
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppColors.Ink,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = if (isLoginMode) "Chào mừng bạn quay lại với MealMate!" else "Một tuần khỏe mạnh, nhẹ nhàng bắt đầu từ đây.",
                    fontSize = 13.sp,
                    color = AppColors.Muted,
                )

                if (isLoginMode && logoutReason != null) {
                    Spacer(Modifier.height(12.dp))
                    Text(
                        text = logoutReason.orEmpty(),
                        color = AppColors.Orange,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(AppColors.GreenSoft.copy(alpha = 0.5f))
                            .padding(10.dp),
                    )
                }

                Spacer(Modifier.height(18.dp))

                if (!isLoginMode) {
                    Text("Họ và tên", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Ink)
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = name,
                        placeholder = { Text("Nguyễn Minh Anh") },

                        onValueChange = { name = it.replace("\n", "").replace("\r", "") },

                        onValueChange = { name = it; nameError = null },
                        isError = nameError != null,
                        supportingText = nameError?.let { e -> { Text(e) } },

                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AppColors.Green,
                            unfocusedBorderColor = AppColors.Line,
                        ),
                    )
                    Spacer(Modifier.height(14.dp))
                }

                Text("Địa chỉ email", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Ink)
                Spacer(Modifier.height(6.dp))
                OutlinedTextField(
                    value = email,
                    placeholder = { Text("ban@example.com") },

                    onValueChange = { email = it.replace("\n", "").replace("\r", "") },

                    onValueChange = { email = it; emailError = null },
                    isError = emailError != null,
                    supportingText = emailError?.let { e -> { Text(e) } },

                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = AppColors.Green,
                        unfocusedBorderColor = AppColors.Line,
                    ),
                )

                Spacer(Modifier.height(14.dp))

                Text("Mật khẩu", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppColors.Ink)
                Spacer(Modifier.height(6.dp))
                OutlinedTextField(
                    value = password,

                    onValueChange = { password = it.replace("\n", "").replace("\r", "") },

                    onValueChange = { password = it; passwordError = null },
                    isError = passwordError != null,
                    supportingText = passwordError?.let { e -> { Text(e) } },

                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    singleLine = true,
                    placeholder = { Text("ít nhất 6 ký tự") },
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                imageVector = if (showPassword) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                                contentDescription = null,
                                tint = AppColors.Muted,
                            )
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = AppColors.Green,
                        unfocusedBorderColor = AppColors.Line,
                    ),
                )

                if (uiState is AuthUiState.Error) {
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = (uiState as AuthUiState.Error).message,
                        color = Color.Red,
                        fontSize = 12.sp,
                    )
                }

                Spacer(Modifier.height(20.dp))

                if (uiState is AuthUiState.Loading) {
                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = AppColors.Green)
                    }
                } else {
                    PrimaryButton(
                        label = if (isLoginMode) "Đăng nhập" else "Tạo tài khoản",
                        onClick = {

                            val cleanPassword = password.trim()

                            val emailOk = android.util.Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches()
                            nameError = if (!isLoginMode && name.isBlank()) "Vui lòng nhập họ và tên" else null
                            emailError = if (!emailOk && (!isLoginMode || email.isBlank())) "Email chưa đúng định dạng" else null
                            passwordError = when {
                                password.isEmpty() -> "Vui lòng nhập mật khẩu"
                                !isLoginMode && password.length < 6 -> "Mật khẩu cần ít nhất 6 ký tự"
                                else -> null
                            }
                            if (nameError != null || emailError != null || passwordError != null) return@PrimaryButton

                            if (isLoginMode) {
                                vm.login(email.trim(), cleanPassword, onSuccess = onLogin)
                            } else {
                                vm.register(name.trim(), email.trim(), cleanPassword, onSuccess = { onRegister() })
                            }
                        },
                    )
                }

                Spacer(Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = androidx.compose.foundation.layout.Arrangement.Center,
                ) {
                    Text(
                        text = if (isLoginMode) "Chưa có tài khoản? " else "Đã có tài khoản? ",
                        fontSize = 13.sp,
                        color = AppColors.Muted,
                    )
                    Text(
                        text = if (isLoginMode) "Đăng ký" else "Đăng nhập",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppColors.Green,
                        modifier = Modifier.clickable {
                            isLoginMode = !isLoginMode
                            nameError = null
                            emailError = null
                            passwordError = null
                            vm.resetState()
                        },
                    )
                }
            }
        }
    }
}
