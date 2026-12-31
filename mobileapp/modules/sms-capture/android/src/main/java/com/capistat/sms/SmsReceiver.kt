package com.capistat.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import java.util.UUID
import java.util.concurrent.TimeUnit

class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    // a long SMS arrives in parts
    Telephony.Sms.Intents.getMessagesFromIntent(intent)
      .groupBy { it.displayOriginatingAddress ?: "" }
      .forEach { (sender, parts) -> capture(context, sender, parts.joinToString("") { it.messageBody ?: "" }, parts.first().timestampMillis) }
  }

  companion object {
    // `at` is when the SMS reached the phone, so a late delivery is still booked on its own day
    fun capture(context: Context, sender: String, body: String, at: Long = System.currentTimeMillis()): Boolean {
      val prefs = Store.prefs(context)
      if (!prefs.getBoolean("enabled", true) || prefs.getString("refreshToken", null) == null) return false
      if (!SmsFilter.isTransaction(sender, body)) return false

      val id = UUID.randomUUID().toString()
      Store.add(context, id, sender, SmsFilter.AMOUNT.find(body)?.value ?: "")
      // WorkManager waits for a network and survives the app being closed
      WorkManager.getInstance(context).enqueue(
        OneTimeWorkRequestBuilder<SendSmsWorker>()
          .setInputData(workDataOf("id" to id, "sender" to sender, "body" to body, "at" to at))
          .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
          .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
          .build()
      )
      return true
    }
  }
}
