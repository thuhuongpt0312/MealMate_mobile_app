import { Router } from 'express';
import { store } from '../data/store.js';
import { assistantAvailable } from '../services/gemini.js';

/** Thông tin hệ thống công khai cho client (giới hạn số người, bảo trì, ngân sách mặc định, có trợ lý AI không). */
const router = Router();

router.get('/', (req, res) => {
  const { maxServings, maintenanceMode, defaultWeeklyBudget } = store.getSettings();
  res.json({ maxServings, maintenanceMode, defaultWeeklyBudget, assistantEnabled: assistantAvailable() });
});

export default router;
