// Ảnh AI đã nhập (do tools/import-meal-photos.mjs sinh ra).
import { MEAL_PHOTOS } from './mealPhotos.js';

// Hàm tiện ích dùng chung: tạo DOM, định dạng tiền/ngày/số lượng (giống util/*.kt bên app).

/** h('div.card', { onclick }, child1, 'text', [children]) */
export function h(tag, props, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    children.unshift(props);
    props = null;
  }
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'class') el.className += (el.className ? ' ' : '') + value;
    else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
    else if (key === 'html') el.innerHTML = value;
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Thay toàn bộ nội dung của el. */
export function mount(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}

// ---------- Icon (SVG inline, nét kiểu Material Outlined) ----------
const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  calendar: 'M7 2v3M17 2v3M3 8h18M5 5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  bag: 'M6 7h12l1 14H5L6 7zM9 7a3 3 0 0 1 6 0',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12l5 5L20 7',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  fire: 'M12 21c-4 0-7-2.7-7-6.5 0-3 2-5 3.5-6.5.3 2 1.5 3 2.5 3.5C11 8 12 5 14 3c1 3 5 5.5 5 11.5 0 3.8-3 6.5-7 6.5z',
  fridge: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM5 10h14M9 5v2M9 13v3',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  leaf: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a6 6 0 0 1 4 7',
  dish: 'M3 14h18M5 14a7 7 0 0 1 14 0M12 5v2M2 18h20',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  report: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
  send: 'M4 12l16-8-6 16-3-7z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  swap: 'M7 7h13l-3-3M17 17H4l3 3',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  unlock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 7.5-2',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.1 6.1C3.6 7.8 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 4.3-1',
  menu: 'M4 6h16M4 12h16M4 18h16',
  camera: 'M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3',
};

export function icon(name, size = 20) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name] ?? ICONS.info);
  svg.append(path);
  return svg;
}

// ---------- Định dạng ----------
/** 650000 -> "650.000đ" */
export function formatVnd(amount) {
  const n = Math.round(Number(amount) || 0);
  const digits = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '-' : '') + digits + 'đ';
}

/** 600 -> "600", 1.25 -> "1,25", 0.5 -> "0,5" (làm tròn 2 chữ số). */
export function formatAmount(amount) {
  const hundredths = Math.round(Number(amount) * 100);
  const whole = Math.trunc(hundredths / 100);
  const fraction = Math.abs(hundredths % 100);
  if (fraction === 0) return String(whole);
  const sign = hundredths < 0 && whole === 0 ? '-' : '';
  return sign + whole + ',' + String(fraction).padStart(2, '0').replace(/0+$/, '');
}

/** "1,5" -> 1.5; không phải số thì null. */
export function parseAmount(text) {
  const n = Number(String(text ?? '').trim().replace(',', '.'));
  return String(text ?? '').trim() !== '' && Number.isFinite(n) ? n : null;
}

/** 1500 g -> "1,5 kg", 2000 ml -> "2 lít", còn lại giữ nguyên đơn vị. */
export function formatQuantity(amount, unit) {
  const u = String(unit ?? '').trim();
  if (u === 'g' && Math.abs(amount) >= 1000) return `${formatAmount(amount / 1000)} kg`;
  if (u === 'ml' && Math.abs(amount) >= 1000) return `${formatAmount(amount / 1000)} lít`;
  return `${formatAmount(amount)} ${u}`.trim();
}

export const budgetPercent = (spent, budget) => (!budget || budget <= 0 ? 0 : Math.round((spent * 100) / budget));

/** "YYYY-MM-DD" -> Date (giờ địa phương), null nếu sai. */
export function parseApiDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export const toApiDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayApi = () => toApiDate(new Date());
/** "2026-12-04" + n ngày → "2026-12-…" (theo giờ máy) */
export const addDaysApi = (apiDate, n) => {
  const d = parseApiDate(apiDate);
  d.setDate(d.getDate() + n);
  return toApiDate(d);
};

const LONG_DAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const shortDay = (d) => (d.getDay() === 0 ? 'CN' : `T${d.getDay() + 1}`);
export const longDay = (d) => LONG_DAYS[d.getDay()];
const dayMonth = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
export const formatDayMonth = dayMonth;

