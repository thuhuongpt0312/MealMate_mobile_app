package vn.edu.uth.mealmate

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import vn.edu.uth.mealmate.data.local.FavoritesStore
import vn.edu.uth.mealmate.data.local.NotificationPrefsStore
import vn.edu.uth.mealmate.data.session.SessionManager
import vn.edu.uth.mealmate.navigation.MealMateApp
import vn.edu.uth.mealmate.notifications.MealMateNotifier
import vn.edu.uth.mealmate.ui.theme.MealMateTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        SessionManager.init(applicationContext)
        FavoritesStore.init(applicationContext)
        NotificationPrefsStore.init(applicationContext)
        MealMateNotifier.initChannels(applicationContext)
        enableEdgeToEdge()
        setContent {
            MealMateTheme {
                MealMateApp()
            }
        }
    }
}
