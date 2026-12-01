# MealMate Backend

REST API cho app Android MealMate và trang quản trị (admin dashboard).
Viết bằng **Node.js + Express 5**. Dữ liệu lưu trong `backend/data/db.json` (ghi an toàn qua file tạm; file hỏng được sao lưu thành `db.corrupt-*.json`). Khi chạy test (`NODE_TEST_CONTEXT`) dữ liệu chỉ nằm trong RAM.

## Chạy
Cần Node.js 20 trở lên.
```bash
cd backend
npm install
npm run dev      # tự khởi động lại khi sửa code
npm test         # chạy toàn bộ test
```
Server chạy ở `http://localhost:3000` (đổi bằng biến `PORT`, xem `.env.example`).

- Từ **emulator Android**, gọi `http://10.0.2.2:3000/api/...` (10.0.2.2 là localhost của máy tính).
- Tài khoản admin mặc định khi chạy local: `admin@mealmate.local` / `admin123` (đổi bằng biến `ADMIN_PASSWORD` trước lần chạy đầu).
- Biến `TIME_ZONE` (mặc định `Asia/Ho_Chi_Minh`) quyết định "hôm nay" và thống kê theo ngày.

## Cấu trúc
```
backend/
├── src/
│   ├── server.js            Khởi động server, tạo tài khoản admin mặc định
│   ├── app.js               Gắn middleware và các route
│   ├── config.js            Đọc biến môi trường
│   ├── data/seed.js         Dữ liệu mẫu (giống SampleData.kt bên app)
│   ├── data/store.js        Kho dữ liệu in-memory – thay bằng database sau này
│   ├── middleware/          requireAuth, requireAdmin, xử lý lỗi
│   ├── routes/              auth, me, recipes, mealPlans, admin
│   ├── services/            shoppingListBuilder (bản JS của ShoppingListBuilder.kt), mealPlanner, adminStats
│   └── utils/               HttpError, kiểm tra dữ liệu đầu vào
└── test/                    node:test
```

## Quy ước chung
- Body và response đều là JSON. Tiền tính bằng **đồng** (số nguyên), ngày dạng `YYYY-MM-DD`.
- Route cần đăng nhập gửi header `Authorization: Bearer <token>` (lấy từ `/api/auth/login`).
- Lỗi trả về `{ "error": "thông báo", "code"?: "MÃ", "details": ... }` với mã 400 / 401 / 403 / 404 / 409 / 413 / 422 / 429 / 503. `code` (ví dụ `ACCOUNT_LOCKED`, `MAINTENANCE`) mô tả trong [docs/api-changes-v2.md](../docs/api-changes-v2.md).
- Đăng nhập sai 5 lần trong 15 phút với cùng email sẽ bị chặn tạm thời (429).
- Danh sách có phân trang nhận `?page=1&limit=20`, trả `{ items, page, limit, total }`.

## API cho app

| Method | Đường dẫn | Màn hình | Mô tả |
|---|---|---|---|
| GET | `/` , `/api/health` | | Kiểm tra server (`/health` chuyển hướng sang `/api/health`) |
| POST | `/api/auth/register` | S02 | `{ name, email, password }` → `{ user, token, expiresAt }` |
| POST | `/api/auth/login` | S02 | `{ email, password }` → `{ user, token, expiresAt }` |
| POST | `/api/auth/logout` | S16 | Hủy token hiện tại |
| GET | `/api/auth/me` | S16 | Thông tin người đang đăng nhập |
| GET | `/api/meta` | | Công khai: `{ maxServings, maintenanceMode, defaultWeeklyBudget }` |
| PATCH | `/api/me/profile` | S16 | `{ name }` → `{ user }` |
| GET | `/api/me/notifications` | S13 | Thông báo admin đã gửi |
| GET / PUT | `/api/me/preferences` | S03, S16 | `{ servings, goal, weeklyBudget, tastes[], avoid[] }` (servings ≤ `maxServings`) |
| GET / POST | `/api/me/pantry` | S10 | Tủ bếp; POST `{ name, amount, unit }` – trùng tên + đơn vị (quy đổi kg↔g, l↔ml) thì cộng dồn, trả 200 `merged: true` |
| PATCH / DELETE | `/api/me/pantry/:id` | S10 | Sửa / xóa nguyên liệu trong tủ |
| GET | `/api/recipes?slot=&q=&maxPrice=` | | Món đã duyệt; `slot` = `BREAKFAST` `LUNCH` `DINNER` `SNACK` |
| GET | `/api/recipes/:id` | S08 | Chi tiết món; món đã ẩn/xóa nằm trong thực đơn của người gọi vẫn trả về với `available: false` |
| POST | `/api/meal-plans` | S05–S07 | `{ startDate?, servings?, days?, requestId? }` → thực đơn `days` ngày (1–7), kèm danh sách mua sắm đã trừ tủ bếp. Cùng `requestId` trả lại thực đơn cũ (200). 503 khi bảo trì |
| DELETE | `/api/meal-plans/:id` | S12b | Xóa thực đơn và danh sách mua sắm |
| GET | `/api/meal-plans` | S12b | Lịch sử thực đơn, mới nhất trước |
| GET | `/api/meal-plans/:id` | S07 | Thực đơn kèm `recipes` (tra theo id món) |
| GET / POST | `/api/meal-plans/:id/shopping-list` | S09 | `{ items, total, remaining }`; POST thêm món tự nhập |
| PATCH / DELETE | `/api/meal-plans/:id/shopping-list/:itemId` | S09 | PATCH `{ bought: true }` để tick đã mua |

