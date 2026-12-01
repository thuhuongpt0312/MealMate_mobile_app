import { createApp } from './app.js';
import { config } from './config.js';
import { DEFAULT_ADMIN, createdDefaultAdmin, ensureDefaultAdmin } from './services/auth.js';

ensureDefaultAdmin();

createApp().listen(config.port, '0.0.0.0', () => {
  console.log(`MealMate backend đang chạy tại http://localhost:${config.port} (emulator Android dùng http://10.0.2.2:${config.port})`);
  if (createdDefaultAdmin) {
    console.log(`Đã tạo tài khoản admin mặc định: ${DEFAULT_ADMIN.email} / ${DEFAULT_ADMIN.password} – nên đổi bằng biến ADMIN_PASSWORD.`);
  } else {
    console.log(`Tài khoản admin: ${DEFAULT_ADMIN.email}`);
  }
});
