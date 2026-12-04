import { MEAL_SLOTS } from '../data/seed.js';
import { addDays } from '../utils/time.js';

export const DAYS_PER_PLAN = 7;
export const MAX_DAYS_PER_PLAN = 7;

/** Thứ tự ưu tiên món theo mục tiêu người dùng. */
function preferenceSorter(goal = '') {
  const g = goal.toLowerCase();
  if (g.includes('giảm')) return (a, b) => a.calories - b.calories;
  if (g.includes('tăng')) return (a, b) => b.calories - a.calories;
  if (g.includes('tiết kiệm')) return (a, b) => a.pricePerServing - b.pricePerServing;
  return null; // cân bằng: giữ thứ tự xoay vòng
}

/**
 * Tạo thực đơn nhiều ngày (S05–S07), mặc định 7 ngày.
 * - Bỏ món chưa duyệt và món chứa nguyên liệu cần tránh.
 * - Không lặp món trong cùng thực đơn khi kho đủ món; tránh món của thực đơn ngay trước (`recentIds`).
 * - Ưu tiên món theo mục tiêu (`goal`), xoay vòng bằng `offset` để mỗi lần tạo ra bộ món khác.
 * - Có `budget` thì đổi món đắt nhất sang món rẻ hơn cùng bữa cho tới khi vừa ngân sách (hoặc không thể rẻ hơn).
 */
const AVOID_SYNONYMS = {
  'hải sản': ['hải sản', 'tôm', 'cá ', ' cá', 'chả cá', 'mực', 'cua', 'nghêu', 'ốc', 'bạch tuộc', 'hàu'],
  'thịt bò': ['thịt bò', 'thăn bò', 'nạm bò', 'bò bằm', 'bò tái', 'bò viên', 'bún bò', 'phở bò', 'bò kho', 'bò lúc lắc', 'bò xào'],
  'thịt heo': ['thịt heo', 'heo', 'lợn', 'sườn non', 'sườn nướng', 'ba rọi', 'thịt bằm', 'chả lụa', 'thịt kho', 'thịt luộc'],
  'đậu phộng': ['đậu phộng', 'lạc'],
  'sữa': ['sữa', 'phô mai', 'bơ lạt'],
  'đồ cay': ['đồ cay', 'cay', 'ớt', 'sa tế', 'kim chi'],
};

function expandAvoidWords(avoid) {
  const expanded = new Set();
  for (const raw of avoid) {
    const w = String(raw).trim().toLowerCase();
    if (!w) continue;
    expanded.add(w);
    for (const syn of AVOID_SYNONYMS[w] ?? []) {
      expanded.add(syn);
    }
  }
  return [...expanded];
}

export function generateWeeklyPlan({
  recipes,
  servings,
  avoid = [],
  startDate,
  days: dayCount = DAYS_PER_PLAN,
  offset = 0,
  goal = '',
  budget = null,
  recentIds = [],
}) {
  const avoidWords = expandAvoidWords(avoid);
  const allowed = recipes.filter((r) => r.status === 'published' && !containsAvoided(r, avoidWords));
  const sorter = preferenceSorter(goal);
  const recent = new Set(recentIds);

  const slots = Object.keys(MEAL_SLOTS)
    .map((slot) => {
      const list = allowed.filter((r) => r.slot === slot);
      if (!list.length) return null;
      const start = offset % list.length;
      const rotated = [...list.slice(start), ...list.slice(0, start)];
      // Món của thực đơn trước xuống cuối danh sách để tuần mới khác tuần cũ
      const fresh = rotated.filter((r) => !recent.has(r.id));
      const ordered = [...fresh, ...rotated.filter((r) => recent.has(r.id))];
      if (sorter) ordered.sort(sorter); // sort ổn định: cùng điểm thì giữ thứ tự xoay vòng
      return { slot, ordered };
    })
    .filter(Boolean);

  // Chọn món: mỗi bữa lấy món ưu tiên nhất chưa dùng trong thực đơn
  const used = new Set();
  const pick = (ordered) => ordered.find((r) => !used.has(r.id)) ?? ordered[0];
  const plan = Array.from({ length: dayCount }, (_, i) => {
    const chosen = slots.map(({ ordered }) => {
      const r = pick(ordered);
      used.add(r.id);
      return r;
    });
    return { date: addDays(startDate, i), chosen };
  });

  const costOf = (r) => r.pricePerServing * servings;
  const total = () => plan.reduce((sum, d) => sum + d.chosen.reduce((s, r) => s + costOf(r), 0), 0);

  // Bám ngân sách: lặp đổi món đắt nhất sang món rẻ hơn chưa dùng cùng bữa
  if (budget && budget > 0) {
    let guard = dayCount * slots.length * 4;
    while (total() > budget && guard-- > 0) {
      let best = null;
      plan.forEach((day, di) => day.chosen.forEach((r, si) => {
        const cheaper = slots[si].ordered
          .filter((c) => !used.has(c.id) && c.pricePerServing < r.pricePerServing)
          .sort((a, b) => a.pricePerServing - b.pricePerServing)[0]
          // hết món chưa dùng thì cho phép lặp lại món rẻ nhất của bữa đó
          ?? slots[si].ordered.filter((c) => c.pricePerServing < r.pricePerServing).sort((a, b) => a.pricePerServing - b.pricePerServing)[0];
        if (cheaper) {
          const saving = r.pricePerServing - cheaper.pricePerServing;
          if (!best || saving > best.saving) best = { di, si, cheaper, saving };
        }
      }));
      if (!best) break;
      const old = plan[best.di].chosen[best.si];
      plan[best.di].chosen[best.si] = best.cheaper;
      used.add(best.cheaper.id);
      if (!plan.some((d) => d.chosen.includes(old))) used.delete(old.id);
    }
  }

  const days = plan.map((d) => ({ date: d.date, meals: d.chosen.map((r) => r.id) }));
  const missingSlots = Object.keys(MEAL_SLOTS).filter((s) => !slots.some((x) => x.slot === s));
  return {
    startDate: days[0].date,
    endDate: days[days.length - 1].date,
    days,
    totalCost: total(),
    ...(missingSlots.length && { missingSlots }),
  };
}

function containsAvoided(recipe, avoidWords) {
  if (!avoidWords.length) return false;
  const texts = [recipe.name, ...recipe.ingredients.map((i) => i.name)].map((t) => t.toLowerCase());
  return avoidWords.some((w) => texts.some((t) => t.includes(w)));
}
