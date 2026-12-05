# MealMate – Ứng dụng lập kế hoạch bữa ăn và danh sách mua sắm thông minh

![Android](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-2.2-7F52FF?logo=kotlin&logoColor=white)
![Jetpack Compose](https://img.shields.io/badge/Jetpack%20Compose-Material%203-4285F4?logo=jetpackcompose&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Tests](https://img.shields.io/badge/backend%20tests-39%2F39-2E7D5B)

Đồ án nhóm môn **Lập trình thiết bị di động** – Viện Công nghệ thông tin và Điện, Điện tử, Trường Đại học Giao thông vận tải TP. Hồ Chí Minh (UTH).

**MealMate** giúp người dùng trả lời ba câu hỏi hằng ngày: *hôm nay ăn gì, cần mua gì và chi bao nhiêu?* Ứng dụng tự lập **thực đơn cả tuần** theo ngân sách, số người và mục tiêu ăn uống, rồi tạo **danh sách mua sắm** đã trừ các nguyên liệu có sẵn trong **tủ bếp**.

Hệ thống gồm 4 phần dùng chung một bộ API:

| Thành phần | Thư mục | Mô tả |
|---|---|---|
| Ứng dụng Android | `app/` | Kotlin, Jetpack Compose, MVVM; giao diện người dùng và quản trị |
| Backend REST API | `backend/` | Node.js + Express 5, xác thực, thuật toán thực đơn, API quản trị |
| Bản web | `web/` | Giao diện người dùng và quản trị chạy trên trình duyệt (JavaScript thuần) |
| Tài liệu | `docs/` | Phân tích, màn hình, quy trình nhóm, đối chiếu UI |

---

## Mục lục
- [Tính năng](#tính-năng)
- [Công nghệ](#công-nghệ)
- [Kiến trúc](#kiến-trúc)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Màn hình ứng dụng](#màn-hình-ứng-dụng)
- [API](#api)
- [Thuật toán tạo thực đơn](#thuật-toán-tạo-thực-đơn)
- [Kiểm thử](#kiểm-thử)
- [Bảo mật](#bảo-mật)
- [Hạn chế và hướng phát triển](#hạn-chế-và-hướng-phát-triển)
- [Nhóm thực hiện](#nhóm-thực-hiện)
- [Quy trình làm việc](#quy-trình-làm-việc)
- [Tài liệu](#tài-liệu)
- [Nguồn hình ảnh và công cụ AI](#nguồn-hình-ảnh-và-công-cụ-ai)

---

## Tính năng

### Người dùng
- **Tài khoản:** làm quen (onboarding), đăng ký, đăng nhập, đăng xuất, hồ sơ cá nhân.
- **Thiết lập sở thích:** số người ăn, mục tiêu ăn uống (cân bằng, giảm cân, tăng cơ, tiết kiệm), khẩu vị, nguyên liệu cần tránh, ngân sách tuần.
- **Thực đơn tuần:** tạo thực đơn 3, 5 hoặc 7 ngày với 4 bữa mỗi ngày (sáng, trưa, tối, phụ); xem chi tiết món (ảnh, thời gian, giá/phần, calo, nguyên liệu theo số phần).
- **Danh sách mua sắm:** nhóm theo loại thực phẩm, đánh dấu đã mua, thêm món tự nhập; **tự trừ nguyên liệu đã có trong tủ bếp** (có quy đổi kg ↔ g, l ↔ ml).
- **Tủ bếp:** xem, thêm, xóa nguyên liệu đang có.
- **Yêu thích và lịch sử:** lưu món thích; xem lại, chọn lại hoặc xóa các thực đơn tuần trước.
- **Dinh dưỡng và thống kê chi phí:** theo tuần, tháng, 3 tháng, năm; so với kỳ trước; chi tiêu theo nhóm thực phẩm.
- **Thông báo:** danh sách (lọc theo loại), cài đặt nhắc bữa ăn, nhắc đi chợ, cảnh báo ngân sách, giờ yên lặng; 3 kênh thông báo hệ thống.

### Quản trị viên
Đăng nhập bằng tài khoản vai trò `admin`, ứng dụng tự chuyển vào giao diện quản trị gồm 6 thẻ:

| Thẻ | Chức năng |
|---|---|
| Tổng quan | Số người dùng, món, thực đơn, thực đơn vượt ngân sách; hoạt động theo ngày; món phổ biến |
| Món ăn | Tìm, lọc, thêm, sửa, xóa; đổi trạng thái nháp / đã duyệt / ẩn |
| Nguyên liệu | Kho nguyên liệu chuẩn: đơn vị, nhóm, đơn giá, hạn bảo quản |
| Người dùng | Danh sách phân trang, khóa/mở khóa, đổi vai trò |
| Báo cáo | Chi phí theo nhóm, tiền tiết kiệm nhờ tủ bếp, tỉ lệ quay lại, xuất CSV |
| Hệ thống | Ngân sách mặc định, số khẩu phần tối đa, chế độ bảo trì, gửi thông báo, nhật ký thao tác |

### Backend
- Xác thực mật khẩu bằng **scrypt**, token phiên ngẫu nhiên có hạn dùng, phân quyền `user` / `admin`.
- Giới hạn đăng nhập sai, chống tạo trùng thực đơn bằng `requestId`, chế độ bảo trì.
- Lưu dữ liệu bền vững vào `backend/data/db.json` (ghi nguyên tử, tự sao lưu khi tệp hỏng).
- Kho dữ liệu mẫu: **52 món ăn Việt Nam** (50 món đã duyệt) và **17 nguyên liệu chuẩn**.

---

## Công nghệ

| Thành phần | Công nghệ | Phiên bản |
|---|---|---|
| Ngôn ngữ Android | Kotlin | 2.2.10 |
| Công cụ dựng | Android Gradle Plugin (kèm Gradle Wrapper của dự án) | 9.4.1 |
| Giao diện | Jetpack Compose, Material 3 | BOM 2026.02.01 |
| Điều hướng | Navigation Compose | 2.8.9 |
| Vòng đời, ViewModel | AndroidX Lifecycle | 2.11.0 |
| Gọi API | Retrofit + Gson converter | 2.11.0 |
| Mạng / log | OkHttp logging interceptor | 4.12.0 |
| Hiển thị ảnh | Coil Compose | 2.7.0 |
| SDK | minSdk 26 · targetSdk 36 · compileSdk 37 | |
| Backend | Node.js (≥ 20), Express | 5.2.x |
| Kiểm thử | JUnit 4 (Android), `node:test` (backend) | |
| Thiết kế | Figma (prototype tiếng Việt, 24 màn hình) | |

---

## Kiến trúc

```
┌────────────────────┐        ┌───────────────────────┐       ┌────────────────┐
│ Ứng dụng Android   │        │   REST API (Express)  │       │  Kho dữ liệu   │
│ Compose · MVVM     │─HTTP──▶│  xác thực · thực đơn  │──────▶│ backend/data/  │
│ Retrofit + OkHttp  │ JSON   │  mua sắm · quản trị   │       │ db.json        │
├────────────────────┤        │   cổng 3000           │       └────────────────┘
│ Bản web (cổng 8080)│─HTTP──▶│                       │
└────────────────────┘        └───────────────────────┘
```

Ứng dụng Android theo **MVVM**:

```
Compose UI  ──sự kiện──▶  ViewModel (StateFlow)  ──▶  Repository  ──▶  Retrofit/OkHttp  ──▶  API
                                                          │
                                                          └──▶ SessionManager · FavoritesStore · NotificationPrefsStore
```

Interceptor trong `ApiClient` tự gắn `Authorization: Bearer <token>`; khi gặp `401` hoặc tài khoản bị khóa (`403 ACCOUNT_LOCKED`) ứng dụng xóa phiên và đưa người dùng về màn đăng nhập.

---

## Cấu trúc thư mục

```
MealMate/
├── app/                              Ứng dụng Android
│   └── src/main/java/vn/edu/uth/mealmate/
│       ├── MainActivity.kt
│       ├── navigation/               Routes, NavHost, thanh tab dưới
│       ├── data/
│       │   ├── remote/               MealMateApi, ApiClient, ApiMappers, AdminDtos
│       │   ├── repository/           MealMateRepository, AdminRepository
│       │   ├── session/              SessionManager (token, vai trò)
│       │   ├── local/                FavoritesStore, NotificationPrefsStore
│       │   └── model/
│       ├── domain/                   ShoppingListBuilder, ShoppingGroups, MealTime
│       ├── notifications/            MealMateNotifier (3 kênh thông báo)
│       ├── ui/                       theme, components, screens/*
│       └── util/                     Định dạng tiền/ngày, ánh xạ ảnh món
├── backend/                          Server Node.js + Express
│   ├── src/
│   │   ├── server.js · app.js · config.js
│   │   ├── data/                     seed.js (52 món), store.js (lưu db.json)
│   │   ├── middleware/               requireAuth, requireAdmin, errorHandler
│   │   ├── routes/                   auth, me, recipes, mealPlans, admin, meta
│   │   ├── services/                 mealPlanner, shoppingListBuilder, adminStats
│   │   └── utils/
│   └── test/                         api, regression, services
├── web/                              Bản web (người dùng + quản trị)
├── web-admin/                        Bản nháp đầu tiên của trang quản trị (đã có bản đầy đủ trong web/)
├── docs/                             Tài liệu dự án (xem mục Tài liệu)
├── tools/                            import-meal-photos.mjs (nhập ảnh món vào app và web)
└── .github/pull_request_template.md  Mẫu Pull Request
```

---

## Bắt đầu nhanh

### Yêu cầu
- **Node.js 20+** và npm (backend, bản web).
- **Android Studio** bản mới, Android SDK 37, emulator hoặc điện thoại Android 8.0+.

### 1. Chạy backend
```bash
cd backend
npm install
npm run dev        # http://localhost:3000
```
Kiểm tra: mở <http://localhost:3000/api/health>, kết quả phải có `"status": "ok"`.

**Tài khoản quản trị mặc định:** `admin@mealmate.local` / `admin123`. Khi triển khai thật hãy đổi bằng biến môi trường `ADMIN_PASSWORD`.

Biến môi trường (tùy chọn):

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3000` | Cổng máy chủ |
| `ADMIN_PASSWORD` | `admin123` | Mật khẩu tài khoản quản trị mặc định |
| `TOKEN_TTL_HOURS` | `72` | Hạn dùng của token đăng nhập |
| `TIME_ZONE` | `Asia/Ho_Chi_Minh` | Múi giờ cho thống kê theo ngày |
| `CORS_ORIGIN` | `*` | Nguồn được phép gọi API từ trình duyệt |

### 2. Chạy ứng dụng Android
1. Bật backend như trên (ứng dụng lấy toàn bộ dữ liệu từ API).
2. Mở thư mục gốc bằng Android Studio → **Sync Project with Gradle Files** → **Build → Clean Project**.
3. Chọn emulator và bấm **Run**. Emulator gọi máy chủ qua địa chỉ `http://10.0.2.2:3000/api/` (mặc định, sinh vào `BuildConfig.API_BASE_URL`).

Dùng dòng lệnh:
```bash
./gradlew installDebug      # cài bản debug lên emulator đang mở
./gradlew test              # chạy kiểm thử đơn vị
```

**Điện thoại thật** (cùng Wi-Fi với máy chạy backend): truyền IP LAN của máy tính.
```bash
./gradlew installDebug -Pmealmate.apiBaseUrl=http://192.168.1.10:3000/api/
```
Trên Windows, nếu không kết nối được hãy cho phép Node.js đi qua Windows Firewall (cổng 3000).

> **Lưu ý:** không dùng `0.0.0.0` hay `localhost` làm địa chỉ gọi API trong ứng dụng. Emulator dùng `10.0.2.2`, điện thoại thật dùng IP LAN. Sau khi đổi địa chỉ hãy *Clean Project* và gỡ ứng dụng cũ khỏi thiết bị.

### 3. Chạy bản web (tùy chọn)
```bash
cd web
npm run setup      # cài thư viện cho backend (chỉ lần đầu)
npm start          # http://localhost:8080
```
Bản web mặc định chạy chung tiến trình với backend và dùng chung `backend/data/db.json`. **Không chạy đồng thời** `backend` và `web` ở chế độ mặc định vì hai tiến trình sẽ ghi đè dữ liệu của nhau. Muốn dùng cả web lẫn app Android cùng lúc, cho web chuyển tiếp API sang backend:
```bash
# Terminal 1
cd backend && npm run dev
# Terminal 2 (bash)
cd web && BACKEND_URL=http://localhost:3000 npm start
# Terminal 2 (PowerShell)
cd web; $env:BACKEND_URL="http://localhost:3000"; npm start
```
Chi tiết: [web/README.md](web/README.md).

---

## Màn hình ứng dụng

Thiết kế Figma có **24 màn hình**, tương ứng **19 màn hình** trong mã nguồn (màn Thống kê chi phí có 6 trạng thái: tuần, tháng, 3 tháng, năm, trống, đang tải).

| Nhóm | Mã | Màn hình | Tệp Kotlin (`ui/screens/...`) |
|---|---|---|---|
| Bắt đầu | S01 | Làm quen | `onboarding/OnboardingScreen` |
| | S02 | Đăng ký / Đăng nhập | `auth/RegisterScreen` |
| | S03 | Thiết lập sở thích | `setup/SetupScreen` |
| Trải nghiệm chính | S04 | Trang chủ | `home/HomeScreen` |
| | S05 | Tạo thực đơn | `plan/CreatePlanScreen` |
| | S06 | Đang tạo thực đơn | `plan/GeneratingScreen` |
| Bữa ăn | S07 | Thực đơn tuần | `mealplan/MealPlanScreen` |
| | S08 | Chi tiết món | `mealplan/MealDetailScreen` |
| | S09 | Mua sắm | `shopping/ShoppingScreen` |
| Tiện ích | S10 | Tủ bếp | `pantry/PantryScreen` |
| | S11 | Dinh dưỡng | `nutrition/NutritionScreen` |
| Thư viện | S12 | Yêu thích | `favorites/FavoritesScreen` |
| | S12b | Lịch sử | `history/HistoryScreen` |
| Thông báo | S13 | Thông báo | `notifications/NotificationsScreen` |
| | S14 | Cài đặt thông báo | `notifications/NotificationSettingsScreen` |
| | S13b | Mẫu thông báo màn hình khóa | `notifications/NotificationMockupScreen` |
| Thống kê | S15 | Chi phí (6 trạng thái) | `stats/CostStatsScreen` |
| Tài khoản | S16 | Cá nhân | `profile/ProfileScreen` |
| Hệ thống | – | Nguồn hình ảnh | `profile/ImageCreditsScreen` |
| Quản trị | – | 6 thẻ quản trị | `admin/*` |

<!--
Thêm ảnh chụp màn hình: đặt ảnh vào docs/design/app-screenshots/ rồi bỏ chú thích khối dưới đây.

| Trang chủ | Thực đơn tuần | Mua sắm |
|---|---|---|
| ![Trang chủ](docs/design/app-screenshots/home.png) | ![Thực đơn tuần](docs/design/app-screenshots/meal-plan.png) | ![Mua sắm](docs/design/app-screenshots/shopping.png) |
-->

Đối chiếu chi tiết giữa Figma và app: [docs/05-doi-chieu-ui.md](docs/05-doi-chieu-ui.md).

---

## API

Mọi API có tiền tố `/api`; dữ liệu JSON, tiền tính bằng đồng (số nguyên), ngày dạng `YYYY-MM-DD`. Các API cần đăng nhập nhận header `Authorization: Bearer <token>`.

| Nhóm | Phương thức và đường dẫn | Mô tả |
|---|---|---|
| Hệ thống | `GET /health`, `GET /meta` | Kiểm tra máy chủ; cấu hình công khai (số khẩu phần tối đa, bảo trì, ngân sách mặc định) |
| Xác thực | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Đăng ký, đăng nhập, đăng xuất, thông tin tài khoản |
| Người dùng | `PATCH /me/profile`, `GET /me/notifications` | Đổi tên, thông báo từ quản trị viên |
| Sở thích | `GET`, `PUT /me/preferences` | Số người, mục tiêu, khẩu vị, món tránh, ngân sách |
| Tủ bếp | `GET`, `POST /me/pantry`; `PATCH`, `DELETE /me/pantry/:id` | Quản lý nguyên liệu đang có |
| Món ăn | `GET /recipes`, `GET /recipes/:id` | Danh sách (lọc theo bữa, từ khóa, giá) và chi tiết |
| Thực đơn | `POST`, `GET /meal-plans`; `GET`, `DELETE /meal-plans/:id` | Tạo thực đơn 1–7 ngày, lịch sử |
| Mua sắm | `GET`, `POST /meal-plans/:id/shopping-list`; `PATCH`, `DELETE .../:itemId` | Danh sách mua sắm, đánh dấu đã mua |
| Quản trị | `/admin/dashboard/*`, `/admin/users`, `/admin/recipes`, `/admin/ingredients`, `/admin/reports/*`, `/admin/notifications`, `/admin/settings`, `/admin/audit-logs` | Chỉ vai trò `admin` |

Mã lỗi chính: `401 UNAUTHENTICATED`, `403 ACCOUNT_LOCKED`, `403 ADMIN_REQUIRED`, `429 RATE_LIMITED`, `503 MAINTENANCE`, `413 PAYLOAD_TOO_LARGE`.

Tài liệu đầy đủ: [backend/README.md](backend/README.md) và [docs/api-changes-v2.md](docs/api-changes-v2.md).

---

## Thuật toán tạo thực đơn

Hàm `generateWeeklyPlan` (`backend/src/services/mealPlanner.js`) dùng **heuristic tham lam**:

1. **Lọc món:** chỉ lấy món đã duyệt và không chứa nguyên liệu người dùng muốn tránh.
2. **Chia theo bữa, xoay vòng:** mỗi lần tạo cho ra bộ món khác nhau; món của thực đơn trước bị đẩy xuống cuối.
3. **Ưu tiên theo mục tiêu:** giảm cân (calo thấp trước), tăng cơ (calo cao trước), tiết kiệm (giá rẻ trước).
4. **Chọn món:** mỗi bữa lấy món ưu tiên nhất chưa dùng trong thực đơn.
5. **Bám ngân sách:** nếu tổng chi phí vượt ngân sách (`ngân sách tuần × số ngày / 7`), lần lượt đổi món đắt sang món rẻ hơn cùng bữa đến khi vừa ngân sách.

Danh sách mua sắm (`shoppingListBuilder`, có bản Kotlin tương ứng `ShoppingListBuilder` trong app với cùng quy tắc): gộp nhu cầu các bữa → gộp tủ bếp (quy đổi đơn vị) → chỉ giữ phần còn thiếu và tính tiền.

**Kết quả thực nghiệm** (2 người, 7 ngày = 28 bữa, kho 50 món đã duyệt):

| Mục tiêu | Chi phí (đồng) | Món khác nhau | kcal/ngày |
|---|---:|---:|---:|
| Cân bằng | 1.740.000 | 28/28 | 1.601 |
| Giảm cân | 1.536.000 | 28/28 | 1.434 |
| Tăng cơ | 1.812.000 | 28/28 | 1.661 |
| Tiết kiệm | 1.454.000 | 28/28 | 1.481 |

- Trừ nguyên liệu trong tủ bếp mặc định giúp giảm **7,7% – 10,1%** tiền mua sắm.
- Tạo một thực đơn 7 ngày mất khoảng **0,3 ms**.
- Với 2 người, chi phí thấp nhất có thể trên kho món hiện tại là 1.176.000 đồng (xem mục Hạn chế).

---

## Kiểm thử

```bash
cd backend && npm test      # 39 ca kiểm thử (node:test): API, hồi quy, thuật toán, mua sắm
./gradlew test              # 20 ca kiểm thử đơn vị Android
```

| Phạm vi | Số ca | Nội dung |
|---|---:|---|
| Backend – `api.test.js` | 13 | Đăng ký, đăng nhập, sở thích, tủ bếp, thực đơn, mua sắm, quản trị |
| Backend – `regression.test.js` | 11 | Khóa tài khoản, `requestId`, giới hạn đăng nhập sai, bảo trì, quy đổi đơn vị |
| Backend – `services.test.js` | 15 | `generateWeeklyPlan` (7), `buildShoppingList` (8) |
| Android | 20 | Định dạng tiền/ngày, chọn bữa, nhóm mua sắm, `ShoppingListBuilder` |

---

## Bảo mật

- Mật khẩu băm **scrypt** với muối 16 byte; so khớp bằng `timingSafeEqual`.
- Token phiên ngẫu nhiên 32 byte, hạn dùng mặc định 72 giờ.
- Sai quá 5 lần trong 15 phút: tạm khóa đăng nhập (mã 429).
- Phân quyền theo vai trò; khóa tài khoản có hiệu lực ngay với token cũ.
- Bản debug cho phép HTTP để chạy với máy chủ cục bộ; bản release chặn HTTP không mã hóa.
- **Khi triển khai thật:** đổi `ADMIN_PASSWORD`, dùng HTTPS và giới hạn `CORS_ORIGIN`.

---

## Hạn chế và hướng phát triển

**Hạn chế đã biết**
- Giá món mẫu chưa khớp ngân sách mặc định 700.000 đồng/tuần: thực đơn từ 2 người trở lên luôn vượt ngân sách mặc định.
- Chi phí thực đơn (theo giá món) và danh sách mua sắm (theo đơn giá nguyên liệu) là hai cách tính khác nhau.
- Dữ liệu lưu bằng tệp JSON, không phù hợp nhiều người dùng đồng thời.
- Nhà cung cấp AI đang ở mức giả lập (`mock`); thực đơn do thuật toán heuristic tạo.
- Món yêu thích lưu cục bộ trên thiết bị; thông báo chưa có lịch nhắc chạy nền.

**Hướng phát triển**
- Gợi ý thực đơn bằng mô hình ngôn ngữ thật, cá nhân hóa theo sức khỏe và lịch sử ăn uống.
- Chuyển sang SQLite/PostgreSQL (chỉ cần viết lại `backend/src/data/store.js`) và triển khai có HTTPS.
- Dùng WorkManager để đặt lịch nhắc bữa ăn, đi chợ, cảnh báo ngân sách.
- Đồng bộ món yêu thích và cài đặt giữa nhiều thiết bị; phát hành lên Google Play.

---

## Nhóm thực hiện

Giảng viên hướng dẫn: **ThS. Trương Quang Tuấn**

| Thành viên | Phụ trách | GitHub cá nhân |
|---|---|---|
| Phan Thị Thu Hương | Giao diện người dùng (Android – Jetpack Compose), thiết kế Figma, kết nối API Retrofit | [BaiTap_LTTBD-](https://github.com/thuhuongpt0312/BaiTap_LTTBD-) |
| Bạch Hoàng Huy | Giao diện quản trị (Android), báo cáo và slide, kiểm thử | [LTTBDD](https://github.com/huy11112345/LTTBDD) |
| Võ Văn Khương Thịnh | Backend Node.js + Express, thuật toán thực đơn, API quản trị, kiểm thử backend | [LTTBDD](https://github.com/VVKT0905/LTTBDD) |

Kho mã của nhóm: <https://github.com/thuhuongpt0312/MealMate_mobile_app>

---

## Quy trình làm việc

- Nhánh `main` luôn ở trạng thái chạy được; mỗi tính năng làm trên một nhánh riêng, gộp qua **Pull Request** (mẫu tại `.github/pull_request_template.md`).
- Nên chạy `npm test` (backend) và `./gradlew test` (Android) trước khi tạo Pull Request.
- Chi tiết: [docs/03-quy-trinh-nhom.md](docs/03-quy-trinh-nhom.md).

---

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [01 – Ý tưởng và phân tích](docs/01-y-tuong-phan-tich.md) | Đề tài, đối tượng, chức năng, dữ liệu |
| [02 – Danh sách màn hình](docs/02-danh-sach-man-hinh.md) | Các màn hình đã thiết kế và trạng thái cài đặt |
| [03 – Quy trình làm nhóm](docs/03-quy-trinh-nhom.md) | Chia việc, nhánh Git, quy tắc Pull Request |
| [04 – Cấu trúc code](docs/04-cau-truc-code.md) | Cây thư mục và công nghệ |
| [05 – Đối chiếu UI](docs/05-doi-chieu-ui.md) | Bảng đối chiếu Figma và ứng dụng thật |
| [API v2](docs/api-changes-v2.md) | Các thay đổi API |
| [Backend](backend/README.md) | Server Node.js, API cho app và quản trị |
| [Bản web](web/README.md) | Giao diện web người dùng và quản trị |
| [Prompt ảnh món ăn](docs/meal-image-prompts.md) | Bộ prompt tạo ảnh món ăn bằng AI |

---

## Nguồn hình ảnh và công cụ AI

- **Ảnh món ăn:** 52 ảnh được tạo bằng công cụ AI (Google Flow) theo bộ prompt trong [docs/meal-image-prompts.md](docs/meal-image-prompts.md), nhập vào dự án bằng `tools/import-meal-photos.mjs`. Sáu ảnh nền ở các màn hình mở đầu là ảnh miễn phí bản quyền; ảnh đại diện do nhóm tự tạo. Danh sách nguồn có trong màn hình **Nguồn hình ảnh** của ứng dụng.
- **Công cụ AI hỗ trợ:** nhóm dùng ChatGPT, Claude, Gemini và Google Antigravity để tra cứu, gợi ý mã nguồn, rà soát lỗi và soạn tài liệu. Mọi nội dung do công cụ đề xuất đều được thành viên đọc, kiểm tra và chạy thử trước khi đưa vào dự án.

---

Dự án phục vụ mục đích học tập tại Trường Đại học Giao thông vận tải TP. Hồ Chí Minh.
