/**
 * Nghiệp vụ thực đơn: nối bộ lên thực đơn (mealPlanner.js) với dữ liệu người dùng.
 *
 * Vòng khép kín giúp "mua đủ, không thừa":
 *   tạo thực đơn (trừ đồ trong tủ) → đi chợ, tick "đã mua" (đồ vào tủ kèm hạn dùng)
 *   → nấu xong bấm "đã nấu" (trừ nguyên liệu khỏi tủ) → tuần sau MealMate ưu tiên dùng đồ còn trong tủ.
 * Đổi món giữa chừng thì danh sách đi chợ phần CHƯA MUA được tính lại theo tủ bếp hiện tại.
 */
import { newId, store } from '../data/store.js';
import { HttpError } from '../utils/http.js';
import { addDays, DAY_MS, today } from '../utils/time.js';
import {
  alternativesFor, contextForPlan, generatePlan, gridFromPlan, minimumCost, nutritionSummary, shoppingItemsFrom, simulate,
} from './mealPlanner.js';
import { catalogIndex, findCatalogByName, publicRecipe, toIngredientUnit } from './recipeView.js';

const DEFAULT_SLOTS = ['BREAKFAST', 'LUNCH', 'DINNER'];
const dayDiff = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const round2 = (n) => Math.round(n * 100) / 100;

/** Tham số cho bộ lên thực đơn lấy từ tùy chọn và tủ bếp của người dùng. */
export function plannerParams(userId, overrides = {}) {
  const prefs = store.getPreferences(userId);
  const settings = store.getSettings();
  return {
    recipes: store.listRecipes(),
    ingredients: store.listIngredients(),
    goal: prefs.goal ?? '',
    tastes: prefs.tastes ?? [],
    avoid: prefs.avoid ?? [],
    mealSlots: prefs.mealSlots?.length ? prefs.mealSlots : DEFAULT_SLOTS,
    maxMinutes: prefs.maxMinutes ?? null,
    hasBasicSeasonings: prefs.hasBasicSeasonings !== false,
    healthConditions: prefs.healthConditions ?? [],
    // Admin tắt "tự trừ tủ bếp" thì lên thực đơn như tủ trống
    pantry: settings.autoDeduplicate === false ? [] : store.getPantry(userId),
    today: today(),
    ...overrides,
  };
}

// ---------------------------------------------------------------- Món trong thực đơn
/**
 * Món trong thực đơn: ưu tiên dữ liệu hiện tại, món đã bị xóa thì dùng bản lưu lúc tạo.
 * Món không còn phục vụ (ẩn/nháp/xóa) có available: false.
 */
export function planRecipe(plan, id) {
  const index = catalogIndex(store.listIngredients());
  const current = store.findRecipe(id);
  const raw = current ?? plan.recipeSnapshots?.[id];
  if (!raw) {
    return { id, name: '(món đã bị xóa)', slot: 'LUNCH', minutes: 0, pricePerServing: 0, calories: 0, ingredients: [], steps: [], available: false };
  }
  return publicRecipe(raw, index, current?.status === 'published' ? {} : { available: false });
}

export const planRecipes = (plan) => Object.fromEntries([...new Set(plan.days.flatMap((d) => d.meals))].map((id) => [id, planRecipe(plan, id)]));

/** Bỏ trường nội bộ trước khi trả về client. */
export const publicPlan = ({ recipeSnapshots, ...plan }) => plan;

const snapshotsFor = (ids, existing = {}) => {
  const out = { ...existing };
  for (const id of ids) {
    const r = store.findRecipe(id);
    if (r) out[id] = structuredClone(r);
  }
  return out;
};

// ---------------------------------------------------------------- Tạo thực đơn
export function createPlanForUser(user, { servings, days, startDate, requestId, mealSlots }) {
  const prefs = store.getPreferences(user.id);
  const plans = store.listMealPlans(user.id);
  const previous = [...plans].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const budget = prefs.weeklyBudget ? Math.round((prefs.weeklyBudget * days) / 7) : null;

  const result = generatePlan({
    ...plannerParams(user.id, mealSlots ? { mealSlots } : {}),
    servings,
    startDate,
    days,
    budget,
    recentIds: previous?.days.flatMap((d) => d.meals) ?? [],
    seed: `${user.id}|${plans.length}|${requestId ?? Date.now()}`,
  });
  if (result.error) throw new HttpError(422, result.error);

  const ids = [...new Set(result.plan.days.flatMap((d) => d.meals))];
  const plan = store.addMealPlan({
    id: newId(),
    userId: user.id,
    version: 2,
    servings,
    ...result.plan,
    budget,
    weeklyBudget: prefs.weeklyBudget ?? null,
    goal: prefs.goal,
    // Giữ tên trường cũ cho báo cáo admin (giá trị nguyên liệu dùng trong thực đơn)
    ingredientCost: result.plan.mealValue,
    cooked: {},
    recipeSnapshots: snapshotsFor(ids),
    ...(requestId && { requestId }),
    createdAt: new Date().toISOString(),
  });
  store.setShoppingList(plan.id, result.shoppingItems.map((i) => ({ id: newId(), ...i })));
  return plan;
}

