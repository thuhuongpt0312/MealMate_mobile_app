import { Router } from 'express';
import { FOOD_GROUPS, MEAL_SLOTS } from '../data/seed.js';
import { newId, store } from '../data/store.js';
import { requireAuth } from '../middleware/auth.js';
import { DAYS_PER_PLAN, MAX_DAYS_PER_PLAN } from '../services/mealPlanner.js';
import {
  alternatives, applyPlanProposal, chooseMeal, composeCustomPlanForUser, createPlanForUser, planRecipes, proposePlansForUser, publicPlan, rebuildShopping, setCooked, swapSlot, syncBoughtToPantry,
} from '../services/planService.js';
import { HEALTH_CONDITIONS } from '../services/health.js';
import { ERROR_CODES, HttpError } from '../utils/http.js';
import { isValidApiDate, today } from '../utils/time.js';
import { isKeyOf, requireBoolean, requireFields, requireNumberInRange, requireText } from '../utils/validate.js';

const router = Router();
router.use(requireAuth);

const MAX_ITEM_COST = 100_000_000;

function findOwnPlan(req) {
  const plan = store.findMealPlan(req.params.id);
  if (!plan || plan.userId !== req.user.id) throw new HttpError(404, 'Không tìm thấy thực đơn');
  return plan;
}

function findShoppingItem(req) {
  const plan = findOwnPlan(req);
  const items = store.getShoppingList(plan.id) ?? [];
  const item = items.find((i) => i.id === req.params.itemId);
  if (!item) throw new HttpError(404, 'Không tìm thấy món trong danh sách mua sắm');
  return { plan, items, item };
}

const shoppingSummary = (items) => ({
  items,
  total: items.reduce((sum, i) => sum + i.cost, 0),
  remaining: items.filter((i) => !i.bought).reduce((sum, i) => sum + i.cost, 0),
});

