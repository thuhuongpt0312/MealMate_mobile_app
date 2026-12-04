package vn.edu.uth.mealmate.domain

import kotlin.math.roundToLong
import vn.edu.uth.mealmate.data.model.Ingredient
import vn.edu.uth.mealmate.data.model.Meal
import vn.edu.uth.mealmate.data.model.PantryItem
import vn.edu.uth.mealmate.data.model.ShoppingItem

/**
 * Tính năng cốt lõi: tạo danh sách mua sắm từ thực đơn và trừ nguyên liệu đã có trong tủ bếp.
 * Hàm thuần (không phụ thuộc Android) nên dễ viết unit test. Quy tắc khớp với backend:
 * - tên không phân biệt hoa thường; quy đổi kg↔g và l↔ml khi gộp / trừ;
 * - các dòng tủ bếp trùng khóa (tên + đơn vị gốc) được cộng dồn trước khi trừ;
 * - đơn vị khác loại (ví dụ "quả" và "g") thì không trừ.
 */
object ShoppingListBuilder {

    /** Đơn vị gốc ("g", "ml" hoặc chính đơn vị đó) và hệ số quy đổi sang đơn vị gốc. */
    private data class BaseUnit(val unit: String, val factor: Double)

    private fun baseUnitOf(unit: String): BaseUnit = when (val u = unit.trim().lowercase()) {
        "kg" -> BaseUnit("g", 1000.0)
        "g" -> BaseUnit("g", 1.0)
        "l", "lít", "lit" -> BaseUnit("ml", 1000.0)
        "ml" -> BaseUnit("ml", 1.0)
        else -> BaseUnit(u, 1.0)
    }

    fun build(meals: List<Meal>, servings: Int, pantry: List<PantryItem>): List<ShoppingItem> {
        // 1) Gộp nguyên liệu trùng tên + đơn vị (đã quy đổi) qua tất cả các bữa; lượng cộng theo đơn vị gốc
        class Need(val first: Ingredient, var baseAmount: Double)

        val need = linkedMapOf<String, Need>()
        for (meal in meals) {
            for (ing in meal.ingredients) {
                val base = baseUnitOf(ing.unit)
                val key = keyOf(ing.name, base.unit)
                val entry = need.getOrPut(key) { Need(ing, 0.0) }
                entry.baseAmount += ing.amount * servings * base.factor
            }
        }

        // 2) Cộng dồn các dòng tủ bếp trùng khóa rồi trừ, chỉ giữ phần còn thiếu
        val have = HashMap<String, Double>()
        for (p in pantry) {
            val base = baseUnitOf(p.unit)
            val key = keyOf(p.name, base.unit)
            have[key] = (have[key] ?: 0.0) + p.amount * base.factor
        }

        val result = mutableListOf<ShoppingItem>()
        for ((key, entry) in need) {
            val ing = entry.first
            val missingBase = entry.baseAmount - (have[key] ?: 0.0)
            if (missingBase > 1e-9) {
                // Đổi lại về đơn vị của nguyên liệu đầu tiên để hiển thị và tính tiền (giá theo đơn vị đó)
                val missing = missingBase / baseUnitOf(ing.unit).factor
                result += ShoppingItem(
                    name = ing.name,
                    amount = missing,
                    unit = ing.unit,
                    group = ing.group,
                    cost = (missing * ing.unitPrice).roundToLong(),
                )
            }
        }
        return result
    }

    private fun keyOf(name: String, baseUnit: String) = name.trim().lowercase() + "|" + baseUnit
}
