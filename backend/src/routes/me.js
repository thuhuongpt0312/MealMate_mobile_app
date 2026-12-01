import { Router } from 'express';
import { newId, store } from '../data/store.js';
import { requireAuth } from '../middleware/auth.js';
import { publicUser } from '../services/auth.js';
import { normalizeQuantity } from '../services/shoppingListBuilder.js';
import { HttpError } from '../utils/http.js';
import {
  requireFields, requireNumberInRange, requirePositiveNumber, requireStringArray, requireText,
} from '../utils/validate.js';

/** Dữ liệu riêng của người đang đăng nhập: hồ sơ, tùy chọn (S03, S16), tủ bếp (S10), thông báo (S13). */
const router = Router();
router.use(requireAuth);

const MAX_AMOUNT = 1_000_000;

// --- Hồ sơ ---
router.patch('/profile', (req, res) => {
  const name = requireText(req.body?.name, 'Họ và tên', { max: 60 });
  const user = store.updateUser(req.user.id, { name });
  res.json({ user: publicUser(user) });
});

// --- Thông báo admin gửi tới người dùng ---
router.get('/notifications', (req, res) => {
  const items = store.listNotifications()
    .filter((n) => (n.target ?? 'all') === 'all')
    .map(({ id, title, body, sentAt }) => ({ id, title, body, sentAt }));
  res.json({ items, total: items.length });
});

// --- Tùy chọn cá nhân ---
router.get('/preferences', (req, res) => {
  res.json(store.getPreferences(req.user.id));
});

router.put('/preferences', (req, res) => {
  const current = store.getPreferences(req.user.id);
  const { servings, goal, weeklyBudget, tastes, avoid } = req.body ?? {};
  const { maxServings } = store.getSettings();
  if (servings !== undefined) requireNumberInRange(servings, 'Số người', 1, maxServings, { integer: true });
  if (weeklyBudget !== undefined) requireNumberInRange(weeklyBudget, 'Ngân sách tuần', 1, 1_000_000_000, { integer: true });

  const next = {
    ...current,
    ...(servings !== undefined && { servings }),
    ...(goal !== undefined && { goal: requireText(goal, 'Mục tiêu', { max: 60 }) }),
    ...(weeklyBudget !== undefined && { weeklyBudget }),
    ...(tastes !== undefined && { tastes: requireStringArray(tastes, 'tastes') }),
    ...(avoid !== undefined && { avoid: requireStringArray(avoid, 'avoid') }),
  };
  store.setPreferences(req.user.id, next);
  res.json(next);
});

// --- Tủ bếp ---
function pantryInput(body, { partial }) {
  if (!partial) requireFields(body, ['name', 'amount', 'unit']);
  const out = {};
  if (body.name !== undefined) out.name = requireText(body.name, 'Tên nguyên liệu', { max: 60 });
  if (body.amount !== undefined) {
    requirePositiveNumber(body.amount, 'Số lượng');
    if (body.amount > MAX_AMOUNT) throw new HttpError(400, `Số lượng tối đa ${MAX_AMOUNT}`);
    out.amount = Math.round(body.amount * 100) / 100;
  }
  if (body.unit !== undefined) out.unit = requireText(body.unit, 'Đơn vị', { max: 20 });
  return out;
}

router.get('/pantry', (req, res) => {
  const items = store.getPantry(req.user.id);
  res.json({ items, total: items.length });
});

/** Thêm nguyên liệu; trùng tên + đơn vị (kể cả kg↔g, l↔ml) thì cộng dồn vào dòng cũ. */
router.post('/pantry', (req, res) => {
  const input = pantryInput(req.body ?? {}, { partial: false });
  const items = store.getPantry(req.user.id);
  const incoming = normalizeQuantity(input.name, input.amount, input.unit);
  const existing = items.find((i) => normalizeQuantity(i.name, i.amount, i.unit).key === incoming.key);
  if (existing) {
    const { factor } = normalizeQuantity(existing.name, existing.amount, existing.unit);
    existing.amount = Math.round((existing.amount + incoming.amount / factor) * 100) / 100;
    store.setPantry(req.user.id, items);
    return res.status(200).json({ ...existing, merged: true });
  }
  const item = { id: newId(), ...input };
  store.setPantry(req.user.id, [...items, item]);
  res.status(201).json(item);
});

router.patch('/pantry/:id', (req, res) => {
  const items = store.getPantry(req.user.id);
  const item = items.find((i) => i.id === req.params.id);
  if (!item) throw new HttpError(404, 'Không tìm thấy nguyên liệu trong tủ');
  Object.assign(item, pantryInput(req.body ?? {}, { partial: true }));
  store.setPantry(req.user.id, items);
  res.json(item);
});

router.delete('/pantry/:id', (req, res) => {
  const items = store.getPantry(req.user.id);
  if (!items.some((i) => i.id === req.params.id)) throw new HttpError(404, 'Không tìm thấy nguyên liệu trong tủ');
  store.setPantry(req.user.id, items.filter((i) => i.id !== req.params.id));
  res.status(204).end();
});

export default router;
