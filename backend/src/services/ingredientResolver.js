/**
 * Harness · Nhận diện nguyên liệu.
 *
 * Sản phẩm ngoài đời là vô hạn ("Thịt heo xay Vissan 300g", "măng tây xanh Đà Lạt"…) nên danh mục
 * không viết tay trước được. Danh mục tự lớn theo những gì người dùng thật sự mua:
 *   1. Tên đã biết (tên chuẩn hoặc bí danh, có dấu/không dấu) → khớp ngay, không tốn lượt gọi AI.
 *   2. Tên lạ → AI quyết định: CÙNG một nguyên liệu đã có (MealMate học thêm bí danh, lần sau khỏi hỏi)
 *      hay nguyên liệu MỚI (tạo ngay để dùng, trạng thái `pending` chờ admin duyệt).
 * AI chỉ đặt tên và phân loại. Hạn dùng, quy cách mua… do code quyết theo NHÓM BẢO QUẢN (bảng dưới),
 * giá lấy từ hóa đơn thật – không lấy con số do AI đoán.
 */
import { FOOD_GROUPS } from '../data/catalog.js';
import { store } from '../data/store.js';
import { aiAvailable, generateJson } from './gemini.js';
import { catalogIndex, findCatalogByName, norm, plain, toIngredientUnit } from './recipeView.js';

/** Nhóm bảo quản → số ngày để ngăn mát / ngăn đông (0 = không cấp đông) và nhóm thực phẩm mặc định. */
export const STORAGE_CLASSES = {
  meat: { label: 'Thịt tươi', group: 'PROTEIN', fridge: 3, freezer: 90 },
  poultry: { label: 'Gia cầm tươi', group: 'PROTEIN', fridge: 2, freezer: 90 },
  seafood: { label: 'Cá, tôm, mực tươi', group: 'PROTEIN', fridge: 2, freezer: 60 },
  processed: { label: 'Chả, giò, xúc xích, đồ chế biến sẵn', group: 'PROTEIN', fridge: 7, freezer: 60 },
  tofu: { label: 'Đậu hũ, đồ từ đậu', group: 'PROTEIN', fridge: 3, freezer: 14 },
  egg: { label: 'Trứng', group: 'DAIRY', fridge: 21, freezer: 0 },
  dairy: { label: 'Sữa, sữa chua, phô mai', group: 'DAIRY', fridge: 10, freezer: 0 },
  leafy: { label: 'Rau ăn lá, rau thơm', group: 'VEGETABLES', fridge: 3, freezer: 0 },
  vegetable: { label: 'Rau củ quả tươi', group: 'VEGETABLES', fridge: 7, freezer: 30 },
  root: { label: 'Củ để lâu (khoai, hành tây, bí đỏ)', group: 'VEGETABLES', fridge: 21, freezer: 0 },
  mushroom: { label: 'Nấm tươi', group: 'VEGETABLES', fridge: 4, freezer: 30 },
  fruit: { label: 'Trái cây', group: 'FRUIT', fridge: 7, freezer: 0 },
  fresh_starch: { label: 'Bún, bánh phở, bánh mì tươi', group: 'PANTRY', fridge: 2, freezer: 30, buyFresh: true },
  dry: { label: 'Gạo, mì, miến, đồ khô', group: 'PANTRY', fridge: 180, freezer: 0 },
  canned: { label: 'Đồ hộp, đồ đóng gói để lâu', group: 'PANTRY', fridge: 365, freezer: 0 },
  frozen: { label: 'Đồ đông lạnh', group: 'OTHER', fridge: 2, freezer: 90, frozen: true },
  condiment: { label: 'Gia vị, nước chấm, dầu ăn', group: 'SEASONING', fridge: 180, freezer: 0 },
  aromatic: { label: 'Gia vị tươi (tỏi, gừng, sả, ớt)', group: 'SEASONING', fridge: 14, freezer: 60 },
  beverage: { label: 'Đồ uống', group: 'OTHER', fridge: 30, freezer: 0 },
  snack: { label: 'Bánh kẹo, đồ ăn vặt', group: 'OTHER', fridge: 60, freezer: 0 },
};

