import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  defaultPreferences,
  defaultSystemSettings,
  seedIngredients,
  seedNotifications,
  seedPantry,
  seedRecipes,
} from './seed.js';

/**
 * Kho dữ liệu tự động lưu bền vững ra file `backend/data/db.json` khi chạy server thật
 * (giúp tắt/mở lại server không bị mất tài khoản, thực đơn hay món ăn mới thêm).
 * Khi chạy unit test (`NODE_TEST_CONTEXT`), tự động chạy thuần trong RAM để test độc lập.
 */
const IS_TEST = Boolean(process.env.NODE_TEST_CONTEXT);
/**
 * Phiên bản cấu trúc dữ liệu. v2: catalog nguyên liệu có quy cách mua/hạn dùng/dinh dưỡng,
 * công thức tham chiếu catalog và có cách nấu, tủ bếp có hạn dùng.
 * Đọc file cũ (chưa có schemaVersion) thì thay catalog + công thức mẫu bằng bản mới, giữ nguyên tài khoản, thực đơn, tủ bếp.
 */
const SCHEMA_VERSION = 3; // 3: thêm purin + muối vào danh mục (lọc món theo sức khỏe)
const DB_PATH = fileURLToPath(new URL('../../data/db.json', import.meta.url));

function createState() {
  return {
    users: [],          // { id, name, email, passwordHash, role, status, createdAt }
    sessions: new Map(), // token -> { userId, expiresAt }
    preferences: new Map(), // userId -> Preference
    pantry: new Map(),   // userId -> PantryItem[]
    recipes: seedRecipes(),
    ingredients: seedIngredients(),
    mealPlans: [],       // { id, userId, startDate, endDate, servings, days, totalCost, createdAt }
    shoppingLists: new Map(), // mealPlanId -> ShoppingItem[]
    settings: defaultSystemSettings(),
    notifications: seedNotifications(),
    auditLogs: [],       // { id, adminEmail, action, target, detail, createdAt }
    purchases: [],       // lần mua thật (quét hóa đơn / ảnh): { id, userId, kind, store, date, total, items[], createdAt }
    priceObservations: [], // giá thật từ hóa đơn: { ingredientId, unitPrice, date, store, userId }
  };
}

function loadPersistedState() {
  if (IS_TEST || !existsSync(DB_PATH)) return createState();
  let raw;
  try {
    raw = JSON.parse(readFileSync(DB_PATH, 'utf8'));
  } catch (err) {
    // File hỏng: giữ lại bản sao để khôi phục thủ công thay vì âm thầm ghi đè mất dữ liệu
    const backup = DB_PATH.replace(/\.json$/, `.corrupt-${Date.now()}.json`);
    try { copyFileSync(DB_PATH, backup); } catch { /* bỏ qua */ }
    console.error(`Không đọc được ${DB_PATH} (${err.message}). Đã sao lưu sang ${backup} và khởi tạo dữ liệu mới.`);
    return createState();
  }
  {
    const fresh = createState();
    const outdated = raw.schemaVersion !== SCHEMA_VERSION;
    if (outdated) console.log('Dữ liệu cũ: cập nhật danh mục nguyên liệu và kho công thức lên phiên bản mới.');
    return {
      users: Array.isArray(raw.users) ? raw.users : fresh.users,
      sessions: new Map(Array.isArray(raw.sessions) ? raw.sessions : []),
      preferences: new Map(Array.isArray(raw.preferences) ? raw.preferences : []),
      pantry: new Map(Array.isArray(raw.pantry) ? raw.pantry : []),
      recipes: !outdated && Array.isArray(raw.recipes) && raw.recipes.length ? raw.recipes : fresh.recipes,
      ingredients: !outdated && Array.isArray(raw.ingredients) && raw.ingredients.length ? raw.ingredients : fresh.ingredients,
      mealPlans: Array.isArray(raw.mealPlans) ? raw.mealPlans : [],
      shoppingLists: new Map(Array.isArray(raw.shoppingLists) ? raw.shoppingLists : []),
      settings: raw.settings ? { ...fresh.settings, ...raw.settings } : fresh.settings,
      notifications: Array.isArray(raw.notifications) ? raw.notifications : fresh.notifications,
      auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
      purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
      priceObservations: Array.isArray(raw.priceObservations) ? raw.priceObservations : [],
    };
  }
}

