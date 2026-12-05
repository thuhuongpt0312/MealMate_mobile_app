// Trợ lý AI: dùng model giả theo kịch bản (không gọi Gemini thật) để kiểm tra vòng lặp gọi công cụ.
import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { store } from '../src/data/store.js';
import { _resetAssistantState } from '../src/services/assistant.js';
import { functionDeclarations } from '../src/services/assistantTools.js';
import { ensureDefaultAdmin } from '../src/services/auth.js';
import { setModelClient } from '../src/services/gemini.js';

let server;
let baseUrl;

before(() => {
  server = createApp().listen(0);
  baseUrl = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => {
  store.reset();
  ensureDefaultAdmin();
  _resetAssistantState();
});
afterEach(() => setModelClient(null));

async function call(method, path, { body, token } = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

let seq = 0;
const register = async () => (await call('POST', '/auth/register', { body: { name: 'Lan', email: `lan${++seq}@example.com`, password: '123456' } })).body;

/** Model giả: mỗi lượt gọi 1 hàm trong `script` (nhận request, trả về mảng parts). */
function scripted(script) {
  const requests = [];
  setModelClient(async (request) => {
    requests.push(structuredClone(request));
    const step = script[requests.length - 1];
    assert.ok(step, `model được gọi quá số bước kịch bản (${requests.length})`);
    return { content: { role: 'model', parts: step(request) }, finishReason: 'STOP' };
  });
  return requests;
}
const fn = (name, args = {}, id = `${name}-1`) => ({ functionCall: { name, args, id }, thoughtSignature: 'sig' });
const lastResponses = (request) => request.contents.at(-1).parts.map((p) => p.functionResponse);

describe('trợ lý AI – gọi công cụ thay người dùng', () => {
  it('khai báo công cụ hợp lệ cho Gemini', () => {
    const decls = functionDeclarations();
    assert.ok(decls.length >= 20);
    assert.equal(new Set(decls.map((d) => d.name)).size, decls.length);
    for (const d of decls) {
      assert.match(d.name, /^[a-z_]+$/);
      assert.ok(d.description.length > 10);
      if (d.parameters) assert.equal(d.parameters.type, 'object');
    }
  });

  it('một câu nhắn → sửa tùy chọn, tạo thực đơn, tick đã mua (đồ vào tủ bếp)', async () => {
    const { token, user } = await register();
    let boughtNames;
    const requests = scripted([
      () => [fn('update_preferences', { servings: 3, avoid: ['Hải sản'] }), fn('create_meal_plan', { days: 3 })],
      (req) => {
        const [prefs, plan] = lastResponses(req);
        assert.equal(prefs.response.servings, 3);
        assert.equal(plan.response.days.length, 3);
        assert.equal(plan.id, 'create_meal_plan-1'); // id của lời gọi được trả lại cho Gemini
        return [fn('get_shopping_list')];
      },
      (req) => {
        const list = lastResponses(req)[0].response;
        boughtNames = list.items.slice(0, 2).map((i) => i.name);
        return [fn('set_shopping_items_bought', { items: boughtNames, bought: true })];
      },
      (req) => {
        assert.deepEqual(lastResponses(req)[0].response.updated, boughtNames);
        return [{ text: 'Xong rồi nhé!' }];
      },
    ]);

    const res = await call('POST', '/assistant/chat', { token, body: { message: 'Lên thực đơn 3 ngày cho 3 người, không hải sản, mình mua 2 món đầu rồi' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.reply, 'Xong rồi nhé!');
    assert.ok(res.body.conversationId);
    assert.deepEqual(res.body.actions.map((a) => a.tool), ['update_preferences', 'create_meal_plan', 'set_shopping_items_bought']);
    assert.ok(res.body.actions.every((a) => a.ok && a.label));
    for (const c of ['preferences', 'plan', 'shopping', 'pantry']) assert.ok(res.body.changed.includes(c), c);
    assert.ok(res.body.clientActions.some((a) => a.type === 'activePlan'));

    // Model nhận lời nhắc hệ thống có tên người dùng + hôm nay, và giữ nguyên thoughtSignature của lượt trước
    assert.match(requests[0].system, new RegExp(user.name));
    assert.equal(requests[1].contents[1].parts[0].thoughtSignature, 'sig');

    // Thay đổi là thật, đi qua đúng API của app
    const prefs = (await call('GET', '/me/preferences', { token })).body;
    assert.equal(prefs.servings, 3);
    assert.deepEqual(prefs.avoid, ['Hải sản']);
    const plans = (await call('GET', '/meal-plans', { token })).body.items;
    assert.equal(plans.length, 1);
    assert.equal(plans[0].days.length, 3);
    const pantry = (await call('GET', '/me/pantry', { token })).body.items;
    assert.equal(pantry.length, 2);
  });

  it('nhớ hội thoại theo conversationId, không lẫn giữa 2 người', async () => {
    const a = await register();
    const b = await register();
    scripted([() => [{ text: 'Chào Lan' }], (req) => {
      assert.equal(req.contents.length, 3); // user, model, user
      return [{ text: 'Vẫn nhớ' }];
    }, (req) => {
      assert.equal(req.contents.length, 1); // người khác dùng mã hội thoại của A → hội thoại mới
      return [{ text: 'Bạn mới' }];
    }]);
    const first = (await call('POST', '/assistant/chat', { token: a.token, body: { message: 'chào' } })).body;
    const second = (await call('POST', '/assistant/chat', { token: a.token, body: { message: 'còn nhớ không', conversationId: first.conversationId } })).body;
    assert.equal(second.conversationId, first.conversationId);
    const other = (await call('POST', '/assistant/chat', { token: b.token, body: { message: 'hi', conversationId: first.conversationId } })).body;
    assert.notEqual(other.conversationId, first.conversationId);
  });

  it('chỉ làm được việc của chính người dùng; lỗi công cụ được trả cho model tự xử lý', async () => {
    const owner = await register();
    const plan = (await call('POST', '/meal-plans', { token: owner.token, body: { days: 2 } })).body;
    const intruder = await register();
    scripted([
      () => [fn('get_meal_plan', { planId: plan.id }), fn('delete_meal_plan', { planId: plan.id, confirmed: true })],
      (req) => {
        const [read, del] = lastResponses(req);
        assert.ok(read.response.error);
        assert.ok(del.response.error);
        return [{ text: 'Không truy cập được thực đơn đó.' }];
      },
    ]);
    const res = await call('POST', '/assistant/chat', { token: intruder.token, body: { message: 'xóa thực đơn kia' } });
    assert.equal(res.status, 200);
    assert.ok(res.body.actions.every((x) => !x.ok));
    assert.equal((await call('GET', `/meal-plans/${plan.id}`, { token: owner.token })).status, 200);
  });

  it('xóa thực đơn bắt buộc có xác nhận', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 2 } })).body;
    scripted([
      () => [fn('delete_meal_plan', { planId: plan.id, confirmed: false })],
      (req) => {
        assert.match(lastResponses(req)[0].response.error, /xác nhận/);
        return [fn('delete_meal_plan', { planId: plan.id, confirmed: true }, 'del-2')];
      },
      () => [{ text: 'Đã xóa.' }],
    ]);
    assert.equal((await call('GET', `/meal-plans/${plan.id}`, { token })).status, 200);
    const res = await call('POST', '/assistant/chat', { token, body: { message: 'xóa đi, mình chắc chắn' } });
    assert.equal(res.status, 200);
    assert.equal((await call('GET', `/meal-plans/${plan.id}`, { token })).status, 404);
  });

  it('tủ bếp, đổi món, đã nấu, yêu thích, mở màn hình', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3 } })).body;
    const date = plan.days[1].date;
    let recipeId;
    scripted([
      () => [fn('add_pantry_items', { items: [{ name: 'Trứng gà', amount: 10, unit: 'quả' }] }), fn('find_meal_alternatives', { date, slot: 'DINNER' })],
      (req) => {
        const [pantry, alts] = lastResponses(req);
        assert.equal(pantry.response.added[0].amount, 10);
        const choice = alts.response.items[0];
        recipeId = choice.dishes[0];
        return [fn('swap_meal', { date, slot: 'DINNER', dishes: choice.dishes }), fn('set_meal_cooked', { date, slot: 'LUNCH', cooked: true }),
          fn('set_favorite', { recipeId, favorite: true }), fn('open_screen', { screen: 'plan' })];
      },
      (req) => {
        assert.ok(lastResponses(req).every((r) => !r.response.error), JSON.stringify(lastResponses(req)));
        return [{ text: 'Đã xong' }];
      },
    ]);
    const res = (await call('POST', '/assistant/chat', { token, body: { message: '...', client: { favorites: [] } } })).body;
    assert.deepEqual(res.clientActions.filter((a) => a.type !== 'activePlan'), [
      { type: 'favorite', recipeId, favorite: true },
      { type: 'navigate', path: '/plan' },
    ]);
    const after = (await call('GET', `/meal-plans/${plan.id}`, { token })).body;
    assert.equal(after.days[1].slots.find((s) => s.slot === 'DINNER').dishes[0], recipeId);
    assert.ok(after.cooked[`${date}|LUNCH`]);
  });

  it('gợi ý bữa theo sức khỏe → thẻ có nút → bấm là thêm vào thực đơn cho đúng số người', async () => {
    const { token } = await register();
    const plan = (await call('POST', '/meal-plans', { token, body: { days: 3, servings: 2 } })).body;
    const date = plan.days[0].date;
    const conditions = ['OBESITY', 'GOUT', 'LIVER', 'TODDLER'];
    scripted([
      () => [fn('suggest_meal', { slot: 'DINNER', date, servings: 6, healthConditions: conditions })],
      (req) => {
        const r = lastResponses(req)[0].response;
        assert.equal(r.shownToUserAsCardWithButtons, true);
        assert.equal(r.options.length, 3);
        return [fn('offer_choices', { question: 'Lưu tình trạng sức khỏe vào tùy chọn?', choices: [
          { label: 'Lưu vào tùy chọn', steps: [{ tool: 'update_preferences', argsJson: JSON.stringify({ healthConditions: conditions }) }] },
        ] })];
      },
      () => [{ text: 'Mình gợi ý 3 mâm hợp cả nhà.' }],
    ]);
    const res = (await call('POST', '/assistant/chat', { token, body: { message: 'cho mình bữa tối cho 6 người…', client: { activePlanId: plan.id } } })).body;
    assert.deepEqual(res.cards.map((c) => c.type), ['meal_options', 'choices']);
    const [meals, choices] = res.cards;
    assert.equal(meals.options.length, 3);
    assert.ok(meals.disclaimer);

    // Món gợi ý đều hợp với cả 4 tình trạng: không tôm/mực/bò, không ớt
    for (const o of meals.options) {
      for (const r of o.recipes) assert.doesNotMatch(r.name, /tôm|mực|bò|chiên/i, r.name);
    }

    // Bấm "Thêm vào …" → bữa tối hôm đó đổi sang mâm đã chọn, nấu cho 6 người; danh sách đi chợ tính theo 6 người
    const option = meals.options[0];
    const add = option.buttons.find((b) => b.actionId);
    const clicked = await call('POST', `/assistant/actions/${add.actionId}`, { token, body: {} });
    assert.equal(clicked.status, 200, JSON.stringify(clicked.body));
    assert.ok(clicked.body.changed.includes('plan'));
    assert.match(clicked.body.reply, /^Xong/);
    const after = (await call('GET', `/meal-plans/${plan.id}`, { token })).body;
    const dinner = after.days[0].slots.find((x) => x.slot === 'DINNER');
    assert.deepEqual(dinner.dishes, option.recipes.map((r) => r.id));
    assert.equal(dinner.servings, 6);

    // Các phương án cùng thẻ chỉ chọn được 1 lần
    const other = meals.options[1].buttons.find((b) => b.actionId);
    assert.equal((await call('POST', `/assistant/actions/${other.actionId}`, { token, body: {} })).status, 409);

    // Nút của câu hỏi: lưu tình trạng sức khỏe
    assert.equal((await call('POST', `/assistant/actions/${choices.buttons[0].actionId}`, { token, body: {} })).status, 200);
    assert.deepEqual((await call('GET', '/me/preferences', { token })).body.healthConditions, conditions);

    // Người khác không bấm được nút của mình
    const intruder = await register();
    assert.equal((await call('POST', `/assistant/actions/${other.actionId}`, { token: intruder.token, body: {} })).status, 404);

    // Đã nấu bữa 6 người → trừ tủ bếp theo 6 người (không lỗi)
    assert.equal((await call('PUT', `/meal-plans/${plan.id}/days/${date}/slots/DINNER/cooked`, { token, body: { cooked: true } })).status, 200);
  });

  it('thêm bữa vào ngày chưa có thực đơn → tự tạo thực đơn 1 bữa', async () => {
    const { token } = await register();
    const s = (await call('POST', '/me/meal-suggestions', { token, body: { slot: 'DINNER', servings: 4, healthConditions: ['GOUT'] } })).body;
    scripted([
      () => [fn('add_meal_to_plan', { date: s.date, slot: 'DINNER', dishes: s.items[0].dishes, servings: 4 })],
      (req) => {
        const r = lastResponses(req)[0].response;
        assert.equal(r.createdNewPlan, true, JSON.stringify(r));
        return [{ text: 'Đã thêm' }];
      },
    ]);
    const res = (await call('POST', '/assistant/chat', { token, body: { message: 'thêm món đó vào bữa tối' } })).body;
    assert.ok(res.clientActions.some((a) => a.type === 'activePlan'));
    const plans = (await call('GET', '/meal-plans', { token })).body.items;
    assert.equal(plans.length, 1);
    assert.deepEqual(plans[0].mealSlots, ['DINNER']);
    assert.deepEqual(plans[0].days[0].slots.find((x) => x.slot === 'DINNER').dishes, s.items[0].dishes);
    const list = (await call('GET', `/meal-plans/${plans[0].id}/shopping-list`, { token })).body;
    assert.ok(list.items.length > 0);
  });

  it('kiểm tra đầu vào, cần đăng nhập, tắt khi chưa cấu hình khóa', async () => {
    const { token } = await register();
    assert.equal((await call('POST', '/assistant/chat', { body: { message: 'hi' } })).status, 401);
    scripted([]);
    assert.equal((await call('POST', '/assistant/chat', { token, body: { message: '   ' } })).status, 400);
    assert.equal((await call('POST', '/assistant/chat', { token, body: { message: 'x'.repeat(2001) } })).status, 400);

    setModelClient(null);
    const key = config.geminiApiKey;
    config.geminiApiKey = null;
    try {
      assert.equal((await call('POST', '/assistant/chat', { token, body: { message: 'hi' } })).status, 503);
      assert.equal((await call('GET', '/meta')).body.assistantEnabled, false);
    } finally {
      config.geminiApiKey = key;
    }
  });

  it('ask_household: thẻ hỏi sức khỏe đúng loại và nút theo ngữ cảnh', async () => {
    const { token } = await register();
    const requests = scripted([
      () => [fn('ask_household', { reason: 'Để mình chọn món hợp cả nhà', context: 'suggest' })],
      (req) => {
        assert.equal(lastResponses(req)[0].response.waitingForUserReply, true);
        return [{ text: 'Bạn chọn giúp mình nhé.' }];
      },
      () => [fn('ask_household', { reason: 'Để lên thực đơn hợp cả nhà', context: 'plan' })],
      () => [{ text: 'Bạn chọn giúp mình nhé.' }],
    ]);
    const first = (await call('POST', '/assistant/chat', { token, body: { message: 'bữa tối cho 6 người' } })).body;
    assert.equal(first.cards.length, 1);
    const card = first.cards[0];
    assert.equal(card.type, 'ask_household');
    assert.equal(card.context, 'suggest');
    assert.equal(card.reason, 'Để mình chọn món hợp cả nhà');
    assert.deepEqual(card.options.map((o) => o.code), ['GOUT', 'DIABETES', 'HYPERTENSION', 'LIVER', 'OBESITY', 'TODDLER', 'NONE']);
    assert.deepEqual(card.buttons, [
      { label: 'Chỉ lần này', reply: 'once' }, { label: 'Lưu luôn', reply: 'save', primary: true }, { label: 'Bỏ qua', reply: 'skip' },
    ]);

    const second = (await call('POST', '/assistant/chat', { token, body: { message: 'lên thực đơn tuần này', conversationId: first.conversationId } })).body;
    const plan = second.cards[0];
    assert.equal(plan.context, 'plan');
    assert.deepEqual(plan.buttons.map((b) => b.reply), ['save', 'skip']);
    assert.ok(functionDeclarations().some((d) => d.name === 'ask_household'));
  });

  it('tùy chọn có healthConfirmed: false lúc đầu, true khi lưu healthConditions', async () => {
    const { token } = await register();
    assert.equal((await call('GET', '/me/preferences', { token })).body.healthConfirmed, false);

    // Lưu trường khác, hoặc tự gửi healthConfirmed, không làm cờ đổi
    let res = await call('PUT', '/me/preferences', { token, body: { servings: 4, healthConfirmed: true } });
    assert.equal(res.body.healthConfirmed, false);
    assert.equal((await call('GET', '/me/preferences', { token })).body.healthConfirmed, false);

    // Lưu healthConditions (kể cả rỗng = "không ai") → đã hỏi xong
    res = await call('PUT', '/me/preferences', { token, body: { healthConditions: [] } });
    assert.equal(res.body.healthConfirmed, true);
    assert.equal((await call('GET', '/me/preferences', { token })).body.healthConfirmed, true);

    // Lưu trường khác sau đó vẫn giữ cờ
    await call('PUT', '/me/preferences', { token, body: { servings: 3 } });
    assert.equal((await call('GET', '/me/preferences', { token })).body.healthConfirmed, true);
  });

  it('get_preferences qua trợ lý trả healthConfirmed; lời nhắc nêu giới hạn thật và việc hỏi thẻ', async () => {
    const { token } = await register();
    const requests = scripted([
      () => [fn('get_preferences')],
      (req) => {
        assert.equal(lastResponses(req)[0].response.healthConfirmed, false);
        return [{ text: 'ok' }];
      },
    ]);
    await call('POST', '/assistant/chat', { token, body: { message: 'xem tùy chọn' } });
    const system = JSON.stringify(requests[0].system);
    const { maxServings } = store.getSettings();
    assert.match(system, new RegExp(`từ 1 đến ${maxServings}`));
    assert.match(system, /từ 1 đến 7 ngày/);
    assert.match(system, /ask_household/);
    assert.match(system, /Tham khảo – món này chưa có trong MealMate/);
  });

  it('propose_meal_plans: ép hỏi sức khỏe khi healthConfirmed=false, chặn 100k/6 người/7 ngày và đưa phương án trước khi áp dụng', async () => {
    const { token } = await register();
    await call('PUT', '/me/preferences', { token, body: { servings: 6, weeklyBudget: 100_000, avoid: ['Đậu phộng'] } });

    // 1. Chưa xác nhận sức khỏe → code tự chặn propose_meal_plans và trả thẻ ask_household, 0 thực đơn được tạo
    scripted([
      () => [fn('propose_meal_plans', { days: 7, servings: 6, budget: 100_000 })],
      (req) => {
        const res = lastResponses(req)[0].response;
        assert.equal(res.needsHouseholdInfo, true);
        return [{ text: 'Cho mình hỏi tình trạng sức khỏe cả nhà trước nhé.' }];
      },
    ]);
    const asked = await call('POST', '/assistant/chat', { token, body: { message: 'Lên thực đơn tuần này giúp mình' } });
    assert.equal(asked.status, 200);
    assert.equal(asked.body.cards[0].type, 'ask_household');
    assert.equal(asked.body.cards[0].context, 'plan');
    assert.equal((await call('GET', '/meal-plans', { token })).body.items.length, 0);

    // 2. Xác nhận sức khỏe rỗng → healthConfirmed = true, gọi lại propose_meal_plans → chặn cứng ngân sách 100k, KHÔNG có nút 7 ngày 1.6tr
    await call('PUT', '/me/preferences', { token, body: { healthConditions: [] } });
    scripted([
      () => [fn('propose_meal_plans', { days: 7, servings: 6, budget: 100_000 })],
      (req) => {
        const res = lastResponses(req)[0].response;
        assert.equal(res.budgetImpossible, true);
        assert.equal(res.budgetInsufficient, true);
        assert.ok(res.cheapestFull > 500_000);
        return [{ text: '100.000đ chưa đủ cho 6 người trong 7 ngày. Bạn chọn hướng bên dưới nhé.' }];
      },
    ]);
    const guard = await call('POST', '/assistant/chat', { token, body: { message: 'Lên thực đơn tuần này giúp mình', conversationId: asked.body.conversationId } });
    assert.equal(guard.status, 200);
    assert.equal(guard.body.cards[0].type, 'choices');
    assert.ok(guard.body.cards[0].buttons.some((b) => b.navigate === '/pantry'));
    assert.ok(!guard.body.cards[0].buttons.some((b) => b.label.includes('7 ngày')));
    assert.equal((await call('GET', '/meal-plans', { token })).body.items.length, 0);

    // 2b. Kể cả gọi allowOverBudget=true cho 100k/6 người/7 ngày vẫn bị chặn cứng
    scripted([
      () => [fn('propose_meal_plans', { days: 7, servings: 6, budget: 100_000, allowOverBudget: true })],
      (req) => {
        assert.equal(lastResponses(req)[0].response.budgetImpossible, true);
        return [{ text: 'Không thể tạo thực đơn 7 ngày cho 6 người với 100.000đ.' }];
      },
    ]);
    const stillBlocked = await call('POST', '/assistant/chat', { token, body: { message: 'phải là 100k cho 7d', conversationId: asked.body.conversationId } });
    assert.equal(stillBlocked.status, 200);
    assert.equal(stillBlocked.body.cards[0].type, 'choices');
    assert.equal((await call('GET', '/meal-plans', { token })).body.items.length, 0);

    // 3. Bấm "Gợi ý 1 bữa trong 100.000đ" → ra thẻ meal_options
    const oneMealBtn = guard.body.cards[0].buttons.find((b) => b.label.includes('1 bữa'));
    assert.ok(oneMealBtn?.actionId);
    const oneMeal = await call('POST', `/assistant/actions/${oneMealBtn.actionId}`, { token, body: {} });
    assert.equal(oneMeal.status, 200);
    assert.equal(oneMeal.body.cards[0].type, 'meal_options');

    // 4. Với ngân sách hợp lý (2 người, 800.000đ, 7 ngày) → ra thẻ plan_options (chưa lưu DB), bấm "Áp dụng" mới lưu
    scripted([
      () => [fn('propose_meal_plans', { days: 7, servings: 2, budget: 800_000, healthConditions: [] })],
      () => [{ text: 'Đây là các phương án thực đơn 7 ngày cho 2 người.' }],
    ]);
    const props = await call('POST', '/assistant/chat', { token, body: { message: 'Lên thực đơn 7 ngày cho 2 người, ngân sách 800k', conversationId: asked.body.conversationId } });
    assert.equal(props.status, 200);
    const planCard = props.body.cards[0];
    assert.equal(planCard.type, 'plan_options');
    assert.ok(planCard.options.length >= 2 && planCard.options.length <= 3);
    assert.equal((await call('GET', '/meal-plans', { token })).body.items.length, 0);

    const applyBtn = planCard.options[0].buttons[0];
    const applied = await call('POST', `/assistant/actions/${applyBtn.actionId}`, { token, body: {} });
    assert.equal(applied.status, 200);
    assert.ok(applied.body.clientActions.some((a) => a.type === 'activePlan'));
    assert.equal((await call('GET', '/meal-plans', { token })).body.items.length, 1);

    // 5. suggest_meal với avoid mới không ghi đè mất avoid đã lưu ('Đậu phộng')
    const sug = await call('POST', '/me/meal-suggestions', { token, body: { slot: 'DINNER', servings: 2, avoid: ['Hải sản'] } });
    assert.equal(sug.status, 200);
    for (const item of sug.body.items) {
      const names = item.recipes.map((r) => r.name.toLowerCase()).join(' ');
      assert.ok(!names.includes('tôm') && !names.includes('đậu phộng'), names);
    }
  });

  it('compose_custom_plan: lọc bệnh thật, trừ tủ bếp thật, tự rút ngày vừa ngân sách 100k và áp dụng thành danh sách đi chợ', async () => {
    const { token } = await register();
    await call('PUT', '/me/preferences', { token, body: { servings: 6, weeklyBudget: 100_000, healthConditions: ['GOUT'] } });
    // Nhà đã có sẵn 10 quả trứng gà trong tủ
    await call('POST', '/me/pantry', { token, body: { name: 'Trứng gà', amount: 10, unit: 'quả' } });

    const badRecipes = [
      { key: 'tom', name: 'Tôm rang', slot: 'DINNER', role: 'MAIN', ingredients: [{ name: 'Tôm thẻ', amount: 100, unit: 'g' }] },
    ];
    const okRecipes = [
      { key: 'chao', name: 'Cháo trắng trứng', slot: 'BREAKFAST', role: 'ONE_DISH', ingredients: [{ name: 'Gạo tẻ thơm', amount: 80, unit: 'g' }, { name: 'Trứng gà', amount: 1, unit: 'quả' }] },
      { key: 'dau', name: 'Đậu hũ sốt cà chua', slot: 'LUNCH', role: 'MAIN', ingredients: [{ name: 'Đậu hũ trắng', amount: 1, unit: 'miếng' }, { name: 'Cà chua', amount: 50, unit: 'g' }] },
      { key: 'rau', name: 'Rau muống luộc', slot: 'DINNER', role: 'VEG', ingredients: [{ name: 'Rau muống', amount: 0.25, unit: 'bó' }] },
      { key: 'com', name: 'Cơm trắng', slot: 'DINNER', role: 'RICE', ingredients: [{ name: 'Gạo tẻ thơm', amount: 100, unit: 'g' }] },
    ];
    const okSchedule = [{
      slots: [
        { slot: 'BREAKFAST', dishKeys: ['chao'] },
        { slot: 'LUNCH', dishKeys: ['dau', 'com'] },
        { slot: 'DINNER', dishKeys: ['dau', 'rau', 'com'] },
      ],
    }];

    // Gọi với món có tôm (vi phạm GOUT) → code chặn ngay, sau đó model sửa lại thành công thức hợp GOUT
    scripted([
      () => [fn('compose_custom_plan', { label: 'Tiết kiệm tối giản', days: 7, servings: 6, budget: 100_000, recipes: badRecipes, schedule: [{ slots: [{ slot: 'DINNER', dishKeys: ['tom'] }] }] })],
      (req) => {
        const res = lastResponses(req)[0].response;
        assert.equal(res.healthViolation, true);
        assert.match(res.issues[0].issues[0], /Gout/i);
        return [fn('compose_custom_plan', { label: 'Tiết kiệm tối giản', days: 7, servings: 6, budget: 100_000, recipes: okRecipes, schedule: okSchedule })];
      },
      (req) => {
        const res = lastResponses(req)[0].response;
        assert.equal(res.shownToUserAsCardWithButtons, true);
        assert.ok(res.trimmedToDays >= 1 && res.trimmedToDays < 7, `trimmedToDays=${res.trimmedToDays}`);
        assert.ok(res.options[0].purchaseCost <= 150_000, `cost=${res.options[0].purchaseCost}`);
        return [{ text: 'Mình đã tính phương án tối giản theo tủ bếp và bệnh lý của nhà bạn.' }];
      },
    ]);

    const chatRes = await call('POST', '/assistant/chat', { token, body: { message: 'Soạn thực đơn tối giản 7 ngày cho 6 người, 100k' } });
    assert.equal(chatRes.status, 200);
    const card = chatRes.body.cards[0];
    assert.equal(card.type, 'plan_options');
    const applyBtn = card.options[0].buttons[0];
    const applied = await call('POST', `/assistant/actions/${applyBtn.actionId}`, { token, body: {} });
    assert.equal(applied.status, 200);

    const plans = (await call('GET', '/meal-plans', { token })).body.items;
    assert.equal(plans.length, 1);
    const list = (await call('GET', `/meal-plans/${plans[0].id}/shopping-list`, { token })).body.items;
    assert.ok(list.length > 0);
  });
});
