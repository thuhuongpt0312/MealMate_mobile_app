// S08 · Chi tiết món. Số phần lấy từ ?servings (thực đơn) hoặc tùy chọn cá nhân, đổi được ngay trên màn.
import { me, meta, recipes } from '../api.js';
import { favorites } from '../data.js';
import { asyncView, headerBar } from '../ui.js';
import { formatQuantity, formatVnd, h, icon, mealImage, MEAL_SLOTS, mount } from '../util.js';

export default function render(container, { id, query }) {
  const body = h('div.stack.loose');
  mount(container, headerBar('Chi tiết món'), body);

  asyncView(body, async () => {
    const fromQuery = Number.parseInt(query.servings, 10);
    const [meal, prefs, m] = await Promise.all([
      recipes.get(id),
      fromQuery > 0 ? null : me.preferences().catch(() => null),
      meta().catch(() => null),
    ]);
    return { meal, servings: fromQuery > 0 ? fromQuery : prefs?.servings ?? 1, maxServings: m?.maxServings ?? 10 };
  }, ({ meal, servings: initial, maxServings }) => {
    let servings = Math.min(Math.max(1, initial), Math.max(maxServings, initial));

    const heart = h('button.icon-btn', { style: { position: 'absolute', top: '14px', right: '14px' } });
    const drawHeart = () => {
      const fav = favorites.has(meal.id);
      heart.setAttribute('aria-label', fav ? 'Bỏ yêu thích' : 'Thêm vào yêu thích');
      heart.setAttribute('aria-pressed', String(fav));
      heart.style.color = fav ? 'var(--orange)' : 'var(--ink)';
      mount(heart, icon('heart'));
      heart.querySelector('svg').setAttribute('fill', fav ? 'currentColor' : 'none');
    };
    heart.addEventListener('click', () => { favorites.toggle(meal.id); drawHeart(); });
    drawHeart();

    const stat = (value, label) => h('div.stat', { style: { textAlign: 'center' } }, h('div.value', { style: { fontSize: '18px' } }, value), h('div.label', label));
    const summary = h('p.muted');
    const ingredients = h('section.card');

    const drawServings = () => {
      summary.textContent = `${meal.ingredients.length} nguyên liệu · khoảng ${formatVnd(meal.pricePerServing * servings)} cho ${servings} người`;
      mount(ingredients,
        h('div.card-title',
          `Nguyên liệu · ${servings} phần`,
          h('div.stepper', { role: 'group', 'aria-label': 'Số phần' },
            h('button', { 'aria-label': 'Bớt một phần', disabled: servings <= 1, onclick: () => { servings--; drawServings(); } }, '−'),
            h('span', { 'aria-live': 'polite' }, servings),
            h('button', { 'aria-label': 'Thêm một phần', disabled: servings >= maxServings, onclick: () => { servings++; drawServings(); } }, '+'))),
        h('div.list', meal.ingredients.map((ing) => h('div.list-row',
          h('span.grow', ing.name, ing.staple && h('span.muted.small', ' · gia vị')),
          h('strong', formatQuantity(ing.amount * servings, ing.unit))))));
    };
    drawServings();

    const n = meal.nutrition;
    const macro = (value, label) => h('div.stat', { style: { textAlign: 'center' } }, h('div.value', { style: { fontSize: '16px' } }, value), h('div.label', label));
    const nutrition = n && h('section.card.stack.tight',
      h('div.card-title', 'Dinh dưỡng mỗi phần'),
      h('div.macro-grid', macro(`${n.kcal}`, 'kcal'), macro(`${n.protein} g`, 'Đạm'), macro(`${n.carb} g`, 'Tinh bột'), macro(`${n.fat} g`, 'Chất béo')),
      n.vegGrams > 0 && h('p.muted.small', `Khoảng ${n.vegGrams} g rau củ mỗi phần.`));
    const steps = meal.steps?.length
      ? h('section.card.stack', h('div.card-title', 'Cách nấu'), h('ol.steps', meal.steps.map((step) => h('li', h('span', step)))))
      : h('section.card', h('div.card-title', 'Cách nấu'), h('p.muted', 'Món này chưa có hướng dẫn nấu.'));

    return [
      meal.available === false && h('p.form-error', { role: 'status', style: { background: 'var(--gray-soft)', color: 'var(--gray)' } },
        'Món này đã ngừng phục vụ trong kho công thức. Bạn vẫn xem được vì nó nằm trong thực đơn của bạn.'),
      h('div.grid-2.collapse', { style: { alignItems: 'start', gap: '20px' } },
        h('div', { style: { position: 'relative' } }, mealImage(meal, 'hero-img'), meal.available !== false && heart),
        h('div.stack',
          h('div.slot-label', MEAL_SLOTS[meal.slot]?.toUpperCase()),
          h('h1', { style: { fontSize: '26px' } }, meal.name),
          summary,
          h('div.grid-3', { style: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } },
            stat(`${meal.minutes} phút`, 'Thời gian'),
            stat(formatVnd(meal.pricePerServing), 'Mỗi phần'),
            stat(String(meal.calories), 'Calo / phần')))),
      h('div.grid-2.collapse', { style: { alignItems: 'start', gap: '20px' } }, h('div.stack', ingredients, nutrition), steps),
    ];
  }, { loadingText: 'Đang tải món ăn…' });
}
