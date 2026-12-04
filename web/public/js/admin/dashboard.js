// Admin · Tổng quan
import { admin } from '../api.js';
import { badge } from '../ui.js';
import { formatVnd, h, icon, mealImage, MEAL_SLOTS, mount } from '../util.js';

export default async function dashboard(ctx) {
  const [overview, activity, popular, plans, recipes] = await ctx.track(Promise.all([
    admin.overview(),
    admin.activity(7),
    admin.popularRecipes(5),
    admin.mealPlans({ limit: 50 }),
    admin.recipes({ limit: 100 }),
  ]));

  const kpi = (label, value, sub, bg, accent, iconName, tab) => h('button.kpi', { type: 'button', style: { background: bg, color: accent }, onclick: () => ctx.goTab(tab) },
    h('span.kpi-icon', icon(iconName, 20)), h('span.kpi-label', label), h('span.kpi-value', value), h('span.kpi-sub', sub));

  const { users, recipes: r, mealPlans: mp } = overview;
  const over = mp.overBudget > 0;

  // Biểu đồ cột đôi: thực đơn & người dùng mới
  const max = Math.max(1, ...activity.items.flatMap((d) => [d.mealPlans, d.newUsers]));
  const barH = (v) => `${Math.max(6, (v / max) * 72)}px`;
  const chart = h('div.group-bars', activity.items.map((d) => h('div.g',
    h('span.tiny.muted', `${d.mealPlans}/${d.newUsers}`),
    h('div.pair',
      h('div', { style: { height: barH(d.mealPlans), background: 'var(--forest-mid)' }, title: `${d.date}: ${d.mealPlans} thực đơn` }),
      h('div', { style: { height: barH(d.newUsers), background: '#81c784' }, title: `${d.date}: ${d.newUsers} người dùng mới` })),
    h('span.tiny.muted', d.date.slice(5)))));

  const timesOf = new Map(popular.items.map((p) => [p.id, p.timesPlanned]));
  const carousel = h('div.carousel', recipes.items.slice(0, 6).map((rec) => {
    const n = timesOf.get(rec.id) ?? 0;
    return h('div.rc',
      mealImage(rec, ''),
      h('div.rc-body',
        h('span.tiny.bold', { style: { color: 'var(--forest-mid)' } }, (MEAL_SLOTS[rec.slot] ?? rec.slot).toUpperCase()),
        h('strong', { style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, rec.name),
        h('div.row.between',
          h('span.tiny.muted', n ? `${n} lượt chọn` : `${rec.minutes}p • ${rec.calories} kcal`),
          h('strong.small', { style: { color: 'var(--forest)' } }, formatVnd(rec.pricePerServing)))));
  }));

  const recent = plans.items.slice(0, 5);

  mount(ctx.body,
    h('section.admin-hero',
      h('div.kicker', 'BẢNG ĐIỀU KHIỂN QUẢN TRỊ'),
      h('h2', 'Trung tâm điều hành MealMate'),
      h('p', 'Dữ liệu trực tuyến từ máy chủ • Quản lý thực đơn, nguyên liệu & người dùng')),
    h('h3', { style: { color: 'var(--forest)' } }, 'Chỉ số hệ thống'),
    h('div.kpi-grid',
      kpi('Người dùng', `${users.total} tài khoản`, `+${users.newLast7Days} mới 7 ngày • ${users.locked} bị khóa • không tính ${users.admins ?? 0} admin`, '#E8F5E9', '#2E7D32', 'users', 'users'),
      kpi('Kho công thức', `${r.total} món`, `${r.byStatus.published ?? 0} đã duyệt • ${r.byStatus.draft ?? 0} nháp`, '#E0F2F1', '#00695C', 'dish', 'recipes'),
      kpi('Thực đơn đã tạo', `${mp.total} tuần`, `Hôm nay: +${mp.createdToday} thực đơn`, 'var(--amber-soft)', 'var(--amber)', 'calendar', 'reports'),
      kpi('Chi phí TB / tuần', mp.averageCost ? formatVnd(mp.averageCost) : '0 ₫', `${mp.overBudget} thực đơn vượt ngân sách`,
        over ? 'var(--red-soft)' : '#F3E5F5', over ? 'var(--red)' : '#6A1B9A', 'chart', 'reports')),
    h('section.card',
      h('div.card-title', 'Hoạt động 7 ngày gần nhất',
        h('span.row.tiny.muted', { style: { gap: '12px', fontWeight: 500 } },
          h('span.row', { style: { gap: '4px' } }, h('i', { style: { width: '10px', height: '10px', borderRadius: '3px', background: 'var(--forest-mid)', display: 'inline-block' } }), 'Thực đơn'),
          h('span.row', { style: { gap: '4px' } }, h('i', { style: { width: '10px', height: '10px', borderRadius: '3px', background: '#81c784', display: 'inline-block' } }), 'User mới'))),
      chart),
    h('section.stack',
      h('div.row.between',
        h('h3', { style: { color: 'var(--forest)' } }, popular.items.length ? 'Món được chọn nhiều nhất' : 'Công thức trong hệ thống'),
        h('button.link-btn', { style: { color: 'var(--forest-mid)' }, onclick: () => ctx.goTab('recipes') }, 'Quản lý →')),
      carousel),
    h('section.stack',
      h('h3', { style: { color: 'var(--forest)' } }, `Thực đơn gần đây (${plans.total})`),
      recent.length
        ? h('div.card', h('div.list', recent.map((p) => {
          const overBudget = p.budget && (p.netCost ?? p.totalCost) > p.budget;
          return h('div.list-row',
            h('div.grow',
              h('div.bold', p.userName || 'Người dùng'),
              h('div.muted.small', `${p.startDate} → ${p.endDate} • ${p.servings} người (${p.dayCount} ngày)`)),
            h('div', { style: { textAlign: 'right' } },
              h('div.bold', formatVnd(p.totalCost)),
              overBudget ? badge('Vượt ngân sách', 'red') : badge('Đạt ngân sách', 'mint')));
        })))
        : h('p.muted', 'Người dùng chưa tạo thực đơn nào.')));
}
