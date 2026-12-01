// Admin · Báo cáo chi phí & thông báo hệ thống
import { admin } from '../api.js';
import { sectionHead } from '../pages/admin.js';
import { attempt, chip, downloadText, field, modal, toast, withBusy } from '../ui.js';
import { formatDateTime, formatVnd, h, icon, mount } from '../util.js';

const PERIODS = [['week', '7 ngày'], ['month', '30 ngày'], ['quarter', '90 ngày']];
let period = 'month';

export default async function reportsSection(ctx) {
  const periodChips = h('div.chips');
  const reportBox = h('div.grid-2.collapse', { style: { alignItems: 'start' } });
  const historyBox = h('div.stack');
  let retention = null;
  let notifications = [];

  const drawReport = (report) => {
    const max = Math.max(1, ...report.byGroup.map((g) => g.amount));
    const kv = (label, value, green = false) => h('div.kv', h('span', label), h('span', { style: green ? { color: 'var(--forest)' } : {} }, value));
    const pct = (v) => (v === null || v === undefined ? 'chưa đủ dữ liệu' : `${Math.round(v * 100)}%`);
    mount(reportBox,
      h('section.card',
        h('div.card-title', 'Tổng hợp chi tiêu & tiết kiệm'),
        kv('Số thực đơn trong kỳ', `${report.planCount} thực đơn (${report.withinBudgetCount} đạt ngân sách)`),
        kv('Tổng giá trị thực đơn', formatVnd(report.totalPlanCost)),
        kv('Thực chi đi chợ (đã trừ tủ bếp)', formatVnd(report.totalSpent)),
        kv('Tiết kiệm nhờ tận dụng tủ bếp', formatVnd(report.savedByPantry), true),
        h('hr.divider'),
        retention && h('p.small.muted', `Tỉ lệ người dùng quay lại: sau 1 ngày ${pct(retention.day1)} • 7 ngày ${pct(retention.day7)} • 30 ngày ${pct(retention.day30)}`)),
      h('section.card',
        h('div.card-title', 'Chi phí đi chợ theo nhóm thực phẩm'),
        h('div.stack', report.byGroup.map((g) => {
          const width = g.amount ? Math.min(100, Math.max(3, (g.amount / max) * 100)) : 2;
          return h('div.stack.tight',
            h('div.row.between', h('span', g.label), h('strong', { style: { color: 'var(--forest)' } }, formatVnd(g.amount))),
            h('div.progress', h('div.progress-fill', { style: { width: `${width}%`, background: 'var(--forest-mid)' } })));
        }))));
  };

  const loadReport = async () => drawReport(await ctx.track(admin.costReport(period)));

  const drawChips = () => mount(periodChips, PERIODS.map(([key, label]) => chip(label, period === key, () => {
    period = key;
    drawChips();
    attempt(loadReport);
  })));

  const drawHistory = () => mount(historyBox,
    h('h3', { style: { color: 'var(--forest)' } }, `Thông báo đã gửi (${notifications.length})`),
    notifications.map((n) => h('div.card.stack.tight',
      h('div.row.between.top', h('strong', n.title), h('span.small.bold', { style: { color: 'var(--forest-mid)', whiteSpace: 'nowrap' } }, `${n.delivered} người nhận`)),
      n.body && h('p.small', n.body),
      h('span.tiny.muted', `Thời gian: ${formatDateTime(n.sentAt)}`))));

  // Form gửi thông báo
  const title = h('input', { placeholder: 'VD: Thực đơn tiết kiệm cuối tuần!' });
  const message = h('textarea', { rows: 3, placeholder: 'Nhập nội dung nhắc đi chợ hoặc giới thiệu món mới...' });
  const sendBtn = h('button.btn.primary', { type: 'submit', disabled: true }, icon('send', 16), 'Gửi toàn hệ thống');
  const syncSend = () => { sendBtn.disabled = !title.value.trim() || !message.value.trim(); };
  title.addEventListener('input', syncSend);
  message.addEventListener('input', syncSend);
  const sendForm = h('form.card.stack', {
    onsubmit: (e) => {
      e.preventDefault();
      withBusy(sendBtn, () => attempt(async () => {
        const created = await ctx.track(admin.sendNotification({ title: title.value.trim(), body: message.value.trim(), target: 'all' }));
        notifications = [created, ...notifications];
        title.value = '';
        message.value = '';
        drawHistory();
        toast(`Đã gửi thông báo tới ${created.delivered} người dùng`, 'success');
      })).finally(syncSend);
    },
  },
  h('div.card-title', 'Gửi thông báo tới người dùng'),
  field('Tiêu đề thông báo', title),
  field('Nội dung gửi tới người dùng', message),
  h('div.row', { style: { justifyContent: 'flex-end' } }, sendBtn));

  const exportBtn = h('button.btn.outline', { style: { color: 'var(--forest)' } }, icon('download', 16), 'Xuất CSV');
  exportBtn.onclick = () => withBusy(exportBtn, () => attempt(async () => {
    const file = await ctx.track(admin.exportReport(period));
    toast(`Đã xuất ${file.filename}`, 'success');
    modal((close) => [
      h('h3.modal-title', file.filename),
      h('pre.code', file.content),
      h('div.modal-actions',
        h('button.btn.ghost', { onclick: close }, 'Đóng'),
        h('button.btn.primary', { onclick: () => downloadText(file.filename, file.content) }, icon('download', 16), 'Tải CSV')),
    ], { wide: true });
  }));

  mount(ctx.body,
    sectionHead('Báo cáo & thông báo', 'Phân tích chi tiêu nhóm thực phẩm & gửi thông báo', exportBtn),
    periodChips,
    reportBox,
    sendForm,
    historyBox);
  drawChips();

  const [report, ret, notif] = await ctx.track(Promise.all([admin.costReport(period), admin.retention(), admin.notifications()]));
  retention = ret;
  notifications = notif.items;
  drawReport(report);
  drawHistory();
}
