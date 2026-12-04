// Nguồn hình ảnh
import { headerBar } from '../ui.js';
import { MEAL_PHOTOS } from '../mealPhotos.js';
import { h, icon, IMAGES, mount, SHOW_MEAL_PHOTOS } from '../util.js';

const ROWS = [
  ['img_s01_mamcom', 'S01', 'Miễn phí', IMAGES.mamCom],
  ['img_s04_comgagung', 'S04', 'Miễn phí', IMAGES.comGaGung],
  ['img_s07_phoga', 'S07', 'Miễn phí', IMAGES.phoGa],
  ['img_s07_bunthitnuong', 'S07', 'Miễn phí', IMAGES.bunThitNuong],
  ['img_s12_comgiadinh', 'S12', 'Miễn phí', IMAGES.comGiaDinh],
  ['img_s15_rauxanh', 'S15', 'Miễn phí', IMAGES.rauXanh],
  ['img_s16_avatar', 'S16', 'Tự tạo', null],
  ['Hình minh họa emoji', 'S04–S12', 'Emoji hệ thống', null],
];
const aiCount = Object.keys(MEAL_PHOTOS).length;
if (SHOW_MEAL_PHOTOS && aiCount) ROWS.push([`meals/*.jpg (${aiCount} ảnh món)`, 'S04–S12', 'Tạo bằng AI (Google Flow)', Object.values(MEAL_PHOTOS)[0]]);

export default function render(container) {
  const th = (t) => h('th', { style: { textAlign: 'left', padding: '10px 8px', color: 'var(--muted)', fontSize: '13px' } }, t);
  const td = (c) => h('td', { style: { padding: '10px 8px', borderTop: '1px solid var(--line)' } }, c);
  mount(container,
    headerBar('Nguồn hình ảnh', { subtitle: 'Kiểm kê bản quyền hình ảnh MealMate' }),
    h('div.card.table-wrap',
      h('table', { style: { width: '100%', borderCollapse: 'collapse' } },
        h('thead', h('tr', th(''), th('Tên layer'), th('Màn hình'), th('Loại'))),
        h('tbody', ROWS.map(([name, screen, kind, src]) => h('tr',
          td(src ? h('img.thumb.sm', { src, alt: '' }) : h('div.avatar', icon('person', 18))),
          td(h('code', name)), td(screen),
          td(h('span.badge', { class: kind === 'Miễn phí' ? 'green' : kind.startsWith('Tạo bằng AI') ? 'orange' : 'gray' }, kind))))))),
    h('div.card', { style: { background: '#fff6dc', borderColor: '#f3e1a6', boxShadow: 'none' } },
      h('strong', { style: { color: '#8B5E00' } }, 'Đã rà soát'),
      h('p.small', 'Không sử dụng logo thương hiệu, ảnh người thật hoặc nguồn không rõ bản quyền.')));
}
