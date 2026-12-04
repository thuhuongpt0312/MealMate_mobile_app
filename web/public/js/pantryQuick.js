// Ô nhập nhanh tủ bếp bằng 1 dòng chữ ("trứng 10, 4 quả cà chua, 3 lạng thịt") – dùng ở Trang chủ và Tủ bếp.
// Không cần chọn tên, số lượng, đơn vị, hạn dùng từng món: server tự nhận ra nguyên liệu và tính hạn dùng.
import { me } from './api.js';
import { toast, withBusy } from './ui.js';
import { formatQuantity, h, icon, mount } from './util.js';

/** "hết hạn hôm nay" / "hết hạn mai" / "còn 3 ngày" / "đã quá hạn" */
export function expiryText(daysLeft) {
  if (daysLeft === null || daysLeft === undefined) return '';
  if (daysLeft < 0) return 'đã quá hạn';
  if (daysLeft === 0) return 'hết hạn hôm nay';
  if (daysLeft === 1) return 'hết hạn mai';
  return `còn ${daysLeft} ngày`;
}

export function pantryQuickAdd({ onAdded, autofocus = false } = {}) {
  const input = h('input.input', {
    placeholder: 'trứng 10, 4 quả cà chua, 3 lạng thịt, 1 bó rau muống…',
    autocomplete: 'off',
    enterkeyhint: 'done',
    'aria-label': 'Nhập nhanh đồ đang có trong tủ',
    autofocus,
  });
  const submit = h('button.btn.primary', { type: 'submit' }, icon('plus', 18), 'Thêm');
  const result = h('div.quick-add-result', { 'aria-live': 'polite' });

  const onSubmit = (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }
    withBusy(submit, async () => {
      try {
        const { added, unknown } = await me.quickPantry(text);
        mount(result,
          added.length > 0 && h('p.small', h('strong.green', 'Đã thêm: '),
            added.map((a) => `${a.name} ${formatQuantity(a.amount, a.unit)}${a.guessed ? ' (ước lượng)' : ''}`).join(', ')),
          unknown.length > 0 && h('p.small.orange', `Chưa nhận ra: ${unknown.map((u) => `“${u}”`).join(', ')}. Sửa lại tên hoặc thêm tay trong Tủ bếp.`));
        // Giữ lại phần chưa hiểu trong ô để người dùng sửa luôn
        input.value = unknown.join(', ');
        if (added.length) {
          toast(`Đã cất ${added.length} món vào tủ bếp`, 'success');
          onAdded?.(added);
        }
      } catch (err) {
        if (err.status !== 401) toast(err.message, 'error');
      }
    });
  };

  return h('form.quick-add', { onsubmit: onSubmit },
    h('div.quick-add-row', input, submit),
    result);
}
