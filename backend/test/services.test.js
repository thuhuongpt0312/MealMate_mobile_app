import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { seedIngredients, seedRecipes } from '../src/data/seed.js';
import { BASICS_ON_HAND, generatePlan, minimumCost, suggestMeals } from '../src/services/mealPlanner.js';
import { catalogIndex, compileRecipe, publicRecipe } from '../src/services/recipeView.js';
import { buildShoppingList } from '../src/services/shoppingListBuilder.js';

const recipes = seedRecipes();
const ingredients = seedIngredients();
const index = catalogIndex(ingredients);
const byId = new Map(recipes.map((r) => [r.id, r]));
const compiled = new Map(recipes.map((r) => [r.id, compileRecipe(r, index)]));
const catalog = new Map(ingredients.map((i) => [i.id, i]));

const plan = (overrides = {}) => generatePlan({
  recipes, ingredients, servings: 2, startDate: '2026-12-07', days: 7, goal: 'Ăn uống cân bằng', seed: 'test', ...overrides,
});
const allDishes = (p) => p.days.flatMap((d) => d.slots.flatMap((s) => s.dishes)).filter((id) => id !== 'com-trang');
const repeats = (p) => {
  const ids = allDishes(p);
  return ids.length - new Set(ids).size;
};

// Giống app/src/test/java/vn/edu/uth/mealmate/ShoppingListBuilderTest.kt
describe('buildShoppingList (bản tương thích với app Android)', () => {
  const rice = { name: 'Gạo thơm', amount: 100, unit: 'g', group: 'PANTRY', unitPrice: 25 };
  const meal = (id) => ({ id, name: 'Cơm', slot: 'DINNER', ingredients: [rice] });

  it('gộp nguyên liệu trùng và trừ tủ bếp có quy đổi kg', () => {
    assert.equal(buildShoppingList([meal('a'), meal('b')], 3, [])[0].amount, 600);
    assert.deepEqual(buildShoppingList([meal('a')], 1, [{ name: 'Gạo thơm', amount: 1, unit: 'kg' }]), []);
  });
});

describe('dữ liệu món ăn', () => {
  it('mọi công thức tham chiếu nguyên liệu có trong danh mục và có cách nấu', () => {
    for (const r of recipes) {
      for (const line of r.ingredients) assert.ok(catalog.has(line.ingredientId), `${r.id}: thiếu ${line.ingredientId}`);
      assert.ok(r.steps.length >= 1, `${r.id} chưa có cách nấu`);
      assert.ok(r.slots.length >= 1);
    }
  });

  it('giá mỗi phần tính từ danh mục, không nhập tay', () => {
    const r = compiled.get('trung-chien-thit');
    // 2 trứng × 3.500 + 40 g thịt xay × 120 + 0,1 bó hành × 5.000 + 5 ml nước mắm × 70 + 0,3 g tiêu × 300 + 15 ml dầu × 50
    assert.equal(Math.round(r.price), 7_000 + 4_800 + 500 + 350 + 90 + 750);
    assert.equal(publicRecipe(byId.get('trung-chien-thit'), index).pricePerServing, 13_500);
    // 2 trứng × 72 kcal + 40 g thịt xay × 2,6 kcal/g + …
    assert.ok(r.kcal > 350 && r.kcal < 450);
  });

  it('đủ món cho mỗi bữa để 7 ngày không lặp', () => {
    const count = (pred) => recipes.filter(pred).length;
    assert.ok(count((r) => r.slots.includes('BREAKFAST')) >= 7);
    assert.ok(count((r) => r.role === 'MAIN') >= 14);
    assert.ok(count((r) => r.role === 'SOUP' || r.role === 'VEG') >= 14);
  });
});

