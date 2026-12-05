// Trợ lý AI nổi trên mọi màn hình người dùng: nhắn (hoặc nói) yêu cầu, Gemini tự thao tác trong app.
// Nằm ngoài vùng render của router nên giữ nguyên hội thoại khi chuyển trang.
import { assistant as assistantApi, meta } from './api.js';
import { favorites } from './data.js';
import { session } from './state.js';
import { formatVnd, h, icon, mount } from './util.js';

const SUGGESTIONS = [
  'Lên thực đơn tuần này giúp mình',
  'Hôm nay ăn gì?',
  'Mình vừa đi chợ xong, mua đủ hết rồi',
  'Bữa tối nay cho 4 người, có người bị gout',
  'Trong tủ có gì sắp hết hạn không?',
  'Đổi bữa tối mai sang món cá',
  'Tuần này tiêu bao nhiêu so với ngân sách?',
];

const storageKey = () => `mm.assistant.${session.user?.id ?? 'guest'}`;
const loadState = () => {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey())) ?? { conversationId: null, messages: [] };
  } catch {
    return { conversationId: null, messages: [] };
  }
};
const saveState = (state) => sessionStorage.setItem(storageKey(), JSON.stringify({ ...state, messages: state.messages.slice(-60) }));

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Markdown tối giản cho câu trả lời của trợ lý: **đậm**, *nghiêng*, gạch đầu dòng, xuống dòng. An toàn: escape trước. */
function renderMarkdown(text) {
  const inline = (s) => escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  const out = [];
  let list = null;
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
      out.push(`<p><strong>${inline(heading[1].replace(/\*\*/g, ''))}</strong></p>`);
      continue;
    }
    if (/^\s*(?:---+|\|.*\|)\s*$/.test(line) && !/[a-zà-ỹ0-9]/i.test(line.replace(/\|/g, ''))) continue; // bỏ vạch kẻ bảng / đường kẻ
    const bullet = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(line);
    if (bullet) {
      list ??= [];
      list.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
    if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('');
}

let ui = null;

/**
 * Khởi tạo 1 lần. `refresh()` = vẽ lại màn hiện tại; `navigate(path)` = chuyển màn.
 * Gọi `assistantWidget.sync({ visible })` mỗi lần router render để ẩn/hiện.
 */
