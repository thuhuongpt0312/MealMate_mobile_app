/**
 * Ghép công thức với danh mục nguyên liệu để ra thông tin THẬT của món:
 * giá mỗi phần, calo, đạm, tinh bột, chất béo, lượng rau – đều tính từ catalog, không nhập tay.
 *
 * Hỗ trợ cả công thức kiểu cũ (nguyên liệu ghi trực tiếp name/unit/unitPrice, ví dụ món admin
 * tạo từ app Android bản cũ): dòng nào khớp tên + đơn vị với catalog thì dùng catalog, còn lại giữ nguyên.
 */

/** Chuẩn hóa để so khớp: bỏ khoảng trắng thừa, chữ thường. */
export const norm = (text) => String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Bỏ dấu tiếng Việt. */
export const plain = (text) => norm(text).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

/**
 * Quy đổi đơn vị về đơn vị gốc của catalog. Gồm cả cách nói ngoài chợ: lạng (100 g), ký/cân (1 kg),
 * "bìa" đậu = miếng, "trái" = quả. `@count` = số đếm theo đơn vị gốc của nguyên liệu (1 chục / 1 vỉ trứng = 10 quả).
 */
const UNIT_ALIASES = {
  g: ['g', 1], gr: ['g', 1], gram: ['g', 1], gam: ['g', 1], kg: ['g', 1000], ký: ['g', 1000], kí: ['g', 1000], ky: ['g', 1000],
  ki: ['g', 1000], cân: ['g', 1000], can: ['g', 1000], lạng: ['g', 100], lang: ['g', 100],
  ml: ['ml', 1], l: ['ml', 1000], lít: ['ml', 1000], lit: ['ml', 1000],
  quả: ['quả', 1], qua: ['quả', 1], trái: ['quả', 1], trai: ['quả', 1],
  miếng: ['miếng', 1], mieng: ['miếng', 1], bìa: ['miếng', 1], bia: ['miếng', 1],
  chục: ['@count', 10], chuc: ['@count', 10], vỉ: ['@count', 10], vi: ['@count', 10],
};

const unitInfo = (unit) => UNIT_ALIASES[norm(unit)] ?? UNIT_ALIASES[plain(unit)] ?? [norm(unit), 1];

/** Đổi lượng `amount` đơn vị `unit` sang đơn vị `targetUnit`; null nếu không đổi được. */
export function convertAmount(amount, unit, targetUnit) {
  const [base, factor] = unitInfo(unit);
  const [targetBase, targetFactor] = unitInfo(targetUnit);
  if (base !== targetBase) return null;
  return (amount * factor) / targetFactor;
}

/** Ước lượng gam của 1 đơn vị đếm (để tính "lượng rau" theo gam). */
const GRAMS_PER_UNIT = { bó: 250, gói: 150, trái: 150, quả: 150, củ: 150, cây: 20 };

/** Đơn vị "cái/con/quả" người ta hay dùng khi đếm đồ trong tủ. */
const PIECE_UNITS = new Set(['quả', 'củ', 'cái', 'con', 'bắp', 'bông', 'cây', 'tép', 'miếng', 'bó', 'khúc']);

/** Khối lượng thường gặp của 1 cái/quả/con (g) cho nguyên liệu catalog tính theo gam, và gam của 1 bó rau. */
const PIECE_GRAMS = {
  'ca-chua': 100, 'hanh-tay': 150, 'ca-rot': 150, 'khoai-lang': 250, 'dua-leo': 150, 'bap-cai': 1000, 'su-su': 300,
  bau: 1000, 'kho-qua': 250, 'bi-do': 500, 'bong-cai': 400, 'dau-que': 250, gia: 300, toi: 40, 'hanh-tim': 15, gung: 50,
  ot: 5, 'dui-ga': 250, 'uc-ga': 300, 'ca-loc': 600, 'ca-dieu-hong': 700, 'ca-basa': 300, 'ca-thu': 300, muc: 200,
  'rau-muong': 400, 'cai-ngot': 300, 'cai-xanh': 300, 'rau-ngot': 200, 'rau-song': 150, 'hanh-la': 100,
};

