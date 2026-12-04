// Test hồi quy cho các lỗi tìm thấy trong đợt kiểm thử (xem docs/api-changes-v2.md).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { WEEKLY_BUDGET } from '../src/data/seed.js';
import { store } from '../src/data/store.js';
import { DEFAULT_ADMIN, ensureDefaultAdmin } from '../src/services/auth.js';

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

async function call(method, path, { body, token, raw } = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: raw ?? (body && JSON.stringify(body)),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

let seq = 0;
async function register() {
  const res = await call('POST', '/auth/register', { body: { name: 'Lan', email: `lan${++seq}@example.com`, password: '123456' } });
  return res.body;
}
const loginAdmin = async () => (await call('POST', '/auth/login', { body: { email: DEFAULT_ADMIN.email, password: DEFAULT_ADMIN.password } })).body.token;

describe('sửa lỗi sau kiểm thử', () => {
  it('tài khoản bị khóa trả mã ACCOUNT_LOCKED với token cũ', async () => {
    const { token, user } = await register();
    const admin = await loginAdmin();
    await call('PATCH', `/admin/users/${user.id}`, { token: admin, body: { status: 'locked' } });
    const res = await call('GET', '/me/pantry', { token });
    assert.equal(res.status, 403);
    assert.equal(res.body.code, 'ACCOUNT_LOCKED');
    assert.equal((await call('GET', '/me/pantry', { token: 'sai' })).body.code, 'UNAUTHENTICATED');
  });

  it('PATCH tủ bếp kiểm tra tên, thêm trùng tên thì cộng dồn (quy đổi kg)', async () => {
    const { token } = await register();
    const rice = (await call('POST', '/me/pantry', { token, body: { name: 'Gạo thơm', amount: 500, unit: 'g' } })).body;
    assert.equal(rice.ingredientId, 'gao'); // khớp nguyên liệu chuẩn qua tên gọi thông dụng
    const merged = await call('POST', '/me/pantry', { token, body: { name: ' gạo THƠM ', amount: 1, unit: 'kg' } });
    assert.equal(merged.status, 200);
    assert.equal(merged.body.merged, true);
    assert.equal(merged.body.amount, rice.amount + 1000);
    assert.equal((await call('PATCH', `/me/pantry/${rice.id}`, { token, body: { name: '' } })).status, 400);
    assert.equal((await call('PATCH', `/me/pantry/${rice.id}`, { token, body: { amount: 5 } })).body.amount, 5);
  });

  it('requestId chống tạo trùng, DELETE thực đơn, ngân sách theo số ngày', async () => {
    const { token } = await register();
    const body = { days: 3, startDate: '2026-12-01', requestId: 'abc-123' };
    const first = await call('POST', '/meal-plans', { token, body });
    const again = await call('POST', '/meal-plans', { token, body });
    assert.equal(first.status, 201);
    assert.equal(again.status, 200);
    assert.equal(again.body.id, first.body.id);
    assert.equal(first.body.budget, Math.round((WEEKLY_BUDGET * 3) / 7));
    assert.equal(first.body.recipeSnapshots, undefined);
    assert.equal((await call('DELETE', `/meal-plans/${first.body.id}`, { token })).status, 204);
    assert.equal((await call('GET', '/meal-plans', { token })).body.total, 0);
  });

  it('từ chối ngày không tồn tại và giá trị lạ', async () => {
    const { token } = await register();
    assert.equal((await call('POST', '/meal-plans', { token, body: { startDate: '2026-02-31' } })).status, 400);
    assert.equal((await call('POST', '/meal-plans', { token, body: { startDate: '9999-12-31' } })).status, 400);
    const plan = (await call('POST', '/meal-plans', { token, body: {} })).body;
    const add = (extra) => call('POST', `/meal-plans/${plan.id}/shopping-list`, { token, body: { name: 'Muối', amount: 1, unit: 'gói', ...extra } });
    assert.equal((await add({ group: '__proto__' })).status, 400);
    assert.equal((await add({ group: 'constructor' })).status, 400);
    assert.equal((await add({ cost: 'abc' })).status, 400);
    assert.equal((await add({ cost: 1e308 })).status, 400);
    assert.equal((await add({ cost: 5000 })).status, 201);
    assert.equal((await call('GET', '/recipes?maxPrice=abc')).status, 400);
    assert.equal((await call('POST', '/auth/register', { body: { name: '  ', email: 'x@y.vn', password: '123456' } })).status, 400);
    assert.equal((await call('POST', '/auth/register', { body: { name: { a: 1 }, email: 'x@y.vn', password: '123456' } })).status, 400);
  });

  it('body quá lớn trả 413', async () => {
    const res = await call('POST', '/auth/register', { body: { name: 'x'.repeat(200_000), email: 'a@b.vn', password: '123456' } });
    assert.equal(res.status, 413);
    assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
  });

  it('đăng nhập sai quá 5 lần bị chặn tạm thời', async () => {
    await call('POST', '/auth/register', { body: { name: 'Khoa', email: 'khoa@example.com', password: '123456' } });
    for (let i = 0; i < 5; i++) await call('POST', '/auth/login', { body: { email: 'khoa@example.com', password: 'sai' } });
    const blocked = await call('POST', '/auth/login', { body: { email: 'khoa@example.com', password: '123456' } });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.code, 'RATE_LIMITED');
  });

  it('món tên không phải chuỗi bị từ chối, tìm kiếm không sập', async () => {
    const admin = await loginAdmin();
    const recipe = {
      id: 'mon-so', name: 123, slot: 'LUNCH', minutes: 10, pricePerServing: 10_000, calories: 100,
      ingredients: [{ name: 'Muối', amount: 1, unit: 'g', group: 'PANTRY', unitPrice: 1 }],
    };
    assert.equal((await call('POST', '/admin/recipes', { token: admin, body: recipe })).status, 400);
    assert.equal((await call('POST', '/admin/recipes', { token: admin, body: { ...recipe, name: 'Ok', slot: 'constructor' } })).status, 400);
    const badIng = { ...recipe, name: 'Ok', ingredients: [{ name: 'Muối', amount: 1, unit: 'g', group: 'PANTRY', unitPrice: 'abc' }] };
    assert.equal((await call('POST', '/admin/recipes', { token: admin, body: badIng })).status, 400);
    const created = await call('POST', '/admin/recipes', { token: admin, body: { ...recipe, name: '  Món thử  ', status: 'published' } });
    assert.equal(created.body.name, 'Món thử');
    assert.equal(created.body.status, 'published');
    assert.equal((await call('PUT', '/admin/recipes/mon-so', { token: admin, body: { name: { x: 1 } } })).status, 400);
    assert.equal((await call('GET', '/recipes?q=a')).status, 200);
  });

  it('bảo trì chặn tạo thực đơn, maxServings được áp dụng, /meta công khai', async () => {
    const { token } = await register();
    const admin = await loginAdmin();
    await call('PUT', '/admin/settings', { token: admin, body: { maxServings: 3 } });
    assert.equal((await call('GET', '/meta')).body.maxServings, 3);
    assert.equal((await call('POST', '/meal-plans', { token, body: { servings: 5 } })).status, 400);
    assert.equal((await call('PUT', '/me/preferences', { token, body: { servings: 5 } })).status, 400);
    assert.equal((await call('PUT', '/admin/settings', { token: admin, body: { autoDeduplicate: 'false' } })).status, 400);
    assert.equal((await call('PUT', '/admin/settings', { token: admin, body: { maxServings: 2.5 } })).status, 400);
    const settings = await call('PUT', '/admin/settings', { token: admin, body: { maintenanceMode: true } });
    assert.deepEqual(settings.body.supportedAiProviders, ['mock']);
    const blocked = await call('POST', '/meal-plans', { token, body: { servings: 2 } });
    assert.equal(blocked.status, 503);
    assert.equal(blocked.body.code, 'MAINTENANCE');
  });

  it('tắt autoDeduplicate thì danh sách mua sắm không trừ tủ bếp', async () => {
    const { token } = await register();
    const admin = await loginAdmin();
    // Chưa có gạo sẵn trong bếp → gạo phải mua, trừ khi tủ bếp có
    await call('PUT', '/me/preferences', { token, body: { hasBasicSeasonings: false } });
    await call('POST', '/me/pantry', { token, body: { name: 'Gạo', amount: 5, unit: 'kg' } });
    const withPantry = (await call('POST', '/meal-plans', { token, body: { days: 7 } })).body;
    assert.ok(withPantry.pantryUsedValue > 0);
    const listA = (await call('GET', `/meal-plans/${withPantry.id}/shopping-list`, { token })).body;
    assert.ok(!listA.items.some((i) => i.ingredientId === 'gao'));
    await call('PUT', '/admin/settings', { token: admin, body: { autoDeduplicate: false } });
    const noPantry = (await call('POST', '/meal-plans', { token, body: { days: 7 } })).body;
    assert.equal(noPantry.pantryUsedValue, 0);
    const listB = (await call('GET', `/meal-plans/${noPantry.id}/shopping-list`, { token })).body;
    assert.ok(listB.items.some((i) => i.ingredientId === 'gao'));
  });

  it('món bị xóa trong thực đơn vẫn xem được với available=false', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 1, startDate: '2026-12-01' } })).body;
    const id = plan.days[0].meals[0];
    const admin = await loginAdmin();
    await call('DELETE', `/admin/recipes/${id}`, { token: admin });
    const detail = await call('GET', `/meal-plans/${plan.id}`, { token });
    assert.equal(detail.body.recipes[id].available, false);
    assert.ok(detail.body.recipes[id].name);
    assert.equal((await call('GET', `/recipes/${id}`, { token })).body.available, false);
    assert.equal((await call('GET', `/recipes/${id}`)).status, 404);
  });

  it('thông báo tới người dùng, đổi tên hồ sơ, audit log, retention thật', async () => {
    const { token, user } = await register();
    const admin = await loginAdmin();
    const sent = await call('POST', '/admin/notifications', { token: admin, body: { title: 'Xin chào', body: 'Nội dung' } });
    assert.equal(sent.body.delivered, 1);
    assert.equal((await call('POST', '/admin/notifications', { token: admin, body: { title: 'a', body: 'b', target: 'vip' } })).status, 400);
    const notifs = await call('GET', '/me/notifications', { token });
    assert.equal(notifs.body.items[0].title, 'Xin chào');
    assert.equal((await call('PATCH', '/me/profile', { token, body: { name: 'Lan Anh' } })).body.user.name, 'Lan Anh');
    await call('PATCH', `/admin/users/${user.id}`, { token: admin, body: { status: 'locked', role: 'admin' } });
    const logs = (await call('GET', '/admin/audit-logs', { token: admin })).body.items;
    assert.ok(logs.some((l) => l.action === 'LOCK_USER' && l.detail === 'status: active → locked'));
    assert.ok(logs.some((l) => l.action === 'UPDATE_USER_ROLE'));
    const retention = (await call('GET', '/admin/reports/retention', { token: admin })).body;
    assert.equal(retention.day1, null);
    assert.equal((await call('GET', '/admin/dashboard/overview', { token: admin })).body.users.admins, 2);
  });
});
