// Đọc backend/.env (nếu có) – chứa khóa bí mật như GEMINI_API_KEY, đã được gitignore.
// Biến môi trường đặt sẵn khi chạy luôn được ưu tiên hơn file.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  /* không có file .env thì dùng biến môi trường / mặc định */
}

/** Đọc cấu hình từ biến môi trường, có giá trị mặc định để chạy local. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  tokenTtlHours: Number(process.env.TOKEN_TTL_HOURS ?? 72),
  /** Múi giờ dùng để tính "hôm nay" và thống kê theo ngày. */
  timeZone: process.env.TIME_ZONE ?? 'Asia/Ho_Chi_Minh',
  /** Mật khẩu tài khoản admin mặc định (chỉ dùng khi tạo lần đầu). */
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin123',
  /** Trợ lý AI: khóa Gemini (Google AI Studio). Không có khóa thì trợ lý tắt. */
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || null,
  /** Alias luôn trỏ tới bản Flash mới nhất – nhanh, rẻ, gọi hàm tốt. */
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest',
  /** Mức "suy nghĩ" của model (low = nhanh hơn, vẫn đủ để gọi công cụ nhiều bước). Đặt rỗng để dùng mặc định của model. */
  geminiThinkingLevel: process.env.GEMINI_THINKING_LEVEL?.trim() ?? 'low',
};
