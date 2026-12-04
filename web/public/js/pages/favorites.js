// S12 · Món yêu thích (lưu trên trình duyệt)
import { recipes } from '../api.js';
import { navigate } from '../app.js';
import { favorites } from '../data.js';
import { asyncView, emptyView, headerBar } from '../ui.js';
import { formatVnd, h, icon, mealImage, mount } from '../util.js';

export default function render(container) {
  const body = h('div');
  mount(container, headerBar('Yêu thích', { subtitle: 'Những món quen thuộc ở cùng một nơi' }), body);

  asyncView(body, () => recipes.list(), (data) => {
    const ids = favorites.ids();
    const list = data.items.filter((r) => ids.has(r.id));
    const missing = ids.size - list.length;
    const note = missing > 0 && h('p.muted.small', { style: { marginBottom: '12px' } },
      `${missing} món yêu thích không còn trong kho công thức (đã bị ẩn hoặc xóa).`);
    if (!list.length) {
      return emptyView({
        title: 'Chưa có món yêu thích',
        message: 'Bấm biểu tượng trái tim ở trang chi tiết món để lưu lại những món bạn thích.',
        iconName: 'heart',
      });
    }
    return [note, h('div.grid-auto', list.map((meal) => h('button.card.clickable', {
      type: 'button',
      style: { padding: 0, overflow: 'hidden', textAlign: 'left' },
      onclick: () => navigate(`/meal/${encodeURIComponent(meal.id)}`),
    },
    mealImage(meal, 'hero-img'),
    h('div', { style: { padding: '12px 14px' } },
      h('div.bold', { style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, meal.name),
      h('div.meta', h('span', icon('clock', 14), `${meal.minutes} phút`), h('span', `${formatVnd(meal.pricePerServing)}/phần`))))))];
  }, { loadingText: 'Đang tải món ăn…' });
}
