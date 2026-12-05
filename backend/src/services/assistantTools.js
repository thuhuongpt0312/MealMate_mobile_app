// Bộ công cụ của trợ lý AI: mỗi công cụ = 1 thao tác người dùng làm được trong app.
// Công cụ KHÔNG đụng trực tiếp vào dữ liệu – nó gọi lại REST API của chính app bằng token của người dùng
// (`ctx.api`), nên trợ lý chỉ làm được đúng những gì người dùng được phép làm, qua cùng các bước kiểm tra.
// Kết quả trả cho model được rút gọn (chỉ trường cần thiết) để tiết kiệm token và tránh model đọc nhầm.
import { MEAL_SLOTS } from '../data/seed.js';
import { HEALTH_CONDITIONS } from './health.js';
import { cheapestIngredientsSummary } from './mealPlanner.js';
import { plain } from './recipeView.js';

const SLOTS = Object.keys(MEAL_SLOTS);
const GOALS = ['Ăn uống cân bằng', 'Giảm cân lành mạnh', 'Tăng cơ', 'Tiết kiệm chi phí'];
const TASTES = ['Cay', 'Thanh đạm', 'Chua ngọt', 'Đậm đà'];
const SCREENS = {
  home: '/home', plan: '/plan', shopping: '/shopping', pantry: '/pantry', nutrition: '/nutrition', favorites: '/favorites',
  history: '/history', 'cost-stats': '/cost-stats', profile: '/profile', setup: '/setup?edit=1', 'create-plan': '/create-plan',
  notifications: '/notifications',
};
const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const weekdayOf = (iso) => WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()];
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const slotName = (slot) => MEAL_SLOTS[slot]?.toLowerCase() ?? slot;

/** Lỗi công cụ: trả về cho model đọc (để nó tự sửa hoặc giải thích cho người dùng), không làm hỏng cả lượt. */
export class ToolError extends Error {}

// ---------- Schema ngắn gọn ----------
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const num = (description, extra = {}) => ({ type: 'number', description, ...extra });
const int = (description, extra = {}) => ({ type: 'integer', description, ...extra });
const bool = (description) => ({ type: 'boolean', description });
const arr = (items, description) => ({ type: 'array', items, description });
const obj = (properties, required = []) => ({ type: 'object', properties, ...(required.length && { required }) });
const slotParam = str('Bữa ăn', { enum: SLOTS });
const dateParam = str('Ngày dạng YYYY-MM-DD (quy đổi "thứ 4", "mai"… sang ngày cụ thể trong thực đơn)');
const planParam = str('Mã thực đơn; bỏ trống = thực đơn đang xem');
const HEALTH_KEYS = Object.keys(HEALTH_CONDITIONS);
const healthParam = arr(str('OBESITY = thừa cân/béo phì, GOUT = gout, LIVER = bệnh gan (viêm gan, gan nhiễm mỡ), TODDLER = trẻ dưới 3 tuổi, '
  + 'DIABETES = tiểu đường, HYPERTENSION = cao huyết áp', { enum: HEALTH_KEYS }), 'Tình trạng sức khỏe của người trong nhà (cả mâm ăn chung)');
// Các lựa chọn trên thẻ hỏi sức khỏe cả nhà (ask_household); mã khớp HEALTH_CONDITIONS + NONE
const HOUSEHOLD_OPTIONS = [
  { code: 'GOUT', label: 'Gout' }, { code: 'DIABETES', label: 'Tiểu đường' }, { code: 'HYPERTENSION', label: 'Huyết áp' },
  { code: 'LIVER', label: 'Bệnh gan' }, { code: 'OBESITY', label: 'Thừa cân' }, { code: 'TODDLER', label: 'Bé dưới 3 tuổi' },
  { code: 'NONE', label: 'Không ai' },
];
// Công cụ được phép gắn vào nút bấm (offer_choices): chỉ các thao tác của người dùng, không gắn công cụ tạo nút
const BUTTON_TOOLS = new Set(['update_preferences', 'create_meal_plan', 'add_meal_to_plan', 'swap_meal', 'set_meal_cooked',
  'set_shopping_items_bought', 'add_shopping_item', 'remove_shopping_item', 'rebuild_shopping_list', 'add_pantry_items',
  'update_pantry_item', 'remove_pantry_items', 'set_favorite', 'open_screen', 'delete_meal_plan']);

const fmt = (n) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

/** Kiểm tra bằng CODE xem đã biết sức khỏe cả nhà chưa; nếu chưa (hoặc đổi số người mà chưa nói sức khỏe) → hiện thẻ ask_household và chặn chạy tiếp. */
async function ensureHouseholdHealth(args, ctx, context) {
  const prefs = await ctx.api('GET', '/me/preferences');
  const servingsChanged = args.servings != null && args.servings !== prefs.servings;
  if (args.healthConditions === undefined && !args.skipHealthCheck && (!prefs.healthConfirmed || servingsChanged)) {
    const meta = await ctx.api('GET', '/meta').catch(() => null);
    const maxServings = meta?.maxServings ?? 10;
    const reason = !prefs.healthConfirmed
      ? 'Để mình lọc món an toàn cho cả nhà.'
      : `Bạn đổi sang ${args.servings} người – xác nhận lại sức khỏe cả nhà nhé.`;
    ctx.cards.push({
      type: 'ask_household',
      reason,
      context,
      options: HOUSEHOLD_OPTIONS.map((o) => ({ ...o })),
      buttons: [
        ...(context === 'suggest' ? [{ label: 'Chỉ lần này', reply: 'once' }] : []),
        { label: 'Lưu luôn', reply: 'save', primary: true },
        { label: 'Bỏ qua', reply: 'skip' },
      ],
    });
    return {
      needsHouseholdInfo: true,
      shownToUserAsCard: true,
      waitingForUserReply: true,
      ...(args.servings > maxServings && { servingsLimitNote: `App tính tối đa ${maxServings} người/mâm` }),
    };
  }
  return null;
}

// ---------- Tiện ích ----------
async function planIdOf(ctx, planId) {
  if (planId) return planId;
  if (ctx.cache.planId !== undefined) return ctx.cache.planId;
  const { items } = await ctx.api('GET', '/meal-plans');
  const preferred = items.find((p) => p.id === ctx.client.activePlanId);
  ctx.cache.planId = (preferred ?? items[0])?.id ?? null;
  if (!ctx.cache.planId) throw new ToolError('Người dùng chưa có thực đơn nào. Hãy tạo thực đơn trước (create_meal_plan).');
  return ctx.cache.planId;
}

const dishList = (ids, recipes) => ids.map((id) => ({ id, name: recipes?.[id]?.name ?? id }));

function compactPlan(plan, { date } = {}) {
  const perDay = new Map((plan.nutrition?.perDay ?? []).map((d) => [d.date, d]));
  const days = plan.days
    .filter((d) => !date || d.date === date)
    .map((d) => ({
      date: d.date,
      weekday: weekdayOf(d.date),
      kcalPerPerson: perDay.get(d.date)?.kcal,
      meals: (d.slots ?? d.meals.map((id) => ({ slot: plan.recipes?.[id]?.slot, dishes: [id] }))).map((s) => ({
        slot: s.slot,
        dishes: dishList(s.dishes, plan.recipes),
        cooked: Boolean(plan.cooked?.[`${d.date}|${s.slot}`]),
      })),
    }));
  if (date && !days.length) throw new ToolError(`Ngày ${date} không nằm trong thực đơn (${plan.startDate} → ${plan.endDate}).`);
  return {
    planId: plan.id,
    startDate: plan.startDate,
    endDate: plan.endDate,
    servings: plan.servings,
    budget: plan.budget,
    shoppingCost: plan.totalCost,
    netCost: plan.netCost ?? plan.totalCost,
    leftoverValueKeptForLater: plan.carryoverValue,
    pantryValueUsed: plan.pantryUsedValue,
    shoppingTrips: plan.trips,
    warnings: (plan.warnings ?? []).map((w) => w.message),
    nutrition: plan.nutrition && { targetPerPersonPerDay: plan.nutrition.target, averagePerPersonPerDay: plan.nutrition.average },
    legacyPlan: !plan.days.every((d) => Array.isArray(d.slots)) || undefined,
    days,
  };
}

