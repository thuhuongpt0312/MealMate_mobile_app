# MealMate – Ứng dụng lập kế hoạch bữa ăn và danh sách mua sắm thông minh

![Android](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-2.2-7F52FF?logo=kotlin&logoColor=white)
![Jetpack Compose](https://img.shields.io/badge/Jetpack%20Compose-Material%203-4285F4?logo=jetpackcompose&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Gemini%20API-gemini--flash--latest-8E75B2?logo=googlegemini&logoColor=white)
![Tests](https://img.shields.io/badge/backend%20tests-94%2F94-2E7D5B)

Đồ án nhóm môn **Lập trình thiết bị di động** – Viện Công nghệ thông tin và Điện, Điện tử, Trường Đại học Giao thông vận tải TP. Hồ Chí Minh (UTH).

**MealMate** giúp các hộ gia đình, sinh viên và người đi làm trả lời ba câu hỏi hằng ngày: *hôm nay ăn gì, cần mua gì và chi bao nhiêu?* Hệ thống khép kín vòng lặp **lên thực đơn – đi chợ – cất tủ bếp – nấu ăn – theo dõi chi tiêu thật** bằng thuật toán tối ưu theo mâm cơm Việt kết hợp kiến trúc **harness AI** với Google Gemini.

> **Trải nghiệm bản Web Demo:** <https://te8dox.s.gy/mealmatetest>

Hệ thống gồm 4 phần dùng chung một bộ REST API:

| Thành phần | Thư mục | Mô tả |
|---|---|---|
| Ứng dụng Android | `app/` | Kotlin, Jetpack Compose, MVVM; giao diện người dùng, quản trị, quét hóa đơn, gợi ý bữa và trợ lý AI |
| Backend REST API | `backend/` | Node.js + Express 5; xác thực, bộ tối ưu thực đơn, vòng tủ bếp – đi chợ, harness AI (Gemini), API quản trị |
| Bản web (SPA) | `web/` | Giao diện người dùng và quản trị chạy trên trình duyệt (HTML/CSS/JS thuần), chụp/tải ảnh hóa đơn |
| Tài liệu | `docs/` | Phân tích, danh sách màn hình, quy trình nhóm, đối chiếu UI, thay đổi API |

---

## Mục lục
- [Tính năng](#tính-năng)
- [Công nghệ](#công-nghệ)
- [Kiến trúc hệ thống & Harness AI](#kiến-trúc-hệ-thống--harness-ai)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Màn hình ứng dụng & Thiết kế Figma](#màn-hình-ứng-dụng--thiết-kế-figma)
- [API & Mô hình dữ liệu](#api--mô-hình-dữ-liệu)
- [Bộ lên thực đơn & Kết quả thực nghiệm](#bộ-lên-thực-đơn--kết-quả-thực-nghiệm)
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
- **Tài khoản & hồ sơ:** làm quen (onboarding), đăng ký, đăng nhập, đăng xuất, đổi thông tin hồ sơ cá nhân.
- **Thiết lập sở thích & sức khỏe:** số người ăn, mục tiêu ăn uống (`cân bằng`, `giảm cân`, `tăng cơ`, `tiết kiệm`), ngân sách tuần (mặc định `900.000đ`), bữa nấu ở nhà (`mealSlots`), thời gian nấu tối đa (`maxMinutes`), gia vị cơ bản sẵn có (`hasBasicSeasonings`), khẩu vị, nguyên liệu cần tránh (lọc theo nhóm tránh loại nhầm, ví dụ tránh `"cá"` không loại `"cà chua"`), và tình trạng sức khỏe (`OBESITY`, `GOUT`, `LIVER`, `TODDLER`, `DIABETES`, `HYPERTENSION`); ước tính mức chi tối thiểu khả thi trước khi tạo thực đơn.
- **Thực đơn tuần theo mâm cơm Việt:** tạo thực đơn 1–7 ngày (chọn nhanh 3, 5, 7 ngày) theo đúng mâm cơm Việt (món một tô, hoặc món mặn + canh/rau + cơm); xem chi tiết món (ảnh, thời gian, giá/phần, calo, nguyên liệu theo khẩu phần, các bước nấu); **đổi món thay thế** theo từng ô bữa và **đánh dấu đã nấu** (tự động trừ nguyên liệu khỏi tủ bếp hoặc hoàn lại khi bỏ đánh dấu).
- **Gợi ý bữa từ tủ bếp ("Tối nay nấu gì?"):** gợi ý các mâm ăn ưu tiên nguyên liệu sắp hết hạn, cần mua ít nhất; chọn mâm là ghi thẳng vào thực đơn và đưa phần còn thiếu vào danh sách đi chợ.
- **Vòng khép kín Mua sắm – Tủ bếp:**
  - **Danh sách mua sắm:** chia theo lần đi chợ (`trips`: ngày 1 và ngày 4; đồ mua trong ngày như bánh mì, bún xếp đúng ngày nấu), làm tròn theo quy cách bán ngoài chợ (`buyStep`), hiển thị phần dùng/dư (`uses`, `leftover`), tự trừ đồ đã có trong tủ bếp; tick **"đã mua"** sẽ tự động đưa nguyên liệu vào tủ bếp kèm hạn dùng (bỏ tick thì lấy ra).
  - **Tủ bếp theo lô & hạn dùng:** quản lý nguyên liệu theo từng lô (lượng, hạn dùng, `daysLeft`, trạng thái `ok`/`soon`/`expired`, cấp đông, nguồn nhập từ tay/hóa đơn/ảnh/đi chợ); hỗ trợ **nhập nhanh bằng một dòng chữ** (ví dụ: `"2 kg gạo, 10 trứng, 1 bó rau muống"`).
- **Quét hóa đơn & ảnh đồ mua (Gemini AI):** chụp hoặc chọn ảnh hóa đơn siêu thị, đơn online hay túi đồ đi chợ → AI đọc ra bản nháp có cấu trúc → người dùng kiểm tra/chỉnh sửa → bấm **"Cất vào tủ"** để nhập tủ bếp, ghi nhận chi tiêu thật, giá quan sát và tự tick các món tương ứng trong danh sách đi chợ.
- **Trợ lý AI tiếng Việt:** trò chuyện tự nhiên (ví dụ: `"tuần này 3 người, bỏ bữa sáng, lên thực đơn rẻ thôi"`) để thay đổi tùy chọn, tạo/xem thực đơn, đổi món, gợi ý bữa theo sức khỏe, quản lý tủ bếp và danh sách đi chợ; trả về thẻ tương tác có nút bấm.
- **Thư viện, dinh dưỡng & thống kê chi phí:** lưu món yêu thích; xem lại, chọn lại hoặc xóa thực đơn cũ; theo dõi năng lượng & phân bổ dinh dưỡng theo ngày/bữa; thống kê chi phí dự kiến và **chi tiêu thật theo hóa đơn** (tuần, tháng, 3 tháng, năm) theo nhóm thực phẩm.
- **Thông báo:** danh sách thông báo từ quản trị viên và nhắc nhở (lọc theo loại), cài đặt nhắc bữa ăn, nhắc đi chợ, cảnh báo ngân sách, giờ yên lặng; 3 kênh thông báo trên Android.

### Quản trị viên
Đăng nhập bằng tài khoản vai trò `admin` (mặc định `admin@mealmate.local` / `admin123`), hệ thống tự chuyển vào giao diện quản trị gồm 6 thẻ:

| Thẻ | Chức năng |
|---|---|
| Tổng quan | Thẻ số liệu thời gian thực (người dùng, số admin, món, thực đơn, thực đơn vượt ngân sách), hoạt động 7 ngày gần nhất, món phổ biến |
| Món ăn | Tìm, lọc theo bữa/trạng thái; thêm, sửa, xóa; duyệt/ẩn (`draft`, `published`, `hidden`); giá & calo tự tính từ nguyên liệu |
| Nguyên liệu | Kho 76 nguyên liệu chuẩn: nhóm, đơn vị, đơn giá, quy cách bán (`buyStep`), dinh dưỡng, nhóm bảo quản, bí danh (`aliases`) |
| Người dùng | Danh sách phân trang, xem chi tiết/sở thích/số thực đơn, khóa/mở khóa tài khoản, cấp/hạ vai trò `admin` |
| Báo cáo | Chi phí theo nhóm thực phẩm, tiền tiết kiệm nhờ tủ bếp, tỉ lệ quay lại (1/7/30 ngày), xuất báo cáo CSV |
| Hệ thống | Cấu hình `maxServings`, `maintenanceMode`, `autoDeduplicate`, `warningDays`, `aiProvider`; gửi thông báo toàn hệ thống; xem nhật ký thao tác (`auditLogs`) |

### Backend
- Xác thực mật khẩu bằng **scrypt** + muối 16 byte, so khớp `timingSafeEqual`; token phiên 32 byte (mặc định 72 giờ), phân quyền `user` / `admin`.
- Chống brute-force (sai quá 5 lần/15 phút tạm khóa 429), giới hạn quét ảnh (30 ảnh/giờ), giới hạn chat trợ lý (40 tin/10 phút), `requestId` chống tạo trùng thực đơn, chế độ bảo trì, giữ nguyên khả năng xem thực đơn cũ khi món bị ẩn (`available: false`).
- Lưu dữ liệu bền vững vào `backend/data/db.json` bằng cơ chế ghi tạm rồi đổi tên nguyên tử (tự sao lưu khi tệp hỏng); khi chạy `node:test`, store chạy thuần trong bộ nhớ.
- Kho dữ liệu mẫu (`backend/src/data/seed.js`, `catalog.js`, `recipes.js`): **67 món ăn Việt Nam** (đều ở trạng thái đã duyệt, có đủ các bước nấu) và **76 nguyên liệu chuẩn** (16 đạm, 22 rau củ, 13 đồ khô, 14 gia vị, 7 trái cây, 3 sữa, 1 khác).

---

## Công nghệ

| Thành phần | Công nghệ | Phiên bản |
|---|---|---|
| Ngôn ngữ, công cụ dựng Android | Kotlin, Android Gradle Plugin (kèm Gradle Wrapper) | 2.2.10 · 9.4.1 |
| Giao diện Android | Jetpack Compose, Material 3, Navigation Compose, Coil | BOM 2026.02.01 · 2.8.9 · 2.7.0 |
| Vòng đời & gọi API (Android) | AndroidX Lifecycle, Retrofit + Gson, OkHttp | 2.11.0 · 2.11.0 · 4.12.0 |
| SDK Android | `minSdk 26` (Android 8.0) · `targetSdk 36` · `compileSdk 37` | – |
| Backend | Node.js, Express (chỉ phụ thuộc 1 thư viện ngoài là Express) | ≥ 20 · 5.2.x |
| AI trong ứng dụng | Google Gemini API (`gemini-flash-latest`) | REST `v1beta` |
| Bản web | HTML, CSS, JavaScript thuần (SPA), `web/server.js` (CSP headers) | – |
| Kiểm thử | JUnit 4 (Android), `node:test` (backend) | 4.13.2 · có sẵn |
| Thiết kế & quản lý mã | Figma (24 màn hình), Git, GitHub | – |

---

## Kiến trúc hệ thống & Harness AI

### Mô hình khách – chủ ba tầng
```
     Tầng giao diện                        Tầng dịch vụ                       Dữ liệu & dịch vụ ngoài
┌──────────────────────┐         ┌──────────────────────────────┐         ┌────────────────────────────┐
│  Ứng dụng Android    │         │   REST API – Express 5       │         │         Tệp db.json        │
│  Kotlin · Compose    │─HTTP───▶│ • Xác thực, phân quyền       │────────▶│ người dùng, tủ bếp, món ăn │
│  MVVM · Retrofit     │  JSON   │ • Bộ lên thực đơn (tối ưu)   │         │ thực đơn, lần mua, giá thật│
├──────────────────────┤         │ • Mua sắm, tủ bếp, hạn dùng  │         ├────────────────────────────┤
│   Bản web (SPA)      │─HTTP───▶│ • Quét hóa đơn (harness AI)  │─HTTPS──▶│     Google Gemini API      │
│  JS thuần · cổng 8080│         │ • Trợ lý AI (công cụ REST)   │         │    gemini-flash-latest     │
└──────────────────────┘         │ • Quản trị, báo cáo, nhật ký │         │ khóa API chỉ nằm ở máy chủ │
                                 └──────────────────────────────┘         └────────────────────────────┘
```

### Nguyên tắc thiết kế Harness: *"AI là bộ não, ứng dụng là harness"*
Ứng dụng không gọi thẳng AI; mọi yêu cầu đi qua backend để bảo mật khóa API và kiểm soát mô hình bằng 3 kỹ thuật:
1. **Đầu ra có cấu trúc (Structured Output):** khai báo khuôn JSON khi đọc ảnh hóa đơn (loại ảnh, cửa hàng, ngày, tổng tiền, danh sách dòng hàng kèm tên, lượng, đơn vị, thành tiền, cờ thực phẩm).
2. **Gọi hàm (Function Calling):** trợ lý AI dùng danh sách công cụ (`assistantTools.js`), mỗi công cụ gọi lại chính REST API bằng token của người dùng nên không bao giờ vượt quyền; giới hạn tối đa 12 bước gọi mô hình/tin nhắn.
3. **Con người xác nhận (Human-in-the-loop):** kết quả AI chỉ là bản nháp (giữ 2 giờ); người dùng xem lại/chỉnh sửa rồi mới xác nhận lưu vào tủ bếp, và các thao tác xóa không hoàn tác được bắt buộc hỏi xác nhận.

> Mọi con số về giá, lượng, hạn dùng, dinh dưỡng và ngân sách đều do mã nguồn tính từ danh mục nguyên liệu. Tên hàng hóa AI đã phân loại được lưu thành **bí danh (`aliases`)** để các lần quét sau khớp trực tiếp không cần gọi lại AI. Khi không cấu hình `GEMINI_API_KEY`, các tính năng AI tự tắt và toàn bộ chức năng còn lại vẫn hoạt động bình thường.

### Kiến trúc MVVM trên Android
```
Compose UI (Screens) ──sự kiện──▶ ViewModel (StateFlow) ──▶ MealMateRepository / AdminRepository ──▶ ApiClient (Retrofit/OkHttp) ──▶ Backend REST API
                                                                      │
                                                                      └──▶ SessionManager · FavoritesStore · NotificationPrefsStore
```
Interceptor trong `ApiClient` tự gắn `Authorization: Bearer <token>`; khi nhận `401` hoặc `403 ACCOUNT_LOCKED`, ứng dụng tự xóa phiên và đưa người dùng về màn Đăng nhập kèm lý do.

---

## Cấu trúc thư mục

```
MealMate/
├── app/                              Ứng dụng Android (Kotlin, Jetpack Compose, MVVM)
│   └── src/main/java/vn/edu/uth/mealmate/
│       ├── MainActivity.kt
│       ├── navigation/               Routes, MealMateApp (NavHost + thanh tab dưới)
│       ├── data/
│       │   ├── remote/               MealMateApi, AssistantApi, ScanApi, SuggestApi, ApiClient, ApiMappers, AdminDtos
│       │   ├── repository/           MealMateRepository, AdminRepository
│       │   ├── session/              SessionManager (token, vai trò)
│       │   ├── local/                FavoritesStore, NotificationPrefsStore
│       │   └── model/
│       ├── domain/                   ShoppingListBuilder, ShoppingGroups, MealTime
│       ├── notifications/            MealMateNotifier (3 kênh thông báo)
│       ├── ui/                       theme, components, screens/{onboarding,auth,setup,home,plan,mealplan,shopping,pantry,nutrition,favorites,history,notifications,stats,profile,scan,assistant,admin}
│       └── util/                     Dates, Format, MealImages, MealPhotos
├── backend/                          Server Node.js + Express 5
│   ├── .env.example                  Mẫu biến môi trường (PORT, GEMINI_API_KEY, ...)
│   ├── src/
│   │   ├── server.js · app.js · config.js
│   │   ├── data/                     catalog.js (76 nguyên liệu), recipes.js (67 món), seed.js, store.js (db.json)
│   │   ├── middleware/               requireAuth, requireAdmin, errorHandler
│   │   ├── routes/                   auth, me, recipes, ingredients, mealPlans, assistant, admin, meta, health
│   │   ├── services/                 mealPlanner, planService, recipeView, pantryService, pantryText,
│   │   │                             purchaseScan, ingredientResolver, gemini, assistant, assistantTools,
│   │   │                             adminStats, shoppingListBuilder, health
│   │   └── utils/
│   └── test/                         api, flow, services, regression, scan, assistant, health, suggest
├── web/                              Bản web SPA (người dùng + quản trị + quét hóa đơn + trợ lý AI)
│   ├── server.js                     Phục vụ tĩnh + CSP headers (nhúng backend hoặc proxy qua BACKEND_URL)
│   └── public/js/                    app, api, state, data, ui, util, assistant, scan, pantryQuick, mealPhotos, pages/*, admin/*
├── web-admin/                        Bản nháp đầu tiên của trang quản trị (bản đầy đủ nằm trong web/)
├── docs/                             Tài liệu phân tích, thiết kế, đối chiếu UI, API v2
├── tools/                            import-meal-photos.mjs (nhập ảnh món ăn vào app và web)
└── .github/pull_request_template.md  Mẫu Pull Request
```

---

## Bắt đầu nhanh

### Yêu cầu
- **Node.js 20+** (20.12+) và `npm` (cho backend và bản web).
- **Android Studio** bản mới, Android SDK 37, emulator hoặc điện thoại Android 8.0+.
- *(Tùy chọn)* Khóa **Google Gemini API** lấy từ Google AI Studio nếu muốn bật quét hóa đơn và trợ lý AI.

### 1. Chạy backend
```bash
git clone https://github.com/thuhuongpt0312/MealMate_mobile_app.git
cd MealMate_mobile_app/backend
npm install
cp .env.example .env    # tùy chọn: điền GEMINI_API_KEY=<khoa-api> để bật AI
npm run dev             # khởi động tại http://localhost:3000
```
Kiểm tra: mở <http://localhost:3000/api/health>, kết quả trả về `"status": "ok"`.

**Tài khoản quản trị mặc định:** `admin@mealmate.local` / `admin123` (đổi bằng biến `ADMIN_PASSWORD` khi triển khai thật).

Biến môi trường (`backend/.env` hoặc môi trường hệ thống):

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3000` | Cổng máy chủ |
| `ADMIN_PASSWORD` | `admin123` | Mật khẩu tài khoản quản trị mặc định |
| `TOKEN_TTL_HOURS` | `72` | Thời gian sống của token đăng nhập (giờ) |
| `TIME_ZONE` | `Asia/Ho_Chi_Minh` | Múi giờ cho thống kê theo ngày |
| `CORS_ORIGIN` | `*` | Nguồn được phép gọi API từ trình duyệt |
| `GEMINI_API_KEY` | *(trống)* | Khóa Gemini API; để trống sẽ tự tắt các tính năng AI |
| `GEMINI_MODEL` | `gemini-flash-latest` | Tên mô hình Gemini sử dụng |
| `GEMINI_THINKING_LEVEL` | `low` | Mức suy luận (`low`, `medium`, `high`) |

### 2. Chạy ứng dụng Android
1. Bật backend như bước trên.
2. Mở thư mục gốc bằng Android Studio → **Sync Project with Gradle Files** → **Build → Clean Project**.
3. Chọn emulator (Android 8.0+) và bấm **Run**. Emulator gọi máy chủ qua địa chỉ mặc định `http://10.0.2.2:3000/api/` (sinh vào `BuildConfig.API_BASE_URL`).

Dùng dòng lệnh:
```bash
./gradlew installDebug      # cài bản debug lên emulator đang mở
./gradlew test              # chạy kiểm thử đơn vị Android
```

**Điện thoại thật** (cùng Wi-Fi với máy chạy backend): truyền địa chỉ IP LAN của máy tính:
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

## Màn hình ứng dụng & Thiết kế Figma

Bản thiết kế Figma gồm bộ prototype tiếng Việt **24 màn hình** theo luồng `Làm quen → Lên món → Mua sắm → Thống kê`, sử dụng bảng màu nhẹ nhàng: nền kem `#FBF8F1`, xanh lá `#3A7D5C` làm chủ đạo, cam `#E8892B` cho điểm nhấn và cảnh báo. Trong mã nguồn Android có 19 màn hình chính (Thống kê chi phí gộp 6 trạng thái) cùng các màn hình mở rộng (`ScanScreen`, `AssistantScreen`, `SuggestionsSheet`, `AdminScreen`).

| Nhóm | Mã | Màn hình | Tệp Kotlin (`ui/screens/...`) |
|---|---|---|---|
| Bắt đầu | S01 | Làm quen | `onboarding/OnboardingScreen` |
| | S02 | Đăng ký / Đăng nhập | `auth/RegisterScreen` |
| | S03 | Thiết lập sở thích & sức khỏe | `setup/SetupScreen` |
| Trải nghiệm chính | S04 | Trang chủ & gợi ý bữa | `home/HomeScreen`, `home/SuggestionsSheet` |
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
| AI & mở rộng | – | Quét hóa đơn, Trợ lý AI | `scan/ScanScreen`, `assistant/AssistantScreen` |
| Quản trị | – | 6 thẻ quản trị | `admin/*` |

Đối chiếu chi tiết giữa Figma và app: [docs/05-doi-chieu-ui.md](docs/05-doi-chieu-ui.md).

---

## API & Mô hình dữ liệu

### Các tập dữ liệu (`backend/data/db.json`)
| Tập dữ liệu | Nội dung |
|---|---|
| `users`, `sessions` | Tài khoản (email, mật khẩu đã băm scrypt, vai trò, trạng thái) và phiên đăng nhập |
| `preferences` | Số người, mục tiêu, ngân sách tuần (mặc định `900.000đ`), bữa nấu ở nhà, thời gian nấu, khẩu vị, món tránh, sức khỏe |
| `ingredients` | 76 nguyên liệu chuẩn: nhóm, đơn vị, đơn giá, quy cách bán, dinh dưỡng, nhóm bảo quản, bí danh; nguyên liệu AI tạo ở trạng thái chờ duyệt |
| `recipes` | 67 món ăn Việt: vai trò trong mâm, bữa phù hợp, nguyên liệu theo khẩu phần, cách nấu (giá và dinh dưỡng tính từ nguyên liệu) |
| `pantry` | Tủ bếp theo lô: lượng, hạn dùng, cấp đông, nguồn (`manual`, `receipt`, `photo`, `shopping`…) |
| `mealPlans`, `shoppingLists` | Thực đơn theo `ngày × bữa` (mỗi ô một mâm), trạng thái đã nấu; danh sách mua sắm theo lần đi chợ |
| `purchases`, `priceObservations` | Các lần mua thật từ hóa đơn và đơn giá quan sát được của từng nguyên liệu |
| `settings`, `notifications`, `auditLogs` | Cài đặt hệ thống, thông báo, nhật ký thao tác quản trị |

### Danh sách API chính
Mọi API có tiền tố `/api`, dữ liệu JSON, tiền tính bằng đồng (số nguyên), ngày dạng `YYYY-MM-DD`. Các API cần đăng nhập gửi kèm header `Authorization: Bearer <token>`.

| Nhóm | Đường dẫn chính | Mô tả |
|---|---|---|
| Hệ thống & dữ liệu chung | `GET /health`, `GET /meta`, `GET /recipes`, `GET /recipes/:id`, `GET /ingredients` | Kiểm tra server; cấu hình công khai; danh sách món ăn & nguyên liệu chuẩn |
| Xác thực | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Đăng ký, đăng nhập, đăng xuất, thông tin tài khoản |
| Tùy chọn & sức khỏe | `PATCH /me/profile`, `GET/PUT /me/preferences`, `GET /me/health-conditions`, `GET /me/plan-estimate` | Hồ sơ, sở thích, tình trạng sức khỏe, ước tính ngân sách tối thiểu |
| Thực đơn | `POST/GET /meal-plans`, `GET/DELETE /meal-plans/:id`, `GET .../slots/:slot/alternatives`, `PUT .../slots/:slot`, `PUT .../cooked`, `POST /meal-plans/choose` | Lên thực đơn 1–7 ngày theo mâm, lịch sử, gợi ý & đổi món, đánh dấu đã nấu |
| Gợi ý bữa | `POST /me/meal-suggestions` | Gợi ý các mâm ăn từ tủ bếp hiện tại kèm nhãn và cảnh báo |
| Mua sắm | `GET/POST /meal-plans/:id/shopping-list`, `POST .../rebuild`, `PATCH/DELETE .../:itemId` | Danh sách đi chợ theo đợt, tính lại phần chưa mua, tick đã mua (tự nhập tủ) |
| Tủ bếp | `GET/POST /me/pantry`, `POST /me/pantry/quick`, `PATCH/DELETE /me/pantry/:id` | Quản lý theo lô & hạn dùng; nhập nhanh bằng văn bản tự nhiên |
| Quét hóa đơn & chi tiêu | `POST /me/pantry/scan`, `POST /me/pantry/scan/:id/commit`, `GET /me/purchases` | Đọc ảnh hóa đơn thành bản nháp; xác nhận cất tủ; lịch sử chi tiêu thật |
| Trợ lý AI | `GET /assistant/status`, `POST /assistant/chat`, `POST /assistant/actions/:actionId`, `DELETE /assistant/conversations/:id` | Trò chuyện tiếng Việt với 25+ công cụ, stream NDJSON, thẻ hành động |
| Quản trị (`/admin/*`) | `/dashboard/*`, `/users`, `/recipes`, `/ingredients`, `/meal-plans`, `/reports/*`, `/notifications`, `/settings`, `/audit-logs` | Chỉ vai trò `admin`: thống kê, CRUD danh mục, khóa tài khoản, xuất CSV, nhật ký |

Mã lỗi chính: `401 UNAUTHENTICATED`, `403 ACCOUNT_LOCKED`, `403 ADMIN_REQUIRED`, `409 CONFLICT`, `413 PAYLOAD_TOO_LARGE`, `429 RATE_LIMITED`, `503 MAINTENANCE`.

Tài liệu chi tiết hơn: [backend/README.md](backend/README.md) và [docs/api-changes-v2.md](docs/api-changes-v2.md).

---

## Bộ lên thực đơn & Kết quả thực nghiệm

### Cách hoạt động (`backend/src/services/mealPlanner.js`)
1. **Chuẩn bị & lọc ràng buộc:** tính giá, kcal, đạm, rau của từng món từ danh mục nguyên liệu chuẩn; lọc món tránh theo nhóm (`AVOID_PHRASES`), tình trạng sức khỏe và giới hạn thời gian nấu; ghép mâm cơm trưa/tối (`ONE_DISH` hoặc `MAIN` + `SOUP`/`VEG` + `RICE`).
2. **Kiểm tra ngân sách tối thiểu:** ước tính mức chi tối thiểu khả thi; nếu ngân sách quá thấp thì trả cảnh báo `BUDGET_TOO_LOW` kèm mức tối thiểu thay vì ép cả tuần ăn một món.
3. **Mô phỏng đi chợ (`simulate`) & tìm kiếm cục bộ:**
   - Mô phỏng đi chợ ngày 1 và ngày 4 (đồ tươi mua trong ngày), dùng nguyên liệu trong tủ theo lô sắp hết hạn trước, làm tròn theo `buyStep`, tính phần dư dùng tiếp và phạt nặng đồ quá hạn bị hỏng.
   - Dựng lời giải ban đầu tham lam (chọn mâm tốt nhất trong 30 ứng viên mỗi ô), sau đó chạy khoảng **700 vòng tìm kiếm cục bộ** (30% hoán đổi 2 ngày, 70% thay 1 ô trong 60 ứng viên tốt). Thời gian chạy khoảng **0,1 giây**, dùng seed ngẫu nhiên cố định để tái lập kết quả.
4. **Gợi ý một bữa (`suggestMeals`):** mô phỏng từng mâm với tủ bếp hiện tại (~9 ms), cộng điểm nếu phải đi chợ và trừ điểm "giải cứu" (14, 12, 9, 5) cho đồ còn 0, 1, 2, 3 ngày hạn.

### Số liệu thực nghiệm (kho 67 món, 76 nguyên liệu; 2 người, 7 ngày, 3 bữa)

**Theo mục tiêu ăn uống** (tủ bếp trống có gia vị cơ bản, không giới hạn ngân sách):

| Mục tiêu | Tiền đi chợ (đồng) | Chi phí thực (đồng) | kcal/người/ngày (mục tiêu) | Đạm (g/ngày) | Số món |
|---|---:|---:|---:|---:|---:|
| Cân bằng | 915.400 | 781.400 | 1.833 (1.800) | 91 | 29 |
| Giảm cân | 926.150 | 775.270 | 1.492 (1.440) | 82 | 27 |
| Tăng cơ | 926.900 | 793.100 | 2.190 (2.250) | 103 | 31 |
| Tiết kiệm | 840.650 | 720.410 | 1.917 (1.800) | 93 | 31 |

*Năng lượng bám sát mục tiêu (lệch từ −2,7% đến +6,5%); chế độ "tiết kiệm" có chi phí thực thấp hơn cân bằng 7,8%; toàn bộ 21 bữa sử dụng 27–31 món không lặp lại, gom vào 2 lần đi chợ.*

**Ảnh hưởng của ngân sách, số bữa và tủ bếp** (mục tiêu cân bằng, 2 người, 7 ngày):

| Trường hợp | Tiền đi chợ (đồng) | Chi phí thực (đồng) | Ghi chú |
|---|---:|---:|---|
| Không giới hạn / 1.200.000 / 900.000 | 915.400 | 781.400 | Đạt ngân sách, không lặp món |
| Ngân sách 700.000 hoặc 500.000 | 848.150 | 698.310 | Trả `BUDGET_TOO_LOW` (tối thiểu ước tính 709.410đ); lặp 1 món |
| Chỉ nấu trưa & tối (14 bữa) | 609.150 | 525.660 | 22 món (giảm 33% tiền đi chợ) |
| Chỉ nấu bữa tối (7 bữa) | 268.150 | 232.910 | 11 món (giảm 71% tiền đi chợ) |
| Tủ bếp có sẵn đồ (gạo, trứng, thịt xay còn 2 ngày, rau…) | 1.004.000 | – | Giảm **14,3%** so với tủ trống hoàn toàn (`1.171.400đ`); mục tiêu tiết kiệm giảm **13,7%** |

**Quét hóa đơn thực tế với Gemini:** trên hóa đơn siêu thị mẫu (8 dòng thực phẩm, 1 nước rửa chén, 1 dòng khuyến mãi), mô hình đọc đúng cả 8 dòng thực phẩm (kể cả hàng cân ký như `0,352 kg` thịt heo xay), tự loại nước rửa chén và dòng giảm giá; tên mới như măng tây, đậu hũ non được tạo thành nguyên liệu mới chờ duyệt; thời gian xử lý ~10 giây/ảnh.

---

## Kiểm thử

```bash
cd backend && npm test      # 94 ca kiểm thử (node:test) trên 8 tệp kiểm thử (báo cáo ghi nhận 75 ca nền tảng)
./gradlew test              # 20 ca kiểm thử đơn vị Android (JUnit)
```

| Phạm vi | Nội dung chính |
|---|---|
| `api.test.js` | Đăng ký, đăng nhập, tùy chọn, tủ bếp, thực đơn, danh sách mua, quyền xem, quản trị |
| `flow.test.js` | Ước tính ngân sách, mâm theo bữa, vòng đi chợ → tủ bếp → đã nấu, đổi món |
| `services.test.js` | Mâm cơm, không lặp món, lọc món tránh, bám calo/ngân sách, quy cách mua, gợi ý bữa giải cứu đồ sắp hỏng |
| `regression.test.js` | Khóa tài khoản, `requestId`, dữ liệu lạ, payload quá lớn, rate limit, bảo trì, `autoDeduplicate` |
| `scan.test.js` | Khớp danh mục, AI phân loại tên lạ, cất tủ/chi tiêu thật/tick đi chợ, bí danh đã học, chặn ảnh lỗi |
| `assistant.test.js` | Một câu nhiều thao tác, nhớ hội thoại riêng, phân quyền, xác nhận xóa, thẻ gợi ý & hỏi sức khỏe |
| `health.test.js` & `suggest.test.js` | Kiểm tra endpoint sức khỏe, gợi ý bữa 3 phương án kèm nhãn & cảnh báo |
| Android (JUnit – 20 ca) | Định dạng tiền/ngày, chọn bữa theo giờ, nhóm mua sắm, trừ tủ bếp có quy đổi kg–g |

Các ca kiểm thử backend liên quan đến AI dùng mô hình giả lập trả kết quả cố định nên chạy kiểm tra toàn bộ harness mà không cần mạng. Luồng quét hóa đơn trên bản web cũng đã được kiểm thử tự động trên trình duyệt Edge (không phát sinh lỗi JavaScript).

---

## Bảo mật

- Mật khẩu băm **scrypt** với muối 16 byte; so khớp bằng `timingSafeEqual`.
- Token phiên ngẫu nhiên 32 byte, hạn dùng mặc định 72 giờ.
- Giới hạn tần suất: sai mật khẩu quá 5 lần trong 15 phút tạm khóa đăng nhập (`429`); quét ảnh tối đa 30 lần/giờ; trợ lý AI tối đa 40 tin/10 phút.
- Phân quyền theo vai trò; khóa tài khoản có hiệu lực ngay với token cũ (`403 ACCOUNT_LOCKED`).
- `GEMINI_API_KEY` chỉ lưu tại `backend/.env` phía máy chủ (đã nằm trong `.gitignore`), không lộ ra ứng dụng Android hay trình duyệt.
- Bản debug Android cho phép HTTP để chạy cục bộ; bản release chặn HTTP không mã hóa; `web/server.js` gửi kèm header bảo mật (CSP, `nosniff`, chặn nhúng iframe).
- **Khi triển khai thật:** đổi `ADMIN_PASSWORD`, dùng HTTPS và giới hạn `CORS_ORIGIN`.

---

## Hạn chế và hướng phát triển

**Hạn chế hiện tại**
- Tính năng quét hóa đơn và trợ lý AI cần kết nối mạng và khóa `GEMINI_API_KEY`; kết quả đọc ảnh có thể khác nhau giữa các lần chạy (nên bắt buộc có bước người dùng xác nhận).
- Chưa có màn hình quản trị riêng để duyệt các nguyên liệu mới do AI tạo từ hóa đơn; giá thật ghi nhận từ hóa đơn hiện mới áp dụng cho nguyên liệu do AI tạo.
- Dữ liệu lưu bằng tệp `db.json`, chưa phù hợp với lượng lớn người dùng truy cập đồng thời cao; kho 67 món ăn hiện là dữ liệu mẫu tĩnh.
- Thông báo chưa có lịch nhắc chạy nền tự động trên thiết bị; món yêu thích và cài đặt thông báo cục bộ chưa đồng bộ qua API.

**Hướng phát triển**
- Cho AI gợi ý công thức nấu ăn mới từ nguyên liệu có sẵn trong tủ bếp (quản trị viên duyệt trước khi phát hành) và bổ sung giao diện duyệt nguyên liệu mới từ AI.
- Cập nhật giá nguyên liệu theo khu vực dựa trên dữ liệu giá thật thu thập từ hóa đơn của người dùng.
- Dùng `WorkManager` trên Android để nhắc thực phẩm sắp hết hạn và nhắc giờ đi chợ chạy nền.
- Chuyển kho dữ liệu sang SQLite hoặc PostgreSQL (chỉ cần thay `backend/src/data/store.js`), triển khai backend có HTTPS công khai và phát hành ứng dụng lên Google Play.

---

## Nhóm thực hiện

Giảng viên hướng dẫn: **ThS. Trương Quang Tuấn**

| Thành viên | MSSV | Phụ trách | GitHub cá nhân |
|---|---|---|---|
| Phan Thị Thu Hương | 067306005888 | Giao diện người dùng (Android – Jetpack Compose), thiết kế Figma, kết nối API Retrofit, làm báo cáo | [BaiTap_LTTBD-](https://github.com/thuhuongpt0312/BaiTap_LTTBD-) |
| Bạch Hoàng Huy | 077206010374 | Giao diện quản trị (Android – 6 phân hệ), báo cáo và slide, kiểm thử | [LTTBDD](https://github.com/huy11112345/LTTBDD) |
| Võ Văn Khương Thịnh | 049206001215 | Backend Node.js + Express, bộ tối ưu thực đơn, vòng mua sắm – tủ bếp, harness AI, API quản trị, kiểm thử backend | [LTTBDD](https://github.com/VVKT0905/LTTBDD) |

Kho mã của nhóm: <https://github.com/thuhuongpt0312/MealMate_mobile_app>

---

## Quy trình làm việc

- Nhánh `main` luôn ở trạng thái chạy được; mỗi tính năng làm trên một nhánh riêng, gộp qua **Pull Request** (mẫu tại `.github/pull_request_template.md`).
- Chạy `npm test` (backend) và `./gradlew test` (Android) trước khi tạo Pull Request.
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
| [API v2](docs/api-changes-v2.md) | Các thay đổi hợp đồng API |
| [Backend](backend/README.md) | Chi tiết server Node.js, API app, trợ lý AI và quản trị |
| [Bản web](web/README.md) | Giao diện web người dùng và quản trị |
| [Prompt ảnh món ăn](docs/meal-image-prompts.md) | Bộ prompt tạo ảnh món ăn bằng AI |

---

## Nguồn hình ảnh và công cụ AI

- **Ảnh món ăn & giao diện:** ảnh món ăn minh họa được tạo bằng công cụ AI (Google Flow) theo bộ prompt trong [docs/meal-image-prompts.md](docs/meal-image-prompts.md) và nhập vào dự án qua `tools/import-meal-photos.mjs`. Sáu ảnh nền ở các màn hình mở đầu là ảnh miễn phí bản quyền; ảnh đại diện do nhóm tự tạo. Danh sách nguồn đầy đủ có trong màn hình **Nguồn hình ảnh** của ứng dụng.
- **Công cụ AI hỗ trợ:** nhóm sử dụng ChatGPT, Claude, Gemini và Google Antigravity để hỗ trợ tra cứu, gợi ý mã nguồn, rà soát lỗi, tạo ảnh minh họa và soạn thảo tài liệu. Mọi nội dung do công cụ đề xuất đều được thành viên đọc hiểu, kiểm tra và chạy thử trước khi đưa vào sản phẩm.

---

Dự án phục vụ mục đích học tập tại Trường Đại học Giao thông vận tải TP. Hồ Chí Minh (UTH).
