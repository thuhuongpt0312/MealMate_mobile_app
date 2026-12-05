// Gọi REST API của backend MealMate (cùng origin, tiền tố /api).
import { session } from './state.js';

export class ApiError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const token = session.token;
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ. Kiểm tra server và thử lại.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new ApiError(res.status, data.error ?? `Lỗi phản hồi từ máy chủ (${res.status})`, data.details, data.code);
    // Phiên hết hạn hoặc tài khoản bị khóa → xóa phiên, router tự đưa về màn đăng nhập kèm lý do
    if (token && token === session.token && !path.startsWith('/auth/login')) {
      if (res.status === 401) {
        session.clear('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        error.status = 401;
      } else if (data.code === 'ACCOUNT_LOCKED') {
        session.clear('Tài khoản của bạn đã bị khóa. Liên hệ quản trị viên để được hỗ trợ.');
        error.status = 401; // để các màn bỏ qua như phiên hết hạn
      }
      else if (data.code === 'ADMIN_REQUIRED' && session.user?.role === 'admin') {
        // Bị hạ quyền trong lúc đang dùng trang quản trị → về giao diện người dùng
        session.setUser({ ...session.user, role: 'user' });
        location.hash = '#/home';
      }
    }
    throw error;
  }
  return data;
}

const qs = (params) => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : '';
};

export const auth = {
  register: (name, email, password) => api('/auth/register', { method: 'POST', body: { name, email, password } }),
  login: (email, password) => api('/auth/login', { method: 'POST', body: { email, password } }),
  logout: () => api('/auth/logout', { method: 'POST' }).catch(() => null),
  me: () => api('/auth/me'),
};

export const meta = () => api('/meta');

/** Trợ lý AI (Gemini chạy phía server, làm thay người dùng các thao tác trong app). */
export const assistant = {
  status: () => api('/assistant/status'),
  chat: (body) => api('/assistant/chat', { method: 'POST', body }),
  /** Như chat nhưng nhận tiến trình trực tiếp: onEvent({ type: 'tool' | 'action', … }). Trả về kết quả cuối. */
  async chatStream(body, onEvent) {
    const token = session.token;
    let res;
    try {
      res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson', ...(token && { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Không kết nối được máy chủ. Kiểm tra server và thử lại.');
    }
    // Lỗi trước khi bắt đầu stream (401, 429, 503…): xử lý chung như mọi API khác
    if (!res.ok || !res.headers.get('content-type')?.includes('ndjson')) {
      if (res.status === 401 && token && token === session.token) session.clear('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      throw new ApiError(res.status, data.error ?? `Lỗi phản hồi từ máy chủ (${res.status})`, data.details, data.code);
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buffer += value;
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === 'done') return event.result;
        if (event.type === 'error') throw new ApiError(event.status, event.error, event.details, event.code);
        onEvent(event);
      }
      if (done) throw new ApiError(0, 'Mất kết nối với trợ lý giữa chừng. Kiểm tra lại dữ liệu rồi thử lại.');
    }
  },
  reset: (conversationId) => api(`/assistant/conversations/${encodeURIComponent(conversationId)}`, { method: 'DELETE' }),
  /** Bấm nút trên thẻ của trợ lý: server chạy ngay các thao tác đã gắn với nút. */
  runAction: (actionId, body) => api(`/assistant/actions/${encodeURIComponent(actionId)}`, { method: 'POST', body }),
};

export const me = {
  updateProfile: (name) => api('/me/profile', { method: 'PATCH', body: { name } }),
  notifications: () => api('/me/notifications'),
  preferences: () => api('/me/preferences'),
  savePreferences: (prefs) => api('/me/preferences', { method: 'PUT', body: prefs }),
  pantry: () => api('/me/pantry'),
  addPantry: (item) => api('/me/pantry', { method: 'POST', body: item }),
  updatePantry: (id, patch) => api(`/me/pantry/${id}`, { method: 'PATCH', body: patch }),
  deletePantry: (id) => api(`/me/pantry/${id}`, { method: 'DELETE' }),
  /** Quét hóa đơn / ảnh đồ mua (data URL) → bản nháp chờ xác nhận, chưa ghi gì vào tủ */
  scanPantry: (image) => api('/me/pantry/scan', { method: 'POST', body: { image } }),
  /** Xác nhận bản quét: items = các dòng giữ lại [{ key, amount?, unit?, expiresOn? }], mode = 'purchase' | 'inventory' */
  commitScan: (id, items, mode) => api(`/me/pantry/scan/${encodeURIComponent(id)}/commit`, { method: 'POST', body: { ...(mode && { mode }), items } }),
  purchases: (params = {}) => api(`/me/purchases${qs(params)}`),
  /** Nhập nhanh 1 dòng: "trứng 10, 4 quả cà chua, 3 lạng thịt" → { added, unknown } */
  quickPantry: (text) => api('/me/pantry/quick', { method: 'POST', body: { text } }),
  /** Gợi ý 1 bữa, ưu tiên món nấu được ngay bằng đồ trong tủ: { slot, servings?, limit? } */
  suggestMeals: (body) => api('/me/meal-suggestions', { method: 'POST', body }),
  /** Ước tính chi phí tối thiểu / thoải mái theo tùy chọn hiện tại (hoặc tùy chọn nháp đang chỉnh). */
  estimate: (params = {}) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      if (Array.isArray(v)) search.set(k, v.join(','));
      else if (v !== '') search.set(k, String(v));
    }
    const q = search.toString();
    return api(`/me/plan-estimate${q ? `?${q}` : ''}`);
  },
};

