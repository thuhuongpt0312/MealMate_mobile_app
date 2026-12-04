// Thêm đồ vào tủ bếp (dùng chung cho nhập tay, nhập 1 dòng, quét hóa đơn / ảnh đồ mua).
import { newId, store } from '../data/store.js';
import { addDays, today } from '../utils/time.js';
import { catalogIndex, findCatalogByName } from './recipeView.js';
import { normalizeQuantity } from './shoppingListBuilder.js';

/** Gắn nguyên liệu chuẩn (để MealMate dùng được khi lên món) và hạn dùng mặc định nếu chưa nhập. */
export function withCatalog(input, { source = 'manual' } = {}) {
  const cat = (input.ingredientId && store.findIngredient(input.ingredientId))
    || findCatalogByName(catalogIndex(store.listIngredients()), input.name);
  return {
    ...input,
    ...(cat && { ingredientId: cat.id }),
    ...(input.expiresOn === undefined && cat && { expiresOn: addDays(today(), cat.shelfLifeFridgeDays) }),
    addedOn: today(),
    source,
  };
}

/**
 * Thêm 1 dòng vào tủ; trùng tên + đơn vị (kể cả kg↔g, l↔ml) và cùng hạn dùng thì cộng dồn vào dòng cũ,
 * khác hạn dùng thì tách dòng (để dùng lô sắp hết hạn trước). Trả về dòng đã lưu (`merged: true` nếu cộng dồn).
 */
export function addPantryItem(userId, input) {
  const items = store.getPantry(userId);
  const incoming = normalizeQuantity(input.name, input.amount, input.unit);
  // Không gộp vào lô mua từ danh sách đi chợ: bỏ tick "đã mua" sẽ rút nguyên lô đó ra khỏi tủ
  const existing = items.find((i) => !i.shoppingItemId && normalizeQuantity(i.name, i.amount, i.unit).key === incoming.key
    && (i.expiresOn ?? null) === (input.expiresOn ?? null));
  if (existing) {
    const { factor } = normalizeQuantity(existing.name, existing.amount, existing.unit);
    existing.amount = Math.round((existing.amount + incoming.amount / factor) * 100) / 100;
    store.setPantry(userId, items);
    return { ...existing, merged: true };
  }
  const item = { id: newId(), ...input };
  store.setPantry(userId, [...items, item]);
  return item;
}