const compactRecipe = (r) => ({
  id: r.id, name: r.name, role: r.role, slots: r.slots, minutes: r.minutes, pricePerServing: r.pricePerServing,
  kcal: r.calories, protein: r.nutrition?.protein, tags: r.tags,
});

const compactShopping = (i) => ({
  id: i.id, name: i.name, amount: i.amount, unit: i.unit, cost: i.cost, bought: i.bought, trip: i.trip,
  ...(i.leftover > 0 && { leftoverAfterUse: i.leftover }), ...(i.note && { note: i.note }), ...(i.auto === false && { manual: true }),
});

/** Tìm theo mã hoặc tên (không phân biệt dấu): khớp đúng trước, rồi tới chứa chuỗi. */
function findByIdOrName(list, key) {
  const exact = list.find((x) => x.id === key);
  if (exact) return exact;
  const k = plain(key);
  return list.find((x) => plain(x.name) === k) ?? list.find((x) => plain(x.name).includes(k) || k.includes(plain(x.name)));
}

// ---------- Danh sách công cụ ----------
// changes: dữ liệu nào bị đổi → web biết để tải lại màn đang mở.
export const TOOLS = [
  // ===== Tùy chọn & hồ sơ =====
  {
    name: 'get_preferences',
    description: 'Xem tùy chọn: số người, mục tiêu, ngân sách tuần, khẩu vị, món cần tránh, bữa nấu ở nhà, thời gian nấu tối đa, đã có gia vị cơ bản chưa, '
      + 'tình trạng sức khỏe (healthConditions) và healthConfirmed (false = người dùng chưa từng khai sức khỏe).',
    label: () => 'Xem tùy chọn',
    run: (args, ctx) => ctx.api('GET', '/me/preferences'),
  },
  {
    name: 'update_preferences',
    description: 'Sửa tùy chọn (chỉ gửi trường cần đổi). Mảng là danh sách ĐẦY ĐỦ sau khi sửa – đọc get_preferences trước nếu cần thêm/bớt 1 mục. '
      + 'Ảnh hưởng tới các thực đơn tạo SAU đó.',
    parameters: obj({
      servings: int('Số người ăn'),
      goal: str('Mục tiêu', { enum: GOALS }),
      weeklyBudget: int('Ngân sách đi chợ mỗi tuần (đồng)'),
      tastes: arr(str('Khẩu vị', { enum: TASTES }), 'Khẩu vị ưu tiên'),
      avoid: arr(str('Ví dụ: Hải sản, Thịt bò, Thịt heo, Thịt gà, Trứng, Sữa, Đậu phộng, Đồ cay'), 'Món/nguyên liệu cần tránh'),
      mealSlots: arr(slotParam, 'Các bữa nấu ở nhà'),
      maxMinutes: int('Thời gian nấu tối đa ngày thường (10–240 phút); 0 = không giới hạn'),
      hasBasicSeasonings: bool('Bếp đã có gia vị cơ bản (nước mắm, dầu ăn, đường, muối…)'),
      healthConditions: healthParam,
    }),
    changes: ['preferences'],
    label: () => 'Cập nhật tùy chọn',
    run: (args, ctx) => {
      const body = { ...args };
      if (body.maxMinutes === 0) body.maxMinutes = null;
      return ctx.api('PUT', '/me/preferences', body);
    },
  },
  {
    name: 'update_profile_name',
    description: 'Đổi tên hiển thị của người dùng.',
    parameters: obj({ name: str('Họ và tên mới') }, ['name']),
    changes: ['profile'],
    label: (a) => `Đổi tên thành "${a.name}"`,
    run: async (args, ctx) => (await ctx.api('PATCH', '/me/profile', { name: args.name })).user,
  },
  {
    name: 'estimate_budget',
    description: 'CHỈ dùng khi người dùng hỏi "hết khoảng bao nhiêu tiền?" để ước tính chi phí. KHÔNG dùng để từ chối khi người dùng nhờ lên thực đơn – hãy gọi propose_meal_plans.',
    parameters: obj({ days: int('Số ngày (1–7), mặc định 7'), servings: int('Số người, mặc định theo tùy chọn') }),
    label: () => 'Ước tính chi phí',
    run: (args, ctx) => {
      const q = new URLSearchParams(Object.entries(args).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
      return ctx.api('GET', `/me/plan-estimate${q.size ? `?${q}` : ''}`);
    },
  },

  // ===== Thực đơn =====
  {
    name: 'create_meal_plan',
    description: 'Tạo thẳng thực đơn (chỉ dùng cho luồng cũ hoặc khi người dùng đã chọn rõ; với yêu cầu lên thực đơn mới hãy dùng propose_meal_plans để hỏi sức khỏe, kiểm tra ngân sách và đưa phương án trước).',
    parameters: obj({
      days: int('Số ngày 1–7, mặc định 7'),
      servings: int('Số người, mặc định theo tùy chọn'),
      startDate: str('Ngày bắt đầu YYYY-MM-DD, mặc định hôm nay'),
    }),
    changes: ['plan', 'shopping'],
    label: (a) => `Tạo thực đơn ${a.days ?? 7} ngày`,
    run: async (args, ctx) => {
      const plan = await ctx.api('POST', '/meal-plans', { ...args, requestId: `assistant-${ctx.requestId}-${ctx.step}` });
      ctx.cache.planId = plan.id;
      ctx.clientActions.push({ type: 'activePlan', planId: plan.id });
      const full = await ctx.api('GET', `/meal-plans/${plan.id}`);
      return compactPlan(full);
    },
  },
  {
    name: 'list_meal_plans',
    description: 'Lịch sử thực đơn (mới nhất trước), kèm chi phí và ngân sách.',
    label: () => 'Xem lịch sử thực đơn',
    run: async (args, ctx) => (await ctx.api('GET', '/meal-plans')).items.map((p) => ({
      planId: p.id, startDate: p.startDate, endDate: p.endDate, servings: p.servings, budget: p.budget,
      shoppingCost: p.totalCost, netCost: p.netCost ?? p.totalCost, createdAt: p.createdAt,
    })),
  },
  {
    name: 'get_meal_plan',
    description: 'Xem thực đơn: món từng bữa từng ngày (mã + tên món), đã nấu chưa, chi phí, ngân sách, cảnh báo, dinh dưỡng trung bình. '
      + 'Truyền date để chỉ xem 1 ngày.',
    parameters: obj({ planId: planParam, date: dateParam }),
    label: (a) => (a.date ? `Xem thực đơn ${ddmm(a.date)}` : 'Xem thực đơn'),
    run: async (args, ctx) => compactPlan(await ctx.api('GET', `/meal-plans/${await planIdOf(ctx, args.planId)}`), { date: args.date }),
  },
  {
    name: 'delete_meal_plan',
    description: 'XÓA hẳn 1 thực đơn và danh sách đi chợ của nó. Không hoàn tác được: chỉ gọi với confirmed=true SAU KHI người dùng '
      + 'đã đồng ý rõ ràng ở tin nhắn trước; nếu chưa, hãy hỏi lại.',
    parameters: obj({ planId: str('Mã thực đơn cần xóa'), confirmed: bool('Người dùng đã xác nhận xóa') }, ['planId', 'confirmed']),
    changes: ['plan', 'shopping'],
    label: () => 'Xóa thực đơn',
    run: async (args, ctx) => {
      if (args.confirmed !== true) throw new ToolError('Chưa xóa: cần người dùng xác nhận rõ ràng trước.');
      await ctx.api('DELETE', `/meal-plans/${args.planId}`);
      ctx.cache.planId = undefined;
      return { deleted: args.planId };
    },
  },
  {
    name: 'find_meal_alternatives',
    description: 'Gợi ý các mâm thay thế cho 1 bữa (đã chấm điểm theo ngân sách, dinh dưỡng, đồ đã mua, không lặp món). '
      + 'Mỗi gợi ý có dishes (mảng mã món dùng cho swap_meal) và costDelta (tiền chợ tăng/giảm).',
    parameters: obj({ date: dateParam, slot: slotParam, planId: planParam }, ['date', 'slot']),
    label: (a) => `Tìm món thay ${slotName(a.slot)} ${ddmm(a.date)}`,
    run: async (args, ctx) => {
      const id = await planIdOf(ctx, args.planId);
      const { items } = await ctx.api('GET', `/meal-plans/${id}/days/${args.date}/slots/${args.slot}/alternatives`);
      return items.map((o) => ({ dishes: o.dishes, names: o.recipes.map((r) => r.name), costDelta: o.costDelta, kcal: o.kcal, protein: o.protein, minutes: o.minutes }));
    },
  },
  {
    name: 'swap_meal',
    description: 'Đổi món của 1 bữa. dishes = mảng mã món: bữa trưa/tối là [món một tô] hoặc [món mặn, canh hoặc rau, "com-trang"]; '
      + 'bữa sáng là [món ăn sáng]; bữa phụ là [món bữa phụ]. Lấy mã từ find_meal_alternatives hoặc search_recipes. '
      + 'Danh sách đi chợ phần chưa mua tự tính lại. Bữa đã nấu thì không đổi được.',
    parameters: obj({ date: dateParam, slot: slotParam, dishes: arr(str('Mã món'), 'Các món của bữa'), planId: planParam }, ['date', 'slot', 'dishes']),
    changes: ['plan', 'shopping'],
    label: (a) => `Đổi món ${slotName(a.slot)} ${ddmm(a.date)}`,
    run: async (args, ctx) => {
      const id = await planIdOf(ctx, args.planId);
      const plan = await ctx.api('PUT', `/meal-plans/${id}/days/${args.date}/slots/${args.slot}`, { dishes: args.dishes });
      return { swapped: true, day: compactPlan(plan, { date: args.date }).days[0], netCost: plan.netCost, warnings: (plan.warnings ?? []).map((w) => w.message) };
    },
  },
  {
    name: 'set_meal_cooked',
    description: 'Đánh dấu 1 bữa đã nấu (trừ nguyên liệu khỏi tủ bếp) hoặc bỏ đánh dấu (hoàn lại nguyên liệu).',
    parameters: obj({ date: dateParam, slot: slotParam, cooked: bool('true = đã nấu'), planId: planParam }, ['date', 'slot', 'cooked']),
    changes: ['plan', 'pantry'],
    label: (a) => `${a.cooked ? 'Đánh dấu đã nấu' : 'Bỏ đánh dấu đã nấu'} ${slotName(a.slot)} ${ddmm(a.date)}`,
    run: async (args, ctx) => {
      const id = await planIdOf(ctx, args.planId);
      await ctx.api('PUT', `/meal-plans/${id}/days/${args.date}/slots/${args.slot}/cooked`, { cooked: args.cooked });
      return { ok: true, cooked: args.cooked };
    },
  },

  {
    name: 'propose_meal_plans',
    description: 'Đề xuất 2–3 phương án thực đơn nhiều ngày (Tiết kiệm nhất, Cân bằng nhất, Ít phải mua nhất / Đủ chất) kèm tiền đi chợ và cảnh báo, '
      + 'CHƯA lưu hay ghi đè thực đơn hiện tại. Tự kiểm tra sức khỏe (hiện thẻ ask_household nếu chưa biết) và chặn khi ngân sách quá thấp để hỏi người dùng chọn hướng. '
      + 'LUÔN dùng công cụ này khi người dùng nhờ lên thực đơn tuần/nhiều ngày.',
    parameters: obj({
      days: int('Số ngày 1–7, mặc định 7'),
      servings: int('Số người, mặc định theo tùy chọn'),
      startDate: str('Ngày bắt đầu YYYY-MM-DD, mặc định hôm nay'),
      budget: int('Ngân sách đi chợ cho cả kỳ (đồng), chỉ điền khi người dùng nói rõ'),
      mealSlots: arr(str('Bữa ăn', { enum: SLOTS }), 'Các bữa nấu ở nhà, bỏ trống = theo tùy chọn'),
      healthConditions: healthParam,
      skipHealthCheck: bool('Chỉ đặt true khi người dùng vừa bấm Bỏ qua thẻ hỏi sức khỏe'),
      allowOverBudget: bool('Chỉ đặt true khi người dùng đã chọn vẫn xem phương án vượt ngân sách'),
    }),
    label: (a) => `Tìm phương án thực đơn ${a.days ?? 7} ngày`,
    run: async (args, ctx) => {
      const blocked = await ensureHouseholdHealth(args, ctx, 'plan');
      if (blocked) return blocked;

      const body = {
        days: args.days,
        servings: args.servings,
        startDate: args.startDate,
        budget: args.budget,
        mealSlots: args.mealSlots,
        healthConditions: args.healthConditions,
      };
      const clean = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined));
      const res = await ctx.api('POST', '/meal-plans/proposals', clean);
      const cheapestFull = Math.min(...res.options.map((o) => o.purchaseCost));
      const ratio = res.budget ? cheapestFull / res.budget : 1;
      const slotsPerDay = Math.max(1, res.mealSlots?.length ?? 3);
      const perPersonMeal = res.budget ? Math.round(res.budget / Math.max(1, res.days * res.servings * slotsPerDay)) : 0;

      const checkOneMeal = async () => {
        const slot = res.mealSlots?.includes('DINNER') ? 'DINNER' : (res.mealSlots?.[0] ?? 'DINNER');
        try {
          const s = await ctx.api('POST', '/me/meal-suggestions', {
            slot,
            servings: res.servings,
            budget: res.budget,
            ...(args.healthConditions !== undefined && { healthConditions: args.healthConditions }),
            limit: 3,
          });
          return { slot, cheapest: s.items?.length ? Math.min(...s.items.map((o) => o.purchaseCost)) : null };
        } catch {
          return { slot, cheapest: null };
        }
      };

      const healthForward = args.healthConditions !== undefined
        ? { healthConditions: args.healthConditions }
        : { skipHealthCheck: true };

      if (res.budget && ratio > 2.5) {
        const { slot, cheapest: oneMealCheapest } = await checkOneMeal();
        const feasibleDays = Math.min(res.days - 1, Math.floor((res.days * res.budget) / cheapestFull));
        let feasibleCost = null;
        if (feasibleDays >= 1) {
          try {
            const shorter = await ctx.api('POST', '/meal-plans/proposals', {
              days: feasibleDays,
              servings: res.servings,
              startDate: res.startDate,
              budget: res.budget,
              ...(args.mealSlots && { mealSlots: args.mealSlots }),
              ...(args.healthConditions !== undefined && { healthConditions: args.healthConditions }),
            });
            if (shorter.options?.length) feasibleCost = Math.min(...shorter.options.map((o) => o.purchaseCost));
          } catch {
            feasibleCost = null;
          }
        }

        const group = ctx.newGroup();
        const buttons = [];
        if (oneMealCheapest != null && oneMealCheapest <= res.budget * 1.5) {
          buttons.push({
            label: `Gợi ý 1 bữa trong ${fmt(res.budget)}`,
            primary: true,
            actionId: ctx.registerAction(`Gợi ý 1 bữa trong ${fmt(res.budget)}`, [
              { tool: 'suggest_meal', args: { slot, servings: res.servings, budget: res.budget, ...healthForward } },
            ], group),
          });
        }
        if (feasibleDays >= 1 && feasibleCost != null && feasibleCost <= res.budget * 1.5) {
          buttons.push({
            label: `Xem thực đơn ${feasibleDays} ngày (~${fmt(feasibleCost)})`,
            actionId: ctx.registerAction(`Xem thực đơn ${feasibleDays} ngày (~${fmt(feasibleCost)})`, [
              { tool: 'propose_meal_plans', args: { days: feasibleDays, servings: res.servings, startDate: res.startDate, budget: res.budget, allowOverBudget: true, ...(args.mealSlots && { mealSlots: args.mealSlots }), ...healthForward } },
            ], group),
          });
        }
        buttons.push({ label: 'Thêm đồ có sẵn trong tủ bếp', navigate: '/pantry' });
        buttons.push({ label: 'Để mình đổi ngân sách', dismiss: true });

        ctx.cards.push({
          type: 'choices',
          question: `Ngân sách ${fmt(res.budget)} cho ${res.servings} người trong ${res.days} ngày (~${fmt(perPersonMeal)}/người/bữa) không đủ theo giá chợ (thấp nhất từ ${fmt(cheapestFull)}). Mình không lên thực đơn vượt quá xa ngân sách – bạn chọn cách phù hợp nhé:`,
          buttons,
        });

        const [pantryRes, ingRes] = await Promise.all([
          ctx.api('GET', '/me/pantry').catch(() => ({ items: [] })),
          ctx.api('GET', '/ingredients').catch(() => ({ items: [] })),
        ]);
        const cheapCatalogIngredients = cheapestIngredientsSummary(ingRes.items ?? [], res.healthConditions ?? [], { limit: 24 });
        const pantryItems = (pantryRes.items ?? []).map((p) => `${p.name} (${p.amount} ${p.unit})`);

        return {
          budgetImpossible: true,
          budgetInsufficient: true,
          shownToUserAsCard: true,
          budget: res.budget,
          days: res.days,
          servings: res.servings,
          perPersonMeal,
          cheapestFull,
          hasBasicSeasonings: res.hasBasicSeasonings,
          healthConditions: res.healthConditions,
          pantryItems,
          cheapCatalogIngredients,
          nextStep: res.hasBasicSeasonings
            ? `Gạo tẻ thơm, tỏi, hành tím và gia vị cơ bản đã có sẵn (0đ đi chợ). HÃY GỌI NGAY compose_custom_plan trong lượt này để soạn thực đơn tối giản ĐỦ ${res.days} ngày cho ${res.servings} người trong ngân sách ${fmt(res.budget)} bằng các nguyên liệu rẻ trong cheapCatalogIngredients (vd cơm trắng/cháo trắng + trứng gà + đậu hũ trắng + rau muống/bắp cải/bí đỏ…) và đồ sẵn có trong pantryItems.`
            : `HÃY GỌI NGAY compose_custom_plan trong lượt này để soạn thực đơn tối giản ĐỦ ${res.days} ngày cho ${res.servings} người trong ngân sách ${fmt(res.budget)} (tính cả gạo tẻ thơm) bằng cheapCatalogIngredients và pantryItems.`,
          ...(oneMealCheapest != null && { oneMealCheapest }),
        };
      }

      if (res.budget && ratio > 1.5 && !args.allowOverBudget) {
        const { slot, cheapest: oneMealCheapest } = await checkOneMeal();
        const feasibleDays = res.days > 1 ? Math.max(1, Math.min(res.days - 1, Math.floor((res.days * res.budget) / cheapestFull))) : null;
        let feasibleCost = null;
        if (feasibleDays) {
          try {
            const shorter = await ctx.api('POST', '/meal-plans/proposals', {
              days: feasibleDays,
              servings: res.servings,
              startDate: res.startDate,
              budget: res.budget,
              ...(args.mealSlots && { mealSlots: args.mealSlots }),
              ...(args.healthConditions !== undefined && { healthConditions: args.healthConditions }),
            });
            if (shorter.options?.length) feasibleCost = Math.min(...shorter.options.map((o) => o.purchaseCost));
          } catch {
            feasibleCost = null;
          }
        }

        const group = ctx.newGroup();
        const buttons = [];
        if (oneMealCheapest != null) {
          buttons.push({
            label: `Gợi ý 1 bữa trong ${fmt(res.budget)}`,
            primary: true,
            actionId: ctx.registerAction(`Gợi ý 1 bữa trong ${fmt(res.budget)}`, [
              { tool: 'suggest_meal', args: { slot, servings: res.servings, budget: res.budget, ...healthForward } },
            ], group),
          });
        }
        if (feasibleDays && feasibleCost != null) {
          buttons.push({
            label: `Xem thực đơn ${feasibleDays} ngày (~${fmt(feasibleCost)})`,
            actionId: ctx.registerAction(`Xem thực đơn ${feasibleDays} ngày (~${fmt(feasibleCost)})`, [
              { tool: 'propose_meal_plans', args: { days: feasibleDays, servings: res.servings, startDate: res.startDate, budget: res.budget, allowOverBudget: true, ...(args.mealSlots && { mealSlots: args.mealSlots }), ...healthForward } },
            ], group),
          });
        }
        buttons.push({
          label: `Vẫn xem ${res.days} ngày rẻ nhất (~${fmt(cheapestFull)})`,
          actionId: ctx.registerAction(`Xem ${res.days} ngày rẻ nhất (~${fmt(cheapestFull)})`, [
            { tool: 'propose_meal_plans', args: { days: res.days, servings: res.servings, startDate: res.startDate, budget: res.budget, allowOverBudget: true, ...(args.mealSlots && { mealSlots: args.mealSlots }), ...healthForward } },
          ], group),
        });
        buttons.push({ label: 'Để mình đổi ngân sách', dismiss: true });

        ctx.cards.push({
          type: 'choices',
          question: `Ngân sách ${fmt(res.budget)} chưa đủ cho ${res.servings} người trong ${res.days} ngày (thấp nhất từ ${fmt(cheapestFull)}). Bạn muốn làm cách nào?`,
          buttons,
        });

        return {
          budgetInsufficient: true,
          shownToUserAsCard: true,
          budget: res.budget,
          days: res.days,
          servings: res.servings,
          cheapestFull,
          ...(feasibleDays && { feasibleDays }),
          ...(oneMealCheapest != null && { oneMealCheapest }),
        };
      }

      const group = ctx.newGroup();
      ctx.cards.push({
        type: 'plan_options',
        title: `Phương án thực đơn ${res.days} ngày · ${res.servings} người`,
        advice: res.advice,
        disclaimer: res.disclaimer,
        note: res.hasBasicSeasonings ? 'chưa tính gạo, gia vị có sẵn' : undefined,
        options: res.options.map((o) => ({
          label: o.label,
          purchaseCost: o.purchaseCost,
          kcal: o.kcal,
          protein: o.protein,
          vegGrams: o.vegGrams,
          shoppingCount: o.shoppingCount,
          tripsCount: o.tripsCount,
          sampleDishes: o.sampleDishes,
          warnings: o.warnings,
          buttons: [
            {
              label: 'Áp dụng thực đơn này',
              primary: true,
              actionId: ctx.registerAction(`Áp dụng thực đơn ${res.days} ngày (${o.label})`, [
                { tool: 'apply_meal_plan', args: { proposalId: o.proposalId } },
              ], group),
            },
          ],
        })),
      });

      return {
        shownToUserAsCardWithButtons: true,
        days: res.days,
        servings: res.servings,
        ...(res.budget && { budget: res.budget }),
        options: res.options.map((o) => ({
          label: o.label,
          purchaseCost: o.purchaseCost,
          kcalPerPersonDay: o.kcal,
          proteinPerPersonDay: o.protein,
          sampleDishes: o.sampleDishes,
          warnings: o.warnings.map((w) => w.text),
        })),
      };
    },
  },
  {
    name: 'compose_custom_plan',
    description: 'Soạn thực đơn cá nhân hóa bằng nguyên liệu thật (gạo, trứng, đậu hũ, rau…) khi kho món có sẵn quá đắt so với ngân sách '
      + 'hoặc khi người dùng cần món tối giản / ngoài kho món. Code sẽ tự tính tiền đi chợ THẬT (trừ đồ trong tủ bếp & gia vị sẵn có), '
      + 'lọc bệnh lý (nếu vi phạm sẽ báo để bạn sửa) và hiện thẻ phương án có nút "Áp dụng thực đơn này". '
      + 'Nếu cả tuần vẫn vượt quá xa ngân sách (> 2.5x), code tự tính ra số ngày tối đa ngân sách đủ chi trả.',
    parameters: obj({
      label: str('Tên phương án ngắn gọn, vd "Tiết kiệm tối giản"'),
      days: int('Số ngày 1–7'),
      servings: int('Số người'),
      startDate: str('Ngày bắt đầu YYYY-MM-DD, mặc định hôm nay'),
      budget: int('Ngân sách cho cả kỳ (đồng)'),
      healthConditions: healthParam,
      skipHealthCheck: bool('Chỉ đặt true khi người dùng vừa bấm Bỏ qua thẻ hỏi sức khỏe'),
      recipes: arr(obj({
        key: str('Mã ngắn tự đặt trong lượt này, vd "com-trang", "trung-chien", "rau-muong-luoc"'),
        name: str('Tên món tiếng Việt có dấu'),
        slot: slotParam,
        role: str('Vai trò trong mâm', { enum: ['ONE_DISH', 'MAIN', 'SOUP', 'VEG', 'RICE', 'SNACK'] }),
        minutes: int('Thời gian nấu (phút)'),
        ingredients: arr(obj({
          name: str('Tên nguyên liệu (ưu tiên lấy đúng tên trong cheapCatalogIngredients)'),
          amount: num('Lượng cho 1 PHẦN ĂN (code sẽ tự nhân theo số người)'),
          unit: str('Đơn vị: g, ml, quả, miếng, bó…'),
        }, ['name', 'amount', 'unit']), 'Nguyên liệu cho 1 phần ăn'),
        steps: arr(str('Bước nấu ngắn'), 'Cách nấu ngắn gọn'),
      }, ['key', 'name', 'slot', 'role', 'ingredients']), 'Danh sách món tự soạn (dùng lại key giữa các ngày để tiết kiệm)'),
      schedule: arr(obj({
        slots: arr(obj({
          slot: slotParam,
          dishKeys: arr(str('key của món trong recipes'), 'Các món của bữa này'),
        }, ['slot', 'dishKeys']), 'Các bữa trong ngày'),
      }, ['slots']), 'Lịch ăn từng ngày (có thể đưa 2–3 ngày mẫu để lặp cho đủ kỳ)'),
    }, ['days', 'recipes', 'schedule']),
    label: (a) => `Soạn phương án cá nhân hóa ${a.days ?? 7} ngày`,
    run: async (args, ctx) => {
      const blocked = await ensureHouseholdHealth(args, ctx, 'plan');
      if (blocked) return blocked;

      const body = {
        label: args.label,
        days: args.days,
        servings: args.servings,
        startDate: args.startDate,
        budget: args.budget,
        healthConditions: args.healthConditions,
        recipes: args.recipes,
        schedule: args.schedule,
      };
      const clean = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined));
      const res = await ctx.api('POST', '/meal-plans/custom-proposals', clean);
      if (res.healthViolation) {
        return {
          healthViolation: true,
          issues: res.issues,
          hint: 'Có món vi phạm tình trạng sức khỏe của nhà người dùng. Hãy đổi nguyên liệu không hợp rồi gọi lại compose_custom_plan.',
        };
      }

      // Nếu vừa có thẻ choices từ budgetImpossible trong cùng lượt, bỏ thẻ đó đi để không chồng 2 thẻ lên nhau
      for (let i = ctx.cards.length - 1; i >= 0; i--) {
        if (ctx.cards[i].type === 'choices') ctx.cards.splice(i, 1);
      }

      const group = ctx.newGroup();
      ctx.cards.push({
        type: 'plan_options',
        title: `Phương án cá nhân hóa ${res.days} ngày · ${res.servings} người`,
        advice: res.advice,
        disclaimer: res.disclaimer,
        note: res.hasBasicSeasonings ? 'chưa tính gạo, gia vị có sẵn' : undefined,
        options: res.options.map((o) => ({
          label: o.label,
          purchaseCost: o.purchaseCost,
          kcal: o.kcal,
          protein: o.protein,
          vegGrams: o.vegGrams,
          shoppingCount: o.shoppingCount,
          tripsCount: o.tripsCount,
          sampleDishes: o.sampleDishes,
          warnings: o.warnings,
          buttons: [
            {
              label: 'Áp dụng thực đơn này',
              primary: true,
              actionId: ctx.registerAction(`Áp dụng thực đơn ${o.days} ngày (${o.label})`, [
                { tool: 'apply_meal_plan', args: { proposalId: o.proposalId } },
              ], group),
            },
          ],
        })),
      });

      return {
        shownToUserAsCardWithButtons: true,
        days: res.days,
        servings: res.servings,
        hasBasicSeasonings: res.hasBasicSeasonings,
        healthConditions: res.healthConditions,
        ...(res.budget && { budget: res.budget }),
        ...(res.trimmedToDays && {
          trimmedToDays: res.trimmedToDays,
          requestedDays: res.requestedDays,
          requestedCost: res.requestedCost,
          requestedKcal: res.requestedKcal,
        }),
        options: res.options.map((o) => ({
          label: o.label,
          days: o.days,
          purchaseCost: o.purchaseCost,
          kcalPerPersonDay: o.kcal,
          proteinPerPersonDay: o.protein,
          sampleDishes: o.sampleDishes,
          shoppingPreview: o.shoppingPreview,
          warnings: o.warnings.map((w) => w.text),
        })),
      };
    },
  },
  {
    name: 'apply_meal_plan',
    description: 'Áp dụng 1 phương án thực đơn từ propose_meal_plans vào thực đơn đang dùng của người dùng.',
    parameters: obj({ proposalId: str('Mã phương án thực đơn') }, ['proposalId']),
    changes: ['plan', 'shopping'],
    label: () => 'Áp dụng thực đơn đã chọn',
    run: async (args, ctx) => {
      const plan = await ctx.api('POST', `/meal-plans/proposals/${encodeURIComponent(args.proposalId)}/apply`);
      ctx.cache.planId = plan.id;
      ctx.clientActions.push({ type: 'activePlan', planId: plan.id });
      return { applied: true, planId: plan.id, purchaseCost: plan.totalCost, days: plan.days.length };
    },
  },
  {
    name: 'suggest_meal',
    description: 'Gợi ý 1 bữa ăn cụ thể từ kho món của app (vd "bữa tối nay cho 6 người, có người gout và em bé") – lọc theo sức khỏe, '
      + 'chấm điểm dinh dưỡng + giá + đồ trong tủ. App tự hiện THẺ có nút "Thêm vào thực đơn" và "Xem công thức" cho người dùng bấm, '
      + 'nên sau khi gọi chỉ cần trả lời ngắn, không liệt kê lại món.',
    parameters: obj({
      slot: slotParam,
      date: dateParam,
      servings: int('Số suất (đếm cả trẻ nhỏ là 1 suất)'),
      healthConditions: healthParam,
      avoid: arr(str('Món/nguyên liệu cần tránh thêm'), 'Món cần tránh (bỏ trống = theo tùy chọn)'),
      budget: int('Ngân sách cho cả bữa, đồng (vd 100000). Chỉ điền khi người dùng nói rõ'),
      skipHealthCheck: bool('Chỉ đặt true khi người dùng vừa bấm Bỏ qua thẻ hỏi sức khỏe'),
    }, ['slot']),
    label: (a) => `Gợi ý ${slotName(a.slot)}${a.servings ? ` cho ${a.servings} người` : ''}`,
    run: async (args, ctx) => {
      const blocked = await ensureHouseholdHealth(args, ctx, 'suggest');
      if (blocked) return blocked;
      const body = { slot: args.slot, date: args.date, servings: args.servings, healthConditions: args.healthConditions, avoid: args.avoid, budget: args.budget, limit: 3 };
      const s = await ctx.api('POST', '/me/meal-suggestions', Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)));
      if (!s.items.length) throw new ToolError('Không có món nào trong kho hợp với các điều kiện này.');
      const when = `${slotName(s.slot)} ${weekdayOf(s.date).toLowerCase()} ${ddmm(s.date)}`;
      const group = ctx.newGroup();
      ctx.cards.push({
        type: 'meal_options',
        title: `Gợi ý ${when} · ${s.servings} người`,
        advice: s.advice,
        disclaimer: s.disclaimer,
        note: s.hasBasicSeasonings ? 'chưa tính gạo, gia vị có sẵn' : undefined,
        options: s.items.map((o) => ({
          label: o.label,
          warnings: o.warnings,
          recipes: o.recipes,
          purchaseCost: o.purchaseCost,
          kcal: o.kcal,
          protein: o.protein,
          minutes: o.minutes,
          buttons: [
            { label: `Thêm vào ${when}`, primary: true, actionId: ctx.registerAction(`Thêm "${o.recipes.filter((r) => r.role !== 'RICE').map((r) => r.name).join(' + ')}" vào ${when}`, [
              { tool: 'add_meal_to_plan', args: { date: s.date, slot: s.slot, dishes: o.dishes, servings: s.servings } },
            ], group) },
            { label: 'Xem công thức', navigate: `/meal/${encodeURIComponent(o.recipes.find((r) => r.role !== 'RICE')?.id ?? o.dishes[0])}?servings=${s.servings}` },
          ],
        })),
      });
      return {
        shownToUserAsCardWithButtons: true,
        date: s.date, slot: s.slot, servings: s.servings, healthConditions: s.healthConditions,
        ...(s.budget && { budget: s.budget }),
        options: s.items.map((o) => ({
          label: o.label, dishes: o.dishes, names: o.recipes.map((r) => r.name), purchaseCost: o.purchaseCost,
          warnings: o.warnings.map((w) => w.text), kcalPerPerson: o.kcal, proteinPerPerson: o.protein, minutes: o.minutes,
        })),
        advice: s.advice.map((a) => `${a.label}: ${a.advice}`),
      };
    },
  },
  {
    name: 'ask_household',
    description: 'Hiện MỘT thẻ hỏi gộp về sức khỏe người trong nhà (chip chọn nhiều + ô "Bệnh khác" + nút) thay vì hỏi bằng chữ. '
      + 'Gọi TRƯỚC suggest_meal/create_meal_plan khi chưa biết sức khỏe cả nhà; chỉ 1 lần mỗi yêu cầu. Gọi xong chỉ viết 1 câu ngắn rồi dừng, '
      + 'chờ người dùng bấm: câu trả lời sẽ đến như tin nhắn bắt đầu bằng "[Trả lời thẻ]".',
    parameters: obj({
      reason: str('1 câu ngắn vì sao hỏi, ví dụ "Để mình chọn món hợp cả nhà"'),
      context: str('suggest = đang gợi ý 1 bữa (có nút "Chỉ lần này"); plan = đang lên thực đơn (chỉ lưu luôn hoặc bỏ qua)', { enum: ['suggest', 'plan'] }),
    }, ['reason', 'context']),
    label: () => 'Hỏi thông tin cả nhà',
    run: (args, ctx) => {
      const context = args.context === 'plan' ? 'plan' : 'suggest';
      ctx.cards.push({
        type: 'ask_household',
        reason: typeof args.reason === 'string' ? args.reason.slice(0, 200) : '',
        context,
        options: HOUSEHOLD_OPTIONS.map((o) => ({ ...o })),
        buttons: [
          ...(context === 'suggest' ? [{ label: 'Chỉ lần này', reply: 'once' }] : []),
          { label: 'Lưu luôn', reply: 'save', primary: true },
          { label: 'Bỏ qua', reply: 'skip' },
        ],
      });
      return { shownToUserAsCard: true, waitingForUserReply: true };
    },
  },
  {
    name: 'add_meal_to_plan',
    description: 'Đưa 1 bữa (danh sách mã món) vào thực đơn ở ngày + bữa đó, nấu cho `servings` người (có thể khác số người cả thực đơn). '
      + 'Nếu chưa có thực đơn nào chứa ngày đó thì tự tạo thực đơn 1 ngày chỉ gồm bữa này. Danh sách đi chợ tự cập nhật.',
    parameters: obj({ date: dateParam, slot: slotParam, dishes: arr(str('Mã món'), 'Các món của bữa'), servings: int('Số người ăn bữa này') }, ['date', 'slot', 'dishes']),
    changes: ['plan', 'shopping'],
    label: (a) => `Thêm vào ${slotName(a.slot)} ${ddmm(a.date)}${a.servings ? ` (${a.servings} người)` : ''}`,
    run: async (args, ctx) => {
      const { items } = await ctx.api('GET', '/meal-plans');
      const covering = items.filter((p) => p.version === 2 && p.startDate <= args.date && p.endDate >= args.date);
      let plan = covering.find((p) => p.id === ctx.client.activePlanId) ?? covering[0];
      let created = false;
      if (!plan) {
        plan = await ctx.api('POST', '/meal-plans', {
          startDate: args.date, days: 1, mealSlots: [args.slot], ...(args.servings && { servings: args.servings }),
          requestId: `assistant-add-${ctx.requestId}-${ctx.step}`,
        });
        created = true;
        ctx.cache.planId = plan.id;
        ctx.clientActions.push({ type: 'activePlan', planId: plan.id });
      }
      const updated = await ctx.api('PUT', `/meal-plans/${plan.id}/days/${args.date}/slots/${args.slot}`, {
        dishes: args.dishes, ...(args.servings && { servings: args.servings }),
      });
      const day = compactPlan(updated, { date: args.date }).days[0];
      return { added: true, createdNewPlan: created, planId: plan.id, meal: day.meals.find((m) => m.slot === args.slot), shoppingCost: updated.totalCost };
    },
  },
  {
    name: 'offer_choices',
    description: 'Hiện câu hỏi kèm NÚT BẤM cho người dùng thay vì hỏi bằng chữ (vd "Lưu 6 người và tình trạng sức khỏe vào tùy chọn?", '
      + '"Lên luôn thực đơn cả tuần?"). Mỗi lựa chọn là chuỗi lời gọi công cụ sẽ chạy khi người dùng bấm. Dùng cho mọi đề xuất thao tác mà '
      + 'người dùng chưa yêu cầu rõ. Nút "Không" tự có sẵn.',
    parameters: obj({
      question: str('Câu hỏi ngắn'),
      choices: arr(obj({
        label: str('Chữ trên nút, ngắn gọn, ví dụ "Lưu vào tùy chọn"'),
        steps: arr(obj({
          tool: str('Tên công cụ', { enum: [...BUTTON_TOOLS] }),
          argsJson: str('Tham số đầy đủ của công cụ dạng JSON, ví dụ {"servings":6,"healthConditions":["GOUT"]}'),
        }, ['tool', 'argsJson']), 'Các công cụ chạy theo thứ tự khi bấm'),
      }, ['label', 'steps']), '1–3 lựa chọn'),
    }, ['question', 'choices']),
    label: () => 'Hiện lựa chọn',
    run: (args, ctx) => {
      const choices = (args.choices ?? []).slice(0, 3);
      if (!choices.length) throw new ToolError('Cần ít nhất 1 lựa chọn');
      for (const c of choices) {
        if (!c.steps?.length || c.steps.length > 5) throw new ToolError(`Lựa chọn "${c.label}" cần 1–5 bước`);
        for (const step of c.steps) {
          if (!BUTTON_TOOLS.has(step.tool)) throw new ToolError(`Không gắn được công cụ ${step.tool} vào nút`);
          try {
            step.args = step.argsJson ? JSON.parse(step.argsJson) : {};
          } catch {
            throw new ToolError(`argsJson của ${step.tool} không phải JSON hợp lệ`);
          }
          if (!step.args || typeof step.args !== 'object' || Array.isArray(step.args)) throw new ToolError(`argsJson của ${step.tool} phải là object`);
        }
      }
      const group = ctx.newGroup();
      ctx.cards.push({
        type: 'choices',
        question: args.question,
        buttons: [
          ...choices.map((c, i) => ({ label: c.label, primary: i === 0, actionId: ctx.registerAction(c.label, c.steps.map((s) => ({ tool: s.tool, args: s.args })), group) })),
          { label: 'Không, cảm ơn', dismiss: true, group },
        ],
      });
      return { shownToUserAsButtons: true, waitingForUserClick: true };
    },
  },

  // ===== Món ăn =====
  {
    name: 'search_recipes',
    description: 'Tìm món trong kho công thức (không phân biệt dấu) theo tên/nguyên liệu, bữa, giá tối đa mỗi phần. '
      + 'role: ONE_DISH = món một tô, MAIN = món mặn, SOUP = canh, VEG = rau, SNACK = bữa phụ.',
    parameters: obj({
      query: str('Từ khóa, ví dụ "cá", "canh chua", "gà"'),
      slot: slotParam,
      role: str('Vai trò món', { enum: ['ONE_DISH', 'MAIN', 'SOUP', 'VEG', 'SNACK'] }),
      maxPrice: int('Giá tối đa mỗi phần (đồng)'),
      healthConditions: healthParam,
    }),
    label: (a) => (a.query ? `Tìm món "${a.query}"` : 'Tìm món'),
    run: async (args, ctx) => {
      const q = new URLSearchParams();
      if (args.slot) q.set('slot', args.slot);
      if (args.healthConditions?.length) q.set('health', args.healthConditions.join(','));
      if (args.maxPrice) q.set('maxPrice', String(args.maxPrice));
      const { items } = await ctx.api('GET', `/recipes${q.size ? `?${q}` : ''}`);
      const k = plain(args.query ?? '');
      const hits = items.filter((r) => (!args.role || r.role === args.role)
        && (!k || plain(r.name).includes(k) || r.ingredients.some((i) => plain(i.name).includes(k))));
      return { total: hits.length, items: hits.slice(0, 25).map(compactRecipe) };
    },
  },
  {
    name: 'get_recipe',
    description: 'Chi tiết 1 món: nguyên liệu cho 1 phần, cách nấu từng bước, dinh dưỡng, giá.',
    parameters: obj({ recipeId: str('Mã món') }, ['recipeId']),
    label: () => 'Xem công thức',
    run: async (args, ctx) => {
      const r = await ctx.api('GET', `/recipes/${encodeURIComponent(args.recipeId)}`);
      return {
        ...compactRecipe(r), nutrition: r.nutrition, steps: r.steps,
        ingredientsPerServing: r.ingredients.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit, ...(i.staple && { basicSeasoning: true }) })),
        ...(r.available === false && { available: false }),
      };
    },
  },

  // ===== Danh sách đi chợ =====
  {
    name: 'get_shopping_list',
    description: 'Danh sách đi chợ của thực đơn: món, lượng, giá, đã mua chưa, ngày đi chợ (trip), ghi chú. Kèm tổng tiền và tiền còn phải mua.',
    parameters: obj({ planId: planParam, onlyRemaining: bool('Chỉ lấy món chưa mua') }),
    label: () => 'Xem danh sách đi chợ',
    run: async (args, ctx) => {
      const id = await planIdOf(ctx, args.planId);
      const list = await ctx.api('GET', `/meal-plans/${id}/shopping-list`);
      const items = list.items.filter((i) => !args.onlyRemaining || !i.bought);
      return { planId: id, total: list.total, remaining: list.remaining, count: items.length, items: items.map(compactShopping) };
    },
  },
  {
    name: 'set_shopping_items_bought',
    description: 'Tick đã mua / bỏ tick nhiều món trong danh sách đi chợ (theo mã hoặc tên). Đồ đã mua tự vào tủ bếp kèm hạn dùng.',
    parameters: obj({
      items: arr(str('Mã hoặc tên món trong danh sách đi chợ'), 'Các món'),
      bought: bool('true = đã mua'),
      planId: planParam,
    }, ['items', 'bought']),
    changes: ['shopping', 'pantry'],
    label: (a) => `${a.bought ? 'Tick đã mua' : 'Bỏ tick'} ${a.items?.length ?? 0} món`,
    run: async (args, ctx) => {
      const id = await planIdOf(ctx, args.planId);
      const { items } = await ctx.api('GET', `/meal-plans/${id}/shopping-list`);
      const updated = [];
      const notFound = [];
      for (const key of args.items ?? []) {
        const item = findByIdOrName(items, key);
        if (!item) { notFound.push(key); continue; }
        await ctx.api('PATCH', `/meal-plans/${id}/shopping-list/${item.id}`, { bought: args.bought });
        updated.push(item.name);
      }
      return { updated, ...(notFound.length && { notFound }) };
    },
  },
  {
    name: 'add_shopping_item',
    description: 'Thêm 1 món tự nhập vào danh sách đi chợ.',
    parameters: obj({
      name: str('Tên'), amount: num('Số lượng'), unit: str('Đơn vị'), cost: int('Giá dự kiến (đồng), không biết thì bỏ trống'),
      group: str('Nhóm', { enum: ['VEGETABLES', 'FRUIT', 'PROTEIN', 'DAIRY', 'PANTRY', 'SEASONING', 'OTHER'] }), planId: planParam,
    }, ['name', 'amount', 'unit']),
    changes: ['shopping'],
    label: (a) => `Thêm "${a.name}" vào danh sách đi chợ`,
    run: async ({ planId, ...body }, ctx) => compactShopping(await ctx.api('POST', `/meal-plans/${await planIdOf(ctx, planId)}/shopping-list`, body)),
  },
  {
    name: 'remove_shopping_item',
    description: 'Xóa 1 món khỏi danh sách đi chợ (theo mã hoặc tên).',
    parameters: obj({ item: str('Mã hoặc tên món'), planId: planParam }, ['item']),
    changes: ['shopping', 'pantry'],
    label: (a) => `Xóa "${a.item}" khỏi danh sách đi chợ`,
    run: async (args, ctx) => {
      const id = await planIdOf(ctx, args.planId);
      const { items } = await ctx.api('GET', `/meal-plans/${id}/shopping-list`);
      const item = findByIdOrName(items, args.item);
      if (!item) throw new ToolError(`Không thấy "${args.item}" trong danh sách đi chợ.`);
      await ctx.api('DELETE', `/meal-plans/${id}/shopping-list/${item.id}`);
      return { removed: item.name };
    },
  },
  {
    name: 'rebuild_shopping_list',
    description: 'Tính lại các món CHƯA mua theo tủ bếp hiện tại (dùng sau khi sửa tủ bếp). Món đã tick mua giữ nguyên.',
    parameters: obj({ planId: planParam }),
    changes: ['shopping'],
    label: () => 'Tính lại danh sách đi chợ',
    run: async (args, ctx) => {
      const list = await ctx.api('POST', `/meal-plans/${await planIdOf(ctx, args.planId)}/shopping-list/rebuild`);
      return { total: list.total, remaining: list.remaining, count: list.items.length };
    },
  },

  // ===== Tủ bếp =====
  {
    name: 'get_pantry',
    description: 'Xem tủ bếp: nguyên liệu, lượng, hạn dùng, số ngày còn lại, trạng thái (ok / soon = sắp hết hạn / expired = quá hạn).',
    label: () => 'Xem tủ bếp',
    run: async (args, ctx) => {
      const { items } = await ctx.api('GET', '/me/pantry');
      return items.map(({ id, name, amount, unit, expiresOn, daysLeft, status }) => ({ id, name, amount, unit, expiresOn, daysLeft, status }));
    },
  },
  {
    name: 'add_pantry_items',
    description: 'Thêm đồ vào tủ bếp (trùng tên + đơn vị + hạn thì cộng dồn). Không biết hạn dùng thì bỏ trống, app tự tính theo loại thực phẩm.',
    parameters: obj({
      items: arr(obj({ name: str('Tên nguyên liệu'), amount: num('Số lượng'), unit: str('Đơn vị: g, kg, ml, l, quả, bó, miếng…'), expiresOn: str('Hạn dùng YYYY-MM-DD') }, ['name', 'amount', 'unit']), 'Danh sách'),
    }, ['items']),
    changes: ['pantry'],
    label: (a) => `Thêm ${a.items?.length ?? 0} món vào tủ bếp`,
    run: async (args, ctx) => {
      const added = [];
      for (const item of args.items ?? []) {
        const saved = await ctx.api('POST', '/me/pantry', item);
        added.push({ name: saved.name, amount: saved.amount, unit: saved.unit, expiresOn: saved.expiresOn, merged: Boolean(saved.merged) });
      }
      return { added };
    },
  },
  {
    name: 'update_pantry_item',
    description: 'Sửa 1 nguyên liệu trong tủ bếp (lượng còn lại, đơn vị, tên, hạn dùng). Lấy mã từ get_pantry.',
    parameters: obj({ itemId: str('Mã nguyên liệu trong tủ'), name: str('Tên'), amount: num('Lượng còn lại'), unit: str('Đơn vị'), expiresOn: str('Hạn dùng YYYY-MM-DD') }, ['itemId']),
    changes: ['pantry'],
    label: () => 'Sửa đồ trong tủ bếp',
    run: async ({ itemId, ...patch }, ctx) => {
      const { id, name, amount, unit, expiresOn } = await ctx.api('PATCH', `/me/pantry/${itemId}`, patch);
      return { id, name, amount, unit, expiresOn };
    },
  },
  {
    name: 'remove_pantry_items',
    description: 'Bỏ nguyên liệu khỏi tủ bếp (đã dùng hết, hỏng, vứt đi). Lấy mã từ get_pantry.',
    parameters: obj({ itemIds: arr(str('Mã nguyên liệu trong tủ'), 'Các mã') }, ['itemIds']),
    changes: ['pantry'],
    label: (a) => `Bỏ ${a.itemIds?.length ?? 0} món khỏi tủ bếp`,
    run: async (args, ctx) => {
      for (const id of args.itemIds ?? []) await ctx.api('DELETE', `/me/pantry/${id}`);
      return { removed: args.itemIds?.length ?? 0 };
    },
  },

  // ===== Khác =====
  {
    name: 'get_notifications',
    description: 'Thông báo từ MealMate gửi tới người dùng.',
    label: () => 'Xem thông báo',
    run: async (args, ctx) => (await ctx.api('GET', '/me/notifications')).items,
  },
  {
    name: 'get_favorites',
    description: 'Danh sách món yêu thích của người dùng.',
    label: () => 'Xem món yêu thích',
    run: async (args, ctx) => {
      const out = [];
      for (const id of ctx.client.favorites.slice(0, 40)) {
        try {
          out.push(compactRecipe(await ctx.api('GET', `/recipes/${encodeURIComponent(id)}`)));
        } catch {
          /* món đã bị xóa khỏi kho */
        }
      }
      return out;
    },
  },
  {
    name: 'set_favorite',
    description: 'Thêm / bỏ 1 món khỏi danh sách yêu thích.',
    parameters: obj({ recipeId: str('Mã món'), favorite: bool('true = thêm vào yêu thích') }, ['recipeId', 'favorite']),
    label: (a) => (a.favorite ? 'Thêm vào yêu thích' : 'Bỏ yêu thích'),
    run: async (args, ctx) => {
      const r = await ctx.api('GET', `/recipes/${encodeURIComponent(args.recipeId)}`);
      ctx.client.favorites = args.favorite
        ? [...new Set([...ctx.client.favorites, r.id])]
        : ctx.client.favorites.filter((id) => id !== r.id);
      ctx.clientActions.push({ type: 'favorite', recipeId: r.id, favorite: args.favorite });
      return { recipe: r.name, favorite: args.favorite };
    },
  },
  {
    name: 'open_screen',
    description: 'Mở 1 màn hình của app – CHỈ khi người dùng muốn xem/mở màn đó. screen=recipe cần recipeId.',
    parameters: obj({ screen: str('Màn hình', { enum: [...Object.keys(SCREENS), 'recipe'] }), recipeId: str('Mã món khi screen=recipe') }, ['screen']),
    label: (a) => `Mở màn ${a.screen}`,
    run: (args, ctx) => {
      let path = SCREENS[args.screen];
      if (args.screen === 'recipe') {
        if (!args.recipeId) throw new ToolError('Thiếu recipeId');
        path = `/meal/${encodeURIComponent(args.recipeId)}`;
      }
      if (!path) throw new ToolError('Màn hình không tồn tại');
      ctx.clientActions.push({ type: 'navigate', path });
      return { opened: args.screen };
    },
  },
];

export const TOOL_BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

/** Khai báo gửi cho Gemini (bỏ các trường nội bộ). */
export const functionDeclarations = () => TOOLS.map(({ name, description, parameters }) => ({ name, description, ...(parameters && { parameters }) }));
