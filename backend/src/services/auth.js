import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { store } from '../data/store.js';

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = scryptSync(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

/** Tạo token ngẫu nhiên lưu trong bộ nhớ. Sau này có thể đổi sang JWT. */
export function issueToken(userId) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + config.tokenTtlHours * 3600 * 1000;
  store.saveSession(token, { userId, expiresAt });
  return { token, expiresAt: new Date(expiresAt).toISOString() };
}

export function resolveToken(token) {
  const session = store.getSession(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    store.deleteSession(token);
    return null;
  }
  return store.findUserById(session.userId) ?? null;
}

/** Bỏ passwordHash trước khi trả về client. */
export function publicUser(user) {
  const { passwordHash, ...rest } = user;
  return rest;
}

/** Tài khoản admin mặc định để đăng nhập trang quản trị khi chạy local. */
export const DEFAULT_ADMIN = { name: 'Quản trị viên', email: 'admin@mealmate.local', password: config.adminPassword };

/** true nếu đã tạo tài khoản admin mặc định trong lần khởi động này (để chỉ in mật khẩu khi cần). */
export let createdDefaultAdmin = false;

export function ensureDefaultAdmin() {
  if (store.findUserByEmail(DEFAULT_ADMIN.email)) return;
  createdDefaultAdmin = true;
  store.createUser({
    name: DEFAULT_ADMIN.name,
    email: DEFAULT_ADMIN.email,
    passwordHash: hashPassword(DEFAULT_ADMIN.password),
    role: 'admin',
  });
}

// ---------- Chống dò mật khẩu: tối đa 5 lần sai trong 15 phút cho mỗi email ----------
const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;
const failures = new Map(); // email -> { count, firstAt }

export function loginBlockedFor(email) {
  const entry = failures.get(email);
  if (!entry) return 0;
  const elapsed = Date.now() - entry.firstAt;
  if (elapsed > LOGIN_WINDOW_MS) {
    failures.delete(email);
    return 0;
  }
  return entry.count >= MAX_FAILURES ? Math.ceil((LOGIN_WINDOW_MS - elapsed) / 60_000) : 0;
}

export function recordLoginFailure(email) {
  const entry = failures.get(email);
  if (!entry || Date.now() - entry.firstAt > LOGIN_WINDOW_MS) failures.set(email, { count: 1, firstAt: Date.now() });
  else entry.count++;
}

export const clearLoginFailures = (email) => failures.delete(email);
