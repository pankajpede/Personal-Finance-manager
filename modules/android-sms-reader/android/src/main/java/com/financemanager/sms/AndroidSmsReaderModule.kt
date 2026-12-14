package com.financemanager.sms

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Telephony
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AndroidSmsReaderModule : Module() {
  private var smsReceiver: BroadcastReceiver? = null

  private val reactContext: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "React context unavailable", null)

  override fun definition() = ModuleDefinition {
    Name("AndroidSmsReader")

    Events("onSmsReceived")

    OnStartObserving {
      registerSmsReceiver()
    }

    OnStopObserving {
      unregisterSmsReceiver()
    }

    OnDestroy {
      unregisterSmsReceiver()
    }

    AsyncFunction("readRecentSmsAsync") { sinceTimestampMs: Long, limit: Int ->
      if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw CodedException("ERR_PERMISSION_DENIED", "READ_SMS permission has not been granted", null)
      }

      val results = mutableListOf<Map<String, Any>>()
      val projection = arrayOf(
        Telephony.Sms.Inbox.ADDRESS,
        Telephony.Sms.Inbox.BODY,
        Telephony.Sms.Inbox.DATE
      )
      val selection = "${Telephony.Sms.Inbox.DATE} >= ?"
      val selectionArgs = arrayOf(sinceTimestampMs.toString())
      val sortOrder = "${Telephony.Sms.Inbox.DATE} DESC"

      reactContext.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        projection,
        selection,
        selectionArgs,
        sortOrder
      )?.use { cursor ->
        val addressIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.Inbox.ADDRESS)
        val bodyIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.Inbox.BODY)
        val dateIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.Inbox.DATE)

        while (cursor.moveToNext() && results.size < limit) {
          val sender = cursor.getString(addressIdx) ?: ""
          val body = cursor.getString(bodyIdx) ?: ""
          val timestampMs = cursor.getLong(dateIdx)
          if (sender.isNotBlank() && body.isNotBlank()) {
            results.add(
              mapOf(
                "sender" to sender,
                "body" to body,
                "timestampMs" to timestampMs
              )
            )
          }
        }
      }

      results
    }
  }

  private fun registerSmsReceiver() {
    if (smsReceiver != null) return
    val ctx = appContext.reactContext ?: return
    if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECEIVE_SMS) != PackageManager.PERMISSION_GRANTED) {
      return
    }

    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        if (intent?.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (messages.isEmpty()) return

        val groupedBySender = linkedMapOf<String, StringBuilder>()
        var latestTimestamp = System.currentTimeMillis()

        for (sms in messages) {
          val sender = sms.originatingAddress ?: continue
          val body = sms.messageBody ?: continue
          latestTimestamp = sms.timestampMillis
          groupedBySender.getOrPut(sender) { StringBuilder() }.append(body)
        }

        for ((sender, bodyBuilder) in groupedBySender) {
          sendEvent(
            "onSmsReceived",
            mapOf(
              "sender" to sender,
              "body" to bodyBuilder.toString(),
              "timestampMs" to latestTimestamp
            )
          )
        }
      }
    }

    val filter = IntentFilter(Telephony.Sms.Intents.SMS_RECEIVED_ACTION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ctx.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
    } else {
      @Suppress("DEPRECATION")
      ctx.registerReceiver(receiver, filter)
    }
    smsReceiver = receiver
  }

  private fun unregisterSmsReceiver() {
    val receiver = smsReceiver ?: return
    try {
      appContext.reactContext?.unregisterReceiver(receiver)
    } catch (_: IllegalArgumentException) {
      // Receiver was not registered
    } finally {
      smsReceiver = null
    }
  }
}
