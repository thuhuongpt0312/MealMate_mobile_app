// Điều hướng (hash router) và khung giao diện của MealMate Web.
import { initAssistant } from './assistant.js';
import { session } from './state.js';
import { h, icon, mount } from './util.js';
import { closeAllModals, errorView, loadingView } from './ui.js';

/** Bảng route: đường dẫn → module trang. `public` = không cần đăng nhập, `tab` = hiện trên thanh điều hướng. */
const ROUTES = [
  { path: '/onboarding', page: 'onboarding', public: true, bare: true },   // S01
  { path: '/login', page: 'auth', public: true, bare: true },              // S02
  { path: '/setup', page: 'setup', bare: true },                           // S03
  { path: '/home', page: 'home' },                                         // S04
  { path: '/create-plan', page: 'createPlan' },                            // S05
  { path: '/generating', page: 'generating', bare: true },                 // S06
  { path: '/plan', page: 'mealPlan' },                                     // S07
  { path: '/meal/:id', page: 'mealDetail' },                               // S08
  { path: '/shopping', page: 'shopping' },                                 // S09
  { path: '/pantry', page: 'pantry' },                                     // S10
  { path: '/nutrition', page: 'nutrition' },                               // S11
  { path: '/favorites', page: 'favorites' },                               // S12
  { path: '/history', page: 'history' },                                   // S12b
  { path: '/notifications', page: 'notifications' },                       // S13
  { path: '/notification-mockup', page: 'notificationMockup' },            // S13b
  { path: '/notification-settings', page: 'notificationSettings' },        // S14
  { path: '/cost-stats', page: 'costStats' },                              // S15
  { path: '/profile', page: 'profile' },                                   // S16
  { path: '/image-credits', page: 'imageCredits' },
  { path: '/admin', page: 'admin', admin: true, bare: true },
  { path: '/admin/:tab', page: 'admin', admin: true, bare: true },
];

// Tab chính theo vòng dùng hằng ngày: hôm nay ăn gì → tủ bếp có gì → đi chợ phần thiếu
export const TABS = [
  { path: '/home', label: 'Trang chủ', icon: 'home' },
  { path: '/plan', label: 'Thực đơn', icon: 'calendar' },
  { path: '/shopping', label: 'Mua sắm', icon: 'bag' },
  { path: '/history', label: 'Lịch sử', icon: 'history' },
  { path: '/profile', label: 'Cá nhân', icon: 'person' },
];

const SIDE_LINKS = [
  { path: '/pantry', label: 'Tủ bếp', icon: 'fridge' },
  { path: '/nutrition', label: 'Dinh dưỡng', icon: 'leaf' },
  { path: '/favorites', label: 'Món yêu thích', icon: 'heart' },
  { path: '/cost-stats', label: 'Thống kê chi phí', icon: 'chart' },
  { path: '/notifications', label: 'Thông báo', icon: 'bell' },
];

export function navigate(path, { replace = false } = {}) {
  const target = '#' + path;
  if (replace) location.replace(target);
  else location.hash = target;
}

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [pathname, search = ''] = raw.split('?');
  return { pathname, query: Object.fromEntries(new URLSearchParams(search)) };
}

function match(pathname) {
  for (const route of ROUTES) {
    const names = [];
    const re = new RegExp('^' + route.path.replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '/?$');
    const m = re.exec(pathname);
    if (m) {
      try {
        return { route, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
      } catch {
        return null; // tham số mã hóa sai (ví dụ "%E0%A4%A") → coi như không tìm thấy trang
      }
    }
  }
  return null;
}

const root = document.getElementById('app');
let cleanup = null;
let renderToken = 0;

function shell(currentPath) {
  const isActive = (p) => currentPath === p || (p === '/plan' && currentPath.startsWith('/meal/'));
  const navItem = (t) => h('a.nav-item', { href: '#' + t.path, class: isActive(t.path) ? 'active' : '' }, icon(t.icon, 22), h('span', t.label));
  const user = session.user;

  const sidebar = h('aside.sidebar',
    h('a.brand', { href: '#/home' }, h('span.brand-mark', icon('check', 16)), 'MealMate'),
    h('nav.side-nav', TABS.map(navItem)),
    h('div.side-section', 'Tiện ích'),
    h('nav.side-nav', SIDE_LINKS.map(navItem)),
    h('div.sidebar-footer',
      session.isAdmin && h('a.nav-item', { href: '#/admin' }, icon('shield', 22), h('span', 'Trang quản trị')),
      user && h('div.side-user', h('div.avatar', (user.name ?? '?').trim().charAt(0).toUpperCase()),
        h('div', h('strong', user.name), h('span.muted', user.email)))));

  const content = h('main.content', { id: 'page' });
  const bottom = h('nav.bottom-nav', TABS.map(navItem));
  return { el: h('div.layout', sidebar, h('div.main-col', content), bottom), content };
}

async function render() {
  const token = ++renderToken;
  const { pathname, query } = parseHash();
  const found = match(pathname);

  // Điều hướng mặc định theo trạng thái đăng nhập
  if (!found || pathname === '/') {
    return navigate(!session.isLoggedIn ? '/onboarding' : session.isAdmin ? '/admin' : '/home', { replace: true });
  }
  if (!found.route.public && !session.isLoggedIn) return navigate('/login', { replace: true });
  if (found.route.public && session.isLoggedIn) return navigate(session.isAdmin ? '/admin' : '/home', { replace: true });
  if (found.route.admin && !session.isAdmin) return navigate('/home', { replace: true });

  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  closeAllModals();
  assistantWidget.sync({ show: !found.route.bare && !found.route.public });

  let container;
  if (found.route.bare) {
    container = mount(root, h('div.bare', { id: 'page' })).firstChild;
  } else {
    const { el, content } = shell(pathname);
    mount(root, el);
    container = content;
  }
  mount(container, loadingView());
  window.scrollTo(0, 0);

  try {
    const mod = await import(`./pages/${found.route.page}.js`);
    if (token !== renderToken) return;
    container.replaceChildren();
    cleanup = await mod.default(container, { ...found.params, query });
  } catch (err) {
    console.error(err);
    if (token === renderToken) mount(container, errorView(`Không tải được trang: ${err.message}`, render));
  }
}

// Trợ lý AI: sau khi làm thay người dùng thì vẽ lại màn đang mở (giữ vị trí cuộn)
const assistantWidget = initAssistant({
  refresh: () => {
    const y = window.scrollY;
    render().then(() => requestAnimationFrame(() => window.scrollTo(0, y)));
  },
  navigate,
});

window.addEventListener('hashchange', render);
// Đăng xuất hoặc token hết hạn (401) → quay về màn đăng nhập
session.onChange(() => {
  if (!session.isLoggedIn) navigate('/login', { replace: true });
});
render();
