/**
 * Bộ lên thực đơn MealMate.
 *
 * Bài toán: chọn món cho từng bữa (sáng / trưa / tối / phụ) trong N ngày sao cho
 *   1. Đủ dinh dưỡng theo mục tiêu (calo, đạm, rau) – "khó cân đối dinh dưỡng"
 *   2. Tiền đi chợ thật nằm trong ngân sách – "khó cân đối ngân sách"
 *   3. Mua đúng lượng cần, tận dụng đồ trong tủ, ít đồ hỏng phải bỏ – "mua thiếu, mua thừa"
 *   4. Đa dạng, hợp khẩu vị, vừa thời gian nấu – "không biết nấu gì"
 *
 * Cách làm:
 * - Bữa trưa/tối là MÂM CƠM thật: 1 món một tô, hoặc món mặn + canh/rau + cơm.
 * - Mỗi phương án được MÔ PHỎNG ĐI CHỢ: dùng đồ trong tủ trước (hết hạn sớm dùng trước),
 *   phần thiếu mua ở lần đi chợ gần nhất, làm tròn theo quy cách bán (lạng thịt, bó rau, ký gạo…).
 *   Phần dư còn hạn được món sau dùng tiếp; phần dư hết hạn trước khi dùng = đồ bỏ phí.
 *   Đồ tươi để quá hạn ngăn mát thì cấp đông (nếu được) hoặc bị phạt điểm.
 * - Chấm điểm phương án (càng thấp càng tốt), dựng thực đơn tham lam từng bữa rồi
 *   cải thiện bằng tìm kiếm cục bộ (đổi món, hoán đổi ngày).
 * - Ngân sách thấp hơn mức tối thiểu khả thi thì KHÔNG ép cả tuần ăn một món: báo rõ mức tối thiểu
 *   và lên thực đơn tiết kiệm nhất mà vẫn đa dạng.
 *
 * Mọi tính toán dùng số liệu trong catalog.js, nên kết quả kiểm chứng được bằng tay.
 */
import { AVOID_PHRASES } from '../data/catalog.js';
import { DAY_MS, addDays } from '../utils/time.js';
import { hasUnverified, healthCheck, normalizeConditions } from './health.js';
import { catalogIndex, compileRecipe, findCatalogByName, norm, plain, toIngredientUnit } from './recipeView.js';

export const DAYS_PER_PLAN = 7;
export const MAX_DAYS_PER_PLAN = 7;
export const SLOT_ORDER = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'];
/** Tỉ lệ năng lượng trong ngày theo bữa (khuyến nghị Viện Dinh dưỡng: sáng 25–30%, trưa 35–40%, tối 25–30%). */
export const SLOT_SHARE = { BREAKFAST: 0.25, LUNCH: 0.35, DINNER: 0.3, SNACK: 0.1 };
/** Gam rau mỗi người mỗi bữa chính (WHO: ≥ 400 g rau quả/ngày). */
export const VEG_TARGET = 150;
const MAIN_SLOTS = new Set(['LUNCH', 'DINNER']);
/**
 * Ngoài gia vị cơ bản (`staple`), bếp Việt nào cũng sẵn gạo, tỏi, hành tím: người dùng xác nhận "đã có gia vị cơ bản"
 * thì không đưa vào danh sách mua (có trong tủ bếp thì vẫn dùng và trừ tủ như bình thường).
 */
export const BASICS_ON_HAND = ['gao', 'toi', 'hanh-tim'];

/** Nhu cầu mỗi người mỗi ngày theo mục tiêu. */
export function nutritionTargets(goal = '') {
  const g = plain(goal);
  if (g.includes('giam')) return { kcal: 1600, protein: 80 };
  if (g.includes('tang')) return { kcal: 2500, protein: 120 };
  return { kcal: 2000, protein: 70 };
}

const isFrugal = (goal = '') => plain(goal).includes('tiet kiem');
const isWeightLoss = (goal = '') => plain(goal).includes('giam');

/** Ngày đi chợ (chỉ số ngày trong thực đơn): ≤ 4 ngày đi 1 lần, dài hơn thì thêm lần giữa tuần. */
export const tripDayIndexes = (dayCount) => (dayCount <= 4 ? [0] : [0, 3]);

const dayDiff = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

