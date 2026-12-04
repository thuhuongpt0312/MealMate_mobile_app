package vn.edu.uth.mealmate.navigation

object Routes {
    const val ONBOARDING = "onboarding"            // S01
    const val REGISTER = "register?login={login}"    // S02 (login=true: mở ở chế độ Đăng nhập)
    const val SETUP = "setup?edit={edit}"            // S03 (edit=true: sửa tùy chọn từ màn Cá nhân)
    const val HOME = "home"                        // S04
    const val CREATE_PLAN = "create_plan"          // S05
    const val GENERATING = "generating?days={days}&servings={servings}" // S06
    const val MEAL_PLAN = "meal_plan"              // S07
    const val MEAL_DETAIL = "meal_detail/{mealId}?servings={servings}" // S08
    const val SHOPPING = "shopping"                // S09
    const val PANTRY = "pantry"                    // S10
    const val NUTRITION = "nutrition"              // S11
    const val FAVORITES = "favorites"              // S12
    const val HISTORY = "history"                  // S12b
    const val NOTIFICATIONS = "notifications"      // S13
    const val NOTIFICATION_SETTINGS = "notification_settings" // S14
    const val NOTIFICATION_MOCKUP = "notification_mockup" // Mẫu thông báo
    const val COST_STATS = "cost_stats"            // S15
    const val PROFILE = "profile"                  // S16
    const val IMAGE_CREDITS = "image_credits"      // Nguồn hình ảnh
    const val ASSISTANT = "assistant"              // Trợ lý Gemini
    const val SCAN = "scan"                        // Quét hóa đơn / ảnh đồ ăn
    const val ADMIN = "admin"                      // Bảng điều khiển Quản trị

    /** servings = 0: lấy số người trong tùy chọn cá nhân. */
    fun mealDetail(mealId: String, servings: Int = 0) = "meal_detail/$mealId?servings=$servings"
    fun register(login: Boolean = false) = "register?login=$login"
    fun setup(edit: Boolean = false) = "setup?edit=$edit"
    fun generating(days: Int, servings: Int) = "generating?days=$days&servings=$servings"
}
