import { Router } from 'express';
import { FOOD_GROUPS, MEAL_SLOTS } from '../data/seed.js';
import { newId, store } from '../data/store.js';
import { requireAdmin } from '../middleware/auth.js';
import { dailyActivity, overview, popularRecipes, retention } from '../services/adminStats.js';
import { fullIngredientCost } from '../services/shoppingListBuilder.js';
import { publicUser } from '../services/auth.js';
import { HttpError } from '../utils/http.js';
import {
  isKeyOf, requireBoolean, requireFields, requireNumberInRange, requireText,
} from '../utils/validate.js';

/**
 * API cho trang quản trị (admin dashboard trên mobile & web).
 * Tất cả route cần token của tài khoản role = admin.
 */
const router = Router();
router.use(requireAdmin);

const RECIPE_STATUSES = ['draft', 'published', 'hidden'];
const AI_PROVIDERS = ['mock', 'gemini', 'openai'];
/** Provider thực sự được bộ tạo thực đơn dùng; các provider khác mới chỉ lưu cấu hình. */
const SUPPORTED_AI_PROVIDERS = ['mock'];

function paginate(list, query) {

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(query.limit, 10) || 20));

  const parsedLimit = Number.parseInt(query.limit, 10);
  const limit = Number.isNaN(parsedLimit) ? 20 : Math.min(100, Math.max(1, parsedLimit));
  const lastPage = Math.max(1, Math.ceil(list.length / limit));
  const page = Math.min(lastPage, Math.max(1, Number.parseInt(query.page, 10) || 1));

  return { items: list.slice((page - 1) * limit, page * limit), page, limit, total: list.length };
}

function logAction(req, action, target, detail = '') {
  store.addAuditLog({
    adminEmail: req.user?.email ?? 'admin',
    action,
    target,
    detail,
  });
}

function slugify(text) {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------- Tổng quan ----------
router.get('/dashboard/overview', (req, res) => {
  res.json(overview());
});

router.get('/dashboard/activity', (req, res) => {
  const days = Math.min(90, Math.max(1, Number.parseInt(req.query.days, 10) || 7));
  res.json({ days, items: dailyActivity(days) });
});

router.get('/dashboard/popular-recipes', (req, res) => {
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 5));
  res.json({ items: popularRecipes(limit) });
});

// ---------- Người dùng ----------
router.get('/users', (req, res) => {
  const { q, status, role } = req.query;
  const keyword = q?.toString().trim().toLowerCase();
  const users = store.listUsers()
    .filter((u) => (!status || u.status === status)
      && (!role || u.role === role)
      && (!keyword || String(u.name).toLowerCase().includes(keyword) || u.email.includes(keyword)))
    .map((u) => ({
      ...publicUser(u),
      pantryCount: store.getPantry(u.id).length,
      mealPlanCount: store.listMealPlans(u.id).length,
    }));
  res.json(paginate(users, req.query));
});

router.get('/users/:id', (req, res) => {
  const user = store.findUserById(req.params.id);
  if (!user) throw new HttpError(404, 'Không tìm thấy người dùng');
  const plans = store.listMealPlans(user.id);
  res.json({
    ...publicUser(user),
    preferences: store.getPreferences(user.id),
    pantryCount: store.getPantry(user.id).length,
    mealPlanCount: plans.length,
    lastPlanAt: plans.map((p) => p.createdAt).sort().at(-1) ?? null,
  });
});

// Khóa / mở khóa tài khoản, đổi quyền
router.patch('/users/:id', (req, res) => {
  const user = store.findUserById(req.params.id);
  if (!user) throw new HttpError(404, 'Không tìm thấy người dùng');
  const { status, role } = req.body ?? {};
  if (status !== undefined && !['active', 'locked'].includes(status)) throw new HttpError(400, 'status phải là active hoặc locked');
  if (role !== undefined && !['user', 'admin'].includes(role)) throw new HttpError(400, 'role phải là user hoặc admin');
  if (user.id === req.user.id && (status === 'locked' || role === 'user')) {
    throw new HttpError(400, 'Không thể tự khóa hoặc tự hạ quyền tài khoản đang đăng nhập');
  }
  const before = { status: user.status, role: user.role };
  store.updateUser(user.id, { ...(status && { status }), ...(role && { role }) });
  // Ghi riêng từng thay đổi thật sự, kèm giá trị trước → sau
  if (status && status !== before.status) {
    logAction(req, status === 'locked' ? 'LOCK_USER' : 'UNLOCK_USER', user.email, `status: ${before.status} → ${status}`);
  }
  if (role && role !== before.role) {
    logAction(req, 'UPDATE_USER_ROLE', user.email, `role: ${before.role} → ${role}`);
  }
  res.json({
    ...publicUser(user),
    pantryCount: store.getPantry(user.id).length,
    mealPlanCount: store.listMealPlans(user.id).length,
  });
});