describe('lên thực đơn – không biết nấu gì', () => {
  const p = plan({ budget: 2_000_000 }).plan;

  it('tạo đủ ngày, mỗi ngày đủ bữa đã chọn', () => {
    assert.equal(p.days.length, 7);
    assert.equal(p.startDate, '2026-12-07');
    assert.equal(p.endDate, '2026-12-13');
    for (const day of p.days) assert.deepEqual(day.slots.map((s) => s.slot), ['BREAKFAST', 'LUNCH', 'DINNER']);
  });

  it('bữa trưa/tối là mâm cơm thật: món một tô, hoặc món mặn + canh/rau + cơm', () => {
    for (const day of p.days) {
      for (const { slot, dishes } of day.slots.filter((s) => s.slot !== 'BREAKFAST')) {
        const roles = dishes.map((id) => byId.get(id).role);
        const ok = (roles.length === 1 && roles[0] === 'ONE_DISH')
          || (roles[0] === 'MAIN' && ['SOUP', 'VEG'].includes(roles[1]) && roles[2] === 'RICE');
        assert.ok(ok, `${day.date} ${slot}: ${roles.join('+')}`);
      }
    }
  });

  it('ngân sách thoải mái thì cả tuần không lặp món nào', () => {
    assert.equal(repeats(p), 0);
  });

  it('không lặp món với thực đơn tuần trước khi còn món khác', () => {
    const next = plan({ budget: 2_000_000, recentIds: allDishes(p), seed: 'tuan-sau' }).plan;
    const overlap = allDishes(next).filter((id) => allDishes(p).includes(id));
    assert.ok(overlap.length <= 6, `trùng ${overlap.length} món với tuần trước`);
  });

  it('chỉ lên các bữa người dùng nấu ở nhà', () => {
    const lunchDinner = plan({ mealSlots: ['LUNCH', 'DINNER'] }).plan;
    for (const day of lunchDinner.days) assert.deepEqual(day.slots.map((s) => s.slot), ['LUNCH', 'DINNER']);
  });

  it('ưu tiên món hợp khẩu vị', () => {
    const tagged = (q) => allDishes(q).filter((id) => byId.get(id).tags.includes('cay')).length;
    const spicy = tagged(plan({ tastes: ['Cay'], budget: 2_000_000 }).plan);
    assert.ok(spicy >= 5 && spicy > tagged(p), `${spicy} món cay (không chọn khẩu vị: ${tagged(p)})`);
  });

  it('bỏ món cần tránh theo nhóm, và "cá" không loại nhầm "cà chua"', () => {
    const noSeafood = plan({ avoid: ['Hải sản'] }).plan;
    for (const id of allDishes(noSeafood)) assert.ok(!compiled.get(id).categories.has('seafood'), id);
    const noPork = plan({ avoid: ['Thịt heo'] }).plan;
    for (const id of allDishes(noPork)) assert.ok(!compiled.get(id).categories.has('pork'), id);
    const noSpicy = plan({ avoid: ['Đồ cay'] }).plan;
    for (const id of allDishes(noSpicy)) assert.ok(!byId.get(id).tags.includes('cay'), id);
    const noFish = plan({ avoid: ['cá'] }).plan;
    assert.ok(allDishes(noFish).every((id) => !compiled.get(id).lines.some((l) => l.ing.name.startsWith('Cá '))));
    assert.ok(allDishes(noFish).some((id) => compiled.get(id).lines.some((l) => l.ing.id === 'ca-chua')));
  });

  it('giới hạn thời gian nấu ngày thường', () => {
    const quick = plan({ maxMinutes: 30, budget: 2_000_000 }).plan;
    const slow = quick.days
      .filter((d) => ![0, 6].includes(new Date(`${d.date}T00:00:00Z`).getUTCDay()))
      .flatMap((d) => d.slots)
      .filter((s) => Math.max(...s.dishes.filter((id) => id !== 'com-trang').map((id) => byId.get(id).minutes)) > 30);
    assert.ok(slow.length <= 2, `${slow.length} bữa ngày thường nấu quá 30 phút`);
  });
});

describe('lên thực đơn – cân đối dinh dưỡng', () => {
  it('năng lượng trung bình sát mục tiêu (±12%)', () => {
    const { nutrition } = plan({ budget: 2_000_000 }).plan;
    const ratio = nutrition.average.kcal / nutrition.target.kcal;
    assert.ok(ratio > 0.88 && ratio < 1.12, `kcal ${nutrition.average.kcal} / mục tiêu ${nutrition.target.kcal}`);
    assert.ok(nutrition.average.protein >= nutrition.target.protein * 0.9);
    // ≥ 2 bữa chính × 150 g rau
    assert.ok(nutrition.average.vegGrams >= 250, `rau ${nutrition.average.vegGrams} g/ngày`);
  });

  it('mục tiêu giảm cân ít calo hơn tăng cơ', () => {
    const lose = plan({ goal: 'Giảm cân lành mạnh', budget: 2_000_000 }).plan.nutrition;
    const gain = plan({ goal: 'Tăng cơ', budget: 3_000_000 }).plan.nutrition;
    assert.ok(lose.average.kcal < gain.average.kcal - 300);
    assert.ok(lose.average.kcal < lose.target.kcal * 1.15);
    assert.ok(gain.average.protein > lose.average.protein);
  });
});

