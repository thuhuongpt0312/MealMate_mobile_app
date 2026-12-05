// Quét hóa đơn / ảnh đồ mua: dùng model giả (không gọi Gemini thật) để kiểm tra harness:
// đọc ảnh → nhận diện nguyên liệu (khớp danh mục / học bí danh / tạo mới) → xác nhận → tủ bếp, chi tiêu, giá, đi chợ.
import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { store } from '../src/data/store.js';
import { ensureDefaultAdmin } from '../src/services/auth.js';
import { setModelClient } from '../src/services/gemini.js';
import { resetScans } from '../src/services/purchaseScan.js';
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
  resetScans();
});
afterEach(() => setModelClient(null));

async function call(method, path, { body, token } = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

let seq = 0;
const register = async () => (await call('POST', '/auth/register', { body: { name: 'Lan', email: `scan${++seq}@example.com`, password: '123456' } })).body;
const IMAGE = `data:image/jpeg;base64,${Buffer.from('anh-hoa-don-gia').toString('base64')}`;

const RECEIPT = {
  kind: 'receipt',
  store: 'Bách Hóa Xanh',
  date: today(),
  total: 213000,
  items: [
    { text: 'THIT HEO XAY 0.352KG', name: 'thịt heo xay', amount: 352, unit: 'g', price: 42240, food: true, confident: true },
    { text: 'CA CHUA BEEF', name: 'cà chua', amount: 500, unit: 'g', price: 15000, food: true, confident: true },
    { text: 'MANG TAY XANH DL 250G', name: 'măng tây', amount: 250, unit: 'g', price: 37500, food: true, confident: true },
    { text: 'DAU PHU NON 2 MIENG', name: 'đậu hũ non', amount: 2, unit: 'miếng', price: 9000, food: true, confident: true },
    { text: 'NUOC RUA CHEN SUNLIGHT', name: 'nước rửa chén', amount: 1, unit: 'chai', price: 32000, food: false, confident: true },
  ],
};

/** Model giả: trả kết quả theo tác vụ harness giao (đọc ảnh / phân loại nguyên liệu). */
function fakeModel({ receipt = RECEIPT, classify } = {}) {
  const calls = [];
  setModelClient(async (request) => {
    calls.push(structuredClone(request));
    let out;
    if (request.task === 'read_purchase') out = receipt;
    else if (request.task === 'classify_ingredients') {
      const { items, known } = JSON.parse(request.contents[0].parts[0].text);
      out = { results: items.map((item) => classify(item, known)) };
    } else assert.fail(`tác vụ lạ: ${request.task}`);
    assert.ok(request.schema, 'tác vụ harness phải ép khuôn kết quả');
    return { content: { role: 'model', parts: [{ text: JSON.stringify(out) }] }, finishReason: 'STOP' };
  });
  return calls;
}

const classifyMangTayDauPhu = (item, known) => {
  if (item.text.startsWith('đậu hũ non')) {
    assert.ok(known.some((k) => k.id === 'dau-hu'));
    return { key: item.key, food: true, sameAs: 'dau-hu', name: 'Đậu hũ trắng', group: 'PROTEIN', storage: 'tofu', unit: 'miếng' };
  }
  return { key: item.key, food: true, sameAs: null, name: 'Măng tây', group: 'VEGETABLES', storage: 'vegetable', unit: 'g', aliases: ['măng tây xanh'] };
};

describe('quét hóa đơn → tủ bếp', () => {
  it('đọc hóa đơn: khớp danh mục, tên lạ thì AI phân loại, đồ không ăn được bị loại', async () => {
    const { token } = await register();
    const calls = fakeModel({ classify: classifyMangTayDauPhu });
    const res = await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const draft = res.body;
    assert.equal(draft.store, 'Bách Hóa Xanh');
    assert.deepEqual(draft.skipped.map((s) => s.text), ['NUOC RUA CHEN SUNLIGHT']);

    const byText = Object.fromEntries(draft.items.map((i) => [i.text, i]));
    assert.equal(byText['THIT HEO XAY 0.352KG'].ingredientId, 'thit-heo-xay');
    assert.equal(byText['CA CHUA BEEF'].ingredientId, 'ca-chua');
    assert.equal(byText['DAU PHU NON 2 MIENG'].ingredientId, 'dau-hu');
    const mangTay = byText['MANG TAY XANH DL 250G'];
    assert.equal(mangTay.isNew, true);
    assert.equal(mangTay.expiresOn, addDays(today(), 7)); // hạn theo nhóm bảo quản "rau củ tươi", không do AI đoán
    assert.ok(draft.items.every((i) => i.usable));
    // Chỉ tên lạ mới tốn lượt AI; ảnh được gửi kèm đúng định dạng
    assert.deepEqual(calls.map((c) => c.task), ['read_purchase', 'classify_ingredients']);
    assert.equal(calls[0].contents[0].parts[1].inlineData.mimeType, 'image/jpeg');
    const classified = JSON.parse(calls[1].contents[0].parts[0].text).items;
    assert.equal(classified.length, 2);

    const created = store.findIngredient(mangTay.ingredientId);
    assert.equal(created.status, 'pending');
    assert.equal(created.source, 'ai');
    assert.equal(created.unitPrice, 150); // 37.500đ / 250 g lấy từ hóa đơn
    // Học bí danh: lần sau "đậu hũ non" khớp ngay
    assert.ok(store.findIngredient('dau-hu').aliases.includes('đậu hũ non'));
  });

  it('xác nhận: cất vào tủ, ghi chi tiêu và giá thật, tick món tương ứng trong danh sách đi chợ', async () => {
    const { token } = await register();
    await call('PUT', '/me/preferences', { token, body: { mealSlots: ['DINNER'] } });
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3, servings: 2 } })).body;
    const before = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body.items;

    fakeModel({ classify: classifyMangTayDauPhu });
    const draft = (await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } })).body;
    const keep = draft.items.filter((i) => i.text !== 'CA CHUA BEEF').map((i) => ({ key: i.key }));
    keep[0].amount = 400; // người dùng sửa lượng
    const done = await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { items: keep } });
    assert.equal(done.status, 201, JSON.stringify(done.body));
    assert.equal(done.body.added.length, 3);

    const pantry = (await call('GET', '/me/pantry', { token })).body.items;
    assert.ok(pantry.some((p) => p.ingredientId === 'thit-heo-xay' && p.amount === 400 && p.source === 'receipt'));
    assert.ok(!pantry.some((p) => p.ingredientId === 'ca-chua' && p.purchaseId));

    const spending = (await call('GET', '/me/purchases', { token })).body;
    assert.equal(spending.items.length, 1);
    assert.equal(spending.total, 213000);
    assert.equal(store.listPriceObservations('thit-heo-xay').length, 1);

    const keptIds = new Set(done.body.added.map((a) => a.ingredientId));
    const after = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body.items;
    const expected = before.filter((i) => keptIds.has(i.ingredientId)).length;
    assert.equal(done.body.ticked, expected);
    assert.equal(after.filter((i) => i.bought && i.boughtVia === 'receipt').length, expected);

    // Bỏ tick món đã tick theo hóa đơn: không rút đồ của hóa đơn ra khỏi tủ
    const tickedRow = after.find((i) => i.boughtVia === 'receipt');
    if (tickedRow) {
      const countBefore = (await call('GET', '/me/pantry', { token })).body.items.length;
      await call('PATCH', `/meal-plans/${plan.id}/shopping-list/${tickedRow.id}`, { token, body: { bought: false } });
      assert.equal((await call('GET', '/me/pantry', { token })).body.items.length, countBefore);
    }

    // Không xác nhận 2 lần
    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { items: keep } })).status, 409);
  });

  it('lần quét sau: tên đã học không tốn lượt AI nữa', async () => {
    const { token } = await register();
    fakeModel({ classify: classifyMangTayDauPhu });
    const first = (await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } })).body;
    const calls = fakeModel({ classify: () => assert.fail('không cần phân loại lại') });
    const second = (await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } })).body;
    assert.deepEqual(calls.map((c) => c.task), ['read_purchase']);
    assert.deepEqual(second.items.map((i) => i.ingredientId), first.items.map((i) => i.ingredientId));
    assert.ok(second.items.every((i) => !i.isNew));
  });

  it('bản quét của người khác, dòng không có, lượng sai đều bị từ chối', async () => {
    const a = await register();
    const b = await register();
    fakeModel({ classify: classifyMangTayDauPhu });
    const draft = (await call('POST', '/me/pantry/scan', { token: a.token, body: { image: IMAGE } })).body;
    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token: b.token, body: { items: [] } })).status, 404);
    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token: a.token, body: { items: [{ key: '99' }] } })).status, 400);
    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token: a.token, body: { items: [{ key: '0', amount: -1 }] } })).status, 400);
    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token: a.token, body: { items: [{ key: '0', expiresOn: '2026-02-31' }] } })).status, 400);
  });

  it('ảnh không hợp lệ bị chặn trước khi gọi AI', async () => {
    const { token } = await register();
    fakeModel({ classify: () => assert.fail('không được gọi') });
    assert.equal((await call('POST', '/me/pantry/scan', { token, body: {} })).status, 400);
    assert.equal((await call('POST', '/me/pantry/scan', { token, body: { image: 'data:text/plain;base64,aGVsbG8=' } })).status, 400);
    assert.equal((await call('POST', '/me/pantry/scan', { token, body: { image: 'data:image/png;base64,***' } })).status, 400);
  });

  it('ảnh đồ mua ở chợ: lượng ước lượng, không có giá, nguồn là ảnh', async () => {
    const { token } = await register();
    fakeModel({
      receipt: {
        kind: 'groceries',
        store: null,
        date: null,
        total: null,
        items: [
          { text: 'một bó rau muống', name: 'rau muống', amount: 1, unit: 'bó', price: null, food: true, confident: false },
          { text: 'miếng thịt ba chỉ', name: 'thịt ba chỉ', amount: 300, unit: 'g', price: null, food: true, confident: false },
        ],
      },
      classify: () => assert.fail('đều có trong danh mục'),
    });
    const draft = (await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } })).body;
    assert.equal(draft.kind, 'groceries');
    assert.equal(draft.date, today());
    assert.ok(draft.items.every((i) => i.confident === false && i.price === null));
    await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { items: draft.items.map((i) => ({ key: i.key })) } });
    const pantry = (await call('GET', '/me/pantry', { token })).body.items;
    assert.ok(pantry.some((p) => p.ingredientId === 'rau-muong' && p.source === 'photo'));
    assert.equal(store.listPriceObservations('rau-muong').length, 0);
  });

  it('xác nhận mode=inventory: cất vào tủ (kể cả expiresOn=null), KHÔNG ghi chi tiêu, KHÔNG ghi giá, KHÔNG tick đi chợ', async () => {
    const { token } = await register();
    await call('PUT', '/me/preferences', { token, body: { mealSlots: ['DINNER'] } });
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3, servings: 2 } })).body;
    await call('POST', `/meal-plans/${plan.id}/shopping-list`, {
      token,
      body: { name: 'Thịt heo xay', amount: 300, unit: 'g', group: 'PROTEIN' },
    });
    const beforeList = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body.items;
    assert.ok(beforeList.some((i) => /thịt heo xay/i.test(i.name) && !i.bought));

    fakeModel({ classify: classifyMangTayDauPhu });
    const draft = (await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } })).body;
    const items = draft.items.map((i) => ({
      key: i.key,
      amount: i.amount,
      unit: i.unit,
      expiresOn: i.key === '0' ? null : i.expiresOn,
    }));

    const done = await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { mode: 'inventory', items } });
    assert.equal(done.status, 201, JSON.stringify(done.body));
    assert.equal(done.body.added.length, 4);
    assert.equal(done.body.purchase, null);
    assert.equal(done.body.ticked, 0);

    const pantry = (await call('GET', '/me/pantry', { token })).body.items;
    const pork = pantry.find((p) => p.ingredientId === 'thit-heo-xay');
    assert.ok(pork);
    assert.equal(pork.expiresOn, null);
    assert.equal(pork.purchaseId, undefined);
    assert.ok(pantry.every((p) => !p.purchaseId));

    const spending = (await call('GET', '/me/purchases', { token })).body;
    assert.equal(spending.items.length, 0);
    assert.equal(spending.total, 0);

    assert.equal(store.listPriceObservations('thit-heo-xay').length, 0);
    assert.equal(store.listPriceObservations('ca-chua').length, 0);
    assert.equal(store.listPriceObservations('dau-hu').length, 0);

    const afterList = (await call('GET', `/meal-plans/${plan.id}/shopping-list`, { token })).body.items;
    assert.equal(afterList.filter((i) => i.bought).length, beforeList.filter((i) => i.bought).length);

    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { mode: 'inventory', items } })).status, 409);
  });

  it('từ chối mode lạ và giữ tương thích mode=purchase với expiresOn=null', async () => {
    const { token } = await register();
    fakeModel({ classify: classifyMangTayDauPhu });
    const draft = (await call('POST', '/me/pantry/scan', { token, body: { image: IMAGE } })).body;

    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { mode: 'other', items: [] } })).status, 400);
    assert.equal((await call('POST', `/me/pantry/scan/${draft.id}/commit`, { token, body: { mode: null, items: [] } })).status, 400);

    const done = await call('POST', `/me/pantry/scan/${draft.id}/commit`, {
      token,
      body: { mode: 'purchase', items: [{ key: '0', amount: 352, unit: 'g', expiresOn: null }] },
    });
    assert.equal(done.status, 201, JSON.stringify(done.body));
    assert.ok(done.body.purchase);
    assert.equal(done.body.added[0].expiresOn, null);
    assert.equal(store.listPriceObservations('thit-heo-xay').length, 1);
  });
});
