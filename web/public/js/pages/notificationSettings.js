// S14 · Cài đặt thông báo (lưu trên trình duyệt)
import { navigate } from '../app.js';
import { local } from '../state.js';
import { chip, headerBar, toggle } from '../ui.js';
import { h, icon, mount } from '../util.js';

export const DEFAULT_NOTIFICATION_SETTINGS = {
  meal: true, mealMinutes: 30,
  shopping: true,
  budget: true, budgetPercent: 85,
  weekly: true,
  suggestions: true,
};

export const loadNotificationSettings = () => ({ ...DEFAULT_NOTIFICATION_SETTINGS, ...local.read('notificationSettings', {}) });

export default function render(container) {
  const s = loadNotificationSettings();
  const save = () => { local.write('notificationSettings', s); draw(); };

  const card = (key, title, subtitle, iconName, extra) => h('div.card.stack',
    h('div.row',
      h('span.state-icon', { style: { width: '42px', height: '42px', borderRadius: '12px' } }, icon(iconName)),
      h('div', { style: { flex: 1 } }, h('strong', title), h('div.muted.small', subtitle)),
      toggle(s[key], (v) => { s[key] = v; save(); }, title)),
    s[key] && extra);

  const draw = () => mount(container,
    headerBar('Cài đặt thông báo'),
    h('div.stack', { style: { maxWidth: '720px' } },
      card('meal', 'Nhắc bữa ăn', `Trước ${s.mealMinutes} phút`, 'clock',
        h('div.chips', [15, 30, 60].map((m) => chip(m === 60 ? '60 phút' : String(m), s.mealMinutes === m, () => { s.mealMinutes = m; save(); })))),
      card('shopping', 'Nhắc đi chợ', 'Khi danh sách còn món chưa mua', 'bag'),
      card('budget', 'Cảnh báo ngân sách', `Khi đạt ${s.budgetPercent}%`, 'info',
        h('div.chips', [70, 85, 100].map((p) => chip(`${p}%`, s.budgetPercent === p, () => { s.budgetPercent = p; save(); })))),
      card('weekly', 'Tổng kết cuối tuần', 'Chủ Nhật · sắp ra mắt', 'chart'),
      card('suggestions', 'Gợi ý món mới', 'Mỗi tuần · sắp ra mắt', 'sparkle'),
      h('div.card.soft.row.between',
        h('div', h('strong', 'Giờ yên lặng'), h('div.muted.small', 'Không gửi thông báo trong khung giờ này')),
        h('strong', '22:00 – 06:30')),
      h('button.link-btn', { style: { alignSelf: 'flex-start' }, onclick: () => navigate('/notification-mockup') }, 'Xem mẫu thông báo trên màn hình khóa'),
      h('p.muted.small', 'Bạn có thể thay đổi bất cứ lúc nào.')));

  draw();
}
