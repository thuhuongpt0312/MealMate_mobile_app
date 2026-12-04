// Admin · Kho nguyên liệu chuẩn
import { admin } from '../api.js';
import { searchBox, sectionHead } from '../pages/admin.js';
import { loadMoreBar } from '../pages/admin.js';
import { attempt, badge, chip, confirmDialog, field, modal, toast, withBusy } from '../ui.js';
import { FOOD_GROUPS, formatVnd, h, icon, mount } from '../util.js';

const filters = { q: '', group: null };

export default async function ingredientsSection(ctx) {
  const count = h('span');
  const list = h('div');
  const chipRow = h('div.chips');

  const PAGE_SIZE = 30;
  let loaded = [];
  let total = 0;
  const fetchPage = (page) => ctx.track(admin.ingredients({ q: filters.q, group: filters.group, limit: PAGE_SIZE, page }));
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
    if (!items.length) return mount(list, h('p.muted', { style: { padding: '24px 0', textAlign: 'center' } }, 'Không có nguyên liệu nào khớp với bộ lọc.'));
    mount(list, h('div.grid-auto', items.map((ing) => h('div.card.row.top',
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div.row.wrap', { style: { gap: '8px' } }, h('strong', ing.name), badge(FOOD_GROUPS[ing.group] ?? ing.group, 'mint')),
        h('div.muted.small', { style: { marginTop: '4px' } }, `Ngăn mát: ${ing.shelfLifeFridgeDays} ngày • Ngăn đông: ${ing.shelfLifeFreezerDays} ngày`
          + (ing.buyStep ? ` • Mua theo ${ing.buyStep} ${ing.unit}` : '')),
        h('div.muted.small', ing.nutrition
          ? `${ing.nutrition.kcal} kcal • ${ing.nutrition.protein} g đạm / ${ing.nutrition.per} ${ing.unit}`
          : 'Chưa có dữ liệu dinh dưỡng',
        ing.staple ? ' • Gia vị cơ bản' : '', ing.buyFresh ? ' • Mua trong ngày' : ''),
        h('div.bold', { style: { color: 'var(--forest-mid)', marginTop: '4px' } }, `${formatVnd(ing.unitPrice)} / ${ing.unit}`)),
      h('button.icon-btn.plain', { title: 'Sửa', 'aria-label': 'Sửa nguyên liệu', style: { color: 'var(--forest-mid)' }, onclick: () => openEditor(ing) }, icon('edit', 18)),
      h('button.icon-btn.plain.danger', {
        title: 'Xóa',
        'aria-label': 'Xóa nguyên liệu',
        onclick: async () => {
          if (!(await confirmDialog({ title: 'Xóa nguyên liệu?', message: `Xóa "${ing.name}" khỏi danh mục nguyên liệu chuẩn?`, confirmText: 'Xóa', danger: true }))) return;
          await attempt(async () => {
            await ctx.track(admin.deleteIngredient(ing.id));
            toast('Đã xóa nguyên liệu', 'success');
            await load();
          });
        },
      }, icon('trash', 18))))), loadMoreBar(items.length, total, loadMore));
  }
  const reload = () => { loaded = []; return attempt(load); };

  const drawChips = () => mount(chipRow,
    chip('Tất cả nhóm', !filters.group, () => { filters.group = null; drawChips(); reload(); }),
    Object.entries(FOOD_GROUPS).map(([k, v]) => chip(v, filters.group === k, () => { filters.group = filters.group === k ? null : k; drawChips(); reload(); })));

  function openEditor(ing) {
    const editing = Boolean(ing);
    const form = {
      name: ing?.name ?? '',
      unit: ing?.unit ?? 'g',
      unitPrice: String(ing?.unitPrice ?? 100),
      group: ing?.group ?? 'PROTEIN',
      fridge: String(ing?.shelfLifeFridgeDays ?? 5),
      freezer: String(ing?.shelfLifeFreezerDays ?? 30),
      buyStep: String(ing?.buyStep ?? 0),
      per: String(ing?.nutrition?.per ?? (['g', 'ml'].includes(ing?.unit ?? 'g') ? 100 : 1)),
      kcal: String(ing?.nutrition?.kcal ?? ''),
      protein: String(ing?.nutrition?.protein ?? ''),
      carb: String(ing?.nutrition?.carb ?? ''),
      fat: String(ing?.nutrition?.fat ?? ''),
    };
    const decimal = (v) => Number(String(v).replace(',', '.'));
    modal((close) => {
      const bind = (key, numeric = false) => h('input', {
        value: form[key],
        ...(numeric && { inputmode: 'numeric' }),
        oninput: (e) => {
          if (numeric) e.target.value = e.target.value.replace(/\D/g, '');
          form[key] = e.target.value;
        },
      });
      const groupChips = h('div.chips');
      const drawGroups = () => mount(groupChips, Object.entries(FOOD_GROUPS).map(([k, v]) => chip(v, form.group === k, () => { form.group = k; drawGroups(); })));
      drawGroups();
      const error = h('p.form-error.hidden');
      const fail = (msg) => { error.textContent = msg; error.classList.remove('hidden'); };
      const submit = h('button.btn.primary', { type: 'submit' }, 'Lưu');

      return h('form.stack', {
        onsubmit: (e) => {
          e.preventDefault();
          const body = {
            name: form.name.trim(),
            unit: form.unit.trim(),
            group: form.group,
            unitPrice: Number(form.unitPrice) || 0,
            shelfLifeFridgeDays: Number(form.fridge) || 0,
            shelfLifeFreezerDays: Number(form.freezer) || 0,
            buyStep: decimal(form.buyStep) || 0,
          };
          const nutritionFields = [form.kcal, form.protein, form.carb, form.fat];
          if (nutritionFields.every((v) => String(v).trim() !== '')) {
            body.nutrition = { per: decimal(form.per) || 1, kcal: decimal(form.kcal), protein: decimal(form.protein), carb: decimal(form.carb), fat: decimal(form.fat) };
            if (Object.values(body.nutrition).some((v) => !Number.isFinite(v) || v < 0)) return fail('Dinh dưỡng phải là số không âm');
          } else if (nutritionFields.some((v) => String(v).trim() !== '')) {
            return fail('Nhập đủ 4 chỉ số dinh dưỡng (kcal, đạm, tinh bột, béo) hoặc để trống cả 4');
          }
          if (!body.name || !body.unit) return fail('Vui lòng nhập đầy đủ tên và đơn vị');
          if (body.unitPrice <= 0) return fail('Đơn giá phải lớn hơn 0');
          withBusy(submit, async () => {
            try {
              if (editing) await ctx.track(admin.updateIngredient(ing.id, body));
              else await ctx.track(admin.createIngredient(body));
              toast(editing ? `Đã cập nhật "${body.name}"` : `Đã thêm "${body.name}"`, 'success');
              close();
              await attempt(load);
            } catch (err) {
              fail(err.message || 'Không thể lưu nguyên liệu');
            }
          });
        },
      },
      h('h3.modal-title', editing ? 'Cập nhật giá, quy cách & dinh dưỡng' : 'Thêm nguyên liệu chuẩn'),
      field('Tên nguyên liệu *', bind('name')),
      h('div.grid-2', field('Đơn vị (g, quả, bó)', bind('unit')), field('Đơn giá (VNĐ)', bind('unitPrice', true))),
      h('div.field', h('span.field-label', 'Nhóm thực phẩm'), groupChips),
      h('div.grid-2', field('Ngăn mát (ngày)', bind('fridge', true)), field('Ngăn đông (ngày)', bind('freezer', true))),
      field('Quy cách mua (lượng nhỏ nhất bán ngoài chợ, 0 = mua lẻ đúng lượng)', bind('buyStep'), 'VD: thịt 100 (g/lạng), gạo 1000 (g), nước mắm 500 (ml)'),
      h('strong', 'Dinh dưỡng'),
      h('div.grid-3', { style: { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' } },
        field(`Cho (${form.unit})`, bind('per')), field('kcal', bind('kcal')), field('Đạm (g)', bind('protein')), field('Tinh bột (g)', bind('carb')), field('Béo (g)', bind('fat'))),
      error,
      h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Hủy'), submit));
    });
  }

  mount(ctx.body,
    sectionHead(h('span', 'Kho nguyên liệu (', count, ')'), 'Đơn giá tham chiếu thị trường & hạn bảo quản chuẩn',
      h('button.btn.primary', { onclick: () => openEditor(null) }, icon('plus', 18), 'Thêm mới')),
    searchBox('Tìm kiếm nguyên liệu...', filters.q, (v) => { filters.q = v; reload(); }),
    chipRow,
    list);
  drawChips();
  await load();
}
