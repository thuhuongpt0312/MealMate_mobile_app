// S12b · Lịch sử thực đơn
import { plans } from '../api.js';
import { navigate } from '../app.js';
import { session } from '../state.js';
import { asyncView, attempt, confirmDialog, emptyView, toast } from '../ui.js';
import { formatDateRange, formatDateTime, formatVnd, h, icon, IMAGES, mount, todayApi } from '../util.js';

/** Tên thực đơn theo dữ liệu thật thay vì một tên cố định. */
export const planTitle = (plan) => `Thực đơn ${plan.days.length} ngày${plan.goal ? ` · ${plan.goal}` : ''}`;

export default function render(container) {
  const body = h('div.stack.loose');
  mount(container,
    h('header.page-header', h('div.page-header-text', h('h1', 'Lịch sử thực đơn'), h('p.muted', 'Dùng lại một tuần phù hợp với bạn'))),
    body);

  const open = (plan) => {
    session.activePlanId = plan.id;
    navigate('/plan');
  };

  let reload;
  const remove = async (plan) => {
    const ok = await confirmDialog({
      title: 'Xóa thực đơn?',
      message: `Xóa "${planTitle(plan)}" (${formatDateRange(plan.startDate, plan.endDate)}) cùng danh sách mua sắm của nó? Không thể hoàn tác.`,
      confirmText: 'Xóa thực đơn',
      danger: true,
    });
    if (!ok) return;
    await attempt(async () => {
      await plans.remove(plan.id);
      if (session.activePlanId === plan.id) session.activePlanId = null;
      toast('Đã xóa thực đơn', 'success');
      reload({ silent: true });
    });
  };

  const deleteBtn = (plan, light = false) => h('button.icon-btn.plain.danger', {
    type: 'button',
    'aria-label': `Xóa ${planTitle(plan)}`,
    title: 'Xóa thực đơn',
    style: light ? { background: 'rgba(255,255,255,.9)' } : {},
    onclick: (e) => { e.stopPropagation(); remove(plan); },
  }, icon('trash', 18));

  reload = asyncView(body, () => plans.list(), ({ items }) => {
    if (!items.length) {
      return emptyView({
        title: 'Chưa có thực đơn nào',
        message: 'Các tuần bạn đã lên thực đơn sẽ được lưu ở đây để dùng lại.',
        iconName: 'history',
        action: { label: 'Tạo thực đơn', onClick: () => navigate('/create-plan') },
      });
    }
    const [latest, ...rest] = items;
    const today = todayApi();
    const isCurrent = latest.startDate <= today && today <= latest.endDate;
    const mealCount = latest.days.reduce((s, d) => s + (d.slots ? d.slots.length : d.meals.length), 0);
    const activeId = session.activePlanId ?? latest.id;
    const viewing = h('span.badge.mint', 'Đang xem');

    return [
      h('div.card.clickable', { role: 'button', tabindex: '0', style: { padding: 0, overflow: 'hidden' }, onclick: () => open(latest), onkeydown: (e) => e.key === 'Enter' && open(latest) },
        h('div', { style: { position: 'relative' } },
          h('img.hero-img', { src: IMAGES.comGiaDinh, alt: '', style: { height: '200px', borderRadius: 0 } }),
          h('span.badge.green', { style: { position: 'absolute', top: '14px', left: '14px' } }, isCurrent ? 'TUẦN NÀY' : 'GẦN NHẤT'),
          h('div', { style: { position: 'absolute', top: '10px', right: '10px' } }, deleteBtn(latest, true))),
        h('div.row.between', { style: { padding: '14px 16px' } },
          h('div',
            h('h2', planTitle(latest)),
            h('p.muted', `${formatDateRange(latest.startDate, latest.endDate)} · ${latest.servings} người · tạo lúc ${formatDateTime(latest.createdAt)}`),
            h('p.green.bold', `${formatVnd(latest.totalCost)} · ${mealCount} bữa`)),
          activeId === latest.id ? viewing : icon('chevron'))),
      rest.length > 0 && h('section.stack',
        h('h2', 'Các thực đơn trước'),
        h('div.card', h('div.list', rest.map((plan) => h('div.list-row', {
          role: 'button',
          tabindex: '0',
          style: { cursor: 'pointer' },
          onclick: () => open(plan),
          onkeydown: (e) => e.key === 'Enter' && open(plan),
        },
        h('span.state-icon', { style: { width: '40px', height: '40px', borderRadius: '12px' } }, icon('calendar', 18)),
        h('div.grow',
          h('div.bold', `${planTitle(plan)} · ${formatDateRange(plan.startDate, plan.endDate)}`),
          h('div.muted.small', `${formatVnd(plan.totalCost)} · ${plan.servings} người · tạo lúc ${formatDateTime(plan.createdAt)}`)),
        activeId === plan.id ? h('span.badge.mint', 'Đang xem') : null,
        deleteBtn(plan)))))),
    ];
  }, { loadingText: 'Đang tải lịch sử…' });
}
