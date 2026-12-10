package com.capistat.sms

import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SmsCaptureModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("SmsCapture")

    Function("configure") { apiUrl: String, accessToken: String, refreshToken: String ->
      Store.prefs(context).edit()
        .putString("apiUrl", apiUrl)
        .putString("accessToken", accessToken)
        .putString("refreshToken", refreshToken)
        .apply()
    }

    // on log out: forget the sign-in and the message list
    Function("clear") { Store.prefs(context).edit().clear().apply() }

    Function("setEnabled") { enabled: Boolean -> Store.prefs(context).edit().putBoolean("enabled", enabled).apply() }
    Function("isEnabled") { Store.prefs(context).getBoolean("enabled", true) }
    Function("history") { Store.history(context).toString() }

    // runs a made-up message through the same path as a real SMS
    Function("test") { sender: String, body: String -> SmsReceiver.capture(context, sender, body) }

    Function("isBatteryUnrestricted") {
      (context.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(context.packageName)
    }
    Function("openBatterySettings") {
      context.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}
