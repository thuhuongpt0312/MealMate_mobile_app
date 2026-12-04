import { Router } from 'express';
import { store } from '../data/store.js';
import { requireAuth } from '../middleware/auth.js';
import {
  clearLoginFailures, hashPassword, issueToken, loginBlockedFor, publicUser, recordLoginFailure, verifyPassword,
} from '../services/auth.js';
import { ERROR_CODES, HttpError } from '../utils/http.js';
import { isEmail, requireFields, requireText } from '../utils/validate.js';

const router = Router();

const passwordOf = (value) => {
  if (typeof value !== 'string') throw new HttpError(400, 'Mật khẩu phải là chuỗi ký tự');
  if (value.length < 6) throw new HttpError(400, 'Mật khẩu tối thiểu 6 ký tự');
  if (value.length > 128) throw new HttpError(400, 'Mật khẩu tối đa 128 ký tự');
  return value;
};

// S02 · Tạo tài khoản
router.post('/register', (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  const name = requireText(req.body.name, 'Họ và tên', { max: 60 });
  const { email } = req.body;
  if (!isEmail(email)) throw new HttpError(400, 'Email không hợp lệ');
  const password = passwordOf(req.body.password);
  if (store.findUserByEmail(email)) throw new HttpError(409, 'Email đã được sử dụng');

  const user = store.createUser({ name, email, passwordHash: hashPassword(password) });
  res.status(201).json({ user: publicUser(user), ...issueToken(user.id) });
});

router.post('/login', (req, res) => {
  requireFields(req.body, ['email', 'password']);
  if (typeof req.body.email !== 'string' || typeof req.body.password !== 'string') {
    throw new HttpError(400, 'Email và mật khẩu phải là chuỗi ký tự');
  }
  const email = req.body.email.trim().toLowerCase();
  const waitMinutes = loginBlockedFor(email);
  if (waitMinutes) {
    throw new HttpError(429, `Bạn đã nhập sai quá nhiều lần. Thử lại sau ${waitMinutes} phút.`, undefined, ERROR_CODES.RATE_LIMITED);
  }
  const user = store.findUserByEmail(email);
  if (!user || !verifyPassword(req.body.password, user.passwordHash)) {
    recordLoginFailure(email);
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  if (user.status !== 'active') throw new HttpError(403, 'Tài khoản đã bị khóa', undefined, ERROR_CODES.ACCOUNT_LOCKED);
  clearLoginFailures(email);
  res.json({ user: publicUser(user), ...issueToken(user.id) });
});

router.post('/logout', requireAuth, (req, res) => {
  store.deleteSession(req.token);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export default router;
