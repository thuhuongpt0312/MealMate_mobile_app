// S07 · Thực đơn tuần: từng bữa là một mâm cơm thật, đổi được món, đánh dấu đã nấu để trừ tủ bếp.
import { plans as plansApi } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { asyncView, emptyView, modal, progressBar, toast } from '../ui.js';
import {
  budgetPercent, formatDateRange, formatVnd, h, icon, longDay, mealImage, MEAL_SLOTS, mount, parseApiDate,
  shortDay, SLOT_ORDER, todayApi,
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

const ROLE_LABEL = { ONE_DISH: 'Món chính', MAIN: 'Món mặn', SOUP: 'Canh', VEG: 'Rau', RICE: 'Cơm', SNACK: 'Bữa phụ' };

/** Các bữa của 1 ngày; thực đơn tạo bằng bản cũ (không có `slots`) thì nhóm theo bữa của món. */
function daySlots(plan, day) {
  if (Array.isArray(day.slots)) return day.slots;
  const bySlot = new Map();
  for (const id of day.meals) {
    const slot = plan.recipes?.[id]?.slot ?? 'LUNCH';
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), id]);
  }
  return SLOT_ORDER.filter((s) => bySlot.has(s)).map((slot) => ({ slot, dishes: bySlot.get(slot) }));
}

const comboName = (recipes) => {
  const core = recipes.filter((r) => r.role !== 'RICE');
  return core.map((r) => r.name).join(' + ') + (recipes.some((r) => r.role === 'RICE') ? ' + cơm' : '');
};

/** Thẻ 1 món trong mâm (gọn hơn mealRow). */
function dishRow(meal, id, servings, { onClick, compact = false } = {}) {
  return h('button.list-row.clickable', {
    type: 'button',
    style: { width: '100%', textAlign: 'left', background: 'none', border: 0, padding: compact ? '6px 0' : '8px 0', gap: '12px' },
    onclick: onClick,
  },
  compact ? null : mealImage(meal ?? { id }, 'thumb sm'),
  h('div.grow', { style: { flex: 1, minWidth: 0 } },
    h('div.muted.small', ROLE_LABEL[meal?.role] ?? ''),
    h('div', { style: { fontWeight: 600 } }, meal?.name ?? id, meal?.available === false && h('span.badge.gray', { style: { marginLeft: '6px' } }, 'Đã ngừng phục vụ'))),
  meal && h('div.muted.small', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
    formatVnd(meal.pricePerServing * servings), h('br'), `${meal.calories} kcal`),
  icon('chevron', 16));
}

