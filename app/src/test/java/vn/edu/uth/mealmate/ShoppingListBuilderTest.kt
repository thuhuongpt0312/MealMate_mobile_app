package vn.edu.uth.mealmate

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.edu.uth.mealmate.data.model.FoodGroup
import vn.edu.uth.mealmate.data.model.Ingredient
import vn.edu.uth.mealmate.data.model.Meal
import vn.edu.uth.mealmate.data.model.MealSlot
import vn.edu.uth.mealmate.data.model.PantryItem
import vn.edu.uth.mealmate.domain.ShoppingListBuilder

class ShoppingListBuilderTest {
    private val rice = Ingredient("Gạo thơm", 100.0, "g", FoodGroup.PANTRY, 25)
    private fun meal(id: String) = Meal(id, "Cơm", MealSlot.DINNER, 20, 30_000, 500, listOf(rice))

    @Test
    fun mergesSameIngredientAcrossMeals() {
        val list = ShoppingListBuilder.build(listOf(meal("a"), meal("b")), 3, emptyList())
        assertEquals(1, list.size)
        assertEquals(600.0, list[0].amount, 0.001)
        assertEquals(15_000L, list[0].cost)
    }

    @Test
    fun skipsIngredientsFullyInPantry() {
        val list = ShoppingListBuilder.build(listOf(meal("a")), 3, listOf(PantryItem("Gạo thơm", 1000.0, "g")))
        assertTrue(list.isEmpty())
    }

    @Test
    fun buysOnlyMissingAmount() {
        val list = ShoppingListBuilder.build(listOf(meal("a")), 3, listOf(PantryItem("Gạo thơm", 100.0, "g")))
        assertEquals(200.0, list[0].amount, 0.001)
    }

    @Test
    fun differentUnitKindsAreNotDeducted() {
        // "quả" và "g" là hai loại đơn vị khác nhau nên không trừ cho nhau
        val egg = Ingredient("Trứng", 2.0, "g", FoodGroup.DAIRY, 10)
        val m = Meal("e", "Trứng", MealSlot.BREAKFAST, 5, 10_000, 100, listOf(egg))
        val list = ShoppingListBuilder.build(listOf(m), 1, listOf(PantryItem("Trứng", 5.0, "quả")))
        assertEquals(1, list.size)
        assertEquals(2.0, list[0].amount, 0.001)
    }

    @Test
    fun oneKgInPantryCoversHundredGrams() {
        val list = ShoppingListBuilder.build(listOf(meal("a")), 1, listOf(PantryItem("Gạo thơm", 1.0, "kg")))
        assertTrue(list.isEmpty())
    }

    @Test
    fun deductsHundredGramsFromOneKgNeed() {
        val flour = Ingredient("Bột mì", 1.0, "kg", FoodGroup.PANTRY, 20_000)
        val m = Meal("f", "Bánh", MealSlot.SNACK, 30, 20_000, 300, listOf(flour))
        val list = ShoppingListBuilder.build(listOf(m), 1, listOf(PantryItem("bột mì", 100.0, "g")))
        assertEquals(0.9, list[0].amount, 0.001)
        assertEquals("kg", list[0].unit)
        assertEquals(18_000L, list[0].cost)
    }

    @Test
    fun sumsDuplicatePantryRows() {
        val list = ShoppingListBuilder.build(
            listOf(meal("a")), 3,
            listOf(PantryItem("Gạo thơm", 100.0, "g"), PantryItem("gạo thơm", 0.1, "kg")),
        )
        assertEquals(100.0, list[0].amount, 0.001)
    }
}
