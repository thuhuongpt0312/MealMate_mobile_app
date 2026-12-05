// Lọc món theo tình trạng sức khỏe của người trong nhà. Quy tắc tính trên nguyên liệu thật của từng món
// (mỗi phần ăn), dựa trên khuyến nghị dinh dưỡng phổ biến. Chỉ để tham khảo, không thay tư vấn của bác sĩ.

export const HEALTH_CONDITIONS = {
  OBESITY: {
    label: 'Thừa cân / béo phì',
    advice: 'Ăn rau và canh trước, bớt khoảng ½ lượng cơm, hạn chế chan nước sốt béo.',
  },
  GOUT: {
    label: 'Gout (axit uric cao)',
    advice: 'Tránh nội tạng, tôm mực, hải sản có vỏ, thịt bò, nước hầm xương đậm; uống nhiều nước, không bia rượu.',
  },
  LIVER: {
    label: 'Bệnh gan (viêm gan, gan nhiễm mỡ)',
    advice: 'Ưu tiên hấp, luộc, nấu canh; ít dầu mỡ, nêm nhạt; không rượu bia.',
  },
  TODDLER: {
    label: 'Trẻ nhỏ dưới 3 tuổi',
    advice: 'Phần của bé: băm nhỏ, nấu mềm, gỡ xương kỹ, nêm rất nhạt, không ớt tiêu; khoảng ⅓–½ suất người lớn.',
  },
  DIABETES: {
    label: 'Tiểu đường',
    advice: 'Ăn rau trước, bớt cơm trắng, tránh món ngọt và nước ngọt.',
  },
  HYPERTENSION: {
    label: 'Cao huyết áp',
    advice: 'Nêm nhạt, không chấm thêm nước mắm, hạn chế đồ chế biến sẵn (chả, giò).',
  },
};

export const HEALTH_DISCLAIMER = 'Gợi ý dinh dưỡng chỉ để tham khảo, không thay thế tư vấn của bác sĩ.';

const FRIED = /\b(chiên|rán)\b/i;
const per = (c, id) => c.lines.filter((l) => l.ing.id === id).reduce((s, l) => s + l.amount, 0);
const saltOf = (c) => c.lines.reduce((s, l) => s + l.amount * (l.ing.salt ?? 0), 0);
const isFried = (c) => FRIED.test(c.name) || (c.steps ?? []).some((step) => FRIED.test(step) && per(c, 'dau-an') >= 10);

/** Quy tắc cho 1 phần ăn: trả về lý do món KHÔNG hợp (null = hợp). Cơm trắng luôn hợp (lượng cơm do người ăn tự bớt). */
const RULES = {
  GOUT: (c) => {
    const high = c.lines.filter((l) => l.ing.purine === 'high').map((l) => l.ing.name.toLowerCase());
    return high.length ? `có ${[...new Set(high)].join(', ')} – nhiều purin` : null;
  },
  LIVER: (c) => {
    if (isFried(c)) return 'món chiên nhiều dầu';
    if (c.fat > 18) return `nhiều chất béo (${Math.round(c.fat)} g/phần)`;
    return null;
  },
  OBESITY: (c) => {
    if (c.role === 'RICE') return null;
    if (c.fat > 22) return `nhiều chất béo (${Math.round(c.fat)} g/phần)`;
    if (c.kcal > 650) return `nhiều năng lượng (${Math.round(c.kcal)} kcal/phần)`;
    if (isFried(c) && per(c, 'dau-an') >= 15) return 'món chiên nhiều dầu';
    return null;
  },
  TODDLER: (c) => {
    if (c.tags.includes('cay') || per(c, 'ot') > 0) return 'có ớt / vị cay';
    if (per(c, 'dau-phong') > 0) return 'có đậu phộng hạt (trẻ dễ hóc)';
    return null;
  },
  DIABETES: (c) => {
    if (per(c, 'duong') >= 8 || per(c, 'sua-chua') > 0) return 'nhiều đường';
    if (c.role !== 'RICE' && c.carb > 75) return `nhiều tinh bột (${Math.round(c.carb)} g/phần)`;
    return null;
  },
  HYPERTENSION: (c) => {
    const salt = saltOf(c);
    return salt > 2.5 ? `mặn (khoảng ${salt.toFixed(1)} g muối/phần)` : null;
  },
};

/** Chuẩn hóa danh sách tình trạng: chỉ giữ mã hợp lệ, bỏ trùng. */
export const normalizeConditions = (list) => [...new Set((Array.isArray(list) ? list : []).filter((k) => Object.hasOwn(HEALTH_CONDITIONS, k)))];

/** Nguyên liệu "chưa kiểm chứng": do AI tạo hoặc không có dữ liệu dinh dưỡng (purin: null trong danh mục chuẩn vẫn là "không cao"). */
export const isUnverifiedIngredient = (ing) => ing?.source === 'ai' || !ing?.nutrition;

/** Tên các nguyên liệu chưa kiểm chứng của 1 món đã biên dịch. */
export const unverifiedNames = (compiled) => [...new Set((compiled?.lines ?? []).filter((l) => isUnverifiedIngredient(l.ing)).map((l) => l.ing?.name ?? 'không rõ'))];

/** Món (hoặc mâm: mảng món) có nguyên liệu chưa kiểm chứng không. */
export const hasUnverified = (compiled) => (Array.isArray(compiled) ? compiled : [compiled]).some((c) => unverifiedNames(c).length > 0);

/** Kiểm tra 1 món (đã biên dịch) với các tình trạng: { ok, issues: [{ condition, label, reason }] }. */
export function healthCheck(compiled, conditions) {
  const issues = [];
  const unverified = unverifiedNames(compiled);
  for (const key of normalizeConditions(conditions)) {
    const reason = unverified.length
      ? `có nguyên liệu chưa đủ dữ liệu dinh dưỡng (${unverified.join(', ')}) – chưa chắc an toàn`
      : RULES[key](compiled);
    if (reason) issues.push({ condition: key, label: HEALTH_CONDITIONS[key].label, reason });
  }
  return { ok: issues.length === 0, issues };
}

/** Lời khuyên chế biến / chia phần cho các tình trạng đã chọn. */
export const healthAdvice = (conditions) => normalizeConditions(conditions).map((k) => ({ condition: k, label: HEALTH_CONDITIONS[k].label, advice: HEALTH_CONDITIONS[k].advice }));