/**
 * Đổi lượng người dùng nhập (đơn vị bất kỳ: "4 quả cà chua", "3 lạng thịt", "1 vỉ trứng", "500 g rau muống")
 * sang đơn vị gốc của nguyên liệu catalog `ing`. Trả null nếu không có cách đổi hợp lý.
 */
export function toIngredientUnit(amount, unit, ing) {
  const direct = convertAmount(amount, unit, ing.unit);
  if (direct !== null) return direct;
  const [base, factor] = unitInfo(unit);
  const [target] = unitInfo(ing.unit);
  const pieceGrams = (u) => PIECE_GRAMS[ing.id] ?? GRAMS_PER_UNIT[u] ?? null;
  if (base === '@count') {
    if (target === 'g') return pieceGrams(target) && amount * factor * pieceGrams(target);
    return target === 'ml' ? null : amount * factor;
  }
  if (target === 'g' && PIECE_UNITS.has(base)) {
    const grams = PIECE_GRAMS[ing.id] ?? GRAMS_PER_UNIT[base];
    return grams ? amount * factor * grams : null;
  }
  if (base === 'g' && PIECE_UNITS.has(target)) {
    const grams = pieceGrams(target);
    return grams ? (amount * factor) / grams : null;
  }
  return null;
}

const ROLE_BY_SLOT = { BREAKFAST: 'ONE_DISH', LUNCH: 'ONE_DISH', DINNER: 'ONE_DISH', SNACK: 'SNACK' };
const DEFAULT_SLOTS = { BREAKFAST: ['BREAKFAST'], LUNCH: ['LUNCH', 'DINNER'], DINNER: ['LUNCH', 'DINNER'], SNACK: ['SNACK'] };
const STARCHY = new Set(['khoai-lang', 'bap-nep']);

/** Bảng tra catalog theo id và theo tên (để khớp dòng nguyên liệu kiểu cũ / đồ trong tủ bếp). */
export function catalogIndex(ingredients) {
  const byId = new Map();
  const byName = new Map();
  for (const item of ingredients) {
    byId.set(item.id, item);
    for (const name of [item.name, ...(item.aliases ?? [])]) {
      if (!byName.has(norm(name))) byName.set(norm(name), item);
      if (!byName.has(plain(name))) byName.set(plain(name), item);
    }
  }
  return { byId, byName, list: ingredients };
}

/** Tìm nguyên liệu catalog theo tên (có dấu hoặc không dấu); thử thêm tên ngắn ("Gạo thơm" ~ "Gạo tẻ thơm"). */
export function findCatalogByName(index, name) {
  const exact = index.byName.get(norm(name)) ?? index.byName.get(plain(name));
  if (exact) return exact;
  const p = plain(name);
  if (p.length < 3) return null;
  // Tên người dùng gõ là phần đầu tên catalog ("ức gà" ↔ "ức gà phi lê") hoặc ngược lại
  return index.list.find((item) => {
    const c = plain(item.name);
    return c.startsWith(`${p} `) || c === p || p.startsWith(`${c} `);
  }) ?? null;
}

/** Nguyên liệu "tự do" (không có trong catalog) → đối tượng giống catalog để tính toán thống nhất. */
function inlineIngredient(line) {
  return {
    id: `inline:${plain(line.name)}|${norm(line.unit)}`,
    name: line.name,
    group: line.group ?? 'OTHER',
    unit: line.unit,
    unitPrice: Number(line.unitPrice) || 0,
    buyStep: 0,
    shelfLifeFridgeDays: 3,
    shelfLifeFreezerDays: 0,
    nutrition: null,
    categories: [],
    staple: false,
    buyFresh: false,
    inline: true,
  };
}

/** Một dòng nguyên liệu của công thức → { ing (catalog), amount (đơn vị gốc catalog) }. */
export function resolveLine(line, index) {
  if (line.ingredientId) {
    const ing = index.byId.get(line.ingredientId);
    if (ing) return { ing, amount: line.amount };
    // Nguyên liệu đã bị xóa khỏi catalog: dùng thông tin lưu kèm (nếu có) để không làm hỏng món
    return { ing: inlineIngredient({ name: line.name ?? line.ingredientId, unit: line.unit ?? '', unitPrice: line.unitPrice ?? 0, group: line.group }), amount: line.amount };
  }
  const match = findCatalogByName(index, line.name);
  if (match) {
    const converted = convertAmount(line.amount, line.unit, match.unit);
    if (converted !== null) return { ing: match, amount: converted };
  }
  return { ing: inlineIngredient(line), amount: line.amount };
}

