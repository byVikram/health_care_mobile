package com.karolahealth.app.phonehint

import android.app.Activity
import android.content.Intent
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.google.android.gms.auth.api.identity.GetPhoneNumberHintIntentRequest
import com.google.android.gms.auth.api.identity.Identity

/**
 * Google's Phone Number Hint: a system sheet listing the phone numbers on the device. The user taps one (or dismisses it); no
 * permission is involved. `request()` resolves with the number (e.g. "+919876543210") or null when nothing was picked.
 */
class PhoneHintModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context), ActivityEventListener {
    private var pending: Promise? = null

    init {
        context.addActivityEventListener(this)
    }

    override fun getName(): String = "PhoneHint"

    @ReactMethod
    fun request(promise: Promise) {
        val activity = context.currentActivity
        if (activity == null || pending != null) {
            promise.resolve(null)
            return
        }
        pending = promise
        try {
            Identity.getSignInClient(activity)
                .getPhoneNumberHintIntent(GetPhoneNumberHintIntentRequest.builder().build())
                .addOnSuccessListener { result ->
                    try {
                        activity.startIntentSenderForResult(result.intentSender, REQUEST_CODE, null, 0, 0, 0)
                    } catch (error: Exception) {
                        finish(null)
                    }
                }
                .addOnFailureListener { finish(null) }
        } catch (error: Exception) {
            finish(null)
        }
    }

    private fun finish(number: String?) {
        val promise = pending
        pending = null
        promise?.resolve(number)
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != REQUEST_CODE) return
        val number = try {
            if (resultCode == Activity.RESULT_OK && data != null) Identity.getSignInClient(activity).getPhoneNumberFromIntent(data) else null
        } catch (error: Exception) {
            null
        }
        finish(number)
    }

    override fun onNewIntent(intent: Intent) {}

    companion object {
        private const val REQUEST_CODE = 7311
    }
}

class PhoneHintPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(PhoneHintModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