// ---------------------------------------------------------------- Số ngẫu nhiên có hạt giống
function hashString(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}
function rngFrom(seed) {
  let a = hashString(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- Lọc món cần tránh
const containsWord = (text, word) => text === word || text.startsWith(`${word} `) || text.endsWith(` ${word}`) || text.includes(` ${word} `);

export function buildAvoidFilter(avoid = []) {
  const categories = new Set();
  const tags = new Set();
  const words = [];
  for (const raw of avoid) {
    const key = plain(raw);
    if (!key) continue;
    const rule = AVOID_PHRASES[key];
    if (rule?.category) categories.add(rule.category);
    else if (rule?.tag) tags.add(rule.tag);
    else words.push(norm(raw)); // tự gõ: so khớp CÓ dấu để "cá" không trúng "cà chua"
  }
  return (recipe) => {
    for (const c of recipe.categories) if (categories.has(c)) return true;
    for (const t of recipe.tags) if (tags.has(t)) return true;
    if (!words.length) return false;
    const texts = [norm(recipe.name), ...recipe.lines.map((l) => norm(l.ing.name))];
    return words.some((w) => texts.some((t) => containsWord(t, w)));
  };
}

// ---------------------------------------------------------------- Ứng viên cho từng bữa
function makeCombo(dishes) {
  const core = dishes.filter((d) => d.role !== 'RICE');
  const main = core[0];
  return {
    dishes,
    ids: dishes.map((d) => d.id),
    varietyIds: core.map((d) => d.id),
    key: dishes.map((d) => d.id).join('+'),
    price: dishes.reduce((s, d) => s + d.price, 0),
    kcal: dishes.reduce((s, d) => s + d.kcal, 0),
    protein: dishes.reduce((s, d) => s + d.protein, 0),
    carb: dishes.reduce((s, d) => s + d.carb, 0),
    fat: dishes.reduce((s, d) => s + d.fat, 0),
    veg: dishes.reduce((s, d) => s + d.veg, 0),
    // Nấu song song: món lâu nhất + 5 phút cho mỗi món thêm (không tính nồi cơm điện)
    minutes: Math.max(...core.map((d) => d.minutes)) + 5 * (core.length - 1),
    tags: new Set(core.flatMap((d) => d.tags)),
    proteinType: main?.proteinType ?? null,
  };
}

/** Nguyên liệu tinh bột chính – lượng được điều chỉnh theo nhu cầu năng lượng. */
const STARCH_IDS = new Set(['gao', 'gao-nep', 'bun-tuoi', 'banh-pho', 'banh-uot', 'hu-tieu', 'nui', 'mien', 'yen-mach', 'khoai-lang']);

/**
 * Suất tinh bột theo mục tiêu: giảm cân ăn ít cơm/bún hơn, tăng cơ ăn nhiều hơn.
 * Thịt, cá, rau giữ nguyên để không thiếu đạm và chất xơ.
 */
function scaleStarch(dish, factor) {
  if (factor === 1 || !dish.lines.some((l) => STARCH_IDS.has(l.ing.id))) return dish;
  const scaled = { ...dish, lines: dish.lines.map((l) => (STARCH_IDS.has(l.ing.id) ? { ...l, amount: l.amount * factor } : l)) };
  for (const l of dish.lines) {
    if (!STARCH_IDS.has(l.ing.id) || !l.ing.nutrition) continue;
    const delta = (l.amount * (factor - 1)) / (l.ing.nutrition.per || 1);
    scaled.kcal += l.ing.nutrition.kcal * delta;
    scaled.protein += l.ing.nutrition.protein * delta;
    scaled.carb += l.ing.nutrition.carb * delta;
    scaled.fat += l.ing.nutrition.fat * delta;
    scaled.price += l.amount * (factor - 1) * l.ing.unitPrice;
  }
  return scaled;
}

function buildCandidates(compiled, slots) {
  const rice = compiled.find((c) => c.role === 'RICE');
  const bySlot = {};
  for (const slot of slots) {
    const list = [];
    if (slot === 'SNACK') {
      for (const c of compiled) if (c.role === 'SNACK' || (c.role !== 'RICE' && c.slots.includes('SNACK'))) list.push([c]);
    } else {
      for (const c of compiled) if (c.role === 'ONE_DISH' && c.slots.includes(slot)) list.push([c]);
      if (slot !== 'BREAKFAST') {
        const mains = compiled.filter((c) => c.role === 'MAIN' && c.slots.includes(slot));
        const sides = compiled.filter((c) => (c.role === 'SOUP' || c.role === 'VEG') && c.slots.includes(slot));
        for (const m of mains) {
          if (!sides.length) list.push(rice ? [m, rice] : [m]);
          for (const s of sides) list.push(rice ? [m, s, rice] : [m, s]);
        }
      }
    }
    bySlot[slot] = list.map(makeCombo);
  }
  return bySlot;
}

// ---------------------------------------------------------------- Ngữ cảnh
const BASE_WEIGHTS = {
  frugal: 0.12, // điểm / 1.000đ tiền đi chợ
  over: 2, // điểm / 1.000đ vượt ngân sách
  waste: 0.6, // điểm / 1.000đ đồ hỏng phải bỏ
  stale: 15, // mỗi lần dùng rau/đồ tươi đã quá hạn ngăn mát mà không cấp đông được
  kcal: 6, // lệch calo của bữa (tối đa)
  protein: 6, // thiếu đạm
  veg: 4, // thiếu rau ở bữa chính
  repeat: 30, // lặp món trong thực đơn
  sameDay: 40, // cùng món 2 bữa trong 1 ngày
  consecutive: 25, // cùng món 2 ngày liền
  sameProteinDay: 4, // trưa và tối cùng loại thịt
  proteinOveruse: 3, // một loại thịt quá nhiều bữa trong tuần
  recent: 10, // món của thực đơn trước
  taste: 5, // thưởng món hợp khẩu vị
  time: 8, // nấu lâu hơn thời gian cho phép
  jitter: 2, // ngẫu nhiên nhẹ để mỗi lần tạo ra thực đơn khác nhau
};

/**
 * @param {object} p
 * @param {object[]} p.recipes  công thức (dạng lưu trữ)
 * @param {object[]} p.ingredients catalog
 * @param {object[]} p.pantry   đồ trong tủ bếp của người dùng
 */
export function createContext({
  recipes, ingredients, servings, startDate, days: dayCount = DAYS_PER_PLAN, goal = '', tastes = [], avoid = [],
  mealSlots = ['BREAKFAST', 'LUNCH', 'DINNER'], maxMinutes = null, hasBasicSeasonings = true, budget = null,
  pantry = [], recentIds = [], seed = 'mealmate', today = startDate, fromDay = 0, weights = {}, healthConditions = [],
}) {
  const index = catalogIndex(ingredients);
  const isAvoided = buildAvoidFilter(avoid);
  const targets = nutritionTargets(goal);
  // Giảm cân: bớt tinh bột mạnh hơn (0,7 suất) – đạm và rau giữ nguyên để no lâu, không thiếu chất
  const starchFactor = isWeightLoss(goal) ? 0.7 : Math.round((targets.kcal / 2000) * 10) / 10;
  const conditions = normalizeConditions(healthConditions);
  const compiled = recipes.map((r) => compileRecipe(r, index))
    // Món không hợp với sức khỏe của bất kỳ ai trong nhà thì bỏ hẳn (cả nhà ăn chung mâm)
    .filter((c) => c.status === 'published' && !isAvoided(c) && (!conditions.length || healthCheck(c, conditions).ok))
    .map((c) => scaleStarch(c, starchFactor));
  const slots = SLOT_ORDER.filter((s) => mealSlots.includes(s));
  const candidates = buildCandidates(compiled, slots);
  const activeSlots = slots.filter((s) => candidates[s].length);

  const trips = tripDayIndexes(dayCount).map((t) => Math.max(t, fromDay));
  const tripOf = Array.from({ length: dayCount }, (_, d) => Math.max(...trips.filter((t) => t <= d), fromDay));

  // Tủ bếp → lô hàng { qty (đơn vị gốc catalog), exp (chỉ số ngày hết hạn) }
  const pantryLots = new Map();
  const todayIdx = dayDiff(startDate, today);
  for (const item of pantry) {
    const ing = (item.ingredientId && index.byId.get(item.ingredientId)) || findCatalogByName(index, item.name);
    if (!ing) continue;
    const qty = toIngredientUnit(item.amount, item.unit, ing);
    if (!qty || qty <= 0) continue;
    const exp = item.expiresOn ? dayDiff(startDate, item.expiresOn) : todayIdx + Math.max(1, ing.shelfLifeFridgeDays);
    if (exp < fromDay) continue; // đã hết hạn
    const arr = pantryLots.get(ing.id) ?? [];
    arr.push({ qty, exp, ing, pantry: true });
    arr.sort((a, b) => a.exp - b.exp);
    pantryLots.set(ing.id, arr);
  }

  const rng = rngFrom(seed);
  const W = {
    ...BASE_WEIGHTS,
    ...(isFrugal(goal) && { frugal: 0.5 }),
    // Giảm cân: ăn vượt calo bị phạt gấp đôi ăn thiếu
    ...(isWeightLoss(goal) && { kcalOver: 2 }),
    ...weights,
  };
  const jitter = new Map(compiled.map((c) => [c.id, rng() * W.jitter]));
  const tasteSet = new Set(tastes.map(plain).map((t) => t.replace(/\s+/g, '-')));
  const recent = new Set(recentIds);
  const dates = Array.from({ length: dayCount }, (_, i) => addDays(startDate, i));
  const weekend = dates.map((d) => [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()));

  const ctx = {
    index, compiled, candidates, slots: activeSlots, missingSlots: slots.filter((s) => !candidates[s].length),
    servings, dayCount, dates, weekend, trips: [...new Set(trips)], tripOf, pantryLots, hasStaples: hasBasicSeasonings,
    onHand: new Set(hasBasicSeasonings ? BASICS_ON_HAND : []), todayIdx,
    budget, targets, tasteSet, recent, maxMinutes, W, rng, jitter, fromDay, starchFactor,
  };
  // Điểm cố định của từng phương án cho từng bữa (không phụ thuộc phần còn lại của thực đơn)
  ctx.staticScore = new Map();
  for (const slot of activeSlots) {
    for (const combo of candidates[slot]) ctx.staticScore.set(`${slot}|${combo.key}`, staticScore(ctx, combo, slot));
  }
  return ctx;
}

function staticScore(ctx, combo, slot) {
  const { W, targets } = ctx;
  const t = targets.kcal * SLOT_SHARE[slot];
  const tp = targets.protein * SLOT_SHARE[slot];
  const dev = (combo.kcal - t) / t;
  let score = W.kcal * Math.min(1.5, dev > 0 ? dev * (W.kcalOver ?? 1) : -dev);
  score += W.protein * Math.max(0, tp - combo.protein) / tp;
  if (MAIN_SLOTS.has(slot)) score += W.veg * Math.max(0, VEG_TARGET - combo.veg) / VEG_TARGET;
  if (ctx.tasteSet.size && [...combo.tags].some((tag) => ctx.tasteSet.has(tag))) score -= W.taste;
  for (const id of combo.varietyIds) {
    score += ctx.jitter.get(id) ?? 0;
    if (ctx.recent.has(id)) score += W.recent;
  }
  return score;
}

// ---------------------------------------------------------------- Mô phỏng đi chợ
function insertLot(arr, lot) {
  let i = arr.length;
  while (i > 0 && arr[i - 1].exp > lot.exp) i--;
  arr.splice(i, 0, lot);
}

/**
 * Mô phỏng nấu và đi chợ theo thực đơn `grid[day][slotIndex] = combo | null`.
 * `collect` = ghi lại chi tiết từng món cần mua (để dựng danh sách đi chợ).
 */
export function simulate(ctx, grid, { collect = false } = {}) {
  const lots = new Map();
  for (const [id, arr] of ctx.pantryLots) lots.set(id, arr.map((l) => ({ ...l })));
  let purchaseCost = 0;
  let mealValue = 0;
  let stale = 0;
  let pantryUsedValue = 0;
  const purchases = collect ? new Map() : null;
  // Đồ lấy từ tủ bếp theo nguyên liệu: { ing, qty, exp (hạn sớm nhất của lô đã dùng) }
  const pantryUses = collect ? new Map() : null;

  for (let d = ctx.fromDay; d < ctx.dayCount; d++) {
    for (let s = 0; s < ctx.slots.length; s++) {
      const combo = grid[d]?.[s];
      if (!combo) continue;
      for (const dish of combo.dishes) {
        for (const { ing, amount } of dish.lines) {
          const total = amount * (combo.servings ?? ctx.servings); // bữa có thể nấu cho số người riêng
          mealValue += total * ing.unitPrice;
          if (ing.staple && ctx.hasStaples) continue;
          let need = total;
          const arr = lots.get(ing.id);
          if (arr) {
            for (const lot of arr) {
              if (need <= 1e-9) break;
              if (lot.qty <= 1e-9 || lot.exp < d) continue;
              const take = Math.min(lot.qty, need);
              lot.qty -= take;
              need -= take;
              if (lot.pantry) {
                pantryUsedValue += take * ing.unitPrice;
                if (collect) {
                  const u = pantryUses.get(ing.id) ?? { ing, qty: 0, exp: lot.exp };
                  u.qty += take;
                  u.exp = Math.min(u.exp, lot.exp);
                  pantryUses.set(ing.id, u);
                }
              }
              // Dùng phần dư của đồ mua trong kỳ → ghi vào đúng dòng đi chợ đã mua nó
              if (collect && lot.purchaseKey) {
                const p = purchases.get(lot.purchaseKey);
                p.need += take;
                p.uses.push({ day: d, slot: ctx.slots[s], dish: dish.name });
              }
            }
          }
          if (need <= 1e-9 || ctx.onHand.has(ing.id)) continue;

          const trip = ing.buyFresh ? d : ctx.tripOf[d];
          const step = ing.buyStep > 0 ? ing.buyStep : need;
          const qty = Math.ceil(need / step - 1e-9) * step;
          const fridgeEnd = trip + ing.shelfLifeFridgeDays;
          let exp = fridgeEnd;
          let frozen = false;
          let isStale = false;
          if (d > fridgeEnd) {
            if (ing.shelfLifeFreezerDays > 0 && d <= trip + ing.shelfLifeFreezerDays) {
              frozen = true;
              exp = trip + ing.shelfLifeFreezerDays;
            } else {
              isStale = true;
              stale++;
            }
          }
          purchaseCost += qty * ing.unitPrice;
          const lot = { qty: qty - need, exp, ing, bought: true, purchaseKey: collect ? `${trip}|${ing.id}` : null };
          if (!lots.has(ing.id)) lots.set(ing.id, []);
          insertLot(lots.get(ing.id), lot);

          if (collect) {
            const key = `${trip}|${ing.id}`;
            const p = purchases.get(key) ?? { ing, trip, qty: 0, need: 0, uses: [], frozenDays: [], staleDays: [] };
            p.qty += qty;
            p.need += need;
            p.uses.push({ day: d, slot: ctx.slots[s], dish: dish.name });
            if (frozen) p.frozenDays.push(d);
            if (isStale) p.staleDays.push(d);
            purchases.set(key, p);
          }
        }
      }
    }
  }

  // Đồ dư: hết hạn trong kỳ hoặc ngay sau kỳ = bỏ phí; còn hạn lâu = để dành vào tủ
  let waste = 0;
  let carryValue = 0;
  const leftovers = collect ? [] : null;
  const lastDay = ctx.dayCount - 1;
  for (const arr of lots.values()) {
    for (const lot of arr) {
      if (lot.qty <= 1e-6) continue;
      const value = lot.qty * lot.ing.unitPrice;
      const spoils = lot.exp <= lastDay + 1;
      if (spoils) waste += value;
      else if (lot.bought) carryValue += value;
      if (collect && (lot.bought || spoils)) leftovers.push({ ing: lot.ing, qty: lot.qty, exp: lot.exp, spoils, fromPantry: !lot.bought });
    }
  }
  return { purchaseCost, mealValue, stale, waste, carryValue, pantryUsedValue, purchases, pantryUses, leftovers };
}

// ---------------------------------------------------------------- Chấm điểm
export function evaluate(ctx, grid, { partial = false } = {}) {
  const sim = simulate(ctx, grid);
  const { W } = ctx;
  // Chi phí thực của kỳ = tiền đi chợ − giá trị đồ còn dư dùng tiếp (gạo, đồ khô mua theo bao…)
  const netCost = sim.purchaseCost - sim.carryValue;
  let score = W.frugal * netCost / 1000 + W.stale * sim.stale;
  if (ctx.budget) score += W.over * Math.max(0, netCost - ctx.budget) / 1000;
  if (!partial) score += W.waste * sim.waste / 1000;

  const counts = new Map();
  const proteinCounts = new Map();
  let mainMeals = 0;
  let prevDay = null;
  for (let d = ctx.fromDay; d < ctx.dayCount; d++) {
    const today = new Set();
    const dayProteins = [];
    for (let s = 0; s < ctx.slots.length; s++) {
      const combo = grid[d]?.[s];
      if (!combo) continue;
      const slot = ctx.slots[s];
      score += ctx.staticScore.get(`${slot}|${combo.key}`) ?? 0;
      if (ctx.maxMinutes) {
        const limit = ctx.maxMinutes + (ctx.weekend[d] ? 30 : 0);
        if (combo.minutes > limit) score += W.time;
      }
      for (const id of combo.varietyIds) {
        const c = counts.get(id) ?? 0;
        if (c) score += W.repeat * c;
        counts.set(id, c + 1);
        if (prevDay?.has(id)) score += W.consecutive;
        if (today.has(id)) score += W.sameDay;
        today.add(id);
      }
      if (MAIN_SLOTS.has(slot) && combo.proteinType) {
        mainMeals++;
        if (dayProteins.includes(combo.proteinType)) score += W.sameProteinDay;
        dayProteins.push(combo.proteinType);
        proteinCounts.set(combo.proteinType, (proteinCounts.get(combo.proteinType) ?? 0) + 1);
      }
    }
    prevDay = today;
  }
  const limit = Math.ceil(mainMeals * 0.35) + 1;
  for (const c of proteinCounts.values()) if (c > limit) score += W.proteinOveruse * (c - limit);
  return { score, sim };
}

// ---------------------------------------------------------------- Tìm kiếm
const emptyGrid = (ctx) => Array.from({ length: ctx.dayCount }, () => Array(ctx.slots.length).fill(null));

/** Ứng viên tốt nhất cho 1 bữa xét riêng lẻ (dùng để thu hẹp không gian tìm kiếm). */
function shortlist(ctx, slot, size, grid = null) {
  const used = new Map();
  if (grid) for (const row of grid) for (const c of row) if (c) for (const id of c.varietyIds) used.set(id, (used.get(id) ?? 0) + 1);
  return ctx.candidates[slot]
    .map((combo) => {
      let quick = ctx.staticScore.get(`${slot}|${combo.key}`) + ctx.W.frugal * combo.price * ctx.servings / 1000;
      for (const id of combo.varietyIds) quick += ctx.W.repeat * (used.get(id) ?? 0);
      return { combo, quick };
    })
    .sort((a, b) => a.quick - b.quick)
    .slice(0, size)
    .map((x) => x.combo);
}

/** Dựng thực đơn tham lam theo thứ tự thời gian rồi cải thiện bằng tìm kiếm cục bộ. */
export function optimize(ctx, { iterations = 700, initial = null } = {}) {
  const grid = initial ? initial.map((row) => [...row]) : emptyGrid(ctx);
  if (!initial) {
    for (let d = ctx.fromDay; d < ctx.dayCount; d++) {
      for (let s = 0; s < ctx.slots.length; s++) {
        let best = null;
        for (const combo of shortlist(ctx, ctx.slots[s], 30, grid)) {
          grid[d][s] = combo;
          const { score } = evaluate(ctx, grid, { partial: true });
          if (!best || score < best.score) best = { combo, score };
        }
        grid[d][s] = best.combo;
      }
    }
  }

  const pools = ctx.slots.map((slot) => shortlist(ctx, slot, 60));
  let current = evaluate(ctx, grid);
  const span = ctx.dayCount - ctx.fromDay;
  for (let it = 0; it < iterations && span > 0; it++) {
    const s = Math.floor(ctx.rng() * ctx.slots.length);
    const d = ctx.fromDay + Math.floor(ctx.rng() * span);
    if (!grid[d][s]) continue;
    if (ctx.rng() < 0.3 && span > 1) {
      // Hoán đổi 2 ngày (giúp xếp đồ tươi gần ngày đi chợ)
      const d2 = ctx.fromDay + Math.floor(ctx.rng() * span);
      if (d2 === d || !grid[d2][s]) continue;
      [grid[d][s], grid[d2][s]] = [grid[d2][s], grid[d][s]];
      const next = evaluate(ctx, grid);
      if (next.score < current.score - 1e-9) current = next;
      else [grid[d][s], grid[d2][s]] = [grid[d2][s], grid[d][s]];
    } else {
      const pool = pools[s];
      const candidate = pool[Math.floor(ctx.rng() * pool.length)];
      if (!candidate || candidate === grid[d][s]) continue;
      const old = grid[d][s];
      grid[d][s] = candidate;
      const next = evaluate(ctx, grid);
      if (next.score < current.score - 1e-9) current = next;
      else grid[d][s] = old;
    }
  }
  return { grid, ...current };
}

// ---------------------------------------------------------------- Kết quả
const round = (n, step = 1) => Math.round(n / step) * step;
const SLOT_LABEL = { BREAKFAST: 'sáng', LUNCH: 'trưa', DINNER: 'tối', SNACK: 'phụ' };
const ddmm = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** Danh sách đi chợ từ kết quả mô phỏng (mỗi dòng = 1 nguyên liệu trong 1 lần đi chợ). */
export function shoppingItemsFrom(ctx, sim) {
  return [...sim.purchases.values()]
    .sort((a, b) => a.trip - b.trip || a.ing.group.localeCompare(b.ing.group) || a.ing.name.localeCompare(b.ing.name))
    .map((p) => {
      const notes = [];
      if (p.frozenDays.length) notes.push(`Cấp đông phần dùng ngày ${[...new Set(p.frozenDays)].map((d) => ddmm(ctx.dates[d])).join(', ')}`);
      if (p.staleDays.length) notes.push(`Nên mua bổ sung gần ngày ${[...new Set(p.staleDays)].map((d) => ddmm(ctx.dates[d])).join(', ')} cho tươi`);
      const leftover = round(p.qty - p.need, 0.01);
      return {
        ingredientId: p.ing.inline ? undefined : p.ing.id,
        name: p.ing.name,
        amount: round(p.qty, 0.01),
        unit: p.ing.unit,
        group: p.ing.group,
        cost: Math.round(p.qty * p.ing.unitPrice),
        bought: false,
        auto: true,
        trip: ctx.dates[p.trip],
        needed: round(p.need, 0.01),
        ...(leftover > 0 && { leftover }),
        ...(p.frozenDays.length && { frozen: true }),
        uses: p.uses.map((u) => ({ date: ctx.dates[u.day], slot: u.slot, dish: u.dish })),
        ...(notes.length && { note: notes.join('. ') }),
      };
    });
}

function nutritionSummary(ctx, grid) {
  const coveredShare = ctx.slots.reduce((s, slot) => s + SLOT_SHARE[slot], 0);
  const perDay = ctx.dates.map((date, d) => {
    const meals = grid[d].filter(Boolean);
    const sum = (key) => Math.round(meals.reduce((s, c) => s + c[key], 0));
    return { date, kcal: sum('kcal'), protein: sum('protein'), carb: sum('carb'), fat: sum('fat'), vegGrams: sum('veg') };
  });
  const avg = (key) => Math.round(perDay.reduce((s, x) => s + x[key], 0) / Math.max(1, perDay.length));
  return {
    // Mục tiêu đã quy theo các bữa nấu ở nhà (ví dụ chỉ nấu trưa + tối thì 65% nhu cầu cả ngày)
    target: { kcal: Math.round(ctx.targets.kcal * coveredShare), protein: Math.round(ctx.targets.protein * coveredShare) },
    fullDayTarget: ctx.targets,
    coveredShare: Math.round(coveredShare * 100) / 100,
    perDay,
    average: { kcal: avg('kcal'), protein: avg('protein'), carb: avg('carb'), fat: avg('fat'), vegGrams: avg('vegGrams') },
  };
}

/** Thực đơn rẻ nhất mà vẫn đa dạng – dùng làm "ngân sách tối thiểu khả thi". */
export function minimumCost(params) {
  // Rẻ nhất nhưng vẫn phải đa dạng: không ép cả tuần ăn đi ăn lại vài món rẻ
  const ctx = createContext({ ...params, budget: null, weights: { frugal: 1, repeat: 40, sameDay: 60, consecutive: 40, taste: 0, jitter: 0.5 } });
  if (!ctx.slots.length) return 0;
  const { sim } = optimize(ctx, { iterations: 400 });
  return Math.round(sim.purchaseCost - sim.carryValue);
}

/**
 * Tạo thực đơn. Trả về dữ liệu thực đơn + danh sách đi chợ + cảnh báo.
 * @returns {{ plan: object, shoppingItems: object[] }}
 */
export function generatePlan(params) {
  const warnings = [];
  let budget = params.budget ?? null;
  let minCost = null;
  if (budget) {
    minCost = minimumCost(params);
    if (minCost > budget) {
      warnings.push({
        code: 'BUDGET_TOO_LOW',
        message: `Ngân sách ${fmt(budget)} chưa đủ cho ${params.servings} người trong ${params.days ?? DAYS_PER_PLAN} ngày. `
          + `Mức tối thiểu để vẫn ăn đủ chất và không lặp món khoảng ${fmt(minCost)}. `
          + 'MealMate đã lên thực đơn tiết kiệm nhất có thể – hãy cân nhắc tăng ngân sách hoặc bớt bữa nấu ở nhà.',
        minimumBudget: minCost,
      });
      budget = minCost;
    }
  }
  const ctx = createContext({ ...params, budget });
  if (!ctx.slots.length) {
    return { error: 'Không còn món phù hợp với danh sách món cần tránh và các bữa đã chọn' };
  }
  for (const slot of ctx.missingSlots) {
    warnings.push({ code: 'MISSING_SLOT', slot, message: `Không có món nào cho bữa ${SLOT_LABEL[slot]} sau khi lọc món cần tránh – bữa này để trống.` });
  }

  const result = optimize(ctx);
  const sim = simulate(ctx, result.grid, { collect: true });
  const netCost = Math.round(sim.purchaseCost - sim.carryValue);
  if (params.budget && netCost > params.budget * 1.02 && !warnings.some((w) => w.code === 'BUDGET_TOO_LOW')) {
    warnings.push({ code: 'OVER_BUDGET', message: `Thực đơn vượt ngân sách ${fmt(netCost - params.budget)}.` });
  }
  const repeats = countRepeats(result.grid);
  if (repeats > 0) {
    warnings.push({ code: 'REPEATED_DISHES', message: `Có ${repeats} lần lặp món do kho món phù hợp với bạn còn ít (hoặc để tiết kiệm).` });
  }

  const days = ctx.dates.map((date, d) => {
    const slots = ctx.slots.map((slot, s) => ({ slot, dishes: result.grid[d][s]?.ids ?? [] })).filter((x) => x.dishes.length);
    return {
      date,
      meals: [...new Set(slots.flatMap((x) => x.dishes))],
      slots,
    };
  });
  const shoppingItems = shoppingItemsFrom(ctx, sim);
  const carryover = sim.leftovers
    .filter((l) => !l.spoils && !l.fromPantry)
    .map((l) => ({ ingredientId: l.ing.id, name: l.ing.name, amount: round(l.qty, 0.01), unit: l.ing.unit, value: Math.round(l.qty * l.ing.unitPrice) }));

  return {
    plan: {
      startDate: ctx.dates[0],
      endDate: ctx.dates[ctx.dates.length - 1],
      days,
      mealSlots: ctx.slots,
      // Tiền cần mang đi chợ (đã trừ tủ bếp, làm tròn theo quy cách bán)
      totalCost: Math.round(sim.purchaseCost),
      // Chi phí thực của kỳ = tiền đi chợ − đồ còn dư dùng tiếp tuần sau; đây là số so với ngân sách
      netCost,
      carryoverValue: Math.round(sim.carryValue),
      // Giá trị nguyên liệu thực sự ăn trong kỳ (kể cả đồ lấy từ tủ, gia vị)
      mealValue: Math.round(sim.mealValue),
      pantryUsedValue: Math.round(sim.pantryUsedValue),
      wasteValue: Math.round(sim.waste),
      carryover,
      minimumBudget: minCost,
      trips: ctx.trips.map((t) => ctx.dates[t]),
      nutrition: nutritionSummary(ctx, result.grid),
      warnings,
      ...(ctx.missingSlots.length && { missingSlots: ctx.missingSlots }),
    },
    shoppingItems,
  };
}

function countRepeats(grid) {
  const counts = new Map();
  for (const row of grid) for (const c of row) if (c) for (const id of c.varietyIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts.values()].reduce((s, c) => s + Math.max(0, c - 1), 0);
}

const fmt = (n) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

// ---------------------------------------------------------------- Thực đơn đã tạo: đổi món, tính lại đi chợ
/** Dựng lại grid từ thực đơn đã lưu (bỏ các bữa đã nấu nếu `skipCooked`). */
export function gridFromPlan(ctx, plan, compiledById, { skipCooked = false } = {}) {
  return plan.days.map((day) => ctx.slots.map((slot) => {
    const entry = day.slots?.find((x) => x.slot === slot);
    if (!entry?.dishes.length) return null;
    if (skipCooked && plan.cooked?.[`${day.date}|${slot}`]) return null;
    const dishes = entry.dishes.map((id) => compiledById.get(id)).filter(Boolean);
    if (!dishes.length) return null;
    const combo = makeCombo(dishes);
    return entry.servings ? { ...combo, servings: entry.servings } : combo;
  }));
}

/** Ngữ cảnh cho một thực đơn đã lưu (dùng chung cho đổi món và tính lại danh sách đi chợ). */
export function contextForPlan(plan, params) {
  const ctx = createContext({
    ...params,
    servings: plan.servings,
    startDate: plan.startDate,
    days: plan.days.length,
    mealSlots: plan.mealSlots ?? params.mealSlots,
  });
  // Món trong thực đơn có thể đã bị ẩn/xóa: vẫn cần biên dịch để tính toán
  const compiledById = new Map(ctx.compiled.map((c) => [c.id, c]));
  for (const day of plan.days) {
    for (const id of day.meals) {
      if (compiledById.has(id)) continue;
      const raw = params.recipes.find((r) => r.id === id) ?? plan.recipeSnapshots?.[id];
      if (raw) compiledById.set(id, compileRecipe(raw, ctx.index));
    }
  }
  return { ctx, compiledById };
}

/** Các phương án thay thế cho 1 bữa, xếp theo điểm tổng thể của cả thực đơn. */
export function alternativesFor(ctx, grid, d, s, limit = 6) {
  const base = evaluate(ctx, grid);
  const current = grid[d][s];
  const options = [];
  const net = (sim) => sim.purchaseCost - sim.carryValue;
  for (const combo of shortlist(ctx, ctx.slots[s], 120, grid)) {
    if (current && combo.key === current.key) continue;
    grid[d][s] = current?.servings ? { ...combo, servings: current.servings } : combo;
    const e = evaluate(ctx, grid);
    options.push({ combo, score: e.score, costDelta: Math.round(net(e.sim) - net(base.sim)) });
  }
  grid[d][s] = current;
  // Người dùng đổi món vì muốn ăn món khác → mỗi món chính chỉ xuất hiện tối đa 2 lần (khác món kèm)
  const perMain = new Map();
  const picked = [];
  for (const option of options.sort((a, b) => a.score - b.score)) {
    const main = option.combo.varietyIds[0];
    if ((perMain.get(main) ?? 0) >= 2) continue;
    perMain.set(main, (perMain.get(main) ?? 0) + 1);
    picked.push(option);
    if (picked.length >= limit) break;
  }
  return picked;
}

/**
 * Gợi ý 1 bữa ăn riêng lẻ ("tối nay nấu gì?", "bữa tối nay cho 6 người, có người gout").
 *
 * Câu hỏi thật của người dùng lúc 5 giờ chiều là "có phải đi chợ không?", nên mặc định (`preferPantry`)
 * mâm nấu được ngay bằng đồ trong tủ đứng trước, rồi tới mâm chỉ thiếu 1–2 thứ; đồ sắp hết hạn được ưu tiên dùng.
 * Trong cùng nhóm vẫn chấm điểm như khi lên thực đơn (dinh dưỡng, giá, khẩu vị, món vừa ăn gần đây).
 * Mỗi món chính chỉ lấy 1 lần. Mỗi phương án kèm `toBuy` (cần mua) và `fromPantry` (lấy từ tủ).
 */
/** Điểm cộng khi dùng đồ trong tủ sắp hỏng (còn ≤ 3 ngày): không nấu bây giờ là phải bỏ. */
const RESCUE_POINTS = [14, 12, 9, 5]; // còn 0 / 1 / 2 / 3 ngày
function rescueBonus(ctx, sim) {
  let bonus = 0;
  for (const u of sim.pantryUses.values()) {
    const days = u.exp - ctx.todayIdx;
    if (days > 3) continue;
    const urgentStock = (ctx.pantryLots.get(u.ing.id) ?? [])
      .filter((lot) => lot.exp - ctx.todayIdx <= 3)
      .reduce((sum, lot) => sum + lot.qty, 0) || u.qty;
    // Dùng hết lô sắp hỏng được điểm trọn; dùng một phần được ít nhất nửa điểm
    bonus += RESCUE_POINTS[Math.max(0, days)] * (0.5 + 0.5 * Math.min(1, u.qty / urgentStock));
  }
  return bonus;
}

/** Đồ sắp hỏng (còn ≤ 3 ngày) mà mâm này dùng: `full` = dùng hết lô sắp hỏng đó. */
function rescuedItems(ctx, sim) {
  const out = [];
  for (const u of sim.pantryUses.values()) {
    if (u.exp - ctx.todayIdx > 3) continue;
    const urgentStock = (ctx.pantryLots.get(u.ing.id) ?? [])
      .filter((lot) => lot.exp - ctx.todayIdx <= 3)
      .reduce((sum, lot) => sum + lot.qty, 0) || u.qty;
    out.push({ name: u.ing.name.toLowerCase(), full: u.qty >= urgentStock * 0.999 });
  }
  return out;
}

/** Cảnh báo / ghi chú cho 1 phương án, do code tính từ số liệu thật (không nhờ model nhận xét). Thứ tự: warn → good → info. */
function suggestionWarnings(ctx, slot, m, budget) {
  const { combo } = m;
  const warn = [];
  const good = [];
  const info = [];
  if (budget && m.purchaseCost > budget) warn.push({ type: 'warn', text: `Vượt ngân sách ${fmt(m.purchaseCost - budget)}` });
  if (m.unverified) {
    warn.push({ type: 'warn', text: 'Chưa đủ dữ liệu dinh dưỡng' });
  } else {
    const kcalTarget = ctx.targets.kcal * SLOT_SHARE[slot];
    const proteinTarget = ctx.targets.protein * SLOT_SHARE[slot];
    if (combo.kcal < kcalTarget * 0.85) warn.push({ type: 'warn', text: `Hơi ít năng lượng: ${Math.round(combo.kcal)} kcal/người (nên ~${Math.round(kcalTarget / 10) * 10})` });
    if (combo.protein < proteinTarget * 0.8) warn.push({ type: 'warn', text: `Hơi ít đạm: ${Math.round(combo.protein)} g/người` });
    if (MAIN_SLOTS.has(slot) && combo.veg < VEG_TARGET * 0.6) warn.push({ type: 'warn', text: 'Ít rau' });
  }
  if (ctx.maxMinutes && combo.minutes > ctx.maxMinutes) warn.push({ type: 'warn', text: `Nấu ${combo.minutes} phút, quá thời gian bạn đặt` });
  if (!m.buyCount) good.push({ type: 'good', text: 'Đủ đồ trong tủ, nấu được ngay' });
  for (const r of m.rescued) good.push({ type: 'good', text: `${r.full ? 'Dùng hết' : 'Dùng bớt'} ${r.name} sắp hỏng` });
  if (m.buyCount) info.push({ type: 'info', text: `Cần mua ${m.buyCount} thứ` });
  if (ctx.recent.has(combo.varietyIds[0])) info.push({ type: 'info', text: 'Đã ăn gần đây' });
  return [...warn, ...good, ...info];
}

/** Nhãn của các phương án và cách xếp hạng (số nhỏ hơn = tốt hơn); `inBudget` luôn được ưu tiên trừ "Rẻ nhất". */
const SUGGEST_LABELS = [
  { label: 'Rẻ nhất', key: (m) => [m.purchaseCost, m.score] },
  { label: 'Cân bằng nhất', key: (m) => [m.overBudget, m.unverified, m.balance, m.score] },
  { label: 'Ít phải mua nhất', key: (m) => [m.overBudget, m.buyCount, -m.rescuePts, -m.pantryUsedValue, m.score] },
];

const compareKeys = (a, b) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return Number(a[i]) - Number(b[i]);
  return 0;
};

export function suggestMeals(params, { slot, limit = 3, preferPantry = true, budget = params.budget ?? null }) {
  // Ngân sách chỉ dùng để gắn nhãn / cảnh báo (cả bữa, tính trên tiền đi chợ), không đưa vào điểm lên thực đơn
  const ctx = createContext({ ...params, budget: null, days: 1, mealSlots: [slot] });
  if (!ctx.slots.length) return [];
  const grid = emptyGrid(ctx);
  const kcalTarget = ctx.targets.kcal * SLOT_SHARE[slot];
  const proteinTarget = ctx.targets.protein * SLOT_SHARE[slot];
  const vegSlot = MAIN_SLOTS.has(slot);

  // Xét mọi mâm hợp lệ: cần so cả giá lẫn dinh dưỡng nên không thể chỉ lấy vài mâm điểm cao
  const measured = ctx.candidates[slot].map((combo) => {
    grid[0][0] = combo;
    const e = evaluate(ctx, grid);
    const sim = simulate(ctx, grid, { collect: true });
    const buyCount = sim.purchases.size;
    const rescuePts = rescueBonus(ctx, sim);
    // Phải ra chợ là tốn thêm 1 chuyến; mỗi thứ phải mua thêm cũng là phiền; đồ sắp hỏng thì nên nấu trước
    const pantryScore = e.score + (buyCount ? 25 : 0) + 6 * buyCount - ctx.W.frugal * 2 * e.sim.pantryUsedValue / 1000 - rescuePts;
    const purchaseCost = Math.round(sim.purchaseCost);
    const balance = Math.abs(combo.kcal - kcalTarget) / kcalTarget
      + Math.max(0, proteinTarget - combo.protein) / proteinTarget
      + (vegSlot ? Math.max(0, VEG_TARGET - combo.veg) / VEG_TARGET : 0);
    return {
      combo, score: e.score, pantryScore, purchaseCost, buyCount, balance,
      rescuePts, pantryUsedValue: e.sim.pantryUsedValue,
      overBudget: Boolean(budget) && purchaseCost > budget,
      unverified: hasUnverified(combo.dishes),
      rescued: rescuedItems(ctx, sim),
      rank: preferPantry ? pantryScore : e.score,
    };
  });

  // Mỗi nhãn một mâm khác nhau (và khác món chính); nhãn sau gặp mâm đã lấy thì lấy mâm tốt kế tiếp
  const taken = new Set();
  const takenMains = new Set();
  const picked = [];
  for (const { label, key } of SUGGEST_LABELS) {
    const next = measured
      .filter((m) => !taken.has(m.combo.key) && !takenMains.has(m.combo.varietyIds[0]))
      .sort((a, b) => compareKeys(key(a), key(b)))[0];
    if (!next) continue;
    taken.add(next.combo.key);
    takenMains.add(next.combo.varietyIds[0]);
    picked.push({ ...next, label });
  }
  const cheapest = picked.find((m) => m.label === 'Rẻ nhất');
  const rest = picked.filter((m) => m.label !== 'Rẻ nhất').sort((a, b) => a.rank - b.rank);
  const chosen = (limit < picked.length && cheapest
    ? [cheapest, ...rest.slice(0, Math.max(0, limit - 1))]
    : picked.slice(0, limit)
  ).sort((a, b) => a.rank - b.rank);

  return chosen.map((m) => {
    grid[0][0] = m.combo;
    const sim = simulate(ctx, grid, { collect: true });
    const toBuy = shoppingItemsFrom(ctx, sim).map(({ ingredientId, name, amount, unit, group, cost, needed }) => ({
      ingredientId, name, amount, unit, group, cost, needed,
    }));
    const fromPantry = [...sim.pantryUses.values()]
      .sort((a, b) => a.exp - b.exp)
      .map(({ ing, qty, exp }) => ({
        ingredientId: ing.id,
        name: ing.name,
        amount: round(qty, 0.01),
        unit: ing.unit,
        daysLeft: exp - ctx.todayIdx,
      }));
    return {
      combo: m.combo, label: m.label, purchaseCost: m.purchaseCost, toBuy, fromPantry,
      warnings: suggestionWarnings(ctx, slot, m, budget),
    };
  });
}

/** Đề xuất 2–3 phương án thực đơn nhiều ngày (chưa lưu vào DB) để người dùng xem chi phí, cảnh báo và chọn áp dụng. */
export function proposePlans(params) {
  const hasPantry = Array.isArray(params.pantry) && params.pantry.length > 0;
  const variants = [
    { label: 'Tiết kiệm nhất', weights: { frugal: 2.5, repeat: 4, sameDay: 25, consecutive: 8, taste: 0, jitter: 0.5 } },
    { label: 'Cân bằng nhất', weights: {} },
    hasPantry
      ? { label: 'Ít phải mua nhất', weights: { frugal: 1.4, waste: 4, repeat: 12, consecutive: 15, sameDay: 35, taste: 0, jitter: 0.5 } }
      : { label: 'Đủ chất, ít lặp', weights: { frugal: 0.05, repeat: 55, consecutive: 50, sameDay: 80, taste: 8, jitter: 1.5 } },
  ];

  const options = [];
  const seen = new Set();
  for (const variant of variants) {
    const ctx = createContext({ ...params, weights: { ...(params.weights ?? {}), ...variant.weights } });
    if (!ctx.slots.length) {
      return { error: 'Không còn món phù hợp với danh sách món cần tránh và các bữa đã chọn' };
    }
    const result = optimize(ctx, { iterations: 350 });
    const sim = simulate(ctx, result.grid, { collect: true });
    const totalCost = Math.round(sim.purchaseCost);
    const netCost = Math.round(sim.purchaseCost - sim.carryValue);

    const days = ctx.dates.map((date, d) => {
      const slots = ctx.slots.map((slot, s) => ({ slot, dishes: result.grid[d][s]?.ids ?? [] })).filter((x) => x.dishes.length);
      return { date, meals: [...new Set(slots.flatMap((x) => x.dishes))], slots };
    });
    const sig = `${totalCost}|${days.map((d) => d.slots.map((s) => s.dishes.join(',')).join(';')).join('/')}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    const shoppingItems = shoppingItemsFrom(ctx, sim);
    const nutrition = nutritionSummary(ctx, result.grid);
    const repeats = countRepeats(result.grid);
    const planWarnings = [];
    if (params.budget && totalCost > params.budget) {
      planWarnings.push({ code: 'OVER_BUDGET', message: `Vượt ngân sách ${fmt(totalCost - params.budget)}.` });
    }
    if (repeats > 0) {
      planWarnings.push({ code: 'REPEATED_DISHES', message: `Có ${repeats} lần lặp món để tiết kiệm hoặc do kho món phù hợp còn ít.` });
    }
    for (const slot of ctx.missingSlots) {
      planWarnings.push({ code: 'MISSING_SLOT', slot, message: `Không có món nào cho bữa ${SLOT_LABEL[slot]} sau khi lọc món cần tránh – bữa này để trống.` });
    }

    const warn = [];
    const good = [];
    const info = [];
    if (params.budget && totalCost > params.budget) warn.push({ type: 'warn', text: `Vượt ngân sách ${fmt(totalCost - params.budget)}` });
    if (nutrition.average.kcal < nutrition.target.kcal * 0.85) {
      warn.push({ type: 'warn', text: `Hơi ít năng lượng: ${nutrition.average.kcal} kcal/người/ngày (nên ~${nutrition.target.kcal})` });
    }
    if (nutrition.average.protein < nutrition.target.protein * 0.8) {
      warn.push({ type: 'warn', text: `Hơi ít đạm: ${nutrition.average.protein} g/người/ngày` });
    }
    if (params.budget && totalCost <= params.budget) good.push({ type: 'good', text: `Trong ngân sách (còn dư ${fmt(params.budget - totalCost)})` });
    if (sim.pantryUsedValue >= 1000) good.push({ type: 'good', text: `Tận dụng ${fmt(Math.round(sim.pantryUsedValue))} đồ trong tủ` });
    if (repeats > 0) info.push({ type: 'info', text: `Lặp món ${repeats} lần để tiết kiệm` });
    info.push({ type: 'info', text: `Đi chợ ${ctx.trips.length} lần · ${shoppingItems.length} món cần mua` });

    const allDishNames = [];
    const seenNames = new Set();
    for (const row of result.grid) {
      for (const combo of row) {
        if (!combo) continue;
        for (const d of combo.dishes) {
          if (d.role === 'RICE' || seenNames.has(d.name)) continue;
          seenNames.add(d.name);
          allDishNames.push(d.name);
        }
      }
    }

    const carryover = sim.leftovers
      .filter((l) => !l.spoils && !l.fromPantry)
      .map((l) => ({ ingredientId: l.ing.id, name: l.ing.name, amount: round(l.qty, 0.01), unit: l.ing.unit, value: Math.round(l.qty * l.ing.unitPrice) }));

    options.push({
      label: variant.label,
      allDishNames,
      sampleDishes: allDishNames.slice(0, 4),
      warnings: [...warn, ...good, ...info],
      plan: {
        startDate: ctx.dates[0],
        endDate: ctx.dates[ctx.dates.length - 1],
        days,
        mealSlots: ctx.slots,
        totalCost,
        netCost,
        carryoverValue: Math.round(sim.carryValue),
        mealValue: Math.round(sim.mealValue),
        pantryUsedValue: Math.round(sim.pantryUsedValue),
        wasteValue: Math.round(sim.waste),
        carryover,
        trips: ctx.trips.map((t) => ctx.dates[t]),
        nutrition,
        warnings: planWarnings,
        ...(ctx.missingSlots.length && { missingSlots: ctx.missingSlots }),
      },
      shoppingItems,
    });
  }
  const usedSamples = new Set();
  for (const opt of options) {
    const fresh = opt.allDishNames.filter((n) => !usedSamples.has(n));
    const fallback = opt.allDishNames.filter((n) => usedSamples.has(n));
    opt.sampleDishes = [...fresh, ...fallback].slice(0, 4);
    for (const n of opt.sampleDishes) usedSamples.add(n);
    delete opt.allDishNames;
  }
  return { options, budget: params.budget ?? null };
}

/**
 * Tính toán THẬT (giá đi chợ, trừ tủ bếp, trừ gia vị, dinh dưỡng, lọc sức khỏe) cho thực đơn do AI soạn.
 * Không dùng optimize() — giữ nguyên lịch ăn `daySchedule` (`[{ slot, dishes: [id...] }]`) mà AI đề xuất.
 */
export function evaluateCustomSchedule(params, customRecipes, daySchedule) {
  const index = catalogIndex(params.ingredients);
  const conditions = normalizeConditions(params.healthConditions ?? []);
  const compiledMap = new Map();
  const healthIssues = [];
  for (const r of customRecipes) {
    const c = compileRecipe(r, index);
    compiledMap.set(r.id, c);
    if (conditions.length) {
      const check = healthCheck(c, conditions);
      if (!check.ok) {
        healthIssues.push({
          recipeId: r.id,
          name: r.name,
          issues: check.issues.map((i) => `${i.label}: ${i.reason}`),
        });
      }
    }
  }
  if (healthIssues.length) return { healthIssues };

  const usedSlots = SLOT_ORDER.filter((s) => daySchedule.some((d) => d.slots.some((x) => x.slot === s && x.dishes.length)));
  const ctx = createContext({
    ...params,
    recipes: [],
    days: daySchedule.length,
    mealSlots: usedSlots.length ? usedSlots : params.mealSlots,
  });
  ctx.slots = usedSlots;
  const grid = daySchedule.map((d) => usedSlots.map((slot) => {
    const entry = d.slots.find((x) => x.slot === slot);
    if (!entry?.dishes.length) return null;
    const dishes = entry.dishes.map((id) => compiledMap.get(id)).filter(Boolean);
    return dishes.length ? makeCombo(dishes) : null;
  }));

  const sim = simulate(ctx, grid, { collect: true });
  const totalCost = Math.round(sim.purchaseCost);
  const netCost = Math.round(sim.purchaseCost - sim.carryValue);
  const shoppingItems = shoppingItemsFrom(ctx, sim);
  const nutrition = nutritionSummary(ctx, grid);
  const repeats = countRepeats(grid);
  const days = ctx.dates.map((date, d) => {
    const slots = usedSlots.map((slot, s) => ({ slot, dishes: grid[d][s]?.ids ?? [] })).filter((x) => x.dishes.length);
    return { date, meals: [...new Set(slots.flatMap((x) => x.dishes))], slots };
  });

  const warn = [];
  const good = [];
  const info = [];
  const unverified = hasUnverified([...compiledMap.values()]);
  if (params.budget && totalCost > params.budget) warn.push({ type: 'warn', text: `Vượt ngân sách ${fmt(totalCost - params.budget)}` });
  if (unverified) {
    warn.push({ type: 'warn', text: 'Có nguyên liệu ước tính (chưa có đủ dữ liệu dinh dưỡng)' });
  } else {
    if (nutrition.average.kcal < nutrition.target.kcal * 0.7) {
      warn.push({ type: 'warn', text: `Thiếu năng lượng nghiêm trọng: ${nutrition.average.kcal} kcal/người/ngày (nên ~${nutrition.target.kcal})` });
    } else if (nutrition.average.kcal < nutrition.target.kcal * 0.85) {
      warn.push({ type: 'warn', text: `Hơi ít năng lượng: ${nutrition.average.kcal} kcal/người/ngày (nên ~${nutrition.target.kcal})` });
    }
    if (nutrition.average.protein < nutrition.target.protein * 0.8) {
      warn.push({ type: 'warn', text: `Hơi ít đạm: ${nutrition.average.protein} g/người/ngày` });
    }
  }
  if (params.budget && totalCost <= params.budget) good.push({ type: 'good', text: `Trong ngân sách (còn dư ${fmt(params.budget - totalCost)})` });
  if (sim.pantryUsedValue >= 1000) good.push({ type: 'good', text: `Tận dụng ${fmt(Math.round(sim.pantryUsedValue))} đồ trong tủ` });
  if (repeats > 0) info.push({ type: 'info', text: `Lặp món ${repeats} lần để tiết kiệm` });
  info.push({ type: 'info', text: `Đi chợ ${ctx.trips.length} lần · ${shoppingItems.length} món cần mua` });

  const sampleDishes = [];
  const seenNames = new Set();
  for (const r of customRecipes) {
    if (r.role === 'RICE' || seenNames.has(r.name)) continue;
    seenNames.add(r.name);
    sampleDishes.push(r.name);
    if (sampleDishes.length >= 4) break;
  }

  const planWarnings = [];
  if (params.budget && totalCost > params.budget) planWarnings.push({ code: 'OVER_BUDGET', message: `Vượt ngân sách ${fmt(totalCost - params.budget)}.` });
  if (repeats > 0) planWarnings.push({ code: 'REPEATED_DISHES', message: `Có ${repeats} lần lặp món để tiết kiệm.` });

  const carryover = sim.leftovers
    .filter((l) => !l.spoils && !l.fromPantry)
    .map((l) => ({ ingredientId: l.ing.id, name: l.ing.name, amount: round(l.qty, 0.01), unit: l.ing.unit, value: Math.round(l.qty * l.ing.unitPrice) }));

  return {
    sampleDishes,
    warnings: [...warn, ...good, ...info],
    plan: {
      startDate: ctx.dates[0],
      endDate: ctx.dates[ctx.dates.length - 1],
      days,
      mealSlots: usedSlots,
      totalCost,
      netCost,
      carryoverValue: Math.round(sim.carryValue),
      mealValue: Math.round(sim.mealValue),
      pantryUsedValue: Math.round(sim.pantryUsedValue),
      wasteValue: Math.round(sim.waste),
      carryover,
      trips: ctx.trips.map((t) => ctx.dates[t]),
      nutrition,
      warnings: planWarnings,
    },
    shoppingItems,
  };
}

/** Tóm tắt các nguyên liệu giá rẻ trong danh mục (hỗ trợ lọc purine/muối cơ bản) để trợ lý soạn món mở. */
export function cheapestIngredientsSummary(ingredients, healthConditions = [], { limit = 28 } = {}) {
  const conds = new Set(normalizeConditions(healthConditions));
  return ingredients
    .filter((i) => !i.staple && i.unitPrice > 0)
    .filter((i) => !(conds.has('GOUT') && i.purine === 'high'))
    .filter((i) => !(conds.has('HYPERTENSION') && i.salt > 0.05))
    .map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unit,
      buyStep: i.buyStep,
      pricePerBuyStep: Math.round((i.buyStep || 1) * i.unitPrice),
      kcalPerUnit: i.nutrition ? Math.round((i.nutrition.kcal / (i.nutrition.per || 1)) * 100) / 100 : null,
      group: i.group,
    }))
    .sort((a, b) => a.pricePerBuyStep - b.pricePerBuyStep)
    .slice(0, limit);
}

export { nutritionSummary, makeCombo };
