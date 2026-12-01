import { ERROR_CODES, HttpError } from '../utils/http.js';

export function notFound(req, res) {
  res.status(404).json({ error: `Không tìm thấy ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.code && { code: err.code }), details: err.details });
  }
  // Lỗi từ express.json (body-parser): JSON hỏng, body quá lớn, charset lạ…
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Body không phải JSON hợp lệ' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Dữ liệu gửi lên quá lớn', code: ERROR_CODES.PAYLOAD_TOO_LARGE });
  }
  if (Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.expose ? err.message : 'Yêu cầu không hợp lệ' });
  }
  console.error(err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
}