describe('lên thực đơn – cân đối ngân sách', () => {
  it('ngân sách đủ thì chi phí thực không vượt', () => {
    const params = { servings: 2, days: 7 };
    const min = minimumCost({ recipes, ingredients, startDate: '2026-12-07', goal: 'Ăn uống cân bằng', ...params });
    const budget = Math.round(min * 1.15);
    const { plan: p } = plan({ ...params, budget });
    assert.ok(p.netCost <= budget * 1.02, `${p.netCost} > ${budget}`);
    assert.ok(!p.warnings.some((w) => w.code === 'BUDGET_TOO_LOW'));
  });

  it('ngân sách quá thấp: báo mức tối thiểu, KHÔNG ép cả tuần ăn một món', () => {
    const { plan: p } = plan({ servings: 3, budget: 500_000 });
    const warning = p.warnings.find((w) => w.code === 'BUDGET_TOO_LOW');
    assert.ok(warning);
    assert.ok(warning.minimumBudget > 500_000);
    assert.ok(repeats(p) <= 4, `lặp ${repeats(p)} lần`);
    assert.ok(new Set(allDishes(p)).size >= 20);
  });

  it('mục tiêu tiết kiệm rẻ hơn mục tiêu cân bằng', () => {
    const frugal = plan({ goal: 'Tiết kiệm chi phí', budget: 2_000_000 }).plan;
    const normal = plan({ budget: 2_000_000 }).plan;
    assert.ok(frugal.netCost < normal.netCost);
  });
});

