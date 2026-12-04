// S10 · Tủ bếp
import { ingredients as ingredientsApi, me } from '../api.js';
import { pantryQuickAdd } from '../pantryQuick.js';
import { startScan } from '../scan.js';
import { asyncView, emptyView, field, headerBar, modal, showFormError, toast, withBusy } from '../ui.js';
import { formatDayMonth, formatQuantity, h, icon, mount, parseAmount, parseApiDate, todayApi } from '../util.js';

/** Danh mục nguyên liệu chuẩn (tải 1 lần) để gợi ý tên + đơn vị khi nhập. */
let catalogPromise = null;
const loadCatalog = () => (catalogPromise ??= ingredientsApi().then((r) => r.items).catch(() => []));

function expiryBadge(item) {
  if (item.daysLeft === null || item.daysLeft === undefined) return null;
  const date = parseApiDate(item.expiresOn);
  const when = date ? formatDayMonth(date) : item.expiresOn;
  if (item.status === 'expired') return h('span.badge.red', `Quá hạn ${when}`);
  if (item.daysLeft === 0) return h('span.badge.orange', 'Hết hạn hôm nay');
  if (item.status === 'soon') return h('span.badge.orange', `Còn ${item.daysLeft} ngày`);
  return h('span.muted.small', `HSD ${when}`);
}

const SWATCHES = ['#DCC8B4', '#F7E4A8', '#E8B2A6', '#AFD6BE', '#F2BA8C', '#D8D2C5'];
const swatchOf = (name) => {
  let hash = 0;
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)) | 0;
  return SWATCHES[Math.abs(hash) % SWATCHES.length];
};

export default function render(container) {
  const addBtn = h('button.icon-btn.hidden', { 'aria-label': 'Thêm nguyên liệu', title: 'Thêm nguyên liệu' }, icon('plus'));
  const scanBtn = h('button.icon-btn.hidden', { 'aria-label': 'Quét hóa đơn / ảnh đồ mua', title: 'Quét hóa đơn / ảnh đồ mua' }, icon('camera'));
  const body = h('div.stack');
  mount(container, headerBar('Tủ bếp', { subtitle: 'MealMate lên món từ nguyên liệu bạn có', actions: [scanBtn, addBtn] }), body);

  asyncView(body, () => me.pantry(), (data) => {
    const items = data.items;
    const list = h('div.stack');

    const reload = async () => {
      items.splice(0, items.length, ...(await me.pantry()).items);
      draw();
    };
    const draw = () => {
      const soon = items.filter((i) => i.status === 'soon' || i.status === 'expired').length;
      mount(list,
        h('div.card.soft.row',
          h('span.green', icon('fridge', 24)),
          h('div', h('strong', 'MealMate nấu từ đồ bạn đang có'),
            h('p.muted.small', `${items.length} nguyên liệu được trừ khỏi danh sách đi chợ khi tạo thực đơn; đồ sắp hết hạn được ưu tiên dùng trước. `
              + 'Đồ tick "đã mua" tự vào tủ, bấm "Đã nấu" ở thực đơn thì tự trừ. Đi chợ về bấm biểu tượng máy ảnh để quét hóa đơn.'))),
        soon > 0 && h('div.card.row', { style: { background: 'var(--orange-soft)', borderColor: 'transparent' } },
          h('span.orange', icon('bell', 20)),
          h('span.small', `${soon} nguyên liệu sắp hết hạn hoặc đã quá hạn. Trang chủ sẽ gợi ý món dùng chúng trước.`)),
        items.length
          ? h('div.card', h('div.list', items.map((item) => h('div.list-row',
            h('span', { style: { width: '36px', height: '36px', borderRadius: '10px', background: swatchOf(item.name), flexShrink: 0 } }),
            h('span.grow',
              h('strong', item.name), h('span.muted', ` · ${formatQuantity(item.amount, item.unit)}`),
              h('div', { style: { marginTop: '2px' } }, expiryBadge(item), !item.ingredientId && h('span.muted.small', ' · chưa khớp nguyên liệu chuẩn, MealMate chưa dùng được'))),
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
        const name = h('input', { placeholder: 'Ví dụ: Thịt heo, Trứng, Gạo', list: 'catalog-names', autocomplete: 'off' });
        const amount = h('input', { inputmode: 'decimal', placeholder: '1' });
        const unit = h('input', { placeholder: 'g, kg, quả…' });
        const expires = h('input', { type: 'date', min: todayApi() });
        const datalist = h('datalist', { id: 'catalog-names' });
        loadCatalog().then((catalog) => {
          mount(datalist, catalog.filter((c) => !c.staple).map((c) => h('option', { value: c.name })));
          name.addEventListener('change', () => {
            const match = catalog.find((c) => c.name.toLowerCase() === name.value.trim().toLowerCase());
            if (match && !unit.value.trim()) unit.value = match.unit;
          });
        });
        const error = h('p.form-error.hidden');
        const submit = h('button.btn.primary', { type: 'submit' }, 'Thêm');
        const fail = (msg, target) => showFormError(error, msg, target);

        return h('div.stack',
          h('h3.modal-title', 'Thêm vào tủ bếp'),
          // Nhập nhiều món một lần bằng 1 dòng chữ (không phải điền từng ô)
          h('div.stack.tight',
            h('span.small.muted', 'Nhập nhanh nhiều món (lạng, ký, bìa, vỉ… đều hiểu):'),
            pantryQuickAdd({ onAdded: () => reload().catch(() => {}) })),
          h('div.small.muted', { style: { textAlign: 'center' } }, 'hoặc thêm từng món'),
          h('form.stack', {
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
                  const saved = await me.addPantry({ name: n, amount: a, unit: u, ...(expires.value && { expiresOn: expires.value }) });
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
          field('Tên nguyên liệu', name),
          h('div.grid-2', field('Số lượng', amount), field('Đơn vị', unit)),
          field('Hạn dùng', expires, 'Bỏ trống: MealMate tự tính theo loại thực phẩm (thịt cá 2–3 ngày, rau 3–5 ngày…)'),
          datalist,
          error,
          h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Đóng'), submit)));
      });
    }

    addBtn.onclick = openAdd;
    addBtn.classList.remove('hidden');
    scanBtn.onclick = () => startScan({ onDone: () => reload().catch(() => {}) });
    scanBtn.classList.remove('hidden');
    draw();
    return list;
  }, { loadingText: 'Đang tải tủ bếp…' });
}
