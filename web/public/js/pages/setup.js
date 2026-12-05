// S03 · Thiết lập tùy chọn (3 bước). Mở từ Cá nhân với ?edit=1 thì lưu xong quay lại.
// Mọi lựa chọn ở đây đều được bộ lên thực đơn dùng thật: số người, bữa nấu ở nhà, mục tiêu,
// khẩu vị, thời gian nấu, món cần tránh, gia vị sẵn có và ngân sách.
import { me, meta } from '../api.js';
import { navigate } from '../app.js';
import { asyncView, chip, headerBar, toggle, withBusy } from '../ui.js';
import { formatVnd, h, icon, mount } from '../util.js';

const GOALS = [
  ['Ăn uống cân bằng', 'Khoảng 2.000 kcal/người/ngày, đủ đạm và rau'],
  ['Giảm cân lành mạnh', 'Khoảng 1.600 kcal, bớt tinh bột, nhiều đạm và rau'],
  ['Tăng cơ', 'Khoảng 2.500 kcal, nhiều đạm'],
  ['Tiết kiệm chi phí', 'Ưu tiên món rẻ mà vẫn đủ chất'],
];
const SLOTS = [['BREAKFAST', 'Bữa sáng'], ['LUNCH', 'Bữa trưa'], ['DINNER', 'Bữa tối'], ['SNACK', 'Bữa phụ']];
const TASTES = ['Cay', 'Thanh đạm', 'Chua ngọt', 'Đậm đà'];
const TIMES = [[null, 'Không giới hạn'], [20, '≤ 20 phút'], [30, '≤ 30 phút'], [45, '≤ 45 phút']];
const AVOID = ['Hải sản', 'Thịt bò', 'Thịt heo', 'Thịt gà', 'Trứng', 'Sữa', 'Đậu phộng', 'Đồ cay'];
// Tình trạng sức khỏe trong nhà: lọc món cho cả mâm (khớp healthConditions phía server)
const HEALTH = [['OBESITY', 'Thừa cân / béo phì'], ['GOUT', 'Gout'], ['LIVER', 'Bệnh gan'], ['TODDLER', 'Có trẻ dưới 3 tuổi'],
  ['DIABETES', 'Tiểu đường'], ['HYPERTENSION', 'Cao huyết áp']];
const BUDGET_STEP = 50_000;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function counter({ value, unit, onMinus, onPlus, minusLabel, plusLabel, minDisabled, maxDisabled }) {
  return h('div.card.row.between',
    h('button.icon-btn', { 'aria-label': minusLabel, disabled: minDisabled, onclick: onMinus }, h('strong', { style: { fontSize: '20px' } }, '−')),
    h('div', { style: { textAlign: 'center' } }, h('div', { style: { fontSize: '30px', fontWeight: 800 } }, value), h('div.muted', unit)),
    h('button.icon-btn', { 'aria-label': plusLabel, disabled: maxDisabled, onclick: onPlus }, icon('plus')));
}

function optionCard(title, subtitle, selected, onClick) {
  return h('button.card.clickable.row', {
    type: 'button',
    style: { textAlign: 'left', width: '100%', borderColor: selected ? 'var(--green)' : '', background: selected ? 'var(--green-soft)' : '' },
    onclick: onClick,
  },
  h('div.grow', { style: { flex: 1 } }, h('div', { style: { fontWeight: selected ? 700 : 500 } }, title), subtitle && h('div.muted.small', subtitle)),
  selected && h('span.green', icon('check')));
}

