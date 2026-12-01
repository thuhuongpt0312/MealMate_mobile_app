# Thay đổi API (đợt sửa lỗi sau kiểm thử)

Tài liệu này mô tả các thay đổi hợp đồng API mà app Android và web cùng dùng.
Các route cũ vẫn giữ nguyên tên và cấu trúc, chỉ **thêm** trường hoặc route mới, trừ khi ghi rõ.

## 1. Lỗi có mã `code`
Body lỗi: `{ "error": "thông báo", "code": "MÃ_LỖI"?, "details": ... }`

| HTTP | code | Ý nghĩa | Client nên |
|---|---|---|---|
| 401 | `UNAUTHENTICATED` | Chưa đăng nhập / token hết hạn | Xóa phiên, về màn Đăng nhập, báo "Phiên đăng nhập đã hết hạn" |
| 403 | `ACCOUNT_LOCKED` | Tài khoản bị khóa (kể cả token cũ) | **Xóa phiên như 401**, báo "Tài khoản đã bị khóa" |
| 403 | `ADMIN_REQUIRED` | Không còn quyền admin | Làm mới `GET /auth/me`, về giao diện người dùng |
| 429 | `RATE_LIMITED` | Đăng nhập sai quá nhiều lần | Hiện thông báo |
| 503 | `MAINTENANCE` | Hệ thống bảo trì, tạm ngưng tạo thực đơn | Hiện thông báo |
| 413 | `PAYLOAD_TOO_LARGE` | Body quá lớn | |

## 2. Thông tin hệ thống công khai
`GET /api/meta` (không cần đăng nhập) → `{ maxServings, maintenanceMode, defaultWeeklyBudget }`
Dùng để giới hạn bộ đếm "số người" (1..maxServings) và cảnh báo bảo trì trước khi tạo thực đơn.

## 3. Hồ sơ & thông báo người dùng
- `PATCH /api/me/profile` `{ name }` → `{ user }` (đổi tên hiển thị, 1–60 ký tự).
- `GET /api/me/notifications` → `{ items: [{ id, title, body, sentAt }], total }` – thông báo admin đã gửi, mới nhất trước.

## 4. Thực đơn
- `POST /api/meal-plans` body thêm:
  - `startDate` – **client nên luôn gửi ngày theo giờ máy** (`YYYY-MM-DD`). Không gửi thì server lấy ngày theo múi giờ Việt Nam.
  - `requestId` (chuỗi ≤ 64 ký tự, ví dụ UUID) – chống tạo trùng: gửi lại cùng `requestId` sẽ nhận **200** với thực đơn đã tạo thay vì tạo mới (tạo mới vẫn là **201**).
- Server trả **503 `MAINTENANCE`** khi admin bật bảo trì, **400** khi `servings` > `maxServings`.
- MealPlan thêm trường:
  - `budget` – ngân sách **đã quy theo số ngày** = round(weeklyBudget × days / 7) (trước đây luôn là ngân sách tuần).
  - `weeklyBudget` – ngân sách tuần gốc.
  - `goal` – mục tiêu lúc tạo.
- `DELETE /api/meal-plans/:id` → 204 (xóa thực đơn và danh sách mua sắm của nó).
- `GET /api/meal-plans/:id`: `recipes` **luôn có đủ** mọi id trong `days` (dùng bản lưu lúc tạo nếu món đã bị xóa). Món không còn phục vụ có thêm `"available": false`.
- `GET /api/recipes/:id`: món đã ẩn/xóa nhưng nằm trong thực đơn của người gọi (gửi kèm token) vẫn trả 200 với `"available": false`; còn lại 404.
- Bộ tạo thực đơn ưu tiên theo mục tiêu (giảm cân → ít calo, tăng cơ → nhiều calo, tiết kiệm → rẻ) và cố gắng giữ trong ngân sách; tránh lặp món của thực đơn ngay trước.

## 5. Tủ bếp & mua sắm
- `POST /api/me/pantry` với tên + đơn vị đã có (không phân biệt hoa thường, quy đổi kg↔g, l↔ml) sẽ **cộng dồn** vào dòng cũ, trả **200** `{ ...item, merged: true }`; dòng mới vẫn **201**. Client nên tải lại danh sách sau khi thêm.
- `PATCH /api/me/pantry/:id` giờ được lưu bền và kiểm tra `name` không rỗng.
- Danh sách mua sắm: cộng dồn các dòng tủ bếp trùng tên, quy đổi kg↔g và l↔ml khi trừ; tôn trọng cài đặt admin `autoDeduplicate` (tắt thì không trừ tủ bếp).

## 6. Admin
- `POST /admin/recipes` nhận `status` ngay trong body (mặc định `draft`). Không cần gọi PATCH status sau khi tạo.
- `GET /admin/dashboard/overview`: `users` thêm `admins` (số tài khoản quản trị; `total` vẫn chỉ đếm người dùng thường).
- `GET /admin/reports/retention` → `{ totalUsers, usersWithPlans, day1, day7, day30, eligible: { day1, day7, day30 } }`; `dayN` là tỉ lệ thật (0..1) hoặc **`null`** khi chưa đủ dữ liệu.
- `GET /admin/settings` thêm `supportedAiProviders: ["mock"]` – các provider khác chỉ lưu cấu hình, chưa được dùng.
- `warningDays` chưa được tính năng nào dùng (tủ bếp chưa có hạn dùng) – giao diện nên ghi "(chưa áp dụng)".
- `POST /admin/notifications`: `target` chỉ nhận `"all"`; `delivered` = số người dùng đang hoạt động (có thể 0).
- CSV xuất báo cáo có tiêu đề cột tiếng Việt có dấu (kèm BOM UTF-8 ở web).
