/**
 * Bộ dữ liệu khởi tạo phong phú (52 món ăn Việt Nam đa dạng cho 4 bữa: Sáng, Trưa, Tối, Phụ)
 * kèm danh mục nguyên liệu chuẩn để tạo thực đơn 7 ngày không trùng lặp và khấu trừ tủ bếp chính xác.
 */

export const FOOD_GROUPS = {
  VEGETABLES: 'Rau củ',
  PROTEIN: 'Thịt & đạm',
  PANTRY: 'Đồ khô',
  DAIRY: 'Sữa & trứng',
  OTHER: 'Khác',
};

export const MEAL_SLOTS = {
  BREAKFAST: 'Bữa sáng',
  LUNCH: 'Bữa trưa',
  DINNER: 'Bữa tối',
  SNACK: 'Bữa phụ',
};

export const WEEKLY_BUDGET = 700_000;

const ing = (name, amount, unit, group, unitPrice) => ({ name, amount, unit, group, unitPrice });

/** 4 món cơ sở dùng để kiểm chứng công thức tính toán cố định trong unit test. */
export const baseSeedRecipes = () => [
  {
    id: 'banh-mi-trung-bo', name: 'Bánh mì trứng bơ', slot: 'BREAKFAST', minutes: 15,
    pricePerServing: 22_000, calories: 380, status: 'published',
    ingredients: [
      ing('Bánh mì', 1, 'ổ', 'PANTRY', 6_000),
      ing('Trứng', 2, 'quả', 'DAIRY', 3_500),
      ing('Bơ', 0.5, 'quả', 'VEGETABLES', 15_000),
    ],
  },
  {
    id: 'bun-thit-nuong', name: 'Bún thịt nướng', slot: 'LUNCH', minutes: 20,
    pricePerServing: 35_000, calories: 520, status: 'published',
    ingredients: [
      ing('Bún khô', 100, 'g', 'PANTRY', 40),
      ing('Thịt heo', 120, 'g', 'PROTEIN', 130),
      ing('Rau sống', 1, 'phần', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'com-ga-gung', name: 'Cơm gà gừng', slot: 'DINNER', minutes: 25,
    pricePerServing: 42_000, calories: 540, status: 'published',
    ingredients: [
      ing('Ức gà', 150, 'g', 'PROTEIN', 90),
      ing('Gạo thơm', 80, 'g', 'PANTRY', 25),
      ing('Rau bó xôi', 0.5, 'túi', 'VEGETABLES', 20_000),
    ],
  },
  {
    id: 'sua-chua-trai-cay', name: 'Sữa chua trái cây', slot: 'SNACK', minutes: 5,
    pricePerServing: 18_000, calories: 180, status: 'published',
    ingredients: [
      ing('Sữa chua Hy Lạp', 1, 'hũ', 'DAIRY', 12_000),
      ing('Trái cây', 1, 'phần', 'VEGETABLES', 6_000),
    ],
  },
];

/** Kho 52 món ăn Việt Nam (13 Sáng · 14 Trưa · 14 Tối · 11 Phụ, gồm 50 món đã duyệt + 2 món nháp chờ Admin duyệt). */
export const seedRecipes = () => [
  ...baseSeedRecipes(),

  // ==================== BỮA SÁNG (thêm 12 món -> tổng 13 món) ====================
  {
    id: 'pho-ga-ta', name: 'Phở gà ta lá chanh', slot: 'BREAKFAST', minutes: 25,
    pricePerServing: 32_000, calories: 430, status: 'published',
    ingredients: [
      ing('Bánh phở', 150, 'g', 'PANTRY', 35),
      ing('Ức gà', 120, 'g', 'PROTEIN', 90),
      ing('Hành ngò', 1, 'bó', 'VEGETABLES', 4_000),
    ],
  },
  {
    id: 'bun-bo-hue-sang', name: 'Bún bò Huế thanh đạm', slot: 'BREAKFAST', minutes: 30,
    pricePerServing: 38_000, calories: 490, status: 'published',
    ingredients: [
      ing('Bún khô', 120, 'g', 'PANTRY', 40),
      ing('Thịt bò', 100, 'g', 'PROTEIN', 240),
      ing('Rau sống', 1, 'phần', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'xoi-ga-xe', name: 'Xôi gà xé hành phi', slot: 'BREAKFAST', minutes: 20,
    pricePerServing: 25_000, calories: 460, status: 'published',
    ingredients: [
      ing('Gạo nếp', 100, 'g', 'PANTRY', 35),
      ing('Ức gà', 100, 'g', 'PROTEIN', 90),
      ing('Dưa leo', 1, 'quả', 'VEGETABLES', 4_000),
    ],
  },
  {
    id: 'chao-yen-mach-trung', name: 'Cháo yến mạch trứng gà', slot: 'BREAKFAST', minutes: 12,
    pricePerServing: 20_000, calories: 310, status: 'published',
    ingredients: [
      ing('Yến mạch', 60, 'g', 'PANTRY', 80),
      ing('Trứng', 2, 'quả', 'DAIRY', 3_500),
      ing('Cà rốt', 0.5, 'củ', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'banh-cuon-cha-lua', name: 'Bánh cuốn nóng chả lụa', slot: 'BREAKFAST', minutes: 15,
    pricePerServing: 26_000, calories: 370, status: 'published',
    ingredients: [
      ing('Bánh cuốn', 200, 'g', 'PANTRY', 50),
      ing('Chả lụa', 60, 'g', 'PROTEIN', 180),
      ing('Rau sống', 1, 'phần', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'hu-tieu-nam-vang', name: 'Hủ tiếu thịt bằm tôm tươi', slot: 'BREAKFAST', minutes: 20,
    pricePerServing: 34_000, calories: 420, status: 'published',
    ingredients: [
      ing('Hủ tiếu khô', 100, 'g', 'PANTRY', 45),
      ing('Thịt heo', 80, 'g', 'PROTEIN', 130),
      ing('Tôm tươi', 60, 'g', 'PROTEIN', 250),
    ],
  },
  {
    id: 'mien-ga-mang-non', name: 'Miến gà nấu nấm hương', slot: 'BREAKFAST', minutes: 20,
    pricePerServing: 28_000, calories: 350, status: 'published',
    ingredients: [
      ing('Miến dong', 70, 'g', 'PANTRY', 90),
      ing('Ức gà', 120, 'g', 'PROTEIN', 90),
      ing('Nấm hương', 30, 'g', 'VEGETABLES', 200),
    ],
  },
  {
    id: 'banh-mi-xiu-mai', name: 'Bánh mì xíu mại sốt cà', slot: 'BREAKFAST', minutes: 18,
    pricePerServing: 24_000, calories: 410, status: 'published',
    ingredients: [
      ing('Bánh mì', 1, 'ổ', 'PANTRY', 6_000),
      ing('Thịt heo', 100, 'g', 'PROTEIN', 130),
      ing('Cà chua', 2, 'quả', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'nui-xao-bo-rau-cu', name: 'Nui nấu thịt bằm cà rốt', slot: 'BREAKFAST', minutes: 18,
    pricePerServing: 25_000, calories: 390, status: 'published',
    ingredients: [
      ing('Nui gạo', 90, 'g', 'PANTRY', 50),
      ing('Thịt heo', 80, 'g', 'PROTEIN', 130),
      ing('Cà rốt', 1, 'củ', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'khoai-lang-trung-luoc', name: 'Khoai lang mật & trứng luộc', slot: 'BREAKFAST', minutes: 15,
    pricePerServing: 18_000, calories: 320, status: 'published',
    ingredients: [
      ing('Khoai lang mật', 200, 'g', 'VEGETABLES', 35),
      ing('Trứng', 2, 'quả', 'DAIRY', 3_500),
      ing('Sữa tươi không đường', 1, 'hộp', 'DAIRY', 8_000),
    ],
  },
  {
    id: 'sandwich-ca-ngu', name: 'Sandwich cá ngừ rau xà lách', slot: 'BREAKFAST', minutes: 10,
    pricePerServing: 26_000, calories: 360, status: 'published',
    ingredients: [
      ing('Bánh mì sandwich', 3, 'lát', 'PANTRY', 3_000),
      ing('Cá ngừ ngâm nước', 80, 'g', 'PROTEIN', 160),
      ing('Xà lách', 1, 'phần', 'VEGETABLES', 4_000),
    ],
  },
  {
    id: 'bun-moc-suon-non', name: 'Bún mọc sườn non dọc mùng', slot: 'BREAKFAST', minutes: 25,
    pricePerServing: 32_000, calories: 440, status: 'published',
    ingredients: [
      ing('Bún khô', 100, 'g', 'PANTRY', 40),
      ing('Sườn non', 100, 'g', 'PROTEIN', 160),
      ing('Hành ngò', 1, 'bó', 'VEGETABLES', 4_000),
    ],
  },

  // ==================== BỮA TRƯA (thêm 13 món -> tổng 14 món) ====================
  {
    id: 'com-tam-suon-bi', name: 'Cơm tấm sườn nướng trứng ốp', slot: 'LUNCH', minutes: 30,
    pricePerServing: 42_000, calories: 620, status: 'published',
    ingredients: [
      ing('Gạo thơm', 100, 'g', 'PANTRY', 25),
      ing('Sườn cốt lết', 140, 'g', 'PROTEIN', 150),
      ing('Trứng', 1, 'quả', 'DAIRY', 3_500),
      ing('Dưa leo', 1, 'quả', 'VEGETABLES', 4_000),
    ],
  },
  {
    id: 'thit-kho-trung-nuoc-dua', name: 'Thịt kho trứng cút nước dừa', slot: 'LUNCH', minutes: 35,
    pricePerServing: 38_000, calories: 580, status: 'published',
    ingredients: [
      ing('Gạo thơm', 100, 'g', 'PANTRY', 25),
      ing('Thịt heo', 130, 'g', 'PROTEIN', 130),
      ing('Trứng', 2, 'quả', 'DAIRY', 3_500),
      ing('Rau luộc', 1, 'phần', 'VEGETABLES', 6_000),
    ],
  },
  {
    id: 'ca-basa-kho-to', name: 'Cơm cá basa kho tộ & canh cải', slot: 'LUNCH', minutes: 30,
    pricePerServing: 36_000, calories: 510, status: 'published',
    ingredients: [
      ing('Gạo thơm', 100, 'g', 'PANTRY', 25),
      ing('Cá basa phi lê', 150, 'g', 'PROTEIN', 110),
      ing('Cải ngọt', 1, 'bó', 'VEGETABLES', 8_000),
    ],
  },
  {
    id: 'ga-xao-sa-ot', name: 'Cơm gà xào sả ớt đậu que', slot: 'LUNCH', minutes: 22,
    pricePerServing: 35_000, calories: 530, status: 'published',
    ingredients: [
      ing('Gạo thơm', 100, 'g', 'PANTRY', 25),
      ing('Ức gà', 150, 'g', 'PROTEIN', 90),
      ing('Đậu que', 120, 'g', 'VEGETABLES', 40),
    ],
  },
  {
    id: 'bun-cha-ha-noi', name: 'Bún chả Hà Nội truyền thống', slot: 'LUNCH', minutes: 28,
    pricePerServing: 38_000, calories: 540, status: 'published',
    ingredients: [
      ing('Bún khô', 110, 'g', 'PANTRY', 40),
      ing('Thịt heo', 140, 'g', 'PROTEIN', 130),
      ing('Đu đủ xanh & rau sống', 1, 'phần', 'VEGETABLES', 5_000),
    ],
  },
  {
    id: 'bo-xao-bong-cai', name: 'Cơm bò xào bông cải xanh', slot: 'LUNCH', minutes: 20,
    pricePerServing: 45_000, calories: 520, status: 'published',
    ingredients: [
      ing('Gạo thơm', 90, 'g', 'PANTRY', 25),
      ing('Thịt bò', 120, 'g', 'PROTEIN', 240),
      ing('Bông cải xanh', 150, 'g', 'VEGETABLES', 60),
    ],
  },
  {
    id: 'dau-hu-nhoi-thit-sot-ca', name: 'Đậu hũ nhồi thịt sốt cà chua', slot: 'LUNCH', minutes: 25,
    pricePerServing: 30_000, calories: 480, status: 'published',
    ingredients: [
      ing('Gạo thơm', 90, 'g', 'PANTRY', 25),
      ing('Đậu hũ trắng', 2, 'miếng', 'PROTEIN', 4_000),
      ing('Thịt heo', 80, 'g', 'PROTEIN', 130),
      ing('Cà chua', 2, 'quả', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'my-quang-ga-trung', name: 'Mì Quảng gà ta trứng luộc', slot: 'LUNCH', minutes: 30,
    pricePerServing: 36_000, calories: 510, status: 'published',
    ingredients: [
      ing('Mì Quảng khô', 110, 'g', 'PANTRY', 45),
      ing('Ức gà', 130, 'g', 'PROTEIN', 90),
      ing('Trứng', 1, 'quả', 'DAIRY', 3_500),
      ing('Rau sống', 1, 'phần', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'suon-xao-chua-ngot', name: 'Cơm sườn non xào chua ngọt', slot: 'LUNCH', minutes: 28,
    pricePerServing: 40_000, calories: 560, status: 'published',
    ingredients: [
      ing('Gạo thơm', 100, 'g', 'PANTRY', 25),
      ing('Sườn non', 140, 'g', 'PROTEIN', 160),
      ing('Ớt chuông & thơm', 100, 'g', 'VEGETABLES', 60),
    ],
  },
  {
    id: 'tom-rim-thit-ba-chi', name: 'Cơm tôm rim thịt & canh bầu', slot: 'LUNCH', minutes: 25,
    pricePerServing: 42_000, calories: 530, status: 'published',
    ingredients: [
      ing('Gạo thơm', 90, 'g', 'PANTRY', 25),
      ing('Tôm tươi', 90, 'g', 'PROTEIN', 250),
      ing('Thịt heo', 60, 'g', 'PROTEIN', 130),
      ing('Bầu non', 150, 'g', 'VEGETABLES', 25),
    ],
  },
  {
    id: 'com-chien-duong-chau', name: 'Cơm chiên trứng tôm đậu Hà Lan', slot: 'LUNCH', minutes: 18,
    pricePerServing: 32_000, calories: 510, status: 'published',
    ingredients: [
      ing('Gạo thơm', 100, 'g', 'PANTRY', 25),
      ing('Trứng', 2, 'quả', 'DAIRY', 3_500),
      ing('Tôm tươi', 60, 'g', 'PROTEIN', 250),
      ing('Cà rốt', 0.5, 'củ', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'ca-thu-sot-ca-chua', name: 'Cơm cá thu sốt cà & rau luộc', slot: 'LUNCH', minutes: 25,
    pricePerServing: 44_000, calories: 520, status: 'published',
    ingredients: [
      ing('Gạo thơm', 90, 'g', 'PANTRY', 25),
      ing('Cá thu cắt lát', 130, 'g', 'PROTEIN', 220),
      ing('Cà chua', 2, 'quả', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'bun-dau-mam-tom-chay', name: 'Bún đậu hũ chiên giòn chả cốm', slot: 'LUNCH', minutes: 20,
    pricePerServing: 35_000, calories: 500, status: 'draft',
    ingredients: [
      ing('Bún khô', 100, 'g', 'PANTRY', 40),
      ing('Đậu hũ trắng', 2, 'miếng', 'PROTEIN', 4_000),
      ing('Chả cốm', 80, 'g', 'PROTEIN', 180),
      ing('Dưa leo', 1, 'quả', 'VEGETABLES', 4_000),
    ],
  },

  // ==================== BỮA TỐI (thêm 13 món -> tổng 14 món) ====================
  {
    id: 'canh-chua-ca-loc', name: 'Canh chua cá lóc & cơm trắng', slot: 'DINNER', minutes: 30,
    pricePerServing: 40_000, calories: 470, status: 'published',
    ingredients: [
      ing('Gạo thơm', 80, 'g', 'PANTRY', 25),
      ing('Cá lóc phi lê', 150, 'g', 'PROTEIN', 150),
      ing('Giá đỗ & bạc hà', 1, 'phần', 'VEGETABLES', 7_000),
    ],
  },
  {
    id: 'com-ca-hoi-ap-chao', name: 'Cá hồi áp chảo măng tây', slot: 'DINNER', minutes: 20,
    pricePerServing: 65_000, calories: 490, status: 'published',
    ingredients: [
      ing('Cá hồi phi lê', 120, 'g', 'PROTEIN', 450),
      ing('Măng tây xanh', 100, 'g', 'VEGETABLES', 90),
      ing('Khoai lang mật', 120, 'g', 'VEGETABLES', 35),
    ],
  },
  {
    id: 'goi-cuon-tom-thit', name: 'Gỏi cuốn tôm thịt sốt đậu phộng', slot: 'DINNER', minutes: 25,
    pricePerServing: 34_000, calories: 410, status: 'published',
    ingredients: [
      ing('Bánh tráng & bún', 1, 'phần', 'PANTRY', 8_000),
      ing('Tôm tươi', 70, 'g', 'PROTEIN', 250),
      ing('Thịt heo', 60, 'g', 'PROTEIN', 130),
      ing('Xà lách', 1, 'phần', 'VEGETABLES', 4_000),
    ],
  },
  {
    id: 'thit-luoc-ca-phao-canh-cua', name: 'Thịt luộc & canh rau đay mồng tơi', slot: 'DINNER', minutes: 25,
    pricePerServing: 35_000, calories: 460, status: 'published',
    ingredients: [
      ing('Gạo thơm', 80, 'g', 'PANTRY', 25),
      ing('Thịt heo', 120, 'g', 'PROTEIN', 130),
      ing('Rau mồng tơi', 1, 'bó', 'VEGETABLES', 8_000),
    ],
  },
  {
    id: 'salad-uc-ga-bo-trung', name: 'Salad ức gà áp chảo bơ trứng', slot: 'DINNER', minutes: 15,
    pricePerServing: 36_000, calories: 390, status: 'published',
    ingredients: [
      ing('Ức gà', 150, 'g', 'PROTEIN', 90),
      ing('Trứng', 1, 'quả', 'DAIRY', 3_500),
      ing('Bơ', 0.5, 'quả', 'VEGETABLES', 15_000),
      ing('Rau bó xôi', 0.5, 'túi', 'VEGETABLES', 20_000),
    ],
  },
  {
    id: 'bo-luc-lac-rau-mam', name: 'Bò lúc lắc khoai tây & salad mầm', slot: 'DINNER', minutes: 22,
    pricePerServing: 48_000, calories: 520, status: 'published',
    ingredients: [
      ing('Thịt bò', 130, 'g', 'PROTEIN', 240),
      ing('Khoai tây', 120, 'g', 'VEGETABLES', 35),
      ing('Rau mầm', 1, 'hộp', 'VEGETABLES', 10_000),
    ],
  },
  {
    id: 'canh-bi-do-thit-bam', name: 'Cơm trứng chiên hành & canh bí đỏ', slot: 'DINNER', minutes: 20,
    pricePerServing: 26_000, calories: 440, status: 'published',
    ingredients: [
      ing('Gạo thơm', 80, 'g', 'PANTRY', 25),
      ing('Trứng', 2, 'quả', 'DAIRY', 3_500),
      ing('Thịt heo', 60, 'g', 'PROTEIN', 130),
      ing('Bí đỏ', 180, 'g', 'VEGETABLES', 25),
    ],
  },
  {
    id: 'muc-xao-dua-ca-chua', name: 'Mực tươi xào dứa cần tây', slot: 'DINNER', minutes: 20,
    pricePerServing: 45_000, calories: 450, status: 'published',
    ingredients: [
      ing('Gạo thơm', 80, 'g', 'PANTRY', 25),
      ing('Mực ống tươi', 150, 'g', 'PROTEIN', 220),
      ing('Dứa & cần tây', 1, 'phần', 'VEGETABLES', 8_000),
    ],
  },
  {
    id: 'mien-tron-han-quoc-viet', name: 'Miến trộn thịt bò rau củ thập cẩm', slot: 'DINNER', minutes: 22,
    pricePerServing: 38_000, calories: 430, status: 'published',
    ingredients: [
      ing('Miến dong', 80, 'g', 'PANTRY', 90),
      ing('Thịt bò', 90, 'g', 'PROTEIN', 240),
      ing('Rau bó xôi', 0.5, 'túi', 'VEGETABLES', 20_000),
      ing('Cà rốt', 0.5, 'củ', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'ca-dieu-hong-hap-gung', name: 'Cá diêu hồng hấp gừng hành cuốn rau', slot: 'DINNER', minutes: 28,
    pricePerServing: 42_000, calories: 430, status: 'published',
    ingredients: [
      ing('Cá diêu hồng', 180, 'g', 'PROTEIN', 140),
      ing('Bún khô', 60, 'g', 'PANTRY', 40),
      ing('Rau sống', 1, 'phần', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'ga-kho-nam-dong-co', name: 'Cơm gạo lứt gà kho nấm đông cô', slot: 'DINNER', minutes: 25,
    pricePerServing: 36_000, calories: 460, status: 'published',
    ingredients: [
      ing('Gạo lứt', 80, 'g', 'PANTRY', 35),
      ing('Ức gà', 150, 'g', 'PROTEIN', 90),
      ing('Nấm hương', 40, 'g', 'VEGETABLES', 200),
    ],
  },
  {
    id: 'dau-hu-sot-nam-chay', name: 'Đậu hũ non sốt nấm kim châm thanh mát', slot: 'DINNER', minutes: 18,
    pricePerServing: 26_000, calories: 360, status: 'published',
    ingredients: [
      ing('Gạo thơm', 80, 'g', 'PANTRY', 25),
      ing('Đậu hũ non', 1, 'hộp', 'PROTEIN', 8_000),
      ing('Nấm kim châm', 1, 'gói', 'VEGETABLES', 12_000),
    ],
  },
  {
    id: 'lau-nam-ga-mini', name: 'Lẩu nấm ức gà thanh ngọt 1 người', slot: 'DINNER', minutes: 25,
    pricePerServing: 46_000, calories: 470, status: 'draft',
    ingredients: [
      ing('Ức gà', 150, 'g', 'PROTEIN', 90),
      ing('Nấm kim châm', 1, 'gói', 'VEGETABLES', 12_000),
      ing('Miến dong', 60, 'g', 'PANTRY', 90),
    ],
  },

  // ==================== BỮA PHỤ (thêm 10 món -> tổng 11 món) ====================
  {
    id: 'sinh-to-bo-sua-tuoi', name: 'Sinh tố bơ sáp ít đường', slot: 'SNACK', minutes: 5,
    pricePerServing: 18_000, calories: 210, status: 'published',
    ingredients: [
      ing('Bơ', 0.5, 'quả', 'VEGETABLES', 15_000),
      ing('Sữa tươi không đường', 1, 'hộp', 'DAIRY', 8_000),
    ],
  },
  {
    id: 'chuoi-hat-dieu', name: 'Chuối chín & hạt điều rang mộc', slot: 'SNACK', minutes: 3,
    pricePerServing: 15_000, calories: 190, status: 'published',
    ingredients: [
      ing('Chuối chín', 2, 'quả', 'VEGETABLES', 2_500),
      ing('Hạt điều rang', 25, 'g', 'PANTRY', 350),
    ],
  },
  {
    id: 'sua-dau-nanh-hat-sen', name: 'Sữa đậu nanh hạt sen ấm', slot: 'SNACK', minutes: 5,
    pricePerServing: 12_000, calories: 150, status: 'published',
    ingredients: [
      ing('Sữa đậu nanh', 1, 'chai', 'DAIRY', 12_000),
    ],
  },
  {
    id: 'tao-xanh-bo-dau-phong', name: 'Táo giòn chấm bơ đậu phộng', slot: 'SNACK', minutes: 5,
    pricePerServing: 16_000, calories: 175, status: 'published',
    ingredients: [
      ing('Táo đỏ', 1, 'quả', 'VEGETABLES', 10_000),
      ing('Bơ đậu phộng', 20, 'g', 'PANTRY', 300),
    ],
  },
  {
    id: 'che-dau-xanh-nha-dam', name: 'Chè đậu xanh nha đam ít ngọt', slot: 'SNACK', minutes: 15,
    pricePerServing: 15_000, calories: 185, status: 'published',
    ingredients: [
      ing('Đậu xanh cà vỏ', 50, 'g', 'PANTRY', 70),
      ing('Nha đam tươi', 80, 'g', 'VEGETABLES', 40),
    ],
  },
  {
    id: 'bap-luoc-sua-tuoi', name: 'Bắp nếp luộc nóng', slot: 'SNACK', minutes: 15,
    pricePerServing: 10_000, calories: 160, status: 'published',
    ingredients: [
      ing('Bắp nếp tươi', 1, 'trái', 'VEGETABLES', 10_000),
    ],
  },
  {
    id: 'nuoc-ep-cam-ca-rot', name: 'Nước ép cam tươi cà rốt', slot: 'SNACK', minutes: 8,
    pricePerServing: 16_000, calories: 130, status: 'published',
    ingredients: [
      ing('Cam sành', 2, 'quả', 'VEGETABLES', 5_000),
      ing('Cà rốt', 1, 'củ', 'VEGETABLES', 3_000),
    ],
  },
  {
    id: 'banh-flan-sua-tuoi', name: 'Bánh flan trứng sữa nhà làm', slot: 'SNACK', minutes: 10,
    pricePerServing: 14_000, calories: 170, status: 'published',
    ingredients: [
      ing('Trứng', 1, 'quả', 'DAIRY', 3_500),
      ing('Sữa tươi không đường', 1, 'hộp', 'DAIRY', 8_000),
    ],
  },
  {
    id: 'oi-hong-muoi-ot', name: 'Ổi hồng nữ hoàng cắt miếng', slot: 'SNACK', minutes: 4,
    pricePerServing: 12_000, calories: 110, status: 'published',
    ingredients: [
      ing('Ổi hồng', 250, 'g', 'VEGETABLES', 40),
    ],
  },
  {
    id: 'yen-mach-ngam-sua-chua', name: 'Yến mạch ngâm sữa chua hạt chia', slot: 'SNACK', minutes: 5,
    pricePerServing: 19_000, calories: 205, status: 'published',
    ingredients: [
      ing('Yến mạch', 40, 'g', 'PANTRY', 80),
      ing('Sữa chua Hy Lạp', 1, 'hũ', 'DAIRY', 12_000),
    ],
  },
];

export const seedPantry = () => [
  { name: 'Gạo thơm', amount: 750, unit: 'g' },
  { name: 'Trứng', amount: 8, unit: 'quả' },
  { name: 'Ức gà', amount: 450, unit: 'g' },
  { name: 'Rau bó xôi', amount: 1, unit: 'túi' },
  { name: 'Cà rốt', amount: 5, unit: 'củ' },
  { name: 'Nước tương', amount: 0.5, unit: 'chai' },
];

export const defaultPreferences = () => ({
  servings: 2,
  goal: 'Ăn uống cân bằng',
  weeklyBudget: WEEKLY_BUDGET,
  tastes: [],
  avoid: [],
});

export const seedIngredients = () => [
  { id: 'uc-ga', name: 'Ức gà phi lê', unit: 'g', group: 'PROTEIN', unitPrice: 90, shelfLifeFridgeDays: 3, shelfLifeFreezerDays: 90 },
  { id: 'thit-heo', name: 'Thịt heo nạc vai', unit: 'g', group: 'PROTEIN', unitPrice: 130, shelfLifeFridgeDays: 3, shelfLifeFreezerDays: 90 },
  { id: 'thit-bo', name: 'Thịt bò thăn mềm', unit: 'g', group: 'PROTEIN', unitPrice: 240, shelfLifeFridgeDays: 3, shelfLifeFreezerDays: 90 },
  { id: 'tom-tuoi', name: 'Tôm sú tươi', unit: 'g', group: 'PROTEIN', unitPrice: 250, shelfLifeFridgeDays: 2, shelfLifeFreezerDays: 60 },
  { id: 'ca-hoi', name: 'Cá hồi phi lê', unit: 'g', group: 'PROTEIN', unitPrice: 450, shelfLifeFridgeDays: 2, shelfLifeFreezerDays: 60 },
  { id: 'ca-loc', name: 'Cá lóc phi lê', unit: 'g', group: 'PROTEIN', unitPrice: 150, shelfLifeFridgeDays: 2, shelfLifeFreezerDays: 60 },
  { id: 'dau-hu', name: 'Đậu hũ trắng', unit: 'miếng', group: 'PROTEIN', unitPrice: 4_000, shelfLifeFridgeDays: 4, shelfLifeFreezerDays: 14 },
  { id: 'trung-ga', name: 'Trứng gà ta', unit: 'quả', group: 'DAIRY', unitPrice: 3_500, shelfLifeFridgeDays: 21, shelfLifeFreezerDays: 0 },
  { id: 'sua-chua', name: 'Sữa chua Hy Lạp', unit: 'hũ', group: 'DAIRY', unitPrice: 12_000, shelfLifeFridgeDays: 14, shelfLifeFreezerDays: 0 },
  { id: 'sua-tuoi', name: 'Sữa tươi không đường', unit: 'hộp', group: 'DAIRY', unitPrice: 8_000, shelfLifeFridgeDays: 30, shelfLifeFreezerDays: 0 },
  { id: 'gao-thom', name: 'Gạo lài thơm', unit: 'g', group: 'PANTRY', unitPrice: 25, shelfLifeFridgeDays: 180, shelfLifeFreezerDays: 365 },
  { id: 'bun-kho', name: 'Bún gạo khô', unit: 'g', group: 'PANTRY', unitPrice: 40, shelfLifeFridgeDays: 180, shelfLifeFreezerDays: 365 },
  { id: 'yen-mach', name: 'Yến mạch cán dẹt', unit: 'g', group: 'PANTRY', unitPrice: 80, shelfLifeFridgeDays: 180, shelfLifeFreezerDays: 365 },
  { id: 'rau-bo-xoi', name: 'Rau bó xôi (cải bina)', unit: 'túi', group: 'VEGETABLES', unitPrice: 20_000, shelfLifeFridgeDays: 4, shelfLifeFreezerDays: 30 },
  { id: 'bong-cai-xanh', name: 'Bông cải xanh Đà Lạt', unit: 'g', group: 'VEGETABLES', unitPrice: 60, shelfLifeFridgeDays: 5, shelfLifeFreezerDays: 30 },
  { id: 'ca-rot', name: 'Cà rốt Đà Lạt', unit: 'củ', group: 'VEGETABLES', unitPrice: 3_000, shelfLifeFridgeDays: 21, shelfLifeFreezerDays: 60 },
  { id: 'bo-sap', name: 'Bơ sáp Đà Lạt', unit: 'quả', group: 'VEGETABLES', unitPrice: 15_000, shelfLifeFridgeDays: 5, shelfLifeFreezerDays: 0 },
];

export const defaultSystemSettings = () => ({
  defaultWeeklyBudget: WEEKLY_BUDGET,
  maxServings: 10,
  warningDays: 2,
  autoDeduplicate: true,
  aiProvider: 'mock',
  maintenanceMode: false,
});

export const seedNotifications = () => [
  {
    id: 'notif-1',
    title: 'Đã đến giờ đi chợ đầu tuần!',
    body: 'Kiểm tra danh sách mua sắm đã tự động khấu trừ nguyên liệu sẵn có trong tủ bếp của bạn.',
    target: 'all',
    sentAt: '2026-11-28T08:00:00.000Z',
    delivered: 12,
  },
  {
    id: 'notif-2',
    title: 'Kho công thức mới: 52 món Việt đa dạng!',
    body: 'MealMate vừa bổ sung hơn 50 món ăn mới cho bữa sáng, trưa, tối và bữa phụ không trùng lặp.',
    target: 'all',
    sentAt: '2026-11-30T17:30:00.000Z',
    delivered: 15,
  },
];
