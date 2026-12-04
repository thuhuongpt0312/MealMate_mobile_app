import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { baseSeedRecipes, seedIngredients, seedRecipes } from '../src/data/seed.js';
import { DAYS_PER_PLAN, generateWeeklyPlan } from '../src/services/mealPlanner.js';
import { buildShoppingList } from '../src/services/shoppingListBuilder.js';

// Giống app/src/test/java/vn/edu/uth/mealmate/ShoppingListBuilderTest.kt
describe('buildShoppingList', () => {
  const rice = { name: 'Gạo thơm', amount: 100, unit: 'g', group: 'PANTRY', unitPrice: 25 };
  const meal = (id) => ({ id, name: 'Cơm', slot: 'DINNER', ingredients: [rice] });

  it('gộp nguyên liệu trùng qua các bữa', () => {
    const list = buildShoppingList([meal('a'), meal('b')], 3, []);
    assert.equal(list.length, 1);
    assert.equal(list[0].amount, 600);
    assert.equal(list[0].cost, 15_000);
  });

  it('bỏ nguyên liệu đã đủ trong tủ', () => {
    assert.deepEqual(buildShoppingList([meal('a')], 3, [{ name: 'Gạo thơm', amount: 1000, unit: 'g' }]), []);
  });

  it('chỉ mua phần còn thiếu', () => {
    const list = buildShoppingList([meal('a')], 3, [{ name: 'Gạo thơm', amount: 100, unit: 'g' }]);
    assert.equal(list[0].amount, 200);
  });

  it('so khớp tên và đơn vị không phân biệt hoa thường, khoảng trắng', () => {
    const list = buildShoppingList([meal('a')], 1, [{ name: ' gạo THƠM ', amount: 100, unit: 'G' }]);
    assert.deepEqual(list, []);
  });

  it('khác loại đơn vị thì không trừ', () => {
    const list = buildShoppingList([meal('a')], 1, [{ name: 'Gạo thơm', amount: 1, unit: 'túi' }]);
    assert.equal(list[0].amount, 100);
  });

  it('quy đổi kg sang g khi trừ tủ bếp', () => {
    assert.deepEqual(buildShoppingList([meal('a')], 1, [{ name: 'Gạo thơm', amount: 1, unit: 'kg' }]), []);
    const list = buildShoppingList([meal('a')], 3, [{ name: 'Gạo thơm', amount: 0.25, unit: 'kg' }]);
    assert.equal(list[0].amount, 50);
  });

  it('cộng dồn các dòng tủ bếp trùng tên', () => {
    const pantry = [{ name: 'Gạo thơm', amount: 150, unit: 'g' }, { name: 'gạo thơm', amount: 150, unit: 'G' }];
    assert.deepEqual(buildShoppingList([meal('a')], 3, pantry), []);
  });

  it('tắt trừ tủ bếp thì mua đủ', () => {
    const list = buildShoppingList([meal('a')], 1, [{ name: 'Gạo thơm', amount: 1000, unit: 'g' }], { deductPantry: false });
    assert.equal(list[0].amount, 100);
  });
});

describe('generateWeeklyPlan', () => {
  it('tạo đủ 7 ngày, mỗi ngày một món cho mỗi bữa', () => {
    const plan = generateWeeklyPlan({ recipes: baseSeedRecipes(), servings: 2, startDate: '2026-10-26' });
    assert.equal(plan.days.length, DAYS_PER_PLAN);
    assert.equal(plan.startDate, '2026-10-26');
    assert.equal(plan.endDate, '2026-11-01');
    assert.ok(plan.days.every((d) => d.meals.length === 4));
    // (22k + 35k + 42k + 18k) * 2 người * 7 ngày
    assert.equal(plan.totalCost, 117_000 * 2 * 7);
  });

  it('kho 67 món và 76 nguyên liệu chuẩn cho phép 7 ngày hoàn toàn không lặp lại món nào', () => {
    const allRecipes = seedRecipes();
    const allIngredients = seedIngredients();
    assert.equal(allRecipes.length, 67);
    assert.equal(allIngredients.length, 76);
    const plan = generateWeeklyPlan({ recipes: allRecipes, servings: 2, startDate: '2026-10-26' });
    const allChosenIds = plan.days.flatMap((d) => d.meals);
    assert.equal(allChosenIds.length, 28);
    assert.equal(new Set(allChosenIds).size, 28);
  });

  it('tạo số ngày theo yêu cầu', () => {
    const plan = generateWeeklyPlan({ recipes: baseSeedRecipes(), servings: 2, startDate: '2026-10-26', days: 3 });
    assert.equal(plan.days.length, 3);
    assert.equal(plan.endDate, '2026-10-28');
    assert.equal(plan.totalCost, 117_000 * 2 * 3);
  });

  it('bỏ món chứa nguyên liệu cần tránh (bao gồm nhóm Hải sản, Thịt bò, Đồ cay)', () => {
    const plan = generateWeeklyPlan({ recipes: baseSeedRecipes(), servings: 1, avoid: ['thịt heo'], startDate: '2026-10-26' });
    assert.ok(plan.days.every((d) => !d.meals.includes('bun-thit-nuong')));
    assert.equal(plan.days[0].meals.length, 3);

    const noSeafoodOrBeef = generateWeeklyPlan({
      recipes: seedRecipes(),
      servings: 2,
      avoid: ['Hải sản', 'Thịt bò', 'Đồ cay'],
      startDate: '2026-10-26',
    });
    const chosen = noSeafoodOrBeef.days.flatMap((d) => d.meals);
    assert.ok(!chosen.includes('pho-bo-tai-nam'));
    assert.ok(!chosen.includes('bun-bo-hue'));
    assert.ok(!chosen.includes('mi-xao-hai-san'));
    assert.ok(!chosen.includes('tom-rim-thit'));
    assert.ok(!chosen.includes('ca-kho-to'));
  });

  it('bám ngân sách: đổi sang món rẻ hơn khi vượt', () => {
    const recipes = seedRecipes();
    const free = generateWeeklyPlan({ recipes, servings: 2, startDate: '2026-10-26' });
    const capped = generateWeeklyPlan({ recipes, servings: 2, startDate: '2026-10-26', budget: free.totalCost * 0.8 });
    assert.ok(capped.totalCost < free.totalCost);
  });

  it('ưu tiên món ít calo khi mục tiêu giảm cân', () => {
    const recipes = seedRecipes();
    const kcal = (plan) => plan.days.flatMap((d) => d.meals).reduce((sum, id) => sum + recipes.find((r) => r.id === id).calories, 0);
    const lose = generateWeeklyPlan({ recipes, servings: 1, startDate: '2026-10-26', goal: 'Giảm cân lành mạnh' });
    const gain = generateWeeklyPlan({ recipes, servings: 1, startDate: '2026-10-26', goal: 'Tăng cơ' });
    assert.ok(kcal(lose) < kcal(gain));
  });

  it('bỏ món chưa được duyệt', () => {
    const recipes = baseSeedRecipes().map((r) => (r.id === 'com-ga-gung' ? { ...r, status: 'draft' } : r));
    const plan = generateWeeklyPlan({ recipes, servings: 1, startDate: '2026-10-26' });
    assert.ok(plan.days.every((d) => !d.meals.includes('com-ga-gung')));
  });
});
