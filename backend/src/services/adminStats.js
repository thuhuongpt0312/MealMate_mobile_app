import { store } from '../data/store.js';
import { DAY_MS, localDay, today } from '../utils/time.js';

/** Số liệu cho các thẻ tổng quan trên trang chủ admin (ngày tính theo giờ Việt Nam). */
export function overview() {
  const all = store.listUsers();
  const users = all.filter((u) => u.role === 'user');
  const recipes = store.listRecipes();
  const plans = store.listMealPlans();
  const weekAgo = new Date(Date.now() - 7 * DAY_MS).toISOString();

  const countBy = (list, key) => list.reduce((acc, item) => ({ ...acc, [item[key]]: (acc[item[key]] ?? 0) + 1 }), {});
  const totalCost = plans.reduce((sum, p) => sum + p.totalCost, 0);
  const todayStr = today();

  return {
    users: {
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      locked: users.filter((u) => u.status === 'locked').length,
      newLast7Days: users.filter((u) => u.createdAt >= weekAgo).length,
      admins: all.length - users.length,
    },
    recipes: { total: recipes.length, byStatus: countBy(recipes, 'status') },
    mealPlans: {
      total: plans.length,
      createdToday: plans.filter((p) => localDay(p.createdAt) === todayStr).length,
      averageCost: plans.length ? Math.round(totalCost / plans.length) : 0,
      overBudget: plans.filter((p) => p.budget && (p.netCost ?? p.totalCost) > p.budget).length,
    },
  };
}

/** Số thực đơn và người dùng mới theo từng ngày (giờ Việt Nam), dùng cho biểu đồ cột. */
export function dailyActivity(days) {
  const now = Date.now();
  const buckets = Array.from({ length: days }, (_, i) => ({
    date: localDay(new Date(now - (days - 1 - i) * DAY_MS)),
    mealPlans: 0,
    newUsers: 0,
  }));
  const byDate = new Map(buckets.map((b) => [b.date, b]));
  for (const p of store.listMealPlans()) {
    const bucket = byDate.get(localDay(p.createdAt));
    if (bucket) bucket.mealPlans++;
  }
  for (const u of store.listUsers()) {
    const bucket = byDate.get(localDay(u.createdAt));
    if (bucket && u.role === 'user') bucket.newUsers++;
  }
  return buckets;
}

/** Món xuất hiện nhiều nhất trong các thực đơn đã tạo. */
export function popularRecipes(limit) {
  const counts = new Map();
  for (const plan of store.listMealPlans()) {
    for (const id of plan.days.flatMap((d) => d.meals)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, timesPlanned]) => ({ id, name: store.findRecipe(id)?.name ?? '(đã xóa)', timesPlanned }));
}

/**
 * Tỉ lệ quay lại thật: trong số người dùng đã đăng ký ít nhất N ngày,
 * bao nhiêu người còn hoạt động (lastSeenAt hoặc tạo thực đơn) sau ngày thứ N. null nếu chưa ai đủ N ngày.
 */
export function retention() {
  const users = store.listUsers().filter((u) => u.role === 'user');
  const lastActive = (u) => {
    const planTimes = store.listMealPlans(u.id).map((p) => Date.parse(p.createdAt));
    return Math.max(Date.parse(u.lastSeenAt ?? u.createdAt), ...planTimes);
  };
  const rate = (n) => {
    const eligible = users.filter((u) => Date.now() - Date.parse(u.createdAt) >= n * DAY_MS);
    if (!eligible.length) return { value: null, eligible: 0 };
    const kept = eligible.filter((u) => lastActive(u) - Date.parse(u.createdAt) >= n * DAY_MS).length;
    return { value: Number((kept / eligible.length).toFixed(2)), eligible: eligible.length };
  };
  const [d1, d7, d30] = [rate(1), rate(7), rate(30)];
  return {
    totalUsers: users.length,
    usersWithPlans: users.filter((u) => store.listMealPlans(u.id).length > 0).length,
    day1: d1.value,
    day7: d7.value,
    day30: d30.value,
    eligible: { day1: d1.eligible, day7: d7.eligible, day30: d30.eligible },
  };
}
