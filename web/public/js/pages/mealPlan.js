// S07 · Thực đơn tuần
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { asyncView, emptyView } from '../ui.js';
import {
  budgetPercent, formatDateRange, formatVnd, h, icon, longDay, mealImage, MEAL_SLOTS, mount, parseApiDate,
  shortDay, todayApi,
} from '../util.js';

export function mealRow(meal, id, onClick) {
  return h('button.card.clickable.meal-card', { type: 'button', style: { width: '100%', textAlign: 'left' }, onclick: onClick },
    mealImage(meal ?? { id }),
    h('div.info',
      h('div.row', { style: { gap: '6px' } },
        h('span.slot-label', meal ? MEAL_SLOTS[meal.slot]?.toUpperCase() ?? 'MÓN ĂN' : 'MÓN ĂN'),
        meal?.available === false && h('span.badge.gray', 'Đã ngừng phục vụ')),
      h('div.name', meal?.name ?? id),
      meal && h('div.meta', h('span', icon('clock', 14), `${meal.minutes} phút`), h('span', `${formatVnd(meal.pricePerServing)}/phần`), h('span', icon('fire', 14), `${meal.calories} kcal`))),
    icon('chevron'));
}

export default function render(container) {
  const header = h('header.page-header', h('div.page-header-text', h('h1', 'Thực đơn tuần'), h('p.muted', 'Đang tải thực đơn…')));
  const body = h('div.stack.loose');
  mount(container, header, body);

  asyncView(body, getActivePlan, (plan) => {
    if (!plan) {
      mount(header, h('div.page-header-text', h('h1', 'Thực đơn tuần'), h('p.muted', 'Chưa có thực đơn')));
      return emptyView({
        title: 'Bạn chưa có thực đơn nào',
        message: 'Tạo thực đơn để MealMate lên món và danh sách mua sắm cho cả tuần.',
        action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
        iconName: 'calendar',
      });
    }
    mount(header,
      h('div.page-header-text', h('h1', 'Thực đơn tuần'), h('p.muted', `${formatDateRange(plan.startDate, plan.endDate)} · ${plan.servings} người`)),
      h('button.btn.outline.sm', { onclick: () => navigate('/create-plan') }, icon('plus', 16), 'Tạo mới'));

    const dates = plan.days.map((d) => d.date);
    let selected = Math.max(0, dates.indexOf(todayApi()));
    const percent = budgetPercent(plan.totalCost, plan.budget);
    const over = plan.budget && plan.totalCost > plan.budget;

    const summary = h('div.card.row.between', { style: { background: 'var(--green-dark)', color: '#fff', border: 0 } },
      h('div',
        h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, 'TỔNG DỰ KIẾN'),
        h('div', { style: { fontSize: '28px', fontWeight: 800 } }, formatVnd(plan.totalCost)),
        plan.budget && h('div', { style: { opacity: 0.85, fontSize: '14px' } },
          over
            ? `Vượt ngân sách ${formatVnd(plan.totalCost - plan.budget)} (ngân sách ${formatVnd(plan.budget)} cho ${plan.days.length} ngày)`
            : `${percent}% ngân sách ${formatVnd(plan.budget)} cho ${plan.days.length} ngày`)),
      plan.budget && h('div', {
        style: {
          width: '72px', height: '72px', flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800,
          border: `5px solid ${over ? 'var(--orange)' : '#a3e2bc'}`,
        },
      }, `${percent}%`));

    const strip = h('div.day-strip');
    const meals = h('div.stack');

    const drawDay = () => {
      mount(strip, plan.days.map((d, i) => {
        const date = parseApiDate(d.date);
        return h('button.day-pill', {
          type: 'button',
          class: (i === selected ? 'active ' : '') + (d.date === todayApi() ? 'today' : ''),
          onclick: () => { selected = i; drawDay(); },
        }, h('span', date ? shortDay(date) : `N${i + 1}`), h('strong', date ? date.getDate() : i + 1));
      }));
      const day = plan.days[selected];
      const date = parseApiDate(day.date);
      mount(meals,
        h('h2', date ? `Bữa ăn ${longDay(date)}` : 'Bữa ăn trong ngày'),
        h('div.grid-2.collapse', day.meals.map((id) => mealRow(plan.recipes?.[id], id,
          () => navigate(`/meal/${encodeURIComponent(id)}?servings=${plan.servings}`)))));
    };
    drawDay();

    return [summary, strip, meals,
      h('button.btn.primary.lg', { style: { alignSelf: 'flex-start' }, onclick: () => navigate('/shopping') }, icon('bag', 18), 'Xem danh sách mua sắm')];
  }, { loadingText: 'Đang tải thực đơn…' });
}
