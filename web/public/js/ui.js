// Thành phần giao diện dùng chung: thanh tiêu đề, toast, hộp thoại, trạng thái tải/lỗi/rỗng, chip.
import { h, icon, mount } from './util.js';

// ---------- Toast ----------
export function toast(message, kind = 'info') {
  const host = document.getElementById('toasts');
  const el = h('div.toast', { class: kind, role: 'status' }, message);
  host.append(el);
  setTimeout(() => el.classList.add('leaving'), 2800);
  setTimeout(() => el.remove(), 3200);
}

// ---------- Hộp thoại ----------
const openModals = [];
let modalSeq = 0;
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Mở modal; trả về { el, close }. content là Node hoặc hàm (close) => Node. Esc chỉ đóng modal trên cùng. */
export function modal(content, { wide = false, onClose } = {}) {
  const previousFocus = document.activeElement;
  const backdrop = h('div.modal-backdrop');
  const box = h('div.modal', { class: wide ? 'wide' : '', role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.remove();
    openModals.splice(openModals.indexOf(entry), 1);
    if (!openModals.length) document.removeEventListener('keydown', onKey);
    if (previousFocus?.isConnected) previousFocus.focus();
    onClose?.();
  };
  const entry = { box, close };
  backdrop.addEventListener('mousedown', (e) => e.target === backdrop && close());
  mount(box, typeof content === 'function' ? content(close) : content);
  const title = box.querySelector('.modal-title');
  if (title) {
    title.id ||= `modal-title-${++modalSeq}`;
    box.setAttribute('aria-labelledby', title.id);
  }
  backdrop.append(box);
  document.body.append(backdrop);
  if (!openModals.length) document.addEventListener('keydown', onKey);
  openModals.push(entry);
  (box.querySelector('input, textarea, select') ?? box.querySelector(FOCUSABLE) ?? box).focus();
  return { el: box, close };
}

function onKey(e) {
  const top = openModals[openModals.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    top.close();
  } else if (e.key === 'Tab') {
    // Giữ focus trong modal trên cùng
    const items = [...top.box.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return e.preventDefault();
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!top.box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  }
}

/** Đóng mọi modal (khi đổi trang hoặc đăng xuất). */
export function closeAllModals() {
  [...openModals].reverse().forEach((m) => m.close());
}

/** Hiện lỗi form: role=alert để trình đọc màn hình đọc ngay, đưa focus tới ô liên quan nếu có. */
export function showFormError(el, message, focusTarget) {
  el.textContent = message;
  el.setAttribute('role', 'alert');
  el.classList.remove('hidden');
  if (focusTarget) {
    focusTarget.focus();
    focusTarget.setAttribute('aria-invalid', 'true');
    focusTarget.addEventListener('input', () => focusTarget.removeAttribute('aria-invalid'), { once: true });
  }
}

/** Hộp thoại xác nhận, trả Promise<boolean>. */
export function confirmDialog({ title, message, confirmText = 'Đồng ý', cancelText = 'Hủy', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const done = (value, close) => {
      answered = true;
      close();
      resolve(value);
    };
    modal((close) => [
      h('h3.modal-title', title),
      h('p.modal-text', message),
      h('div.modal-actions',
        h('button.btn.ghost', { onclick: () => done(false, close) }, cancelText),
        h('button.btn', { class: danger ? 'danger' : 'primary', onclick: () => done(true, close) }, confirmText)),
    ], { onClose: () => !answered && resolve(false) });
  });
}

// ---------- Khung trang ----------
/** Thanh tiêu đề màn phụ có nút quay lại. */
export function headerBar(title, { back, actions = [], subtitle } = {}) {
  return h('header.page-header',
    back !== false && h('button.icon-btn', { 'aria-label': 'Quay lại', onclick: () => (typeof back === 'function' ? back() : history.length > 1 ? history.back() : (location.hash = '#/home')) }, icon('back')),
    h('div.page-header-text', h('h1', title), subtitle && h('p.muted', subtitle)),
    h('div.page-header-actions', actions));
}

export const loadingView = (text = 'Đang tải...') => h('div.state-view', h('div.spinner'), h('p.muted', text));

export function errorView(message, onRetry) {
  return h('div.state-view',
    h('div.state-icon.error', icon('info', 28)),
    h('p', message),
    onRetry && h('button.btn.primary', { onclick: onRetry }, 'Thử lại'));
}

export function emptyView({ title, message, action, iconName = 'leaf', image }) {
  return h('div.state-view',
    image ? h('img.empty-image', { src: image, alt: '' }) : h('div.state-icon', icon(iconName, 28)),
    title && h('h3', title),
    message && h('p.muted', message),
    action && h('button.btn.primary', { onclick: action.onClick }, action.label));
}

/**
 * Tải dữ liệu bất đồng bộ vào container: hiển thị loading → render(data) hoặc lỗi kèm nút thử lại.
 * Trả về hàm reload().
 */
export function asyncView(container, load, render, { loadingText } = {}) {
  const run = async ({ silent = false } = {}) => {
    // Chỉ lần tải mới nhất được vẽ (tránh kết quả cũ về sau ghi đè)
    const token = (container.__asyncToken = (container.__asyncToken ?? 0) + 1);
    if (!silent) mount(container, loadingView(loadingText));
    try {
      const data = await load();
      if (token === container.__asyncToken) mount(container, render(data, run));
    } catch (err) {
      if (err.status === 401 || token !== container.__asyncToken) return;
      console.error(err);
      mount(container, errorView(err.message, () => run()));
    }
  };
  run();
  return run;
}

// ---------- Thành phần nhỏ ----------
export function chip(label, selected, onClick, extraClass = '') {
  return h('button.chip', { type: 'button', class: (selected ? 'selected ' : '') + extraClass, 'aria-pressed': String(Boolean(selected)), onclick: onClick }, selected && icon('check', 14), label);
}

export function badge(label, tone = 'green') {
  return h('span.badge', { class: tone }, label);
}

export function field(label, input, hint) {
  return h('label.field', h('span.field-label', label), input, hint && h('span.field-hint', hint));
}

export function toggle(checked, onChange, label) {
  const input = h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) });
  return h('label.switch', { 'aria-label': label }, input, h('span.slider'));
}

export function progressBar(percent, tone = '') {
  const p = Math.max(0, Math.min(100, percent));
  return h('div.progress', { class: tone }, h('div.progress-fill', { style: { width: `${p}%` } }));
}

/** Nút có trạng thái đang xử lý: chạy fn, khóa nút trong lúc chờ. */
export async function withBusy(button, fn) {
  if (button.disabled) return;
  button.disabled = true;
  button.classList.add('busy');
  try {
    return await fn();
  } finally {
    button.disabled = false;
    button.classList.remove('busy');
  }
}

/** Bắt lỗi API và hiện toast. */
export async function attempt(fn, fallback = 'Đã có lỗi xảy ra') {
  try {
    return await fn();
  } catch (err) {
    if (err.status !== 401) toast(err.message || fallback, 'error');
    return undefined;
  }
}

/** Tải file văn bản về máy. */
export function downloadText(filename, content, type = 'text/csv;charset=utf-8') {
  const blob = new Blob(['﻿' + content], { type });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
