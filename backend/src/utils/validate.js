import { HttpError } from './http.js';

/** Báo lỗi 400 nếu body thiếu trường bắt buộc. */
export function requireFields(body, fields) {
  const missing = fields.filter((f) => body?.[f] === undefined || body[f] === null || body[f] === '');
  if (missing.length) throw new HttpError(400, `Thiếu thông tin bắt buộc: ${missing.join(', ')}`, { missing });
}

export function requirePositiveNumber(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new HttpError(400, `${field} phải là số dương`);
  }
}

/** Số hữu hạn trong [min, max]. */
export function requireNumberInRange(value, field, min, max, { integer = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new HttpError(400, `${field} phải là ${integer ? 'số nguyên' : 'số'} từ ${min} đến ${max}`);
  }
}

/** Chuỗi không rỗng sau khi trim, giới hạn độ dài; trả về chuỗi đã trim. */
export function requireText(value, field, { max = 120 } = {}) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `${field} không được để trống`);
  const text = value.trim();
  if (text.length > max) throw new HttpError(400, `${field} tối đa ${max} ký tự`);
  return text;
}

/** Mảng các chuỗi (bỏ phần tử rỗng, trim). */
export function requireStringArray(value, field, { maxItems = 30, maxLength = 60 } = {}) {
  if (!Array.isArray(value)) throw new HttpError(400, `${field} phải là mảng`);
  if (value.length > maxItems) throw new HttpError(400, `${field} tối đa ${maxItems} phần tử`);
  if (value.some((v) => typeof v !== 'string' || v.length > maxLength)) throw new HttpError(400, `${field} chỉ gồm chuỗi ≤ ${maxLength} ký tự`);
  return value.map((v) => v.trim()).filter(Boolean);
}

/** Kiểm tra khóa có trong bảng tra (không nhận __proto__, constructor…). */
export const isKeyOf = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);

/** Đọc boolean từ JSON: chỉ nhận true/false thật (chuỗi "false" không thành true). */
export function requireBoolean(value, field) {
  if (typeof value !== 'boolean') throw new HttpError(400, `${field} phải là true hoặc false`);
  return value;
}

export const isEmail = (value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