/** Đơn vị gốc cho nguyên liệu mới: cân được thì g/ml, đếm được thì đơn vị đếm. */
export const BASE_UNITS = ['g', 'ml', 'quả', 'bó', 'miếng', 'hộp', 'gói', 'hũ', 'chai', 'lon', 'ổ', 'cây', 'củ', 'con', 'trái'];
const ALLERGENS = ['pork', 'beef', 'chicken', 'seafood', 'egg', 'dairy', 'peanut'];
const MAX_CANDIDATES = 120;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    results: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          key: { type: 'STRING' },
          food: { type: 'BOOLEAN', description: 'true nếu là thực phẩm/đồ dùng để nấu ăn, uống' },
          sameAs: { type: 'STRING', nullable: true, description: 'id nguyên liệu đã có nếu khi nấu ăn là CÙNG một thứ; null nếu không có' },
          name: { type: 'STRING', description: 'Tên chuẩn tiếng Việt có dấu, ngắn gọn, viết hoa chữ đầu, không thương hiệu, không quy cách/khối lượng' },
          group: { type: 'STRING', enum: Object.keys(FOOD_GROUPS) },
          storage: { type: 'STRING', enum: Object.keys(STORAGE_CLASSES) },
          unit: { type: 'STRING', enum: BASE_UNITS, description: 'đơn vị gốc: g cho đồ cân ký, ml cho đồ lỏng, đơn vị đếm cho đồ bán theo cái' },
          categories: { type: 'ARRAY', items: { type: 'STRING', enum: ALLERGENS } },
          aliases: { type: 'ARRAY', items: { type: 'STRING' }, description: 'tối đa 4 tên gọi khác phổ biến ở Việt Nam' },
        },
        required: ['key', 'food', 'name', 'group', 'storage', 'unit'],
      },
    },
  },
  required: ['results'],
};

const SYSTEM = `Bạn là bộ phân loại nguyên liệu của MealMate – ứng dụng giúp gia đình Việt quản lý tủ bếp và nấu ăn.
Với mỗi mục trong "items", quyết định:
- food: có phải thực phẩm/đồ nấu ăn, đồ uống không (khăn giấy, nước rửa chén, túi nilon… là false).
- sameAs: nếu khi NẤU ĂN nó là cùng một nguyên liệu với một mục trong "known" (chỉ khác thương hiệu, quy cách, cách viết, vùng miền)
  thì ghi id đó. Ví dụ "thịt heo xay Vissan" = thịt heo xay; "đậu phụ" = đậu hũ. Khác loại thì KHÔNG gộp
  (ức gà ≠ đùi gà, cà chua bi vẫn = cà chua, sữa tươi có đường ≠ sữa tươi không đường). Không chắc thì để null.
- name/group/storage/unit/categories/aliases: mô tả nguyên liệu (dùng khi tạo mới).
Chỉ dùng id có trong "known". Không bịa thêm mục.`;

