// S11 · Dinh dưỡng (calo tính theo 1 phần ăn/người)
import { me } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { asyncView, emptyView, headerBar, progressBar } from '../ui.js';
import { formatDateRange, h, MEAL_SLOTS, mount, parseApiDate, shortDay, SLOT_ORDER } from '../util.js';

const targetFor = (goal) => {
  const g = goal.toLowerCase();
  if (g.includes('giảm')) return 1500;
  if (g.includes('tăng')) return 2100;
  return 1750;
};

export function barChart(entries, { format = String, tone = '' } = {}) {
  const max = Math.max(1, ...entries.map((e) => e.value));
  return h('div.bars', entries.map((e) => h('div.bar-col',
    h('span.bar-value', format(e.value)),
    h('div.bar', { class: e.tone ?? tone, style: { height: `${Math.min(1, Math.max(0.15, e.value / max)) * 100}%` }, title: `${e.label}: ${format(e.value)}` }),
    h('span.bar-label', e.label))));
}

export function ring(percent, label, sub, { color = '#a3e2bc', track = 'rgba(255,255,255,.2)', size = 120 } = {}) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  return h('div.ring', { style: { width: `${size}px`, height: `${size}px` },
    html: `<svg viewBox="0 0 120 120" width="${size}" height="${size}"><circle cx="60" cy="60" r="${r}" fill="none" stroke="${track}" stroke-width="10"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(c * p) / 100} ${c}"/></svg>` },
  h('div.ring-label', h('div', label, h('small', { style: { color: 'inherit', opacity: 0.8 } }, sub))));
}

export default function render(container) {
  const header = h('div');
  const body = h('div.stack.loose');
  mount(container, header, body);
  mount(header, headerBar('Dinh dưỡng', { subtitle: 'Tổng quan năng lượng thực đơn' }));

  asyncView(body, async () => {
    const [prefs, plan] = await Promise.all([me.preferences(), getActivePlan()]);
    return { goal: prefs.goal || 'Ăn uống cân bằng', plan };
  }, ({ goal, plan }) => {
    if (!plan || !plan.days.length) {
      return emptyView({
        title: 'Chưa có thực đơn để phân tích',
        message: 'Hãy tạo thực đơn tuần để xem biểu đồ năng lượng (kcal) và tỷ lệ cân bằng từng bữa ăn.',
        iconName: 'leaf',
        action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
      });
    }
    mount(header, headerBar('Dinh dưỡng', { subtitle: `Thực đơn ${formatDateRange(plan.startDate, plan.endDate)}` }));

    const recipeOf = (id) => plan.recipes?.[id];
    const target = targetFor(goal);
    const daily = plan.days.map((d) => {
      const date = parseApiDate(d.date);
      return { label: date ? shortDay(date) : d.date.slice(-2), value: d.meals.reduce((s, id) => s + (recipeOf(id)?.calories ?? 0), 0) };
    });
    const total = daily.reduce((s, d) => s + d.value, 0);
    const avg = Math.trunc(total / daily.length);
    const balanced = daily.filter((d) => d.value >= target - 350 && d.value <= target + 350).length;
    const match = Math.min(120, Math.max(0, Math.trunc((avg / target) * 100)));

    const slotKcal = Object.fromEntries(SLOT_ORDER.map((s) => [s, 0]));
    for (const d of plan.days) for (const id of d.meals) {
      const r = recipeOf(id);
      if (r && slotKcal[r.slot] !== undefined) slotKcal[r.slot] += r.calories;
    }

    return [
      h('div.card.row.wrap', { style: { background: 'var(--green-dark)', color: '#fff', border: 0, gap: '20px' } },
        ring(match, `${match}%`, 'Mục tiêu'),
        h('div.stack.tight',
          h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, goal.toUpperCase()),
          h('div', { style: { fontSize: '24px', fontWeight: 800 } }, `Trung bình ${avg} kcal/ngày`),
          h('div', { style: { opacity: 0.85 } }, `${balanced}/${daily.length} ngày cân đối quanh ngưỡng ${target} kcal/người.`))),
      h('div.grid-2.collapse',
        h('section.card', h('div.card-title', 'Năng lượng mỗi ngày (kcal/người)'), barChart(daily)),
        h('section.card',
          h('div.card-title', 'Phân bổ năng lượng theo bữa ăn'),
          h('div.stack', SLOT_ORDER.map((slot) => {
            const ratio = slotKcal[slot] / Math.max(total, 1);
            return h('div.stack.tight',
              h('div.row.between', h('strong', MEAL_SLOTS[slot]),
                h('span.muted.small', `~${Math.trunc(slotKcal[slot] / daily.length)} kcal/ngày (${Math.trunc(ratio * 100)}%)`)),
              progressBar(ratio * 100));
          })))),
    ];
  }, { loadingText: 'Đang phân tích thực đơn…' });
}
