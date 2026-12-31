package com.capistat.sms

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

class SendSmsWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    val context = applicationContext
    val prefs = Store.prefs(context)
    val id = inputData.getString("id") ?: return Result.failure()
    val apiUrl = prefs.getString("apiUrl", null)
    val refreshToken = prefs.getString("refreshToken", null)
    if (apiUrl == null || refreshToken == null) return Result.failure() // signed out meanwhile

    return try {
      val sms = JSONObject().put("sender", inputData.getString("sender")).put("smsContent", inputData.getString("body"))
      inputData.getLong("at", 0L).takeIf { it > 0 }?.let { sms.put("receivedAt", it) }
      var (code, _) = post("$apiUrl/sms/webhook", sms, prefs.getString("accessToken", null))
      if (code == 401) {
        val (refreshCode, text) = post("$apiUrl/users/refresh-token", JSONObject().put("refreshToken", refreshToken), null)
        val token = if (refreshCode == 200) JSONObject(text).optJSONObject("data")?.optString("accessToken") else null
        if (token.isNullOrEmpty() || token == "null") {
          if (refreshCode >= 500) return retry(id)
          Store.setStatus(context, id, "sign in again")
          return Result.failure()
        }
        prefs.edit().putString("accessToken", token).apply()
        code = post("$apiUrl/sms/webhook", sms, token).first
      }
      when {
        code == 201 -> done(id, "added")
        code == 200 -> done(id, "ignored")
        code >= 500 || code == 429 -> retry(id)
        else -> {
          Store.setStatus(context, id, "failed ($code)")
          Result.failure()
        }
      }
    } catch (e: IOException) {
      retry(id)
    }
  }

  private fun done(id: String, status: String): Result {
    Store.setStatus(applicationContext, id, status)
    return Result.success()
  }

  private fun retry(id: String): Result {
    if (runAttemptCount >= 10) {
      Store.setStatus(applicationContext, id, "failed")
      return Result.failure()
    }
    return Result.retry()
  }

  private fun post(url: String, body: JSONObject, token: String?): Pair<Int, String> {
    val connection = URL(url).openConnection() as HttpURLConnection
    try {
      connection.requestMethod = "POST"
      connection.connectTimeout = 15000
      connection.readTimeout = 30000
      connection.doOutput = true
      connection.setRequestProperty("Content-Type", "application/json")
      if (token != null) connection.setRequestProperty("Authorization", "Bearer $token")
      connection.outputStream.use { it.write(body.toString().toByteArray()) }
      val code = connection.responseCode
      val stream = if (code < 400) connection.inputStream else connection.errorStream
      return code to (stream?.bufferedReader()?.use { it.readText() } ?: "")
    } finally {
      connection.disconnect()
    }
  }
}