const slotParams = (req) => {
  if (!isValidApiDate(req.params.date)) throw new HttpError(400, 'Ngày phải dạng YYYY-MM-DD');
  if (!isKeyOf(MEAL_SLOTS, req.params.slot)) throw new HttpError(400, 'Bữa không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
  return [req.params.date, req.params.slot];
};

const planDetail = (plan) => ({ ...publicPlan(plan), recipes: planRecipes(plan) });

// S05 → S06 → S07 · Tạo thực đơn và danh sách mua sắm đi kèm
router.post('/', (req, res) => {
  const body = req.body ?? {};
  const settings = store.getSettings();

  // requestId: client gửi lại cùng mã (thử lại, tải lại trang) thì trả thực đơn đã tạo, không tạo trùng
  let requestId;
  if (body.requestId !== undefined) {
    requestId = requireText(body.requestId, 'requestId', { max: 64 });
    const existing = store.findMealPlanByRequestId(req.user.id, requestId);
    if (existing) return res.status(200).json(publicPlan(existing));
  }
  if (settings.maintenanceMode) {
    throw new HttpError(503, 'Hệ thống đang bảo trì, tạm ngưng tạo thực đơn mới. Vui lòng quay lại sau.', undefined, ERROR_CODES.MAINTENANCE);
  }

  const prefs = store.getPreferences(req.user.id);
  const servings = body.servings ?? Math.min(prefs.servings, settings.maxServings);
  requireNumberInRange(servings, 'Số người', 1, settings.maxServings, { integer: true });
  const days = body.days ?? DAYS_PER_PLAN;
  requireNumberInRange(days, 'Số ngày', 1, MAX_DAYS_PER_PLAN, { integer: true });
  const startDate = body.startDate ?? today();
  if (!isValidApiDate(startDate)) throw new HttpError(400, 'startDate phải là ngày hợp lệ dạng YYYY-MM-DD');

  // mealSlots: chỉ lên các bữa này (mặc định theo tùy chọn), ví dụ tạo nhanh 1 bữa tối
  let mealSlots;
  if (body.mealSlots !== undefined) {
    if (!Array.isArray(body.mealSlots) || !body.mealSlots.length || body.mealSlots.some((s) => !isKeyOf(MEAL_SLOTS, s))) {
      throw new HttpError(400, 'mealSlots phải là mảng có ít nhất 1 bữa', { allowed: Object.keys(MEAL_SLOTS) });
    }
    mealSlots = [...new Set(body.mealSlots)];
  }

  const plan = createPlanForUser(req.user, { servings, days, startDate, requestId, mealSlots });
  res.status(201).json(publicPlan(plan));
});

// Đề xuất 2–3 phương án thực đơn nhiều ngày (chưa lưu) để xem chi phí, cảnh báo rồi mới áp dụng
router.post('/proposals', (req, res) => {
  const body = req.body ?? {};
  const settings = store.getSettings();
  if (settings.maintenanceMode) {
    throw new HttpError(503, 'Hệ thống đang bảo trì, tạm ngưng tạo thực đơn mới. Vui lòng quay lại sau.', undefined, ERROR_CODES.MAINTENANCE);
  }
  const prefs = store.getPreferences(req.user.id);
  const servings = body.servings ?? Math.min(prefs.servings, settings.maxServings);
  requireNumberInRange(servings, 'Số người', 1, settings.maxServings, { integer: true });
  const days = body.days ?? DAYS_PER_PLAN;
  requireNumberInRange(days, 'Số ngày', 1, MAX_DAYS_PER_PLAN, { integer: true });
  const startDate = body.startDate ?? today();
  if (!isValidApiDate(startDate)) throw new HttpError(400, 'startDate phải là ngày hợp lệ dạng YYYY-MM-DD');

  let mealSlots;
  if (body.mealSlots !== undefined) {
    if (!Array.isArray(body.mealSlots) || !body.mealSlots.length || body.mealSlots.some((s) => !isKeyOf(MEAL_SLOTS, s))) {
      throw new HttpError(400, 'mealSlots phải là mảng có ít nhất 1 bữa', { allowed: Object.keys(MEAL_SLOTS) });
    }
    mealSlots = [...new Set(body.mealSlots)];
  }
  let budget;
  if (body.budget !== undefined) {
    if (body.budget === null) budget = null;
    else {
      requireNumberInRange(body.budget, 'Ngân sách', 1, 1_000_000_000, { integer: true });
      budget = body.budget;
    }
  }
  let healthConditions;
  if (body.healthConditions !== undefined) {
    if (!Array.isArray(body.healthConditions) || body.healthConditions.some((k) => !isKeyOf(HEALTH_CONDITIONS, k))) {
      throw new HttpError(400, 'healthConditions không hợp lệ', { allowed: Object.keys(HEALTH_CONDITIONS) });
    }
    healthConditions = body.healthConditions;
  }

  res.json(proposePlansForUser(req.user, { servings, days, startDate, mealSlots, budget, healthConditions }));
});

// Tính giá thật, dinh dưỡng thật, trừ tủ bếp & lọc bệnh cho thực đơn do AI soạn từ nguyên liệu mở
router.post('/custom-proposals', (req, res) => {
  const body = req.body ?? {};
  const settings = store.getSettings();
  if (settings.maintenanceMode) {
    throw new HttpError(503, 'Hệ thống đang bảo trì, tạm ngưng tạo thực đơn mới. Vui lòng quay lại sau.', undefined, ERROR_CODES.MAINTENANCE);
  }
  const prefs = store.getPreferences(req.user.id);
  const servings = body.servings ?? Math.min(prefs.servings, settings.maxServings);
  requireNumberInRange(servings, 'Số người', 1, settings.maxServings, { integer: true });
  const days = body.days ?? DAYS_PER_PLAN;
  requireNumberInRange(days, 'Số ngày', 1, MAX_DAYS_PER_PLAN, { integer: true });
  const startDate = body.startDate ?? today();
  if (!isValidApiDate(startDate)) throw new HttpError(400, 'startDate phải là ngày hợp lệ dạng YYYY-MM-DD');
  if (!Array.isArray(body.recipes) || !body.recipes.length || body.recipes.length > 30) {
    throw new HttpError(400, 'recipes phải là mảng 1–30 món');
  }
  if (!Array.isArray(body.schedule) || !body.schedule.length || body.schedule.length > MAX_DAYS_PER_PLAN) {
    throw new HttpError(400, 'schedule phải là mảng 1–7 ngày');
  }
  let budget;
  if (body.budget !== undefined) {
    if (body.budget === null) budget = null;
    else {
      requireNumberInRange(body.budget, 'Ngân sách', 1, 1_000_000_000, { integer: true });
      budget = body.budget;
    }
  }
  let healthConditions;
  if (body.healthConditions !== undefined) {
    if (!Array.isArray(body.healthConditions) || body.healthConditions.some((k) => !isKeyOf(HEALTH_CONDITIONS, k))) {
      throw new HttpError(400, 'healthConditions không hợp lệ', { allowed: Object.keys(HEALTH_CONDITIONS) });
    }
    healthConditions = body.healthConditions;
  }
  const label = typeof body.label === 'string' && body.label.trim() ? body.label.trim().slice(0, 60) : undefined;
  res.json(composeCustomPlanForUser(req.user, { label, days, servings, startDate, budget, healthConditions, recipes: body.recipes, schedule: body.schedule }));
});

router.post('/proposals/:proposalId/apply', (req, res) => {
  const settings = store.getSettings();
  if (settings.maintenanceMode) {
    throw new HttpError(503, 'Hệ thống đang bảo trì, tạm ngưng tạo thực đơn mới. Vui lòng quay lại sau.', undefined, ERROR_CODES.MAINTENANCE);
  }
  const plan = applyPlanProposal(req.user, req.params.proposalId);
  res.status(201).json(publicPlan(plan));
});

// Chọn nhanh 1 bữa từ gợi ý ("tối nay nấu món này"): { slot, dishes, servings?, date? }
// → { plan, date, slot, toBuy } – gắn vào thực đơn đang chứa ngày đó, chưa có thì tạo thực đơn 1 bữa.
router.post('/choose', (req, res) => {
  const body = req.body ?? {};
  const settings = store.getSettings();
  if (!isKeyOf(MEAL_SLOTS, body.slot)) throw new HttpError(400, 'Bữa không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
  const date = body.date ?? today();
  if (!isValidApiDate(date)) throw new HttpError(400, 'date phải dạng YYYY-MM-DD');
  if (body.servings !== undefined) requireNumberInRange(body.servings, 'Số người', 1, settings.maxServings, { integer: true });
  const covered = store.listMealPlans(req.user.id).some((p) => p.days.some((d) => d.date === date));
  if (settings.maintenanceMode && !covered) {
    throw new HttpError(503, 'Hệ thống đang bảo trì, tạm ngưng tạo thực đơn mới. Vui lòng quay lại sau.', undefined, ERROR_CODES.MAINTENANCE);
  }
  const { plan, toBuy } = chooseMeal(req.user, { date, slot: body.slot, dishes: body.dishes, servings: body.servings });
  res.json({ plan: planDetail(plan), date, slot: body.slot, toBuy });
});

// S12b · Lịch sử thực đơn, mới nhất trước
router.get('/', (req, res) => {
  const plans = [...store.listMealPlans(req.user.id)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicPlan);
  res.json({ items: plans, total: plans.length });
});

router.get('/:id', (req, res) => {
  res.json(planDetail(findOwnPlan(req)));
});

router.delete('/:id', (req, res) => {
  const plan = findOwnPlan(req);
  store.deleteMealPlan(plan.id);
  res.status(204).end();
});

// ---------- Đổi món, đánh dấu đã nấu ----------
// Gợi ý món thay thế cho 1 bữa
router.get('/:id/days/:date/slots/:slot/alternatives', (req, res) => {
  const plan = findOwnPlan(req);
  const [date, slot] = slotParams(req);
  const items = alternatives(plan, date, slot);
  res.json({ items, total: items.length });
});

// Đổi món: { dishes: [mã món...] } → thực đơn mới + danh sách đi chợ phần chưa mua được tính lại
router.put('/:id/days/:date/slots/:slot', (req, res) => {
  const plan = findOwnPlan(req);
  const [date, slot] = slotParams(req);
  res.json(planDetail(swapSlot(plan, date, slot, req.body?.dishes, { servings: req.body?.servings })));
});

// Đã nấu: { cooked: true } trừ nguyên liệu khỏi tủ bếp; false thì hoàn lại
router.put('/:id/days/:date/slots/:slot/cooked', (req, res) => {
  const plan = findOwnPlan(req);
  const [date, slot] = slotParams(req);
  const cooked = requireBoolean(req.body?.cooked, 'cooked');
  res.json(planDetail(setCooked(plan, date, slot, cooked)));
});

// ---------- S09 · Danh sách mua sắm ----------
router.get('/:id/shopping-list', (req, res) => {
  const plan = findOwnPlan(req);
  res.json(shoppingSummary(store.getShoppingList(plan.id) ?? []));
});

// Tính lại phần chưa mua theo tủ bếp hiện tại (sau khi sửa tủ bếp bằng tay)
router.post('/:id/shopping-list/rebuild', (req, res) => {
  const plan = findOwnPlan(req);
  if (!plan.days.every((d) => Array.isArray(d.slots))) throw new HttpError(409, 'Thực đơn tạo bằng phiên bản cũ, hãy tạo thực đơn mới.');
  rebuildShopping(plan);
  res.json(shoppingSummary(store.getShoppingList(plan.id) ?? []));
});

router.post('/:id/shopping-list', (req, res) => {
  const plan = findOwnPlan(req);
  const body = req.body ?? {};
  requireFields(body, ['name', 'amount', 'unit']);
  requireNumberInRange(body.amount, 'Số lượng', 0.01, 1_000_000);
  const group = body.group ?? 'OTHER';
  if (!isKeyOf(FOOD_GROUPS, group)) throw new HttpError(400, 'group không hợp lệ', { allowed: Object.keys(FOOD_GROUPS) });
  const cost = body.cost ?? 0;
  requireNumberInRange(cost, 'Chi phí', 0, MAX_ITEM_COST);

  const item = {
    id: newId(),
    name: requireText(body.name, 'Tên món cần mua', { max: 60 }),
    amount: Math.round(body.amount * 100) / 100,
    unit: requireText(body.unit, 'Đơn vị', { max: 20 }),
    group,
    cost: Math.round(cost),
    bought: false,
    auto: false,
  };
  store.setShoppingList(plan.id, [...(store.getShoppingList(plan.id) ?? []), item]);
  res.status(201).json(item);
});

// Tick "đã mua" → đồ vào tủ bếp (kèm hạn dùng); bỏ tick → lấy ra khỏi tủ
router.patch('/:id/shopping-list/:itemId', (req, res) => {
  const { plan, items, item } = findShoppingItem(req);
  const bought = requireBoolean(req.body?.bought, 'bought');
  if (item.bought !== bought) {
    item.bought = bought;
    store.setShoppingList(plan.id, items);
    syncBoughtToPantry(plan, item);
  }
  res.json(item);
});

router.delete('/:id/shopping-list/:itemId', (req, res) => {
  const { plan, items, item } = findShoppingItem(req);
  if (item.bought) {
    item.bought = false;
    syncBoughtToPantry(plan, item);
  }
  store.setShoppingList(plan.id, items.filter((i) => i !== item));
  res.status(204).end();
});

export default router;
