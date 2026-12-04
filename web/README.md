# MealMate Web

Phiên bản web của MealMate: toàn bộ màn hình người dùng (S01–S16) và Bảng điều khiển Quản trị,
dùng chung API và dữ liệu với app Android.

- **Server:** Node.js thuần (`server.js`, không thêm thư viện) phục vụ giao diện và chạy luôn API của `backend/` trong cùng tiến trình.
- **Giao diện:** HTML + CSS + JavaScript module (không cần build), điều hướng bằng hash (`#/home`, `#/admin/recipes`…).
- **Responsive:** máy tính có thanh bên, điện thoại có thanh tab dưới giống app.

## Chạy
Cần Node.js 20 trở lên.
```bash
cd web
npm run setup   # cài thư viện cho backend (chỉ lần đầu)
npm start       # http://localhost:8080
npm run dev     # tự khởi động lại khi sửa server.js
```
Tài khoản admin mặc định: `admin@mealmate.local` / `admin123`.

Đổi cổng bằng `PORT=3001 npm start`.

### Chạy cùng app Android
Dữ liệu lưu ở `backend/data/db.json`. Không nên chạy **cả** `backend` **và** `web` ở chế độ mặc định cùng lúc,
vì 2 tiến trình sẽ ghi đè file của nhau. Nếu backend đang chạy cho app Android, cho web chuyển tiếp API sang đó:
```bash
cd backend && npm run dev                          # cổng 3000, app Android dùng
cd web && BACKEND_URL=http://localhost:3000 npm start   # web dùng chung dữ liệu
```
(PowerShell: `$env:BACKEND_URL="http://localhost:3000"; npm start`)

## Cấu trúc
```
web/
├── server.js              Phục vụ public/ + API (nhúng backend hoặc chuyển tiếp qua BACKEND_URL)
└── public/
    ├── index.html
    ├── css/styles.css     Màu lấy từ ui/theme/Color.kt
    ├── img/               Ảnh món (chép từ app/src/main/res/drawable)
    └── js/
        ├── app.js         Router + khung trang (thanh bên / thanh tab)
        ├── api.js         Gọi REST API (giống MealMateApi.kt + AdminRepository.kt)
        ├── state.js       Phiên đăng nhập, dữ liệu lưu trên trình duyệt
        ├── data.js        Thực đơn đang xem, món yêu thích, đăng xuất
        ├── ui.js          Toast, hộp thoại, trạng thái tải/lỗi/rỗng
        ├── util.js        Tạo DOM, icon, định dạng tiền/ngày (giống util/*.kt)
        ├── pages/         Mỗi màn hình 1 file
        └── admin/         6 phân hệ quản trị
```

## Đối chiếu màn hình
| Màn | Đường dẫn | File |
|---|---|---|
| S01 Làm quen | `#/onboarding` | `pages/onboarding.js` |
| S02 Đăng ký / đăng nhập | `#/login` | `pages/auth.js` |
| S03 Thiết lập | `#/setup` (`?edit=1` khi mở từ Cá nhân) | `pages/setup.js` |
| S04 Trang chủ | `#/home` | `pages/home.js` |
| S05 Tạo thực đơn | `#/create-plan` | `pages/createPlan.js` |
| S06 Đang tạo | `#/generating?days=7&servings=2` | `pages/generating.js` |
| S07 Thực đơn tuần | `#/plan` | `pages/mealPlan.js` |
| S08 Chi tiết món | `#/meal/:id?servings=2` | `pages/mealDetail.js` |
| S09 Mua sắm | `#/shopping` | `pages/shopping.js` |
| S10 Tủ bếp | `#/pantry` | `pages/pantry.js` |
| S11 Dinh dưỡng | `#/nutrition` | `pages/nutrition.js` |
| S12 Yêu thích | `#/favorites` | `pages/favorites.js` |
| S12b Lịch sử | `#/history` | `pages/history.js` |
| S13 Thông báo | `#/notifications` | `pages/notifications.js` |
| S13b Mẫu thông báo | `#/notification-mockup` | `pages/notificationMockup.js` |
| S14 Cài đặt thông báo | `#/notification-settings` | `pages/notificationSettings.js` |
| S15 Thống kê chi phí | `#/cost-stats` | `pages/costStats.js` |
| S16 Cá nhân | `#/profile` | `pages/profile.js` |
| Nguồn hình ảnh | `#/image-credits` | `pages/imageCredits.js` |
| Quản trị | `#/admin/{dashboard,recipes,ingredients,users,reports,settings}` | `pages/admin.js`, `admin/*.js` |

## Ghi chú hành vi
- Món yêu thích, cài đặt thông báo, trạng thái "đã đọc" và thực đơn đang xem lưu trong `localStorage`, tách riêng theo từng tài khoản.
- Thông báo (S13) gồm tin admin gửi (`/api/me/notifications`) và nhắc nhở tính từ dữ liệu thật: bữa tiếp theo hôm nay, số món chưa mua, cảnh báo khi thực đơn chạm ngưỡng ngân sách đặt ở Cài đặt thông báo.
- Tạo thực đơn gửi ngày theo giờ máy và một `requestId` nằm trong URL `#/generating?...&rid=`: tải lại trang không tạo trùng; rời trang khi đang tạo thì thực đơn vừa tạo bị xóa.
- Bị khóa tài khoản hoặc hết phiên → tự về màn Đăng nhập kèm lý do.
- `server.js` gửi header bảo mật (CSP, `nosniff`, chặn nhúng iframe) và trả 400 cho URL mã hóa sai thay vì sập.
- Trang quản trị có nút **Mở ứng dụng người dùng**; "Xuất CSV" tải file `.csv` về máy.
- Xem thay đổi hợp đồng API ở [docs/api-changes-v2.md](../docs/api-changes-v2.md).
