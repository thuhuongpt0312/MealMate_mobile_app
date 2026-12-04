// S04 · Trang chủ (giữ đúng bố cục Figma: lời chào → banner → Thực đơn hôm nay + Chi phí → Tiện ích & Khám phá)
// Thêm vào các chỗ sẵn có, không đổi bố cục:
//  - Nút máy ảnh cạnh chuông: quét hóa đơn / ảnh đồ mua → cất vào tủ.
//  - Hôm nay chưa có món trong thực đơn: thẻ "Thực đơn hôm nay" gợi ý mâm nấu từ đồ trong tủ, chạm để xem 3 lựa chọn và chọn 1 chạm.
//  - Thẻ chi phí: thêm dòng tiền đã chi thật theo hóa đơn đã quét.
import { me, plans as plansApi } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan, refreshMe } from '../data.js';
import { startScan } from '../scan.js';
import { session } from '../state.js';
import { modal, progressBar, toast, withBusy } from '../ui.js';
import {
  addDaysApi, budgetPercent, displayName, formatDateRange, formatFullDate, formatQuantity, formatVnd, greeting, h, icon, IMAGES,
  mealImage, MEAL_SLOTS, mealSlotForHour, mount, todayApi,
} from '../util.js';

const COOK_SLOTS = ['BREAKFAST', 'LUNCH', 'DINNER'];

/** Bữa nên gợi ý lúc này: bữa sắp tới mà người dùng có nấu ở nhà. */
function suggestSlot(hour, homeSlots) {
  const current = mealSlotForHour(hour) === 'SNACK' ? 'DINNER' : mealSlotForHour(hour);
  const cooks = COOK_SLOTS.filter((s) => homeSlots?.includes(s));
  if (!cooks.length || cooks.includes(current)) return current;
  return cooks.find((s) => COOK_SLOTS.indexOf(s) > COOK_SLOTS.indexOf(current)) ?? current;
}

/** "Thịt kho + Canh chua + cơm" */
function comboName(recipes) {
  const core = recipes.filter((r) => r.role !== 'RICE');
  return core.map((r) => r.name).join(' + ') + (recipes.some((r) => r.role === 'RICE') ? ' + cơm' : '');
}

const buyText = (items) => items.map((b) => `${b.name.replace(/\s*\(.*\)$/, '')} ${formatQuantity(b.amount, b.unit)}`).join(', ');

function expiryText(daysLeft) {
  if (daysLeft === null || daysLeft === undefined) return '';
  if (daysLeft < 0) return 'đã quá hạn';
  if (daysLeft === 0) return 'hết hạn hôm nay';
  if (daysLeft === 1) return 'hết hạn mai';
  return `còn ${daysLeft} ngày`;
}

