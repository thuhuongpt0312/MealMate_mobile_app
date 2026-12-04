// S09 · Danh sách đi chợ, chia theo từng lần đi chợ rồi theo nhóm thực phẩm.
// Tick "đã mua" → đồ vào tủ bếp kèm hạn dùng (bỏ tick thì lấy ra), để lần lên thực đơn sau dùng tiếp.
// Thứ tự chỉ sắp xếp lúc tải trang; tick không làm dòng nhảy chỗ nên không bấm nhầm món khác.
import { plans } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { startScan } from '../scan.js';
import { asyncView, emptyView, progressBar, toast, withBusy } from '../ui.js';
import {
  FOOD_GROUPS, formatDateRange, formatDayMonth, formatQuantity, formatVnd, groupForShopping, h, icon, longDay, mount,
  parseApiDate, todayApi,
} from '../util.js';

const SLOT_SHORT = { BREAKFAST: 'sáng', LUNCH: 'trưa', DINNER: 'tối', SNACK: 'phụ' };

/** "Dùng cho: Thịt kho (T2 trưa), Canh chua (T4 tối)" */
function usesText(item) {
  if (!item.uses?.length) return null;
  const seen = new Set();
  const parts = [];
  for (const u of item.uses) {
    const date = parseApiDate(u.date);
    const label = `${u.dish} (${date ? formatDayMonth(date) : u.date} ${SLOT_SHORT[u.slot] ?? ''})`;
    if (!seen.has(label)) parts.push(label);
    seen.add(label);
  }
  return parts.slice(0, 3).join(', ') + (parts.length > 3 ? ` và ${parts.length - 3} bữa khác` : '');
}

function tripTitle(trip, plan) {
  if (!trip) return 'Danh sách mua';
  const date = parseApiDate(trip);
  const day = date ? `${longDay(date)}, ${formatDayMonth(date)}` : trip;
  if (plan.trips?.includes(trip)) {
    const index = plan.trips.indexOf(trip);
    return `Lần ${index + 1} · ${day}`;
  }
  return `Mua trong ngày · ${day}`;
}

