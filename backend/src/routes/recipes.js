import { Router } from 'express';
import { MEAL_SLOTS } from '../data/seed.js';
import { store } from '../data/store.js';
import { optionalAuth } from '../middleware/auth.js';
import { HttpError } from '../utils/http.js';
import { isKeyOf } from '../utils/validate.js';
import { planRecipe } from './mealPlans.js';

const router = Router();

/** GET /api/recipes?slot=LUNCH&q=gà&maxPrice=40000 – chỉ trả món đã duyệt (published). */
router.get('/', (req, res) => {
  const { slot, q, maxPrice } = req.query;
  if (slot && !isKeyOf(MEAL_SLOTS, slot)) throw new HttpError(400, 'slot không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
  let priceLimit = null;
  if (maxPrice !== undefined && maxPrice !== '') {
    priceLimit = Number(maxPrice);
    if (!Number.isFinite(priceLimit) || priceLimit < 0) throw new HttpError(400, 'maxPrice phải là số không âm');
  }

  const keyword = typeof q === 'string' ? q.trim().toLowerCase() : '';
  const recipes = store.listRecipes().filter((r) =>
    r.status === 'published'
    && (!slot || r.slot === slot)
    && (!keyword || String(r.name).toLowerCase().includes(keyword))
    && (priceLimit === null || r.pricePerServing <= priceLimit));
  res.json({ items: recipes, total: recipes.length });
});

// S08 · Chi tiết món. Món đã ẩn/xóa vẫn xem được nếu nằm trong thực đơn của người gọi.
router.get('/:id', optionalAuth, (req, res) => {
  const recipe = store.findRecipe(req.params.id);
  if (recipe?.status === 'published') return res.json(recipe);
  if (req.user) {
    const plan = store.listMealPlans(req.user.id).find((p) => p.days.some((d) => d.meals.includes(req.params.id)));
    if (plan) return res.json(planRecipe(plan, req.params.id));
  }
  throw new HttpError(404, 'Không tìm thấy món');
});

export default router;