describe('lên thực đơn – mua đủ, không thừa', () => {
  const { plan: p, shoppingItems } = plan({ budget: 2_000_000 });

  it('lượng mua làm tròn theo quy cách bán ngoài chợ và đủ cho các món', () => {
    for (const item of shoppingItems) {
      const ing = catalog.get(item.ingredientId);
      if (ing.buyStep) {
        const packs = item.amount / ing.buyStep;
        assert.ok(Math.abs(packs - Math.round(packs)) < 1e-6, `${item.name}: ${item.amount} không chia hết ${ing.buyStep}`);
      }
      assert.ok(item.amount >= item.needed - 1e-6);
      assert.equal(item.cost, Math.round(item.amount * ing.unitPrice));
    }
  });

  it('"dùng / dư" của từng dòng khớp đúng lượng các món cần (kể cả món dùng phần dư của lần mua trước)', () => {
    const required = new Map();
    for (const day of p.days) for (const slot of day.slots) for (const id of slot.dishes) {
      for (const line of byId.get(id).ingredients) {
        if (catalog.get(line.ingredientId).staple || BASICS_ON_HAND.includes(line.ingredientId)) continue;
        required.set(line.ingredientId, (required.get(line.ingredientId) ?? 0) + line.amount * 2);
      }
    }
    const needed = new Map();
    for (const item of shoppingItems) {
      needed.set(item.ingredientId, (needed.get(item.ingredientId) ?? 0) + item.needed);
      assert.ok(Math.abs(item.needed + (item.leftover ?? 0) - item.amount) < 0.02, `${item.name}: dùng + dư ≠ mua`);
    }
    for (const [id, amount] of required) {
      assert.ok(Math.abs((needed.get(id) ?? 0) - amount) < 0.05 * Math.max(1, amount / 100), `${id}: cần ${amount}, danh sách ghi ${needed.get(id)}`);
    }
  });

  it('chia theo lần đi chợ; đồ mua trong ngày (bánh mì, bún) xếp đúng ngày nấu', () => {
    assert.deepEqual(p.trips, ['2026-12-07', '2026-12-10']);
    for (const item of shoppingItems) {
      // Đồ mua trong ngày: mua đúng ngày nấu đầu tiên (phần dư còn hạn có thể dùng tiếp hôm sau)
      if (catalog.get(item.ingredientId).buyFresh) assert.equal(item.uses[0].date, item.trip, item.name);
      else assert.ok(p.trips.includes(item.trip), `${item.name} ${item.trip}`);
    }
  });

  it('đồ tươi không bị mua quá sớm đến mức hỏng', () => {
    const stale = shoppingItems.filter((i) => i.note?.includes('Nên mua bổ sung'));
    assert.ok(stale.length <= 1, stale.map((i) => i.name).join(', '));
    assert.ok(p.wasteValue < p.totalCost * 0.06, `bỏ phí ${p.wasteValue} / ${p.totalCost}`);
  });

  it('đã có gia vị cơ bản thì không bắt mua lại', () => {
    assert.ok(!shoppingItems.some((i) => catalog.get(i.ingredientId).staple));
    // Gạo, tỏi, hành tím: bếp nào cũng sẵn → không ghi vào danh sách mua, trừ khi người dùng nói chưa có
    assert.ok(!shoppingItems.some((i) => BASICS_ON_HAND.includes(i.ingredientId)));
    const noStaples = plan({ budget: 2_000_000, hasBasicSeasonings: false }).shoppingItems;
    assert.ok(noStaples.some((i) => i.ingredientId === 'nuoc-mam'));
    assert.ok(noStaples.some((i) => i.ingredientId === 'gao'));
  });

  it('dùng đồ trong tủ trước, đồ sắp hết hạn được ưu tiên dùng', () => {
    const pantry = [
      { name: 'Thịt heo nạc vai', amount: 600, unit: 'g', expiresOn: '2026-12-09' },
      { name: 'Trứng', amount: 10, unit: 'quả', expiresOn: '2026-12-20' },
      { name: 'Gạo', amount: 5, unit: 'kg' },
    ];
    const withPantry = plan({ budget: 2_000_000, pantry, today: '2026-12-07' });
    assert.ok(withPantry.plan.pantryUsedValue > 50_000, `dùng ${withPantry.plan.pantryUsedValue}`);
    assert.ok(!withPantry.shoppingItems.some((i) => i.ingredientId === 'gao'));
    const porkMeals = withPantry.plan.days.slice(0, 3).flatMap((d) => d.meals)
      .filter((id) => compiled.get(id).lines.some((l) => l.ing.id === 'thit-heo-nac'));
    assert.ok(porkMeals.length >= 2, 'nên dùng thịt heo trong tủ trước khi hết hạn');
    assert.ok(withPantry.plan.totalCost < p.totalCost);
  });
});

describe('gợi ý bữa tối nay', () => {
  const base = { recipes, ingredients, servings: 2, startDate: '2026-12-07', goal: 'Ăn uống cân bằng', seed: 'test' };

  it('ưu tiên nấu đồ trong tủ sắp hỏng, kể cả khi phải mua thêm 1 thứ rẻ', () => {
    const pantry = [
      { name: 'Thịt heo xay', ingredientId: 'thit-heo-xay', amount: 352, unit: 'g', expiresOn: '2026-12-09' },
      { name: 'Cà chua', ingredientId: 'ca-chua', amount: 512, unit: 'g', expiresOn: '2026-12-14' },
      { name: 'Rau muống', ingredientId: 'rau-muong', amount: 1, unit: 'bó', expiresOn: '2026-12-10' },
    ];
    const [top] = suggestMeals({ ...base, pantry }, { slot: 'DINNER' });
    const pork = top.fromPantry.find((f) => f.ingredientId === 'thit-heo-xay');
    assert.ok(pork, `mâm đầu nên dùng thịt heo xay sắp hết hạn: ${top.combo.dishes.map((d) => d.name).join(' + ')}`);
    assert.equal(pork.daysLeft, 2);
  });

  it('tủ đủ đồ thì có mâm không cần đi chợ', () => {
    const pantry = [
      { name: 'Thịt heo nạc', ingredientId: 'thit-heo-nac', amount: 300, unit: 'g' },
      { name: 'Rau muống', ingredientId: 'rau-muong', amount: 1, unit: 'bó' },
    ];
    const options = suggestMeals({ ...base, pantry }, { slot: 'DINNER' });
    assert.equal(options[0].toBuy.length, 0, JSON.stringify(options[0].toBuy));
    assert.equal(options[0].purchaseCost, 0);
  });
});
