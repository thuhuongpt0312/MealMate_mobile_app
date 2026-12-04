/**
 * Kho công thức món Việt nấu tại nhà.
 *
 * Mỗi món có VAI TRÒ (`role`) trong bữa ăn, để bộ lên thực đơn ghép thành bữa ăn thật:
 * - ONE_DISH: món một tô/một đĩa ăn no luôn (phở, bún, cơm tấm, bánh mì…)
 * - MAIN: món mặn ăn với cơm (thịt kho, cá kho, gà xào…)
 * - SOUP: canh   · VEG: rau xào/luộc/gỏi   · RICE: cơm trắng (tự thêm khi bữa có món mặn)
 * - SNACK: bữa phụ
 * Bữa trưa/tối = 1 món ONE_DISH, hoặc mâm cơm MAIN + SOUP/VEG + cơm.
 *
 * `ingredients`: [ingredientId, lượng cho 1 phần ăn] theo đơn vị gốc trong catalog.js.
 * Giá/phần, calo, đạm… KHÔNG nhập tay mà tính từ catalog (services/recipeView.js).
 * `tags`: khẩu vị – cay, thanh-dam, chua-ngot, dam-da.
 */

const r = (id, name, role, slots, minutes, tags, ingredients, steps) => ({
  id,
  name,
  role,
  slot: slots[0],
  slots,
  minutes,
  tags,
  ingredients: ingredients.map(([ingredientId, amount]) => ({ ingredientId, amount })),
  steps,
  status: 'published',
});

const B = ['BREAKFAST'];
const BL = ['BREAKFAST', 'LUNCH', 'DINNER'];
const LD = ['LUNCH', 'DINNER'];
const S = ['SNACK'];

