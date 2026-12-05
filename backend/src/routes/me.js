import { Router } from 'express';
import { MEAL_SLOTS } from '../data/seed.js';
import { store } from '../data/store.js';
import { requireAuth } from '../middleware/auth.js';
import { publicUser } from '../services/auth.js';
import { DAYS_PER_PLAN, MAX_DAYS_PER_PLAN } from '../services/mealPlanner.js';
import { HEALTH_CONDITIONS, HEALTH_DISCLAIMER, healthAdvice } from '../services/health.js';
import { suggestMeals } from '../services/mealPlanner.js';
import { estimateForUser, plannerParams } from '../services/planService.js';
import { catalogIndex, findCatalogByName, publicRecipe } from '../services/recipeView.js';
import { addPantryItem, withCatalog } from '../services/pantryService.js';
import { parsePantryText } from '../services/pantryText.js';
import { commitPurchase, scanPurchase } from '../services/purchaseScan.js';
import { HttpError } from '../utils/http.js';
import { addDays, isValidApiDate, today } from '../utils/time.js';
import {
  isKeyOf, requireBoolean, requireFields, requireNumberInRange, requirePositiveNumber, requireStringArray, requireText,
} from '../utils/validate.js';

/** Dữ liệu riêng của người đang đăng nhập: hồ sơ, tùy chọn (S03, S16), tủ bếp (S10), thông báo (S13). */
const router = Router();
router.use(requireAuth);

const MAX_AMOUNT = 1_000_000;

// --- Hồ sơ ---
router.patch('/profile', (req, res) => {
  const name = requireText(req.body?.name, 'Họ và tên', { max: 60 });
  const user = store.updateUser(req.user.id, { name });
  res.json({ user: publicUser(user) });
});

// --- Thông báo admin gửi tới người dùng ---
router.get('/notifications', (req, res) => {
  const items = store.listNotifications()
    .filter((n) => (n.target ?? 'all') === 'all')
    .map(({ id, title, body, sentAt }) => ({ id, title, body, sentAt }));
  res.json({ items, total: items.length });
});

// --- Tùy chọn cá nhân ---
/** healthConfirmed: người dùng đã từng khai tình trạng sức khỏe chưa (do server đặt, không nhận từ client). */
const withHealthFlag = (prefs) => ({ ...prefs, healthConfirmed: prefs.healthConfirmed === true });

router.get('/preferences', (req, res) => {
  res.json(withHealthFlag(store.getPreferences(req.user.id)));
});

router.put('/preferences', (req, res) => {
  const current = store.getPreferences(req.user.id);
  const { servings, goal, weeklyBudget, tastes, avoid, mealSlots, maxMinutes, hasBasicSeasonings, healthConditions } = req.body ?? {};
  const { maxServings } = store.getSettings();
  if (servings !== undefined) requireNumberInRange(servings, 'Số người', 1, maxServings, { integer: true });
  if (weeklyBudget !== undefined) requireNumberInRange(weeklyBudget, 'Ngân sách tuần', 1, 1_000_000_000, { integer: true });
  if (mealSlots !== undefined) {
    if (!Array.isArray(mealSlots) || !mealSlots.length || mealSlots.some((s) => !isKeyOf(MEAL_SLOTS, s))) {
      throw new HttpError(400, 'mealSlots phải là mảng có ít nhất 1 bữa', { allowed: Object.keys(MEAL_SLOTS) });
    }
  }
  if (maxMinutes !== undefined && maxMinutes !== null) requireNumberInRange(maxMinutes, 'Thời gian nấu tối đa', 10, 240, { integer: true });
  if (healthConditions !== undefined) requireHealthConditions(healthConditions);

  const next = {
    ...current,
    ...(servings !== undefined && { servings }),
    ...(goal !== undefined && { goal: requireText(goal, 'Mục tiêu', { max: 60 }) }),
    ...(weeklyBudget !== undefined && { weeklyBudget }),
    ...(tastes !== undefined && { tastes: requireStringArray(tastes, 'tastes') }),
    ...(avoid !== undefined && { avoid: requireStringArray(avoid, 'avoid') }),
    ...(mealSlots !== undefined && { mealSlots: [...new Set(mealSlots)] }),
    ...(maxMinutes !== undefined && { maxMinutes }),
    ...(hasBasicSeasonings !== undefined && { hasBasicSeasonings: requireBoolean(hasBasicSeasonings, 'hasBasicSeasonings') }),
    ...(healthConditions !== undefined && { healthConditions: [...new Set(healthConditions)], healthConfirmed: true }),
  };
  store.setPreferences(req.user.id, next);
  res.json(withHealthFlag(next));
});

