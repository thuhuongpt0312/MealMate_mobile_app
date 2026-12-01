// Admin · Quản lý tài khoản
import { admin } from '../api.js';
import { searchBox, sectionHead } from '../pages/admin.js';
import { loadMoreBar } from '../pages/admin.js';
import { session } from '../state.js';
import { attempt, badge, chip, loadingView, modal, toast, withBusy } from '../ui.js';
import { formatDateTime, formatVnd, h, icon, mount } from '../util.js';

const filters = { q: '', status: null, role: null };

export default async function usersSection(ctx) {
  const count = h('span');
  const list = h('div');
  const chipRow = h('div.chips');

  const PAGE_SIZE = 30;
  let loaded = [];
  let total = 0;
  const fetchPage = (page) => ctx.track(admin.users({ q: filters.q, status: filters.status, role: filters.role, limit: PAGE_SIZE, page }));
  const load = async () => {
    const pages = Math.max(1, Math.ceil(loaded.length / PAGE_SIZE));
    const results = await Promise.all(Array.from({ length: pages }, (_, i) => fetchPage(i + 1)));
    loaded = results.flatMap((r) => r.items);
    total = results[0].total;
    count.textContent = total;
    drawList();
  };
  const loadMore = (btn) => withBusy(btn, () => attempt(async () => {
    const data = await fetchPage(Math.floor(loaded.length / PAGE_SIZE) + 1);
    loaded = [...loaded, ...data.items];
    total = data.total;
    drawList();
  }));
  function drawList() {
    const items = loaded;
    if (!items.length) return mount(list, h('p.muted', { style: { padding: '24px 0', textAlign: 'center' } }, 'Không tìm thấy tài khoản nào.'));
    mount(list, h('div.grid-auto', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))' } }, items.map(userCard)), loadMoreBar(items.length, total, loadMore));
  }
  const reload = () => { loaded = []; return attempt(load); };

  function userCard(u) {
    const isSelf = u.id === session.user?.id;
    const locked = u.status === 'locked';
    const isAdmin = u.role === 'admin';
    const lockBtn = h('button.btn.outline.sm', { style: { color: locked ? 'var(--forest)' : 'var(--red)' }, disabled: isSelf, title: isSelf ? 'Không thể tự khóa tài khoản đang đăng nhập' : '' },
      icon(locked ? 'unlock' : 'lock', 16), locked ? 'Mở khóa' : 'Khóa TK');
    const roleBtn = h('button.btn.outline.sm', { style: { color: 'var(--forest-mid)' }, disabled: isSelf && isAdmin, title: isSelf ? 'Không thể tự hạ quyền tài khoản đang đăng nhập' : '' },
      icon('shield', 16), isAdmin ? 'Hạ xuống User' : 'Cấp quyền Admin');

    const patch = (btn, body, message) => withBusy(btn, () => attempt(async () => {
      const updated = await ctx.track(admin.updateUser(u.id, body));
      toast(message(updated), 'success');
      await load();
    }));
    lockBtn.onclick = (e) => { e.stopPropagation(); patch(lockBtn, { status: locked ? 'active' : 'locked' }, (x) => (x.status === 'locked' ? `Đã khóa tài khoản ${x.email}` : `Đã mở khóa tài khoản ${x.email}`)); };
    roleBtn.onclick = (e) => { e.stopPropagation(); patch(roleBtn, { role: isAdmin ? 'user' : 'admin' }, (x) => `Đã đổi quyền ${x.email} sang ${x.role.toUpperCase()}`); };

    return h('div.card.clickable.stack', { onclick: () => openDetail(u.id) },
      h('div.row.top',
        h('div.avatar', (u.name ?? '?').trim().charAt(0).toUpperCase()),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div.bold', u.name, isSelf && h('span.muted.small', ' (bạn)')),
          h('div.muted.small', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, u.email)),
        h('div.row', { style: { gap: '6px' } }, isAdmin && badge('ADMIN', 'amber'), locked ? badge('Đã khóa', 'red') : badge('Hoạt động', 'mint'))),
      h('div.muted.small', `Tủ bếp: ${u.pantryCount} món • Thực đơn đã tạo: ${u.mealPlanCount}`),
      h('hr.divider', { style: { margin: 0 } }),
      h('div.row.wrap', lockBtn, roleBtn));
  }

  function openDetail(id) {
    modal((close) => {
      const box = h('div.stack', loadingView());
      attempt(async () => {
        const u = await ctx.track(admin.user(id));
        const p = u.preferences;
        mount(box,
          h('h3.modal-title', u.name),
          h('div.stack.tight',
            h('div', `Email: ${u.email}`),
            h('div', `Vai trò: ${u.role.toUpperCase()} • Trạng thái: ${u.status}`),
            h('div.muted.small', `Tạo lúc: ${formatDateTime(u.createdAt)}`)),
          h('hr.divider', { style: { margin: 0 } }),
          h('strong', 'Hồ sơ dinh dưỡng & ngân sách:'),
          p && h('div.stack.tight',
            h('div', `• Mục tiêu: ${p.goal}`),
            h('div', `• Số người ăn: ${p.servings} người`),
            h('div', `• Ngân sách tuần: ${formatVnd(p.weeklyBudget)}`),
            h('div', `• Dị ứng / cần tránh: ${p.avoid?.length ? p.avoid.join(', ') : 'Không có'}`)),
          h('hr.divider', { style: { margin: 0 } }),
          h('div.stack.tight',
            h('div', `• Nguyên liệu trong tủ bếp: ${u.pantryCount}`),
            h('div', `• Tổng thực đơn đã lập: ${u.mealPlanCount}`),
            u.lastPlanAt && h('div', `• Lần tạo gần nhất: ${u.lastPlanAt.slice(0, 10)}`)),
          h('div.modal-actions', h('button.btn.primary', { onclick: close }, 'Đóng')));
        return true;
      }).then((r) => r === undefined && close());
      return box;
    });
  }

  const setFilter = (status, role) => {
    filters.status = status;
    filters.role = role;
    drawChips();
    reload();
  };
  const drawChips = () => mount(chipRow,
    chip('Tất cả', !filters.status && !filters.role, () => setFilter(null, null)),
    chip('Đang hoạt động', filters.status === 'active', () => setFilter(filters.status === 'active' ? null : 'active', null)),
    chip('Đã khóa', filters.status === 'locked', () => setFilter(filters.status === 'locked' ? null : 'locked', null)),
    chip('Quản trị viên', filters.role === 'admin', () => setFilter(null, filters.role === 'admin' ? null : 'admin')));

  mount(ctx.body,
    sectionHead(h('span', 'Quản lý tài khoản (', count, ')'), 'Chạm vào người dùng để xem sở thích, ngân sách & thực đơn'),
    searchBox('Tìm theo tên hoặc email...', filters.q, (v) => { filters.q = v; reload(); }),
    chipRow,
    list);
  drawChips();
  await load();
}