/** Ước tính chi phí tuần cho tùy chọn hiện tại: mức tối thiểu (vẫn đủ chất, đa dạng) và mức thoải mái. */
export function estimateForUser(userId, { days, servings }) {
  const params = { ...plannerParams(userId), servings, days, startDate: today(), seed: `estimate|${userId}` };
  const minimum = minimumCost(params);
  const comfortable = generatePlan({ ...params, budget: null }).plan?.netCost ?? minimum;
  const perPersonDay = (n) => Math.round(n / Math.max(1, days * servings) / 100) * 100;
  return {
    days,
    servings,
    minimum,
    comfortable: Math.max(comfortable, minimum),
    perPersonDay: { minimum: perPersonDay(minimum), comfortable: perPersonDay(Math.max(comfortable, minimum)) },
    // Gợi ý làm tròn lên 50.000đ để dễ nhớ
    suggestedWeeklyBudget: Math.ceil((Math.max(comfortable, minimum) * 7) / days / 50_000) * 50_000,
  };
}

// ---------------------------------------------------------------- Đổi món, tính lại đi chợ
function requireV2(plan) {
  if (!plan.days.every((d) => Array.isArray(d.slots))) {
    throw new HttpError(409, 'Thực đơn này tạo bằng phiên bản cũ nên không đổi món được. Hãy tạo thực đơn mới.');
  }
}

function locate(plan, date, slot, { allowNewSlot = false } = {}) {
  const d = plan.days.findIndex((x) => x.date === date);
  if (d < 0) throw new HttpError(404, 'Ngày không nằm trong thực đơn');
  const slots = plan.mealSlots ?? DEFAULT_SLOTS;
  if (!slots.includes(slot)) {
    if (!allowNewSlot) throw new HttpError(400, 'Bữa này không có trong thực đơn', { allowed: slots });
    // Thêm 1 bữa mà thực đơn chưa có (ví dụ thực đơn chỉ có trưa, thêm bữa tối hôm nay)
    plan.mealSlots = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'].filter((s) => s === slot || slots.includes(s));
  }
  return { d, day: plan.days[d] };
}

/**
 * Tính lại danh sách đi chợ phần chưa mua theo tủ bếp HIỆN TẠI cho các bữa chưa nấu từ hôm nay.
 * Món đã tick "đã mua" và món tự thêm tay được giữ nguyên.
 */
export function rebuildShopping(plan) {
  const fromDay = Math.min(plan.days.length, Math.max(0, dayDiff(plan.startDate, today())));
  const { ctx, compiledById } = contextForPlan(plan, plannerParams(plan.userId, { fromDay }));
  const fullGrid = gridFromPlan(ctx, plan, compiledById);
  const grid = gridFromPlan(ctx, plan, compiledById, { skipCooked: true }).map((row, d) => (d < fromDay ? row.map(() => null) : row));
  const sim = simulate(ctx, grid, { collect: true });

  const existing = store.getShoppingList(plan.id) ?? [];
  const keep = existing.filter((i) => i.bought || i.auto === false);
  const fresh = shoppingItemsFrom(ctx, sim).map((i) => ({ id: newId(), ...i }));
  store.setShoppingList(plan.id, [...keep, ...fresh]);

  const boughtAuto = keep.filter((i) => i.auto !== false).reduce((s, i) => s + (i.cost ?? 0), 0);
  plan.totalCost = Math.round(boughtAuto + sim.purchaseCost);
  plan.netCost = Math.round(plan.totalCost - sim.carryValue);
  plan.carryoverValue = Math.round(sim.carryValue);
  plan.wasteValue = Math.round(sim.waste);
  plan.mealValue = Math.round(simulate(ctx, fullGrid).mealValue);
  plan.ingredientCost = plan.mealValue;
  plan.nutrition = nutritionSummary(ctx, fullGrid);
  plan.warnings = (plan.warnings ?? []).filter((w) => w.code !== 'OVER_BUDGET');
  if (plan.budget && plan.netCost > plan.budget * 1.02 && !plan.warnings.some((w) => w.code === 'BUDGET_TOO_LOW')) {
    plan.warnings.push({ code: 'OVER_BUDGET', message: `Thực đơn vượt ngân sách ${(plan.netCost - plan.budget).toLocaleString('vi-VN')}đ.` });
  }
  plan.updatedAt = new Date().toISOString();
  store.saveMealPlan(plan);
  return plan;
}

