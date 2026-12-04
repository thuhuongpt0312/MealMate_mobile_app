import { Router } from 'express';
import { store } from '../data/store.js';

/** Danh mục nguyên liệu công khai (gợi ý tên khi nhập tủ bếp, đơn vị chuẩn, xem trước giá/calo khi soạn món). */
const router = Router();

router.get('/', (req, res) => {
  // Giá chợ tham khảo + dinh dưỡng: công khai để người dùng thấy MealMate tính tiền / calo từ đâu
  const items = store.listIngredients().map(({ id, name, unit, group, unitPrice, buyStep, shelfLifeFridgeDays, staple, aliases, nutrition }) => ({
    id, name, unit, group, unitPrice, buyStep: buyStep ?? 0, shelfLifeFridgeDays, staple: Boolean(staple), aliases: aliases ?? [], nutrition: nutrition ?? null,
  }));
  res.json({ items, total: items.length });
});

export default router;
