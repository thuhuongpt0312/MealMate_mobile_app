// Quét hóa đơn / ảnh đồ vừa mua → màn xác nhận → cất vào tủ bếp.
// Dùng ở Trang chủ, Tủ bếp và Đi chợ. Ảnh được thu nhỏ trên máy trước khi gửi; server không lưu ảnh.
import { api, me } from './api.js';
import { modal, toast } from './ui.js';
import { formatAmount, formatDayMonth, formatQuantity, formatVnd, h, icon, mount, parseAmount, parseApiDate, todayApi } from './util.js';

const MAX_SIDE = 1600; // đủ nét để đọc chữ hóa đơn, ảnh gửi đi chỉ vài trăm KB
const KIND_LABEL = { receipt: 'Hóa đơn', order: 'Đơn hàng online', groceries: 'Ảnh đồ mua', other: 'Ảnh' };
const PURCHASE_KINDS = new Set(['groceries', 'receipt', 'order']);
const isUnsure = (item) => !item.confident || !item.ingredientId;

const MODE_HINT = {
  purchase: 'Cất vào tủ, ghi chi tiêu và tick danh sách đi chợ.',
  inventory: 'Chỉ cất vào tủ bếp, không ghi chi tiêu hay tick đi chợ.',
};

const readAsDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** Thu nhỏ ảnh về tối đa 1600px (JPEG). Trình duyệt không đọc được định dạng (ví dụ HEIC) thì gửi nguyên ảnh. */
async function prepareImage(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    if (file.size > 6 * 1024 * 1024) throw new Error('Ảnh quá lớn và trình duyệt không thu nhỏ được. Hãy chụp lại ở chế độ JPEG.');
    return readAsDataUrl(file);
  }
}

