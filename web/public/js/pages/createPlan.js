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
  let estimate = null;
  let estimateKey = '';

  // Ước tính bằng chính bộ lên thực đơn trên server cho số ngày + số người đang chọn
  const loadEstimate = () => {
    const key = `${days}|${servings}`;
    if (key === estimateKey) return;
    estimateKey = key;
    estimate = null;
    me.estimate({ days, servings }).then((result) => {
      if (key !== estimateKey) return;
      estimate = result;
      if (container.isConnected) draw();
    }).catch(() => {});
  };

  const draw = () => {
    loadEstimate();
    const budget = weeklyBudget ? Math.round((weeklyBudget * days) / 7) : null;
    const low = estimate && budget && budget < estimate.minimum;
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
        h('div.card.soft.stack.tight',
          h('div.row', h('span.green', icon('sparkle')), h('strong', 'Dự kiến chi phí')),
          estimate
            ? [
              h('div.row.between', h('span', 'Tối thiểu (vẫn đủ chất, không lặp món)'), h('strong', formatVnd(estimate.minimum))),
              h('div.row.between', h('span', 'Thoải mái'), h('strong', formatVnd(estimate.comfortable))),
              budget && h('div.row.between', h('span', 'Ngân sách của bạn'), h('strong', { class: low ? 'orange' : 'green' }, formatVnd(budget))),
              low && h('p.small.orange', 'Ngân sách thấp hơn mức tối thiểu. MealMate sẽ lên thực đơn tiết kiệm nhất và báo rõ phần chênh lệch – bạn có thể tăng ngân sách trong Cá nhân › Tùy chọn.'),
            ]
            : h('p.muted.small', 'Đang tính theo giá chợ và đồ trong tủ bếp…'),
          h('p.muted.small', 'Thực đơn cân đối calo, đạm, rau theo mục tiêu; dùng đồ trong tủ trước; danh sách đi chợ làm tròn theo quy cách bán và chia theo lần đi chợ.')),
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
