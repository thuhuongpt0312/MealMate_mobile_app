import { Router } from 'express';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { chat, resetConversation, runPendingAction } from '../services/assistant.js';
import { ToolError } from '../services/assistantTools.js';
import { assistantAvailable } from '../services/gemini.js';
import { HttpError } from '../utils/http.js';

/** Trợ lý AI (Gemini) – làm thay người dùng các thao tác trong app qua hội thoại. */
const router = Router();
router.use(requireAuth);

/**
 * Hàm gọi lại API của chính app bằng token của người đang chat (vòng lặp qua localhost).
 * Nhờ vậy trợ lý đi qua đúng quyền hạn, kiểm tra dữ liệu và chế độ bảo trì như khi người dùng tự bấm.
 */
function apiAs(req) {
  const base = `http://127.0.0.1:${req.socket.localPort}/api`;
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { Authorization: `Bearer ${req.token}`, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new ToolError(data.error ?? `Lỗi ${res.status}`);
      if (data.details) err.details = data.details;
      throw err;
    }
    return data;
  };
}

router.get('/status', (req, res) => {
  res.json({ enabled: assistantAvailable(), model: config.geminiModel });
});

/**
 * Gửi tin nhắn. Mặc định trả JSON khi xong.
 * Gửi header `Accept: application/x-ndjson` để nhận tiến trình từng dòng:
 *   {"type":"tool","label":"Tạo thực đơn 7 ngày"} … {"type":"done","result":{…}} hoặc {"type":"error","status":502,"error":"…"}
 */
router.post('/chat', async (req, res) => {
  if (!assistantAvailable()) throw new HttpError(503, 'Trợ lý AI chưa được cấu hình (thiếu GEMINI_API_KEY)');
  const { message, conversationId, client } = req.body ?? {};
  const options = {
    user: req.user,
    api: apiAs(req),
    message,
    conversationId: typeof conversationId === 'string' ? conversationId : undefined,
    client: client && typeof client === 'object' ? client : {},
  };
  if (!req.get('Accept')?.includes('application/x-ndjson')) {
    res.json(await chat(options));
    return;
  }

  res.status(200).set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  const write = (event) => res.write(`${JSON.stringify(event)}\n`);
  try {
    const result = await chat({ ...options, onEvent: write });
    write({ type: 'done', result });
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    write({ type: 'error', status, error: status === 500 ? 'Lỗi máy chủ' : err.message, ...(err.details && { details: err.details }), ...(err.code && { code: err.code }) });
  }
  res.end();
});

/** Bấm nút trên thẻ của trợ lý (thêm món vào thực đơn, lưu tùy chọn…): chạy ngay, không gọi lại Gemini. */
router.post('/actions/:id', async (req, res) => {
  const client = req.body?.client;
  res.json(await runPendingAction({ user: req.user, api: apiAs(req), actionId: req.params.id, client: client && typeof client === 'object' ? client : {} }));
});

router.delete('/conversations/:id', (req, res) => {
  resetConversation(req.user.id, req.params.id);
  res.status(204).end();
});

export default router;