/** Màn xác nhận: bỏ dòng sai, chạm vào dòng để sửa lượng / hạn dùng, chọn Vừa mua hoặc Đang có sẵn rồi cất vào tủ. */
function reviewDraft(draft, { onDone }) {
  let mode = PURCHASE_KINDS.has(draft.kind) ? 'purchase' : 'inventory';
  const sorted = [...draft.items].sort((a, b) => Number(isUnsure(b)) - Number(isUnsure(a)));

  const rows = sorted.map((item) => {
    const keep = h('input.check', { type: 'checkbox', checked: true, 'aria-label': `Giữ ${item.name}` });
    const amount = h('input.input.sm.scan-amt', { inputmode: 'decimal', value: formatAmount(item.amount), 'aria-label': `Số lượng ${item.name}` });
    const unit = h('input.input.sm.scan-unit', { value: item.unit, 'aria-label': `Đơn vị ${item.name}`, maxlength: 20 });
    const expires = h('input.input.sm', { type: 'date', value: item.expiresOn ?? '', min: todayApi(), 'aria-label': `Hạn dùng ${item.name}` });
    const details = h('span.scan-details');
    const summary = h('button.scan-summary', { type: 'button', 'aria-expanded': 'false' }, h('strong', item.name), details);
    const clearExp = h('button.btn.ghost.sm.scan-clear-exp', { type: 'button', 'aria-label': `Bỏ hạn ${item.name}` }, 'Bỏ hạn');
    const showMeta = item.text !== item.name || item.isNew || !item.ingredientId;
    const edit = h('div.scan-edit.hidden',
      showMeta && h('div.scan-meta',
        item.text !== item.name && h('span.muted.tiny', item.text),
        item.isNew && h('span.badge.teal', 'Mới'),
        !item.ingredientId && h('span.badge.gray', 'Chưa nhận ra')),
      h('div.scan-fields', amount, unit, h('label.scan-exp', h('span.muted.tiny', 'Hạn'), expires), clearExp));
    const rowEl = h('div.scan-row', { class: isUnsure(item) ? 'unsure' : '' },
      h('div.scan-head', keep, summary),
      edit);

    const updateSummary = () => {
      const a = parseAmount(amount.value);
      const u = unit.value.trim();
      const qty = a !== null && a > 0 && u ? formatQuantity(a, u) : [amount.value.trim(), u].filter(Boolean).join(' ');
      const exp = expires.value ? parseApiDate(expires.value) : null;
      const parts = [qty, exp ? `hạn ${formatDayMonth(exp)}` : null, item.price ? formatVnd(item.price) : null].filter(Boolean);
      details.textContent = parts.length ? ` · ${parts.join(' · ')}` : '';
      clearExp.classList.toggle('hidden', !expires.value);
    };
    const setExpanded = (open) => {
      edit.classList.toggle('hidden', !open);
      rowEl.classList.toggle('expanded', open);
      summary.setAttribute('aria-expanded', String(open));
    };

    updateSummary();
    summary.addEventListener('click', () => setExpanded(edit.classList.contains('hidden')));
    clearExp.addEventListener('click', () => {
      expires.value = '';
      updateSummary();
    });
    for (const input of [amount, unit, expires]) {
      input.addEventListener('input', updateSummary);
      input.addEventListener('change', updateSummary);
    }

    return { item, keep, amount, unit, expires, rowEl, setExpanded };
  });

  modal((close) => {
    const error = h('p.form-error.hidden', { role: 'alert' });
    const submit = h('button.btn.primary', { type: 'button' });
    const purchaseBtn = h('button', { type: 'button' }, 'Vừa mua');
    const inventoryBtn = h('button', { type: 'button' }, 'Đang có sẵn');
    const modeHint = h('p.muted.tiny');

    const updateMode = () => {
      purchaseBtn.classList.toggle('active', mode === 'purchase');
      inventoryBtn.classList.toggle('active', mode === 'inventory');
      purchaseBtn.setAttribute('aria-pressed', String(mode === 'purchase'));
      inventoryBtn.setAttribute('aria-pressed', String(mode === 'inventory'));
      modeHint.textContent = MODE_HINT[mode];
    };
    purchaseBtn.addEventListener('click', () => { mode = 'purchase'; updateMode(); });
    inventoryBtn.addEventListener('click', () => { mode = 'inventory'; updateMode(); });
    updateMode();

    const count = () => rows.filter((r) => r.keep.checked).length;
    const updateSubmit = () => {
      const n = count();
      submit.disabled = n === 0;
      mount(submit, icon('fridge', 18), n ? `Cất ${n} món vào tủ` : 'Chọn ít nhất 1 món');
    };
    rows.forEach((r) => r.keep.addEventListener('change', () => {
      r.rowEl.classList.toggle('off', !r.keep.checked);
      updateSubmit();
    }));
    updateSubmit();

    submit.addEventListener('click', async () => {
      const items = [];
      for (const r of rows) {
        if (!r.keep.checked) continue;
        const amount = parseAmount(r.amount.value);
        if (amount === null || amount <= 0) {
          r.setExpanded(true);
          error.textContent = `Số lượng của "${r.item.name}" phải lớn hơn 0`;
          error.classList.remove('hidden');
          r.amount.focus();
          return;
        }
        const unit = r.unit.value.trim();
        if (!unit) {
          r.setExpanded(true);
          error.textContent = `Nhập đơn vị cho "${r.item.name}"`;
          error.classList.remove('hidden');
          r.unit.focus();
          return;
        }
        items.push({ key: r.item.key, amount, unit, expiresOn: r.expires.value || null });
      }
      submit.disabled = true;
      try {
        const { added, ticked } = await api(`/me/pantry/scan/${encodeURIComponent(draft.id)}/commit`, {
          method: 'POST',
          body: { mode, items },
        });
        close();
        toast(
          `Đã cất ${added.length} món vào tủ` + (mode === 'purchase' && ticked ? `, tick ${ticked} món trong danh sách đi chợ` : ''),
          'success',
        );
        onDone?.(added);
      } catch (err) {
        submit.disabled = false;
        if (err.status !== 401) {
          error.textContent = err.message;
          error.classList.remove('hidden');
        }
      }
    });

    const total = draft.total ?? draft.items.reduce((s, i) => s + (i.price ?? 0), 0);
    const unsure = draft.items.filter(isUnsure).length;
    return h('div.stack',
      h('div',
        h('h3.modal-title', `${KIND_LABEL[draft.kind] ?? 'Ảnh'}${draft.store ? ` · ${draft.store}` : ''}`),
        h('p.muted.small', [draft.date, total ? `Tổng ${formatVnd(total)}` : null, `${draft.items.length} món ăn được`].filter(Boolean).join(' · '))),
      h('div.stack.tight',
        h('div.segmented', { role: 'group', 'aria-label': 'Loại đồ quét' }, purchaseBtn, inventoryBtn),
        modeHint),
      unsure > 0 && h('p.small.orange', `${unsure} dòng chưa chắc (tô vàng ở trên). Chạm vào dòng để sửa nếu cần.`),
      draft.items.length === 0
        ? h('p.muted', 'Không thấy món ăn nào trong ảnh. Hãy chụp rõ hơn, đủ sáng và thẳng hóa đơn.')
        : h('div.scan-list', rows.map((r) => r.rowEl)),
      draft.skipped.length > 0 && h('p.muted.small', `Đã bỏ qua: ${draft.skipped.map((s) => s.text).join(', ')}`),
      error,
      h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Hủy'), submit));
  }, { wide: true });
}

/** Mở camera / thư viện ảnh, đọc ảnh, hiện màn xác nhận. */
export function startScan({ onDone } = {}) {
  const input = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: { display: 'none' } });
  document.body.append(input);
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    const waiting = modal(h('div.stack', { style: { alignItems: 'center', textAlign: 'center', padding: '12px' } },
      h('div.spinner'),
      h('strong', 'Đang đọc ảnh…'),
      h('p.muted.small', 'Thường mất 5–15 giây. MealMate không lưu ảnh của bạn.')));
    try {
      const draft = await me.scanPantry(await prepareImage(file));
      waiting.close();
      reviewDraft(draft, { onDone });
    } catch (err) {
      waiting.close();
      if (err.status !== 401) toast(err.message || 'Không đọc được ảnh', 'error');
    }
  });
  input.click();
}

/** Nút "Quét hóa đơn / ảnh đồ mua". */
export function scanButton({ onDone, label = 'Quét hóa đơn / ảnh đồ mua', className = 'btn.primary' } = {}) {
  return h(`button.${className}`, { type: 'button', onclick: () => startScan({ onDone }) }, icon('camera', 18), label);
}
