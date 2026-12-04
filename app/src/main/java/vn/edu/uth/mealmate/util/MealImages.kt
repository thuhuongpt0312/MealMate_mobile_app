package vn.edu.uth.mealmate.util

import java.text.Normalizer
import androidx.annotation.DrawableRes
import vn.edu.uth.mealmate.R

/**

 * Ánh xạ chính xác từng mã món ăn (52 công thức) tới ảnh chụp món ăn thật tương ứng
 * trong `res/drawable-nodpi/meal_*`, kèm nhận diện từ khóa thông minh cho món mới do Admin tạo.
 */
object MealImages {
    @DrawableRes
    val MamCom: Int = R.drawable.img_s01_mamcom          // S01 Làm quen / Onboarding

    @DrawableRes
    val ComGaGung: Int = R.drawable.img_s04_comgagung     // S04 Hero Banner Trang chủ

    @DrawableRes
    val PhoGa: Int = R.drawable.img_s07_phoga

    @DrawableRes
    val BunThitNuong: Int = R.drawable.img_s07_bunthitnuong // S02 Banner đăng ký

    @DrawableRes
    val ComGiaDinh: Int = R.drawable.img_s12_comgiadinh

 * Ảnh món ăn. Đồng bộ với web/public/js/util.js (photoForMeal, illustrationForMeal).
 *
 * Lưu ý: cả 6 ảnh chụp có sẵn đều là món bún/phở (tên file không phản ánh đúng nội dung ảnh),
 * nên chỉ gán cho món THỰC SỰ giống ảnh. Món khác dùng ảnh AI đã nhập ([MealPhotos], sinh bởi
 * tools/import-meal-photos.mjs) hoặc hình minh họa emoji theo loại món – không bao giờ mượn ảnh của món khác.
 */
object MealImages {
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

    val RauXanh: Int = R.drawable.img_s15_rauxanh

