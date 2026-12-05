/**
 * Harness · Tác vụ "đọc đồ vừa mua": ảnh hóa đơn siêu thị, ảnh chụp màn hình đơn hàng online,
 * hoặc ảnh đồ mua ở chợ (không có hóa đơn) → bản nháp để người dùng xác nhận → cất vào tủ bếp.
 *
 *   1. Model đọc ảnh, trả từng dòng hàng theo khuôn cố định (tên, lượng, đơn vị, thành tiền).
 *   2. Harness nhận diện nguyên liệu (ingredientResolver: khớp danh mục, tên lạ thì AI phân loại / tạo mới),
 *      tính hạn dùng theo nhóm bảo quản. Bản nháp giữ ở server.
 *   3. Người dùng xác nhận (bỏ dòng sai, sửa lượng) → cất vào tủ, ghi chi tiêu thật + giá thật,
 *      tự tick các món tương ứng trong danh sách đi chợ.
 * Không lưu ảnh (có thể chứa số thẻ, số điện thoại tích điểm) – chỉ lưu các dòng hàng.
 */
import { randomUUID } from 'node:crypto';
import { newId, store } from '../data/store.js';
import { HttpError } from '../utils/http.js';
import { addDays, isValidApiDate, today } from '../utils/time.js';
import { aiAvailable, generateJson } from './gemini.js';
import { defaultExpiry, resolveIngredients, STORAGE_CLASSES } from './ingredientResolver.js';
import { addPantryItem } from './pantryService.js';
import { toIngredientUnit } from './recipeView.js';

const DRAFT_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_LINES = 80;
const RATE_LIMIT = { max: 30, windowMs: 60 * 60 * 1000 };
const LINE_UNITS = ['g', 'ml', 'quả', 'bó', 'miếng', 'hộp', 'gói', 'hũ', 'chai', 'lon', 'ổ', 'cây', 'củ', 'con', 'trái', 'vỉ', 'túi', 'khay', 'cái'];

/** Bản nháp đang chờ xác nhận: id → { id, userId, …, items, expiresAt, committed } */
const drafts = new Map();
const usage = new Map();

const READ_SCHEMA = {
  type: 'OBJECT',
  properties: {
    kind: { type: 'STRING', enum: ['receipt', 'order', 'groceries', 'pantry', 'other'], description: 'receipt = hóa đơn giấy; order = ảnh chụp màn hình đơn hàng online; groceries = ảnh đồ ăn vừa mua ở chợ; pantry = ảnh đồ đang để sẵn trong tủ lạnh/kệ bếp; other = không phải các loại trên' },
    store: { type: 'STRING', nullable: true },
    date: { type: 'STRING', nullable: true, description: 'Ngày mua dạng YYYY-MM-DD, null nếu không có' },
    total: { type: 'INTEGER', nullable: true, description: 'Tổng tiền thanh toán (đồng)' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING', description: 'Nguyên văn tên trên hóa đơn, hoặc mô tả ngắn thứ nhìn thấy trong ảnh' },
          name: { type: 'STRING', description: 'Tên thường gọi tiếng Việt có dấu, ngắn gọn, KHÔNG thương hiệu, KHÔNG quy cách. Ví dụ "thịt heo xay", "cà chua", "sữa tươi không đường"' },
          amount: { type: 'NUMBER', description: 'Tổng lượng đã mua tính theo unit' },
          unit: { type: 'STRING', enum: LINE_UNITS },
          price: { type: 'INTEGER', nullable: true, description: 'Thành tiền của dòng (đồng), null nếu không có giá' },
          food: { type: 'BOOLEAN', description: 'true nếu là thực phẩm, đồ nấu ăn, đồ uống' },
          confident: { type: 'BOOLEAN', description: 'false nếu chữ mờ hoặc lượng chỉ là ước lượng' },
        },
        required: ['text', 'name', 'amount', 'unit', 'food', 'confident'],
      },
    },
  },
  required: ['kind', 'items'],
};

const READ_SYSTEM = `Bạn đọc ảnh đồ vừa mua cho ứng dụng tủ bếp MealMate (Việt Nam). Trả về từng món hàng.

Hóa đơn siêu thị / cửa hàng (Bách Hóa Xanh, WinMart, Co.op, Circle K…) và ảnh chụp màn hình đơn hàng online:
- Tên hàng thường viết tắt, không dấu, kèm thương hiệu và quy cách: đọc ra "name" là tên thường gọi có dấu, bỏ thương hiệu và quy cách.
- Hàng cân ký (số lượng dạng 0,352 hoặc 0.352 kg): amount = 352, unit = "g".
- Quy cách trong tên (300G, 1KG, 500ML, VỈ 10, LỐC 4): hàng cân/đong thì amount = số lượng × quy cách theo g/ml
  (2 gói thịt 300G → 600 g); hàng bán theo hộp/gói/chai thì giữ đơn vị đếm (4 hộp sữa 180ml → 4 hộp); vỉ trứng 10 → 10 quả.
- price = thành tiền của dòng. Bỏ qua các dòng giảm giá, khuyến mãi, VAT, tổng cộng, tiền khách đưa, tiền thối.
- Túi nilon, khăn giấy, nước rửa chén, đồ gia dụng: vẫn liệt kê nhưng food = false.
Ảnh đồ ăn thật (đồ mua ở chợ bày ra bàn, không có hóa đơn):
- Liệt kê từng thứ nhìn thấy, ước lượng lượng theo cách người Việt mua (1 bó rau, khoảng 300 g thịt, 6 quả cà chua),
  price = null, confident = false nếu chỉ ước lượng.
Ảnh đồ đang có sẵn trong tủ lạnh / kệ bếp: dùng kind = "pantry", price = null, confident = false nếu chỉ ước lượng.
Không đọc được thì bỏ qua dòng đó. Không bịa món không có trong ảnh. Ảnh không liên quan đến đồ ăn thì kind = "other", items rỗng.`;

