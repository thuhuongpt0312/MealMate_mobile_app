// Admin · Cài đặt hệ thống & nhật ký thao tác
import { admin } from '../api.js';
import { sectionHead } from '../pages/admin.js';
import { attempt, chip, field, toast, toggle, withBusy } from '../ui.js';
import { formatDateTime, h, icon, mount } from '../util.js';

const AI_PROVIDERS = [['mock', 'Thuật toán nội bộ'], ['gemini', 'Google Gemini'], ['openai', 'OpenAI']];
let supportedProviders = ['mock'];
const ACTION_LABELS = {
  CREATE_RECIPE: 'Thêm món mới',
  UPDATE_RECIPE: 'Cập nhật món',
  CHANGE_RECIPE_STATUS: 'Đổi trạng thái món',
  DELETE_RECIPE: 'Xóa món ăn',
  CREATE_INGREDIENT: 'Thêm nguyên liệu',
  UPDATE_INGREDIENT: 'Sửa nguyên liệu',
  DELETE_INGREDIENT: 'Xóa nguyên liệu',
  LOCK_USER: 'Khóa tài khoản',
  UNLOCK_USER: 'Mở khóa tài khoản',
  UPDATE_USER_ROLE: 'Phân quyền tài khoản',
  SEND_NOTIFICATION: 'Gửi thông báo',
  UPDATE_SETTINGS: 'Lưu cài đặt hệ thống',
  EXPORT_REPORT: 'Xuất báo cáo CSV',
};

export default async function settingsSection(ctx) {
  const [settings, logs] = await ctx.track(Promise.all([admin.settings(), admin.auditLogs({ limit: 50 })]));
  const formBox = h('div');
  const logBox = h('div.stack');

  const drawLogs = (data) => mount(logBox,
    h('h3.row', { style: { color: 'var(--forest)', gap: '8px' } }, icon('history', 20), `Nhật ký thao tác quản trị (${data.total})`),
    data.items.length
      ? data.items.map((log) => h('div.card.stack.tight',
        h('div.row.between.top', h('strong', { style: { color: 'var(--forest)' } }, ACTION_LABELS[log.action] ?? log.action), h('span.tiny.muted', formatDateTime(log.createdAt))),
        h('div.small', `Đối tượng: ${log.target}${log.detail ? ` • ${log.detail}` : ''}`),
        h('div.tiny.muted', `Thực hiện bởi: ${log.adminEmail}`)))
      : h('p.muted', 'Chưa có thao tác quản trị nào.'));

  const drawForm = (s) => {
    if (Array.isArray(s.supportedAiProviders)) supportedProviders = s.supportedAiProviders;
    const form = {
      budget: String(s.defaultWeeklyBudget),
      maxServings: String(s.maxServings),
      warningDays: s.warningDays,
      aiProvider: s.aiProvider,
      autoDeduplicate: s.autoDeduplicate,
      maintenanceMode: s.maintenanceMode,
    };
    const digits = (key) => h('input', { inputmode: 'numeric', value: form[key], oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); form[key] = e.target.value; } });
    const warnLabel = h('span.field-label');
    const syncWarn = () => { warnLabel.textContent = `Ngưỡng cảnh báo nguyên liệu sắp hết hạn: ${form.warningDays} ngày (chưa áp dụng – tủ bếp chưa lưu hạn dùng)`; };
    syncWarn();
    const aiChips = h('div.chips');
    const drawAi = () => mount(aiChips, AI_PROVIDERS.map(([k, label]) => chip(supportedProviders.includes(k) ? label : `${label} (chưa hỗ trợ)`, form.aiProvider === k, () => { form.aiProvider = k; drawAi(); })));
    drawAi();

    const switchRow = (key, title, sub) => h('div.row.between',
      h('div', h('strong', title), h('div.muted.small', sub)),
      toggle(form[key], (v) => { form[key] = v; }, title));

    const save = h('button.btn.primary.block', { type: 'submit' }, icon('check', 18), 'Lưu cài đặt lên máy chủ');
    mount(formBox, h('form.card.stack', {
      onsubmit: (e) => {
        e.preventDefault();
        const body = {
          defaultWeeklyBudget: form.budget ? Math.max(50_000, Number(form.budget)) : 700_000,
          maxServings: form.maxServings ? Math.min(30, Math.max(1, Number(form.maxServings))) : 10,
          warningDays: Math.min(7, Math.max(1, form.warningDays)),
          autoDeduplicate: form.autoDeduplicate,
          aiProvider: form.aiProvider,
          maintenanceMode: form.maintenanceMode,
        };
        withBusy(save, () => attempt(async () => {
          const saved = await ctx.track(admin.saveSettings(body));
          toast('Đã lưu cài đặt hệ thống lên máy chủ', 'success');
          drawForm(saved);
          drawLogs(await ctx.track(admin.auditLogs({ limit: 50 })));
        }));
      },
    },
    h('div.card-title', 'Tham số hệ thống'),
    h('div.grid-2', field('Ngân sách tuần mặc định (VNĐ)', digits('budget'), 'Áp dụng cho tài khoản mới'), field('Số người tối đa mỗi thực đơn', digits('maxServings'), '1–30')),
    h('label.field', warnLabel, h('input', { type: 'range', min: 1, max: 7, step: 1, value: form.warningDays, oninput: (e) => { form.warningDays = Number(e.target.value); syncWarn(); } })),
    h('div.field', h('span.field-label', 'Bộ tạo thực đơn'), aiChips,
      !supportedProviders.includes(form.aiProvider) && h('span.field-hint', 'Provider này mới chỉ được lưu cấu hình; thực đơn vẫn tạo bằng thuật toán nội bộ.')),
    h('hr.divider', { style: { margin: '4px 0' } }),
    switchRow('autoDeduplicate', 'Tự động khấu trừ nguyên liệu tủ bếp', 'Trừ lượng nguyên liệu đang có sẵn khỏi danh sách đi chợ'),
    switchRow('maintenanceMode', 'Chế độ bảo trì hệ thống', 'Tạm ngưng tạo thực đơn mới (người dùng sẽ thấy thông báo bảo trì)'),
    save));
  };

  mount(ctx.body,
    sectionHead('Cài đặt hệ thống & nhật ký', 'Cấu hình tham số mặc định trên máy chủ & theo dõi lịch sử thao tác Admin'),
    h('div.grid-2.collapse', { style: { alignItems: 'start', gap: '18px' } }, formBox, logBox));
  drawForm(settings);
  drawLogs(logs);
}