/**
 * Biên dịch công thức thành dạng tính toán (dùng cho bộ lên thực đơn và trả về API).
 * Giá trị dinh dưỡng là cho 1 phần ăn.
 */
export function compileRecipe(recipe, index) {
  const lines = (recipe.ingredients ?? []).map((line) => resolveLine(line, index));
  let price = 0;
  let kcal = 0;
  let protein = 0;
  let carb = 0;
  let fat = 0;
  let veg = 0;
  let missingNutrition = false;
  const categories = new Set();
  let proteinType = null;
  let topProtein = 0;

  for (const { ing, amount } of lines) {
    price += amount * ing.unitPrice;
    for (const c of ing.categories ?? []) categories.add(c);
    if (ing.nutrition) {
      const ratio = amount / (ing.nutrition.per || 1);
      kcal += ing.nutrition.kcal * ratio;
      protein += ing.nutrition.protein * ratio;
      carb += ing.nutrition.carb * ratio;
      fat += ing.nutrition.fat * ratio;
      const p = ing.nutrition.protein * ratio;
      if ((ing.group === 'PROTEIN' || ing.id === 'trung-ga') && p > topProtein) {
        topProtein = p;
        proteinType = ing.categories?.[0] ?? (ing.id === 'dau-hu' ? 'tofu' : 'other');
      }
    } else if (!ing.staple) {
      missingNutrition = true;
    }
    if (ing.group === 'VEGETABLES' && !STARCHY.has(ing.id)) {
      veg += ing.unit === 'g' ? amount : amount * (GRAMS_PER_UNIT[ing.unit] ?? 100);
    }
  }

  const slot = recipe.slot ?? recipe.slots?.[0] ?? 'LUNCH';
  return {
    id: recipe.id,
    name: recipe.name,
    status: recipe.status,
    role: recipe.role ?? ROLE_BY_SLOT[slot] ?? 'ONE_DISH',
    slot,
    slots: recipe.slots?.length ? recipe.slots : DEFAULT_SLOTS[slot] ?? [slot],
    minutes: recipe.minutes ?? 30,
    tags: recipe.tags ?? [],
    steps: recipe.steps ?? [],
    imageUrl: recipe.imageUrl ?? null,
    lines,
    categories,
    proteinType,
    price,
    // Món kiểu cũ thiếu dữ liệu dinh dưỡng: dùng calo đã nhập tay
    kcal: missingNutrition && recipe.calories ? recipe.calories : kcal,
    protein,
    carb,
    fat,
    veg,
  };
}

/** Dạng trả về cho client (giữ các trường app Android đang đọc: pricePerServing, calories, ingredients[]). */
export function publicRecipe(recipe, index, extra = {}) {
  const c = compileRecipe(recipe, index);
  return {
    id: c.id,
    name: c.name,
    slot: c.slot,
    slots: c.slots,
    role: c.role,
    minutes: c.minutes,
    tags: c.tags,
    pricePerServing: Math.round(c.price / 100) * 100,
    calories: Math.round(c.kcal),
    nutrition: {
      kcal: Math.round(c.kcal),
      protein: Math.round(c.protein),
      carb: Math.round(c.carb),
      fat: Math.round(c.fat),
      vegGrams: Math.round(c.veg),
    },
    ingredients: c.lines.map(({ ing, amount }) => ({
      ...(ing.inline ? {} : { ingredientId: ing.id }),
      name: ing.name,
      amount: Math.round(amount * 100) / 100,
      unit: ing.unit,
      group: ing.group,
      unitPrice: ing.unitPrice,
      ...(ing.staple && { staple: true }),
    })),
    steps: c.steps,
    imageUrl: c.imageUrl,
    status: recipe.status,
    ...extra,
  };
}
