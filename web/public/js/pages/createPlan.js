// S05 · Tạo thực đơn
import { me, meta } from '../api.js';
import { navigate } from '../app.js';
import { headerBar } from '../ui.js';
import { formatVnd, h, icon, mount } from '../util.js';

const newRequestId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export default function render(container) {
  let days = 7;
  let servings = 2;
  let weeklyBudget = null;
  let maxServings = 10;
  let maintenance = false;

  const draw = () => {
    const budget = weeklyBudget ? Math.round((weeklyBudget * days) / 7) : null;
    mount(container,
      headerBar('Tạo thực đơn', { subtitle: 'Chọn số ngày và số người' }),
      h('div.card.stack', { style: { maxWidth: '640px' } },
        maintenance && h('p.form-error', { role: 'alert' }, 'Hệ thống đang bảo trì, tạm thời chưa tạo được thực đơn mới.'),
        h('div.row',
          h('span.state-icon', { style: { width: '52px', height: '52px', borderRadius: '14px' } }, icon('calendar', 24)),
          h('div',
            h('h2', 'Lên kế hoạch cho tuần mới'),
            h('p.muted', `${days} ngày · ${servings} người` + (budget ? ` · ngân sách ${formatVnd(budget)} cho ${days} ngày` : '')))),
        h('div.segmented', { role: 'radiogroup', 'aria-label': 'Số ngày' },
          [3, 5, 7].map((d) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(d === days), class: d === days ? 'active' : '', onclick: () => { days = d; draw(); } }, `${d} ngày`))),
        h('div.row.between',
          h('strong', { id: 'servings-label' }, 'Số người ăn'),
          h('div.stepper', { role: 'group', 'aria-labelledby': 'servings-label' },
            h('button', { 'aria-label': 'Bớt một người', disabled: servings <= 1, onclick: () => { servings--; draw(); } }, '−'),
            h('span', { 'aria-live': 'polite' }, servings),
            h('button', { 'aria-label': 'Thêm một người', disabled: servings >= maxServings, onclick: () => { servings++; draw(); } }, '+'))),
        h('div.card.soft.row',
          h('span.green', icon('sparkle')),
          h('div', h('strong', 'Tiết kiệm thông minh'), h('p.muted.small', 'MealMate ưu tiên món hợp mục tiêu, cố gắng giữ trong ngân sách và trừ nguyên liệu sẵn có trong tủ bếp.'))),
        h('button.btn.primary.lg.block', {
          disabled: maintenance,
          onclick: () => navigate(`/generating?days=${days}&servings=${servings}&rid=${encodeURIComponent(newRequestId())}`),
        }, 'Tạo thực đơn', icon('chevron', 18))));
  };

  draw();
  Promise.all([me.preferences().catch(() => null), meta().catch(() => null)]).then(([p, m]) => {
    if (m) {
      maxServings = m.maxServings;
      maintenance = m.maintenanceMode;
    }
    if (p) {
      servings = Math.min(p.servings ?? 2, maxServings);
      weeklyBudget = p.weeklyBudget ?? null;
    }
    if (container.isConnected) draw();
  });
}
