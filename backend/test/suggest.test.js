// Gợi ý 1 bữa: tối đa 3 phương án khác nhau, mỗi cái một nhãn và cảnh báo do code tính (không gọi model).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { store } from '../src/data/store.js';
import { seedIngredients, seedRecipes } from '../src/data/seed.js';
import { ensureDefaultAdmin } from '../src/services/auth.js';
import { suggestMeals } from '../src/services/mealPlanner.js';

const recipes = seedRecipes();
const ingredients = seedIngredients();
const base = { recipes, ingredients, servings: 6, startDate: '2026-12-07', goal: '', seed: 'test', pantry: [] };
const texts = (option) => option.warnings.map((w) => w.text);
const byLabel = (options, label) => options.find((o) => o.label === label);

describe('gợi ý bữa: phương án có nhãn và cảnh báo', () => {
  it('6 người, bữa tối, tủ trống, ngân sách 100.000đ: Rẻ nhất là mâm rẻ nhất, cảnh báo thiếu năng lượng', () => {
    const options = suggestMeals(base, { slot: 'DINNER', budget: 100_000 });
    assert.ok(options.length >= 2 && options.length <= 3);
    const cheapest = byLabel(options, 'Rẻ nhất');
    assert.ok(cheapest, 'luôn có nhãn Rẻ nhất');
    assert.equal(cheapest.purchaseCost, Math.min(...options.map((o) => o.purchaseCost)));
    assert.ok(cheapest.purchaseCost > 70_000 && cheapest.purchaseCost < 95_000, `rẻ nhất ${cheapest.purchaseCost}`);
    assert.ok(Math.round(cheapest.combo.kcal) < 600 * 0.85);
    assert.ok(texts(cheapest).some((t) => /^Hơi ít năng lượng: \d+ kcal\/người \(nên ~600\)$/.test(t)), texts(cheapest).join(' | '));
    for (const o of options) {
      assert.ok(o.warnings.every((w) => ['warn', 'info', 'good'].includes(w.type) && w.text));
      assert.ok(!texts(o).some((t) => t.startsWith('Vượt ngân sách')), 'trong ngân sách thì không cảnh báo vượt');
    }
  });

  it('các nhãn trỏ tới các mâm và món chính khác nhau', () => {
    const options = suggestMeals(base, { slot: 'DINNER', budget: 100_000 });
    const labels = options.map((o) => o.label);
    assert.equal(new Set(labels).size, labels.length);
    assert.equal(new Set(options.map((o) => o.combo.key)).size, options.length);
    assert.equal(new Set(options.map((o) => o.combo.varietyIds[0])).size, options.length);
    assert.ok(labels.every((l) => ['Rẻ nhất', 'Cân bằng nhất', 'Ít phải mua nhất'].includes(l)));
  });

  it('"Cân bằng nhất" gần mục tiêu hơn "Rẻ nhất"', () => {
    const options = suggestMeals(base, { slot: 'DINNER' });
    const balanced = byLabel(options, 'Cân bằng nhất');
    const cheapest = byLabel(options, 'Rẻ nhất');
    assert.ok(balanced);
    assert.ok(Math.abs(balanced.combo.kcal - 600) < Math.abs(cheapest.combo.kcal - 600));
  });

  it('vượt ngân sách thì có cảnh báo kèm số tiền vượt, Rẻ nhất vẫn có', () => {
    const options = suggestMeals(base, { slot: 'DINNER', budget: 50_000 });
    const cheapest = byLabel(options, 'Rẻ nhất');
    assert.ok(cheapest);
    for (const o of options) {
      assert.ok(o.purchaseCost > 50_000);
      const over = o.purchaseCost - 50_000;
      assert.ok(texts(o).includes(`Vượt ngân sách ${over.toLocaleString('vi-VN')}đ`), texts(o).join(' | '));
    }
  });

  it('không truyền budget thì không có cảnh báo ngân sách', () => {
    for (const o of suggestMeals(base, { slot: 'DINNER' })) {
      assert.ok(!texts(o).some((t) => t.includes('ngân sách')));
    }
  });

  it('tủ trống thì ghi số thứ cần mua; có đồ trong tủ đủ nấu thì báo nấu được ngay', () => {
    const empty = suggestMeals({ ...base, servings: 2 }, { slot: 'DINNER' });
    for (const o of empty) assert.ok(texts(o).some((t) => /^Cần mua \d+ thứ$/.test(t)));

    const pantry = [
      { name: 'Thịt heo nạc', ingredientId: 'thit-heo-nac', amount: 300, unit: 'g' },
      { name: 'Rau muống', ingredientId: 'rau-muong', amount: 1, unit: 'bó' },
    ];
    const [first] = suggestMeals({ ...base, servings: 2, pantry }, { slot: 'DINNER' });
    assert.equal(first.toBuy.length, 0);
    assert.ok(texts(first).includes('Đủ đồ trong tủ, nấu được ngay'));
  });

  it('dùng đồ sắp hỏng thì được ghi nhận', () => {
    const pantry = [{ name: 'Thịt heo xay', ingredientId: 'thit-heo-xay', amount: 2000, unit: 'g', expiresOn: '2026-12-08' }];
    const options = suggestMeals({ ...base, servings: 2, pantry }, { slot: 'DINNER' });
    assert.ok(options.some((o) => texts(o).some((t) => /^Dùng (hết|bớt) thịt heo xay sắp hỏng$/.test(t))), options.map((o) => texts(o).join(',')).join(' | '));
  });

  it('thời gian nấu vượt mức bạn đặt thì cảnh báo', () => {
    const options = suggestMeals({ ...base, maxMinutes: 10 }, { slot: 'DINNER' });
    assert.ok(options.length);
    for (const o of options) {
      if (o.combo.minutes > 10) assert.ok(texts(o).includes(`Nấu ${o.combo.minutes} phút, quá thời gian bạn đặt`));
    }
    assert.ok(options.some((o) => o.combo.minutes > 10));
  });

  it('món vừa ăn gần đây thì ghi chú', () => {
    const first = suggestMeals(base, { slot: 'DINNER' })[0];
    const options = suggestMeals({ ...base, recentIds: [first.combo.varietyIds[0]] }, { slot: 'DINNER' });
    for (const o of options) {
      assert.equal(texts(o).includes('Đã ăn gần đây'), o.combo.varietyIds[0] === first.combo.varietyIds[0]);
    }
  });

  it('nguyên liệu chưa kiểm chứng: cảnh báo thiếu dữ liệu, không kết luận thiếu năng lượng / đạm', () => {
    const unverified = ingredients.map((i) => ({ ...i, source: 'ai' }));
    const options = suggestMeals({ ...base, ingredients: unverified }, { slot: 'DINNER' });
    assert.ok(options.length);
    for (const o of options) {
      assert.ok(texts(o).includes('Chưa đủ dữ liệu dinh dưỡng'), texts(o).join(' | '));
      assert.ok(!texts(o).some((t) => t.startsWith('Hơi ít')));
    }
  });
});

