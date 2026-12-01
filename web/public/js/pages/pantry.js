// S10 · Tủ bếp
import { me } from '../api.js';
import { asyncView, emptyView, field, headerBar, modal, showFormError, toast, withBusy } from '../ui.js';
import { formatQuantity, h, icon, mount, parseAmount } from '../util.js';

const SWATCHES = ['#DCC8B4', '#F7E4A8', '#E8B2A6', '#AFD6BE', '#F2BA8C', '#D8D2C5'];
const swatchOf = (name) => {
  let hash = 0;
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) | 0;
  return SWATCHES[Math.abs(hash) % SWATCHES.length];
};

export default function render(container) {
  const addBtn = h('button.icon-btn.hidden', { 'aria-label': 'Thêm nguyên liệu', title: 'Thêm nguyên liệu' }, icon('plus'));
  const body = h('div.stack');
  mount(container, headerBar('Tủ bếp', { subtitle: 'MealMate lên món từ nguyên liệu bạn có', actions: [addBtn] }), body);

  asyncView(body, () => me.pantry(), (data) => {
    const items = data.items;
    const list = h('div.stack');

    const draw = () => {
      mount(list,
        h('div.card.soft.row',
          h('span.green', icon('fridge', 24)),
          h('div', h('strong', 'Tiết kiệm hơn với tủ bếp'),
            h('p.muted.small', `${items.length} nguyên liệu sẽ được trừ khỏi danh sách mua sắm khi bạn tạo thực đơn mới.`))),
        items.length
          ? h('div.card', h('div.list', items.map((item) => h('div.list-row',
            h('span', { style: { width: '36px', height: '36px', borderRadius: '10px', background: swatchOf(item.name), flexShrink: 0 } }),
            h('span.grow', h('strong', item.name), h('span.muted', ` · ${formatQuantity(item.amount, item.unit)}`)),
            h('button.icon-btn.plain.danger', { 'aria-label': `Xóa ${item.name}`, title: 'Xóa', onclick: () => remove(item) }, icon('trash', 18))))))
          : emptyView({ title: 'Tủ bếp đang trống', message: 'Thêm nguyên liệu bạn đang có để tiết kiệm khi đi chợ.', iconName: 'fridge', action: { label: 'Thêm nguyên liệu', onClick: openAdd } }));
    };

    async function remove(item) {
      const index = items.indexOf(item);
      items.splice(index, 1);
      draw();
      try {
        await me.deletePantry(item.id);
      } catch (err) {
        items.splice(index, 0, item);
        draw();
        if (err.status !== 401) toast(err.message, 'error');
      }
    }

    function openAdd() {
      modal((close) => {
        const name = h('input', { placeholder: 'Ví dụ: Hành tím' });
        const amount = h('input', { inputmode: 'decimal', placeholder: '1' });
        const unit = h('input', { placeholder: 'g, kg, quả…' });
        const error = h('p.form-error.hidden');
        const submit = h('button.btn.primary', { type: 'submit' }, 'Thêm');
        const fail = (msg, target) => showFormError(error, msg, target);

        return h('form.stack', {
          onsubmit: (e) => {
            e.preventDefault();
            const n = name.value.trim();
            const a = parseAmount(amount.value);
            const u = unit.value.trim();
            if (!n) return fail('Nhập tên nguyên liệu', name);
            if (a === null || a <= 0) return fail('Số lượng phải lớn hơn 0', amount);
            if (!u) return fail('Nhập đơn vị (g, kg, quả, bó…)', unit);
            withBusy(submit, async () => {
              try {
                const saved = await me.addPantry({ name: n, amount: a, unit: u });
                // Trùng tên + đơn vị thì server cộng dồn vào dòng cũ → tải lại danh sách cho khớp
                items.splice(0, items.length, ...(await me.pantry()).items);
                draw();
                close();
                toast(saved.merged
                  ? `Đã cộng thêm vào "${saved.name}" (giờ có ${formatQuantity(saved.amount, saved.unit)})`
                  : `Đã thêm "${n}" vào tủ bếp`, 'success');
              } catch (err) {
                fail(err.message);
              }
            });
          },
        },
        h('h3.modal-title', 'Thêm vào tủ bếp'),
        field('Tên nguyên liệu', name),
        h('div.grid-2', field('Số lượng', amount), field('Đơn vị', unit)),
        error,
        h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Hủy'), submit));
      });
    }

    addBtn.onclick = openAdd;
    addBtn.classList.remove('hidden');
    draw();
    return list;
  }, { loadingText: 'Đang tải tủ bếp…' });
}
