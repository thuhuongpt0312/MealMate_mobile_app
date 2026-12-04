import { Router } from 'express';
import { FOOD_GROUPS } from '../data/seed.js';
import { newId, store } from '../data/store.js';
import { requireAuth } from '../middleware/auth.js';
import { DAYS_PER_PLAN, MAX_DAYS_PER_PLAN, generateWeeklyPlan } from '../services/mealPlanner.js';
import { buildShoppingList, fullIngredientCost } from '../services/shoppingListBuilder.js';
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

/**
 * Món trong thực đơn: ưu tiên dữ liệu hiện tại, món đã bị xóa thì dùng bản lưu lúc tạo.
 * Món không còn phục vụ (ẩn/nháp/xóa) có available: false.
 */
export function planRecipe(plan, id) {
  const current = store.findRecipe(id);
  const recipe = current ?? plan.recipeSnapshots?.[id];
  if (!recipe) return { id, name: '(món đã bị xóa)', slot: 'LUNCH', minutes: 0, pricePerServing: 0, calories: 0, ingredients: [], available: false };
  return current?.status === 'published' ? recipe : { ...recipe, available: false };
}

// S05 → S06 → S07 · Tạo thực đơn và danh sách mua sắm đi kèm
router.post('/', (req, res) => {

  const sysSettings = store.getSettings();
  if (sysSettings?.maintenanceMode) {
    throw new HttpError(503, 'Hệ thống đang tạm bảo trì tính năng tạo thực đơn, vui lòng thử lại sau');
  }
  const maxServings = sysSettings?.maxServings ?? 10;
  const prefs = store.getPreferences(req.user.id);
  const servings = req.body?.servings ?? prefs.servings;
  if (!Number.isInteger(servings) || servings < 1 || servings > maxServings) {
    throw new HttpError(400, `Số người phải từ 1 đến ${maxServings}`);
  }
  const days = req.body?.days ?? DAYS_PER_PLAN;
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS_PER_PLAN) {
    throw new HttpError(400, `Số ngày phải từ 1 đến ${MAX_DAYS_PER_PLAN}`);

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

  const previous = [...store.listMealPlans(req.user.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const budget = prefs.weeklyBudget ? Math.round((prefs.weeklyBudget * days) / 7) : null;
  const generated = generateWeeklyPlan({
    recipes: store.listRecipes(),
    servings,
    avoid: prefs.avoid,
    startDate,
    days,
    offset: store.listMealPlans(req.user.id).length * days,
    goal: prefs.goal,
    budget,
    recentIds: previous?.days.flatMap((d) => d.meals) ?? [],
  });
  if (!generated.days[0].meals.length) throw new HttpError(422, 'Không còn món phù hợp với danh sách món cần tránh');

  const ids = [...new Set(generated.days.flatMap((d) => d.meals))];
  const meals = generated.days.flatMap((d) => d.meals).map((id) => store.findRecipe(id));
  const plan = store.addMealPlan({
    id: newId(),
    userId: req.user.id,
    servings,
    ...generated,
    budget,
    weeklyBudget: prefs.weeklyBudget ?? null,
    goal: prefs.goal,
    ingredientCost: fullIngredientCost(meals, servings),
    recipeSnapshots: Object.fromEntries(ids.map((id) => [id, structuredClone(store.findRecipe(id))])),
    ...(requestId && { requestId }),
    createdAt: new Date().toISOString(),
  });


  const meals = plan.days.flatMap((d) => d.meals).map((id) => store.findRecipe(id));
  const pantryForCalc = sysSettings?.autoDeduplicate !== false ? store.getPantry(req.user.id) : [];
  const items = buildShoppingList(meals, servings, pantryForCalc).map((i) => ({ id: newId(), ...i }));

  const items = buildShoppingList(meals, servings, store.getPantry(req.user.id), { deductPantry: settings.autoDeduplicate !== false })
    .map((i) => ({ id: newId(), ...i }));

  store.setShoppingList(plan.id, items);

  res.status(201).json(publicPlan(plan));
});

/** Bỏ trường nội bộ trước khi trả về client. */
const publicPlan = ({ recipeSnapshots, ...plan }) => plan;

// S12b · Lịch sử thực đơn, mới nhất trước
router.get('/', (req, res) => {
  const plans = [...store.listMealPlans(req.user.id)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicPlan);
  res.json({ items: plans, total: plans.length });
});

router.get('/:id', (req, res) => {
  const plan = findOwnPlan(req);
  const recipes = Object.fromEntries(plan.days.flatMap((d) => d.meals).map((id) => [id, planRecipe(plan, id)]));
  res.json({ ...publicPlan(plan), recipes });
});

router.delete('/:id', (req, res) => {
  const plan = findOwnPlan(req);
  store.deleteMealPlan(plan.id);
  res.status(204).end();
});

// S09 · Danh sách mua sắm
router.get('/:id/shopping-list', (req, res) => {
  const plan = findOwnPlan(req);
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
  };
  store.setShoppingList(plan.id, [...(store.getShoppingList(plan.id) ?? []), item]);
  res.status(201).json(item);
});

// Tick "đã mua"
router.patch('/:id/shopping-list/:itemId', (req, res) => {
  const { plan, items, item } = findShoppingItem(req);
  item.bought = requireBoolean(req.body?.bought, 'bought');
  store.setShoppingList(plan.id, items);
  res.json(item);
});

router.delete('/:id/shopping-list/:itemId', (req, res) => {
  const { plan, items, item } = findShoppingItem(req);
  store.setShoppingList(plan.id, items.filter((i) => i !== item));
  res.status(204).end();
});

export default router;