export const seedRecipes = () => [
  // ==================== BỮA SÁNG ====================
  r('banh-mi-trung-bo', 'Bánh mì trứng ốp la dưa leo', 'ONE_DISH', B, 10, [], [
    ['banh-mi', 1], ['trung-ga', 2], ['dua-leo', 50], ['nuoc-tuong', 5], ['dau-an', 5], ['tieu', 0.3],
  ], [
    'Làm nóng chảo với dầu ăn, ốp 2 quả trứng lửa vừa đến khi lòng trắng chín, lòng đỏ còn hơi lòng đào.',
    'Nướng lại bánh mì 2–3 phút cho giòn (lò nướng hoặc chảo khô).',
    'Dưa leo rửa sạch, cắt lát dài.',
    'Kẹp trứng, dưa leo vào bánh mì, rưới nước tương và rắc tiêu.',
  ]),
  r('xoi-ga-xe', 'Xôi gà xé hành phi', 'ONE_DISH', B, 40, ['dam-da'], [
    ['gao-nep', 100], ['dui-ga', 80], ['hanh-tim', 10], ['hanh-la', 0.1], ['dau-an', 10], ['nuoc-mam', 5], ['muoi', 1],
  ], [
    'Tối hôm trước ngâm gạo nếp với chút muối (6–8 tiếng), sáng vo lại và để ráo.',
    'Hấp nếp 25–30 phút, giữa chừng xới đều và rưới chút nước cho xôi dẻo.',
    'Luộc đùi gà với chút muối 15–20 phút, vớt ra để nguội rồi xé sợi, trộn với nước mắm.',
    'Phi thơm hành tím với dầu ăn; hành lá cắt nhỏ, chần dầu nóng làm mỡ hành.',
    'Xới xôi ra đĩa, xếp gà xé, rưới mỡ hành và rắc hành phi.',
  ]),
  r('chao-yen-mach-trung', 'Cháo yến mạch thịt bằm trứng', 'ONE_DISH', B, 15, ['thanh-dam'], [
    ['yen-mach', 50], ['thit-heo-xay', 50], ['trung-ga', 1], ['hanh-la', 0.1], ['nuoc-mam', 5], ['tieu', 0.3],
  ], [
    'Ướp thịt bằm với nước mắm, tiêu trong 5 phút.',
    'Đun sôi 400 ml nước, cho thịt bằm vào, dùng đũa đánh tơi cho thịt không vón cục.',
    'Cho yến mạch vào, nấu lửa nhỏ 5–7 phút, khuấy đều đến khi cháo sánh.',
    'Đập trứng vào khuấy nhanh tay, nêm lại vừa ăn, tắt bếp, rắc hành lá và tiêu.',
  ]),
  r('banh-cuon-cha-lua', 'Bánh ướt chả lụa', 'ONE_DISH', B, 15, ['thanh-dam'], [
    ['banh-uot', 200], ['cha-lua', 60], ['gia', 30], ['rau-song', 0.2], ['hanh-tim', 5], ['dau-an', 5],
    ['nuoc-mam', 15], ['duong', 10], ['chanh', 0.25], ['ot', 2],
  ], [
    'Hấp nóng bánh ướt 2–3 phút. Chả lụa cắt lát mỏng.',
    'Chần giá qua nước sôi 30 giây. Rau sống rửa sạch, để ráo.',
    'Phi hành tím với dầu cho vàng giòn.',
    'Pha nước chấm: 1 phần nước mắm, 1 phần đường, 3 phần nước ấm, vắt chanh, thêm ớt.',
    'Xếp bánh, chả, giá, rau ra đĩa, rắc hành phi, ăn kèm nước chấm.',
  ]),
  r('pho-ga-ta', 'Phở gà', 'ONE_DISH', BL, 45, ['thanh-dam'], [
    ['banh-pho', 150], ['uc-ga', 110], ['gung', 5], ['hanh-tay', 30], ['hanh-la', 0.15], ['chanh', 0.25],
    ['nuoc-mam', 10], ['hat-nem', 3], ['muoi', 1],
  ], [
    'Nướng sơ gừng và hành tây trên bếp cho thơm, đập dập.',
    'Cho ức gà, gừng, hành tây vào nồi với 600 ml nước/phần, đun sôi rồi hạ lửa, vớt bọt, nấu 20 phút.',
    'Vớt gà ra ngâm nước lạnh cho thịt săn, xé hoặc thái miếng.',
    'Nêm nước dùng với nước mắm, hạt nêm, muối cho vừa.',
    'Trụng bánh phở qua nước sôi, cho ra tô, xếp gà, hành lá, chan nước dùng thật nóng, ăn kèm chanh.',
  ]),
  r('hu-tieu-nam-vang', 'Hủ tiếu thịt bằm tôm', 'ONE_DISH', BL, 30, [], [
    ['hu-tieu', 90], ['thit-heo-xay', 60], ['tom', 50], ['gia', 30], ['hanh-la', 0.1], ['hanh-tim', 5],
    ['hat-nem', 3], ['nuoc-mam', 5], ['dau-an', 5],
  ], [
    'Ngâm hủ tiếu khô vào nước 10 phút cho mềm.',
    'Tôm bóc vỏ, chừa đuôi; vỏ và đầu tôm đập dập để nấu nước dùng.',
    'Phi hành tím, xào thịt bằm cho săn. Cho 500 ml nước/phần và vỏ tôm, đun 15 phút rồi lọc bỏ vỏ.',
    'Thả tôm vào nước dùng 2 phút cho chín, nêm hạt nêm, nước mắm.',
    'Trụng hủ tiếu và giá, cho ra tô, xếp tôm, thịt, hành lá, chan nước dùng.',
  ]),
  r('khoai-lang-trung-luoc', 'Khoai lang, trứng luộc & sữa', 'ONE_DISH', B, 25, ['thanh-dam'], [
    ['khoai-lang', 200], ['trung-ga', 2], ['sua-tuoi', 1],
  ], [
    'Rửa sạch khoai lang, luộc hoặc hấp 20–25 phút đến khi xiên đũa mềm.',
    'Luộc trứng 9 phút từ lúc nước sôi, ngâm nước lạnh rồi bóc vỏ.',
    'Ăn kèm 1 hộp sữa tươi không đường.',
  ]),
  r('banh-mi-xiu-mai', 'Bánh mì xíu mại sốt cà', 'ONE_DISH', B, 35, ['dam-da'], [
    ['banh-mi', 1], ['thit-heo-xay', 100], ['ca-chua', 80], ['hanh-tim', 10], ['nuoc-mam', 8], ['duong', 5],
    ['tieu', 0.5], ['dau-an', 5],
  ], [
    'Trộn thịt xay với hành tím băm, nước mắm, đường, tiêu; vo thành viên tròn cỡ quả chanh.',
    'Hấp xíu mại 15 phút cho chín.',
    'Phi hành, xào cà chua băm nhỏ đến khi nhừ, thêm chút nước làm sốt.',
    'Cho xíu mại vào sốt, rim 5 phút cho thấm. Ăn kèm bánh mì nướng giòn.',
    'Mẹo: làm gấp đôi rồi cấp đông, sáng chỉ cần hâm nóng.',
  ]),
  r('chao-ga', 'Cháo gà gừng hành', 'ONE_DISH', B, 40, ['thanh-dam'], [
    ['gao', 40], ['uc-ga', 80], ['gung', 5], ['hanh-la', 0.1], ['nuoc-mam', 5], ['tieu', 0.3], ['muoi', 1],
  ], [
    'Vo gạo, rang sơ trên chảo khô cho thơm (giúp cháo nhanh nhừ).',
    'Luộc ức gà với gừng đập dập 15 phút, vớt ra xé sợi; giữ nước luộc.',
    'Nấu gạo với nước luộc gà (khoảng 500 ml/phần) lửa nhỏ 20–25 phút, khuấy thường xuyên.',
    'Cho gà xé vào, nêm nước mắm, muối; múc ra tô, rắc hành lá, tiêu và gừng thái sợi.',
  ]),
  r('yen-mach-ngam-sua-chua', 'Yến mạch ngâm sữa chua chuối', 'ONE_DISH', B, 5, ['thanh-dam'], [
    ['yen-mach', 50], ['sua-chua', 1], ['sua-tuoi', 1], ['chuoi', 1],
  ], [
    'Tối hôm trước: trộn yến mạch với sữa chua và sữa tươi trong hộp có nắp, để ngăn mát qua đêm.',
    'Sáng: cắt chuối lát lên trên, ăn lạnh.',
  ]),

  // ==================== MÓN MỘT TÔ (TRƯA / TỐI) ====================
  r('com-tam-suon-bi', 'Cơm tấm sườn nướng trứng ốp', 'ONE_DISH', LD, 40, ['dam-da'], [
    ['gao', 100], ['thit-heo-nac', 150], ['trung-ga', 1], ['dua-leo', 50], ['ca-chua', 30], ['toi', 5], ['sa', 0.5],
    ['nuoc-mam', 20], ['duong', 15], ['dau-an', 10], ['chanh', 0.25], ['ot', 2],
  ], [
    'Thịt nạc vai (cốt lết) đập mỏng, ướp tỏi, sả băm, 10 ml nước mắm, 8 g đường, dầu ăn ít nhất 20 phút.',
    'Nấu cơm.',
    'Nướng thịt bằng nồi chiên không dầu 200°C khoảng 15 phút, lật mặt giữa chừng (hoặc áp chảo).',
    'Ốp la trứng. Dưa leo, cà chua cắt lát.',
    'Pha nước mắm chua ngọt với phần nước mắm, đường còn lại, nước ấm, chanh, ớt; rưới lên cơm.',
  ]),
  r('bun-thit-nuong', 'Bún thịt nướng', 'ONE_DISH', LD, 40, ['chua-ngot'], [
    ['bun-tuoi', 150], ['thit-heo-nac', 120], ['rau-song', 0.3], ['dua-leo', 50], ['dau-phong', 10], ['sa', 1],
    ['toi', 5], ['nuoc-mam', 20], ['duong', 15], ['dau-an', 5], ['chanh', 0.25], ['ot', 2],
  ], [
    'Thịt thái lát mỏng, ướp sả, tỏi băm, 10 ml nước mắm, 8 g đường, dầu ăn 20 phút.',
    'Nướng thịt (nồi chiên không dầu 200°C, 12–15 phút) hoặc áp chảo đến khi xém cạnh.',
    'Rang đậu phộng, giã dập. Rau sống, dưa leo rửa sạch, cắt nhỏ.',
    'Pha nước mắm chua ngọt: nước mắm, đường, nước ấm, chanh, tỏi ớt băm.',
    'Cho bún, rau, thịt ra tô, rắc đậu phộng, chan nước mắm.',
  ]),
  r('bun-cha-ha-noi', 'Bún chả', 'ONE_DISH', LD, 45, ['chua-ngot', 'dam-da'], [
    ['bun-tuoi', 150], ['thit-heo-xay', 80], ['thit-ba-chi', 60], ['rau-song', 0.3], ['ca-rot', 30],
    ['hanh-tim', 10], ['toi', 5], ['nuoc-mam', 20], ['duong', 15], ['chanh', 0.25], ['ot', 2], ['tieu', 0.5],
  ], [
    'Ướp thịt xay và ba chỉ thái mỏng với hành tím băm, nước mắm, đường, tiêu 30 phút.',
    'Thịt xay nặn thành miếng chả dẹt. Nướng chả và ba chỉ đến khi vàng xém.',
    'Cà rốt thái lát mỏng, ngâm vào nước mắm pha (nước mắm, đường, nước ấm, chanh, tỏi ớt).',
    'Thả chả nướng vào bát nước chấm ấm, ăn kèm bún và rau sống.',
  ]),
  r('com-chien-duong-chau', 'Cơm chiên trứng tôm rau củ', 'ONE_DISH', LD, 25, [], [
    ['gao', 100], ['trung-ga', 1], ['tom', 40], ['ca-rot', 30], ['dau-que', 30], ['hanh-la', 0.1],
    ['nuoc-tuong', 10], ['dau-an', 15], ['tieu', 0.3],
  ], [
    'Dùng cơm nguội (nấu từ hôm trước hoặc để nguội ít nhất 1 tiếng) để hạt cơm tơi.',
    'Tôm bóc vỏ cắt hạt lựu; cà rốt, đậu que thái hạt lựu, chần sơ.',
    'Phi dầu nóng, xào tôm chín thì cho rau củ vào đảo 2 phút.',
    'Cho cơm vào đảo đều lửa lớn, đập trứng vào khuấy nhanh, nêm nước tương, tiêu.',
    'Tắt bếp, rắc hành lá.',
  ]),
  r('nui-xao-bo-rau-cu', 'Nui xào bò rau củ', 'ONE_DISH', LD, 25, [], [
    ['nui', 100], ['thit-bo', 80], ['ca-rot', 40], ['bong-cai', 60], ['hanh-tay', 30], ['toi', 5],
    ['dau-hao', 10], ['dau-an', 10], ['tieu', 0.3],
  ], [
    'Luộc nui theo hướng dẫn trên gói (8–10 phút), xả nước lạnh, trộn chút dầu cho không dính.',
    'Bò thái mỏng, ướp tỏi, dầu hào, tiêu 10 phút. Rau củ cắt miếng vừa ăn.',
    'Xào bò lửa lớn vừa tái thì múc ra. Xào rau củ 3 phút.',
    'Cho nui và bò vào đảo chung 1–2 phút, nêm lại vừa ăn.',
  ]),
  r('mien-ga-mang-non', 'Miến gà nấm', 'ONE_DISH', LD, 40, ['thanh-dam'], [
    ['mien', 60], ['dui-ga', 130], ['nam-rom', 50], ['hanh-tim', 5], ['hanh-la', 0.15], ['gung', 3],
    ['nuoc-mam', 10], ['hat-nem', 3],
  ], [
    'Ngâm miến nước ấm 10 phút cho mềm, để ráo.',
    'Luộc đùi gà với gừng, hành tím nướng 20 phút, vớt gà ra xé thịt; lọc nước dùng.',
    'Cho nấm rơm vào nước dùng nấu 3 phút, nêm nước mắm, hạt nêm.',
    'Trụng miến, cho ra tô, xếp gà, nấm, hành lá, chan nước dùng.',
  ]),
  r('bun-moc-suon-non', 'Bún sườn non cà chua', 'ONE_DISH', LD, 60, ['chua-ngot'], [
    ['bun-tuoi', 150], ['suon-non', 120], ['ca-chua', 80], ['hanh-tim', 5], ['hanh-la', 0.1], ['rau-song', 0.2],
    ['nuoc-mam', 10], ['hat-nem', 3], ['dau-an', 5],
  ], [
    'Sườn chặt miếng, chần qua nước sôi 2 phút rồi rửa sạch.',
    'Hầm sườn với 500 ml nước/phần lửa nhỏ 40 phút đến khi mềm.',
    'Phi hành tím, xào cà chua múi cau cho mềm rồi đổ vào nồi sườn.',
    'Nêm nước mắm, hạt nêm. Chan nước dùng lên bún, thêm hành lá, ăn kèm rau sống.',
  ]),
  r('com-ga-gung', 'Cơm gà luộc gừng', 'ONE_DISH', LD, 40, ['thanh-dam'], [
    ['gao', 100], ['dui-ga', 160], ['gung', 10], ['hanh-la', 0.1], ['dua-leo', 50],
    ['nuoc-tuong', 10], ['duong', 5], ['muoi', 1],
  ], [
    'Luộc đùi gà với gừng đập dập, chút muối 20–25 phút; ngâm gà vào nước lạnh cho da giòn.',
    'Nấu cơm bằng nước luộc gà thay nước lã để cơm thơm.',
    'Làm nước chấm: gừng băm, nước tương, đường, chút nước luộc gà.',
    'Chặt gà, xếp với cơm và dưa leo, rưới mỡ hành lá.',
  ]),
  r('com-ca-hoi-ap-chao', 'Cơm cá hồi áp chảo bông cải', 'ONE_DISH', LD, 25, [], [
    ['gao', 90], ['ca-hoi', 120], ['bong-cai', 100], ['toi', 5], ['chanh', 0.25], ['dau-an', 5],
    ['muoi', 1], ['tieu', 0.3],
  ], [
    'Thấm khô cá hồi, ướp muối, tiêu 10 phút.',
    'Áp chảo cá mặt da xuống trước, lửa vừa 4 phút, lật mặt thêm 2–3 phút.',
    'Luộc bông cải 3 phút, xào nhanh với tỏi.',
    'Ăn cùng cơm nóng, vắt chanh lên cá.',
  ]),
  r('bun-dau-mam-tom-chay', 'Bún đậu hũ chiên rau sống', 'ONE_DISH', LD, 20, [], [
    ['bun-tuoi', 150], ['dau-hu', 1.5], ['rau-song', 0.3], ['dua-leo', 50], ['dau-an', 15],
    ['nuoc-tuong', 15], ['chanh', 0.25], ['ot', 2], ['duong', 5],
  ], [
    'Đậu hũ cắt miếng vuông, thấm khô, chiên vàng giòn các mặt.',
    'Rau sống, dưa leo rửa sạch để ráo.',
    'Pha nước chấm: nước tương, chanh, đường, ớt băm.',
    'Xếp bún, đậu, rau ra mẹt/đĩa, chấm nước tương.',
  ]),
  r('bun-bo-hue-sang', 'Bún bò Huế', 'ONE_DISH', LD, 60, ['cay', 'dam-da'], [
    ['bun-tuoi', 180], ['thit-bo', 80], ['sa', 2], ['ot', 3], ['hanh-tay', 30], ['hanh-tim', 5],
    ['rau-song', 0.3], ['chanh', 0.25], ['nuoc-mam', 15], ['duong', 5], ['hat-nem', 3], ['dau-an', 5],
  ], [
    'Sả đập dập, cột lại; nấu với 600 ml nước/phần và hành tây 20 phút cho thơm.',
    'Phi hành tím, ớt băm với dầu làm sa tế, cho một nửa vào nồi nước dùng.',
    'Bò thái lát mỏng, nhúng vào nồi khi ăn (hoặc luộc chín khối rồi thái).',
    'Nêm nước mắm, đường, hạt nêm cho đậm vị.',
    'Trụng bún, xếp bò, chan nước dùng, thêm sa tế, ăn kèm rau sống, chanh.',
  ]),

  // ==================== MÓN MẶN (ĂN VỚI CƠM) ====================
  r('thit-kho-trung-nuoc-dua', 'Thịt kho trứng nước dừa', 'MAIN', LD, 60, ['dam-da'], [
    ['thit-ba-chi', 110], ['trung-ga', 1], ['nuoc-dua', 150], ['hanh-tim', 5], ['toi', 3],
    ['nuoc-mam', 15], ['duong', 5],
  ], [
    'Thịt cắt miếng vuông 3 cm, ướp hành tỏi băm, nước mắm, đường 30 phút.',
    'Luộc trứng 9 phút, bóc vỏ.',
    'Thắng đường thành màu cánh gián, cho thịt vào đảo săn mặt.',
    'Đổ nước dừa ngập thịt, đun sôi vớt bọt, hạ lửa liu riu 40 phút.',
    'Cho trứng vào kho thêm 10 phút cho thấm. Món này để được 2–3 ngày.',
  ]),
  r('ca-basa-kho-to', 'Cá basa kho tộ', 'MAIN', LD, 30, ['dam-da', 'cay'], [
    ['ca-basa', 150], ['hanh-tim', 5], ['toi', 3], ['ot', 2], ['nuoc-mam', 15], ['duong', 10],
    ['tieu', 0.5], ['dau-an', 5],
  ], [
    'Cá basa cắt khúc, rửa với nước muối pha loãng cho hết nhớt.',
    'Ướp cá với hành tỏi băm, nước mắm, đường, tiêu 15 phút.',
    'Phi thơm hành tỏi, xếp cá vào nồi đất (hoặc nồi dày), rưới nước ướp và 100 ml nước.',
    'Kho lửa nhỏ 15–20 phút đến khi nước sệt, rắc tiêu và ớt.',
  ]),
  r('ga-xao-sa-ot', 'Gà xào sả ớt', 'MAIN', LD, 25, ['cay', 'dam-da'], [
    ['uc-ga', 130], ['sa', 2], ['ot', 3], ['toi', 5], ['nuoc-mam', 10], ['duong', 5], ['dau-an', 10],
  ], [
    'Ức gà thái miếng vừa ăn, ướp nước mắm, đường, một nửa sả băm 15 phút.',
    'Phi thơm tỏi và phần sả còn lại đến khi vàng.',
    'Cho gà vào xào lửa lớn 5–7 phút đến khi săn và hơi xém cạnh.',
    'Thêm ớt băm, đảo đều, nêm lại vừa ăn.',
  ]),
  r('suon-xao-chua-ngot', 'Sườn xào chua ngọt', 'MAIN', LD, 40, ['chua-ngot'], [
    ['suon-non', 150], ['ca-chua', 50], ['thom', 0.1], ['hanh-tay', 30], ['toi', 5],
    ['nuoc-mam', 10], ['duong', 15], ['dau-an', 10],
  ], [
    'Sườn chặt miếng nhỏ, chần nước sôi, để ráo rồi ướp nước mắm, tỏi 15 phút.',
    'Chiên sườn vàng các mặt.',
    'Xào cà chua, thơm cắt nhỏ với đường thành sốt sánh.',
    'Cho sườn và hành tây vào đảo đều, rim 10 phút cho sốt bám.',
  ]),
  r('tom-rim-thit-ba-chi', 'Tôm rim thịt ba chỉ', 'MAIN', LD, 25, ['dam-da'], [
    ['tom', 80], ['thit-ba-chi', 60], ['hanh-tim', 5], ['toi', 3], ['nuoc-mam', 10], ['duong', 10], ['tieu', 0.5],
  ], [
    'Tôm cắt râu, để nguyên vỏ (hoặc bóc vỏ). Ba chỉ thái mỏng.',
    'Thắng đường, cho ba chỉ vào xào cho ra mỡ.',
    'Cho tôm, hành tỏi, nước mắm vào rim lửa vừa 10 phút đến khi tôm đỏ, nước sệt.',
    'Rắc tiêu, tắt bếp.',
  ]),
  r('ca-thu-sot-ca-chua', 'Cá thu sốt cà chua', 'MAIN', LD, 25, ['chua-ngot'], [
    ['ca-thu', 120], ['ca-chua', 120], ['hanh-tim', 5], ['hanh-la', 0.1], ['nuoc-mam', 10], ['duong', 5],
    ['dau-an', 15],
  ], [
    'Cá thu rửa sạch, thấm khô, chiên vàng hai mặt.',
    'Phi hành tím, xào cà chua băm nhỏ với nước mắm, đường đến khi nhừ thành sốt.',
    'Cho cá vào sốt, rim lửa nhỏ 5–7 phút, rưới sốt lên mặt cá.',
    'Rắc hành lá.',
  ]),
  r('ca-dieu-hong-hap-gung', 'Cá điêu hồng hấp gừng hành', 'MAIN', LD, 30, ['thanh-dam'], [
    ['ca-dieu-hong', 200], ['gung', 15], ['hanh-la', 0.2], ['nuoc-tuong', 10], ['dau-an', 5], ['muoi', 1],
  ], [
    'Cá làm sạch, khứa vài đường trên thân, xát chút muối.',
    'Lót gừng thái sợi dưới đĩa, đặt cá lên, rải thêm gừng trên mặt.',
    'Hấp cách thủy 15–20 phút (tùy độ dày).',
    'Rải hành lá, rưới dầu nóng và nước tương lên cá.',
  ]),
  r('dau-hu-nhoi-thit-sot-ca', 'Đậu hũ nhồi thịt sốt cà', 'MAIN', LD, 35, ['dam-da'], [
    ['dau-hu', 1.5], ['thit-heo-xay', 60], ['ca-chua', 80], ['hanh-la', 0.1], ['nuoc-mam', 10], ['duong', 5],
    ['tieu', 0.3], ['dau-an', 15],
  ], [
    'Trộn thịt xay với hành lá, nước mắm, tiêu.',
    'Đậu cắt miếng vuông, khoét một đường giữa, nhồi thịt vào.',
    'Chiên đậu vàng các mặt.',
    'Xào cà chua thành sốt, cho đậu vào rim 10 phút đến khi thịt chín và sốt thấm.',
  ]),
  r('dau-hu-sot-nam-chay', 'Đậu hũ sốt nấm rơm', 'MAIN', LD, 20, ['thanh-dam'], [
    ['dau-hu', 1.5], ['nam-rom', 80], ['hanh-la', 0.1], ['nuoc-tuong', 15], ['duong', 3], ['dau-an', 10],
  ], [
    'Đậu cắt miếng, chiên sơ cho vàng mặt.',
    'Nấm rơm cắt đôi, rửa nước muối, để ráo.',
    'Xào nấm 2 phút, cho đậu, nước tương, đường và 50 ml nước vào om 5 phút.',
    'Rắc hành lá.',
  ]),
  r('ga-kho-nam-dong-co', 'Gà kho gừng', 'MAIN', LD, 35, ['dam-da'], [
    ['dui-ga', 170], ['gung', 15], ['hanh-tim', 5], ['nuoc-mam', 15], ['duong', 10], ['tieu', 0.5], ['dau-an', 5],
  ], [
    'Đùi gà chặt miếng vừa ăn, ướp nước mắm, đường, hành tím 20 phút.',
    'Phi gừng thái sợi cho thơm, cho gà vào đảo săn.',
    'Thêm 100 ml nước, kho lửa nhỏ 20 phút đến khi nước sệt, bóng.',
    'Rắc tiêu.',
  ]),
  r('muc-xao-dua-ca-chua', 'Mực xào thơm cà chua', 'MAIN', LD, 25, ['chua-ngot'], [
    ['muc', 120], ['thom', 0.1], ['ca-chua', 60], ['hanh-tay', 30], ['toi', 5], ['nuoc-mam', 10], ['dau-an', 10],
  ], [
    'Mực làm sạch, khứa vảy rồng, cắt miếng; chần nhanh qua nước sôi có gừng.',
    'Phi tỏi, xào cà chua và thơm 3 phút.',
    'Cho mực, hành tây vào xào lửa lớn 2 phút (xào lâu mực sẽ dai).',
    'Nêm nước mắm, tắt bếp.',
  ]),
  r('bo-xao-bong-cai', 'Bò xào bông cải', 'MAIN', LD, 20, [], [
    ['thit-bo', 100], ['bong-cai', 150], ['toi', 5], ['dau-hao', 10], ['dau-an', 10], ['tieu', 0.3],
  ], [
    'Bò thái mỏng ngược thớ, ướp tỏi, dầu hào, tiêu, 1 thìa dầu ăn 10 phút.',
    'Bông cải cắt nhánh, chần 1 phút.',
    'Xào bò lửa thật lớn 1 phút, múc ra.',
    'Xào bông cải 2 phút, cho bò vào đảo nhanh, nêm vừa ăn.',
  ]),
  r('bo-luc-lac-rau-mam', 'Bò lúc lắc', 'MAIN', LD, 20, ['dam-da'], [
    ['thit-bo', 130], ['hanh-tay', 50], ['ca-chua', 50], ['dua-leo', 50], ['toi', 5], ['dau-hao', 10],
    ['nuoc-tuong', 5], ['dau-an', 10], ['tieu', 0.5],
  ], [
    'Bò cắt khối vuông 2 cm, ướp tỏi, dầu hào, nước tương, tiêu 15 phút.',
    'Hành tây cắt múi cau. Cà chua, dưa leo cắt lát xếp đĩa.',
    'Chảo thật nóng, cho bò vào lắc chảo 2–3 phút cho xém mặt ngoài.',
    'Thêm hành tây đảo 30 giây, đổ ra đĩa rau.',
  ]),
  r('thit-luoc-ca-phao-canh-cua', 'Thịt luộc chấm mắm tỏi', 'MAIN', LD, 30, ['thanh-dam'], [
    ['thit-ba-chi', 120], ['dua-leo', 50], ['rau-song', 0.2], ['toi', 3], ['ot', 2], ['chanh', 0.25],
    ['nuoc-mam', 15], ['duong', 8], ['muoi', 1],
  ], [
    'Thịt rửa sạch, luộc với chút muối 20–25 phút (xiên que không còn nước hồng).',
    'Vớt ra ngâm nước lạnh 2 phút cho thịt trắng, thái mỏng.',
    'Pha nước mắm tỏi ớt chanh đường.',
    'Ăn kèm dưa leo, rau sống.',
  ]),
  r('trung-chien-thit', 'Trứng chiên thịt bằm hành lá', 'MAIN', LD, 15, [], [
    ['trung-ga', 2], ['thit-heo-xay', 40], ['hanh-la', 0.1], ['nuoc-mam', 5], ['tieu', 0.3], ['dau-an', 15],
  ], [
    'Đánh tan trứng với thịt bằm, hành lá cắt nhỏ, nước mắm, tiêu.',
    'Chảo nóng dầu, đổ trứng vào, để lửa vừa nhỏ cho thịt chín.',
    'Khi mặt dưới vàng, lật trứng chiên thêm 2–3 phút.',
  ]),
  r('thit-rim-tieu', 'Thịt nạc rim tiêu', 'MAIN', LD, 25, ['dam-da', 'cay'], [
    ['thit-heo-nac', 120], ['hanh-tim', 5], ['nuoc-mam', 15], ['duong', 10], ['tieu', 1], ['dau-an', 5],
  ], [
    'Thịt thái miếng mỏng, ướp nước mắm, đường, hành tím 15 phút.',
    'Phi hành, cho thịt vào đảo săn.',
    'Thêm 50 ml nước, rim lửa nhỏ đến khi nước sệt lại, thịt bóng.',
    'Rắc nhiều tiêu, đảo đều.',
  ]),
  r('dau-hu-chien-sa-ot', 'Đậu hũ chiên sả ớt', 'MAIN', LD, 20, ['cay'], [
    ['dau-hu', 2], ['sa', 2], ['ot', 3], ['toi', 3], ['nuoc-mam', 5], ['duong', 3], ['dau-an', 20],
  ], [
    'Đậu cắt miếng vừa ăn, thấm khô, chiên vàng giòn các mặt rồi vớt ra.',
    'Sả băm thật nhỏ, phi với tỏi trong chút dầu đến khi vàng thơm.',
    'Cho ớt băm, nước mắm, đường vào đảo nhanh rồi cho đậu vào lăn đều.',
  ]),
  r('muc-xao-sa-te', 'Mực xào sa tế hành tây', 'MAIN', LD, 20, ['cay', 'dam-da'], [
    ['muc', 120], ['hanh-tay', 50], ['ot', 3], ['sa', 1], ['toi', 5], ['nuoc-mam', 8], ['duong', 3], ['dau-an', 15],
  ], [
    'Mực làm sạch, cắt khoanh, chần nhanh qua nước sôi.',
    'Làm sa tế: phi sả, tỏi, ớt băm với dầu lửa nhỏ đến khi dậy mùi.',
    'Cho mực và hành tây vào xào lửa lớn 2 phút, nêm nước mắm, đường.',
  ]),
  r('ga-kho-sa-ot', 'Gà kho sả ớt', 'MAIN', LD, 35, ['cay', 'dam-da'], [
    ['dui-ga', 160], ['sa', 2], ['ot', 3], ['hanh-tim', 5], ['nuoc-mam', 15], ['duong', 8], ['dau-an', 5],
  ], [
    'Gà chặt miếng, ướp sả băm, hành tím, nước mắm, đường 20 phút.',
    'Phi phần sả còn lại, cho gà vào đảo săn.',
    'Thêm 100 ml nước và ớt, kho lửa nhỏ 20 phút đến khi nước sệt.',
  ]),
  r('dau-hu-sot-ca-chua', 'Đậu hũ sốt cà chua', 'MAIN', LD, 20, ['chua-ngot'], [
    ['dau-hu', 2], ['ca-chua', 100], ['hanh-la', 0.1], ['nuoc-mam', 8], ['duong', 3], ['dau-an', 15],
  ], [
    'Đậu cắt miếng, chiên vàng các mặt.',
    'Xào cà chua băm nhỏ với chút dầu, nước mắm, đường đến khi sệt.',
    'Cho đậu vào, rim 5 phút cho thấm, rắc hành lá.',
  ]),

  // ==================== CANH ====================
  r('canh-chua-ca-loc', 'Canh chua cá lóc', 'SOUP', LD, 35, ['chua-ngot'], [
    ['ca-loc', 100], ['thom', 0.08], ['ca-chua', 50], ['gia', 40], ['rau-song', 0.1], ['me', 10], ['ot', 1],
    ['nuoc-mam', 10], ['duong', 10],
  ], [
    'Cá lóc cắt khúc, ướp chút nước mắm. Me ngâm nước ấm, dầm lấy nước cốt.',
    'Đun sôi 350 ml nước/phần với nước me, cho thơm và cà chua vào.',
    'Thả cá vào nấu 7–8 phút, vớt bọt.',
    'Nêm nước mắm, đường cho vị chua ngọt hài hòa; cho giá vào là tắt bếp, thêm rau thơm, ớt.',
  ]),
  r('canh-bi-do-thit-bam', 'Canh bí đỏ thịt bằm', 'SOUP', LD, 20, ['thanh-dam'], [
    ['bi-do', 150], ['thit-heo-xay', 40], ['hanh-la', 0.1], ['hat-nem', 3], ['nuoc-mam', 5],
  ], [
    'Bí đỏ gọt vỏ, cắt miếng vừa ăn.',
    'Xào sơ thịt bằm, cho 350 ml nước/phần vào đun sôi.',
    'Thả bí đỏ vào nấu 10–12 phút đến khi bí mềm.',
    'Nêm hạt nêm, nước mắm, rắc hành lá.',
  ]),
  r('canh-rau-ngot-thit-bam', 'Canh rau ngót thịt bằm', 'SOUP', LD, 15, ['thanh-dam'], [
    ['rau-ngot', 0.4], ['thit-heo-xay', 40], ['hanh-tim', 3], ['hat-nem', 2], ['nuoc-mam', 5],
  ], [
    'Rau ngót tuốt lá, rửa sạch, vò nhẹ cho canh ngọt.',
    'Phi hành, xào thịt bằm cho săn, đổ 350 ml nước/phần đun sôi.',
    'Cho rau ngót vào nấu 3–4 phút (không đậy nắp để rau giữ màu).',
    'Nêm hạt nêm, nước mắm.',
  ]),
  r('canh-cai-xanh-tom', 'Canh cải xanh tôm gừng', 'SOUP', LD, 15, ['thanh-dam'], [
    ['cai-xanh', 0.35], ['tom', 30], ['gung', 3], ['hat-nem', 2], ['nuoc-mam', 5],
  ], [
    'Tôm bóc vỏ, băm dập. Cải xanh cắt khúc.',
    'Xào tôm với gừng đập dập, đổ 350 ml nước/phần đun sôi.',
    'Cho cải vào nấu 3 phút, nêm hạt nêm, nước mắm.',
  ]),
  r('canh-ca-chua-trung', 'Canh cà chua trứng', 'SOUP', LD, 10, ['chua-ngot'], [
    ['ca-chua', 100], ['trung-ga', 1], ['hanh-la', 0.1], ['nuoc-mam', 5], ['dau-an', 5],
  ], [
    'Cà chua cắt múi cau, xào với chút dầu cho mềm.',
    'Đổ 350 ml nước/phần, đun sôi.',
    'Đánh tan trứng, rót từ từ vào nồi theo vòng tròn, khuấy nhẹ để trứng nở thành vân.',
    'Nêm nước mắm, rắc hành lá.',
  ]),
  r('canh-kho-qua-nhoi-thit', 'Canh khổ qua nhồi thịt', 'SOUP', LD, 40, ['thanh-dam'], [
    ['kho-qua', 150], ['thit-heo-xay', 60], ['hanh-la', 0.1], ['nuoc-mam', 5], ['hat-nem', 2], ['tieu', 0.3],
  ], [
    'Khổ qua cắt khúc 4 cm, bỏ ruột.',
    'Trộn thịt xay với hành lá, nước mắm, tiêu; nhồi chặt vào khổ qua.',
    'Đun sôi 350 ml nước/phần, thả khổ qua vào nấu lửa nhỏ 25 phút cho mềm.',
    'Nêm hạt nêm vừa ăn.',
  ]),
  r('canh-bau-tom', 'Canh bầu nấu tôm', 'SOUP', LD, 20, ['thanh-dam'], [
    ['bau', 200], ['tom', 30], ['hanh-la', 0.1], ['nuoc-mam', 5], ['hat-nem', 2],
  ], [
    'Bầu gọt vỏ, thái sợi hoặc miếng mỏng. Tôm bóc vỏ, băm dập.',
    'Xào tôm cho dậy mùi, đổ 350 ml nước/phần đun sôi.',
    'Cho bầu vào nấu 5–7 phút đến khi trong.',
    'Nêm nước mắm, hạt nêm, rắc hành lá.',
  ]),
  r('canh-rong-bien-dau-hu', 'Canh rong biển đậu hũ', 'SOUP', LD, 10, ['thanh-dam'], [
    ['rong-bien', 5], ['dau-hu', 0.5], ['hanh-la', 0.1], ['hat-nem', 2], ['nuoc-tuong', 5],
  ], [
    'Ngâm rong biển 5 phút cho nở, rửa sạch. Đậu cắt hạt lựu.',
    'Đun sôi 350 ml nước/phần, cho đậu và rong biển vào nấu 3 phút.',
    'Nêm hạt nêm, nước tương, rắc hành lá.',
  ]),
  r('canh-suon-su-su-ca-rot', 'Canh sườn su su cà rốt', 'SOUP', LD, 45, ['thanh-dam'], [
    ['suon-non', 50], ['su-su', 100], ['ca-rot', 50], ['hat-nem', 3], ['nuoc-mam', 5],
  ], [
    'Sườn chặt nhỏ, chần nước sôi rồi hầm với 400 ml nước/phần 30 phút.',
    'Su su, cà rốt gọt vỏ, cắt miếng.',
    'Cho rau củ vào nồi nấu 10 phút đến khi mềm.',
    'Nêm hạt nêm, nước mắm.',
  ]),

  // ==================== RAU ====================
  r('rau-muong-xao-toi', 'Rau muống xào tỏi', 'VEG', LD, 10, [], [
    ['rau-muong', 0.5], ['toi', 8], ['dau-an', 10], ['hat-nem', 2],
  ], [
    'Rau muống nhặt lấy ngọn và cọng non, rửa sạch, để ráo.',
    'Chần rau 30 giây trong nước sôi có chút muối, vớt ra ngâm nước lạnh (giúp rau xanh giòn).',
    'Phi thơm tỏi, cho rau vào xào lửa lớn 1–2 phút, nêm hạt nêm.',
  ]),
  r('cai-ngot-xao-nam', 'Cải ngọt xào nấm kim châm', 'VEG', LD, 10, ['thanh-dam'], [
    ['cai-ngot', 0.4], ['nam-kim-cham', 0.3], ['toi', 5], ['dau-hao', 5], ['dau-an', 10],
  ], [
    'Cải ngọt cắt khúc; nấm kim châm cắt gốc, tách sợi.',
    'Phi tỏi, xào cải lửa lớn 2 phút.',
    'Cho nấm và dầu hào vào đảo thêm 1 phút.',
  ]),
  r('bap-cai-xao-ca-chua', 'Bắp cải xào cà chua', 'VEG', LD, 12, [], [
    ['bap-cai', 150], ['ca-chua', 50], ['toi', 5], ['nuoc-mam', 5], ['dau-an', 10],
  ], [
    'Bắp cải thái miếng vừa, cà chua cắt múi cau.',
    'Phi tỏi, xào cà chua cho mềm.',
    'Cho bắp cải vào xào lửa lớn 3–4 phút, nêm nước mắm.',
  ]),
  r('dau-que-xao-toi', 'Đậu que xào tỏi', 'VEG', LD, 10, [], [
    ['dau-que', 120], ['toi', 5], ['dau-an', 10], ['hat-nem', 2],
  ], [
    'Đậu que tước xơ, cắt khúc, chần 2 phút.',
    'Phi tỏi, xào đậu lửa lớn 2 phút, nêm hạt nêm.',
  ]),
  r('su-su-xao-ca-rot', 'Su su xào cà rốt', 'VEG', LD, 12, ['thanh-dam'], [
    ['su-su', 120], ['ca-rot', 50], ['toi', 5], ['dau-an', 10], ['hat-nem', 2],
  ], [
    'Su su, cà rốt gọt vỏ, thái sợi hoặc lát mỏng.',
    'Phi tỏi, xào cà rốt trước 2 phút, sau đó cho su su vào.',
    'Thêm 2 thìa nước, xào đến khi rau vừa chín, nêm hạt nêm.',
  ]),
  r('bong-cai-luoc', 'Bông cải xanh luộc', 'VEG', LD, 10, ['thanh-dam'], [
    ['bong-cai', 150], ['nuoc-mam', 5], ['muoi', 1],
  ], [
    'Bông cải cắt nhánh nhỏ, ngâm nước muối 5 phút rồi rửa lại.',
    'Luộc trong nước sôi có chút muối 3 phút, vớt ra ngay để giữ màu xanh.',
    'Chấm nước mắm (hoặc nước luộc thịt nếu có).',
  ]),
  r('gia-xao-hanh', 'Giá xào hành lá', 'VEG', LD, 8, [], [
    ['gia', 120], ['hanh-la', 0.1], ['dau-an', 8], ['hat-nem', 2],
  ], [
    'Giá rửa sạch, nhặt rễ, để thật ráo.',
    'Chảo thật nóng, xào giá lửa lớn 1 phút, cho hành lá, nêm hạt nêm rồi tắt bếp ngay.',
  ]),
  r('goi-dua-leo-ca-rot', 'Gỏi dưa leo cà rốt', 'VEG', LD, 15, ['chua-ngot'], [
    ['dua-leo', 100], ['ca-rot', 50], ['dau-phong', 10], ['toi', 3], ['ot', 1], ['chanh', 0.25],
    ['nuoc-mam', 10], ['duong', 10],
  ], [
    'Dưa leo, cà rốt thái sợi; bóp cà rốt với chút muối rồi vắt ráo.',
    'Rang đậu phộng, giã dập.',
    'Pha nước trộn: nước mắm, đường, chanh, tỏi ớt băm.',
    'Trộn rau với nước trộn, để 5 phút cho thấm, rắc đậu phộng.',
  ]),

  // ==================== CƠM TRẮNG (tự thêm vào mâm cơm) ====================
  r('com-trang', 'Cơm trắng', 'RICE', LD, 30, [], [['gao', 100]], [
    'Vo gạo 2 lần, đong nước theo tỉ lệ khoảng 1 gạo : 1,2 nước.',
    'Nấu bằng nồi cơm điện khoảng 25–30 phút, ủ thêm 10 phút trước khi xới.',
  ]),

  // ==================== BỮA PHỤ ====================
  r('sua-chua-trai-cay', 'Sữa chua chuối', 'SNACK', S, 3, ['thanh-dam'], [['sua-chua', 1], ['chuoi', 1]], [
    'Cắt chuối lát, trộn với sữa chua.',
  ]),
  r('oi-hong-muoi-ot', 'Ổi chấm muối ớt', 'SNACK', S, 3, ['cay'], [['oi', 1], ['muoi', 1], ['ot', 1]], [
    'Ổi rửa sạch, cắt miếng. Giã muối với ớt để chấm.',
  ]),
  r('sinh-to-bo-sua-tuoi', 'Sinh tố bơ sữa tươi', 'SNACK', S, 5, [], [['bo', 0.5], ['sua-tuoi', 1], ['duong', 10]], [
    'Xay bơ với sữa tươi, đường và vài viên đá đến khi mịn.',
  ]),
  r('nuoc-ep-cam-ca-rot', 'Nước ép cam cà rốt', 'SNACK', S, 10, ['thanh-dam'], [['cam', 2], ['ca-rot', 80]], [
    'Cam vắt lấy nước. Cà rốt ép lấy nước (hoặc xay rồi lọc).',
    'Trộn hai loại nước, uống ngay.',
  ]),
  r('che-dau-xanh-nha-dam', 'Chè đậu xanh', 'SNACK', S, 40, [], [['dau-xanh', 40], ['duong', 20]], [
    'Ngâm đậu xanh 2 tiếng, vo sạch.',
    'Nấu đậu với 300 ml nước/phần lửa nhỏ 30 phút đến khi bở.',
    'Cho đường vào khuấy tan. Ăn nóng hoặc để lạnh. Nấu một nồi ăn được 2–3 ngày.',
  ]),
  r('bap-luoc-sua-tuoi', 'Bắp nếp luộc', 'SNACK', S, 25, [], [['bap-nep', 1], ['muoi', 1]], [
    'Lột bớt lớp vỏ ngoài, luộc bắp với chút muối 20 phút.',
  ]),
  r('banh-flan-sua-tuoi', 'Bánh flan sữa tươi', 'SNACK', S, 40, [], [['trung-ga', 1], ['sua-tuoi', 1], ['duong', 15]], [
    'Thắng 5 g đường thành caramel, đổ đáy khuôn.',
    'Hâm ấm sữa với đường còn lại, đánh tan trứng rồi hòa với sữa, lọc qua rây.',
    'Đổ vào khuôn, hấp lửa nhỏ 20–25 phút (hé nắp nồi để mặt bánh mịn). Để lạnh rồi ăn.',
  ]),
  r('tao-xanh-bo-dau-phong', 'Táo và đậu phộng rang', 'SNACK', S, 5, [], [['tao', 1], ['dau-phong', 15]], [
    'Táo rửa sạch, cắt miếng. Ăn kèm một nắm đậu phộng rang.',
  ]),
];