function rateLimit(userId, now = Date.now()) {
  const recent = (usage.get(userId) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  if (recent.length >= RATE_LIMIT.max) throw new HttpError(429, 'Bạn quét hơi nhiều, thử lại sau ít phút');
  recent.push(now);
  usage.set(userId, recent);
}

function sweep(now = Date.now()) {
  for (const [id, d] of drafts) if (now > d.expiresAt) drafts.delete(id);
}

const publicDraft = ({ userId, expiresAt, committed, ...draft }) => ({
  ...draft,
  items: draft.items.map(({ observedPrice, ...item }) => item),
});

/** Đọc ảnh → bản nháp (chưa ghi gì vào tủ). */
export async function scanPurchase(userId, { data, mimeType }) {
  if (!aiAvailable()) throw new HttpError(503, 'Tính năng quét cần cấu hình AI (thiếu GEMINI_API_KEY)');
  rateLimit(userId);
  sweep();

  const read = await generateJson({
    task: 'read_purchase',
    system: READ_SYSTEM,
    schema: READ_SCHEMA,
    parts: [{ text: `Hôm nay là ${today()}. Đọc ảnh này.` }, { inlineData: { mimeType, data } }],
  });
  const lines = (Array.isArray(read?.items) ? read.items : [])
    .filter((l) => l && typeof l.name === 'string' && l.name.trim() && Number(l.amount) > 0)
    .slice(0, MAX_LINES)
    .map((l) => ({
      text: String(l.text ?? l.name).slice(0, 120),
      name: l.name.trim().slice(0, 60),
      amount: Math.round(Number(l.amount) * 100) / 100,
      unit: LINE_UNITS.includes(l.unit) ? l.unit : 'g',
      price: Number.isFinite(l.price) && l.price > 0 ? Math.round(l.price) : null,
      food: l.food !== false,
      confident: l.confident !== false,
    }));

  const kind = ['receipt', 'order', 'groceries', 'pantry', 'other'].includes(read?.kind) ? read.kind : 'receipt';
  const date = isValidApiDate(read?.date) && read.date <= today() && read.date >= addDays(today(), -60) ? read.date : today();
  const food = lines.filter((l) => l.food);
  const resolved = await resolveIngredients(food.map((l, i) => ({
    key: String(i), name: l.name, text: l.text, observed: { amount: l.amount, unit: l.unit, price: l.price },
  })));

  const items = [];
  const skipped = lines.filter((l) => !l.food).map((l) => ({ text: l.text, reason: 'Không phải thực phẩm' }));
  food.forEach((line, i) => {
    const r = resolved.get(String(i));
    if (r && r.food === false) {
      skipped.push({ text: line.text, reason: 'Không phải thực phẩm' });
      return;
    }
    const ing = r?.ing ?? null;
    const frozen = Boolean(ing && STORAGE_CLASSES[ing.storage]?.frozen);
    items.push({
      key: String(items.length),
      text: line.text,
      name: ing?.name ?? line.name,
      ingredientId: ing?.id ?? null,
      isNew: Boolean(r?.created),
      amount: line.amount,
      unit: line.unit,
      price: line.price,
      expiresOn: defaultExpiry(ing, date, addDays),
      ...(frozen && { frozen: true }),
      confident: line.confident,
      // Bộ lên món dùng được dòng này không (quy đổi được sang đơn vị chuẩn của nguyên liệu)
      usable: Boolean(ing && toIngredientUnit(line.amount, line.unit, ing) !== null),
    });
  });

  const draft = {
    id: randomUUID(),
    userId,
    kind,
    store: typeof read?.store === 'string' ? read.store.slice(0, 80) : null,
    date,
    total: Number.isFinite(read?.total) && read.total > 0 ? Math.round(read.total) : null,
    items,
    skipped,
    createdAt: new Date().toISOString(),
    expiresAt: Date.now() + DRAFT_TTL_MS,
    committed: false,
  };
  drafts.set(draft.id, draft);
  return publicDraft(draft);
}

const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};

const COMMIT_MODES = ['purchase', 'inventory'];