export default function render(container) {
  const header = h('header.page-header', h('div.page-header-text', h('h1', 'Thực đơn tuần'), h('p.muted', 'Đang tải thực đơn…')));
  const body = h('div.stack.loose');
  mount(container, header, body);

  asyncView(body, getActivePlan, (loaded) => {
    if (!loaded) {
      mount(header, h('div.page-header-text', h('h1', 'Thực đơn tuần'), h('p.muted', 'Chưa có thực đơn')));
      return emptyView({
        title: 'Bạn chưa có thực đơn nào',
        message: 'Tạo thực đơn để MealMate lên món và danh sách mua sắm cho cả tuần.',
        action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
        iconName: 'calendar',
      });
    }
    let plan = loaded;
    const legacy = !plan.days.every((d) => Array.isArray(d.slots));
    mount(header,
      h('div.page-header-text', h('h1', 'Thực đơn tuần'), h('p.muted', `${formatDateRange(plan.startDate, plan.endDate)} · ${plan.servings} người`)),
      h('button.btn.outline.sm', { onclick: () => navigate('/create-plan') }, icon('plus', 16), 'Tạo mới'));

    let selected = Math.max(0, plan.days.findIndex((d) => d.date === todayApi()));
    const summary = h('div');
    const warnings = h('div.stack.tight');
    const strip = h('div.day-strip');
    const dayView = h('div.stack');

    const drawSummary = () => {
      const cost = plan.netCost ?? plan.totalCost;
      const percent = budgetPercent(cost, plan.budget);
      const over = plan.budget && cost > plan.budget;
      const n = plan.nutrition;
      mount(summary, h('div.card.row.between.wrap', { style: { background: 'var(--green-dark)', color: '#fff', border: 0, gap: '16px' } },
        h('div.stack.tight',
          h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, 'CHI PHÍ THỰC CỦA KỲ'),
          h('div', { style: { fontSize: '28px', fontWeight: 800 } }, formatVnd(cost)),
          plan.budget && h('div', { style: { opacity: 0.9, fontSize: '14px' } },
            over ? `Vượt ngân sách ${formatVnd(cost - plan.budget)} (ngân sách ${formatVnd(plan.budget)} cho ${plan.days.length} ngày)`
              : `${percent}% ngân sách ${formatVnd(plan.budget)} cho ${plan.days.length} ngày`),
          plan.carryoverValue > 0 && h('div', { style: { opacity: 0.8, fontSize: '13px' } },
            `Tiền đi chợ ${formatVnd(plan.totalCost)}, trong đó ${formatVnd(plan.carryoverValue)} là đồ còn dư dùng tiếp (gạo, đồ khô…)`)),
        n && h('div.stack.tight', { style: { minWidth: '200px' } },
          h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, 'DINH DƯỠNG TB/NGƯỜI/NGÀY'),
          h('div', { style: { fontWeight: 700 } }, `${n.average.kcal} / ${n.target.kcal} kcal`),
          h('div', { style: { opacity: 0.9, fontSize: '14px' } }, `Đạm ${n.average.protein} g (cần ${n.target.protein} g) · Rau ${n.average.vegGrams} g`))));
    };

    const drawWarnings = () => {
      mount(warnings, (plan.warnings ?? []).map((w) => h('div.card.row', { style: { background: 'var(--orange-soft)', borderColor: 'transparent', color: '#8a4a0b' } },
        h('span', icon('bell', 18)), h('span.small', w.message))),
      legacy && h('p.muted.small', 'Thực đơn này tạo bằng phiên bản cũ nên chưa đổi món / đánh dấu đã nấu được. Tạo thực đơn mới để dùng đầy đủ tính năng.'));
    };

    async function openSwap(day, entry) {
      modal((close) => {
        const list = h('div.stack', h('p.muted', 'Đang tìm món phù hợp với ngân sách, dinh dưỡng và đồ đã mua…'));
        plansApi.alternatives(plan.id, day.date, entry.slot).then(({ items }) => {
          if (!items.length) {
            mount(list, h('p.muted', 'Chưa có món thay thế phù hợp.'));
            return;
          }
          mount(list, items.map((opt) => {
            const choose = h('button.btn.primary.sm', 'Chọn');
            choose.addEventListener('click', async () => {
              choose.disabled = true;
              try {
                plan = await plansApi.swap(plan.id, day.date, entry.slot, opt.dishes);
                close();
                toast('Đã đổi món. Danh sách đi chợ phần chưa mua đã được tính lại.', 'success');
                drawAll();
              } catch (err) {
                choose.disabled = false;
                if (err.status !== 401) toast(err.message, 'error');
              }
            });
            const delta = opt.costDelta;
            return h('div.card.row.between', { style: { gap: '12px' } },
              h('div.grow', { style: { flex: 1, minWidth: 0 } },
                h('div', { style: { fontWeight: 600 } }, comboName(opt.recipes)),
                h('div.muted.small', `${opt.kcal} kcal · ${opt.protein} g đạm · ${opt.minutes} phút · `,
                  h('span', { class: delta > 0 ? 'orange' : 'green' }, delta === 0 ? 'không đổi tiền chợ' : `${delta > 0 ? '+' : '−'}${formatVnd(Math.abs(delta))} tiền chợ`))),
              choose);
          }));
        }).catch((err) => mount(list, h('p.form-error', err.message)));
        return h('div.stack',
          h('h3.modal-title', `Đổi ${MEAL_SLOTS[entry.slot].toLowerCase()} ${longDay(parseApiDate(day.date))}`),
          list,
          h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Đóng')));
      }, { wide: true });
    }

    async function toggleCooked(day, entry, button) {
      const key = `${day.date}|${entry.slot}`;
      const next = !plan.cooked?.[key];
      button.disabled = true;
      try {
        plan = await plansApi.setCooked(plan.id, day.date, entry.slot, next);
        toast(next ? 'Đã trừ nguyên liệu của bữa này khỏi tủ bếp.' : 'Đã hoàn lại nguyên liệu vào tủ bếp.', 'success');
        drawAll();
      } catch (err) {
        button.disabled = false;
        if (err.status !== 401) toast(err.message, 'error');
      }
    }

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
      const dn = plan.nutrition?.perDay?.find((x) => x.date === day.date);
      const target = plan.nutrition?.target;
      const isTrip = plan.trips?.includes(day.date);

      mount(dayView,
        h('div.row.between.wrap',
          h('h2', date ? `Thực đơn ${longDay(date)}` : 'Thực đơn trong ngày'),
          isTrip && h('button.badge.green', { type: 'button', onclick: () => navigate('/shopping'), style: { border: 0, cursor: 'pointer' } }, icon('bag', 14), ' Ngày đi chợ')),
        dn && target && h('div.card.stack.tight',
          h('div.row.between', h('span', 'Năng lượng / người'), h('strong', `${dn.kcal} / ${target.kcal} kcal`)),
          progressBar((dn.kcal / target.kcal) * 100, Math.abs(dn.kcal - target.kcal) / target.kcal > 0.15 ? 'orange' : ''),
          h('div.muted.small', `Đạm ${dn.protein} g · Tinh bột ${dn.carb} g · Béo ${dn.fat} g · Rau ${dn.vegGrams} g`)),
        daySlots(plan, day).map((entry) => {
          const recipes = entry.dishes.map((id) => plan.recipes?.[id]).filter(Boolean);
          const cooked = Boolean(plan.cooked?.[`${day.date}|${entry.slot}`]);
          const people = entry.servings ?? plan.servings; // bữa có khách: nấu cho số người riêng
          const cost = recipes.reduce((s, r) => s + r.pricePerServing * people, 0);
          const kcal = recipes.reduce((s, r) => s + r.calories, 0);
          const minutes = Math.max(0, ...recipes.filter((r) => r.role !== 'RICE').map((r) => r.minutes));
          const cookBtn = h('button.btn.sm', { class: cooked ? 'primary' : 'outline' }, icon('check', 16), cooked ? 'Đã nấu' : 'Đánh dấu đã nấu');
          cookBtn.addEventListener('click', () => toggleCooked(day, entry, cookBtn));
          return h('section.card.stack.tight', { style: cooked ? { opacity: 0.75 } : {} },
            h('div.row.between.wrap',
              h('div',
                h('span.slot-label', MEAL_SLOTS[entry.slot].toUpperCase()),
                entry.servings && entry.servings !== plan.servings && h('span.badge.orange', { style: { marginLeft: '6px' } }, `${entry.servings} người`),
                h('div.muted.small', `${minutes} phút · ${kcal} kcal/người · ~${formatVnd(cost)} cho ${people} người`)),
              !legacy && h('div.row', { style: { gap: '8px' } },
                !cooked && h('button.btn.ghost.sm', { onclick: () => openSwap(day, entry) }, icon('swap', 16), 'Đổi món'),
                cookBtn)),
            h('div.list', entry.dishes.map((id) => dishRow(plan.recipes?.[id], id, people, {
              onClick: () => navigate(`/meal/${encodeURIComponent(id)}?servings=${people}`),
            }))));
        }));
    };

    const drawAll = () => {
      drawSummary();
      drawWarnings();
      drawDay();
    };
    drawAll();

    return [summary, warnings, strip, dayView,
      h('button.btn.primary.lg', { style: { alignSelf: 'flex-start' }, onclick: () => navigate('/shopping') }, icon('bag', 18), 'Xem danh sách đi chợ')];
  }, { loadingText: 'Đang tải thực đơn…' });
}
