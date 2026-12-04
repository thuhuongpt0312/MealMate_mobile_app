import { Router } from 'express';
import { MEAL_SLOTS } from '../data/seed.js';
import { store } from '../data/store.js';
import { optionalAuth } from '../middleware/auth.js';
import { planRecipe } from '../services/planService.js';
import { HEALTH_CONDITIONS, healthCheck } from '../services/health.js';
import { catalogIndex, compileRecipe, publicRecipe } from '../services/recipeView.js';
import { HttpError } from '../utils/http.js';
import { isKeyOf } from '../utils/validate.js';

const router = Router();

/** GET /api/recipes?slot=LUNCH&q=gà&maxPrice=40000 – chỉ trả món đã duyệt (published), giá/calo tính từ catalog. */
router.get('/', (req, res) => {
  const { slot, q, maxPrice, health } = req.query;
  // health=GOUT,LIVER → chỉ món hợp với các tình trạng này
  const conditions = typeof health === 'string' && health ? health.split(',').map((x) => x.trim()) : [];
  if (conditions.some((k) => !isKeyOf(HEALTH_CONDITIONS, k))) throw new HttpError(400, 'health không hợp lệ', { allowed: Object.keys(HEALTH_CONDITIONS) });
  if (slot && !isKeyOf(MEAL_SLOTS, slot)) throw new HttpError(400, 'slot không hợp lệ', { allowed: Object.keys(MEAL_SLOTS) });
  let priceLimit = null;
  if (maxPrice !== undefined && maxPrice !== '') {
    priceLimit = Number(maxPrice);
    if (!Number.isFinite(priceLimit) || priceLimit < 0) throw new HttpError(400, 'maxPrice phải là số không âm');
  }

  const index = catalogIndex(store.listIngredients());
  const keyword = typeof q === 'string' ? q.trim().toLowerCase() : '';
  const recipes = store.listRecipes()
    .filter((r) => r.status === 'published' && r.role !== 'RICE' && (!keyword || String(r.name).toLowerCase().includes(keyword)))
    .filter((r) => !conditions.length || healthCheck(compileRecipe(r, index), conditions).ok)
    .map((r) => publicRecipe(r, index))
    .filter((r) => (!slot || r.slots.includes(slot)) && (priceLimit === null || r.pricePerServing <= priceLimit));
  res.json({ items: recipes, total: recipes.length });
});

// S08 · Chi tiết món. Món đã ẩn/xóa vẫn xem được nếu nằm trong thực đơn của người gọi.
router.get('/:id', optionalAuth, (req, res) => {
  const recipe = store.findRecipe(req.params.id);
  if (recipe?.status === 'published') return res.json(publicRecipe(recipe, catalogIndex(store.listIngredients())));
  if (req.user) {
    const plan = store.listMealPlans(req.user.id).find((p) => p.days.some((d) => d.meals.includes(req.params.id)));
    if (plan) return res.json(planRecipe(plan, req.params.id));
  }
  throw new HttpError(404, 'Không tìm thấy món');
});

export default router;
