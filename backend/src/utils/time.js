import { config } from '../config.js';

export const DAY_MS = 86_400_000;

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: config.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Ngày "YYYY-MM-DD" của một thời điểm theo múi giờ cấu hình (mặc định giờ Việt Nam). */
export const localDay = (date = new Date()) => formatter.format(date instanceof Date ? date : new Date(date));

/** Hôm nay theo múi giờ cấu hình. */
export const today = () => localDay(new Date());

/** Ngày hợp lệ thật sự dạng YYYY-MM-DD trong khoảng năm 2000–2100 (chặn 2026-02-31, 9999-12-31). */
export function isValidApiDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  const year = d.getUTCFullYear();
  return year >= 2000 && year <= 2100 && d.toISOString().slice(0, 10) === value;
}

/** Cộng n ngày vào chuỗi YYYY-MM-DD. */
export const addDays = (apiDate, n) => new Date(Date.parse(`${apiDate}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