// ---------- Công thức món ăn ----------
function validateRecipe(body, { partial }) {
  if (!partial) requireFields(body, ['id', 'name', 'slot', 'minutes', 'pricePerServing', 'calories', 'ingredients']);
  if (body.id !== undefined && (typeof body.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(body.id))) throw new HttpError(400, 'id chỉ gồm chữ thường, số và dấu -');
  if (body.name !== undefined) body.name = requireText(body.name, 'Tên món', { max: 80 });
  if (body.slot !== undefined && !isKeyOf(MEAL_SLOTS, body.slot)) throw new HttpError(400, 'slot không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
  if (body.minutes !== undefined) requireNumberInRange(body.minutes, 'Thời gian (phút)', 1, 1440, { integer: true });
  if (body.pricePerServing !== undefined) requireNumberInRange(body.pricePerServing, 'Giá mỗi phần', 1, 10_000_000, { integer: true });
  if (body.calories !== undefined) requireNumberInRange(body.calories, 'Calo', 1, 10_000, { integer: true });
  if (body.status !== undefined && !RECIPE_STATUSES.includes(body.status)) {
    throw new HttpError(400, 'status không hợp lệ', { allowed: RECIPE_STATUSES });
  }
  if (body.imageUrl !== undefined && body.imageUrl !== null && body.imageUrl !== '') {
    if (typeof body.imageUrl !== 'string' || !/^https?:\/\/\S+$/i.test(body.imageUrl.trim())) {
      throw new HttpError(400, 'imageUrl phải bắt đầu bằng http:// hoặc https://');
    }
  }
  if (body.ingredients !== undefined) {
    if (!Array.isArray(body.ingredients) || !body.ingredients.length) throw new HttpError(400, 'ingredients phải là mảng có ít nhất 1 phần tử');
    if (body.ingredients.length > 50) throw new HttpError(400, 'Tối đa 50 nguyên liệu');
    body.ingredients = body.ingredients.map((ing, i) => {
      const row = `Nguyên liệu dòng ${i + 1}`;
      if (!ing || typeof ing !== 'object') throw new HttpError(400, `${row} không hợp lệ`);
      requireFields(ing, ['name', 'amount', 'unit', 'group', 'unitPrice']);
      requireNumberInRange(ing.amount, `${row}: số lượng`, 0.001, 100_000);
      requireNumberInRange(ing.unitPrice, `${row}: đơn giá`, 0, 10_000_000);
      if (!isKeyOf(FOOD_GROUPS, ing.group)) throw new HttpError(400, `${row}: nhóm không hợp lệ`, { allowed: Object.keys(FOOD_GROUPS) });
      return {
        name: requireText(ing.name, `${row}: tên`, { max: 60 }),
        amount: ing.amount,
        unit: requireText(ing.unit, `${row}: đơn vị`, { max: 20 }),
        group: ing.group,
        unitPrice: ing.unitPrice,
      };
    });
  }
}

const pickRecipe = (body) => {
  const fields = ['name', 'slot', 'minutes', 'pricePerServing', 'calories', 'ingredients', 'status', 'imageUrl'];
  const picked = Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
  if (typeof picked.imageUrl === 'string') {
    picked.imageUrl = picked.imageUrl.trim() || null;
  }
  return picked;
};

router.get('/recipes', (req, res) => {
  const { status, slot, q } = req.query;
  const keyword = q?.toString().trim().toLowerCase();
  const recipes = store.listRecipes().filter((r) => (!status || r.status === status)
    && (!slot || r.slot === slot)
    && (!keyword || String(r.name).toLowerCase().includes(keyword)));
  res.json(paginate(recipes, req.query));
});

router.post('/recipes', (req, res) => {
  const body = req.body ?? {};
  const generatedId = (typeof body.id === 'string' && body.id.trim()) || slugify(typeof body.name === 'string' ? body.name : '');
  const normalized = { ...body, id: generatedId };
  validateRecipe(normalized, { partial: false });
  if (store.findRecipe(normalized.id)) throw new HttpError(409, 'id món đã tồn tại');
  const recipe = store.addRecipe({ id: normalized.id, status: 'draft', ...pickRecipe(normalized) });
  logAction(req, 'CREATE_RECIPE', recipe.id, recipe.name);
  res.status(201).json(recipe);
});

router.put('/recipes/:id', (req, res) => {
  if (!store.findRecipe(req.params.id)) throw new HttpError(404, 'Không tìm thấy món');
  const body = req.body ?? {};
  const validated = { ...body, id: undefined };
  validateRecipe(validated, { partial: true });
  const updated = store.updateRecipe(req.params.id, pickRecipe(validated));
  logAction(req, 'UPDATE_RECIPE', updated.id, updated.name);
  res.json(updated);
});

// Duyệt / ẩn món
router.patch('/recipes/:id/status', (req, res) => {
  if (!store.findRecipe(req.params.id)) throw new HttpError(404, 'Không tìm thấy món');
  if (!RECIPE_STATUSES.includes(req.body?.status)) throw new HttpError(400, 'status không hợp lệ', { allowed: RECIPE_STATUSES });
  const updated = store.updateRecipe(req.params.id, { status: req.body.status });
  logAction(req, 'CHANGE_RECIPE_STATUS', updated.id, `${updated.name} -> ${updated.status}`);
  res.json(updated);
});

router.delete('/recipes/:id', (req, res) => {
  const existing = store.findRecipe(req.params.id);
  if (!existing || !store.deleteRecipe(req.params.id)) throw new HttpError(404, 'Không tìm thấy món');
  logAction(req, 'DELETE_RECIPE', req.params.id, existing.name);
  res.status(204).end();
});

// ---------- Kho nguyên liệu chuẩn ----------
function validateIngredient(body, { partial }) {
  if (!partial) requireFields(body, ['name', 'unit', 'group', 'unitPrice']);
  if (body.name !== undefined) requireText(body.name, 'Tên nguyên liệu', { max: 60 });
  if (body.unit !== undefined) requireText(body.unit, 'Đơn vị', { max: 20 });
  if (body.group !== undefined && !isKeyOf(FOOD_GROUPS, body.group)) {
    throw new HttpError(400, 'group không hợp lệ', { allowed: Object.keys(FOOD_GROUPS) });
  }
  if (body.unitPrice !== undefined) requireNumberInRange(body.unitPrice, 'Đơn giá', 0.01, 10_000_000);
  for (const field of ['shelfLifeFridgeDays', 'shelfLifeFreezerDays']) {
    if (body[field] !== undefined) requireNumberInRange(body[field], field, 0, 3650, { integer: true });
  }
}

router.get('/ingredients', (req, res) => {
  const { group, q } = req.query;
  const keyword = q?.toString().trim().toLowerCase();
  const items = store.listIngredients().filter((ing) => (!group || ing.group === group)
    && (!keyword || String(ing.name).toLowerCase().includes(keyword)));
  res.json(paginate(items, req.query));
});

router.post('/ingredients', (req, res) => {
  const body = req.body ?? {};
  validateIngredient(body, { partial: false });
  const baseSlug = slugify(body.id || body.name) || newId().slice(0, 8);
  const id = store.findIngredient(baseSlug) ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
  const created = store.addIngredient({
    id,
    name: body.name.toString().trim(),
    unit: body.unit.toString().trim(),
    group: body.group,
    unitPrice: Number(body.unitPrice),
    shelfLifeFridgeDays: Number(body.shelfLifeFridgeDays ?? 7),
    shelfLifeFreezerDays: Number(body.shelfLifeFreezerDays ?? 0),
  });
  logAction(req, 'CREATE_INGREDIENT', created.id, `${created.name} (${created.unitPrice}đ/${created.unit})`);
  res.status(201).json(created);
});

router.put('/ingredients/:id', (req, res) => {
  const existing = store.findIngredient(req.params.id);
  if (!existing) throw new HttpError(404, 'Không tìm thấy nguyên liệu');
  const body = req.body ?? {};
  validateIngredient(body, { partial: true });
  const patch = {};
  if (body.name !== undefined) patch.name = body.name.toString().trim();
  if (body.unit !== undefined) patch.unit = body.unit.toString().trim();
  if (body.group !== undefined) patch.group = body.group;
  if (body.unitPrice !== undefined) patch.unitPrice = Number(body.unitPrice);
  if (body.shelfLifeFridgeDays !== undefined) patch.shelfLifeFridgeDays = Number(body.shelfLifeFridgeDays);
  if (body.shelfLifeFreezerDays !== undefined) patch.shelfLifeFreezerDays = Number(body.shelfLifeFreezerDays);
  const updated = store.updateIngredient(req.params.id, patch);
  logAction(req, 'UPDATE_INGREDIENT', updated.id, `${updated.name} (${updated.unitPrice}đ/${updated.unit})`);
  res.json(updated);
});

router.delete('/ingredients/:id', (req, res) => {
  const existing = store.findIngredient(req.params.id);
  if (!existing || !store.deleteIngredient(req.params.id)) throw new HttpError(404, 'Không tìm thấy nguyên liệu');
  logAction(req, 'DELETE_INGREDIENT', req.params.id, existing.name);
  res.status(204).end();
});

// ---------- Thực đơn ----------
router.get('/meal-plans', (req, res) => {
  const plans = store.listMealPlans()
    .filter((p) => !req.query.userId || p.userId === req.query.userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ days, recipeSnapshots, ...summary }) => ({
      ...summary,
      dayCount: days?.length ?? 0,
      userName: store.findUserById(summary.userId)?.name ?? 'Người dùng',
    }));
  res.json(paginate(plans, req.query));
});

