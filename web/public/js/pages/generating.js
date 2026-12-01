// S06 · Đang tạo thực đơn.
// URL mang requestId (rid): tải lại trang chỉ nhận lại thực đơn đã tạo, không tạo trùng.
// Rời trang khi đang tạo thì thực đơn vừa tạo bị xóa để không sinh "thực đơn ma".
import { plans } from '../api.js';
import { navigate } from '../app.js';
import { session } from '../state.js';
import { h, icon, mount, todayApi } from '../util.js';

const STEPS = ['Kiểm tra khẩu vị', 'Cân đối ngân sách', 'Sắp xếp bữa ăn', 'Tạo danh sách mua sắm'];

export default function render(container, { query }) {
  const days = Number(query.days) || 7;
  const servings = Number(query.servings) || 0;
  const requestId = query.rid;
  if (!requestId) {
    // Vào thẳng bằng URL cũ không có rid → quay về màn chọn số ngày
    navigate('/create-plan', { replace: true });
    return undefined;
  }

  let done = 0;
  let created = null;
  let error = null;
  let timer = null;
  let finished = false;
  let left = false;

  const draw = () => {
    mount(container, h('div.setup-wrap', { style: { alignItems: 'center', textAlign: 'center', paddingTop: '48px' } },
      h('span.brand-badge', { style: { border: '1px solid var(--line)' } }, icon('check', 16), 'MealMate'),
      h('div.generating-orb', h('span.green', icon('sparkle', 44)), h('span.orbit', h('i'))),
      h('h1', { style: { fontSize: '26px' } }, 'Tuần mới đang dần hoàn thiện'),
      h('p.muted', 'Đang cân bằng khẩu vị, ngân sách và nguyên liệu sẵn có.'),
      h('div.card.stack', { style: { width: '100%', textAlign: 'left' }, 'aria-live': 'polite' },
        STEPS.map((label, i) => h('div.row',
          h('span', { class: 'step-dot' + (i < done ? ' done' : '') }, i < done ? icon('check', 14) : null),
          h('span', { style: { fontWeight: i < done ? 600 : 400, color: i < done ? 'var(--ink)' : 'var(--muted)' } }, label)))),
      error && h('div.stack', { style: { width: '100%' } },
        h('p.form-error', { role: 'alert', style: { background: 'var(--orange-soft)', color: '#b45f0f' } }, error),
        h('button.btn.primary.block', { onclick: start }, 'Thử lại'),
        h('button.btn.ghost', { onclick: () => navigate('/create-plan', { replace: true }) }, 'Quay lại'))));
  };

  const finish = () => {
    if (finished || left || done < 3 || !created) return;
    finished = true;
    done = 4;
    draw();
    session.activePlanId = created.id;
    setTimeout(() => {
      if (!left) navigate('/plan', { replace: true });
    }, 400);
  };

  function tick() {
    if (done < 3) {
      done++;
      draw();
    }
    if (done >= 3) {
      clearInterval(timer);
      finish();
    }
  }

  async function start() {
    error = null;
    done = 0;
    draw();
    clearInterval(timer);
    timer = setInterval(tick, 650);
    try {
      const plan = await plans.create({ days, startDate: todayApi(), requestId, ...(servings > 0 && { servings }) });
      if (left) {
        plans.remove(plan.id).catch(() => {}); // người dùng đã rời trang → hủy thực đơn vừa tạo
        return;
      }
      created = plan;
      finish();
    } catch (err) {
      clearInterval(timer);
      if (left || err.status === 401) return;
      error = err.code === 'MAINTENANCE' ? err.message : `Không tạo được thực đơn: ${err.message}`;
      draw();
    }
  }

  start();
  return () => {
    left = true;
    clearInterval(timer);
    // Đã tạo xong nhưng chưa kịp chuyển trang (người dùng bấm Back) → xóa để không còn thực đơn thừa
    if (created && !finished) plans.remove(created.id).catch(() => {});
  };
}