const slug = (text) => plain(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'nguyen-lieu';
const tokens = (text) => new Set(plain(text).split(/[^a-z0-9]+/).filter((t) => t.length > 1));

/** Nguyên liệu trong danh mục gần giống các tên lạ (gửi cho AI chọn – không gửi cả danh mục khi nó lớn dần). */
function candidatesFor(names, ingredients) {
  if (ingredients.length <= MAX_CANDIDATES) return ingredients;
  const scored = new Map();
  for (const name of names) {
    const q = tokens(name);
    ingredients
      .map((ing) => {
        let best = 0;
        for (const label of [ing.name, ...(ing.aliases ?? [])]) {
          const t = tokens(label);
          let shared = 0;
          for (const x of q) if (t.has(x)) shared++;
          best = Math.max(best, shared / Math.max(1, Math.min(q.size, t.size)));
        }
        return [ing, best];
      })
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .forEach(([ing, s]) => scored.set(ing.id, Math.max(scored.get(ing.id) ?? 0, s)));
  }
  const ids = [...scored.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_CANDIDATES).map(([id]) => id);
  return ids.map((id) => ingredients.find((i) => i.id === id));
}

function uniqueId(base) {
  let id = base;
  for (let n = 2; store.findIngredient(id); n++) id = `${base}-${n}`;
  return id;
}

/** Học thêm tên gọi: lần sau gặp đúng tên này thì khớp ngay, khỏi gọi AI. */
export function learnAlias(ing, name) {
  const alias = norm(name);
  if (!alias || alias.length > 40 || plain(alias) === plain(ing.name)) return;
  if ((ing.aliases ?? []).some((a) => plain(a) === plain(alias))) return;
  store.updateIngredient(ing.id, { aliases: [...(ing.aliases ?? []), alias].slice(-20) });
}

/** Tạo nguyên liệu mới từ phân loại của AI. Giá lấy từ hóa đơn (nếu có), hạn dùng theo nhóm bảo quản. */
function createIngredient(result, { text, observed }) {
  const storage = STORAGE_CLASSES[result.storage] ? result.storage : 'vegetable';
  const rule = STORAGE_CLASSES[storage];
  const unit = BASE_UNITS.includes(result.unit) ? result.unit : 'g';
  const draft = {
    id: uniqueId(slug(result.name)),
    name: norm(result.name).replace(/^./, (c) => c.toUpperCase()),
    group: FOOD_GROUPS[result.group] ? result.group : rule.group,
    unit,
    unitPrice: 0,
    buyStep: unit === 'g' || unit === 'ml' ? 0 : 1,
    shelfLifeFridgeDays: rule.fridge,
    shelfLifeFreezerDays: rule.freezer,
    nutrition: null,
    categories: (result.categories ?? []).filter((c) => ALLERGENS.includes(c)),
    staple: false,
    buyFresh: Boolean(rule.buyFresh),
    aliases: [...new Set((result.aliases ?? []).map(norm).filter((a) => a && a.length <= 40))].slice(0, 4),
    purine: null,
    salt: 0,
    storage,
    status: 'pending', // dùng được ngay; admin duyệt / sửa sau
    source: 'ai',
    createdFrom: text ?? null,
    createdAt: new Date().toISOString(),
  };
  // Giá thật trên hóa đơn → giá tham khảo ban đầu của nguyên liệu
  if (observed?.price > 0 && observed.amount > 0) {
    const qty = toIngredientUnit(observed.amount, observed.unit, draft);
    if (qty) draft.unitPrice = Math.round((observed.price / qty) * 100) / 100;
  }
  return store.addIngredient(draft);
}

/**
 * Nhận diện danh sách tên nguyên liệu.
 * @param {{ key: string, name: string, text?: string, observed?: { amount, unit, price } }[]} entries
 * @returns {Promise<Map<string, { ing: object|null, food: boolean, created?: boolean, via: 'catalog'|'ai'|'none' }>>}
 */
export async function resolveIngredients(entries, { allowCreate = true } = {}) {
  const out = new Map();
  const unknown = [];
  let index = catalogIndex(store.listIngredients());
  for (const entry of entries) {
    const ing = entry.name ? findCatalogByName(index, entry.name) : null;
    if (ing) out.set(entry.key, { ing, food: true, via: 'catalog' });
    else unknown.push(entry);
  }
  if (!unknown.length) return out;
  if (!aiAvailable()) {
    for (const entry of unknown) out.set(entry.key, { ing: null, food: true, via: 'none' });
    return out;
  }

  const known = candidatesFor(unknown.map((e) => e.name), store.listIngredients());
  const knownIds = new Set(known.map((i) => i.id));
  const { results } = await generateJson({
    task: 'classify_ingredients',
    system: SYSTEM,
    schema: SCHEMA,
    parts: [{
      text: JSON.stringify({
        items: unknown.map((e) => ({ key: e.key, text: e.text && e.text !== e.name ? `${e.name} (in trên hóa đơn: ${e.text})` : e.name })),
        known: known.map((i) => ({ id: i.id, name: i.name, group: i.group })),
      }),
    }],
  });
  const byKey = new Map((Array.isArray(results) ? results : []).map((r) => [String(r.key), r]));

  for (const entry of unknown) {
    const result = byKey.get(entry.key);
    if (!result) {
      out.set(entry.key, { ing: null, food: true, via: 'none' });
      continue;
    }
    if (result.food === false) {
      out.set(entry.key, { ing: null, food: false, via: 'ai' });
      continue;
    }
    let ing = result.sameAs && knownIds.has(result.sameAs) ? store.findIngredient(result.sameAs) : null;
    // Tên chuẩn AI đề xuất trùng nguyên liệu đã có (hoặc vừa tạo trong lượt này) → dùng lại, không tạo trùng
    index = catalogIndex(store.listIngredients());
    ing ??= findCatalogByName(index, result.name);
    let created = false;
    if (!ing && allowCreate) {
      ing = createIngredient(result, entry);
      created = true;
    }
    if (ing && !created) learnAlias(ing, entry.name);
    out.set(entry.key, { ing, food: true, created, via: 'ai' });
  }
  return out;
}

/** Hạn dùng mặc định khi cất vào tủ (đồ đông lạnh tính theo ngăn đông). */
export function defaultExpiry(ing, fromDate, addDays) {
  if (!ing) return null;
  const frozen = STORAGE_CLASSES[ing.storage]?.frozen && ing.shelfLifeFreezerDays > 0;
  const days = frozen ? ing.shelfLifeFreezerDays : ing.shelfLifeFridgeDays;
  return days ? addDays(fromDate, days) : null;
}

