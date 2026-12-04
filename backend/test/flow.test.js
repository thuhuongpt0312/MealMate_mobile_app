// Kiểm thử vòng khép kín: tạo thực đơn → đi chợ (đồ vào tủ) → nấu (trừ tủ) → đổi món (tính lại phần chưa mua).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { store } from '../src/data/store.js';
import { DEFAULT_ADMIN, ensureDefaultAdmin } from '../src/services/auth.js';
import { addDays, today } from '../src/utils/time.js';

let server;
let baseUrl;

before(() => {
  server = createApp().listen(0);
  baseUrl = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => {
  store.reset();
  ensureDefaultAdmin();
});

async function call(method, path, { body, token } = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

let seq = 0;
const register = async () => (await call('POST', '/auth/register', { body: { name: 'Mai', email: `mai${++seq}@example.com`, password: '123456' } })).body;
const loginAdmin = async () => (await call('POST', '/auth/login', { body: { email: DEFAULT_ADMIN.email, password: DEFAULT_ADMIN.password } })).body.token;

describe('tùy chọn và ước tính ngân sách', () => {
  it('lưu bữa nấu ở nhà, thời gian nấu, gia vị sẵn có; từ chối giá trị lạ', async () => {
    const { token } = await register();
    const ok = await call('PUT', '/me/preferences', { token, body: { mealSlots: ['LUNCH', 'DINNER'], maxMinutes: 30, hasBasicSeasonings: false, tastes: ['Cay'] } });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.mealSlots, ['LUNCH', 'DINNER']);
    assert.equal(ok.body.maxMinutes, 30);
    assert.equal(ok.body.hasBasicSeasonings, false);
    assert.equal((await call('PUT', '/me/preferences', { token, body: { mealSlots: [] } })).status, 400);
    assert.equal((await call('PUT', '/me/preferences', { token, body: { mealSlots: ['BRUNCH'] } })).status, 400);
    assert.equal((await call('PUT', '/me/preferences', { token, body: { maxMinutes: 5 } })).status, 400);
    assert.equal((await call('PUT', '/me/preferences', { token, body: { hasBasicSeasonings: 'yes' } })).status, 400);
  });

  it('ước tính mức tối thiểu và mức thoải mái theo số người', async () => {
    const { token } = await register();
    const two = (await call('GET', '/me/plan-estimate?days=7&servings=2', { token })).body;
    const four = (await call('GET', '/me/plan-estimate?days=7&servings=4', { token })).body;
    assert.ok(two.minimum > 0 && two.comfortable >= two.minimum);
    assert.ok(four.minimum > two.minimum * 1.5);
    assert.ok(two.perPersonDay.minimum > 20_000 && two.perPersonDay.minimum < 120_000);
    assert.equal(two.suggestedWeeklyBudget % 50_000, 0);
    assert.equal((await call('GET', '/me/plan-estimate?days=9', { token })).status, 400);
  });
});

describe('thực đơn mới', () => {
  it('có mâm cơm theo bữa, dinh dưỡng, lịch đi chợ, cách nấu', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 7 } })).body;
    assert.equal(plan.days.length, 7);
    assert.ok(plan.days.every((d) => d.slots.length === 3 && d.meals.length >= 3));
    assert.ok(plan.nutrition.average.kcal > 0 && plan.nutrition.target.kcal > 0);
    assert.equal(plan.trips.length, 2);
    assert.ok(Array.isArray(plan.warnings));
    assert.ok(plan.netCost <= plan.totalCost);

    const detail = (await call('GET', `/meal-plans/${plan.id}`, { token })).body;
    const recipe = detail.recipes[plan.days[0].slots[1].dishes[0]];
    assert.ok(recipe.steps.length > 0);
    assert.ok(recipe.nutrition.protein > 0);
    assert.ok(recipe.ingredients.every((i) => i.name && i.unit && i.unitPrice >= 0));

    const list = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body;
    assert.equal(list.total, plan.totalCost);
    assert.ok(list.items.every((i) => i.trip && i.uses.length > 0));
  });

  it('chỉ nấu trưa + tối thì không có bữa sáng', async () => {
    const { token } = await register();
    await call('PUT', '/me/preferences', { token, body: { mealSlots: ['LUNCH', 'DINNER'] } });
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3 } })).body;
    assert.ok(plan.days.every((d) => d.slots.map((s) => s.slot).join() === 'LUNCH,DINNER'));
  });
});

