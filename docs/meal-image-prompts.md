# Prompt tạo ảnh món ăn bằng AI (Google Flow)

Dự án chỉ có 6 ảnh chụp và cả 6 đều là bún/phở, nên phần lớn món đang hiện hình minh họa (emoji) thay cho ảnh.
Dùng các prompt dưới đây để tạo ảnh cho từng món trong **Google Flow** (https://flow.google.com) rồi nhập vào dự án.

## Cách làm
1. Mở Flow → tạo ảnh (chế độ tạo ảnh / "Create image"), tỉ lệ **4:3 ngang** (hoặc 16:9).
2. Với mỗi món: dán **Kiểu chung + Mô tả món** (cột Prompt bên dưới đã ghép sẵn), tạo ảnh, chọn ảnh đẹp nhất và tải về.
3. Đổi tên file thành đúng **mã món** ở cột đầu (ví dụ `banh-mi-trung-bo.png`; đuôi `.png`, `.jpg`, `.jpeg`, `.webp` đều được) và để chung vào thư mục `meal-photos/` ở gốc dự án.
   Không cần đủ 52 món – món nào chưa có ảnh sẽ tiếp tục hiện hình minh họa.
4. Chạy từ gốc dự án:
   ```bash
   node tools/import-meal-photos.mjs          # mặc định đọc thư mục meal-photos/
   ```
   Script tự cắt về 4:3, nén JPEG ~800×600, chép vào `web/public/img/meals/` và `app/src/main/res/drawable/meal_*.jpg`,
   rồi cập nhật danh sách ảnh cho web (`web/public/js/mealPhotos.js`) và app (`util/MealPhotos.kt`).
5. Build lại app Android; web chỉ cần tải lại trang.

Kiểm tra lại từng ảnh trước khi dùng: AI đôi khi vẽ sai món, thêm chữ/logo hoặc đồ ăn trông không thật.

## Kiểu chung (đã ghép vào mọi prompt)
> Realistic overhead food photography, Vietnamese home cooking, single serving on a simple ceramic plate or bowl, light linen tablecloth, soft natural daylight, appetizing, shallow depth of field, no text, no logo, no people, no hands, 4:3 landscape.

## Danh sách prompt

| Mã món (tên file) | Tên món | Prompt |
|---|---|---|
| `banh-mi-trung-bo` | Bánh mì trứng bơ | Vietnamese baguette sandwich split open with fried eggs and sliced avocado, cucumber and cilantro, on a plate. Realistic overhead food photography, Vietnamese home cooking, soft natural daylight, light linen tablecloth, no text, no logo, no people, 4:3. |
| `bun-thit-nuong` | Bún thịt nướng | Bowl of rice vermicelli topped with chargrilled lemongrass pork slices, fresh herbs, lettuce, pickled carrot, crushed peanuts and fried shallots, small bowl of fish sauce on the side. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `com-ga-gung` | Cơm gà gừng | Plate of fragrant jasmine rice with sliced poached chicken breast, ginger sauce in a small dish, sautéed spinach on the side. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `sua-chua-trai-cay` | Sữa chua trái cây | Glass bowl of thick Greek yogurt topped with diced mango, strawberries and kiwi. Realistic overhead food photography, bright natural daylight, no text, no logo, no people, 4:3. |
| `pho-ga-ta` | Phở gà ta lá chanh | Bowl of Vietnamese chicken pho with flat rice noodles, shredded free-range chicken, thinly sliced kaffir lime leaves, scallions and cilantro, clear golden broth. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bun-bo-hue-sang` | Bún bò Huế thanh đạm | Bowl of Hue spicy beef noodle soup with round rice noodles, beef shank slices, red chili oil on the broth, lime, banana blossom and herbs. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `xoi-ga-xe` | Xôi gà xé hành phi | Portion of Vietnamese sticky rice topped with shredded chicken, crispy fried shallots and scallion oil, cucumber slices on the side, on a banana leaf. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `chao-yen-mach-trung` | Cháo yến mạch trứng gà | Bowl of savory oatmeal porridge with a soft egg, diced carrot and chopped scallions. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `banh-cuon-cha-lua` | Bánh cuốn nóng chả lụa | Plate of Vietnamese steamed rice rolls with fried shallots, slices of Vietnamese pork sausage (cha lua), herbs and a small bowl of dipping fish sauce. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `hu-tieu-nam-vang` | Hủ tiếu thịt bằm tôm tươi | Bowl of Vietnamese hu tieu clear pork broth noodle soup with minced pork, fresh shrimp, quail egg, garlic chives and bean sprouts. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `mien-ga-mang-non` | Miến gà nấu nấm hương | Bowl of glass noodle soup with shredded chicken, shiitake mushrooms, scallions and cilantro in clear broth. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `banh-mi-xiu-mai` | Bánh mì xíu mại sốt cà | Small bowl of Vietnamese pork meatballs in tomato sauce next to a crusty baguette for dipping, cilantro garnish. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `nui-xao-bo-rau-cu` | Nui nấu thịt bằm cà rốt | Bowl of macaroni soup with minced pork, diced carrot and scallions in light broth. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `khoai-lang-trung-luoc` | Khoai lang mật & trứng luộc | Roasted honey sweet potatoes cut in half, two boiled eggs and a glass of fresh milk on a wooden board. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `sandwich-ca-ngu` | Sandwich cá ngừ rau xà lách | Tuna sandwich on whole wheat bread with lettuce and tomato, cut diagonally, on a plate. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bun-moc-suon-non` | Bún mọc sườn non dọc mùng | Bowl of bun moc noodle soup with pork meatballs, tender pork ribs, sliced taro stem (doc mung), scallions and herbs in clear broth. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `com-tam-suon-bi` | Cơm tấm sườn nướng trứng ốp | Plate of Vietnamese broken rice with a grilled pork chop, sunny-side-up egg, shredded pork skin, cucumber and tomato slices, scallion oil, small bowl of fish sauce. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `thit-kho-trung-nuoc-dua` | Thịt kho trứng cút nước dừa | Clay bowl of Vietnamese caramelized pork belly braised in coconut water with quail eggs, served with a bowl of white rice and boiled greens. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `ca-basa-kho-to` | Cơm cá basa kho tộ & canh cải | Clay pot of caramelized braised basa fish with black pepper and chili, bowl of white rice and a small bowl of mustard green soup. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `ga-xao-sa-ot` | Cơm gà xào sả ớt đậu que | Plate of rice with stir-fried chicken with lemongrass and chili, and stir-fried green beans. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bun-cha-ha-noi` | Bún chả Hà Nội truyền thống | Hanoi bun cha: grilled pork patties and pork belly in a bowl of sweet fish sauce with green papaya slices, plate of rice vermicelli and fresh herbs alongside. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bo-xao-bong-cai` | Cơm bò xào bông cải xanh | Plate of rice with stir-fried beef and broccoli in glossy garlic sauce. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `dau-hu-nhoi-thit-sot-ca` | Đậu hũ nhồi thịt sốt cà chua | Plate of fried tofu squares stuffed with minced pork in tomato sauce, scallion garnish, bowl of white rice. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `my-quang-ga-trung` | Mì Quảng gà ta trứng luộc | Bowl of Mi Quang turmeric rice noodles with chicken, halved boiled egg, peanuts, a sesame rice cracker and fresh herbs, small amount of broth. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `suon-xao-chua-ngot` | Cơm sườn non xào chua ngọt | Plate of rice with sweet and sour pork ribs, bell peppers and pineapple chunks. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `tom-rim-thit-ba-chi` | Cơm tôm rim thịt & canh bầu | Plate of caramelized shrimp with pork belly, bowl of white rice and a small bowl of bottle gourd soup. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `com-chien-duong-chau` | Cơm chiên trứng tôm đậu Hà Lan | Plate of Yangzhou fried rice with egg, shrimp, green peas and diced carrot. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `ca-thu-sot-ca-chua` | Cơm cá thu sốt cà & rau luộc | Pan-fried mackerel steak in tomato sauce, bowl of white rice and boiled morning glory. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bun-dau-mam-tom-chay` | Bún đậu hũ chiên giòn chả cốm | Tray of pressed rice vermicelli squares, golden fried tofu cubes, green rice pork patties (cha com), cucumber slices and fresh herbs. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `canh-chua-ca-loc` | Canh chua cá lóc & cơm trắng | Bowl of Vietnamese sweet and sour fish soup with snakehead fish, tomato, pineapple, bean sprouts and rice paddy herb, bowl of white rice beside it. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `com-ca-hoi-ap-chao` | Cá hồi áp chảo măng tây | Pan-seared salmon fillet with crispy skin, grilled asparagus and roasted sweet potato on a plate. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `goi-cuon-tom-thit` | Gỏi cuốn tôm thịt sốt đậu phộng | Vietnamese fresh spring rolls with shrimp, pork, vermicelli and lettuce in translucent rice paper, peanut hoisin dipping sauce. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `thit-luoc-ca-phao-canh-cua` | Thịt luộc & canh rau đay mồng tơi | Plate of sliced boiled pork belly with fish sauce, bowl of green jute and malabar spinach soup, bowl of white rice. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `salad-uc-ga-bo-trung` | Salad ức gà áp chảo bơ trứng | Salad bowl with sliced pan-seared chicken breast, avocado, halved boiled egg and baby spinach. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bo-luc-lac-rau-mam` | Bò lúc lắc khoai tây & salad mầm | Vietnamese shaking beef cubes with onions and bell pepper, french fries and a small microgreen salad on a plate. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `canh-bi-do-thit-bam` | Cơm trứng chiên hành & canh bí đỏ | Plate of scallion omelette, bowl of pumpkin soup with minced pork, bowl of white rice. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `muc-xao-dua-ca-chua` | Mực tươi xào dứa cần tây | Stir-fried squid rings with pineapple chunks, celery and tomato on a plate, bowl of white rice. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `mien-tron-han-quoc-viet` | Miến trộn thịt bò rau củ thập cẩm | Stir-fried glass noodles with sliced beef, spinach, carrot strips and sesame seeds on a plate. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `ca-dieu-hong-hap-gung` | Cá diêu hồng hấp gừng hành cuốn rau | Whole steamed red tilapia with ginger and scallions on an oval plate, with rice vermicelli, rice paper and fresh herbs for wrapping. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `ga-kho-nam-dong-co` | Cơm gạo lứt gà kho nấm đông cô | Clay pot of braised chicken with shiitake mushrooms, bowl of brown rice. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `dau-hu-sot-nam-chay` | Đậu hũ non sốt nấm kim châm thanh mát | Silken tofu in light mushroom sauce with enoki mushrooms and scallions, bowl of white rice. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `lau-nam-ga-mini` | Lẩu nấm ức gà thanh ngọt 1 người | Small single-person hot pot with clear broth, sliced chicken breast, enoki and other mushrooms, glass noodles and greens. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `sinh-to-bo-sua-tuoi` | Sinh tố bơ sáp ít đường | Tall glass of creamy green avocado smoothie, half an avocado beside it. Realistic food photography, bright natural daylight, no text, no logo, no people, 4:3. |
| `chuoi-hat-dieu` | Chuối chín & hạt điều rang mộc | Two ripe bananas and a small bowl of roasted cashews on a wooden board. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `sua-dau-nanh-hat-sen` | Sữa đậu nanh hạt sen ấm | Glass of warm soy milk with a few lotus seeds in a small bowl beside it. Realistic food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `tao-xanh-bo-dau-phong` | Táo giòn chấm bơ đậu phộng | Sliced red apple wedges with a small bowl of peanut butter for dipping. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `che-dau-xanh-nha-dam` | Chè đậu xanh nha đam ít ngọt | Glass of Vietnamese mung bean dessert soup with cubes of aloe vera, crushed ice. Realistic food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `bap-luoc-sua-tuoi` | Bắp nếp luộc nóng | Two steaming boiled sticky corn cobs with husks pulled back on a plate. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `nuoc-ep-cam-ca-rot` | Nước ép cam tươi cà rốt | Glass of fresh orange and carrot juice with an orange half and a carrot beside it. Realistic food photography, bright natural daylight, no text, no logo, no people, 4:3. |
| `banh-flan-sua-tuoi` | Bánh flan trứng sữa nhà làm | Homemade Vietnamese caramel flan with glossy caramel on a small plate. Realistic food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `oi-hong-muoi-ot` | Ổi hồng nữ hoàng cắt miếng | Pink guava cut into wedges on a plate with a small dish of chili salt. Realistic overhead food photography, soft natural daylight, no text, no logo, no people, 4:3. |
| `yen-mach-ngam-sua-chua` | Yến mạch ngâm sữa chua hạt chia | Jar of overnight oats with Greek yogurt and chia seeds, topped with a few berries. Realistic food photography, soft natural daylight, no text, no logo, no people, 4:3. |

## Món admin tự thêm
Món mới không có trong bảng: viết prompt theo mẫu trên, đặt tên file theo **mã món** (id hiển thị trong trang quản trị) rồi chạy lại script.
Hoặc dán link ảnh vào ô "Link ảnh món ăn" trong form sửa món.
