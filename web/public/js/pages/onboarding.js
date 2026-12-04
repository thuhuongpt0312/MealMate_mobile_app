// S01 · Làm quen
import { navigate } from '../app.js';
import { h, icon, IMAGES, mount } from '../util.js';

const SLIDES = [
  { image: IMAGES.mamCom, title: 'Bữa ăn hợp với nhịp sống của bạn', body: 'MealMate kết hợp ngân sách, khẩu vị và mục tiêu để mỗi tuần nhẹ nhàng hơn.' },
  { image: IMAGES.comGiaDinh, title: 'Lên kế hoạch thông minh, có AI hỗ trợ', body: 'Gợi ý bữa ăn cân bằng, hợp khẩu vị của bạn.' },
  { image: IMAGES.rauXanh, title: 'Một thực đơn. Một danh sách mua sắm.', body: 'Dùng nguyên liệu sẵn có trong tủ bếp và chỉ mua những gì bạn thực sự cần.' },
];

export default function render(container) {
  let index = 0;
  const finish = () => navigate('/login?mode=register', { replace: true });

  const draw = () => {
    const slide = SLIDES[index];
    const last = index === SLIDES.length - 1;
    mount(container, h('div.auth-wrap',
      h('div.auth-visual',
        h('img', { src: slide.image, alt: '' }),
        h('div.overlay', h('span.brand-badge', icon('check', 16), 'MealMate'))),
      h('div.auth-panel',
        h('div.row.between',
          h('span.row', { style: { gap: '8px', fontWeight: 800, fontSize: '18px' } }, h('span.brand-mark', icon('check', 16)), 'MealMate'),
          !last && h('button.link-btn', { onclick: finish }, 'Bỏ qua')),
        h('span.slot-label', 'LÊN THỰC ĐƠN THẬT DỄ DÀNG'),
        h('h1', { style: { fontSize: '30px' } }, slide.title),
        h('p.muted', { style: { fontSize: '16px' } }, slide.body),
        h('div.dots', SLIDES.map((_, i) => h('span', {
          class: i === index ? 'active' : '',
          role: 'button',
          'aria-label': `Trang ${i + 1}`,
          style: { cursor: 'pointer' },
          onclick: () => { index = i; draw(); },
        }))),
        h('button.btn.primary.lg.block', { onclick: () => (last ? finish() : (index++, draw())) },
          last ? 'Bắt đầu' : 'Tiếp tục', icon('chevron', 18)))));
  };
  draw();
}
