// Logic dữ liệu dùng chung giữa các màn (giống MealMateRepository + FavoritesStore bên app).
import { auth, plans } from './api.js';
import { local, session } from './state.js';

/** Thực đơn đang xem: activePlanId hoặc thực đơn mới nhất. null nếu chưa có thực đơn nào. */
export async function getActivePlan() {
  let id = session.activePlanId;
  if (id) {
    try {
      return await plans.get(id);
    } catch (err) {
      if (err.status !== 404) throw err;
      session.activePlanId = null; // thực đơn không còn → quay về thực đơn mới nhất
    }
  }
  const list = await plans.list();
  id = list.items[0]?.id;
  return id ? plans.get(id) : null;
}

/** Lấy thông tin người dùng mới nhất từ server và cập nhật bản lưu. */
export async function refreshMe() {
  const { user } = await auth.me();
  session.setUser(user);
  return user;
}

export async function logout() {
  await auth.logout();
  session.clear();
}

/** Món yêu thích – chỉ lưu trên trình duyệt, tách theo tài khoản. */
export const favorites = {
  ids: () => new Set(local.read('favorites', [])),
  has: (id) => favorites.ids().has(id),
  toggle(id) {
    const set = favorites.ids();
    if (set.has(id)) set.delete(id);
    else set.add(id);
    local.write('favorites', [...set]);
    return set.has(id);
  },
  set(id, on) {
    if (favorites.has(id) !== Boolean(on)) favorites.toggle(id);
  },
};
