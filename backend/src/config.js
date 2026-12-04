/** Đọc cấu hình từ biến môi trường, có giá trị mặc định để chạy local. */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  tokenTtlHours: Number(process.env.TOKEN_TTL_HOURS ?? 72),
  /** Múi giờ dùng để tính "hôm nay" và thống kê theo ngày. */
  timeZone: process.env.TIME_ZONE ?? 'Asia/Ho_Chi_Minh',
  /** Mật khẩu tài khoản admin mặc định (chỉ dùng khi tạo lần đầu). */
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin123',
};
