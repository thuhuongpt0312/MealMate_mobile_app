// S16 · Cá nhân
import { me } from '../api.js';
import { navigate } from '../app.js';
import { logout, refreshMe } from '../data.js';
import { session } from '../state.js';
import { confirmDialog, field, modal, showFormError, toast, withBusy } from '../ui.js';
import { formatVnd, h, icon, mount } from '../util.js';
import { loadNotificationSettings } from './notificationSettings.js';

export default function render(container) {
  const state = { user: session.user, prefs: null, loading: true, error: null };

  const row = (iconName, title, sub, onClick, danger = false) => h('button.list-row', {
    type: 'button',
    style: { background: 'none', border: 0, borderBottom: '1px solid var(--line)', width: '100%', textAlign: 'left', cursor: 'pointer', color: danger ? 'var(--red)' : '' },
    onclick: onClick,
  },
  h('span.state-icon', { style: { width: '40px', height: '40px', borderRadius: '12px', ...(danger && { background: 'var(--red-soft)', color: 'var(--red)' }) } }, icon(iconName, 18)),
  h('div.grow', h('div.bold', title), sub && h('div.muted.small', sub)),
  !danger && icon('chevron'));

  const draw = () => {
    const { user, prefs, loading, error } = state;
    const ph = loading ? 'Đang tải…' : '—';
    const notif = loadNotificationSettings();
    const notifOn = notif.meal || notif.shopping || notif.budget || notif.weekly || notif.suggestions;
    const edit = () => navigate('/setup?edit=1');
    const editName = () => modal((close) => {
      const input = h('input', { value: user?.name ?? '', maxlength: 60, autocomplete: 'name' });
      const error = h('p.form-error.hidden');
      const save = h('button.btn.primary', { type: 'submit' }, 'Lưu');
      return h('form.stack', {
        onsubmit: (e) => {
          e.preventDefault();
          if (!input.value.trim()) return showFormError(error, 'Vui lòng nhập họ và tên', input);
          withBusy(save, async () => {
            try {
              const { user: updated } = await me.updateProfile(input.value.trim());
              session.setUser(updated);
              state.user = updated;
              close();
              toast('Đã cập nhật họ và tên', 'success');
              draw();
            } catch (err) {
              showFormError(error, err.message, input);
            }
          });
        },
      },
      h('h3.modal-title', 'Đổi họ và tên'),
      field('Họ và tên', input),
      error,
      h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Hủy'), save));
    });

    mount(container,
      h('header.page-header', h('div.page-header-text', h('h1', 'Cá nhân'), h('p.muted', 'Sở thích của bạn tạo nên mỗi thực đơn'))),
      error && h('button.form-error', { style: { border: 0, textAlign: 'left', cursor: 'pointer', background: 'var(--orange-soft)', color: '#b45f0f' }, onclick: load }, `${error} · Chạm để thử lại`),
      h('div.grid-2.collapse',
        h('div.stack',
          h('div.card.row',
            h('div.avatar.lg', (user?.name ?? '?').trim().charAt(0).toUpperCase()),
            h('div', { style: { flex: 1, minWidth: 0 } }, h('h2', user?.name ?? ph), h('p.muted', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, user?.email ?? ph)),
            h('button.btn.outline.sm', { onclick: editName, 'aria-label': 'Đổi họ và tên' }, icon('edit', 16), 'Sửa tên')),
          h('div.card', { style: { background: 'var(--green-dark)', color: '#fff', border: 0 } },
            h('div', { style: { fontSize: '12px', letterSpacing: '.08em', opacity: 0.8 } }, 'MỤC TIÊU HIỆN TẠI'),
            h('h2', { style: { margin: '4px 0' } }, prefs?.goal ?? ph),
            h('p', { style: { opacity: 0.85 } }, prefs?.avoid?.length ? `Tránh: ${prefs.avoid.join(', ')}` : 'Ưu tiên đa dạng, lành mạnh và phù hợp gia đình.')),
          user?.role === 'admin' && h('button.card.clickable.row', { type: 'button', style: { background: 'var(--green)', color: '#fff', border: 0, textAlign: 'left' }, onclick: () => navigate('/admin') },
            icon('shield', 26),
            h('div', { style: { flex: 1 } }, h('strong', 'Bảng điều khiển Quản trị'), h('div', { style: { opacity: 0.85, fontSize: '13px' } }, 'Quản lý món ăn, nguyên liệu, người dùng & báo cáo')),
            icon('chevron'))),
        h('div.card', { style: { paddingTop: '4px', paddingBottom: '4px' } }, h('div.list',
          row('person', 'Họ và tên', user?.name ?? ph, editName),
          row('leaf', 'Mục tiêu ăn uống', prefs?.goal ?? ph, edit),
          row('users', 'Số người trong nhà', prefs ? `${prefs.servings} người` : ph, edit),
          row('chart', 'Mức chi tiêu', prefs ? `${formatVnd(prefs.weeklyBudget)}/tuần` : ph, edit),
          row('bell', 'Thông báo', notifOn ? 'Bật' : 'Tắt', () => navigate('/notification-settings')),
          row('report', 'Thống kê chi phí', null, () => navigate('/cost-stats')),
          row('image', 'Nguồn hình ảnh', null, () => navigate('/image-credits')),
          row('logout', 'Đăng xuất', null, async () => {
            if (await confirmDialog({ title: 'Đăng xuất?', message: 'Bạn sẽ cần đăng nhập lại để tiếp tục dùng MealMate.', confirmText: 'Đăng xuất', danger: true })) logout();
          }, true)))));
  };

  async function load() {
    state.loading = true;
    state.error = null;
    draw();
    try {
      state.user = await refreshMe();
      state.prefs = await me.preferences().catch(() => null);
    } catch (err) {
      state.error = err.message;
    }
    state.loading = false;
    if (container.isConnected) draw();
  }
  load();
}