// ---------- Báo cáo chi phí & Xuất CSV thật ----------
function computeCostReport(period = 'month') {
  const daysWindow = period === 'week' ? 7 : period === 'quarter' ? 90 : 30;
  const cutoff = new Date(Date.now() - daysWindow * 86_400_000).toISOString();
  const plans = store.listMealPlans().filter((p) => p.createdAt >= cutoff);

  const groupTotals = Object.fromEntries(Object.keys(FOOD_GROUPS).map((g) => [g, 0]));
  for (const plan of plans) {
    const items = store.getShoppingList(plan.id) ?? [];
    for (const item of items) {
      const g = isKeyOf(FOOD_GROUPS, item.group) ? item.group : 'OTHER';
      groupTotals[g] = (groupTotals[g] ?? 0) + (item.cost ?? 0);
    }
  }

  const totalPlanCost = plans.reduce((sum, p) => sum + (p.totalCost ?? 0), 0);
  const totalShoppingSpent = Object.values(groupTotals).reduce((a, b) => a + b, 0);
  // Tiết kiệm nhờ tủ bếp = tiền nguyên liệu nếu mua đủ − tiền nguyên liệu tự động cần mua (cùng một bảng giá nguyên liệu)
  const savedByPantry = plans.reduce((sum, p) => {
    const full = p.ingredientCost ?? fullIngredientCost(
      p.days.flatMap((d) => d.meals).map((id) => store.findRecipe(id) ?? p.recipeSnapshots?.[id]).filter(Boolean),
      p.servings,
    );
    const items = store.getShoppingList(p.id) ?? [];
    const autoItems = items.some((i) => 'auto' in i) ? items.filter((i) => i.auto) : items;
    return sum + Math.max(0, full - autoItems.reduce((s, i) => s + (i.cost ?? 0), 0));
  }, 0);
  const withinBudgetCount = plans.filter((p) => !p.budget || p.totalCost <= p.budget).length;

  return {
    period,
    planCount: plans.length,
    withinBudgetCount,
    totalPlanCost,
    totalSpent: totalShoppingSpent,
    savedByPantry,
    averagePerPlan: plans.length ? Math.round(totalPlanCost / plans.length) : 0,
    byGroup: Object.keys(FOOD_GROUPS).map((group) => ({
      group,
      label: FOOD_GROUPS[group],
      amount: groupTotals[group] ?? 0,
    })),
  };
}

