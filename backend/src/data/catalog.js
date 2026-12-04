/**
 * Danh mục nguyên liệu chuẩn – NGUỒN SỰ THẬT DUY NHẤT cho giá, quy cách mua, hạn dùng và dinh dưỡng.
 * Công thức chỉ tham chiếu `ingredientId` + lượng mỗi phần ăn; giá/calo của món được TÍNH từ đây,
 * nên admin sửa giá một nguyên liệu thì mọi món, thực đơn và danh sách đi chợ đều theo.
 *
 * Quy ước:
 * - `unit`: đơn vị gốc dùng trong công thức (g, ml, quả, bó, miếng, ổ, trái, hộp, hũ, gói, cây).
 * - `unitPrice`: giá tham khảo chợ/siêu thị TP.HCM (đồng / 1 đơn vị gốc).
 * - `buyStep`: lượng nhỏ nhất mua được ngoài chợ (ví dụ thịt mua theo lạng 100 g, gạo theo ký,
 *   nước mắm theo chai 500 ml). Danh sách đi chợ làm tròn lên theo bước này; phần dư vào tủ bếp.
 * - `shelfLifeFridgeDays` / `shelfLifeFreezerDays`: số ngày để ngăn mát / ngăn đông (0 = không cấp đông được).
 * - `nutrition`: { per, kcal, protein, carb, fat } cho `per` đơn vị gốc (100 với g/ml, 1 với quả/bó…),
 *   theo Bảng thành phần thực phẩm Việt Nam (làm tròn).
 * - `categories`: nhóm dị ứng / kiêng để lọc "món cần tránh" (pork, beef, chicken, seafood, egg, dairy, peanut).
 * - `buyFresh`: đồ mua trong ngày (bánh mì, bún, bánh phở tươi) – danh sách đi chợ xếp vào đúng ngày nấu.
 * - `aliases`: tên gọi khác để khớp đồ người dùng tự nhập vào tủ bếp ("gạo", "thịt bằm"…).
 * - `staple`: gia vị cơ bản hầu như bếp nào cũng có – nếu người dùng xác nhận đã có thì không đưa vào danh sách mua.
 */

export const FOOD_GROUPS = {
  VEGETABLES: 'Rau củ',
  FRUIT: 'Trái cây',
  PROTEIN: 'Thịt, cá & đạm',
  DAIRY: 'Trứng & sữa',
  PANTRY: 'Gạo, bún & đồ khô',
  SEASONING: 'Gia vị',
  OTHER: 'Khác',
};

/**
 * Cụm từ "món cần tránh" (đã bỏ dấu, so khớp NGUYÊN CỤM) → nhóm kiêng trong `categories` hoặc tag của món.
 * Cụm từ khác do người dùng tự gõ thì so khớp có dấu với tên món / tên nguyên liệu (để "cá" không trúng "cà chua").
 */
export const AVOID_PHRASES = {
  'hai san': { category: 'seafood' },
  'thit bo': { category: 'beef' },
  'bo': { category: 'beef' },
  'thit heo': { category: 'pork' },
  'thit lon': { category: 'pork' },
  'heo': { category: 'pork' },
  'thit ga': { category: 'chicken' },
  'ga': { category: 'chicken' },
  'trung': { category: 'egg' },
  'sua': { category: 'dairy' },
  'dau phong': { category: 'peanut' },
  'lac': { category: 'peanut' },
  'do cay': { tag: 'cay' },
  'cay': { tag: 'cay' },
};

const ing = (id, name, group, unit, unitPrice, buyStep, fridge, freezer, [kcal, protein, carb, fat], opts = {}) => ({
  id,
  name,
  group,
  unit,
  unitPrice,
  buyStep,
  shelfLifeFridgeDays: fridge,
  shelfLifeFreezerDays: freezer,
  nutrition: { per: opts.per ?? (unit === 'g' || unit === 'ml' ? 100 : 1), kcal, protein, carb, fat },
  categories: opts.categories ?? [],
  staple: opts.staple ?? false,
  buyFresh: opts.buyFresh ?? false,
  aliases: opts.aliases ?? [],
  // Sức khỏe: purine 'high' = nhiều purin (người gout nên tránh); salt = gam muối quy đổi trên 1 đơn vị (cao huyết áp)
  purine: opts.purine ?? null,
  salt: opts.salt ?? 0,
});

