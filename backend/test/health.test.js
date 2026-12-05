import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { seedIngredients, seedRecipes } from '../src/data/seed.js';
import { hasUnverified, healthCheck, HEALTH_CONDITIONS } from '../src/services/health.js';
import { catalogIndex, compileRecipe } from '../src/services/recipeView.js';

const index = catalogIndex(seedIngredients());
const recipes = seedRecipes();
const all = Object.keys(HEALTH_CONDITIONS);

describe('nguyên liệu chưa kiểm chứng', () => {
  it('món chỉ dùng nguyên liệu danh mục: không bị coi là chưa kiểm chứng', () => {
    for (const r of recipes) assert.equal(hasUnverified(compileRecipe(r, index)), false, r.id);
  });

  it('món có nguyên liệu source=ai bị loại với mọi tình trạng', () => {
    const c = compileRecipe(recipes[0], index);
    const ai = { id: 'ai-x', name: 'Rau lạ', source: 'ai', purine: null, salt: 0, nutrition: null, unitPrice: 0 };
    const bad = { ...c, lines: [...c.lines, { ing: ai, amount: 50 }] };
    assert.equal(hasUnverified(bad), true);
    assert.equal(hasUnverified([c, bad]), true);
    for (const k of all) {
      const r = healthCheck(bad, [k]);
      assert.equal(r.ok, false, k);
      assert.match(r.issues[0].reason, /chưa đủ dữ liệu dinh dưỡng \(Rau lạ\)/);
    }
    assert.equal(healthCheck(bad, []).ok, true);
  });

  it('purine null của nguyên liệu danh mục không bị coi là thiếu dữ liệu', () => {
    const c = compileRecipe(recipes[0], index);
    assert.ok(c.lines.some((l) => l.ing.purine == null));
    assert.equal(hasUnverified(c), false);
  });

  it('kiểm tra healthCheck trực tiếp cho món danh mục chuẩn và nguyên liệu nutrition=null', () => {
    const compiled = recipes.map((r) => compileRecipe(r, index));
    const goutOk = compiled.find((c) => healthCheck(c, ['GOUT']).ok);
    const goutFail = compiled.find((c) => !healthCheck(c, ['GOUT']).ok);
    const hyperFail = compiled.find((c) => !healthCheck(c, ['HYPERTENSION']).ok);
    assert.ok(goutOk && goutFail && hyperFail);

    // Nguyên liệu nutrition=null (không có source='ai') vẫn bị coi là chưa kiểm chứng
    const noNutr = { id: 'inline-x', name: 'Nấm lạ', purine: null, salt: 0, nutrition: null, unitPrice: 0 };
    const bad = { ...goutOk, lines: [...goutOk.lines, { ing: noNutr, amount: 50 }] };
    assert.equal(hasUnverified(bad), true);
    const check = healthCheck(bad, ['GOUT']);
    assert.equal(check.ok, false);
    assert.match(check.issues[0].reason, /chưa đủ dữ liệu dinh dưỡng \(Nấm lạ\) – chưa chắc an toàn/);
  });
});