export default function render(container) {
  const now = new Date();
  const state = {
    loading: true, user: session.user, prefs: null, plan: null, todayPlan: null, shopping: null, spent7: 0, error: null,
    slot: null, suggestions: null, suggestError: null,
  };

  /** Mở danh sách mâm gợi ý (từ đồ trong tủ) và chọn 1 chạm. */
  function openSuggestions() {
    const servings = state.prefs?.servings ?? 2;
    modal((close) => {
      const optionCard = (option, index) => {
        const main = option.recipes.find((r) => r.role !== 'RICE') ?? option.recipes[0];
        const chooseBtn = h('button.btn.sm', { type: 'button', class: index === 0 ? 'primary' : 'outline' },
          icon(option.ready ? 'check' : 'bag', 16), option.ready ? 'Nấu món này' : 'Chọn, ghi vào đi chợ');
        chooseBtn.addEventListener('click', () => withBusy(chooseBtn, async () => {
          try {
            const { toBuy } = await plansApi.choose({ slot: state.slot, dishes: option.dishes, servings });
            close();
            toast(toBuy.length
              ? `Đã chọn. Cần mua ${toBuy.length} thứ (~${formatVnd(toBuy.reduce((s, i) => s + i.cost, 0))}), đã ghi vào danh sách mua sắm.`
              : 'Đã chọn. Đủ đồ trong tủ, nấu thôi!', 'success');
            load();
          } catch (err) {
            if (err.status !== 401) toast(err.message, 'error');
          }
        }));
        const soon = option.fromPantry.filter((f) => f.daysLeft !== null && f.daysLeft <= 2);
        return h('article.card.option-card', { class: option.ready ? 'ready' : '' },
          h('div.row.top', { style: { gap: '12px' } },
            mealImage(main, 'thumb'),
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div.option-name', comboName(option.recipes)),
              h('div.muted.small', `${option.minutes} phút · ${option.kcal} kcal/người · ~${formatVnd(option.cost)} cho ${servings} người`))),
          option.ready
            ? h('div.option-status.ready', icon('check', 16), 'Đủ đồ trong tủ, nấu được ngay')
            : h('div.option-status.buy', icon('bag', 16), h('span', `Mua thêm: ${buyText(option.toBuy)} · `, h('strong', `~${formatVnd(option.purchaseCost)}`))),
          option.fromPantry.length > 0 && h('div.small.muted', 'Dùng từ tủ: ',
            option.fromPantry.map((f, i) => [i > 0 && ', ', f.name, soon.includes(f) && h('span.orange', ` (${expiryText(f.daysLeft)})`)])),
          h('div.row.wrap', { style: { gap: '8px' } },
            chooseBtn,
            h('a.btn.ghost.sm', { href: `#/meal/${encodeURIComponent(main.id)}?servings=${servings}`, onclick: close }, 'Xem cách nấu')));
      };
      return h('div.stack',
        h('div',
          h('h3.modal-title', `Gợi ý ${MEAL_SLOTS[state.slot].toLowerCase()} từ tủ bếp`),
          h('p.muted.small', `Cho ${servings} người · ưu tiên đồ sắp hết hạn, cần mua ít nhất`)),
        state.suggestions.map(optionCard),
        h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Đóng')));
    }, { wide: true });
  }

  const draw = () => {
    const { plan, todayPlan, prefs, user, loading, error, shopping, suggestions } = state;
    const budget = plan?.budget ?? prefs?.weeklyBudget ?? null;
    const servings = plan?.servings ?? prefs?.servings;

    // Bữa sắp tới hôm nay
    let nextMeal = null;
    let nextSlot = null;
    let sideNames = '';
    const mealPlan = todayPlan ?? plan;
    const today = mealPlan?.days.find((d) => d.date === todayApi());
    if (today) {
      if (Array.isArray(today.slots)) {
        // Mâm cơm: bữa đúng giờ hiện tại (hoặc bữa đầu tiên chưa nấu), hiển thị món chính + món kèm
        const current = mealSlotForHour(now.getHours());
        const entry = today.slots.find((x) => x.slot === current)
          ?? today.slots.find((x) => !mealPlan.cooked?.[`${today.date}|${x.slot}`]) ?? today.slots[0];
        if (entry) {
          const dishes = entry.dishes.map((id) => mealPlan.recipes?.[id]).filter(Boolean);
          nextMeal = dishes.find((r) => r.role !== 'RICE') ?? dishes[0] ?? null;
          nextSlot = entry.slot;
          sideNames = dishes.filter((r) => r !== nextMeal && r.role !== 'RICE').map((r) => r.name).join(', ');
        }
      } else {
        const meals = today.meals.map((id) => mealPlan.recipes?.[id]).filter(Boolean);
        nextMeal = meals.find((m) => m.slot === mealSlotForHour(now.getHours())) ?? meals[0] ?? null;
        nextSlot = nextMeal?.slot;
      }
    }

    // Hôm nay chưa có món: gợi ý mâm nấu từ đồ trong tủ (cùng kiểu thẻ)
    const top = !nextMeal && suggestions?.[0];
    const topMain = top && (top.recipes.find((r) => r.role !== 'RICE') ?? top.recipes[0]);

    const todayCard = h('button.card.clickable.meal-card', {
      type: 'button',
      style: { width: '100%', textAlign: 'left' },
      onclick: () => {
        if (nextMeal) navigate(`/meal/${encodeURIComponent(nextMeal.id)}?servings=${mealPlan.servings}`);
        else if (top) openSuggestions();
        else if (plan) navigate('/plan');
        else navigate('/create-plan');
      },
    },
    mealImage(nextMeal ?? topMain ?? { name: 'Thực đơn hôm nay' }),
    h('div.info',
      h('div.slot-label', nextMeal ? MEAL_SLOTS[nextSlot ?? nextMeal.slot].toUpperCase()
        : top ? `GỢI Ý ${MEAL_SLOTS[state.slot].toUpperCase()}${top.ready ? ' · ĐỦ ĐỒ' : ''}`
          : loading ? 'ĐANG TẢI' : 'HÔM NAY'),
      h('div.name', nextMeal ? nextMeal.name : top ? comboName(top.recipes)
        : loading ? '…' : plan ? 'Hôm nay không có trong thực đơn' : 'Bạn chưa có thực đơn'),
      h('div.muted.small', nextMeal
        ? (sideNames ? `Kèm ${sideNames} · ` : '') + `${nextMeal.minutes} phút`
        : top ? (top.ready ? 'Nấu được ngay bằng đồ trong tủ' : `Mua thêm ${top.toBuy.length} thứ · ~${formatVnd(top.purchaseCost)}`) + ' · Chạm để chọn'
          : plan ? `Xem thực đơn ${formatDateRange(plan.startDate, plan.endDate)}`
            : loading ? '' : 'Chạm để tạo thực đơn tuần này')),
    icon('chevron'));

    // So ngân sách bằng chi phí thực (tiền chợ trừ đồ khô còn dư dùng tiếp)
    const spent = plan ? plan.netCost ?? plan.totalCost : 0;
    const percent = budgetPercent(spent, budget);
    const over = budget && spent > budget;

    const quick = (label, sub, iconName, path, tone = '') => h('button.quick', { type: 'button', onclick: () => navigate(path) },
      h('span.qi', { class: tone }, icon(iconName)), h('strong', label), h('span', sub));

    mount(container,
      h('header.row.between.top',
        h('div',
          h('p.muted.small', formatFullDate(now)),
          h('h1', greeting(now.getHours()) + (user?.name ? `, ${displayName(user.name)}` : ''))),
        h('div.row', { style: { gap: '8px' } },
          h('button.icon-btn', { 'aria-label': 'Quét hóa đơn / ảnh đồ mua', title: 'Quét hóa đơn / ảnh đồ mua', onclick: () => startScan({ onDone: load }) }, icon('camera')),
          h('button.icon-btn', { 'aria-label': 'Thông báo', onclick: () => navigate('/notifications') }, icon('bell'), h('span.dot')))),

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
            shopping && h('p.small.muted', `Cần mua thêm ${formatVnd(shopping.remaining)} (đã trừ tủ bếp)`),
            state.spent7 > 0 && h('p.small.muted', `Đã chi thật 7 ngày qua: ${formatVnd(state.spent7)} (theo hóa đơn đã quét)`)))),

      h('section.stack',
        h('div.section-title', h('h2', 'Tiện ích & Khám phá')),
        h('div.quick-grid',
          quick('Tủ bếp', 'Nguyên liệu sẵn có', 'fridge', '/pantry'),
          quick('Dinh dưỡng', 'Năng lượng mỗi ngày', 'leaf', '/nutrition'),
          quick('Yêu thích', 'Món bạn đã lưu', 'heart', '/favorites', 'orange'),
          quick('Thống kê', 'Chi phí theo kỳ', 'chart', '/cost-stats', 'orange'))));
  };

  /** Thực đơn đang xem có thể không chứa hôm nay (ví dụ bữa vừa chọn nằm ở thực đơn 1 ngày riêng). */
  async function findTodayPlan(plan) {
    const today = todayApi();
    if (plan?.days.some((d) => d.date === today)) return null;
    const list = (await plansApi.list()).items;
    const id = list.find((p) => p.days.some((d) => d.date === today && (d.slots?.length || d.meals?.length)))?.id;
    return id ? plansApi.get(id) : null;
  }

  async function loadSuggestions() {
    try {
      state.suggestions = (await me.suggestMeals({ slot: state.slot, servings: state.prefs?.servings ?? 2, limit: 3 })).items;
    } catch (err) {
      state.suggestions = null;
      if (err.status !== 401) state.suggestError = err.message;
    }
    if (container.isConnected) draw();
  }

  function load() {
    const problems = [];
    const soft = (promise, fallback) => promise.catch((err) => {
      if (err.status !== 401) problems.push(err.message);
      return fallback;
    });
    return Promise.all([soft(refreshMe(), session.user), soft(me.preferences(), null), getActivePlan()])
      .then(async ([user, prefs, plan]) => {
        const [shopping, todayPlan, purchases] = await Promise.all([
          plan ? soft(plansApi.shopping(plan.id), null) : null,
          soft(findTodayPlan(plan), null),
          soft(me.purchases({ from: addDaysApi(todayApi(), -6) }), null),
        ]);
        Object.assign(state, { user, prefs, plan, shopping, todayPlan, spent7: purchases?.total ?? 0, error: null, suggestions: null });
        state.slot = suggestSlot(now.getHours(), prefs?.mealSlots);
        if (problems.length) state.error = `Một số dữ liệu chưa tải được: ${problems[0]}`;
      })
      .catch((err) => { state.error = err.message; })
      .finally(() => {
        state.loading = false;
        if (!container.isConnected) return;
        draw();
        // Hôm nay chưa có món → gợi ý từ tủ bếp cho thẻ "Thực đơn hôm nay"
        const mealPlan = state.todayPlan ?? state.plan;
        const hasToday = mealPlan?.days.some((d) => d.date === todayApi() && (d.slots?.length || d.meals?.length));
        if (!hasToday) loadSuggestions();
      });
  }

  draw();
  load();
}
