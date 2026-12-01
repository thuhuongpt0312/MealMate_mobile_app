// Bảng điều khiển Quản trị – khung chung (header, tab) và nạp từng phân hệ trong js/admin/.
import { navigate } from '../app.js';
import { logout, refreshMe } from '../data.js';
import { session } from '../state.js';
import { confirmDialog, errorView, loadingView } from '../ui.js';
import { h, icon, mount } from '../util.js';

export const ADMIN_TABS = [
  { key: 'dashboard', label: 'Tổng quan', icon: 'chart' },
  { key: 'recipes', label: 'Món ăn', icon: 'dish' },
  { key: 'ingredients', label: 'Nguyên liệu', icon: 'box' },
  { key: 'users', label: 'Người dùng', icon: 'users' },
  { key: 'reports', label: 'Báo cáo', icon: 'report' },
  { key: 'settings', label: 'Hệ thống', icon: 'settings' },
];

export default async function render(container, { tab }) {
  const current = ADMIN_TABS.find((t) => t.key === tab) ?? ADMIN_TABS[0];
  const progress = h('div.admin-progress');
  const body = h('div.admin-body');

  /** Ngữ cảnh truyền cho từng phân hệ. */
  let pending = 0;
  const ctx = {
    body,
    goTab: (key) => navigate(`/admin/${key}`),
    /** Bọc 1 lời gọi API để hiện thanh tiến trình. */
    async track(promise) {
      pending++;
      progress.classList.add('on');
      try {
        return await promise;
      } finally {
        if (--pending === 0) progress.classList.remove('on');
      }
    },
    reload: () => draw(),
  };

  mount(container, h('div.admin',
    h('header.admin-header',
      h('div.admin-header-inner',
        h('span.brand-mark', { style: { background: 'var(--forest-mid)' } }, icon('shield', 16)),
        h('div', { style: { flex: 1, minWidth: 0 } }, h('h1', 'MealMate Admin'), h('div.sub', current.label)),
        h('span.muted.small', { class: 'hide-sm', style: { color: '#cfe8dc' } }, session.user?.email),
        h('button.icon-btn', { title: 'Mở ứng dụng người dùng', 'aria-label': 'Mở ứng dụng người dùng', onclick: () => navigate('/home') }, icon('home', 18)),
        h('button.icon-btn', { title: 'Làm mới dữ liệu', 'aria-label': 'Làm mới dữ liệu', onclick: () => draw() }, icon('refresh', 18)),
        h('button.icon-btn.logout', {
          title: 'Đăng xuất',
          'aria-label': 'Đăng xuất',
          onclick: async () => {
            if (await confirmDialog({ title: 'Đăng xuất?', message: 'Bạn sẽ quay về màn đăng nhập.', confirmText: 'Đăng xuất', danger: true })) logout();
          },
        }, icon('logout', 18))),
      h('nav.admin-tabs', ADMIN_TABS.map((t) => h('a.admin-tab', { href: `#/admin/${t.key}`, class: t === current ? 'active' : '' }, icon(t.icon, 18), t.label))),
      progress),
    body));

  let mod;
  async function draw() {
    mount(body, loadingView());
    try {
      mod ??= await import(`../admin/${current.key}.js`);
      body.replaceChildren();
      await mod.default(ctx);
    } catch (err) {
      if (err.status === 401) return;
      if (err.code === 'ADMIN_REQUIRED') {
        // Đã bị hạ quyền → làm mới thông tin tài khoản và về giao diện người dùng
        await refreshMe().catch(() => {});
        navigate('/home', { replace: true });
        return;
      }
      console.error(err);
      mount(body, h('button.admin-error', { onclick: () => draw() }, `${err.message} • Chạm để tải lại`));
    }
  }
  await draw();
}

// Dùng chung cho các phân hệ admin
export const STATUS_LABELS = { published: 'Đã duyệt', draft: 'Bản nháp', hidden: 'Đang ẩn' };
export const STATUS_TONES = { published: 'mint', draft: 'amber', hidden: 'gray' };

export function sectionHead(title, subtitle, ...actions) {
  return h('div.admin-section-head',
    h('div', h('h2', title), subtitle && h('p', subtitle)),
    actions.length > 0 && h('div.row', actions));
}

/** Ô tìm kiếm có nút xóa, gọi onInput(value) sau 250ms. */
export function searchBox(placeholder, value, onInput) {
  let t;
  const input = h('input.input', {
    type: 'text',
    role: 'searchbox',
    'aria-label': placeholder,
    placeholder,
    value,
    oninput: (e) => {
      clear.classList.toggle('hidden', !e.target.value);
      clearTimeout(t);
      t = setTimeout(() => onInput(e.target.value), 250);
    },
  });
  const clear = h('button.icon-btn.plain.clear', {
    type: 'button',
    class: value ? '' : 'hidden',
    'aria-label': 'Xóa tìm kiếm',
    onclick: () => { clearTimeout(t); input.value = ''; clear.classList.add('hidden'); onInput(''); input.focus(); },
  }, icon('close', 16));
  return h('div.search', icon('search', 18), input, clear);
}

/** Nút "Tải thêm" cho danh sách phân trang: hiện "Đang hiển thị x/y". */
export function loadMoreBar(shown, total, onMore) {
  if (total <= shown) return total > 0 ? h('p.muted.small', { style: { textAlign: 'center' } }, `Đã hiển thị tất cả ${total} mục`) : null;
  const btn = h('button.btn.outline', {}, `Tải thêm (${shown}/${total})`);
  btn.onclick = () => onMore(btn);
  return h('div.row', { style: { justifyContent: 'center' } }, btn);
}

export { errorView };
