# MealMate Backend

REST API cho app Android MealMate và trang quản trị (admin dashboard).
Viết bằng **Node.js + Express 5**. Dữ liệu lưu trong `backend/data/db.json` (ghi an toàn qua file tạm; file hỏng được sao lưu thành `db.corrupt-*.json`). Khi chạy test (`NODE_TEST_CONTEXT`) dữ liệu chỉ nằm trong RAM.

## Chạy
Cần Node.js 20.12 trở lên. Cấu hình đọc từ biến môi trường hoặc file `backend/.env` (chép từ `.env.example`).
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
- Trợ lý AI cần `GEMINI_API_KEY` trong `backend/.env` (đã gitignore). Không có khóa thì trợ lý tự tắt, phần còn lại của app vẫn chạy bình thường.

## Cấu trúc
```
backend/
├── src/
│   ├── server.js            Khởi động server, tạo tài khoản admin mặc định
│   ├── app.js               Gắn middleware và các route
│   ├── config.js            Đọc biến môi trường
│   ├── data/catalog.js      Danh mục nguyên liệu chuẩn: giá chợ, quy cách mua, hạn dùng, dinh dưỡng
│   ├── data/recipes.js      ~67 công thức Việt: vai trò trong mâm, lượng/phần theo mã nguyên liệu, cách nấu
│   ├── data/seed.js         Tùy chọn mặc định, gom dữ liệu khởi tạo
│   ├── data/store.js        Kho dữ liệu JSON (`schemaVersion` – bản cũ tự nâng cấp, giữ người dùng/thực đơn/tủ bếp)
│   ├── middleware/          requireAuth, requireAdmin, xử lý lỗi
│   ├── routes/              auth, me, recipes, ingredients, mealPlans, admin
│   ├── services/            mealPlanner (bộ tối ưu thực đơn), planService (đổi món, đã nấu, đồng bộ tủ bếp),
│   │                        recipeView (tính giá/dinh dưỡng món từ danh mục), adminStats, shoppingListBuilder (cũ)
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
| GET / PUT | `/api/me/preferences` | S03, S16 | `{ servings, goal, weeklyBudget, tastes[], avoid[], mealSlots[], maxMinutes, hasBasicSeasonings, healthConditions[] }` (servings ≤ `maxServings`; `maxMinutes` 10–240 hoặc `null`; `healthConditions` ⊂ `OBESITY, GOUT, LIVER, TODDLER, DIABETES, HYPERTENSION` – lọc món cho cả mâm) |
| GET | `/api/me/health-conditions` | – | Danh sách tình trạng sức khỏe hỗ trợ kèm lời khuyên chế biến |
| POST | `/api/me/meal-suggestions` | – | Gợi ý 1 bữa (không lưu): `{ slot, servings?, date?, healthConditions?, avoid?, limit? }` → `{ items: [{ dishes, recipes, cost, kcal, protein, fat, minutes }], advice[], disclaimer? }` |
| GET | `/api/me/plan-estimate?days=&servings=` | S03, S05 | Chạy bộ lên thực đơn để ước tính: `{ minimum, comfortable, perPersonDay, suggestedWeeklyBudget }` |
| GET / POST | `/api/me/pantry` | S10 | Tủ bếp, sắp theo hạn dùng, kèm `daysLeft`, `status` (`ok` · `soon` · `expired`). POST `{ name, amount, unit, expiresOn? }` – không nhập hạn thì tự tính theo loại thực phẩm; trùng tên + đơn vị + hạn thì cộng dồn (200 `merged: true`) |
| PATCH / DELETE | `/api/me/pantry/:id` | S10 | Sửa / xóa nguyên liệu trong tủ |
| GET | `/api/recipes?slot=&q=&maxPrice=` | | Món đã duyệt; `slot` = `BREAKFAST` `LUNCH` `DINNER` `SNACK` |
| GET | `/api/recipes/:id` | S08 | Chi tiết món kèm `role`, `slots`, `tags`, `steps[]`, `nutrition { kcal, protein, carb, fat, vegGrams }`; món đã ẩn/xóa nằm trong thực đơn của người gọi vẫn trả về với `available: false` |
| GET | `/api/ingredients` | S10 | Danh mục nguyên liệu chuẩn (tên, đơn vị, giá tham khảo, dinh dưỡng, tên gọi khác) |
| POST | `/api/meal-plans` | S05–S07 | `{ startDate?, servings?, days?, requestId?, mealSlots? }` → thực đơn `days` ngày (1–7; `mealSlots` = chỉ lên các bữa này), kèm danh sách mua sắm đã trừ tủ bếp. Cùng `requestId` trả lại thực đơn cũ (200). 503 khi bảo trì |
| DELETE | `/api/meal-plans/:id` | S12b | Xóa thực đơn và danh sách mua sắm |
| GET | `/api/meal-plans` | S12b | Lịch sử thực đơn, mới nhất trước |
| GET | `/api/meal-plans/:id` | S07 | Thực đơn kèm `recipes` (tra theo id món), `cooked` |
| GET | `/api/meal-plans/:id/days/:date/slots/:slot/alternatives` | S07 | Tối đa 8 mâm thay thế, chấm điểm theo cả tuần: `{ items: [{ dishes, recipes, costDelta, kcal, protein, minutes }] }` |
| PUT | `/api/meal-plans/:id/days/:date/slots/:slot` | S07 | `{ dishes: [mã món], servings? }` – đổi món (hoặc thêm bữa thực đơn chưa có), tính lại phần chưa mua của danh sách đi chợ. `servings` = bữa này nấu cho số người riêng (lưu ở `days[].slots[].servings`). 409 nếu bữa đã nấu |
| PUT | `/api/meal-plans/:id/days/:date/slots/:slot/cooked` | S07 | `{ cooked: true\|false }` – trừ nguyên liệu bữa đó khỏi tủ bếp / hoàn lại |
| GET / POST | `/api/meal-plans/:id/shopping-list` | S09 | `{ items, total, remaining }`; mỗi món có `trip` (ngày đi chợ), `needed`, `leftover`, `uses[]`, `note`. POST thêm món tự nhập |
| POST | `/api/meal-plans/:id/shopping-list/rebuild` | S09 | Tính lại các món chưa mua theo tủ bếp hiện tại |
| PATCH / DELETE | `/api/meal-plans/:id/shopping-list/:itemId` | S09 | PATCH `{ bought: true }` – tick đã mua, đồ tự vào tủ bếp kèm hạn dùng (bỏ tick thì lấy ra) |

### Bộ lên thực đơn (`services/mealPlanner.js`)
Thiết kế để trả lời 3 câu hỏi: *hôm nay nấu gì*, *mua bao nhiêu cho vừa*, *đủ chất mà vẫn trong ngân sách*.
- **Mâm cơm thật**: bữa trưa/tối là 1 món một tô, hoặc món mặn + canh/rau + cơm; bữa sáng là món ăn sáng; bữa phụ riêng. Chỉ lên món cho các bữa người dùng nấu ở nhà (`mealSlots`).
- **Giá và dinh dưỡng tính từ nguyên liệu**: món chỉ khai báo mã nguyên liệu + lượng/phần; giá, kcal, đạm, rau lấy từ danh mục chuẩn – sửa giá 1 nguyên liệu thì mọi món tự cập nhật.
- **Mô phỏng đi chợ cả tuần**: đi chợ ngày 1 và ngày 4 (đồ như bánh mì, bún mua trong ngày), dùng đồ trong tủ trước theo hạn gần nhất, mua làm tròn theo quy cách bán (`buyStep`), phần dư được món sau dùng tiếp nếu còn hạn. Đồ để quá hạn ngăn mát bị phạt nặng (hoặc ghi chú cấp đông nếu được).
- **Hàm mục tiêu**: chi phí thực (tiền chợ trừ đồ khô còn dư dùng tiếp), vượt ngân sách, lãng phí, độ lệch kcal/đạm/rau từng bữa so với mục tiêu theo `goal`, lặp món, trùng loại thịt trong ngày, món của thực đơn trước, khẩu vị, thời gian nấu. Dựng tham lam rồi tìm kiếm cục bộ (đổi món, hoán đổi ngày), có seed để tái lập.
- **Ngân sách**: `budget` = ngân sách tuần × số ngày / 7. Nếu thấp hơn mức tối thiểu khả thi (`minimumBudget`) thì vẫn lên thực đơn rẻ nhất có đa dạng và trả cảnh báo `BUDGET_TOO_LOW` thay vì lặp 1 món cả tuần. Cảnh báo khác: `OVER_BUDGET`, `MISSING_SLOT`, `REPEATED_DISHES`.
- Kết quả có `totalCost` (tiền chợ), `netCost`, `carryoverValue`, `pantryUsedValue`, `wasteValue`, `trips[]`, `nutrition { target, perDay, average }`, `warnings[]`, `days[].slots[{ slot, dishes }]` (vẫn giữ `days[].meals` cho app Android).

## Trợ lý AI (Gemini)
Người dùng nhắn hoặc nói yêu cầu ("lên thực đơn 5 ngày cho 3 người, bớt cay", "mình đi chợ xong rồi", "đổi bữa tối mai sang món cá"), Gemini tự gọi các công cụ để làm thay việc bấm nút.

- **Công cụ = thao tác của người dùng** (`services/assistantTools.js`, 25 công cụ): tùy chọn, hồ sơ, ước tính ngân sách, tạo/xem/xóa thực đơn, gợi ý và đổi món, đánh dấu đã nấu, tra công thức, danh sách đi chợ (xem, tick mua, thêm, xóa, tính lại), tủ bếp (xem, thêm, sửa, bỏ), thông báo, món yêu thích, mở màn hình.
- **Không có đường tắt vào dữ liệu**: mỗi công cụ gọi lại REST API của chính app bằng token của người đang chat, nên trợ lý chỉ làm được đúng việc người đó được phép, qua cùng các bước kiểm tra dữ liệu và chế độ bảo trì. Khóa Gemini chỉ nằm ở server.
- **Vòng lặp** (`services/assistant.js`): tối đa 12 lượt gọi model cho 1 tin nhắn; lỗi của công cụ được trả lại cho model tự xử lý. Hội thoại lưu trong RAM (2 giờ, tối đa 5 hội thoại/người, khoảng 60 lượt gần nhất), giới hạn 40 tin nhắn/10 phút cho mỗi người. Xóa thực đơn bắt buộc có xác nhận của người dùng.
- Việc phía trình duyệt (mở màn hình, món yêu thích, đổi thực đơn đang xem) được trả về trong `clientActions` để web thực hiện.

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/assistant/status` | `{ enabled, model }` (`/api/meta` cũng có `assistantEnabled`) |
| POST | `/api/assistant/chat` | `{ message, conversationId?, client?: { page, activePlanId, favorites[] } }` → `{ conversationId, reply, actions[{ tool, label, ok, error? }], changed[], clientActions[], cards[] }`. `cards` = thẻ có nút bấm (`meal_options`: các mâm gợi ý, `choices`: câu hỏi kèm lựa chọn); mỗi nút có `actionId`, `navigate` hoặc `dismiss`. Gửi header `Accept: application/x-ndjson` để nhận tiến trình từng dòng: `{"type":"tool",…}`, `{"type":"action",…}`, cuối cùng `{"type":"done","result":…}` hoặc `{"type":"error","status","error"}` |
| POST | `/api/assistant/actions/:actionId` | Người dùng bấm nút trên thẻ: chạy ngay các thao tác đã gắn (không gọi lại Gemini), trả về như `/chat`. Mỗi thẻ chỉ chọn được 1 lần (409), nút hết hạn sau 2 giờ hoặc không phải của mình → 404 |
| DELETE | `/api/assistant/conversations/:id` | Bắt đầu hội thoại mới |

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
| GET / POST | `/recipes` | Xem tất cả món (mọi trạng thái, phân trang) / thêm món (`status` mặc định `draft`). Nguyên liệu dạng `{ ingredientId, amount }`; giá, kcal tự tính. Nhận thêm `role`, `slots[]`, `tags[]`, `steps[]` |
| PUT / DELETE | `/recipes/:id` | Sửa / xóa món (thực đơn cũ vẫn giữ bản lưu của món) |
| PATCH | `/recipes/:id/status` | `draft` · `published` · `hidden` |
| GET / POST / PUT / DELETE | `/ingredients[/:id]` | Kho nguyên liệu chuẩn (`buyStep`, `staple`, `buyFresh`, `nutrition`). Xóa nguyên liệu đang dùng trong món trả 409 |
| GET | `/meal-plans?userId=` | Tất cả thực đơn (không kèm chi tiết ngày) |
| GET | `/reports/cost?period=week\|month\|quarter` | Chi phí theo nhóm thực phẩm, tiết kiệm nhờ tủ bếp |
| GET | `/reports/retention` | Tỉ lệ quay lại sau 1/7/30 ngày (`null` khi chưa đủ dữ liệu) |
| GET | `/reports/export?period=` | `{ filename, content }` CSV |
| GET / POST | `/notifications` | Lịch sử / gửi thông báo tới toàn bộ người dùng (`target: "all"`) |
| GET / PUT | `/settings` | Cài đặt: `maxServings`, `maintenanceMode`, `autoDeduplicate` (tắt thì lên thực đơn không trừ tủ bếp), `warningDays` (ngưỡng "sắp hết hạn" ở tủ bếp) có hiệu lực; `aiProvider` mới chỉ lưu cấu hình |
| GET | `/audit-logs` | Nhật ký thao tác admin |

## Việc tiếp theo
- Lưu dữ liệu bằng database thật (SQLite/PostgreSQL) – chỉ cần viết lại `src/data/store.js`.
- Cập nhật giá chợ định kỳ (hiện là giá tham khảo nhập tay trong `catalog.js` / trang admin).
- App Android: hiển thị `days[].slots`, `warnings`, cách nấu, đổi món, "đã nấu" (API cũ vẫn chạy được).
- API cho món yêu thích (đang lưu trên máy/trình duyệt).