router.get('/reports/cost', (req, res) => {
  const period = ['week', 'month', 'quarter'].includes(req.query.period) ? req.query.period : 'month';
  res.json(computeCostReport(period));
});

router.get('/reports/retention', (req, res) => {
  res.json(retention());
});

router.get('/reports/export', (req, res) => {
  const period = ['week', 'month', 'quarter'].includes(req.query.period) ? req.query.period : 'month';
  const report = computeCostReport(period);
  const lines = [
    'Nhóm thực phẩm,Mã nhóm,Chi phí mua sắm (VNĐ)',
    ...report.byGroup.map((g) => `"${g.label}",${g.group},${g.amount}`),
    `"Tổng chi phí thực đơn",TOTAL_PLAN,${report.totalPlanCost}`,
    `"Tổng chi phí đi chợ (sau trừ tủ bếp)",TOTAL_SHOPPING,${report.totalSpent}`,
    `"Tiết kiệm nhờ tủ bếp",SAVED_PANTRY,${report.savedByPantry}`,
  ];
  logAction(req, 'EXPORT_REPORT', `cost-${period}`, `${report.planCount} thực đơn`);
  res.json({
    format: 'csv',
    filename: `mealmate-report-${period}.csv`,
    content: lines.join('\n'),
  });
});

// ---------- Thông báo hệ thống ----------
router.get('/notifications', (req, res) => {
  const items = store.listNotifications();
  res.json({ items, total: items.length });
});