export const seedIngredients = () => [
  // ---------- Thịt, cá & đạm ----------
  ing('thit-heo-nac', 'Thịt heo nạc vai', 'PROTEIN', 'g', 130, 100, 3, 90, [143, 21, 0, 6], { categories: ['pork'], aliases: ['thịt heo', 'thịt nạc', 'thịt heo nạc', 'thịt lợn'] }),
  ing('thit-ba-chi', 'Thịt ba chỉ', 'PROTEIN', 'g', 140, 100, 3, 90, [390, 14, 0, 37], { categories: ['pork'], aliases: ['ba chỉ', 'thịt ba rọi', 'ba rọi'] }),
  ing('thit-heo-xay', 'Thịt heo xay', 'PROTEIN', 'g', 120, 100, 2, 60, [260, 17, 0, 21], { categories: ['pork'], aliases: ['thịt bằm', 'thịt xay'] }),
  ing('suon-non', 'Sườn non', 'PROTEIN', 'g', 160, 100, 3, 90, [280, 17, 0, 23], { categories: ['pork'] }),
  ing('cha-lua', 'Chả lụa', 'PROTEIN', 'g', 180, 100, 7, 60, [180, 15, 5, 11], { categories: ['pork'], salt: 0.013 }),
  ing('thit-bo', 'Thịt bò thăn', 'PROTEIN', 'g', 280, 100, 3, 90, [170, 21, 0, 9], { categories: ['beef'], aliases: ['thịt bò', 'bò'], purine: 'high' }),
  ing('uc-ga', 'Ức gà phi lê', 'PROTEIN', 'g', 90, 100, 3, 90, [120, 23, 0, 3], { categories: ['chicken'], aliases: ['ức gà', 'thịt gà'] }),
  ing('dui-ga', 'Đùi gà góc tư', 'PROTEIN', 'g', 75, 100, 3, 90, [180, 18, 0, 11], { categories: ['chicken'], aliases: ['đùi gà', 'gà'] }),
  ing('ca-loc', 'Cá lóc làm sẵn', 'PROTEIN', 'g', 120, 100, 2, 60, [97, 18, 0, 3], { categories: ['seafood'], aliases: ['cá lóc'] }),
  ing('ca-basa', 'Cá basa phi lê', 'PROTEIN', 'g', 70, 100, 2, 60, [120, 16, 0, 6], { categories: ['seafood'], aliases: ['cá basa', 'cá ba sa'] }),
  ing('ca-thu', 'Cá thu cắt khúc', 'PROTEIN', 'g', 220, 100, 2, 60, [160, 20, 0, 8], { categories: ['seafood'], aliases: ['cá thu'], purine: 'high' }),
  ing('ca-dieu-hong', 'Cá điêu hồng làm sẵn', 'PROTEIN', 'g', 75, 100, 2, 60, [96, 20, 0, 2], { categories: ['seafood'] }),
  ing('ca-hoi', 'Cá hồi phi lê', 'PROTEIN', 'g', 450, 100, 2, 60, [208, 20, 0, 13], { categories: ['seafood'], aliases: ['cá hồi'] }),
  ing('tom', 'Tôm thẻ', 'PROTEIN', 'g', 250, 100, 2, 60, [90, 20, 0, 1], { categories: ['seafood'], aliases: ['tôm', 'tôm sú', 'tôm tươi'], purine: 'high' }),
  ing('muc', 'Mực ống', 'PROTEIN', 'g', 230, 100, 2, 60, [92, 16, 3, 1], { categories: ['seafood'], aliases: ['mực'], purine: 'high' }),
  ing('dau-hu', 'Đậu hũ trắng', 'PROTEIN', 'miếng', 4_000, 1, 3, 14, [91, 10, 2, 6], { aliases: ['đậu hũ', 'đậu phụ', 'đậu hủ'] }),

  // ---------- Trứng & sữa ----------
  ing('trung-ga', 'Trứng gà', 'DAIRY', 'quả', 3_500, 1, 21, 0, [72, 6, 0, 5], { categories: ['egg'], aliases: ['trứng', 'trứng gà ta'] }),
  ing('sua-tuoi', 'Sữa tươi không đường (180ml)', 'DAIRY', 'hộp', 8_000, 1, 30, 0, [112, 6, 9, 6], { categories: ['dairy'], aliases: ['sữa tươi', 'sữa'] }),
  ing('sua-chua', 'Sữa chua có đường', 'DAIRY', 'hũ', 7_000, 1, 14, 0, [100, 4, 14, 3], { categories: ['dairy'], aliases: ['sữa chua', 'sữa chua hy lạp'] }),

  // ---------- Gạo, bún & đồ khô ----------
  ing('gao', 'Gạo tẻ thơm', 'PANTRY', 'g', 25, 1000, 180, 0, [350, 7, 77, 1], { aliases: ['gạo', 'gạo thơm', 'gạo tẻ', 'gạo lài'] }),
  ing('gao-nep', 'Gạo nếp', 'PANTRY', 'g', 35, 500, 180, 0, [350, 7, 77, 1]),
  ing('bun-tuoi', 'Bún tươi', 'PANTRY', 'g', 15, 250, 2, 0, [110, 2, 25, 0], { buyFresh: true, aliases: ['bún', 'bún khô'] }),
  ing('banh-pho', 'Bánh phở tươi', 'PANTRY', 'g', 20, 250, 2, 0, [140, 3, 31, 0], { buyFresh: true, aliases: ['bánh phở', 'phở'] }),
  ing('banh-uot', 'Bánh ướt', 'PANTRY', 'g', 30, 250, 1, 0, [150, 2, 33, 0], { buyFresh: true }),
  ing('hu-tieu', 'Hủ tiếu khô', 'PANTRY', 'g', 50, 500, 180, 0, [360, 6, 82, 1], { aliases: ['hủ tiếu'] }),
  ing('nui', 'Nui khô', 'PANTRY', 'g', 50, 400, 180, 0, [370, 13, 75, 2]),
  ing('mien', 'Miến dong', 'PANTRY', 'g', 90, 200, 180, 0, [350, 1, 86, 0]),
  ing('yen-mach', 'Yến mạch cán', 'PANTRY', 'g', 90, 500, 180, 0, [389, 17, 66, 7], { aliases: ['yến mạch'] }),
  ing('banh-mi', 'Bánh mì ổ', 'PANTRY', 'ổ', 5_000, 1, 2, 30, [220, 7, 42, 3], { buyFresh: true, aliases: ['bánh mì'] }),
  ing('dau-xanh', 'Đậu xanh cà vỏ', 'PANTRY', 'g', 50, 500, 180, 0, [347, 24, 63, 1]),
  ing('dau-phong', 'Đậu phộng', 'PANTRY', 'g', 70, 200, 90, 0, [567, 26, 16, 49], { categories: ['peanut'] }),
  ing('rong-bien', 'Rong biển nấu canh', 'PANTRY', 'g', 330, 30, 180, 0, [280, 30, 40, 2]),
  ing('nam-rom', 'Nấm rơm', 'VEGETABLES', 'g', 80, 100, 3, 0, [30, 3, 4, 0]),
  ing('nam-kim-cham', 'Nấm kim châm (150g)', 'VEGETABLES', 'gói', 12_000, 1, 7, 0, [55, 4, 11, 0]),

  // ---------- Rau củ ----------
  ing('rau-muong', 'Rau muống', 'VEGETABLES', 'bó', 8_000, 1, 3, 0, [60, 8, 10, 1]),
  ing('cai-ngot', 'Cải ngọt', 'VEGETABLES', 'bó', 8_000, 1, 3, 0, [50, 5, 8, 1]),
  ing('cai-xanh', 'Cải xanh', 'VEGETABLES', 'bó', 8_000, 1, 3, 0, [45, 5, 7, 1]),
  ing('rau-ngot', 'Rau ngót', 'VEGETABLES', 'bó', 7_000, 1, 3, 0, [70, 10, 11, 0]),
  ing('rau-song', 'Rau sống các loại', 'VEGETABLES', 'bó', 6_000, 1, 3, 0, [25, 2, 4, 0], { aliases: ['rau sống', 'rau thơm'] }),
  ing('hanh-la', 'Hành lá, ngò', 'VEGETABLES', 'bó', 5_000, 1, 5, 0, [30, 2, 7, 0], { aliases: ['hành lá', 'ngò', 'hành ngò'] }),
  ing('bap-cai', 'Bắp cải', 'VEGETABLES', 'g', 20, 500, 10, 0, [25, 1, 6, 0]),
  ing('bong-cai', 'Bông cải xanh', 'VEGETABLES', 'g', 60, 250, 5, 30, [34, 3, 7, 0], { aliases: ['bông cải', 'súp lơ', 'súp lơ xanh'] }),
  ing('su-su', 'Su su', 'VEGETABLES', 'g', 20, 250, 10, 0, [19, 1, 5, 0]),
  ing('bi-do', 'Bí đỏ', 'VEGETABLES', 'g', 25, 250, 30, 0, [26, 1, 7, 0]),
  ing('bau', 'Bầu', 'VEGETABLES', 'g', 18, 500, 5, 0, [14, 1, 3, 0]),
  ing('kho-qua', 'Khổ qua', 'VEGETABLES', 'g', 30, 250, 5, 0, [17, 1, 4, 0]),
  ing('dau-que', 'Đậu que', 'VEGETABLES', 'g', 35, 250, 5, 30, [31, 2, 7, 0]),
  ing('gia', 'Giá đỗ', 'VEGETABLES', 'g', 20, 100, 2, 0, [30, 3, 6, 0]),
  ing('ca-rot', 'Cà rốt', 'VEGETABLES', 'g', 25, 250, 21, 0, [41, 1, 10, 0], { aliases: ['cà rốt'] }),
  ing('ca-chua', 'Cà chua', 'VEGETABLES', 'g', 30, 250, 7, 0, [18, 1, 4, 0]),
  ing('dua-leo', 'Dưa leo', 'VEGETABLES', 'g', 20, 250, 7, 0, [15, 1, 4, 0]),
  ing('hanh-tay', 'Hành tây', 'VEGETABLES', 'g', 25, 250, 30, 0, [40, 1, 9, 0]),
  ing('khoai-lang', 'Khoai lang', 'VEGETABLES', 'g', 25, 500, 21, 0, [86, 2, 20, 0]),
  ing('bap-nep', 'Bắp nếp', 'VEGETABLES', 'trái', 8_000, 1, 3, 30, [150, 5, 32, 2]),
  ing('thom', 'Thơm (dứa)', 'FRUIT', 'quả', 20_000, 1, 5, 0, [250, 3, 65, 1]),
  ing('toi', 'Tỏi', 'SEASONING', 'g', 80, 100, 60, 0, [149, 6, 33, 1]),
  ing('hanh-tim', 'Hành tím', 'SEASONING', 'g', 70, 100, 30, 0, [72, 3, 17, 0]),
  ing('gung', 'Gừng', 'SEASONING', 'g', 60, 100, 21, 0, [80, 2, 18, 1]),
  ing('sa', 'Sả cây', 'SEASONING', 'cây', 1_000, 1, 14, 60, [10, 0, 2, 0]),
  ing('ot', 'Ớt tươi', 'SEASONING', 'g', 100, 50, 14, 90, [40, 2, 9, 0]),
  ing('chanh', 'Chanh', 'FRUIT', 'quả', 1_500, 1, 14, 0, [10, 0, 3, 0]),
  ing('me', 'Me chua vắt', 'SEASONING', 'g', 60, 100, 90, 0, [240, 3, 62, 1]),
  ing('nuoc-dua', 'Nước dừa tươi', 'OTHER', 'ml', 20, 500, 2, 0, [19, 1, 4, 0]),

  // ---------- Trái cây ----------
  ing('chuoi', 'Chuối', 'FRUIT', 'quả', 2_500, 1, 5, 0, [90, 1, 23, 0]),
  ing('cam', 'Cam sành', 'FRUIT', 'quả', 7_000, 1, 14, 0, [90, 2, 21, 0]),
  ing('oi', 'Ổi', 'FRUIT', 'quả', 6_000, 1, 7, 0, [70, 3, 15, 1]),
  ing('tao', 'Táo', 'FRUIT', 'quả', 10_000, 1, 21, 0, [80, 0, 21, 0]),
  ing('bo', 'Bơ sáp', 'FRUIT', 'quả', 15_000, 1, 4, 0, [240, 3, 13, 22], { aliases: ['bơ', 'quả bơ'] }),

  // ---------- Gia vị cơ bản (staple) ----------
  ing('nuoc-mam', 'Nước mắm', 'SEASONING', 'ml', 70, 500, 365, 0, [35, 5, 4, 0], { staple: true, aliases: ['mắm'], salt: 0.23 }),
  ing('dau-an', 'Dầu ăn', 'SEASONING', 'ml', 50, 1000, 365, 0, [820, 0, 0, 92], { staple: true, aliases: ['dầu'] }),
  ing('duong', 'Đường', 'SEASONING', 'g', 25, 1000, 365, 0, [400, 0, 100, 0], { staple: true }),
  ing('muoi', 'Muối', 'SEASONING', 'g', 10, 500, 365, 0, [0, 0, 0, 0], { staple: true, salt: 1 }),
  ing('hat-nem', 'Hạt nêm', 'SEASONING', 'g', 80, 400, 365, 0, [220, 10, 30, 5], { staple: true, aliases: ['bột nêm'], salt: 0.43 }),
  ing('tieu', 'Tiêu xay', 'SEASONING', 'g', 300, 50, 365, 0, [250, 10, 64, 3], { staple: true, aliases: ['tiêu', 'hạt tiêu'] }),
  ing('nuoc-tuong', 'Nước tương', 'SEASONING', 'ml', 40, 500, 365, 0, [60, 6, 6, 0], { staple: true, aliases: ['xì dầu'], salt: 0.15 }),
  ing('dau-hao', 'Dầu hào', 'SEASONING', 'ml', 80, 350, 180, 0, [50, 1, 11, 0], { staple: true, salt: 0.07 }),
];