export default function render(container) {
  const subtitle = h('p.muted');
  const header = h('header.page-header',
    h('div.page-header-text', h('h1', 'Danh sách đi chợ'), subtitle),
    h('div.row', { style: { gap: '8px' } },
      h('button.icon-btn', { 'aria-label': 'Quét hóa đơn', title: 'Quét hóa đơn: tự tick món đã mua và cất vào tủ', onclick: () => startScan({ onDone: () => view({ silent: true }) }) }, icon('camera')),
      h('button.icon-btn', { 'aria-label': 'Tủ bếp', title: 'Tủ bếp', onclick: () => navigate('/pantry') }, icon('fridge'))));
  const body = h('div.stack.loose');
  mount(container, header, body);

  const load = async () => {
    const plan = await getActivePlan();
    if (!plan) return { plan: null };
    return { plan, list: await plans.shopping(plan.id) };
  };

  const view = asyncView(body, load, ({ plan, list }) => {
    if (!plan) {
      subtitle.textContent = '';
      return emptyView({
        title: 'Chưa có danh sách đi chợ',
        message: 'Tạo thực đơn để MealMate tính sẵn những nguyên liệu cần mua.',
        action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
        iconName: 'bag',
      });
    }
    subtitle.textContent = `Cho thực đơn ${formatDateRange(plan.startDate, plan.endDate)} · đã trừ đồ trong tủ bếp`;

    const items = list.items;
    const pending = new Set();
    const summary = h('div');
    let toldAboutPantry = false;

    const drawSummary = () => {
      const bought = items.filter((i) => i.bought).length;
      const total = items.reduce((s, i) => s + i.cost, 0);
      const remaining = items.filter((i) => !i.bought).reduce((s, i) => s + i.cost, 0);
      mount(summary, h('div.card.row.between.wrap', { style: { background: 'var(--green-dark)', color: '#fff', border: 0 } },
        h('div',
          h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, 'TIỀN ĐI CHỢ DỰ KIẾN'),
          h('div', { style: { fontSize: '28px', fontWeight: 800 } }, formatVnd(total)),
          h('div', { style: { opacity: 0.85 }, 'aria-live': 'polite' }, `Còn phải mua ${formatVnd(remaining)}`),
          plan.carryoverValue > 0 && h('div', { style: { opacity: 0.75, fontSize: '13px' } }, `${formatVnd(plan.carryoverValue)} là đồ dư dùng tiếp tuần sau (mua theo bao, chai, bó)`)),
        h('div', { style: { flex: '1 1 200px', maxWidth: '320px' } },
          h('div', { style: { marginBottom: '8px' } }, `Đã mua ${bought}/${items.length} món`),
          progressBar(items.length ? (bought / items.length) * 100 : 0))));
    };

    const rowStyle = (row, item) => {
      row.querySelector('.item-name').style.textDecoration = item.bought ? 'line-through' : '';
      row.querySelector('.item-name').style.color = item.bought ? 'var(--muted)' : '';
      row.querySelector('.item-cost').style.color = item.bought ? 'var(--muted)' : '';
    };

    const toggleItem = async (item, row, checkbox) => {
      if (pending.has(item.id)) return;
      const previous = item.bought;
      item.bought = checkbox.checked;
      pending.add(item.id);
      rowStyle(row, item);
      drawSummary();
      try {
        await plans.setBought(plan.id, item.id, item.bought);
        if (item.bought && !toldAboutPantry) {
          toldAboutPantry = true;
          toast('Đồ đã mua được cất vào tủ bếp. Bấm "Đã nấu" ở thực đơn để trừ dần.', 'success');
        }
      } catch (err) {
        item.bought = previous;
        checkbox.checked = previous;
        rowStyle(row, item);
        drawSummary();
        if (err.status !== 401) toast(err.message, 'error');
      } finally {
        pending.delete(item.id);
      }
    };

    const itemRow = (item) => {
      const checkbox = h('input.check', { type: 'checkbox', checked: item.bought });
      const uses = usesText(item);
      const row = h('label.list-row', { style: { cursor: 'pointer', minHeight: '48px', alignItems: 'flex-start' }, title: uses ? `Dùng cho: ${uses}` : '' },
        checkbox,
        h('span.grow.item-name',
          item.name, h('span.muted', ` · ${formatQuantity(item.amount, item.unit)}`),
          item.leftover > 0 && h('span.item-note', `Dùng ${formatQuantity(item.needed, item.unit)}, dư ${formatQuantity(item.leftover, item.unit)} vào tủ`),
          uses && h('span.item-note', `Cho: ${uses}`),
          item.note && h('span.item-note.warn', item.note)),
        h('strong.item-cost', formatVnd(item.cost)));
      checkbox.addEventListener('change', () => toggleItem(item, row, checkbox));
      rowStyle(row, item);
      return row;
    };

    // Nhóm theo lần đi chợ (đồ mua trong ngày như bánh mì, bún xếp theo đúng ngày)
    const trips = [...new Set(items.map((i) => i.trip ?? ''))].sort();
    const sections = trips.map((trip) => {
      const tripItems = items.filter((i) => (i.trip ?? '') === trip);
      const cost = tripItems.reduce((s, i) => s + i.cost, 0);
      const isToday = trip === todayApi();
      return h('section.stack',
        h('div.trip-head',
          h('h2', tripTitle(trip, plan), isToday && h('span.badge.green', { style: { marginLeft: '8px' } }, 'Hôm nay')),
          h('strong', formatVnd(cost))),
        groupForShopping(tripItems).map(([group, rows]) => h('section.card',
          h('h3.card-title', FOOD_GROUPS[group]),
          h('div.list', rows.map(itemRow)))));
    });

    const rebuild = h('button.btn.ghost.sm', icon('swap', 16), 'Tính lại theo tủ bếp hiện tại');
    rebuild.addEventListener('click', () => withBusy(rebuild, async () => {
      try {
        await plans.rebuildShopping(plan.id);
        toast('Đã tính lại các món chưa mua theo đồ đang có trong tủ bếp.', 'success');
        view({ silent: true });
      } catch (err) {
        if (err.status !== 401) toast(err.message, 'error');
      }
    }));

    drawSummary();
    return [
      summary,
      items.length
        ? h('div.stack.loose', sections)
        : emptyView({ title: 'Không cần mua thêm gì', message: 'Tủ bếp của bạn đã đủ nguyên liệu cho thực đơn này.', iconName: 'check' }),
      plan.days.every((d) => Array.isArray(d.slots)) && h('div.row.wrap', { style: { gap: '8px' } },
        rebuild,
        h('span.muted.small', 'Dùng khi bạn vừa sửa tủ bếp bằng tay. Món đã tick "đã mua" được giữ nguyên.')),
    ];
  }, { loadingText: 'Đang tải danh sách…' });
}