    private val exactDishDrawables: Map<String, Int> = mapOf(
        // Bữa sáng (17 món)
        "banh-mi-trung-bo" to R.drawable.meal_banh_mi_trung_bo,
        "pho-ga-ta" to R.drawable.meal_pho_ga_ta,
        "bun-bo-hue-sang" to R.drawable.meal_bun_bo_hue_sang,
        "xoi-ga-xe" to R.drawable.meal_xoi_ga_xe,
        "chao-yen-mach-trung" to R.drawable.meal_chao_yen_mach_trung,
        "banh-cuon-cha-lua" to R.drawable.meal_banh_cuon_cha_lua,
        "hu-tieu-nam-vang" to R.drawable.meal_hu_tieu_nam_vang,
        "mien-ga-mang-non" to R.drawable.meal_mien_ga_mang_non,
        "banh-mi-xiu-mai" to R.drawable.meal_banh_mi_xiu_mai,
        "nui-xao-bo-rau-cu" to R.drawable.meal_nui_xao_bo_rau_cu,
        "khoai-lang-trung-luoc" to R.drawable.meal_khoai_lang_trung_luoc,
        "sandwich-ca-ngu" to R.drawable.meal_sandwich_ca_ngu,
        "bun-moc-suon-non" to R.drawable.meal_bun_moc_suon_non,
        "banh-uot-cha-lua" to R.drawable.meal_banh_cuon_cha_lua,
        "banh-mi-trung-op-la" to R.drawable.meal_banh_mi_trung_bo,
        "bun-rieu-cua-dong" to R.drawable.meal_bun_moc_suon_non,
        "pho-bo-tai-nam" to R.drawable.meal_bun_bo_hue_sang,

        // Bữa trưa (18 món)
        "bun-thit-nuong" to R.drawable.meal_bun_thit_nuong,
        "com-tam-suon-bi" to R.drawable.meal_com_tam_suon_bi,
        "thit-kho-trung-nuoc-dua" to R.drawable.meal_thit_kho_trung_nuoc_dua,
        "ca-basa-kho-to" to R.drawable.meal_ca_basa_kho_to,
        "ga-xao-sa-ot" to R.drawable.meal_ga_xao_sa_ot,
        "bun-cha-ha-noi" to R.drawable.meal_bun_cha_ha_noi,
        "bo-xao-bong-cai" to R.drawable.meal_bo_xao_bong_cai,
        "dau-hu-nhoi-thit-sot-ca" to R.drawable.meal_dau_hu_nhoi_thit_sot_ca,
        "my-quang-ga-trung" to R.drawable.meal_my_quang_ga_trung,
        "suon-xao-chua-ngot" to R.drawable.meal_suon_xao_chua_ngot,
        "tom-rim-thit-ba-chi" to R.drawable.meal_tom_rim_thit_ba_chi,
        "com-chien-duong-chau" to R.drawable.meal_com_chien_duong_chau,
        "ca-thu-sot-ca-chua" to R.drawable.meal_ca_thu_sot_ca_chua,
        "bun-dau-mam-tom-chay" to R.drawable.meal_bun_dau_mam_tom_chay,
        "rau-muong-xao-toi" to RauXanh,
        "canh-ca-chua-trung" to R.drawable.meal_canh_bi_do_thit_bam,
        "dau-que-xao-toi" to R.drawable.meal_ga_xao_sa_ot,
        "com-trang" to ComGiaDinh,

        // Bữa tối (19 món)
        "com-ga-gung" to R.drawable.meal_com_ga_gung,
        "canh-chua-ca-loc" to R.drawable.meal_canh_chua_ca_loc,
        "com-ca-hoi-ap-chao" to R.drawable.meal_com_ca_hoi_ap_chao,
        "goi-cuon-tom-thit" to R.drawable.meal_goi_cuon_tom_thit,
        "thit-luoc-ca-phao-canh-cua" to R.drawable.meal_thit_luoc_ca_phao_canh_cua,
        "salad-uc-ga-bo-trung" to R.drawable.meal_salad_uc_ga_bo_trung,
        "bo-luc-lac-rau-mam" to R.drawable.meal_bo_luc_lac_rau_mam,
        "canh-bi-do-thit-bam" to R.drawable.meal_canh_bi_do_thit_bam,
        "muc-xao-dua-ca-chua" to R.drawable.meal_muc_xao_dua_ca_chua,
        "mien-tron-han-quoc-viet" to R.drawable.meal_mien_tron_han_quoc_viet,
        "ca-dieu-hong-hap-gung" to R.drawable.meal_ca_dieu_hong_hap_gung,
        "ga-kho-nam-dong-co" to R.drawable.meal_ga_kho_nam_dong_co,
        "dau-hu-sot-nam-chay" to R.drawable.meal_dau_hu_sot_nam_chay,
        "lau-nam-ga-mini" to R.drawable.meal_lau_nam_ga_mini,
        "canh-rau-ngot-thit-bam" to R.drawable.meal_thit_luoc_ca_phao_canh_cua,
        "cai-ngot-xao-nam-kim-cham" to R.drawable.meal_dau_hu_sot_nam_chay,
        "bong-cai-xanh-luoc" to R.drawable.meal_bo_xao_bong_cai,
        "trung-chien-thit-bam" to R.drawable.meal_canh_bi_do_thit_bam,
        "thit-nac-rim-tieu" to R.drawable.meal_thit_kho_trung_nuoc_dua,

        // Bữa phụ (13 món)
        "sua-chua-trai-cay" to R.drawable.meal_sua_chua_trai_cay,
        "sinh-to-bo-sua-tuoi" to R.drawable.meal_sinh_to_bo_sua_tuoi,
        "chuoi-hat-dieu" to R.drawable.meal_chuoi_hat_dieu,
        "sua-dau-nanh-hat-sen" to R.drawable.meal_sua_dau_nanh_hat_sen,
        "tao-xanh-bo-dau-phong" to R.drawable.meal_tao_xanh_bo_dau_phong,
        "che-dau-xanh-nha-dam" to R.drawable.meal_che_dau_xanh_nha_dam,
        "bap-luoc-sua-tuoi" to R.drawable.meal_bap_luoc_sua_tuoi,
        "nuoc-ep-cam-ca-rot" to R.drawable.meal_nuoc_ep_cam_ca_rot,
        "banh-flan-sua-tuoi" to R.drawable.meal_banh_flan_sua_tuoi,
        "oi-hong-muoi-ot" to R.drawable.meal_oi_hong_muoi_ot,
        "yen-mach-ngam-sua-chua" to R.drawable.meal_yen_mach_ngam_sua_chua,
        "sua-chua-chuoi" to R.drawable.meal_sua_chua_trai_cay,
        "sua-chua-xoai-chin" to R.drawable.meal_sua_chua_trai_cay,
    )

    private fun normalizeSlug(input: String): String {
        val noDiacritics = Normalizer.normalize(input.trim(), Normalizer.Form.NFD)
            .replace("\\p{InCombiningDiacriticalMarks}+".toRegex(), "")
            .replace('đ', 'd')
            .replace('Đ', 'd')
            .lowercase()
        return noDiacritics.replace("[^a-z0-9]+".toRegex(), "-").trim('-')
    }

