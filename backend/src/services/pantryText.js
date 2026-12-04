/**
 * Hiểu 1 dòng chữ người dùng gõ nhanh về đồ trong tủ bếp, ví dụ:
 *   "trứng 10, 4 quả cà chua, 3 lạng ba chỉ, 2 bìa đậu, 1 bó rau muống, nửa ký gạo"
 * → [{ name: 'Trứng gà', amount: 10, unit: 'quả', ingredientId: 'trung-ga' }, …]
 *
 * Không cần AI: khớp tên theo danh mục nguyên liệu chuẩn (tên + tên gọi khác, có dấu hoặc không dấu),
 * số lượng có thể đứng trước hoặc sau tên, đơn vị theo cách nói ngoài chợ (lạng, ký, bìa, vỉ, chục…).
 */
import { findCatalogByName, norm, plain, toIngredientUnit } from './recipeView.js';

const MAX_CHUNKS = 30;

/** Đơn vị nhận ra được (dài trước để "kg" không bị hiểu thành "k" + "g"). */
const UNIT_WORDS = [
  'kg', 'ký', 'kí', 'ki', 'ky', 'cân', 'lạng', 'lang', 'gram', 'gam', 'gr', 'g', 'lít', 'lit', 'ml', 'l',
  'quả', 'trái', 'bó', 'củ', 'cây', 'gói', 'hộp', 'hũ', 'miếng', 'bìa', 'ổ', 'con', 'chai', 'lon', 'bịch', 'túi',
  'vỉ', 'chục', 'tép', 'bắp', 'bông', 'khúc', 'cái',
].sort((a, b) => b.length - a.length);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUMBER = String.raw`(\d+(?:[.,]\d+)?(?:\/\d+)?|nửa|nua)`;
const UNIT = `(${UNIT_WORDS.map(escape).join('|')})`;
// Số + đơn vị (tùy chọn); đơn vị phải đứng riêng (không ăn mất chữ đầu của tên, ví dụ "2 cà" ≠ "2 c" + "à")
const QTY_RE = new RegExp(String.raw`(?:^|\s)${NUMBER}\s*(?:${UNIT}(?=$|[\s,.;:)]))?`, 'iu');
// Đơn vị đứng một mình ở đầu, không có số ("bó rau muống", "vỉ trứng") = 1 đơn vị
const LEADING_UNIT_RE = new RegExp(String.raw`^${UNIT}\s+`, 'iu');

/** Tên ngắn hay gõ nhưng dễ khớp nhầm → chỉ định nguyên liệu thường gặp nhất. */
const SHORT_NAMES = { thit: 'thit-heo-nac', 'thit lon': 'thit-heo-nac', dau: 'dau-hu', 'dau phu': 'dau-hu', ga: 'dui-ga', hanh: 'hanh-la', rau: null, ca: null };
const FILLER = /^(?:có|co|còn|con|khoảng|khoang|tầm|tam|mua|thêm|them)\s+/iu;

function parseNumber(raw) {
  const t = plain(raw);
  if (t === 'nua') return 0.5;
  if (t.includes('/')) {
    const [a, b] = t.split('/').map(Number);
    return b ? a / b : NaN;
  }
  return Number(t.replace(',', '.'));
}

/** Lượng mặc định khi người dùng chỉ gõ tên ("trứng", "cà chua"). */
function defaultAmount(ing) {
  if (ing.id === 'trung-ga') return 10;
  if (ing.unit === 'g' || ing.unit === 'ml') return Math.max(ing.buyStep || 0, 200);
  return Math.max(1, ing.buyStep || 1);
}

/** Tách 1 cụm ("3 lạng ba chỉ") thành { name, amount, unit } (amount/unit có thể null). */
function splitChunk(chunk) {
  let text = chunk.replace(/^[-*•+]\s*/, '').trim();
  let amount = null;
  let unit = null;
  const m = QTY_RE.exec(text);
  if (m) {
    amount = parseNumber(m[1]);
    unit = m[2] ?? null;
    text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim();
  }
  if (!unit) {
    const lead = LEADING_UNIT_RE.exec(text);
    if (lead) {
      unit = lead[1];
      text = text.slice(lead[0].length);
    }
  }
  text = text.replace(FILLER, '').replace(/\s+/g, ' ').replace(/^[,.;:]+|[,.;:]+$/g, '').trim();
  return { name: text, amount, unit: unit && norm(unit) };
}

function findIngredient(index, name) {
  const key = plain(name);
  if (key in SHORT_NAMES) return SHORT_NAMES[key] ? index.byId.get(SHORT_NAMES[key]) ?? null : null;
  return findCatalogByName(index, name);
}

/**
 * Phân tích cả dòng. Trả về:
 * - `items`: [{ text, name, amount, unit, ingredientId, guessed?, usable }] – `usable` = bộ lên thực đơn dùng được
 *   (quy đổi được sang đơn vị chuẩn), `guessed` = người dùng không ghi số lượng, MealMate tự ước lượng.
 * - `unknown`: các cụm không nhận ra nguyên liệu (để người dùng nhập tay).
 */
export function parsePantryText(text, index) {
  const chunks = String(text ?? '')
    .split(/[,;\n]+|\s+(?:và|va)\s+|\s\+\s/iu)
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, MAX_CHUNKS);
  const items = [];
  const unknown = [];
  for (const chunk of chunks) {
    const { name, amount, unit } = splitChunk(chunk);
    const ing = name ? findIngredient(index, name) : null;
    if (ing?.staple) continue; // gia vị cơ bản (nước mắm, dầu ăn…) luôn coi như có sẵn, không cần theo dõi
    if (!ing || (amount !== null && !(amount > 0))) {
      unknown.push(chunk);
      continue;
    }
    let outAmount = amount ?? (unit ? 1 : defaultAmount(ing));
    let outUnit = unit ?? ing.unit;
    let usable = toIngredientUnit(outAmount, outUnit, ing) !== null;
    if (!usable && amount === null) {
      // "1 hộp thịt" không quy đổi được → dùng lượng mặc định theo đơn vị chuẩn
      outAmount = defaultAmount(ing);
      outUnit = ing.unit;
      usable = true;
    }
    items.push({
      text: chunk,
      name: ing.name,
      amount: Math.round(outAmount * 100) / 100,
      unit: outUnit,
      ingredientId: ing.id,
      ...(amount === null && unit === null && { guessed: true }),
      usable,
    });
  }
  return { items, unknown };
}