let state = loadPersistedState();

function persist() {
  if (IS_TEST) return;
  try {
    mkdirSync(dirname(DB_PATH), { recursive: true });
    const serialized = {
      schemaVersion: SCHEMA_VERSION,
      users: state.users,
      sessions: [...state.sessions.entries()],
      preferences: [...state.preferences.entries()],
      pantry: [...state.pantry.entries()],
      recipes: state.recipes,
      ingredients: state.ingredients,
      mealPlans: state.mealPlans,
      shoppingLists: [...state.shoppingLists.entries()],
      settings: state.settings,
      notifications: state.notifications,
      auditLogs: state.auditLogs,
      purchases: state.purchases,
      priceObservations: state.priceObservations,
    };
    // Ghi ra file tạm rồi đổi tên: nếu tiến trình chết giữa chừng thì db.json cũ vẫn nguyên vẹn
    const tmp = `${DB_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(serialized, null, 2), 'utf8');
    renameSync(tmp, DB_PATH);
  } catch (err) {
    console.error('Không thể lưu dữ liệu xuống ổ cứng:', err.message);
  }
}

export const newId = () => randomUUID();

export const store = {
  /** Xóa toàn bộ dữ liệu, dùng trong test. */
  reset() {
    state = createState();
  },

  // --- Người dùng ---
  listUsers: () => state.users,
  findUserById: (id) => state.users.find((u) => u.id === id),
  findUserByEmail: (email) => state.users.find((u) => u.email === email.trim().toLowerCase()),
  createUser({ name, email, passwordHash, role = 'user' }) {
    const user = {
      id: newId(),
      name,
      email: email.trim().toLowerCase(),
      passwordHash,
      role,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);
    state.preferences.set(user.id, {
      ...defaultPreferences(),
      weeklyBudget: state.settings.defaultWeeklyBudget,
    });
    state.pantry.set(user.id, seedPantry().map((item) => ({ id: newId(), ...item })));
    persist();
    return user;
  },
  /** Ghi nhận lần hoạt động gần nhất (dùng cho báo cáo tỉ lệ quay lại). Chỉ lưu đĩa tối đa 10 phút/lần mỗi user. */
  touchUser(id) {
    const user = state.users.find((u) => u.id === id);
    if (!user) return;
    const now = Date.now();
    if (user.lastSeenAt && now - Date.parse(user.lastSeenAt) < 10 * 60_000) return;
    user.lastSeenAt = new Date(now).toISOString();
    persist();
  },
  updateUser(id, patch) {
    const user = state.users.find((u) => u.id === id);
    if (user) {
      Object.assign(user, patch);
      persist();
    }
    return user;
  },

  // --- Phiên đăng nhập ---
  saveSession(token, session) {
    state.sessions.set(token, session);
    persist();
  },
  getSession: (token) => state.sessions.get(token),
  deleteSession(token) {
    const deleted = state.sessions.delete(token);
    if (deleted) persist();
    return deleted;
  },

  // --- Tùy chọn cá nhân, tủ bếp ---
  /** Tùy chọn của người dùng, bổ sung giá trị mặc định cho trường mới (tài khoản tạo từ bản cũ). */
  getPreferences: (userId) => ({ ...defaultPreferences(), ...(state.preferences.get(userId) ?? {}) }),
  setPreferences(userId, prefs) {
    state.preferences.set(userId, prefs);
    persist();
  },
  getPantry: (userId) => {
    if (!state.pantry.has(userId)) state.pantry.set(userId, []);
    return state.pantry.get(userId);
  },
  setPantry(userId, items) {
    state.pantry.set(userId, items);
    persist();
  },

  // --- Công thức ---
  listRecipes: () => state.recipes,
  findRecipe: (id) => state.recipes.find((r) => r.id === id),
  addRecipe(recipe) {
    state.recipes.push(recipe);
    persist();
    return recipe;
  },
  updateRecipe(id, patch) {
    const recipe = state.recipes.find((r) => r.id === id);
    if (recipe) {
      Object.assign(recipe, patch);
      persist();
    }
    return recipe;
  },
  deleteRecipe(id) {
    const before = state.recipes.length;
    state.recipes = state.recipes.filter((r) => r.id !== id);
    const deleted = state.recipes.length < before;
    if (deleted) persist();
    return deleted;
  },

  // --- Nguyên liệu chuẩn ---
  listIngredients: () => state.ingredients,
  findIngredient: (id) => state.ingredients.find((i) => i.id === id),
  addIngredient(ingredient) {
    state.ingredients.push(ingredient);
    persist();
    return ingredient;
  },
  updateIngredient(id, patch) {
    const item = state.ingredients.find((i) => i.id === id);
    if (item) {
      Object.assign(item, patch);
      persist();
    }
    return item;
  },
  deleteIngredient(id) {
    const before = state.ingredients.length;
    state.ingredients = state.ingredients.filter((i) => i.id !== id);
    const deleted = state.ingredients.length < before;
    if (deleted) persist();
    return deleted;
  },

  // --- Chi tiêu thật & giá thật (từ hóa đơn / ảnh đồ mua) ---
  addPurchase(purchase) {
    state.purchases.push(purchase);
    persist();
    return purchase;
  },
  listPurchases: (userId) => state.purchases.filter((p) => p.userId === userId),
  addPriceObservations(rows) {
    if (!rows.length) return;
    state.priceObservations.push(...rows);
    // Giữ tối đa 20.000 dòng gần nhất
    if (state.priceObservations.length > 20_000) state.priceObservations.splice(0, state.priceObservations.length - 20_000);
    persist();
  },
  listPriceObservations: (ingredientId) => state.priceObservations.filter((o) => o.ingredientId === ingredientId),

  // --- Thực đơn tuần, danh sách mua sắm ---
  listMealPlans: (userId) => (userId ? state.mealPlans.filter((p) => p.userId === userId) : state.mealPlans),
  findMealPlan: (id) => state.mealPlans.find((p) => p.id === id),
  addMealPlan(plan) {
    state.mealPlans.push(plan);
    persist();
    return plan;
  },
  /** Lưu thay đổi của một thực đơn đã sửa tại chỗ (đổi món, đánh dấu đã nấu). */
  saveMealPlan(plan) {
    const index = state.mealPlans.findIndex((p) => p.id === plan.id);
    if (index >= 0) state.mealPlans[index] = plan;
    persist();
    return plan;
  },
  findMealPlanByRequestId: (userId, requestId) => state.mealPlans.find((p) => p.userId === userId && p.requestId === requestId),
  deleteMealPlan(id) {
    const before = state.mealPlans.length;
    state.mealPlans = state.mealPlans.filter((p) => p.id !== id);
    state.shoppingLists.delete(id);
    const deleted = state.mealPlans.length < before;
    if (deleted) persist();
    return deleted;
  },
  getShoppingList: (planId) => state.shoppingLists.get(planId),
  setShoppingList(planId, items) {
    state.shoppingLists.set(planId, items);
    persist();
  },

  // --- Cài đặt hệ thống, thông báo, nhật ký thao tác admin ---
  getSettings: () => ({ ...state.settings }),
  updateSettings(patch) {
    Object.assign(state.settings, patch);
    persist();
    return { ...state.settings };
  },
  listNotifications: () => state.notifications,
  addNotification({ title, body, target = 'all', delivered = 0 }) {
    const item = {
      id: newId(),
      title,
      body,
      target,
      sentAt: new Date().toISOString(),
      delivered,
    };
    state.notifications.unshift(item);
    persist();
    return item;
  },
  listAuditLogs: () => state.auditLogs,
  addAuditLog({ adminEmail, action, target, detail = '' }) {
    const entry = {
      id: newId(),
      adminEmail,
      action,
      target,
      detail,
      createdAt: new Date().toISOString(),
    };
    state.auditLogs.unshift(entry);
    persist();
    return entry;
  },
};
