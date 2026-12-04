import { Router } from 'express';
import { store } from '../data/store.js';

/** Thông tin hệ thống công khai cho client (giới hạn số người, bảo trì, ngân sách mặc định). */
const router = Router();

router.get('/', (req, res) => {
  const { maxServings, maintenanceMode, defaultWeeklyBudget } = store.getSettings();
  res.json({ maxServings, maintenanceMode, defaultWeeklyBudget });
});

export default router;