describe('POST /me/meal-suggestions', () => {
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
    return { status: res.status, body: await res.json() };
  }

  it('nhận budget, trả label + warnings, vẫn giữ các trường cũ', async () => {
    const { token } = (await call('POST', '/auth/register', { body: { name: 'Lan', email: 'lan@example.com', password: '123456' } })).body;
    const res = await call('POST', '/me/meal-suggestions', { token, body: { slot: 'DINNER', servings: 6, budget: 100_000 } });
    assert.equal(res.status, 200);
    assert.equal(res.body.budget, 100_000);
    assert.equal(typeof res.body.hasBasicSeasonings, 'boolean');
    assert.ok(res.body.items.length >= 2);
    for (const item of res.body.items) {
      assert.ok(item.label && Array.isArray(item.warnings));
      for (const key of ['dishes', 'recipes', 'cost', 'purchaseCost', 'ready', 'toBuy', 'fromPantry', 'kcal', 'protein', 'fat', 'minutes']) {
        assert.ok(key in item, `thiếu ${key}`);
      }
    }
    const bad = await call('POST', '/me/meal-suggestions', { token, body: { slot: 'DINNER', budget: -5 } });
    assert.equal(bad.status, 400);
  });

  it('cảnh báo Hơi ít đạm, Ít rau (trừ bữa sáng), thứ tự warn→good→info, limit<3 giữ Rẻ nhất, Ít phải mua nhất chọn ít thứ nhất', () => {
    const muscleDinner = suggestMeals({ ...base, servings: 6, goal: 'Tăng cơ' }, { slot: 'DINNER' });
    assert.ok(muscleDinner.some((o) => texts(o).some((t) => /^Hơi ít đạm: \d+ g\/người$/.test(t))), 'nên có cảnh báo ít đạm khi mục tiêu Tăng cơ');

    // Bữa sáng không bao giờ có cảnh báo "Ít rau"
    const breakfast = suggestMeals(base, { slot: 'BREAKFAST' });
    for (const o of breakfast) assert.ok(!texts(o).includes('Ít rau'));

    // Thứ tự cảnh báo: warn trước good, good trước info
    const pantry = [{ name: 'Thịt heo xay', ingredientId: 'thit-heo-xay', amount: 2000, unit: 'g', expiresOn: '2026-12-08' }];
    const withPantry = suggestMeals({ ...base, servings: 2, pantry }, { slot: 'DINNER', budget: 10_000 });
    const rankType = { warn: 0, good: 1, info: 2 };
    for (const o of withPantry) {
      for (let i = 1; i < o.warnings.length; i++) {
        assert.ok(rankType[o.warnings[i - 1].type] <= rankType[o.warnings[i].type], JSON.stringify(o.warnings));
      }
    }

    // limit < 3 luôn giữ "Rẻ nhất"
    const limited = suggestMeals(base, { slot: 'DINNER', limit: 1 });
    assert.equal(limited.length, 1);
    assert.equal(limited[0].label, 'Rẻ nhất');

    // "Ít phải mua nhất" không có số thứ cần mua lớn hơn phương án khác cùng trong ngân sách
    const full = suggestMeals({ ...base, servings: 2 }, { slot: 'DINNER' });
    const fewest = byLabel(full, 'Ít phải mua nhất');
    if (fewest) {
      const otherBuy = full.filter((o) => o.label !== 'Rẻ nhất').map((o) => o.toBuy.length);
      assert.equal(fewest.toBuy.length, Math.min(...otherBuy));
    }
  });
});