/** Danh mục nguyên liệu chuẩn (gợi ý tên khi nhập tủ bếp). */
export const ingredients = () => api('/ingredients');

export const recipes = {
  list: (params = {}) => api(`/recipes${qs(params)}`),
  get: (id) => api(`/recipes/${encodeURIComponent(id)}`),
};

export const plans = {
  create: (body) => api('/meal-plans', { method: 'POST', body }),
  list: () => api('/meal-plans'),
  get: (id) => api(`/meal-plans/${id}`),
  remove: (id) => api(`/meal-plans/${id}`, { method: 'DELETE' }),
  shopping: (id) => api(`/meal-plans/${id}/shopping-list`),
  addShopping: (id, item) => api(`/meal-plans/${id}/shopping-list`, { method: 'POST', body: item }),
  setBought: (id, itemId, bought) => api(`/meal-plans/${id}/shopping-list/${itemId}`, { method: 'PATCH', body: { bought } }),
  deleteShopping: (id, itemId) => api(`/meal-plans/${id}/shopping-list/${itemId}`, { method: 'DELETE' }),
  rebuildShopping: (id) => api(`/meal-plans/${id}/shopping-list/rebuild`, { method: 'POST' }),
  alternatives: (id, date, slot) => api(`/meal-plans/${id}/days/${date}/slots/${slot}/alternatives`),
  swap: (id, date, slot, dishes) => api(`/meal-plans/${id}/days/${date}/slots/${slot}`, { method: 'PUT', body: { dishes } }),
  /** Chọn nhanh 1 mâm cho 1 bữa (gắn vào thực đơn đang có hoặc tạo thực đơn 1 bữa): { slot, dishes, servings?, date? } */
  choose: (body) => api('/meal-plans/choose', { method: 'POST', body }),
  setCooked: (id, date, slot, cooked) => api(`/meal-plans/${id}/days/${date}/slots/${slot}/cooked`, { method: 'PUT', body: { cooked } }),
};

export const admin = {
  overview: () => api('/admin/dashboard/overview'),
  activity: (days = 7) => api(`/admin/dashboard/activity?days=${days}`),
  popularRecipes: (limit = 5) => api(`/admin/dashboard/popular-recipes?limit=${limit}`),
  users: (params = {}) => api(`/admin/users${qs(params)}`),
  user: (id) => api(`/admin/users/${id}`),
  updateUser: (id, patch) => api(`/admin/users/${id}`, { method: 'PATCH', body: patch }),
  recipes: (params = {}) => api(`/admin/recipes${qs(params)}`),
  createRecipe: (recipe) => api('/admin/recipes', { method: 'POST', body: recipe }),
  updateRecipe: (id, patch) => api(`/admin/recipes/${encodeURIComponent(id)}`, { method: 'PUT', body: patch }),
  setRecipeStatus: (id, status) => api(`/admin/recipes/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
  deleteRecipe: (id) => api(`/admin/recipes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  ingredients: (params = {}) => api(`/admin/ingredients${qs(params)}`),
  createIngredient: (body) => api('/admin/ingredients', { method: 'POST', body }),
  updateIngredient: (id, body) => api(`/admin/ingredients/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteIngredient: (id) => api(`/admin/ingredients/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  mealPlans: (params = {}) => api(`/admin/meal-plans${qs(params)}`),
  costReport: (period = 'month') => api(`/admin/reports/cost?period=${period}`),
  retention: () => api('/admin/reports/retention'),
  exportReport: (period = 'month') => api(`/admin/reports/export?period=${period}`),
  notifications: () => api('/admin/notifications'),
  sendNotification: (body) => api('/admin/notifications', { method: 'POST', body }),
  settings: () => api('/admin/settings'),
  saveSettings: (body) => api('/admin/settings', { method: 'PUT', body }),
  auditLogs: (params = {}) => api(`/admin/audit-logs${qs(params)}`),
};