function requireHealthConditions(value) {
  if (!Array.isArray(value) || value.some((k) => !isKeyOf(HEALTH_CONDITIONS, k))) {
    throw new HttpError(400, 'healthConditions không hợp lệ', { allowed: Object.keys(HEALTH_CONDITIONS) });
  }
  return value;
}

// --- Danh sách tình trạng sức khỏe hỗ trợ ---
router.get('/health-conditions', (req, res) => {
  res.json({ items: Object.entries(HEALTH_CONDITIONS).map(([key, v]) => ({ key, ...v })), disclaimer: HEALTH_DISCLAIMER });
});

/** Món đã có trong thực đơn của người dùng trong `days` ngày trước `date` (để gợi ý không lặp món vừa ăn). */
function recentDishIds(userId, date, days = 3) {
  const from = addDays(date, -days);
  const ids = new Set();
  for (const plan of store.listMealPlans(userId)) {
    for (const day of plan.days ?? []) {
      if (day.date >= from && day.date < date) for (const id of day.meals ?? []) ids.add(id);
    }
  }
  return [...ids];
}

/**
 * Gợi ý 1 bữa ăn (chưa lưu gì): { slot, servings?, date?, healthConditions?, avoid?, limit?, preferPantry?, budget? }.
 * Trả tối đa 3 phương án khác nhau, mỗi cái có `label` (Rẻ nhất / Cân bằng nhất / Ít phải mua nhất) và `warnings`
 * (do code tính; `budget` = ngân sách cả bữa, đồng). Tiền để hiển thị là `purchaseCost` (tiền đi chợ thật).
 * Mặc định ưu tiên mâm nấu được ngay bằng đồ trong tủ (`ready`), rồi tới mâm thiếu ít đồ nhất; mỗi mâm kèm
 * `toBuy` (cần mua thêm, đã làm tròn theo quy cách bán) và `fromPantry` (lấy từ tủ, kèm số ngày còn hạn).
 * Chấm điểm giống bộ lên thực đơn (dinh dưỡng, giá, khẩu vị), tránh món vừa ăn 3 ngày gần đây;
 * lọc món theo sức khỏe của người trong nhà.
 */