/** Gợi ý món thay thế cho 1 bữa (xét cả thực đơn: ngân sách, lặp món, tận dụng nguyên liệu). */
export function alternatives(plan, date, slot) {
  requireV2(plan);
  const { d } = locate(plan, date, slot);
  const { ctx, compiledById } = contextForPlan(plan, plannerParams(plan.userId));
  const s = ctx.slots.indexOf(slot);
  if (s < 0) return [];
  const grid = gridFromPlan(ctx, plan, compiledById);
  const index = catalogIndex(store.listIngredients());
  return alternativesFor(ctx, grid, d, s, 8).map(({ combo, costDelta }) => ({
    dishes: combo.ids,
    recipes: combo.ids.map((id) => publicRecipe(store.findRecipe(id), index)),
    costDelta,
    kcal: Math.round(combo.kcal),
    protein: Math.round(combo.protein),
    minutes: combo.minutes,
  }));
}

function validateDishes(dishes, slot) {
  if (!Array.isArray(dishes) || !dishes.length || dishes.length > 4 || dishes.some((id) => typeof id !== 'string')) {
    throw new HttpError(400, 'dishes phải là mảng 1–4 mã món');
  }
  for (const id of dishes) {
    const r = store.findRecipe(id);
    if (!r || r.status !== 'published') throw new HttpError(400, `Món ${id} không tồn tại hoặc chưa được duyệt`);
    const slots = r.slots?.length ? r.slots : [r.slot];
    if (r.role !== 'RICE' && !slots.includes(slot)) throw new HttpError(400, `Món "${r.name}" không dùng cho bữa này`);
  }
}

/**
 * Đổi món của 1 bữa (hoặc thêm bữa mới vào ngày đó). `dishes` = danh sách mã món (ví dụ [món mặn, canh, cơm]).
 * `servings`: bữa này nấu cho số người khác cả thực đơn (ví dụ có khách); bỏ trống = giữ nguyên.
 */
export function swapSlot(plan, date, slot, dishes, { servings } = {}) {
  requireV2(plan);
  if (servings !== undefined && servings !== null) {
    const { maxServings } = store.getSettings();
    if (!Number.isInteger(servings) || servings < 1 || servings > maxServings) throw new HttpError(400, `Số người phải từ 1 đến ${maxServings}`);
  }
  if (plan.cooked?.[`${date}|${slot}`]) throw new HttpError(409, 'Bữa này đã nấu, không đổi món được');
  validateDishes(dishes, slot);
  const { day } = locate(plan, date, slot, { allowNewSlot: true });
  let entry = day.slots.find((x) => x.slot === slot);
  if (entry) entry.dishes = [...dishes];
  else day.slots.push((entry = { slot, dishes: [...dishes] }));
  if (servings === null || servings === plan.servings) delete entry.servings;
  else if (servings !== undefined) entry.servings = servings;
  day.slots.sort((a, b) => ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'].indexOf(a.slot) - ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'].indexOf(b.slot));
  day.meals = [...new Set(day.slots.flatMap((x) => x.dishes))];
  plan.recipeSnapshots = snapshotsFor(dishes, plan.recipeSnapshots);
  plan.swaps = (plan.swaps ?? 0) + 1;
  return rebuildShopping(plan);
}

