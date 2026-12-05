/**
 * Hằng số dùng chung và dữ liệu khởi tạo.
 * - Danh mục nguyên liệu (giá, quy cách, hạn dùng, dinh dưỡng): catalog.js
 * - Kho công thức (vai trò trong mâm cơm, nguyên liệu, cách nấu): recipes.js
 */
export { AVOID_PHRASES, FOOD_GROUPS, seedIngredients } from './catalog.js';
export { seedRecipes } from './recipes.js';

export const MEAL_SLOTS = {
  BREAKFAST: 'Bữa sáng',
  LUNCH: 'Bữa trưa',
  DINNER: 'Bữa tối',
  SNACK: 'Bữa phụ',
};

/** Vai trò của món trong bữa ăn (xem recipes.js). */
export const RECIPE_ROLES = {
  ONE_DISH: 'Món một tô',
  MAIN: 'Món mặn',
  SOUP: 'Canh',
  VEG: 'Rau',
  RICE: 'Cơm',
  SNACK: 'Bữa phụ',
};

/** Khẩu vị người dùng chọn ở màn thiết lập ↔ tag của món. */
export const TASTES = {
  cay: 'Cay',
  'thanh-dam': 'Thanh đạm',
  'chua-ngot': 'Chua ngọt',
  'dam-da': 'Đậm đà',
};

/** Ngân sách tuần mặc định cho 2 người nấu 3 bữa ở nhà (~64.000đ/người/ngày, giá chợ TP.HCM). */
export const WEEKLY_BUDGET = 900_000;

/** Người dùng mới bắt đầu với tủ bếp trống – tủ bếp chỉ chứa đồ họ thật sự có. */
export const seedPantry = () => [];

export const defaultPreferences = () => ({
  servings: 2,
  goal: 'Ăn uống cân bằng',
  weeklyBudget: WEEKLY_BUDGET,
  tastes: [],
  avoid: [],
  /** Các bữa nấu ở nhà (bữa không chọn thì không lên món, không tính tiền). */
  mealSlots: ['BREAKFAST', 'LUNCH', 'DINNER'],
  /** Thời gian nấu tối đa ngày thường (phút); cuối tuần được nới thêm 30 phút. null = không giới hạn. */
  maxMinutes: null,
  /** Bếp đã có gia vị cơ bản (nước mắm, dầu ăn, đường, muối, hạt nêm, tiêu, nước tương, dầu hào). */
  hasBasicSeasonings: true,
  /** Tình trạng sức khỏe của người trong nhà (OBESITY, GOUT, LIVER, TODDLER, DIABETES, HYPERTENSION) – lọc món cho cả mâm. */
  healthConditions: [],
  /** Đã từng xác nhận tình trạng sức khỏe chưa (server tự đặt true khi lưu healthConditions). */
  healthConfirmed: false,
});

export const defaultSystemSettings = () => ({
  defaultWeeklyBudget: WEEKLY_BUDGET,
  maxServings: 10,
  warningDays: 2,
  autoDeduplicate: true,
  aiProvider: 'mock',
  maintenanceMode: false,
});

export const seedNotifications = () => [
  {
    id: 'notif-1',
    title: 'Đã đến giờ đi chợ đầu tuần!',
    body: 'Danh sách mua sắm đã chia theo từng lần đi chợ và trừ sẵn đồ trong tủ bếp của bạn.',
    target: 'all',
    sentAt: '2026-11-28T08:00:00.000Z',
    delivered: 0,
  },
];
