// Quét hóa đơn / ảnh đồ vừa mua → màn xác nhận → cất vào tủ bếp.
// Dùng ở Trang chủ, Tủ bếp và Đi chợ. Ảnh được thu nhỏ trên máy trước khi gửi; server không lưu ảnh.
import { me } from './api.js';
import { modal, toast } from './ui.js';
import { formatVnd, h, icon, mount, parseAmount, todayApi } from './util.js';

const MAX_SIDE = 1600; // đủ nét để đọc chữ hóa đơn, ảnh gửi đi chỉ vài trăm KB
const KIND_LABEL = { receipt: 'Hóa đơn', order: 'Đơn hàng online', groceries: 'Ảnh đồ mua', other: 'Ảnh' };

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

/** Màn xác nhận: bỏ dòng sai, sửa lượng / hạn dùng, rồi cất vào tủ. */
function reviewDraft(draft, { onDone }) {
  const rows = draft.items.map((item) => ({
    item,
    keep: h('input.check', { type: 'checkbox', checked: true, 'aria-label': `Giữ ${item.name}` }),
    amount: h('input.input.sm', { inputmode: 'decimal', value: String(item.amount).replace('.', ','), 'aria-label': `Số lượng ${item.name}` }),
    unit: h('input.input.sm', { value: item.unit, 'aria-label': `Đơn vị ${item.name}`, maxlength: 20 }),
    expires: h('input.input.sm', { type: 'date', value: item.expiresOn ?? '', min: todayApi(), 'aria-label': `Hạn dùng ${item.name}` }),
  }));

  modal((close) => {
    const error = h('p.form-error.hidden', { role: 'alert' });
    const submit = h('button.btn.primary', { type: 'button' });
    const count = () => rows.filter((r) => r.keep.checked).length;
    const updateSubmit = () => {
      const n = count();
      submit.disabled = n === 0;
      mount(submit, icon('fridge', 18), n ? `Cất ${n} món vào tủ` : 'Chọn ít nhất 1 món');
    };
    rows.forEach((r) => r.keep.addEventListener('change', () => {
      r.keep.closest('.scan-row').classList.toggle('off', !r.keep.checked);
      updateSubmit();
    }));
    updateSubmit();

    submit.addEventListener('click', async () => {
      const items = [];
      for (const r of rows) {
        if (!r.keep.checked) continue;
        const amount = parseAmount(r.amount.value);
        if (amount === null || amount <= 0) {
          error.textContent = `Số lượng của "${r.item.name}" phải lớn hơn 0`;
          error.classList.remove('hidden');
          r.amount.focus();
          return;
        }
        const unit = r.unit.value.trim();
        if (!unit) {
          error.textContent = `Nhập đơn vị cho "${r.item.name}"`;
          error.classList.remove('hidden');
          r.unit.focus();
          return;
        }
        items.push({ key: r.item.key, amount, unit, expiresOn: r.expires.value || null });
      }
      submit.disabled = true;
      try {
        const { added, ticked } = await me.commitScan(draft.id, items);
        close();
        toast(`Đã cất ${added.length} món vào tủ` + (ticked ? `, tick ${ticked} món trong danh sách đi chợ` : ''), 'success');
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
    const unsure = draft.items.filter((i) => !i.confident || !i.ingredientId).length;
    return h('div.stack',
      h('div',
        h('h3.modal-title', `${KIND_LABEL[draft.kind] ?? 'Ảnh'}${draft.store ? ` · ${draft.store}` : ''}`),
        h('p.muted.small', [draft.date, total ? `Tổng ${formatVnd(total)}` : null, `${draft.items.length} món ăn được`].filter(Boolean).join(' · '))),
      unsure > 0 && h('p.small.orange', `${unsure} dòng MealMate không chắc (tô vàng). Kiểm tra lại trước khi cất.`),
      draft.items.length === 0
        ? h('p.muted', 'Không thấy món ăn nào trong ảnh. Hãy chụp rõ hơn, đủ sáng và thẳng hóa đơn.')
        : h('div.scan-list', rows.map((r) => h('div.scan-row', { class: !r.item.confident || !r.item.ingredientId ? 'unsure' : '' },
          r.keep,
          h('div.scan-main',
            h('div.scan-name',
              h('strong', r.item.name),
              r.item.isNew && h('span.badge.teal', 'Mới'),
              !r.item.ingredientId && h('span.badge.gray', 'Chưa nhận ra')),
            h('div.muted.tiny', r.item.text, r.item.price ? ` · ${formatVnd(r.item.price)}` : ''),
            h('div.scan-fields', r.amount, r.unit, h('label.scan-exp', h('span.muted.tiny', 'Hạn'), r.expires)))))),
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