router.post('/meal-suggestions', (req, res) => {
  const body = req.body ?? {};
  const prefs = store.getPreferences(req.user.id);
  const { maxServings } = store.getSettings();
  if (!isKeyOf(MEAL_SLOTS, body.slot)) throw new HttpError(400, 'slot không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
  const servings = body.servings ?? Math.min(prefs.servings, maxServings);
  requireNumberInRange(servings, 'Số người', 1, maxServings, { integer: true });
  const date = body.date ?? today();
  if (!isValidApiDate(date)) throw new HttpError(400, 'date phải dạng YYYY-MM-DD');
  const limit = body.limit ?? 3;
  requireNumberInRange(limit, 'limit', 1, 6, { integer: true });
  const conditions = body.healthConditions === undefined ? prefs.healthConditions ?? [] : requireHealthConditions(body.healthConditions);
  const preferPantry = body.preferPantry === undefined ? true : requireBoolean(body.preferPantry, 'preferPantry');
  const overrides = {
    servings, startDate: date, healthConditions: conditions, seed: `suggest|${req.user.id}|${date}|${body.slot}`,
    recentIds: recentDishIds(req.user.id, date),
  };
  if (body.avoid !== undefined) overrides.avoid = [...new Set([...(prefs.avoid ?? []), ...requireStringArray(body.avoid, 'avoid')])];

  const params = plannerParams(req.user.id, overrides);
  const index = catalogIndex(params.ingredients);
  const budget = body.budget ?? null;
  if (budget !== null) requireNumberInRange(budget, 'Ngân sách bữa', 1, 1_000_000_000, { integer: true });
  const options = suggestMeals(params, { slot: body.slot, limit, preferPantry, budget });
  res.json({
    slot: body.slot,
    date,
    servings,
    budget,
    hasBasicSeasonings: params.hasBasicSeasonings,
    healthConditions: conditions,
    advice: healthAdvice(conditions),
    ...(conditions.length && { disclaimer: HEALTH_DISCLAIMER }),
    items: options.map(({ combo, label, warnings, purchaseCost, toBuy, fromPantry }) => ({
      label,
      warnings,
      dishes: combo.ids,
      recipes: combo.ids.map((id) => {
        const r = publicRecipe(store.findRecipe(id), index);
        return { id: r.id, name: r.name, role: r.role, imageUrl: r.imageUrl, minutes: r.minutes, pricePerServing: r.pricePerServing, calories: r.calories };
      }),
      cost: Math.round((combo.price * servings) / 100) * 100,
      purchaseCost,
      ready: toBuy.length === 0,
      toBuy,
      fromPantry,
      kcal: Math.round(combo.kcal),
      protein: Math.round(combo.protein),
      fat: Math.round(combo.fat),
      minutes: combo.minutes,
    })),
  });
});

// --- Ước tính chi phí theo tùy chọn hiện tại (gợi ý ngân sách ở màn thiết lập / tạo thực đơn) ---
router.get('/plan-estimate', (req, res) => {
  const prefs = store.getPreferences(req.user.id);
  const { maxServings } = store.getSettings();
  const days = req.query.days === undefined ? DAYS_PER_PLAN : Number(req.query.days);
  const servings = req.query.servings === undefined ? Math.min(prefs.servings, maxServings) : Number(req.query.servings);
  requireNumberInRange(days, 'Số ngày', 1, MAX_DAYS_PER_PLAN, { integer: true });
  requireNumberInRange(servings, 'Số người', 1, maxServings, { integer: true });
  const overrides = {};
  const splitList = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
  if (req.query.mealSlots !== undefined) {
    const slots = splitList(req.query.mealSlots);
    if (!slots.length || slots.some((s) => !isKeyOf(MEAL_SLOTS, s))) {
      throw new HttpError(400, 'mealSlots không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
    }
    overrides.mealSlots = [...new Set(slots)];
  }
  if (req.query.goal !== undefined) overrides.goal = requireText(req.query.goal, 'Mục tiêu', { max: 60 });
  if (req.query.avoid !== undefined) overrides.avoid = splitList(req.query.avoid);
  if (req.query.hasBasicSeasonings !== undefined) overrides.hasBasicSeasonings = req.query.hasBasicSeasonings !== 'false';
  if (req.query.healthConditions !== undefined) overrides.healthConditions = requireHealthConditions(splitList(req.query.healthConditions));
  res.json({ ...estimateForUser(req.user.id, { days, servings, overrides }), weeklyBudget: prefs.weeklyBudget ?? null });
});

// --- Tủ bếp ---
function pantryInput(body, { partial }) {
  if (!partial) requireFields(body, ['name', 'amount', 'unit']);
  const out = {};
  if (body.name !== undefined) out.name = requireText(body.name, 'Tên nguyên liệu', { max: 60 });
  if (body.amount !== undefined) {
    requirePositiveNumber(body.amount, 'Số lượng');
    if (body.amount > MAX_AMOUNT) throw new HttpError(400, `Số lượng tối đa ${MAX_AMOUNT}`);
    out.amount = Math.round(body.amount * 100) / 100;
  }
  if (body.unit !== undefined) out.unit = requireText(body.unit, 'Đơn vị', { max: 20 });
  if (body.expiresOn !== undefined && body.expiresOn !== null) {
    if (!isValidApiDate(body.expiresOn)) throw new HttpError(400, 'expiresOn phải là ngày dạng YYYY-MM-DD');
    out.expiresOn = body.expiresOn;
  } else if (body.expiresOn === null) {
    out.expiresOn = null;
  }
  return out;
}


/** Tủ bếp, sắp hết hạn lên trước; `daysLeft` < 0 là đã quá hạn, ≤ warningDays là sắp hết hạn. */
router.get('/pantry', (req, res) => {
  const { warningDays } = store.getSettings();
  const now = Date.parse(`${today()}T00:00:00Z`);
  const items = store.getPantry(req.user.id)
    .map((item) => {
      if (!item.expiresOn) return { ...item, daysLeft: null, status: 'ok' };
      const daysLeft = Math.round((Date.parse(`${item.expiresOn}T00:00:00Z`) - now) / 86_400_000);
      return { ...item, daysLeft, status: daysLeft < 0 ? 'expired' : daysLeft <= warningDays ? 'soon' : 'ok' };
    })
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));
  res.json({ items, total: items.length, warningDays });
});

/**
 * Thêm nguyên liệu; trùng tên + đơn vị (kể cả kg↔g, l↔ml) và cùng hạn dùng thì cộng dồn vào dòng cũ,
 * khác hạn dùng thì tách dòng (để dùng lô sắp hết hạn trước).
 */
router.post('/pantry', (req, res) => {
  const item = addPantryItem(req.user.id, withCatalog(pantryInput(req.body ?? {}, { partial: false })));
  res.status(item.merged ? 200 : 201).json(item);
});

