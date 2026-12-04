// S15 · Thống kê chi phí
import { me, plans as plansApi } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { asyncView, emptyView, headerBar, progressBar } from '../ui.js';
import { FOOD_GROUPS, formatDateRange, formatVnd, h, mount, parseApiDate, shortDay, toApiDate } from '../util.js';
import { barChart } from './nutrition.js';

const PERIODS = [
  { key: 'week', label: 'Tuần', days: 7, multiplier: 1 },
  { key: 'month', label: 'Tháng', days: 30, multiplier: 4 },
  { key: 'quarter', label: '3 tháng', days: 90, multiplier: 12 },
  { key: 'year', label: 'Năm', days: 365, multiplier: 52 },
];

async function loadStats(period) {
  const [prefs, all] = await Promise.all([me.preferences().catch(() => null), plansApi.list()]);
  const weeklyBudget = prefs?.weeklyBudget ?? 700_000;
  let selected;
  if (period.key === 'week') {
    const active = await getActivePlan();
    selected = active ? [active] : all.items.slice(0, 1);
  } else {
    const cutoff = toApiDate(new Date(Date.now() - period.days * 86_400_000));
    selected = all.items.filter((p) => !parseApiDate(p.startDate) || p.startDate >= cutoff);
  }
  if (!selected.length) return { empty: true };

  const detail = selected[0].recipes ? selected[0] : await plansApi.get(selected[0].id);
  const lists = await Promise.all(selected.map((p) => plansApi.shopping(p.id).catch(() => ({ items: [] }))));
  return { weeklyBudget, selected, detail, shoppingItems: lists.flatMap((l) => l.items) };
}

export default function render(container) {
  let period = PERIODS[0];
  const head = h('div');
  const tabs = h('div.segmented', { style: { maxWidth: '480px' } });
  const body = h('div.stack.loose');
  mount(container, head, tabs, body);

  const setSubtitle = (text) => mount(head, headerBar('Thống kê chi phí', { subtitle: text }));

  const draw = () => {
    mount(tabs, PERIODS.map((p) => h('button', { type: 'button', class: p === period ? 'active' : '', onclick: () => { period = p; draw(); } }, p.label)));
    setSubtitle(period.key === 'week' ? '7 ngày gần nhất' : `${period.days} ngày gần nhất`);

    asyncView(body, () => loadStats(period), (data) => {
      if (data.empty) {
        return emptyView({
          title: 'Chưa có dữ liệu chi tiêu cho giai đoạn này',
          message: 'Hãy tạo thực đơn tuần để hệ thống tự động thống kê chi phí thực tế.',
          iconName: 'chart',
          action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
        });
      }
      const { weeklyBudget, selected, detail, shoppingItems } = data;
      setSubtitle(period.key === 'week'
        ? formatDateRange(detail.startDate, detail.endDate)
        : `${period.days} ngày gần nhất (${selected.length} thực đơn)`);

      // Tab Tuần: dùng ngân sách đã quy theo số ngày của thực đơn (thực đơn 3 ngày không bị so với ngân sách 7 ngày)
      const periodBudget = period.key === 'week' && detail.budget ? detail.budget : weeklyBudget * period.multiplier;
      // Chi phí thực (tiền chợ trừ đồ khô còn dư dùng tiếp) – cùng số so với ngân sách ở màn thực đơn
      const totalPlan = selected.reduce((s, p) => s + (p.netCost ?? p.totalCost), 0);
      const totalShopping = shoppingItems.reduce((s, i) => s + i.cost, 0);
      // Tiết kiệm nhờ tủ bếp = giá trị đồ trong tủ được thực đơn dùng (thực đơn cũ: ước lượng như trước)
      const saved = selected.every((p) => p.pantryUsedValue !== undefined)
        ? selected.reduce((s, p) => s + p.pantryUsedValue, 0)
        : Math.max(totalPlan - totalShopping, 0);
      const pct = Math.trunc((totalPlan / periodBudget) * 100);
      const within = totalPlan <= periodBudget;
      const meals = selected.reduce((s, p) => s + p.days.reduce((a, d) => a + (d.slots ? d.slots.length : d.meals.length), 0), 0);
      const personDays = selected.reduce((s, p) => s + p.days.length * p.servings, 0);

      let chart = null;
      if (detail.days?.length) {
        if (period.key === 'week' && detail.recipes) {
          chart = h('section.card', h('div.card-title', 'Chi phí theo từng ngày trong tuần'),
            barChart(detail.days.map((d) => {
              const date = parseApiDate(d.date);
              return {
                label: date ? shortDay(date) : d.date.slice(-2),
                value: d.meals.reduce((s, id) => s + (detail.recipes[id]?.pricePerServing ?? 0) * detail.servings, 0),
              };
            }), { format: (v) => `${Math.round(v / 1000)}k` }));
        } else {
          chart = h('section.card', h('div.card-title', 'Chi phí theo các thực đơn'),
            barChart(selected.slice(0, 7).reverse().map((p) => ({ label: p.startDate.slice(-5), value: p.netCost ?? p.totalCost })),
              { format: (v) => `${Math.round(v / 1000)}k` }));
        }
      }

      const byGroup = Object.keys(FOOD_GROUPS).map((g) => ({
        g, amount: shoppingItems.filter((i) => (FOOD_GROUPS[i.group] ? i.group : 'OTHER') === g).reduce((s, i) => s + i.cost, 0),
      }));

      return [
        h('div.card.stack',
          h('div.muted.small.bold', { style: { letterSpacing: '.08em' } }, 'TỔNG CHI DỰ KIẾN'),
          h('div', { style: { fontSize: '30px', fontWeight: 800 } }, formatVnd(totalPlan)),
          h('div.row.between', h('span.muted', `Ngân sách ${formatVnd(periodBudget)}`), h('strong', { class: within ? 'green' : 'orange' }, `${pct}%`)),
          progressBar(pct, within ? '' : 'orange'),
          h('span.badge.green', { style: { alignSelf: 'flex-start', whiteSpace: 'normal' } },
            `Đi chợ thực tế: ${formatVnd(totalShopping)} • Tiết kiệm nhờ tủ bếp: ${formatVnd(saved)}`),
          h('div.grid-2',
            h('div.stat', h('div.value', formatVnd(Math.trunc(totalPlan / Math.max(meals, 1)))), h('div.label', 'Trung bình/bữa')),
            h('div.stat', h('div.value', formatVnd(Math.trunc(totalPlan / Math.max(personDays, 1)))), h('div.label', 'TB/người/ngày')))),
        h('div.grid-2.collapse',
          chart,
          h('section.card',
            h('div.card-title', 'Chi tiêu đi chợ theo nhóm thực phẩm'),
            h('div.stack', byGroup.map(({ g, amount }) => h('div.stack.tight',
              h('div.row.between', h('span', FOOD_GROUPS[g]), h('strong', formatVnd(amount))),
              progressBar((amount / Math.max(totalShopping, 1)) * 100)))))),
      ];
    }, { loadingText: 'Đang tính chi phí…' });
  };
  draw();
}
