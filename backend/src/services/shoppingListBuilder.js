/**
 * Bản JS của app/src/main/java/vn/edu/uth/mealmate/domain/ShoppingListBuilder.kt.
 * Sửa logic ở một bên thì nhớ sửa bên còn lại cho giống.
 *
 * 1) Gộp nguyên liệu trùng tên + đơn vị qua tất cả các bữa.
 * 2) Cộng dồn tủ bếp (kể cả nhiều dòng trùng tên), quy đổi kg↔g, l↔ml.
 * 3) Trừ lượng đang có trong tủ (nếu deductPantry), chỉ giữ phần còn thiếu và tính tiền.
 */

/** Đơn vị quy đổi được: đưa về đơn vị gốc (g, ml). */
const UNIT_FACTORS = {
  g: ['g', 1], gr: ['g', 1], gram: ['g', 1], kg: ['g', 1000],
  ml: ['ml', 1], l: ['ml', 1000], lít: ['ml', 1000], lit: ['ml', 1000],
};

const norm = (text) => String(text ?? '').trim().toLowerCase();

/** { key, amount } – khóa so khớp theo tên + đơn vị gốc, lượng đã quy đổi về đơn vị gốc. */
export function normalizeQuantity(name, amount, unit) {
  const [base, factor] = UNIT_FACTORS[norm(unit)] ?? [norm(unit), 1];
  return { key: `${norm(name)}|${base}`, amount: amount * factor, factor };
}

/** Tổng lượng đang có trong tủ theo khóa (cộng dồn các dòng trùng). */
export function pantryTotals(pantry) {
  const have = new Map();
  for (const p of pantry) {
    const { key, amount } = normalizeQuantity(p.name, p.amount, p.unit);
    have.set(key, (have.get(key) ?? 0) + amount);
  }
  return have;
}

const round2 = (n) => Math.round(n * 100) / 100;

export function buildShoppingList(meals, servings, pantry, { deductPantry = true } = {}) {
  const need = new Map();
  for (const meal of meals) {
    for (const ing of meal.ingredients) {
      const key = `${norm(ing.name)}|${norm(ing.unit)}`;
      const total = (need.get(key)?.total ?? 0) + ing.amount * servings;
      need.set(key, { ing, total });
    }
  }

  const have = deductPantry ? pantryTotals(pantry) : new Map();
  const result = [];
  for (const { ing, total } of need.values()) {
    const { key, factor } = normalizeQuantity(ing.name, total, ing.unit);
    const haveInUnit = (have.get(key) ?? 0) / factor;
    const missing = round2(total - haveInUnit);
    if (missing > 0) {
      result.push({
        name: ing.name,
        amount: missing,
        unit: ing.unit,
        group: ing.group,
        cost: Math.round(missing * ing.unitPrice),
        bought: false,
        auto: true,
      });
    }
  }
  return result;
}

/** Tổng tiền nguyên liệu nếu mua toàn bộ (không trừ tủ bếp) – dùng tính tiền tiết kiệm nhờ tủ bếp. */
export const fullIngredientCost = (meals, servings) =>
  buildShoppingList(meals, servings, [], { deductPantry: false }).reduce((sum, i) => sum + i.cost, 0);