    /**
     * Lấy ảnh món ăn chuẩn xác theo mã món [mealId] (hoặc tên món mới do Admin thêm).
     */
    @DrawableRes
    fun forMeal(mealId: String?): Int {
        if (mealId.isNullOrBlank()) return ComGiaDinh
        val slug = normalizeSlug(mealId)
        exactDishDrawables[slug]?.let { return it }

        // Dự phòng thông minh theo từ khóa cho món mới thứ 53+ do Admin tự tạo mà không dán link ảnh
        return when {
            slug.contains("sua-chua") -> R.drawable.meal_sua_chua_trai_cay
            slug.contains("sinh-to") -> R.drawable.meal_sinh_to_bo_sua_tuoi
            slug.contains("flan") -> R.drawable.meal_banh_flan_sua_tuoi
            slug.contains("nuoc-ep") || slug.contains("cam") -> R.drawable.meal_nuoc_ep_cam_ca_rot
            slug.contains("che-") -> R.drawable.meal_che_dau_xanh_nha_dam
            slug.contains("sua-dau") -> R.drawable.meal_sua_dau_nanh_hat_sen
            slug.contains("bap") || slug.contains("ngo") -> R.drawable.meal_bap_luoc_sua_tuoi
            slug.contains("oi") -> R.drawable.meal_oi_hong_muoi_ot
            slug.contains("tao") -> R.drawable.meal_tao_xanh_bo_dau_phong
            slug.contains("chuoi") || slug.contains("hat") -> R.drawable.meal_chuoi_hat_dieu
            slug.contains("yen-mach") || slug.contains("chao") -> R.drawable.meal_chao_yen_mach_trung
            slug.contains("pho") -> R.drawable.meal_pho_ga_ta
            slug.contains("bun-bo") -> R.drawable.meal_bun_bo_hue_sang
            slug.contains("bun-cha") -> R.drawable.meal_bun_cha_ha_noi
            slug.contains("bun-dau") -> R.drawable.meal_bun_dau_mam_tom_chay
            slug.contains("bun-thit") -> R.drawable.meal_bun_thit_nuong
            slug.contains("bun") -> R.drawable.meal_bun_moc_suon_non
            slug.contains("hu-tieu") -> R.drawable.meal_hu_tieu_nam_vang
            slug.contains("my-quang") || slug.contains("mi-quang") -> R.drawable.meal_my_quang_ga_trung
            slug.contains("mien-tron") -> R.drawable.meal_mien_tron_han_quoc_viet
            slug.contains("mien") -> R.drawable.meal_mien_ga_mang_non
            slug.contains("nui") -> R.drawable.meal_nui_xao_bo_rau_cu
            slug.contains("xoi") -> R.drawable.meal_xoi_ga_xe
            slug.contains("banh-cuon") -> R.drawable.meal_banh_cuon_cha_lua
            slug.contains("sandwich") -> R.drawable.meal_sandwich_ca_ngu
            slug.contains("banh-mi") -> R.drawable.meal_banh_mi_trung_bo
            slug.contains("com-tam") -> R.drawable.meal_com_tam_suon_bi
            slug.contains("com-chien") -> R.drawable.meal_com_chien_duong_chau
            slug.contains("com-ga") -> R.drawable.meal_com_ga_gung
            slug.contains("ca-hoi") -> R.drawable.meal_com_ca_hoi_ap_chao
            slug.contains("canh-chua") -> R.drawable.meal_canh_chua_ca_loc
            slug.contains("canh-bi") -> R.drawable.meal_canh_bi_do_thit_bam
            slug.contains("ca-kho") -> R.drawable.meal_ca_basa_kho_to
            slug.contains("ca-") -> R.drawable.meal_ca_dieu_hong_hap_gung
            slug.contains("thit-kho") -> R.drawable.meal_thit_kho_trung_nuoc_dua
            slug.contains("suon") -> R.drawable.meal_suon_xao_chua_ngot
            slug.contains("bo-luc-lac") -> R.drawable.meal_bo_luc_lac_rau_mam
            slug.contains("bo-") -> R.drawable.meal_bo_xao_bong_cai
            slug.contains("tom") -> R.drawable.meal_tom_rim_thit_ba_chi
            slug.contains("muc") -> R.drawable.meal_muc_xao_dua_ca_chua
            slug.contains("goi-cuon") -> R.drawable.meal_goi_cuon_tom_thit
            slug.contains("salad") -> R.drawable.meal_salad_uc_ga_bo_trung
            slug.contains("dau-hu") -> R.drawable.meal_dau_hu_nhoi_thit_sot_ca
            slug.contains("lau") -> R.drawable.meal_lau_nam_ga_mini
            slug.contains("ga-") -> R.drawable.meal_ga_xao_sa_ot
            else -> ComGiaDinh
        }

    fun photoFor(mealId: String?): Int? {
        if (mealId == null) return null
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
