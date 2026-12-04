// S03 · Thiết lập tùy chọn (3 bước). Mở từ Cá nhân với ?edit=1 thì lưu xong quay lại.
import { me, meta } from '../api.js';
import { navigate } from '../app.js';
import { asyncView, chip, headerBar, withBusy } from '../ui.js';
import { formatVnd, h, icon, mount } from '../util.js';

const GOALS = ['Ăn uống cân bằng', 'Giảm cân lành mạnh', 'Tăng cơ', 'Tiết kiệm chi phí'];
const AVOID = ['Hải sản', 'Thịt bò', 'Thịt heo', 'Đậu phộng', 'Sữa', 'Đồ cay'];
const BUDGET_STEP = 50_000;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function counter({ value, unit, onMinus, onPlus, minusLabel, plusLabel, minDisabled, maxDisabled }) {
  return h('div.card.row.between',
    h('button.icon-btn', { 'aria-label': minusLabel, disabled: minDisabled, onclick: onMinus }, h('strong', { style: { fontSize: '20px' } }, '−')),
    h('div', { style: { textAlign: 'center' } }, h('div', { style: { fontSize: '30px', fontWeight: 800 } }, value), h('div.muted', unit)),
    h('button.icon-btn', { 'aria-label': plusLabel, disabled: maxDisabled, onclick: onPlus }, icon('plus')));
}

function optionCard(title, subtitle, selected, onClick) {
  return h('button.card.clickable.row', {
    type: 'button',
    style: { textAlign: 'left', width: '100%', borderColor: selected ? 'var(--green)' : '', background: selected ? 'var(--green-soft)' : '' },
    onclick: onClick,
  },
  h('div.grow', { style: { flex: 1 } }, h('div', { style: { fontWeight: selected ? 700 : 500 } }, title), subtitle && h('div.muted.small', subtitle)),
  selected && h('span.green', icon('check')));
}

export default function render(container, { query }) {
  const editing = query.edit === '1';
  let step = 1;
  let prefs;

  const draw = () => {
    const error = h('p.form-error.hidden', { style: { background: 'var(--orange-soft)', color: '#b45f0f' } });
    const next = h('button.btn.primary.lg.block', {
      onclick: () => {
        if (step < 3) { step++; draw(); return; }
        withBusy(next, async () => {
          next.textContent = 'Đang lưu…';
          try {
            await me.savePreferences({ servings: prefs.servings, goal: prefs.goal, weeklyBudget: prefs.weeklyBudget, tastes: prefs.tastes, avoid: prefs.avoid });
            if (editing) navigate('/profile', { replace: true });
            else navigate('/home', { replace: true });
          } catch (err) {
            next.textContent = 'Hoàn tất';
            error.textContent = err.message;
            error.classList.remove('hidden');
          }
        });
      },
    }, step < 3 ? 'Tiếp tục' : 'Hoàn tất', icon('chevron', 18));

    let body;
    if (step === 1) {
      body = [
        h('h2', 'Bạn lên kế hoạch cho ai?'), h('p.muted', 'Bạn có thể thay đổi bất cứ lúc nào.'),
        counter({
          value: prefs.servings, unit: 'người', minusLabel: 'Giảm', plusLabel: 'Tăng',
          minDisabled: prefs.servings <= 1, maxDisabled: prefs.servings >= maxServings,
          onMinus: () => { prefs.servings = clamp(prefs.servings - 1, 1, maxServings); draw(); },
          onPlus: () => { prefs.servings = clamp(prefs.servings + 1, 1, maxServings); draw(); },
        }),
        optionCard('Chỉ mình tôi', 'Thực đơn cho 1 người', prefs.servings === 1, () => { prefs.servings = 1; draw(); }),
        optionCard('Gia đình tôi', 'Thực đơn cho cả nhà', prefs.servings > 1, () => { if (prefs.servings === 1) prefs.servings = 3; draw(); }),
      ];
    } else if (step === 2) {
      body = [
        h('h2', 'Mục tiêu của bạn là gì?'), h('p.muted', 'MealMate chọn món theo mục tiêu này.'),
        ...GOALS.map((g) => optionCard(g, null, prefs.goal === g, () => { prefs.goal = g; draw(); })),
      ];
    } else {
      body = [
        h('h2', 'Ngân sách mỗi tuần'), h('p.muted', 'Dùng để cảnh báo khi thực đơn vượt mức chi tiêu.'),
        counter({
          value: formatVnd(prefs.weeklyBudget), unit: 'mỗi tuần',
          minusLabel: 'Giảm 50.000đ', plusLabel: 'Tăng 50.000đ',
          minDisabled: prefs.weeklyBudget <= 100_000, maxDisabled: prefs.weeklyBudget >= 5_000_000,
          onMinus: () => { prefs.weeklyBudget = clamp(prefs.weeklyBudget - BUDGET_STEP, 100_000, 5_000_000); draw(); },
          onPlus: () => { prefs.weeklyBudget = clamp(prefs.weeklyBudget + BUDGET_STEP, 100_000, 5_000_000); draw(); },
        }),
        h('h3', { style: { marginTop: '8px' } }, 'Món cần tránh'),
        h('p.muted', 'Thực đơn sẽ bỏ các món có nguyên liệu này.'),
        h('div.chips', AVOID.map((a) => chip(a, prefs.avoid.includes(a), () => {
          prefs.avoid = prefs.avoid.includes(a) ? prefs.avoid.filter((x) => x !== a) : [...prefs.avoid, a];
          draw();
        }))),
      ];
    }

    const showBack = step > 1 || editing;
    mount(container, h('div.setup-wrap',
      headerBar('Vài điều về bạn', {
        subtitle: `Bước ${step}/3`,
        back: showBack ? () => (step > 1 ? (step--, draw()) : navigate('/profile')) : false,
      }),
      h('div.progress', h('div.progress-fill', { style: { width: `${(step / 3) * 100}%` } })),
      h('div.stack', body),
      error,
      next));
  };

  let maxServings = 10;
  asyncView(container, async () => {
    const [data, m] = await Promise.all([me.preferences(), meta().catch(() => null)]);
    if (m) maxServings = m.maxServings;
    return data;
  }, (data) => {
    prefs = {
      servings: Math.min(data.servings ?? 2, maxServings),
      goal: data.goal || 'Ăn uống cân bằng',
      weeklyBudget: data.weeklyBudget ?? 700_000,
      tastes: data.tastes ?? [],
      avoid: data.avoid ?? [],
    };
    queueMicrotask(draw);
    return h('div');
  });
}
