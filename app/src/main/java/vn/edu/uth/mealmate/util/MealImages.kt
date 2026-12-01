package vn.edu.uth.mealmate.util

import androidx.annotation.DrawableRes
import vn.edu.uth.mealmate.R

/**
 * Ánh xạ id món ăn và màn hình tới các tài nguyên hình ảnh trong res/drawable
 * Đồng bộ với kiểm kê bản quyền hình ảnh (ImageCreditsScreen.kt) và thiết kế Figma.
 */
object MealImages {
    @DrawableRes
    val MamCom: Int = R.drawable.img_s01_mamcom          // S01 Làm quen / Mâm cơm Việt

    @DrawableRes
    val ComGaGung: Int = R.drawable.img_s04_comgagung     // S04 Trang chủ / Cơm gà, xôi, gà kho

    @DrawableRes
    val PhoGa: Int = R.drawable.img_s07_phoga             // S07 Thực đơn tuần / Phở, hủ tiếu, miến, bánh mì

    @DrawableRes
    val BunThitNuong: Int = R.drawable.img_s07_bunthitnuong // S07, S08 Bún, mì Quảng, gỏi cuốn, đồ nướng

    @DrawableRes
    val ComGiaDinh: Int = R.drawable.img_s12_comgiadinh   // S12 Cơm tấm, cá kho, thịt kho, món mặn gia đình

    @DrawableRes
    val RauXanh: Int = R.drawable.img_s15_rauxanh         // S10 Salad, rau củ, trái cây, sinh tố, bữa phụ

    /**
     * Lấy drawable món ăn tương ứng theo mealId cho hơn 50 công thức trong hệ thống
     */
    @DrawableRes
    fun forMeal(mealId: String?): Int {
        if (mealId == null) return ComGiaDinh
        val id = mealId.lowercase()
        return when {
            id.contains("com-ga") || id.contains("ga-") || id.contains("xoi-") || id.contains("com-chien") -> ComGaGung
            id.contains("bun-") || id.contains("nuong") || id.contains("my-quang") || id.contains("goi-cuon") || id.contains("bo-luc-lac") -> BunThitNuong
            id.contains("pho-") || id.contains("banh-") || id.contains("hu-tieu") || id.contains("mien-") || id.contains("chao-") || id.contains("nui-") || id.contains("sandwich") -> PhoGa
            id.contains("salad") || id.contains("sua-") || id.contains("sinh-to") || id.contains("nuoc-ep") || id.contains("trai-cay") || id.contains("chuoi") || id.contains("tao-") || id.contains("oi-") || id.contains("bap-") || id.contains("che-") || id.contains("yen-mach") || id.contains("khoai-") || id.contains("dau-hu") -> RauXanh
            id.contains("canh-") || id.contains("thit-luoc") || id.contains("lau-") -> MamCom
            else -> ComGiaDinh
        }
    }
}
