// S13b · Mẫu thông báo trên màn hình khóa (tĩnh)
import { headerBar } from '../ui.js';
import { formatFullDate, h, icon, mount } from '../util.js';

export default function render(container) {
  const banner = (appLine, title, body, iconEl) => h('div.notif-bubble',
    h('div.app', iconEl, appLine),
    h('strong', title),
    h('div.small', body));

  mount(container,
    headerBar('Mẫu thông báo', { subtitle: 'Thông báo MealMate hiển thị trên màn hình khóa' }),
    h('div', { style: { background: 'linear-gradient(180deg, #E8EFE8, #F3ECE0, #FAF7F0)', borderRadius: '24px', padding: '32px 16px' } },
      h('div.phone',
        h('div.clock', `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`),
        h('div.date', formatFullDate(new Date())),
        banner('MealMate · vừa xong', 'Đến giờ chuẩn bị bữa tối', 'Cơm gà gừng · 25 phút để nấu', h('span.brand-mark', icon('check', 12))),
        banner('MealMate', 'Nhắc đi chợ', 'Bạn còn 9 món chưa mua.', icon('bell', 16)))));
}