// ---------------------------------------------------------------- Đã nấu → trừ tủ bếp
function pantryMatches(index, pantry, ing) {
  return pantry
    .map((item) => {
      const cat = (item.ingredientId && index.byId.get(item.ingredientId)) || findCatalogByName(index, item.name);
      if (cat?.id !== ing.id) return null;
      const factor = toIngredientUnit(1, item.unit, ing); // 1 đơn vị trong tủ = factor đơn vị catalog
      return factor ? { item, factor } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (a.item.expiresOn ?? '9999').localeCompare(b.item.expiresOn ?? '9999'));
}

/** Đánh dấu đã nấu / chưa nấu một bữa; trừ (hoặc hoàn lại) nguyên liệu trong tủ bếp. */
export function setCooked(plan, date, slot, cooked) {
  requireV2(plan);
  const { day } = locate(plan, date, slot);
  const key = `${date}|${slot}`;
  plan.cooked ??= {};
  const pantry = store.getPantry(plan.userId);

  if (cooked && !plan.cooked[key]) {
    const entry = day.slots.find((x) => x.slot === slot);
    if (!entry) throw new HttpError(404, 'Bữa này không có món');
    const { ctx, compiledById } = contextForPlan(plan, plannerParams(plan.userId));
    const deductions = [];
    for (const id of entry.dishes) {
      const dish = compiledById.get(id);
      if (!dish) continue;
      for (const { ing, amount } of dish.lines) {
        if (ing.staple && ctx.hasStaples) continue;
        let need = amount * (entry.servings ?? plan.servings);
        for (const { item, factor } of pantryMatches(ctx.index, pantry, ing)) {
          if (need <= 1e-9) break;
          const available = item.amount * factor;
          const take = Math.min(available, need);
          need -= take;
          const takeInItemUnit = round2(take / factor);
          item.amount = round2(item.amount - takeInItemUnit);
          deductions.push({ pantryId: item.id, amount: takeInItemUnit, snapshot: { ...item, amount: 0 } });
        }
      }
    }
    store.setPantry(plan.userId, pantry.filter((i) => i.amount > 0.0001));
    plan.cooked[key] = { at: new Date().toISOString(), deductions };
  } else if (!cooked && plan.cooked[key]) {
    for (const { pantryId, amount, snapshot } of plan.cooked[key].deductions ?? []) {
      const item = pantry.find((i) => i.id === pantryId);
      if (item) item.amount = round2(item.amount + amount);
      else pantry.push({ ...snapshot, id: pantryId, amount });
    }
    store.setPantry(plan.userId, pantry);
    delete plan.cooked[key];
  }
  store.saveMealPlan(plan);
  return plan;
}

// ---------------------------------------------------------------- Đã mua → vào tủ bếp
/** Tick "đã mua": đồ vào tủ bếp kèm hạn dùng; bỏ tick thì lấy lại phần đó ra khỏi tủ. */
export function syncBoughtToPantry(plan, item) {
  // Món được tick tự động khi quét hóa đơn: đồ đã vào tủ theo dòng hóa đơn → bỏ tick không rút gì khỏi tủ
  if (item.boughtVia === 'receipt') {
    if (!item.bought) delete item.boughtVia;
    return;
  }
  const pantry = store.getPantry(plan.userId);
  const rest = pantry.filter((p) => p.shoppingItemId !== item.id);
  if (item.bought) {
    const index = catalogIndex(store.listIngredients());
    const cat = (item.ingredientId && index.byId.get(item.ingredientId)) || findCatalogByName(index, item.name);
    const days = cat ? (item.frozen && cat.shelfLifeFreezerDays ? cat.shelfLifeFreezerDays : cat.shelfLifeFridgeDays) : null;
    rest.push({
      id: newId(),
      name: cat?.name ?? item.name,
      amount: item.amount,
      unit: item.unit,
      ...(cat && { ingredientId: cat.id }),
      ...(days !== null && { expiresOn: addDays(today(), days) }),
      ...(item.frozen && { frozen: true }),
      addedOn: today(),
      source: 'shopping',
      shoppingItemId: item.id,
      planId: plan.id,
    });
  }
  store.setPantry(plan.userId, rest);
}

// ---------------------------------------------------------------- Chọn nhanh 1 bữa ("tối nay nấu món này")
/**
 * Người dùng chọn 1 mâm gợi ý cho bữa `slot` ngày `date`:
 * - đã có thực đơn chứa ngày đó → đổi đúng bữa đó (thêm bữa nếu thực đơn chưa có);
 * - chưa có → tạo thực đơn 1 ngày chỉ có bữa này.
 * Cả hai cách đều tính lại danh sách đi chợ phần chưa mua theo tủ bếp, và dùng được "Đã nấu" để trừ tủ.
 * Trả về { plan, toBuy } với `toBuy` = các dòng chưa mua phục vụ đúng bữa này.
 */
export function chooseMeal(user, { date, slot, dishes, servings }) {
  validateDishes(dishes, slot);
  const covering = store.listMealPlans(user.id)
    .filter((p) => p.days.every((d) => Array.isArray(d.slots)) && p.days.some((d) => d.date === date))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  let plan;
  if (covering) {
    plan = swapSlot(covering, date, slot, dishes, { servings });
  } else {
    const prefs = store.getPreferences(user.id);
    const created = createPlanForUser(user, { servings: servings ?? prefs.servings, days: 1, startDate: date, mealSlots: [slot] });
    plan = swapSlot(created, date, slot, dishes);
  }
  const toBuy = (store.getShoppingList(plan.id) ?? [])
    .filter((i) => !i.bought && i.uses?.some((u) => u.date === date && u.slot === slot));
  return { plan, toBuy };
}
