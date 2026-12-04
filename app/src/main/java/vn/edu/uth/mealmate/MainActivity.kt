package vn.edu.uth.mealmate

import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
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
        requestLocalNetworkIfNeeded()
        enableEdgeToEdge()
        setContent {
            MealMateTheme {
                MealMateApp()
            }
        }
    }

    /**
     * Trên máy ảo / thiết bị Android 17 (API 37+), quyền ACCESS_LOCAL_NETWORK là quyền runtime
     * bắt buộc phải xin cấp phép để kết nối tới backend local (10.0.2.2 hoặc IP LAN).
     */
    private fun requestLocalNetworkIfNeeded() {
        val perm = "android.permission.ACCESS_LOCAL_NETWORK"
        val permInfo = runCatching { packageManager.getPermissionInfo(perm, 0) }.getOrNull() ?: return
        if (permInfo.name == perm &&
            ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED
        ) {
            ActivityCompat.requestPermissions(this, arrayOf(perm), 1001)
        }
    }
}