/**
 * Xác nhận bản nháp: `edits` = các dòng người dùng giữ lại [{ key, amount?, unit?, expiresOn? }].
 * `mode`: 'purchase' (cất vào tủ, ghi chi tiêu + giá thật, tick danh sách đi chợ) hoặc
 *         'inventory' (chỉ cất vào tủ đồ đang có sẵn, không ghi chi tiêu/giá/tick đi chợ).
 */
export function commitPurchase(userId, draftId, edits, { mode = 'purchase' } = {}) {
  sweep();
  const draft = drafts.get(draftId);
  if (!draft || draft.userId !== userId) throw new HttpError(404, 'Bản quét đã hết hạn hoặc không tồn tại, hãy quét lại');
  if (draft.committed) throw new HttpError(409, 'Bản quét này đã được cất vào tủ');
  if (!COMMIT_MODES.includes(mode)) throw new HttpError(400, 'mode phải là purchase hoặc inventory');
  if (!Array.isArray(edits)) throw new HttpError(400, 'items phải là danh sách các dòng giữ lại');

  const byKey = new Map(draft.items.map((i) => [i.key, i]));
  const kept = [];
  for (const edit of edits) {
    const item = byKey.get(String(edit?.key));
    if (!item) throw new HttpError(400, `Không có dòng ${edit?.key} trong bản quét`);
    const amount = edit.amount ?? item.amount;
    if (typeof amount !== 'number' || !(amount > 0) || amount > 1_000_000) throw new HttpError(400, `Số lượng của "${item.name}" không hợp lệ`);
    const unit = edit.unit ?? item.unit;
    if (typeof unit !== 'string' || !unit.trim() || unit.length > 20) throw new HttpError(400, `Đơn vị của "${item.name}" không hợp lệ`);
    const expiresOn = edit.expiresOn === undefined ? item.expiresOn : edit.expiresOn;
    if (expiresOn !== null && !isValidApiDate(expiresOn)) throw new HttpError(400, 'expiresOn phải dạng YYYY-MM-DD');
    kept.push({ ...item, amount: Math.round(amount * 100) / 100, unit: unit.trim(), expiresOn });
  }

  const isPurchase = mode === 'purchase';
  const purchaseId = isPurchase ? newId() : null;
  const source = !isPurchase ? 'photo' : draft.kind === 'groceries' ? 'photo' : 'receipt';
  const added = kept.map((item) => addPantryItem(userId, {
    name: item.name,
    amount: item.amount,
    unit: item.unit,
    ...(item.ingredientId && { ingredientId: item.ingredientId }),
    expiresOn: item.expiresOn ?? null,
    ...(item.frozen && { frozen: true }),
    addedOn: today(),
    source,
    ...(purchaseId && { purchaseId }),
  }));

  let purchase = null;
  let ticked = 0;
  if (isPurchase) {
    // Chi tiêu thật + giá thật (giá lấy từ bản nháp server đọc, không lấy từ client)
    purchase = store.addPurchase({
      id: purchaseId,
      userId,
      kind: draft.kind,
      store: draft.store,
      date: draft.date,
      total: draft.total ?? (kept.reduce((s, i) => s + (i.price ?? 0), 0) || null),
      items: kept.map(({ ingredientId, name, amount, unit, price }) => ({ ingredientId, name, amount, unit, price })),
      createdAt: new Date().toISOString(),
    });
    const observations = [];
    for (const item of kept) {
      const ing = item.ingredientId && store.findIngredient(item.ingredientId);
      const original = byKey.get(item.key);
      if (!ing || !(original.price > 0)) continue;
      const qty = toIngredientUnit(original.amount, original.unit, ing);
      if (qty) observations.push({ ingredientId: ing.id, unitPrice: original.price / qty, date: draft.date, store: draft.store, userId });
    }
    store.addPriceObservations(observations);
    // Nguyên liệu AI tạo: giá tham khảo = trung vị các lần mua thật gần nhất
    for (const id of new Set(observations.map((o) => o.ingredientId))) {
      const ing = store.findIngredient(id);
      if (ing?.source !== 'ai') continue;
      const recent = store.listPriceObservations(id).slice(-20).map((o) => o.unitPrice);
      store.updateIngredient(id, { unitPrice: Math.round(median(recent) * 100) / 100 });
    }

    // Tick "đã mua" các món tương ứng trong danh sách đi chợ còn dùng (không cất thêm vào tủ lần nữa)
    const keptIds = new Set(kept.map((i) => i.ingredientId).filter(Boolean));
    for (const plan of store.listMealPlans(userId)) {
      if (plan.endDate && plan.endDate < draft.date) continue;
      const list = store.getShoppingList(plan.id) ?? [];
      let changed = false;
      for (const row of list) {
        if (row.bought || !row.ingredientId || !keptIds.has(row.ingredientId)) continue;
        Object.assign(row, { bought: true, boughtVia: 'receipt', purchaseId });
        ticked++;
        changed = true;
      }
      if (changed) store.setShoppingList(plan.id, list);
    }
  }

  draft.committed = true;
  return { added, purchase, ticked };
}

/** Cho test: xóa bản nháp và giới hạn tần suất. */
export function resetScans() {
  drafts.clear();
  usage.clear();
}