describe('vòng khép kín: đi chợ → tủ bếp → nấu', () => {
  it('tick đã mua thì đồ vào tủ kèm hạn dùng; bỏ tick thì lấy ra', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3 } })).body;
    const list = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body;
    const meat = list.items.find((i) => i.group === 'PROTEIN') ?? list.items[0];

    await call('PATCH', `/meal-plans/${plan.id}/shopping-list/${meat.id}`, { token, body: { bought: true } });
    let pantry = (await call('GET', '/me/pantry', { token })).body.items;
    const stored = pantry.find((p) => p.shoppingItemId === meat.id);
    assert.ok(stored);
    assert.equal(stored.amount, meat.amount);
    assert.ok(stored.expiresOn >= today());
    assert.equal(typeof stored.daysLeft, 'number');

    // Tick lại lần nữa không nhân đôi
    await call('PATCH', `/meal-plans/${plan.id}/shopping-list/${meat.id}`, { token, body: { bought: true } });
    pantry = (await call('GET', '/me/pantry', { token })).body.items;
    assert.equal(pantry.filter((p) => p.shoppingItemId === meat.id).length, 1);

    // Thêm tay cùng loại, cùng hạn: tách dòng riêng, không gộp vào lô vừa mua
    const manual = (await call('POST', '/me/pantry', { token, body: { name: stored.name, amount: 1, unit: stored.unit, expiresOn: stored.expiresOn } })).body;
    assert.ok(!manual.merged);

    await call('PATCH', `/meal-plans/${plan.id}/shopping-list/${meat.id}`, { token, body: { bought: false } });
    pantry = (await call('GET', '/me/pantry', { token })).body.items;
    assert.ok(!pantry.some((p) => p.shoppingItemId === meat.id));
    // Bỏ tick chỉ rút đúng lô đã mua, phần thêm tay vẫn còn
    assert.equal(pantry.find((p) => p.id === manual.id)?.amount, 1);
  });

  it('đã nấu thì trừ nguyên liệu khỏi tủ, bỏ đánh dấu thì hoàn lại', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3 } })).body;
    const list = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body;
    for (const item of list.items) await call('PATCH', `/meal-plans/${plan.id}/shopping-list/${item.id}`, { token, body: { bought: true } });
    const total = (items) => items.reduce((s, i) => s + i.amount, 0);
    const before = (await call('GET', '/me/pantry', { token })).body.items;

    const date = plan.days[0].date;
    const cooked = await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/LUNCH/cooked`, { token, body: { cooked: true } });
    assert.equal(cooked.status, 200);
    assert.ok(cooked.body.cooked[`${date}|LUNCH`]);
    const afterCook = (await call('GET', '/me/pantry', { token })).body.items;
    assert.ok(total(afterCook) < total(before));

    await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/LUNCH/cooked`, { token, body: { cooked: false } });
    const restored = (await call('GET', '/me/pantry', { token })).body.items;
    assert.ok(Math.abs(total(restored) - total(before)) < 0.05);

    // Đã nấu thì không đổi món được
    await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/LUNCH/cooked`, { token, body: { cooked: true } });
    const swap = await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/LUNCH`, { token, body: { dishes: ['com-ga-gung'] } });
    assert.equal(swap.status, 409);
  });

  it('đồ sắp hết hạn được đánh dấu trong tủ bếp', async () => {
    const { token } = await register();
    await call('POST', '/me/pantry', { token, body: { name: 'Ức gà', amount: 300, unit: 'g', expiresOn: addDays(today(), 1) } });
    await call('POST', '/me/pantry', { token, body: { name: 'Gạo', amount: 2, unit: 'kg' } });
    const { items } = (await call('GET', '/me/pantry', { token })).body;
    assert.equal(items[0].name, 'Ức gà');
    assert.equal(items[0].status, 'soon');
    assert.equal(items[1].status, 'ok');
    assert.equal(items[1].ingredientId, 'gao');
  });
});

