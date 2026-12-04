import { store } from '../data/store.js';
import { resolveToken } from '../services/auth.js';
import { ERROR_CODES, HttpError } from '../utils/http.js';

const bearerToken = (req) => {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

/** Đọc header "Authorization: Bearer <token>" và gắn req.user. */
export function requireAuth(req, res, next) {
  const token = bearerToken(req);
  const user = token ? resolveToken(token) : null;
  if (!user) return next(new HttpError(401, 'Chưa đăng nhập hoặc phiên đã hết hạn', undefined, ERROR_CODES.UNAUTHENTICATED));
  if (user.status !== 'active') return next(new HttpError(403, 'Tài khoản đã bị khóa', undefined, ERROR_CODES.ACCOUNT_LOCKED));
  req.user = user;
  req.token = token;
  store.touchUser(user.id);
  next();
}

/** Như requireAuth nhưng không bắt buộc: có token hợp lệ thì gắn req.user, không có thì bỏ qua. */
export function optionalAuth(req, res, next) {
  const token = bearerToken(req);
  const user = token ? resolveToken(token) : null;
  if (user?.status === 'active') req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (req.user.role !== 'admin') return next(new HttpError(403, 'Chỉ quản trị viên mới được truy cập', undefined, ERROR_CODES.ADMIN_REQUIRED));
    next();
  });
}
