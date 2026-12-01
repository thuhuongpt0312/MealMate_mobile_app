// Admin · Quản lý công thức món ăn
import { admin } from '../api.js';
import { loadMoreBar, searchBox, sectionHead, STATUS_LABELS, STATUS_TONES } from '../pages/admin.js';
import { attempt, badge, chip, confirmDialog, field, modal, showFormError, toast, withBusy } from '../ui.js';
import { FOOD_GROUPS, formatVnd, h, icon, mealImage, MEAL_SLOTS, mount, parseAmount } from '../util.js';

const filters = { q: '', slot: null, status: null };

export default async function recipesSection(ctx) {
  const count = h('span');
  const list = h('div.stack');

  const PAGE_SIZE = 30;
  let loaded = [];
  let total = 0;
  const fetchPage = (page) => ctx.track(admin.recipes({ q: filters.q, slot: filters.slot, status: filters.status, limit: PAGE_SIZE, page }));
  /** Tải lại từ trang 1 (giữ số mục đang xem nếu đã bấm "Tải thêm"). */
  const load = async () => {
    const pages = Math.max(1, Math.ceil(loaded.length / PAGE_SIZE));
    const results = await Promise.all(Array.from({ length: pages }, (_, i) => fetchPage(i + 1)));
    loaded = results.flatMap((r) => r.items);
    total = results[0].total;
    count.textContent = total;
    drawList(loaded);
  };
  const loadMore = (btn) => withBusy(btn, () => attempt(async () => {
    const data = await fetchPage(Math.floor(loaded.length / PAGE_SIZE) + 1);
    loaded = [...loaded, ...data.items];
    total = data.total;
    drawList(loaded);
  }));
  const reload = () => { loaded = []; return attempt(load); };

  const drawChips = () => mount(chipRows,
    h('div.chips',
      chip('Mọi bữa', !filters.slot, () => { filters.slot = null; drawChips(); reload(); }),
      Object.entries(MEAL_SLOTS).map(([k, v]) => chip(v, filters.slot === k, () => { filters.slot = filters.slot === k ? null : k; drawChips(); reload(); }))),
    h('div.chips',
      chip('Mọi trạng thái', !filters.status, () => { filters.status = null; drawChips(); reload(); }),
      Object.entries(STATUS_LABELS).map(([k, v]) => chip(v, filters.status === k, () => { filters.status = filters.status === k ? null : k; drawChips(); reload(); }))));
  const chipRows = h('div.stack.tight');

  function drawList(items) {
    if (!items.length) return mount(list, h('p.muted', { style: { padding: '24px 0', textAlign: 'center' } }, 'Không có món ăn nào khớp với bộ lọc hiện tại.'));
    mount(list, h('div.grid-auto', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))' } }, items.map((r) => {
      const published = r.status === 'published';
      const toggleBtn = h('button.btn.outline.sm', { style: { color: published ? 'var(--gray)' : 'var(--forest)' } },
        icon(published ? 'eyeOff' : 'check', 16), published ? 'Ẩn món' : 'Duyệt hiển thị');
      toggleBtn.onclick = () => withBusy(toggleBtn, () => attempt(async () => {
        const updated = await ctx.track(admin.setRecipeStatus(r.id, published ? 'hidden' : 'published'));
        toast(`Đã chuyển "${updated.name}" sang ${STATUS_LABELS[updated.status]}`, 'success');
        await load();
      }));
      return h('div.card.stack',
        h('div.row.top',
          mealImage(r, 'thumb lg'),
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div.row.wrap', { style: { gap: '6px' } }, badge(MEAL_SLOTS[r.slot] ?? r.slot, 'teal'), badge(STATUS_LABELS[r.status] ?? r.status, STATUS_TONES[r.status] ?? 'gray')),
            h('div.bold', { style: { marginTop: '4px' } }, r.name),
            h('div.muted.small', `${r.minutes} phút • ${r.calories} kcal • ${r.ingredients.length} nguyên liệu`)),
          h('strong', { style: { color: 'var(--forest)', fontWeight: 800 } }, formatVnd(r.pricePerServing))),
        h('hr.divider', { style: { margin: 0 } }),
        h('div.row',
          toggleBtn,
          h('span.spacer'),
          h('button.icon-btn.plain', { title: 'Sửa món', 'aria-label': 'Sửa món', style: { color: 'var(--forest-mid)' }, onclick: () => openEditor(r) }, icon('edit', 18)),
          h('button.icon-btn.plain.danger', {
            title: 'Xóa món',
            'aria-label': 'Xóa món',
            onclick: async () => {
              const ok = await confirmDialog({ title: 'Xóa món ăn?', message: `Bạn có chắc muốn xóa vĩnh viễn món "${r.name}" (${r.id}) khỏi kho công thức?`, confirmText: 'Xóa món', danger: true });
              if (!ok) return;
              await attempt(async () => {
                await ctx.track(admin.deleteRecipe(r.id));
                toast('Đã xóa món ăn', 'success');
                await load();
              });
            },
          }, icon('trash', 18))));
    })), loadMoreBar(items.length, total, loadMore));
  }

  function openEditor(recipe) {
    const editing = Boolean(recipe);
    const form = {
      name: recipe?.name ?? '',
      id: '',
      slot: recipe?.slot ?? 'LUNCH',
      status: recipe?.status ?? 'draft',
      minutes: String(recipe?.minutes ?? 20),
      calories: String(recipe?.calories ?? 450),
      price: String(recipe?.pricePerServing ?? 35000),
      imageUrl: recipe?.imageUrl ?? '',
      ingredients: (recipe?.ingredients ?? [
        { name: 'Thịt nạc', amount: 120, unit: 'g', group: 'PROTEIN', unitPrice: 130 },
        { name: 'Rau cải xanh', amount: 1, unit: 'bó', group: 'VEGETABLES', unitPrice: 10000 },
      ]).map((i) => ({ ...i, amount: String(i.amount).replace('.', ','), unitPrice: String(i.unitPrice) })),
    };

    modal((close) => {
      const bind = (key, attrs = {}) => h('input', { value: form[key], oninput: (e) => (form[key] = e.target.value), ...attrs });
      const digits = (key) => bind(key, { inputmode: 'numeric', oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); form[key] = e.target.value; } });
      const slotChips = h('div.chips');
      const statusChips = h('div.chips');
      const drawChoice = () => {
        mount(slotChips, Object.entries(MEAL_SLOTS).map(([k, v]) => chip(v, form.slot === k, () => { form.slot = k; drawChoice(); })));
        mount(statusChips, Object.entries(STATUS_LABELS).map(([k, v]) => chip(v, form.status === k, () => { form.status = k; drawChoice(); })));
      };
      drawChoice();

      const rows = h('div.stack');
      const drawRows = () => mount(rows, form.ingredients.map((ing, idx) => {
        const groupChips = h('div.chips');
        const drawGroups = () => mount(groupChips, Object.entries(FOOD_GROUPS).map(([k, v]) => chip(v, ing.group === k, () => { ing.group = k; drawGroups(); })));
        drawGroups();
        const inp = (key, attrs = {}) => h('input.input', { value: ing[key], oninput: (e) => (ing[key] = e.target.value), ...attrs });
        return h('div.ing-row',
          h('div.row',
            h('div', { style: { flex: 1 } }, field('Tên nguyên liệu', inp('name'))),
            form.ingredients.length > 1 && h('button.icon-btn.plain.danger', {
              type: 'button', title: 'Xóa dòng', 'aria-label': 'Xóa dòng', style: { alignSelf: 'flex-end' },
              onclick: () => { form.ingredients.splice(idx, 1); drawRows(); },
            }, icon('close', 18))),
          h('div.grid-3', { style: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } },
            field('SL', inp('amount', { inputmode: 'decimal' })),
            field('Đơn vị', inp('unit')),
            field('Đơn giá', inp('unitPrice', { inputmode: 'numeric', oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); ing.unitPrice = e.target.value; } }))),
          groupChips);
      }));
      drawRows();

      const error = h('p.form-error.hidden');
      const fail = (msg) => { showFormError(error, msg); error.scrollIntoView({ block: 'nearest' }); };
      const submit = h('button.btn.primary', { type: 'submit' }, editing ? 'Lưu thay đổi' : 'Tạo món');

      const onSubmit = (e) => {
        e.preventDefault();
        error.classList.add('hidden');
        const minutes = Number(form.minutes) || 0;
        const calories = Number(form.calories) || 0;
        const price = Number(form.price) || 0;
        if (!form.name.trim()) return fail('Vui lòng nhập tên món ăn');
        if (minutes <= 0 || calories <= 0 || price <= 0) return fail('Thời gian, calo và giá phải lớn hơn 0');
        // Báo rõ dòng nguyên liệu nào sai thay vì bỏ qua im lặng
        const ingredients = [];
        for (const [index, i] of form.ingredients.entries()) {
          const row = `Dòng nguyên liệu ${index + 1}`;
          const amount = parseAmount(i.amount);
          if (!i.name.trim()) return fail(`${row}: thiếu tên nguyên liệu`);
          if (amount === null || amount <= 0) return fail(`${row}: số lượng phải lớn hơn 0`);
          if (!i.unit.trim()) return fail(`${row}: thiếu đơn vị`);
          if (i.unitPrice === '' || !(Number(i.unitPrice) > 0)) return fail(`${row}: đơn giá phải lớn hơn 0`);
          ingredients.push({ name: i.name.trim(), amount, unit: i.unit.trim(), group: i.group, unitPrice: Number(i.unitPrice) });
        }
        if (!ingredients.length) return fail('Cần ít nhất 1 nguyên liệu');

        const body = {
          name: form.name.trim(), slot: form.slot, minutes, pricePerServing: price, calories, ingredients,
          status: form.status, imageUrl: form.imageUrl.trim() || null,
        };
        withBusy(submit, async () => {
          try {
            if (editing) {
              await ctx.track(admin.updateRecipe(recipe.id, body));
              toast(`Đã cập nhật món "${body.name}"`, 'success');
            } else {
              // Gửi trạng thái ngay trong 1 request: lỗi thì chưa có gì được tạo, không lo tạo trùng
              await ctx.track(admin.createRecipe({ ...body, id: form.id.trim() || undefined }));
              toast(`Đã thêm món "${body.name}" (${STATUS_LABELS[body.status]})`, 'success');
            }
            close();
            await attempt(load);
          } catch (err) {
            fail(err.message || 'Không thể lưu món ăn');
          }
        });
      };

      return h('form.stack', { onsubmit: onSubmit },
        h('h3.modal-title', editing ? 'Chỉnh sửa món ăn' : 'Thêm món ăn mới'),
        field('Tên món ăn *', bind('name', { placeholder: 'VD: Canh chua cá lóc' })),
        !editing && field('Mã món (để trống tự tạo từ tên)', bind('id', { placeholder: 'canh-chua-ca-loc' })),
        h('div.field', h('span.field-label', 'Bữa ăn'), slotChips),
        h('div.field', h('span.field-label', 'Trạng thái hiển thị'), statusChips),
        h('div.grid-3', { style: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } },
          field('Phút', digits('minutes')),
          field('Kcal', digits('calories')),
          field('Giá mỗi khẩu phần (VNĐ)', digits('price'))),
        field('Link ảnh món ăn (URL https://... tùy chọn)', bind('imageUrl', { placeholder: 'Để trống để tự dùng ảnh minh họa theo món' })),
        h('hr.divider'),
        h('div.row.between',
          h('strong', 'Nguyên liệu định lượng'),
          h('button.link-btn', {
            type: 'button',
            style: { color: 'var(--forest-mid)' },
            onclick: () => { form.ingredients.push({ name: '', amount: '100', unit: 'g', group: 'PROTEIN', unitPrice: '100' }); drawRows(); },
          }, '+ Thêm dòng')),
        rows,
        error,
        h('div.modal-actions', h('button.btn.ghost', { type: 'button', onclick: close }, 'Hủy'), submit));
    }, { wide: true });
  }

  mount(ctx.body,
    sectionHead(h('span', 'Quản lý công thức (', count, ')'), 'Thêm, sửa, duyệt hiển thị hoặc ẩn món ăn',
      h('button.btn.primary', { onclick: () => openEditor(null) }, icon('plus', 18), 'Thêm món')),
    searchBox('Tìm kiếm tên món ăn...', filters.q, (v) => { filters.q = v; reload(); }),
    chipRows,
    list);
  drawChips();
  await load();
}