Thực đơn được tạo bằng `services/mealPlanner.js`: bỏ món cần tránh, ưu tiên theo mục tiêu (giảm cân → ít calo, tăng cơ → nhiều calo, tiết kiệm → rẻ), không lặp món trong thực đơn và tránh món của thực đơn trước, rồi đổi món đắt sang món rẻ hơn để bám ngân sách (`budget` = ngân sách tuần × số ngày / 7). Chỗ này có thể thay bằng gọi API AI.

## API cho admin dashboard
Tất cả nằm dưới `/api/admin`, cần token của tài khoản `role: "admin"`.

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/dashboard/overview` | Thẻ tổng quan: người dùng (kèm số admin), món, thực đơn, số thực đơn vượt ngân sách |
| GET | `/dashboard/activity?days=7` | Thực đơn và người dùng mới theo ngày (giờ Việt Nam) |
| GET | `/dashboard/popular-recipes?limit=5` | Món được xếp vào thực đơn nhiều nhất |
| GET | `/users?q=&status=&role=&page=&limit=` | Danh sách người dùng (phân trang) |
| GET | `/users/:id` | Chi tiết + tùy chọn + số thực đơn |
| PATCH | `/users/:id` | `{ status: "active" \| "locked", role: "user" \| "admin" }` – nhật ký ghi riêng từng thay đổi |
| GET / POST | `/recipes` | Xem tất cả món (mọi trạng thái, phân trang) / thêm món (`status` mặc định `draft`) |
| PUT / DELETE | `/recipes/:id` | Sửa / xóa món (thực đơn cũ vẫn giữ bản lưu của món) |
| PATCH | `/recipes/:id/status` | `draft` · `published` · `hidden` |
| GET / POST / PUT / DELETE | `/ingredients[/:id]` | Kho nguyên liệu chuẩn |
| GET | `/meal-plans?userId=` | Tất cả thực đơn (không kèm chi tiết ngày) |
| GET | `/reports/cost?period=week\|month\|quarter` | Chi phí theo nhóm thực phẩm, tiết kiệm nhờ tủ bếp |
| GET | `/reports/retention` | Tỉ lệ quay lại sau 1/7/30 ngày (`null` khi chưa đủ dữ liệu) |
| GET | `/reports/export?period=` | `{ filename, content }` CSV |
| GET / POST | `/notifications` | Lịch sử / gửi thông báo tới toàn bộ người dùng (`target: "all"`) |
| GET / PUT | `/settings` | Cài đặt: `maxServings`, `maintenanceMode`, `autoDeduplicate` có hiệu lực; `aiProvider` ngoài `supportedAiProviders` và `warningDays` mới chỉ lưu cấu hình |
| GET | `/audit-logs` | Nhật ký thao tác admin |

## Việc tiếp theo
- Lưu dữ liệu bằng database thật (SQLite/PostgreSQL) – chỉ cần viết lại `src/data/store.js`.
- Thay `mealPlanner` bằng gọi API AI (Gemini/OpenAI) theo `aiProvider`.
- Hạn dùng cho nguyên liệu trong tủ bếp để dùng `warningDays`.
- API cho món yêu thích (đang lưu trên máy/trình duyệt).