describe('đổi món', () => {
  it('gợi ý món thay thế, đổi món và tính lại phần chưa mua; đồ đã mua giữ nguyên', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 7 } })).body;
    const list = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body;
    const boughtItem = list.items[0];
    await call('PATCH', `/meal-plans/${plan.id}/shopping-list/${boughtItem.id}`, { token, body: { bought: true } });

    const date = plan.days[2].date;
    const alts = (await call('GET', `/meal-plans/${plan.id}/days/${date}/slots/DINNER/alternatives`, { token })).body;
    assert.ok(alts.items.length >= 3);
    const current = plan.days[2].slots.find((s) => s.slot === 'DINNER').dishes.join();
    assert.ok(alts.items.every((a) => a.dishes.join() !== current));
    assert.ok(alts.items.every((a) => typeof a.costDelta === 'number' && a.recipes.length === a.dishes.length));
    // Gợi ý phải thật sự khác nhau: mỗi món chính tối đa 2 lần, ít nhất 3 món chính khác nhau
    const mains = alts.items.map((a) => a.recipes.find((r) => r.role !== 'RICE').id);
    assert.ok(new Set(mains).size >= 3, `món chính gợi ý: ${mains}`);
    assert.ok([...new Set(mains)].every((m) => mains.filter((x) => x === m).length <= 2));

    const choice = alts.items[0].dishes;
    const swapped = await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/DINNER`, { token, body: { dishes: choice } });
    assert.equal(swapped.status, 200);
    assert.deepEqual(swapped.body.days[2].slots.find((s) => s.slot === 'DINNER').dishes, choice);
    for (const id of choice) assert.ok(swapped.body.recipes[id]);

    const after = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body;
    assert.ok(after.items.some((i) => i.id === boughtItem.id && i.bought));
    assert.equal(swapped.body.totalCost, after.total);
    const usesDish = after.items.some((i) => !i.bought && i.uses?.some((u) => u.date === date && u.slot === 'DINNER'));
    const all = swapped.body.recipes;
    const needsShopping = choice.some((id) => all[id].ingredients.some((ing) => !ing.staple));
    assert.ok(!needsShopping || usesDish);
  });

  it('từ chối món không hợp bữa hoặc không tồn tại', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 2 } })).body;
    const date = plan.days[0].date;
    const url = `/meal-plans/${plan.id}/days/${date}/slots/DINNER`;
    assert.equal((await call('PUT', url, { token, body: { dishes: ['banh-mi-trung-bo'] } })).status, 400);
    assert.equal((await call('PUT', url, { token, body: { dishes: ['khong-co'] } })).status, 400);
    assert.equal((await call('PUT', url, { token, body: { dishes: [] } })).status, 400);
    assert.equal((await call('PUT', `/meal-plans/${plan.id}/days/2020-01-01/slots/DINNER`, { token, body: { dishes: ['com-ga-gung'] } })).status, 404);
    assert.equal((await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/BRUNCH`, { token, body: { dishes: ['com-ga-gung'] } })).status, 400);
  });
});

describe('quản trị dữ liệu món', () => {
  it('món mới dùng nguyên liệu chuẩn: giá tự tính, có cách nấu; không xóa nguyên liệu đang dùng', async () => {
    const admin = await loginAdmin();
    const created = await call('POST', '/admin/recipes', {
      token: admin,
      body: {
        name: 'Canh cải ngọt thịt bằm', slots: ['LUNCH', 'DINNER'], role: 'SOUP', minutes: 15, tags: ['thanh-dam'],
        ingredients: [{ ingredientId: 'cai-ngot', amount: 0.4 }, { ingredientId: 'thit-heo-xay', amount: 40 }],
        steps: ['Xào thịt', 'Thêm nước, nấu cải 3 phút'],
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.pricePerServing, Math.round((0.4 * 8_000 + 40 * 120) / 100) * 100);
    assert.equal(created.body.steps.length, 2);
    assert.equal(created.body.role, 'SOUP');

    assert.equal((await call('POST', '/admin/recipes', {
      token: admin, body: { name: 'Lỗi', slot: 'LUNCH', minutes: 10, ingredients: [{ ingredientId: 'khong-co', amount: 1 }] },
    })).status, 400);
    assert.equal((await call('DELETE', '/admin/ingredients/cai-ngot', { token: admin })).status, 409);

    // Đổi giá nguyên liệu → giá món đổi theo
    await call('PUT', '/admin/ingredients/cai-ngot', { token: admin, body: { unitPrice: 10_000 } });
    const updated = (await call('GET', '/admin/recipes?q=cải ngọt thịt', { token: admin })).body.items[0];
    assert.equal(updated.pricePerServing, Math.round((0.4 * 10_000 + 40 * 120) / 100) * 100);
  });

  it('danh mục nguyên liệu công khai để gợi ý khi nhập tủ bếp', async () => {
    const res = await call('GET', '/ingredients');
    assert.equal(res.status, 200);
    assert.ok(res.body.items.some((i) => i.id === 'gao' && i.unit === 'g'));
  });
});