/** "Thứ Ba, 12/03" */
export const formatFullDate = (d) => `${longDay(d)}, ${dayMonth(d)}`;

/** "11–17/03" cùng tháng, "26/10–01/11" khác tháng. */
export function formatDateRange(start, end) {
  const from = parseApiDate(start);
  const to = parseApiDate(end);
  if (!from || !to) return `${start}–${end}`;
  if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) {
    return `${String(from.getDate()).padStart(2, '0')}–${dayMonth(to)}`;
  }
  return `${dayMonth(from)}–${dayMonth(to)}`;
}

/** ISO datetime -> "28/11/2026 15:30" */
export function formatDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso ?? '';
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${dayMonth(d)}/${d.getFullYear()} ${time}`;
}

export function greeting(hour) {
  if (hour >= 4 && hour <= 10) return 'Chào buổi sáng';
  if (hour >= 11 && hour <= 13) return 'Chào buổi trưa';
  if (hour >= 14 && hour <= 17) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

/** "Nguyễn Minh Anh" -> "Minh Anh" */
export function displayName(fullName) {
  const words = String(fullName ?? '').split(/\s+/).filter(Boolean);
  return words.length > 1 ? words.slice(1).join(' ') : words[0] ?? '';
}

// ---------- Dữ liệu dùng chung ----------
export const FOOD_GROUPS = {
  PROTEIN: 'Thịt, cá & đạm',
  VEGETABLES: 'Rau củ',
  FRUIT: 'Trái cây',
  DAIRY: 'Trứng & sữa',
  PANTRY: 'Gạo, bún & đồ khô',
  SEASONING: 'Gia vị',
  OTHER: 'Khác',
};

export const MEAL_SLOTS = {
  BREAKFAST: 'Bữa sáng',
  LUNCH: 'Bữa trưa',
  DINNER: 'Bữa tối',
  SNACK: 'Bữa phụ',
};
export const SLOT_ORDER = Object.keys(MEAL_SLOTS);

/** Bữa sắp tới theo giờ. */
export function mealSlotForHour(hour) {
  if (hour <= 9) return 'BREAKFAST';
  if (hour <= 13) return 'LUNCH';
  if (hour <= 15) return 'SNACK';
  return 'DINNER';
}

/** Chia danh sách mua sắm theo nhóm (thứ tự FOOD_GROUPS), món chưa mua đứng trước. */
export function groupForShopping(items) {
  const byGroup = new Map();
  for (const item of items) {
    const g = FOOD_GROUPS[item.group] ? item.group : 'OTHER';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(item);
  }
  return Object.keys(FOOD_GROUPS)
    .filter((g) => byGroup.has(g))
    .map((g) => [g, byGroup.get(g).sort((a, b) => Number(a.bought) - Number(b.bought))]);
}

/** 6 ảnh chụp có sẵn (đều là món bún/phở – tên file không phản ánh đúng nội dung ảnh). Dùng cho ảnh trang trí. */
export const IMAGES = {
  mamCom: '/img/img_s01_mamcom.webp', // thực tế: phở bò
  comGaGung: '/img/img_s04_comgagung.webp', // thực tế: bún bò trộn
  phoGa: '/img/img_s07_phoga.webp', // thực tế: bún bò Huế
  bunThitNuong: '/img/img_s07_bunthitnuong.webp', // thực tế: phở gà rau củ
  comGiaDinh: '/img/img_s12_comgiadinh.webp', // thực tế: bún bò trộn (góc khác)
  rauXanh: '/img/img_s15_rauxanh.webp', // thực tế: phở bò viên
};

/**
 * Ảnh chụp thật chỉ gán cho món THỰC SỰ giống ảnh (giống util/MealImages.kt bên app).
 * Món khác dùng ảnh AI (mealPhotos.js) hoặc hình minh họa theo loại món.
 */
const MATCHED_PHOTOS = {
  'bun-bo-hue-sang': IMAGES.phoGa,
  'pho-ga-ta': IMAGES.bunThitNuong,
  'mien-ga-mang-non': IMAGES.bunThitNuong,
  'hu-tieu-nam-vang': IMAGES.mamCom,
  'bun-moc-suon-non': IMAGES.rauXanh,
  'bun-thit-nuong': IMAGES.comGaGung,
  'mien-tron-han-quoc-viet': IMAGES.comGiaDinh,
};

/**
 * Hình minh họa theo loại món: [cụm từ trong mã món, emoji]. Kiểm tra theo thứ tự,
 * so khớp theo TỪ nguyên vẹn (ví dụ "oi" không khớp "nhoi" hay "hoi"); "^" = chỉ khớp ở đầu mã món.
 */
const ILLUSTRATIONS = [
  [['banh-flan'], '🍮'],
  [['banh-mi', 'sandwich'], '🥖'],
  [['banh-cuon'], '🥟'],
  [['nuoc-ep'], '🧃'],
  [['sinh-to'], '🥤'],
  [['sua-dau-nanh'], '🥛'],
  [['sua-chua', 'yen-mach', '^chao'], '🥣'],
  [['che'], '🍧'],
  [['xoi'], '🍙'],
  [['goi-cuon'], '🌯'],
  [['chuoi'], '🍌'],
  [['tao'], '🍎'],
  [['oi'], '🍐'],
  [['bap'], '🌽'],
  [['khoai-lang'], '🍠'],
  [['salad'], '🥗'],
  [['lau', 'canh'], '🍲'],
  [['pho', 'bun', 'hu-tieu', 'mien', 'my-quang', 'nui'], '🍜'],
  [['muc'], '🦑'],
  [['tom'], '🦐'],
  [['dau-hu'], '🍛'],
  [['ca'], '🐟'],
];

/** Mã món có chứa cụm từ (theo từ nguyên vẹn) không. */
const hasPhrase = (id, phrase) => (phrase.startsWith('^')
  ? `${id}-`.startsWith(`${phrase.slice(1)}-`)
  : `-${id}-`.includes(`-${phrase}-`));

const SLOT_TINTS = { BREAKFAST: '#fff3d6', LUNCH: '#e3f1e8', DINNER: '#fde6d4', SNACK: '#fbe3ec' };

/** Công tắc hiện ảnh món. Tắt: mọi món dùng hình minh họa emoji (không xóa file ảnh). */
export const SHOW_MEAL_PHOTOS = false;

/** URL ảnh chụp phù hợp cho món, hoặc null nếu chỉ nên hiện hình minh họa. */
export function photoForMeal(mealId) {
  if (!SHOW_MEAL_PHOTOS || !mealId) return null;
  return MEAL_PHOTOS[mealId] ?? MATCHED_PHOTOS[mealId] ?? null;
}

export function illustrationForMeal(meal) {
  const id = String(meal?.id ?? '').toLowerCase();
  const found = ILLUSTRATIONS.find(([phrases]) => phrases.some((p) => hasPhrase(id, p)));
  return { emoji: found?.[1] ?? '🍛', tint: SLOT_TINTS[meal?.slot] ?? '#eef3ef' };
}

function placeholder(meal, cls) {
  const { emoji, tint } = illustrationForMeal(meal);
  return h('div.meal-placeholder', { class: cls, role: 'img', 'aria-label': meal?.name ?? 'Món ăn', style: { background: tint } },
    h('span', { 'aria-hidden': 'true' }, emoji));
}

/**
 * Ảnh hiển thị cho món: link admin nhập → ảnh AI/ảnh đúng món → hình minh họa theo loại món.
 * Không bao giờ dùng ảnh của món khác.
 */
export function mealImage(meal, cls = 'thumb') {
  if (!SHOW_MEAL_PHOTOS) return placeholder(meal, cls);
  const src = meal?.imageUrl || photoForMeal(meal?.id);
  if (!src) return placeholder(meal, cls);
  const img = h('img', { class: cls, src, alt: meal?.name ?? '', loading: 'lazy' });
  img.addEventListener('error', () => {
    const local = photoForMeal(meal?.id);
    if (local && !img.src.endsWith(local)) img.src = local;
    else img.replaceWith(placeholder(meal, cls));
  });
  return img;
}
