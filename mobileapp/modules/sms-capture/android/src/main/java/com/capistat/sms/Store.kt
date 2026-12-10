package com.capistat.sms

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

// App-private preferences: the receiver runs without JavaScript, so it needs its own copy of the sign-in.
object Store {
  private const val MAX_HISTORY = 20

  fun prefs(context: Context) = context.getSharedPreferences("capistat_sms", Context.MODE_PRIVATE)

  @Synchronized
  fun history(context: Context): JSONArray = JSONArray(prefs(context).getString("history", "[]"))

  @Synchronized
  fun add(context: Context, id: String, sender: String, amount: String) {
    val next = JSONArray().put(
      JSONObject().put("id", id).put("sender", sender).put("amount", amount).put("time", System.currentTimeMillis()).put("status", "waiting")
    )
    val old = history(context)
    for (i in 0 until minOf(old.length(), MAX_HISTORY - 1)) next.put(old.getJSONObject(i))
    prefs(context).edit().putString("history", next.toString()).apply()
  }

  @Synchronized
  fun setStatus(context: Context, id: String, status: String) {
    val list = history(context)
    for (i in 0 until list.length()) {
      val item = list.getJSONObject(i)
      if (item.getString("id") == id) item.put("status", status)
    }
    prefs(context).edit().putString("history", list.toString()).apply()
  }
}
