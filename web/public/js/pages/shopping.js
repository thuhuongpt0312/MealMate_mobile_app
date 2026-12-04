// S09 · Danh sách mua sắm.
// Thứ tự chỉ sắp xếp lúc tải trang (món chưa mua lên trước); tick không làm dòng nhảy chỗ nên không bấm nhầm món khác.
import { plans } from '../api.js';
import { navigate } from '../app.js';
import { getActivePlan } from '../data.js';
import { asyncView, emptyView, progressBar, toast } from '../ui.js';
import { FOOD_GROUPS, formatDateRange, formatQuantity, formatVnd, groupForShopping, h, icon, mount } from '../util.js';

export default function render(container) {
  const subtitle = h('p.muted');
  const header = h('header.page-header',
    h('div.page-header-text', h('h1', 'Danh sách mua sắm'), subtitle),
    h('button.icon-btn', { 'aria-label': 'Cập nhật tủ bếp', title: 'Cập nhật tủ bếp', onclick: () => navigate('/pantry') }, icon('fridge')));
  const body = h('div.stack.loose');
  mount(container, header, body);

  const load = async () => {
    const plan = await getActivePlan();
    if (!plan) return { plan: null };
    return { plan, list: await plans.shopping(plan.id) };
  };

  asyncView(body, load, ({ plan, list }) => {
    if (!plan) {
      subtitle.textContent = '';
      return emptyView({
        title: 'Chưa có danh sách mua sắm',
        message: 'Tạo thực đơn để MealMate tính sẵn những nguyên liệu cần mua.',
        action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
        iconName: 'bag',
      });
    }
    subtitle.textContent = `Cho thực đơn ${formatDateRange(plan.startDate, plan.endDate)} · đã trừ đồ trong tủ bếp`;

    const items = list.items;
    const pending = new Set(); // itemId đang gửi lên server
    const summary = h('div');

    const drawSummary = () => {
      const bought = items.filter((i) => i.bought).length;
      const remaining = items.filter((i) => !i.bought).reduce((s, i) => s + i.cost, 0);
      mount(summary, h('div.card.row.between.wrap', { style: { background: 'var(--green-dark)', color: '#fff', border: 0 } },
        h('div',
          h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, 'TỔNG DỰ KIẾN'),
          h('div', { style: { fontSize: '28px', fontWeight: 800 } }, formatVnd(list.total)),
          h('div', { style: { opacity: 0.85 }, 'aria-live': 'polite' }, `Còn phải mua ${formatVnd(remaining)}`)),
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
      } catch (err) {
        item.bought = previous; // trả về đúng trạng thái trước khi bấm
        checkbox.checked = previous;
        rowStyle(row, item);
        drawSummary();
        if (err.status !== 401) toast(err.message, 'error');
      } finally {
        pending.delete(item.id);
      }
    };

    const groups = items.length
      ? groupForShopping(items).map(([group, rows]) => h('section.card',
        h('h2.card-title', FOOD_GROUPS[group]),
        h('div.list', rows.map((item) => {
          const checkbox = h('input.check', { type: 'checkbox', checked: item.bought });
          const row = h('label.list-row', { style: { cursor: 'pointer', minHeight: '48px' } },
            checkbox,
            h('span.grow.item-name', item.name, h('span.muted', ` · ${formatQuantity(item.amount, item.unit)}`)),
            h('strong.item-cost', formatVnd(item.cost)));
          checkbox.addEventListener('change', () => toggleItem(item, row, checkbox));
          rowStyle(row, item);
          return row;
        }))))
      : emptyView({ title: 'Không cần mua thêm gì', message: 'Tủ bếp của bạn đã đủ nguyên liệu cho thực đơn này.', iconName: 'check' });

    drawSummary();
    return [summary, h('div.stack.loose', groups)];
  }, { loadingText: 'Đang tải danh sách…' });
}
