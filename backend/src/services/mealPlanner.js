import { MEAL_SLOTS } from '../data/seed.js';

export const DAYS_PER_PLAN = 7;
export const MAX_DAYS_PER_PLAN = 7;

/**
 * Tạo thực đơn nhiều ngày (S05–S07), mặc định 7 ngày.
 * Xoay vòng các món đã duyệt theo từng bữa (kèm độ lệch `offset` để mỗi lần tạo thực đơn mới sẽ đổi bộ món mới),
 * đồng thời loại bỏ món chứa nguyên liệu người dùng cần tránh.
 */
export function generateWeeklyPlan({
  recipes,
  servings,
  avoid = [],
  startDate,
  days: dayCount = DAYS_PER_PLAN,
  offset = 0,
}) {
  const avoidWords = avoid.map((a) => a.trim().toLowerCase()).filter(Boolean);
  const allowed = recipes.filter((r) => r.status === 'published' && !containsAvoided(r, avoidWords));

  const bySlot = Object.keys(MEAL_SLOTS).map((slot) => allowed.filter((r) => r.slot === slot));
  const start = new Date(`${startDate}T00:00:00Z`);

  const days = [];
  for (let i = 0; i < dayCount; i++) {
    const date = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    const meals = bySlot.filter((list) => list.length).map((list) => list[(offset + i) % list.length].id);
    days.push({ date, meals });
  }

  const priceOf = new Map(allowed.map((r) => [r.id, r.pricePerServing]));
  const totalCost = days.flatMap((d) => d.meals).reduce((sum, id) => sum + priceOf.get(id) * servings, 0);
  return { startDate: days[0].date, endDate: days[days.length - 1].date, days, totalCost };
}

function containsAvoided(recipe, avoidWords) {
  if (!avoidWords.length) return false;
  const texts = [recipe.name, ...recipe.ingredients.map((i) => i.name)].map((t) => t.toLowerCase());
  return avoidWords.some((w) => texts.some((t) => t.includes(w)));
}
