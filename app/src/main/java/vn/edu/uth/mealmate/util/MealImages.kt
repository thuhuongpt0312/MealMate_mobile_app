package vn.edu.uth.mealmate.util

import androidx.annotation.DrawableRes
import vn.edu.uth.mealmate.R

/**
 * Ảnh món ăn. Đồng bộ với web/public/js/util.js (photoForMeal, illustrationForMeal).
 *
 * Lưu ý: cả 6 ảnh chụp có sẵn đều là món bún/phở (tên file không phản ánh đúng nội dung ảnh),
 * nên chỉ gán cho món THỰC SỰ giống ảnh. Món khác dùng ảnh AI đã nhập ([MealPhotos], sinh bởi
 * tools/import-meal-photos.mjs) hoặc hình minh họa emoji theo loại món – không bao giờ mượn ảnh của món khác.
 */
object MealImages {
    /** Công tắc hiện ảnh món (như SHOW_MEAL_PHOTOS ở web). Tắt: mọi món dùng hình minh họa emoji; không xóa file ảnh. */
    const val SHOW_MEAL_PHOTOS = false

    // Ảnh trang trí cho các màn (onboarding, đăng ký, trang chủ, lịch sử)
    @DrawableRes val MamCom: Int = R.drawable.img_s01_mamcom              // thực tế: phở bò
    @DrawableRes val ComGaGung: Int = R.drawable.img_s04_comgagung        // thực tế: bún bò trộn
    @DrawableRes val PhoGa: Int = R.drawable.img_s07_phoga                // thực tế: bún bò Huế
    @DrawableRes val BunThitNuong: Int = R.drawable.img_s07_bunthitnuong  // thực tế: phở gà rau củ
    @DrawableRes val ComGiaDinh: Int = R.drawable.img_s12_comgiadinh      // thực tế: bún bò trộn (góc khác)
    @DrawableRes val RauXanh: Int = R.drawable.img_s15_rauxanh            // thực tế: phở bò viên

    /** Ảnh chụp có sẵn chỉ cho món khớp nội dung ảnh. */
    private val matchedPhotos: Map<String, Int> = mapOf(
        "bun-bo-hue-sang" to PhoGa,
        "pho-ga-ta" to BunThitNuong,
        "mien-ga-mang-non" to BunThitNuong,
        "hu-tieu-nam-vang" to MamCom,
        "bun-moc-suon-non" to RauXanh,
        "bun-thit-nuong" to ComGaGung,
        "mien-tron-han-quoc-viet" to ComGiaDinh,
    )

    /** Ảnh chụp phù hợp cho món (ảnh AI ưu tiên), hoặc null nếu chỉ nên hiện hình minh họa. */
    @DrawableRes
    fun photoFor(mealId: String?): Int? {
        if (!SHOW_MEAL_PHOTOS || mealId == null) return null
        return MealPhotos.byId[mealId] ?: matchedPhotos[mealId]
    }

    /**
     * Hình minh họa theo loại món: cụm từ trong mã món → emoji. Kiểm tra theo thứ tự, so khớp theo TỪ nguyên vẹn
     * ("oi" không khớp "nhoi"/"hoi"); "^" = chỉ khớp ở đầu mã món.
     */
    private val illustrations: List<Pair<List<String>, String>> = listOf(
        listOf("banh-flan") to "🍮",
        listOf("banh-mi", "sandwich") to "🥖",
        listOf("banh-cuon") to "🥟",
        listOf("nuoc-ep") to "🧃",
        listOf("sinh-to") to "🥤",
        listOf("sua-dau-nanh") to "🥛",
        listOf("sua-chua", "yen-mach", "^chao") to "🥣",
        listOf("che") to "🍧",
        listOf("xoi") to "🍙",
        listOf("goi-cuon") to "🌯",
        listOf("chuoi") to "🍌",
        listOf("tao") to "🍎",
        listOf("oi") to "🍐",
        listOf("bap") to "🌽",
        listOf("khoai-lang") to "🍠",
        listOf("salad") to "🥗",
        listOf("lau", "canh") to "🍲",
        listOf("pho", "bun", "hu-tieu", "mien", "my-quang", "nui") to "🍜",
        listOf("muc") to "🦑",
        listOf("tom") to "🦐",
        listOf("dau-hu") to "🍛",
        listOf("ca") to "🐟",
    )

    private fun hasPhrase(id: String, phrase: String): Boolean =
        if (phrase.startsWith("^")) "$id-".startsWith("${phrase.drop(1)}-")
        else "-$id-".contains("-$phrase-")

    /** Emoji minh họa cho món chưa có ảnh. */
    fun illustrationFor(mealId: String?): String {
        val id = mealId?.lowercase().orEmpty()
        return illustrations.firstOrNull { (phrases, _) -> phrases.any { hasPhrase(id, it) } }?.second ?: "🍛"
    }
}