export function initAssistant({ refresh, navigate }) {
  if (ui) return ui.api;
  let state = loadState();
  let enabled = null; // null = chưa biết, chờ /meta
  let busy = false;
  let progress = []; // các thao tác đang chạy trong lượt hiện tại: { label, ok? }
  let open = false;
  let visible = false;
  let userId = session.user?.id;

  const fab = h('button.assistant-fab', { type: 'button', 'aria-label': 'Mở trợ lý MealMate', title: 'Trợ lý MealMate (AI)' }, icon('sparkle', 26));
  const messages = h('div.assistant-messages', { 'aria-live': 'polite' });
  const input = h('textarea.assistant-input', { rows: 1, placeholder: 'Nhắn hoặc nói việc cần làm…', 'aria-label': 'Tin nhắn cho trợ lý' });
  const send = h('button.assistant-send', { type: 'button', 'aria-label': 'Gửi' }, icon('send', 20));
  const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const mic = SpeechRecognition && h('button.assistant-mic', { type: 'button', 'aria-label': 'Nói', title: 'Nói thay vì gõ' }, icon('mic', 20));
  const panel = h('section.assistant-panel', { role: 'dialog', 'aria-label': 'Trợ lý MealMate', hidden: true },
    h('header.assistant-head',
      h('div.assistant-title', h('span.assistant-badge', icon('sparkle', 18)),
        h('div', h('strong', 'Trợ lý MealMate'), h('span.muted.small', 'Nhờ mình làm mọi việc trong app'))),
      h('div.row', { style: { gap: '4px' } },
        h('button.icon-btn.plain', { type: 'button', title: 'Cuộc trò chuyện mới', 'aria-label': 'Cuộc trò chuyện mới', onclick: () => resetChat() }, icon('refresh', 18)),
        h('button.icon-btn.plain', { type: 'button', title: 'Đóng', 'aria-label': 'Đóng trợ lý', onclick: () => setOpen(false) }, icon('close', 18)))),
    messages,
    h('div.assistant-compose', input, mic, send));
  document.body.append(fab, panel);

  const scrollDown = () => requestAnimationFrame(() => { messages.scrollTop = messages.scrollHeight; });

  function bubble(msg) {
    if (msg.role === 'user') return h('div.assistant-msg.user', msg.text);
    const body = h('div.assistant-msg.bot', { class: msg.error ? 'error' : '' });
    body.innerHTML = renderMarkdown(msg.text);
    if (msg.actions?.length) {
      body.append(h('div.assistant-actions', msg.actions.map((a) => h('span.assistant-action', { class: a.ok ? 'ok' : 'fail', title: a.error ?? '' },
        icon(a.ok ? 'check' : 'close', 14), a.ok ? a.label : `${a.label}: ${a.error}`))));
    }
    if (!msg.cards?.length) return body;
    return h('div.assistant-group', body, msg.cards.map(renderCard));
  }

  /** Nút trên thẻ: chạy thao tác (actionId), mở màn (navigate) hoặc bỏ qua (dismiss). Mỗi thẻ chỉ chọn 1 lần. */
  function cardButton(card, button) {
    const done = Boolean(card.chosen || card.dismissed);
    const chosen = Boolean(button.actionId) && card.chosen === button.actionId;
    const running = Boolean(button.actionId) && card.running === button.actionId;
    if (button.navigate) {
      return h('button.btn.sm.ghost', { type: 'button', onclick: () => openPath(button.navigate) }, icon('dish', 15), button.label);
    }
    return h('button.btn.sm', {
      type: 'button',
      class: chosen ? 'primary' : button.primary && !done ? 'primary' : 'outline',
      disabled: done || Boolean(card.running) || busy,
      onclick: () => (button.dismiss ? dismissCard(card) : runCardAction(card, button)),
    }, running ? h('span.assistant-spinner') : chosen ? icon('check', 15) : button.dismiss ? null : icon('plus', 15), chosen ? `Đã chọn: ${button.label}` : button.label);
  }

  function renderCard(card) {
    if (card.type === 'meal_options') {
      return h('div.assistant-card',
        h('div.assistant-card-title', icon('dish', 16), card.title),
        card.options.map((o) => h('div.assistant-option', { class: card.chosen && o.buttons.some((b) => b.actionId === card.chosen) ? 'chosen' : '' },
          o.label && h('span.sug-label', o.label),
          h('div.assistant-option-names', o.recipes.map((r) => h('span', { class: r.role === 'RICE' ? 'muted' : '' }, r.name))),
          h('div.sug-money', h('strong', formatVnd(o.purchaseCost ?? 0)), ' tiền đi chợ',
            card.note && h('span.muted.small', ` · ${card.note}`)),
          h('div.muted.small', `${o.kcal} kcal · ${o.protein} g đạm/người · ${o.minutes} phút`),
          o.warnings?.length > 0 && h('ul.sug-warnings', o.warnings.slice(0, 3).map((w) =>
            h('li', { class: w.type }, icon(w.type === 'good' ? 'check' : 'info', 14), h('span', w.text)))),
          h('div.assistant-card-buttons', o.buttons.map((b) => cardButton(card, b))))),
        card.advice?.length > 0 && h('details.assistant-advice',
          h('summary', 'Lưu ý chế biến theo sức khỏe'),
          h('ul', card.advice.map((a) => h('li', h('strong', `${a.label}: `), a.advice)))),
        card.disclaimer && h('div.muted.small', icon('info', 13), ' ', card.disclaimer),
        card.error && h('div.small', { style: { color: 'var(--red, #c0392b)' } }, card.error));
    }
    if (card.type === 'plan_options') {
      return h('div.assistant-card',
        h('div.assistant-card-title', icon('calendar', 16), card.title),
        card.options.map((o) => h('div.assistant-option', { class: card.chosen && o.buttons.some((b) => b.actionId === card.chosen) ? 'chosen' : '' },
          o.label && h('span.sug-label', o.label),
          o.sampleDishes?.length > 0 && h('div.small', h('strong', 'Món tiêu biểu: '), o.sampleDishes.join(', ')),
          h('div.sug-money', h('strong', formatVnd(o.purchaseCost ?? 0)), ' tiền đi chợ',
            card.note && h('span.muted.small', ` · ${card.note}`)),
          h('div.muted.small', `${o.kcal} kcal · ${o.protein} g đạm · ${o.vegGrams} g rau/người/ngày`),
          o.warnings?.length > 0 && h('ul.sug-warnings', o.warnings.slice(0, 3).map((w) =>
            h('li', { class: w.type }, icon(w.type === 'good' ? 'check' : 'info', 14), h('span', w.text)))),
          h('div.assistant-card-buttons', o.buttons.map((b) => cardButton(card, b))))),
        card.advice?.length > 0 && h('details.assistant-advice',
          h('summary', 'Lưu ý chế biến theo sức khỏe'),
          h('ul', card.advice.map((a) => h('li', h('strong', `${a.label}: `), a.advice)))),
        card.disclaimer && h('div.muted.small', icon('info', 13), ' ', card.disclaimer),
        card.error && h('div.small', { style: { color: 'var(--red, #c0392b)' } }, card.error));
    }
    if (card.type === 'choices') {
      return h('div.assistant-card',
        h('div.assistant-card-title', icon('sparkle', 16), card.question),
        h('div.assistant-card-buttons', card.buttons.map((b) => cardButton(card, b))),
        card.dismissed && h('div.muted.small', 'Đã bỏ qua'),
        card.error && h('div.small', { style: { color: 'var(--red, #c0392b)' } }, card.error));
    }
    if (card.type === 'ask_household') return renderHouseholdCard(card);
    return null;
  }

  /** Thẻ hỏi sức khỏe cả nhà: chip chọn nhiều + ô "Bệnh khác" + nút; bấm nút = gửi 1 tin nhắn có cấu trúc cho trợ lý. */
  function renderHouseholdCard(card) {
    card.selected ??= [];
    const done = Boolean(card.answered);
    const toggle = (code) => {
      if (done || busy) return;
      const on = card.selected.includes(code);
      if (code === 'NONE') {
        card.selected = on ? [] : ['NONE'];
        if (!on) card.other = '';
      } else card.selected = on ? card.selected.filter((c) => c !== code) : [...card.selected.filter((c) => c !== 'NONE'), code];
      saveState(state);
      draw();
    };
    return h('div.assistant-card',
      h('div.assistant-card-title', icon('sparkle', 16), 'Cả nhà mình có ai cần ăn kiêng không?'),
      card.reason && h('div.muted.small', card.reason),
      h('div.chips', card.options.map((o) => h('button.chip', {
        type: 'button', class: card.selected.includes(o.code) ? 'selected' : '', disabled: done || busy, 'aria-pressed': String(card.selected.includes(o.code)),
        onclick: () => toggle(o.code),
      }, o.label))),
      h('input.input.assistant-ask-other', {
        type: 'text', maxlength: 80, placeholder: 'Bệnh khác… (tùy chọn)', 'aria-label': 'Bệnh khác', value: card.other ?? '', disabled: done || busy,
        oninput: (e) => { card.other = e.target.value; },
        onchange: () => saveState(state),
      }),
      h('div.assistant-card-buttons', card.buttons.map((b) => h('button.btn.sm', {
        type: 'button',
        class: card.answered === b.reply ? 'primary' : b.primary && !done ? 'primary' : 'outline',
        disabled: done || busy,
        onclick: () => answerHousehold(card, b),
      }, card.answered === b.reply ? icon('check', 15) : null, b.label))));
  }

  async function answerHousehold(card, button) {
    if (busy || card.answered) return;
    const isSkip = button.reply === 'skip';
    const labels = isSkip ? [] : card.selected.map((code) => card.options.find((o) => o.code === code)?.label).filter(Boolean);
    const other = isSkip ? '' : (card.other ?? '').replace(/[\r\n[\]]+/g, ' ').trim().slice(0, 80);
    const save = { once: 'chỉ lần này', save: 'lưu luôn', skip: 'bỏ qua' }[button.reply] ?? 'bỏ qua';
    const healthText = isSkip ? '(bỏ qua)' : (labels.length ? labels.join(', ') : '(chưa chọn)');
    card.answered = button.reply;
    saveState(state);
    const ok = await submit(`[Trả lời thẻ] Sức khỏe: ${healthText} · Khác: ${other || '(trống)'} · Lưu: ${save}`);
    if (!ok) {
      card.answered = null;
      saveState(state);
      draw();
    }
  }

  function openPath(path) {
    if (typeof path !== 'string' || !path.startsWith('/')) return;
    navigate(path);
    if (window.matchMedia('(max-width: 860px)').matches) setOpen(false);
  }

  function dismissCard(card) {
    card.dismissed = true;
    saveState(state);
    draw();
  }

  async function runCardAction(card, button) {
    if (busy || card.running || card.chosen) return;
    card.running = button.actionId;
    card.error = null;
    draw();
    try {
      const result = await assistantApi.runAction(button.actionId, { client: clientState() });
      card.chosen = button.actionId;
      state.messages.push({ role: 'bot', text: result.reply, actions: result.actions, cards: result.cards });
      applyClientActions(result);
    } catch (err) {
      if (err.status === 401) return;
      card.error = err.message;
      if (err.status === 409 || err.status === 404) card.dismissed = true; // đã chọn ở tab khác / hết hạn
    } finally {
      card.running = null;
      saveState(state);
      if (session.isLoggedIn) draw();
    }
  }

  const clientState = () => ({ page: location.hash.replace(/^#/, '') || '/home', activePlanId: session.activePlanId, favorites: [...favorites.ids()] });

  function draw() {
    const items = state.messages.map(bubble);
    if (!state.messages.length) {
      items.push(h('div.assistant-welcome',
        h('p', h('strong', `Chào ${session.user?.name ?? 'bạn'}!`), ' Mình là trợ lý của MealMate. Bạn cứ nói việc cần làm, mình sẽ tự thao tác trong app: lên thực đơn, đổi món, đánh dấu đã mua/đã nấu, quản lý tủ bếp, chỉnh ngân sách…'),
        h('div.assistant-suggest', SUGGESTIONS.map((s) => h('button.chip', { type: 'button', onclick: () => submit(s) }, s)))));
    }
    if (busy) {
      items.push(h('div.assistant-msg.bot.working',
        progress.map((p) => h('div.assistant-step', { class: p.ok === undefined ? 'running' : p.ok ? 'ok' : 'fail' },
          p.ok === undefined ? h('span.assistant-spinner') : icon(p.ok ? 'check' : 'close', 14), p.label)),
        h('div.typing', h('span'), h('span'), h('span'), h('em.muted.small', progress.length ? ' Đang làm tiếp…' : ' Đang suy nghĩ…'))));
    }
    if (enabled === false) items.push(h('div.assistant-msg.bot.error', 'Trợ lý AI chưa được bật trên máy chủ (thiếu GEMINI_API_KEY).'));
    mount(messages, items);
    input.disabled = busy || enabled === false;
    send.disabled = busy || enabled === false;
    if (mic) mic.disabled = busy || enabled === false;
    scrollDown();
  }

  function setOpen(value) {
    open = value;
    panel.hidden = !open;
    fab.classList.toggle('active', open);
    document.body.classList.toggle('assistant-open', open);
    if (open) {
      draw();
      if (enabled === null) checkEnabled();
      setTimeout(() => input.focus(), 50);
    }
  }

  async function checkEnabled() {
    try {
      enabled = (await meta()).assistantEnabled !== false;
    } catch {
      enabled = true; // để server trả lỗi cụ thể khi gửi
    }
    if (open) draw();
  }

  /** Thực hiện các việc phía trình duyệt mà trợ lý yêu cầu (mở màn, yêu thích, đổi thực đơn đang xem). */
  function applyClientActions(result) {
    let navigated = false;
    for (const a of result.clientActions ?? []) {
      if (a.type === 'activePlan') session.activePlanId = a.planId;
      else if (a.type === 'favorite') favorites.set(a.recipeId, a.favorite);
      else if (a.type === 'navigate' && typeof a.path === 'string' && a.path.startsWith('/')) {
        navigate(a.path);
        navigated = true;
      }
    }
    const favoriteChanged = (result.clientActions ?? []).some((a) => a.type === 'favorite' || a.type === 'activePlan');
    if (!navigated && (result.changed?.length || favoriteChanged)) refresh();
    // Màn hẹp: trợ lý che màn hình, đóng lại để người dùng thấy màn vừa mở
    if (navigated && window.matchMedia('(max-width: 860px)').matches) setOpen(false);
  }

  async function submit(text) {
    const message = (text ?? input.value).trim();
    if (!message || busy) return false;
    input.value = '';
    autoSize();
    state.messages.push({ role: 'user', text: message });
    busy = true;
    progress = [];
    draw();
    let ok = false;
    try {
      const result = await assistantApi.chatStream({
        message,
        conversationId: state.conversationId,
        client: clientState(),
      }, (event) => {
        if (event.type === 'tool') progress.push({ label: event.label });
        else if (event.type === 'action') {
          const step = [...progress].reverse().find((p) => p.ok === undefined && p.label === event.action.label);
          if (step) step.ok = event.action.ok;
        }
        if (open) draw();
      });
      state.conversationId = result.conversationId;
      state.messages.push({ role: 'bot', text: result.reply, actions: result.actions, cards: result.cards });
      applyClientActions(result);
      ok = true;
    } catch (err) {
      if (err.status === 401) return false; // phiên hết hạn: router tự đưa về đăng nhập
      state.messages.push({ role: 'bot', text: err.message || 'Có lỗi xảy ra, thử lại nhé.', error: true, actions: err.details?.actions });
      if (err.details?.changed?.length) refresh();
    } finally {
      busy = false;
      saveState(state);
      if (session.isLoggedIn) draw();
      if (open) input.focus();
    }
    return ok;
  }

  async function resetChat() {
    if (busy) return;
    const old = state.conversationId;
    state = { conversationId: null, messages: [] };
    saveState(state);
    draw();
    if (old) assistantApi.reset(old).catch(() => {});
  }

  const autoSize = () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
  };
  input.addEventListener('input', autoSize);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  });
  send.addEventListener('click', () => submit());
  fab.addEventListener('click', () => setOpen(!open));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

  // Nhập bằng giọng nói (tiếng Việt) nếu trình duyệt hỗ trợ
  if (mic) {
    let recognition = null;
    mic.addEventListener('click', () => {
      if (recognition) { recognition.stop(); return; }
      recognition = new SpeechRecognition();
      recognition.lang = 'vi-VN';
      recognition.interimResults = true;
      const before = input.value ? `${input.value.trim()} ` : '';
      mic.classList.add('listening');
      recognition.onresult = (e) => {
        input.value = before + [...e.results].map((r) => r[0].transcript).join('');
        autoSize();
      };
      recognition.onend = () => {
        mic.classList.remove('listening');
        recognition = null;
        if (input.value.trim()) submit();
      };
      recognition.onerror = () => {};
      recognition.start();
    });
  }

  const api = {
    /** Gọi mỗi lần router render: chỉ hiện ở các màn người dùng đã đăng nhập (không ở màn đăng nhập/thiết lập/admin). */
    sync({ show }) {
      // Đổi tài khoản trên cùng trình duyệt → không lộ hội thoại của người trước
      if (session.user?.id !== userId) {
        userId = session.user?.id;
        state = loadState();
        if (open) draw();
      }
      visible = show && session.isLoggedIn && !session.isAdmin && enabled !== false;
      fab.hidden = !visible;
      if (!visible && open) setOpen(false);
      if (visible && enabled === null) checkEnabled().then(() => api.sync({ show }));
    },
  };
  ui = { api };
  return api;
}