router.post('/notifications', (req, res) => {
  const body = req.body ?? {};
  requireFields(body, ['title', 'body']);
  const title = requireText(body.title, 'Tiêu đề', { max: 120 });
  const message = requireText(body.body, 'Nội dung', { max: 1000 });
  const target = body.target ?? 'all';
  if (target !== 'all') throw new HttpError(400, 'target hiện chỉ hỗ trợ "all"');
  const activeUsers = store.listUsers().filter((u) => u.role === 'user' && u.status === 'active').length;
  const created = store.addNotification({ title, body: message, target, delivered: activeUsers });
  logAction(req, 'SEND_NOTIFICATION', created.target, created.title);
  res.status(201).json(created);
});

// ---------- Cài đặt hệ thống ----------
const settingsResponse = (settings) => ({ ...settings, supportedAiProviders: SUPPORTED_AI_PROVIDERS });

router.get('/settings', (req, res) => {
  res.json(settingsResponse(store.getSettings()));
});

router.put('/settings', (req, res) => {
  const body = req.body ?? {};
  const patch = {};
  if (body.defaultWeeklyBudget !== undefined) {
    requireNumberInRange(body.defaultWeeklyBudget, 'Ngân sách tuần mặc định', 1, 1_000_000_000, { integer: true });
    patch.defaultWeeklyBudget = body.defaultWeeklyBudget;
  }
  if (body.maxServings !== undefined) {
    requireNumberInRange(body.maxServings, 'Khẩu phần tối đa', 1, 30, { integer: true });
    patch.maxServings = body.maxServings;
  }
  if (body.warningDays !== undefined) {
    requireNumberInRange(body.warningDays, 'Ngưỡng cảnh báo', 1, 30, { integer: true });
    patch.warningDays = body.warningDays;
  }
  if (body.autoDeduplicate !== undefined) {
    patch.autoDeduplicate = requireBoolean(body.autoDeduplicate, 'autoDeduplicate');
  }
  if (body.aiProvider !== undefined) {
    if (!AI_PROVIDERS.includes(body.aiProvider)) {
      throw new HttpError(400, 'aiProvider không hợp lệ', { allowed: AI_PROVIDERS });
    }
    patch.aiProvider = body.aiProvider;
  }
  if (body.maintenanceMode !== undefined) {
    patch.maintenanceMode = requireBoolean(body.maintenanceMode, 'maintenanceMode');
  }
  const updated = store.updateSettings(patch);
  logAction(req, 'UPDATE_SETTINGS', 'system',
    `budget=${updated.defaultWeeklyBudget}, maxServings=${updated.maxServings}, ai=${updated.aiProvider}, maintenance=${updated.maintenanceMode}`);
  res.json(settingsResponse(updated));
});

// ---------- Nhật ký thao tác Admin ----------
router.get('/audit-logs', (req, res) => {
  res.json(paginate(store.listAuditLogs(), req.query));
});

export default router;
