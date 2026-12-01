/**
 * Lỗi có mã HTTP, ném ra trong route để errorHandler trả về JSON. Express 5 tự bắt lỗi của route async.
 * `code` là mã máy đọc được (ví dụ ACCOUNT_LOCKED) để client xử lý theo loại lỗi.
 */
export class HttpError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export const ERROR_CODES = {
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ADMIN_REQUIRED: 'ADMIN_REQUIRED',
  RATE_LIMITED: 'RATE_LIMITED',
  MAINTENANCE: 'MAINTENANCE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
};
