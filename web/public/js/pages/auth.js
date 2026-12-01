// S02 · Đăng nhập / Tạo tài khoản. Mặc định là Đăng nhập; ?mode=register (từ màn Làm quen) mở form Đăng ký.
import { auth } from '../api.js';
import { navigate } from '../app.js';
import { session } from '../state.js';
import { field, showFormError, withBusy } from '../ui.js';
import { h, icon, IMAGES, mount } from '../util.js';

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export default function render(container, { query }) {
  let mode = query.mode === 'register' ? 'register' : 'login';
  let showPassword = false;
  const values = { name: '', email: '', password: '' };
  const notice = session.takeLogoutReason();

  const draw = () => {
    const isRegister = mode === 'register';
    const error = h('p.form-error.hidden', { 'aria-live': 'assertive' });
    const input = (key, attrs) => h('input', { value: values[key], oninput: (e) => (values[key] = e.target.value), ...attrs });

    const nameInput = isRegister && input('name', { placeholder: 'Nguyễn Minh Anh', autocomplete: 'name', maxlength: 60 });
    const emailInput = input('email', { type: 'email', placeholder: 'ban@example.com', autocomplete: 'email' });
    const password = input('password', { type: showPassword ? 'text' : 'password', placeholder: 'ít nhất 6 ký tự', autocomplete: isRegister ? 'new-password' : 'current-password' });
    const submit = h('button.btn.primary.lg.block', { type: 'submit' }, isRegister ? 'Tạo tài khoản' : 'Đăng nhập', icon('chevron', 18));

    const onSubmit = (e) => {
      e.preventDefault();
      error.classList.add('hidden');
      // Kiểm tra ngay trên trình duyệt, báo lỗi cạnh ô liên quan
      if (isRegister && !values.name.trim()) return showFormError(error, 'Vui lòng nhập họ và tên', nameInput);
      if (!isEmail(values.email)) return showFormError(error, 'Email không hợp lệ', emailInput);
      if (values.password.length < 6) return showFormError(error, 'Mật khẩu tối thiểu 6 ký tự', password);
      withBusy(submit, async () => {
        try {
          const res = isRegister
            ? await auth.register(values.name.trim(), values.email.trim(), values.password)
            : await auth.login(values.email.trim(), values.password);
          session.save(res.user, res.token);
          if (isRegister) navigate('/setup', { replace: true });
          else navigate(res.user.role === 'admin' ? '/admin' : '/home', { replace: true });
        } catch (err) {
          const target = err.status === 409 ? emailInput : err.status === 401 ? password : null;
          showFormError(error, err.message, target);
        }
      });
    };

    const switchMode = (next) => { mode = next; draw(); };

    mount(container, h('div.auth-wrap',
      h('div.auth-visual',
        h('img', { src: IMAGES.bunThitNuong, alt: '' }),
        h('div.overlay',
          h('span.brand-badge', icon('check', 16), 'MealMate'),
          h('h2', { style: { marginTop: '14px' } }, 'Một tuần ăn ngon, đi chợ gọn gàng.'),
          h('p', { style: { opacity: 0.85 } }, 'Thực đơn, danh sách mua sắm và tủ bếp – tất cả ở một nơi.'))),
      h('div.auth-panel',
        notice && h('p.form-error', { role: 'status', style: { background: 'var(--orange-soft)', color: '#b45f0f' } }, notice),
        h('div.segmented', { role: 'tablist' },
          h('button', { type: 'button', role: 'tab', 'aria-selected': String(!isRegister), class: !isRegister ? 'active' : '', onclick: () => switchMode('login') }, 'Đăng nhập'),
          h('button', { type: 'button', role: 'tab', 'aria-selected': String(isRegister), class: isRegister ? 'active' : '', onclick: () => switchMode('register') }, 'Đăng ký')),
        h('div',
          h('h1', { style: { fontSize: '28px' } }, isRegister ? 'Tạo tài khoản' : 'Đăng nhập'),
          h('p.muted', isRegister ? 'Một tuần khỏe mạnh, nhẹ nhàng bắt đầu từ đây.' : 'Chào mừng bạn quay lại với MealMate!')),
        h('form.stack', { onsubmit: onSubmit, novalidate: true },
          isRegister && field('Họ và tên', nameInput),
          field('Địa chỉ email', emailInput),
          field('Mật khẩu', h('div.pw', password,
            h('button.icon-btn.plain.clear', {
              type: 'button',
              'aria-label': showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu',
              onclick: () => { showPassword = !showPassword; draw(); },
            }, icon(showPassword ? 'eyeOff' : 'eye', 18)))),
          error,
          submit),
        h('p.muted', { style: { textAlign: 'center' } },
          isRegister ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? ',
          h('button.link-btn', { type: 'button', onclick: () => switchMode(isRegister ? 'login' : 'register') }, isRegister ? 'Đăng nhập' : 'Đăng ký')))));
  };
  draw();
}