/**
 * Nhập nhanh bằng 1 dòng chữ: { text: "trứng 10, 4 quả cà chua, 3 lạng ba chỉ", dryRun? }.
 * Nhận ra nguyên liệu theo danh mục chuẩn rồi thêm vào tủ (hạn dùng tự tính). `dryRun` = chỉ xem MealMate hiểu thế nào.
 * → { added: [món đã thêm], unknown: [cụm không nhận ra] }
 */
router.post('/pantry/quick', (req, res) => {
  const text = requireText(req.body?.text, 'Nội dung', { max: 1000 });
  const dryRun = req.body?.dryRun === undefined ? false : requireBoolean(req.body.dryRun, 'dryRun');
  const { items, unknown } = parsePantryText(text, catalogIndex(store.listIngredients()));
  const added = items.map(({ text: source, guessed, usable, name, amount, unit }) => {
    const input = withCatalog({ name, amount: Math.min(amount, MAX_AMOUNT), unit });
    const item = dryRun ? input : addPantryItem(req.user.id, input);
    return { ...item, text: source, usable, ...(guessed && { guessed }) };
  });
  res.status(dryRun || !added.length ? 200 : 201).json({ added, unknown });
});

// --- Quét hóa đơn / ảnh đồ vừa mua ---
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const MAX_IMAGE_CHARS = 8 * 1024 * 1024; // ~6 MB ảnh sau khi mã hóa base64

/**
 * { image: "data:image/jpeg;base64,…" (hoặc chuỗi base64 + mimeType) } → bản nháp chờ xác nhận:
 * { id, kind, store, date, total, items: [{ key, text, name, ingredientId, isNew, amount, unit, price, expiresOn, confident, usable }], skipped }
 * Chưa ghi gì vào tủ. Không lưu ảnh.
 */
router.post('/pantry/scan', async (req, res) => {
  const raw = req.body?.image;
  if (typeof raw !== 'string' || !raw) throw new HttpError(400, 'Thiếu ảnh (image)');
  if (raw.length > MAX_IMAGE_CHARS) throw new HttpError(413, 'Ảnh quá lớn, hãy chụp lại hoặc giảm kích thước', undefined, 'PAYLOAD_TOO_LARGE');
  const m = /^data:([\w/+.-]+);base64,(.*)$/s.exec(raw);
  const mimeType = (m ? m[1] : req.body?.mimeType ?? 'image/jpeg').toLowerCase();
  const data = (m ? m[2] : raw).replace(/\s+/g, '');
  if (!IMAGE_TYPES.includes(mimeType)) throw new HttpError(400, 'Chỉ nhận ảnh JPEG, PNG, WebP hoặc HEIC');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new HttpError(400, 'Ảnh không đúng định dạng base64');
  res.json(await scanPurchase(req.user.id, { data, mimeType }));
});

/** Xác nhận bản quét: { mode?: 'purchase' | 'inventory', items: [{ key, amount?, unit?, expiresOn? }] } = các dòng giữ lại → { added, purchase, ticked } */
router.post('/pantry/scan/:id/commit', (req, res) => {
  res.status(201).json(commitPurchase(req.user.id, req.params.id, req.body?.items, { mode: req.body?.mode }));
});

// --- Chi tiêu thật (từ hóa đơn / ảnh đã quét) ---
router.get('/purchases', (req, res) => {
  const { from, to } = req.query;
  if (from !== undefined && !isValidApiDate(from)) throw new HttpError(400, 'from phải dạng YYYY-MM-DD');
  if (to !== undefined && !isValidApiDate(to)) throw new HttpError(400, 'to phải dạng YYYY-MM-DD');
  const items = store.listPurchases(req.user.id)
    .filter((p) => (!from || p.date >= from) && (!to || p.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  res.json({ items, total: items.reduce((s, p) => s + (p.total ?? 0), 0) });
});

router.patch('/pantry/:id', (req, res) => {
  const items = store.getPantry(req.user.id);
  const item = items.find((i) => i.id === req.params.id);
  if (!item) throw new HttpError(404, 'Không tìm thấy nguyên liệu trong tủ');
  const patch = pantryInput(req.body ?? {}, { partial: true });
  Object.assign(item, patch);
  if (patch.name !== undefined) {
    const cat = findCatalogByName(catalogIndex(store.listIngredients()), patch.name);
    if (cat) item.ingredientId = cat.id;
    else delete item.ingredientId;
  }
  store.setPantry(req.user.id, items);
  res.json(item);
});

router.delete('/pantry/:id', (req, res) => {
  const items = store.getPantry(req.user.id);
  if (!items.some((i) => i.id === req.params.id)) throw new HttpError(404, 'Không tìm thấy nguyên liệu trong tủ');
  store.setPantry(req.user.id, items.filter((i) => i.id !== req.params.id));
  res.status(204).end();
});

export default router;
