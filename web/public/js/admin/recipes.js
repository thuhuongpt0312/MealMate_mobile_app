// Admin · Quản lý công thức món ăn
import { admin, ingredients as ingredientsApi } from '../api.js';
import { loadMoreBar, searchBox, sectionHead, STATUS_LABELS, STATUS_TONES } from '../pages/admin.js';
import { attempt, badge, chip, confirmDialog, field, modal, showFormError, toast, withBusy } from '../ui.js';
import { formatVnd, h, icon, mealImage, MEAL_SLOTS, mount, parseAmount } from '../util.js';

const filters = { q: '', slot: null, status: null };
const ROLES = { ONE_DISH: 'Món một tô', MAIN: 'Món mặn', SOUP: 'Canh', VEG: 'Rau', SNACK: 'Bữa phụ', RICE: 'Cơm' };
const TAGS = { cay: 'Cay', 'thanh-dam': 'Thanh đạm', 'chua-ngot': 'Chua ngọt', 'dam-da': 'Đậm đà' };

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
            h('div.row.wrap', { style: { gap: '6px' } }, badge(ROLES[r.role] ?? MEAL_SLOTS[r.slot] ?? r.slot, 'teal'), badge(STATUS_LABELS[r.status] ?? r.status, STATUS_TONES[r.status] ?? 'gray')),
            h('div.bold', { style: { marginTop: '4px' } }, r.name),
            h('div.muted.small', `${r.minutes} phút • ${r.calories} kcal • ${r.nutrition?.protein ?? '?'} g đạm • ${r.ingredients.length} nguyên liệu`), !r.steps?.length && h('div.small.orange', 'Chưa có cách nấu')),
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

  /** Danh mục nguyên liệu chuẩn (giá, đơn vị, dinh dưỡng) – món chỉ chọn nguyên liệu + lượng, giá/calo tự tính. */
  let catalogPromise = null;
  const loadCatalog = () => (catalogPromise ??= ctx.track(ingredientsApi()).then((r) => r.items));

  async function openEditor(recipe) {
    const editing = Boolean(recipe);
    const catalog = await attempt(loadCatalog);
    if (!catalog) return;
    const byId = new Map(catalog.map((c) => [c.id, c]));
    const form = {
      name: recipe?.name ?? '',
      id: '',
      role: recipe?.role ?? 'MAIN',
      slots: recipe?.slots ?? ['LUNCH', 'DINNER'],
      tags: recipe?.tags ?? [],
      status: recipe?.status ?? 'draft',
      minutes: String(recipe?.minutes ?? 20),
      imageUrl: recipe?.imageUrl ?? '',
      steps: (recipe?.steps ?? []).join('\n'),
      ingredients: (recipe?.ingredients ?? [{ ingredientId: 'thit-heo-nac', amount: 120 }, { ingredientId: 'nuoc-mam', amount: 10 }])
        .map((i) => ({ ingredientId: i.ingredientId ?? '', legacy: i.ingredientId ? null : i, amount: String(i.amount).replace('.', ',') })),
    };

    modal((close) => {
      const bind = (key, attrs = {}) => h('input', { value: form[key], oninput: (e) => (form[key] = e.target.value), ...attrs });
      const digits = (key) => bind(key, { inputmode: 'numeric', oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); form[key] = e.target.value; } });
      const choices = h('div.stack.tight');
      const drawChoice = () => mount(choices,
        h('div.field', h('span.field-label', 'Vai trò trong bữa ăn'), h('div.chips', Object.entries(ROLES).map(([k, v]) => chip(v, form.role === k, () => {
          form.role = k;
          if (k === 'SNACK') form.slots = ['SNACK'];
          else if (form.slots.includes('SNACK')) form.slots = ['LUNCH', 'DINNER'];
          drawChoice();
        })))),
        h('div.field', h('span.field-label', 'Dùng cho bữa'), h('div.chips', Object.entries(MEAL_SLOTS).map(([k, v]) => chip(v, form.slots.includes(k), () => {
          form.slots = form.slots.includes(k) ? form.slots.filter((x) => x !== k) : [...form.slots, k];
          drawChoice();
        })))),
        h('div.field', h('span.field-label', 'Khẩu vị'), h('div.chips', Object.entries(TAGS).map(([k, v]) => chip(v, form.tags.includes(k), () => {
          form.tags = form.tags.includes(k) ? form.tags.filter((x) => x !== k) : [...form.tags, k];
          drawChoice();
        })))),
        h('div.field', h('span.field-label', 'Trạng thái hiển thị'), h('div.chips', Object.entries(STATUS_LABELS).map(([k, v]) => chip(v, form.status === k, () => { form.status = k; drawChoice(); })))));
      drawChoice();

      // Xem trước giá / dinh dưỡng mỗi phần, tính giống hệt server
      const preview = h('div.card.soft.row.wrap', { style: { gap: '16px' } });
      const drawPreview = () => {
        let price = 0;
        let kcal = 0;
        let protein = 0;
        for (const row of form.ingredients) {
          const amount = parseAmount(row.amount) ?? 0;
          const c = byId.get(row.ingredientId);
          if (c) {
            price += amount * c.unitPrice;
            if (c.nutrition) {
              kcal += (c.nutrition.kcal * amount) / (c.nutrition.per || 1);
              protein += (c.nutrition.protein * amount) / (c.nutrition.per || 1);
            }
          } else if (row.legacy) {
            price += amount * (row.legacy.unitPrice ?? 0);
          }
        }
        mount(preview,
          h('div', h('div.muted.small', 'Giá mỗi phần'), h('strong', formatVnd(Math.round(price / 100) * 100))),
          h('div', h('div.muted.small', 'Năng lượng'), h('strong', `${Math.round(kcal)} kcal`)),
          h('div', h('div.muted.small', 'Đạm'), h('strong', `${Math.round(protein)} g`)),
          h('div.muted.small', { style: { flex: '1 1 200px' } }, 'Tự tính từ danh mục nguyên liệu – sửa giá ở mục Nguyên liệu thì mọi món tự cập nhật.'));
      };

      const options = [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
      const rows = h('div.stack');
      const drawRows = () => mount(rows, form.ingredients.map((row, idx) => {
        const select = h('select.input', {
          onchange: (e) => { row.ingredientId = e.target.value; row.legacy = null; drawRows(); drawPreview(); },
        },
        h('option', { value: '' }, row.legacy ? `${row.legacy.name} (ngoài danh mục)` : '— Chọn nguyên liệu —'),
        options.map((c) => h('option', { value: c.id, selected: c.id === row.ingredientId }, `${c.name} (${formatVnd(c.unitPrice)}/${c.unit})`)));
        const unit = byId.get(row.ingredientId)?.unit ?? row.legacy?.unit ?? '';
        return h('div.row', { style: { alignItems: 'flex-end', gap: '8px' } },
          h('div', { style: { flex: 3, minWidth: 0 } }, field(`Nguyên liệu ${idx + 1}`, select)),
          h('div', { style: { flex: 1 } }, field(`Lượng/phần${unit ? ` (${unit})` : ''}`, h('input.input', {
            value: row.amount, inputmode: 'decimal', oninput: (e) => { row.amount = e.target.value; drawPreview(); },
          }))),
          form.ingredients.length > 1 && h('button.icon-btn.plain.danger', {
            type: 'button', title: 'Xóa dòng', 'aria-label': 'Xóa dòng',
            onclick: () => { form.ingredients.splice(idx, 1); drawRows(); drawPreview(); },
          }, icon('close', 18)));
      }));
      drawRows();
      drawPreview();

      const steps = h('textarea.input', { rows: 6, placeholder: 'Mỗi dòng là một bước, ví dụ:\nThịt thái miếng, ướp nước mắm 15 phút\nPhi hành, cho thịt vào đảo săn', oninput: (e) => (form.steps = e.target.value) });
      steps.value = form.steps;

      const error = h('p.form-error.hidden');
      const fail = (msg) => { showFormError(error, msg); error.scrollIntoView({ block: 'nearest' }); };
      const submit = h('button.btn.primary', { type: 'submit' }, editing ? 'Lưu thay đổi' : 'Tạo món');

      const onSubmit = (e) => {
        e.preventDefault();
        error.classList.add('hidden');
        const minutes = Number(form.minutes) || 0;
        if (!form.name.trim()) return fail('Vui lòng nhập tên món ăn');
        if (minutes <= 0) return fail('Thời gian nấu phải lớn hơn 0');
        if (!form.slots.length) return fail('Chọn ít nhất 1 bữa dùng món này');
        const ingredients = [];
        for (const [index, row] of form.ingredients.entries()) {
          const amount = parseAmount(row.amount);
          if (amount === null || amount <= 0) return fail(`Nguyên liệu ${index + 1}: lượng phải lớn hơn 0`);
          if (row.ingredientId) ingredients.push({ ingredientId: row.ingredientId, amount });
          else if (row.legacy) ingredients.push({ ...row.legacy, amount });
          else return fail(`Nguyên liệu ${index + 1}: chưa chọn nguyên liệu`);
        }
        if (!ingredients.length) return fail('Cần ít nhất 1 nguyên liệu');
        const stepList = form.steps.split('\n').map((x) => x.trim()).filter(Boolean);
        if (!stepList.length) return fail('Nhập cách nấu (mỗi dòng một bước) để người dùng nấu được');

        const body = {
          name: form.name.trim(), role: form.role, slots: form.slots, slot: form.slots[0], tags: form.tags, minutes,
          ingredients, steps: stepList, status: form.status, imageUrl: form.imageUrl.trim() || null,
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
        choices,
        h('div.grid-2', field('Thời gian nấu (phút)', digits('minutes')), field('Link ảnh (tùy chọn)', bind('imageUrl', { placeholder: 'https://…' }))),
        h('hr.divider'),
        h('div.row.between',
          h('strong', 'Nguyên liệu cho 1 phần ăn'),
          h('button.link-btn', {
            type: 'button',
            style: { color: 'var(--forest-mid)' },
            onclick: () => { form.ingredients.push({ ingredientId: '', legacy: null, amount: '' }); drawRows(); },
          }, '+ Thêm nguyên liệu')),
        rows,
        preview,
        field('Cách nấu *', steps, 'Mỗi dòng một bước'),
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
