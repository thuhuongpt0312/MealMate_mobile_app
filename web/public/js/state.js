// Trạng thái phía trình duyệt: phiên đăng nhập và các dữ liệu chỉ lưu trên máy (localStorage).

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* trình duyệt chặn lưu trữ – bỏ qua */
  }
};

const listeners = new Set();
/** Khóa lưu riêng theo từng tài khoản để 2 người dùng chung trình duyệt không lẫn dữ liệu. */
const userKey = (name) => `mm.${name}.${read('mm.user', null)?.id ?? 'guest'}`;

export const session = {
  get token() { return read('mm.token', null); },
  get user() { return read('mm.user', null); },
  get isLoggedIn() { return Boolean(this.token); },
  get isAdmin() { return this.user?.role === 'admin'; },
  save(user, token) {
    write('mm.token', token);
    write('mm.user', user);
    write('mm.logoutReason', null);
    listeners.forEach((fn) => fn());
  },
  setUser(user) { write('mm.user', user); },
  /** Đăng xuất; `reason` hiện ở màn đăng nhập (phiên hết hạn, tài khoản bị khóa…). */
  clear(reason = null) {
    const had = Boolean(this.token);
    write('mm.token', null);
    write('mm.user', null);
    if (reason) write('mm.logoutReason', reason);
    if (had) listeners.forEach((fn) => fn());
  },
  /** Lấy rồi xóa lý do đăng xuất (chỉ hiện 1 lần). */
  takeLogoutReason() {
    const reason = read('mm.logoutReason', null);
    write('mm.logoutReason', null);
    return reason;
  },
  onChange(fn) { listeners.add(fn); },
  /** Thực đơn đang xem (id) của tài khoản hiện tại, mặc định là thực đơn mới nhất. */
  get activePlanId() { return read(userKey('activePlan'), null); },
  set activePlanId(id) { write(userKey('activePlan'), id); },
};

export const local = {
  read: (name, fallback) => read(userKey(name), fallback),
  write: (name, value) => write(userKey(name), value),
  readGlobal: read,
  writeGlobal: write,
};