const toggleIn = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export default function render(container, { query }) {
  const editing = query.edit === '1';
  let step = 1;
  let prefs;
  let maxServings = 10;
  let healthTouched = false;
  let healthNone = false;
  let estimate = null; // { minimum, comfortable, suggestedWeeklyBudget } cho tùy chọn đang chọn
  let estimateKey = '';

  // Ước tính chi phí chạy trên server với tùy chọn nháp (không ghi tạm vào DB để tránh bật nhầm healthConfirmed)
  const refreshEstimate = async () => {
    const key = JSON.stringify([prefs.servings, prefs.mealSlots, prefs.goal, prefs.avoid, prefs.hasBasicSeasonings, prefs.healthConditions]);
    if (key === estimateKey) return;
    estimateKey = key;
    estimate = null;
    try {
      const result = await me.estimate({
        days: 7,
        servings: prefs.servings,
        mealSlots: prefs.mealSlots,
        goal: prefs.goal,
        avoid: prefs.avoid,
        hasBasicSeasonings: prefs.hasBasicSeasonings,
        healthConditions: prefs.healthConditions,
      });
      if (key === estimateKey) {
        estimate = result;
        if (!prefs.budgetTouched) prefs.weeklyBudget = result.suggestedWeeklyBudget;
        if (step === 3 && container.isConnected) draw();
      }
    } catch {
      /* ước tính là phần phụ, lỗi thì bỏ qua */
    }
  };

  const draw = () => {
    const error = h('p.form-error.hidden', { style: { background: 'var(--orange-soft)', color: '#b45f0f' } });
    const canContinue = step !== 1 || prefs.mealSlots.length > 0;
    const next = h('button.btn.primary.lg.block', {
      disabled: !canContinue,
      onclick: () => {
        if (step < 3) {
          step++;
          if (step === 3) refreshEstimate();
          draw();
          return;
        }
        withBusy(next, async () => {
          next.textContent = 'Đang lưu…';
          try {
            const { budgetTouched, healthConditions, ...rest } = prefs;
            const body = healthTouched ? { ...rest, healthConditions } : rest;
            await me.savePreferences(body);
            navigate(editing ? '/profile' : '/home', { replace: true });
          } catch (err) {
            next.textContent = 'Hoàn tất';
            error.textContent = err.message;
            error.classList.remove('hidden');
          }
        });
      },
    }, step < 3 ? 'Tiếp tục' : 'Hoàn tất', icon('chevron', 18));

    let body;
    if (step === 1) {
      body = [
        h('h2', 'Bạn nấu cho mấy người?'), h('p.muted', 'Lượng nguyên liệu và tiền đi chợ tính theo số người.'),
        counter({
          value: prefs.servings, unit: 'người', minusLabel: 'Giảm', plusLabel: 'Tăng',
          minDisabled: prefs.servings <= 1, maxDisabled: prefs.servings >= maxServings,
          onMinus: () => { prefs.servings = clamp(prefs.servings - 1, 1, maxServings); draw(); },
          onPlus: () => { prefs.servings = clamp(prefs.servings + 1, 1, maxServings); draw(); },
        }),
        h('h3', { style: { marginTop: '8px' } }, 'Những bữa nấu ở nhà'),
        h('p.muted', 'Bữa ăn ngoài thì không lên món và không tính tiền chợ.'),
        h('div.chips', SLOTS.map(([key, label]) => chip(label, prefs.mealSlots.includes(key), () => {
          prefs.mealSlots = toggleIn(prefs.mealSlots, key);
          draw();
        }))),
        !prefs.mealSlots.length && h('p.small.orange', 'Chọn ít nhất 1 bữa.'),
      ];
    } else if (step === 2) {
      body = [
        h('h2', 'Mục tiêu ăn uống'), h('p.muted', 'Dùng để cân đối calo, đạm và lượng cơm mỗi bữa.'),
        ...GOALS.map(([g, sub]) => optionCard(g, sub, prefs.goal === g, () => { prefs.goal = g; draw(); })),
        h('h3', { style: { marginTop: '8px' } }, 'Khẩu vị gia đình'),
        h('p.muted', 'Món hợp khẩu vị được ưu tiên xếp vào thực đơn.'),
        h('div.chips', TASTES.map((t) => chip(t, prefs.tastes.includes(t), () => { prefs.tastes = toggleIn(prefs.tastes, t); draw(); }))),
        h('h3', { style: { marginTop: '8px' } }, 'Thời gian nấu ngày thường'),
        h('p.muted', 'Cuối tuần được nấu lâu hơn 30 phút.'),
        h('div.chips', TIMES.map(([v, label]) => chip(label, prefs.maxMinutes === v, () => { prefs.maxMinutes = v; draw(); }))),
      ];
    } else {
      const low = estimate && prefs.weeklyBudget < estimate.minimum;
      body = [
        h('h2', 'Món cần tránh'),
        h('p.muted', 'Thực đơn sẽ bỏ hẳn các món có nguyên liệu này.'),
        h('div.chips', AVOID.map((a) => chip(a, prefs.avoid.includes(a), () => {
          prefs.avoid = toggleIn(prefs.avoid, a);
          draw();
          refreshEstimate();
        }))),
        h('h2', { style: { marginTop: '12px' } }, 'Sức khỏe người trong nhà'),
        h('p.muted', 'Cả nhà ăn chung mâm nên thực đơn chỉ chọn món hợp với mọi người (ví dụ có người gout thì bỏ tôm, mực, thịt bò). Chỉ để tham khảo, không thay lời khuyên bác sĩ.'),
        h('div.chips',
          HEALTH.map(([key, label]) => chip(label, prefs.healthConditions.includes(key), () => {
            prefs.healthConditions = toggleIn(prefs.healthConditions, key);
            healthTouched = true;
            healthNone = false;
            draw();
            refreshEstimate();
          })),
          chip('Không ai bị bệnh', healthNone && !prefs.healthConditions.length, () => {
            prefs.healthConditions = [];
            healthTouched = true;
            healthNone = true;
            draw();
            refreshEstimate();
          })),
        h('div.card.row.between', { style: { marginTop: '8px' } },
          h('div', h('strong', 'Bếp đã có gia vị cơ bản'),
            h('div.muted.small', 'Gạo, tỏi, hành tím, nước mắm, dầu ăn, đường, muối, hạt nêm, tiêu, nước tương, dầu hào – không đưa vào danh sách đi chợ.')),
          toggle(prefs.hasBasicSeasonings, (v) => { prefs.hasBasicSeasonings = v; refreshEstimate(); }, 'Đã có gia vị cơ bản')),
        h('h2', { style: { marginTop: '12px' } }, 'Ngân sách đi chợ mỗi tuần'),
        h('p.muted', `Cho ${prefs.servings} người, ${prefs.mealSlots.length} bữa/ngày nấu ở nhà.`),
        counter({
          value: formatVnd(prefs.weeklyBudget), unit: 'mỗi tuần',
          minusLabel: 'Giảm 50.000đ', plusLabel: 'Tăng 50.000đ',
          minDisabled: prefs.weeklyBudget <= 100_000, maxDisabled: prefs.weeklyBudget >= 10_000_000,
          onMinus: () => { prefs.weeklyBudget = clamp(prefs.weeklyBudget - BUDGET_STEP, 100_000, 10_000_000); prefs.budgetTouched = true; draw(); },
          onPlus: () => { prefs.weeklyBudget = clamp(prefs.weeklyBudget + BUDGET_STEP, 100_000, 10_000_000); prefs.budgetTouched = true; draw(); },
        }),
        estimate
          ? h('div.card.soft.stack.tight',
            h('div.row.between', h('span', 'Tối thiểu (vẫn đủ chất, không lặp món)'), h('strong', formatVnd(estimate.minimum))),
            h('div.row.between', h('span', 'Thoải mái'), h('strong', formatVnd(estimate.comfortable))),
            h('div.muted.small', `Khoảng ${formatVnd(estimate.perPersonDay.minimum)}–${formatVnd(estimate.perPersonDay.comfortable)}/người/ngày theo giá chợ tham khảo.`),
            low && h('p.small.orange', 'Ngân sách thấp hơn mức tối thiểu: MealMate vẫn lên thực đơn tiết kiệm nhất nhưng sẽ vượt mức này.'),
            prefs.weeklyBudget !== estimate.suggestedWeeklyBudget && h('button.btn.ghost.sm', {
              style: { alignSelf: 'flex-start' },
              onclick: () => { prefs.weeklyBudget = estimate.suggestedWeeklyBudget; prefs.budgetTouched = true; draw(); },
            }, `Dùng mức gợi ý ${formatVnd(estimate.suggestedWeeklyBudget)}`))
          : h('p.muted.small', 'Đang tính mức chi phí phù hợp…'),
      ];
    }

    const showBack = step > 1 || editing;
    mount(container, h('div.setup-wrap',
      headerBar('Vài điều về bạn', {
        subtitle: `Bước ${step}/3`,
        back: showBack ? () => (step > 1 ? (step--, draw()) : navigate('/profile')) : false,
      }),
      h('div.progress', h('div.progress-fill', { style: { width: `${(step / 3) * 100}%` } })),
      h('div.stack', body),
      error,
      next));
  };

  asyncView(container, async () => {
    const [data, m] = await Promise.all([me.preferences(), meta().catch(() => null)]);
    if (m) maxServings = m.maxServings;
    return data;
  }, (data) => {
    prefs = {
      servings: Math.min(data.servings ?? 2, maxServings),
      goal: data.goal || 'Ăn uống cân bằng',
      weeklyBudget: data.weeklyBudget ?? 900_000,
      tastes: data.tastes ?? [],
      avoid: data.avoid ?? [],
      mealSlots: data.mealSlots?.length ? data.mealSlots : ['BREAKFAST', 'LUNCH', 'DINNER'],
      maxMinutes: data.maxMinutes ?? null,
      hasBasicSeasonings: data.hasBasicSeasonings !== false,
      healthConditions: data.healthConditions ?? [],
      // Người dùng đã có ngân sách riêng (đang sửa) thì không tự đổi theo gợi ý
      budgetTouched: editing,
    };
    healthTouched = Boolean(data.healthConfirmed || data.healthConditions?.length);
    healthNone = Boolean(data.healthConfirmed && !data.healthConditions?.length);
    queueMicrotask(draw);
    return h('div');
  });
}
