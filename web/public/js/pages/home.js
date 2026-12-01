// S04 · Trang chủ
import { me, plans as plansApi } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan, refreshMe } from '../data.js';
import { session } from '../state.js';
import { progressBar } from '../ui.js';
import {
  budgetPercent, displayName, formatDateRange, formatFullDate, formatVnd, greeting, h, icon, IMAGES,
  mealImage, MEAL_SLOTS, mealSlotForHour, mount, todayApi,
} from '../util.js';

export default function render(container) {
  const now = new Date();
  const state = { loading: true, user: session.user, prefs: null, plan: null, shopping: null, error: null };

  const draw = () => {
    const { plan, prefs, user, loading, error, shopping } = state;
    const budget = plan?.budget ?? prefs?.weeklyBudget ?? null;
    const servings = plan?.servings ?? prefs?.servings;

    // Bữa sắp tới hôm nay
    let nextMeal = null;
    const today = plan?.days.find((d) => d.date === todayApi());
    if (today) {
      const meals = today.meals.map((id) => plan.recipes?.[id]).filter(Boolean);
      nextMeal = meals.find((m) => m.slot === mealSlotForHour(now.getHours())) ?? meals[0] ?? null;
    }

    const todayCard = h('button.card.clickable.meal-card', {
      type: 'button',
      style: { width: '100%', textAlign: 'left' },
      onclick: () => {
        if (nextMeal) navigate(`/meal/${encodeURIComponent(nextMeal.id)}?servings=${plan.servings}`);
        else if (plan) navigate('/plan');
        else navigate('/create-plan');
      },
    },
    mealImage(nextMeal ?? { name: 'Thực đơn hôm nay' }),
    h('div.info',
      h('div.slot-label', nextMeal ? MEAL_SLOTS[nextMeal.slot].toUpperCase() : loading ? 'ĐANG TẢI' : 'HÔM NAY'),
      h('div.name', nextMeal ? nextMeal.name : loading ? '…' : plan ? 'Hôm nay không có trong thực đơn' : 'Bạn chưa có thực đơn'),
      h('div.muted.small', nextMeal
        ? `${nextMeal.minutes} phút · ${formatVnd(nextMeal.pricePerServing)}/phần`
        : plan ? `Xem thực đơn ${formatDateRange(plan.startDate, plan.endDate)}`
          : loading ? '' : 'Chạm để tạo thực đơn tuần này')),
    icon('chevron'));

    const spent = plan?.totalCost ?? 0;
    const percent = budgetPercent(spent, budget);
    const over = budget && spent > budget;

    const quick = (label, sub, iconName, path, tone = '') => h('button.quick', { type: 'button', onclick: () => navigate(path) },
      h('span.qi', { class: tone }, icon(iconName)), h('strong', label), h('span', sub));

    mount(container,
      h('header.row.between.top',
        h('div',
          h('p.muted.small', formatFullDate(now)),
          h('h1', greeting(now.getHours()) + (user?.name ? `, ${displayName(user.name)}` : ''))),
        h('button.icon-btn', { 'aria-label': 'Thông báo', onclick: () => navigate('/notifications') }, icon('bell'), h('span.dot'))),

      error && !loading && h('p.form-error', { role: 'alert', style: { background: 'var(--orange-soft)', color: '#b45f0f' } }, error),
      h('section.hero',
        h('img', { src: IMAGES.comGaGung, alt: '' }),
        h('div.hero-body',
          h('span.badge', { style: { background: 'rgba(255,255,255,.18)', color: '#fff', alignSelf: 'flex-start' } }, 'TUẦN MỚI THẬT NHẸ NHÀNG'),
          h('h2', { style: { fontSize: '26px' } }, 'Ăn ngon mà chẳng cần đắn đo.'),
          h('p', { style: { opacity: 0.9 } }, plan
            ? `Đang xem: ${plan.days.length} ngày · ${plan.servings} người · ${formatDateRange(plan.startDate, plan.endDate)}`
            : [servings && `${servings} người`, prefs?.weeklyBudget && `ngân sách ${formatVnd(prefs.weeklyBudget)}/tuần`].filter(Boolean).join(' · ') || 'Lên thực đơn cho cả tuần chỉ với vài chạm'),
          h('button.btn', { style: { alignSelf: 'flex-start', background: '#fff', color: 'var(--green-dark)' }, onclick: () => navigate('/create-plan') }, icon('plus', 18), 'Tạo thực đơn'))),

      h('div.grid-2.collapse',
        h('section.stack',
          h('div.section-title', h('h2', 'Thực đơn hôm nay'), h('a', { href: '#/plan' }, 'Xem cả tuần')),
          todayCard),
        h('section.stack',
          h('div.section-title', h('h2', 'Chi phí thực đơn')),
          h('div.card.stack.tight',
            h('div', { style: { fontSize: '26px', fontWeight: 800 } }, formatVnd(spent)),
            progressBar(percent, over ? 'orange' : ''),
            budget && plan && h('p.small', { class: over ? 'orange' : 'muted' },
              over ? `Vượt ngân sách ${formatVnd(spent - budget)} (${percent}% của ${formatVnd(budget)})` : `${percent}% ngân sách ${formatVnd(budget)} cho ${plan.days.length} ngày`),
            shopping && h('p.small.muted', `Cần mua thêm ${formatVnd(shopping.remaining)} (đã trừ tủ bếp)`)))),

      h('section.stack',
        h('div.section-title', h('h2', 'Tiện ích & Khám phá')),
        h('div.quick-grid',
          quick('Tủ bếp', 'Nguyên liệu sẵn có', 'fridge', '/pantry'),
          quick('Dinh dưỡng', 'Năng lượng mỗi ngày', 'leaf', '/nutrition'),
          quick('Yêu thích', 'Món bạn đã lưu', 'heart', '/favorites', 'orange'),
          quick('Thống kê', 'Chi phí theo kỳ', 'chart', '/cost-stats', 'orange'))));
  };

  draw();
  const problems = [];
  const soft = (promise, fallback) => promise.catch((err) => {
    if (err.status !== 401) problems.push(err.message);
    return fallback;
  });
  Promise.all([soft(refreshMe(), session.user), soft(me.preferences(), null), getActivePlan()])
    .then(async ([user, prefs, plan]) => {
      const shopping = plan ? await soft(plansApi.shopping(plan.id), null) : null;
      Object.assign(state, { user, prefs, plan, shopping });
      if (problems.length) state.error = `Một số dữ liệu chưa tải được: ${problems[0]}`;
    })
    .catch((err) => { state.error = err.message; })
    .finally(() => {
      state.loading = false;
      if (container.isConnected) draw();
    });
}
