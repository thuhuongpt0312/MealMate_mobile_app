// S13 · Thông báo: thông báo admin gửi (API) + nhắc nhở tính từ dữ liệu thật (bữa ăn, đi chợ, ngân sách).
import { me, plans } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { local } from '../state.js';
import { asyncView, chip, emptyView, headerBar } from '../ui.js';
import {
  budgetPercent, formatDateRange, formatDateTime, formatVnd, h, icon, MEAL_SLOTS, mealSlotForHour, mount, todayApi,
} from '../util.js';
import { loadNotificationSettings } from './notificationSettings.js';

const FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'meal', label: 'Bữa ăn' },
  { key: 'shopping', label: 'Mua sắm' },
  { key: 'budget', label: 'Ngân sách' },
  { key: 'system', label: 'Hệ thống' },
];

/** Nhắc nhở tính từ thực đơn đang xem, tôn trọng cài đặt thông báo của người dùng. */
function derivedNotifications(plan, shopping, settings) {
  const out = [];
  if (!plan) return out;
  const range = formatDateRange(plan.startDate, plan.endDate);

  if (settings.meal) {
    const today = plan.days.find((d) => d.date === todayApi());
    const meals = today?.meals.map((id) => plan.recipes?.[id]).filter(Boolean) ?? [];
    const next = meals.find((m) => m.slot === mealSlotForHour(new Date().getHours())) ?? meals[0];
    if (next) {
      out.push({
        id: `meal-${plan.id}-${today.date}-${next.id}`, type: 'meal', icon: 'clock', title: 'Nhắc bữa ăn',
        body: `${MEAL_SLOTS[next.slot]} hôm nay: ${next.name} · khoảng ${next.minutes} phút để nấu.`,
        time: 'Hôm nay', link: `/meal/${encodeURIComponent(next.id)}?servings=${plan.servings}`,
      });
    }
  }
  if (settings.shopping && shopping) {
    const left = shopping.items.filter((i) => !i.bought);
    if (left.length) {
      out.push({
        id: `shopping-${plan.id}-${left.length}`, type: 'shopping', icon: 'bag', title: 'Nhắc đi chợ',
        body: `Bạn còn ${left.length} món chưa mua (${formatVnd(shopping.remaining)}) cho thực đơn ${range}.`,
        time: 'Hôm nay', link: '/shopping',
      });
    }
  }
  if (settings.budget && plan.budget) {
    const pct = budgetPercent(plan.totalCost, plan.budget);
    if (pct >= settings.budgetPercent) {
      out.push({
        id: `budget-${plan.id}-${pct}`, type: 'budget', icon: 'info', title: 'Cảnh báo ngân sách', alert: true,
        body: pct > 100
          ? `Thực đơn ${range} vượt ngân sách ${formatVnd(plan.totalCost - plan.budget)} (${pct}% của ${formatVnd(plan.budget)}).`
          : `Thực đơn ${range} đã dùng ${pct}% ngân sách (${formatVnd(plan.totalCost)}/${formatVnd(plan.budget)}).`,
        time: 'Hôm nay', link: '/cost-stats',
      });
    }
  }
  return out;
}

export default function render(container) {
  let filter = 'all';
  const read = new Set(local.read('notificationsRead', []));
  const saveRead = () => local.write('notificationsRead', [...read]);
  const markAll = h('button.btn.ghost.sm', {}, 'Đánh dấu đã đọc tất cả');
  const body = h('div.stack.loose');
  mount(container,
    headerBar('Thông báo', {
      actions: [
        markAll,
        h('button.icon-btn', { 'aria-label': 'Cài đặt thông báo', title: 'Cài đặt thông báo', onclick: () => navigate('/notification-settings') }, icon('settings')),
      ],
    }),
    body);

  asyncView(body, async () => {
    const [plan, system] = await Promise.all([getActivePlan(), me.notifications().catch(() => ({ items: [] }))]);
    const shopping = plan ? await plans.shopping(plan.id).catch(() => null) : null;
    return { plan, shopping, system: system.items };
  }, ({ plan, shopping, system }) => {
    const settings = loadNotificationSettings();
    const all = [
      ...derivedNotifications(plan, shopping, settings).map((n) => ({ ...n, section: 'NHẮC NHỞ HÔM NAY', unread: true })),
      ...system.map((n) => ({
        id: `sys-${n.id}`, type: 'system', icon: 'bell', title: n.title, body: n.body,
        time: formatDateTime(n.sentAt), section: 'TỪ MEALMATE', unread: true,
      })),
    ];
    const list = h('div.stack.loose');
    const chips = h('div.chips');

    const draw = () => {
      mount(chips, FILTERS.map((f) => chip(f.label, filter === f.key, () => { filter = f.key; draw(); })));
      const visible = all.filter((n) => filter === 'all' || n.type === filter);
      if (!visible.length) {
        return mount(list, emptyView({
          title: 'Không có thông báo',
          message: all.length ? 'Không có thông báo nào trong mục này.' : 'Khi có nhắc nhở bữa ăn, đi chợ, ngân sách hoặc tin từ MealMate, chúng sẽ hiện ở đây.',
          iconName: 'bell',
        }));
      }
      const sections = [...new Set(visible.map((n) => n.section))];
      mount(list, sections.map((section) => h('section.stack',
        h('div.muted.small.bold', { style: { letterSpacing: '.08em' } }, section),
        visible.filter((n) => n.section === section).map((n) => {
          const unread = n.unread && !read.has(n.id);
          const activate = () => {
            read.add(n.id);
            saveRead();
            if (n.link) navigate(n.link); else draw();
          };
          return h('div.card.row.top', {
            role: 'button',
            tabindex: '0',
            class: 'clickable',
            style: n.alert ? { background: '#fdecea', borderColor: '#f6c9c4' } : {},
            onclick: activate,
            onkeydown: (e) => e.key === 'Enter' && activate(),
          },
          h('span.state-icon', { style: { width: '42px', height: '42px', borderRadius: '12px', ...(n.alert && { background: '#fff', color: '#c0392b' }) } }, icon(n.icon)),
          h('div', { style: { flex: 1 } },
            h('div.row.between', h('strong', { style: n.alert ? { color: '#c0392b' } : {} }, n.title), h('span.muted.tiny', n.time)),
            n.body && h('p.small', n.body)),
          unread && h('span', { 'aria-label': 'Chưa đọc', style: { width: '9px', height: '9px', borderRadius: '50%', background: 'var(--green)', marginTop: '6px', flexShrink: 0 } }));
        }))));
    };

    markAll.onclick = () => { all.forEach((n) => read.add(n.id)); saveRead(); draw(); };
    draw();
    return [chips, list,
      h('button.link-btn', { style: { alignSelf: 'flex-start' }, onclick: () => navigate('/notification-mockup') }, 'Xem mẫu thông báo trên màn hình khóa →')];
  }, { loadingText: 'Đang tải thông báo…' });
}
