package com.dailyjokesfeed

import android.content.Intent
import android.os.Bundle
import android.util.Log
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import expo.modules.ReactActivityDelegateWrapper
import io.branch.interfaces.IBranchLoggingCallbacks
import io.branch.referral.Branch
import io.branch.referral.BranchLogger
import io.branch.rnbranch.RNBranchModule

class MainActivity : ReactActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        setTheme(R.style.AppTheme) // Required for expo-splash-screen
        super.onCreate(null)
        Branch.getAutoInstance(this) // Initialize Branch SDK
    }

    override fun onStart() {
        super.onStart()
        Branch.enableLogging(BranchLogger.BranchLogLevel.VERBOSE)

        // Logging callbacks
        val loggingCallbacks = IBranchLoggingCallbacks { logMessage, severityConstantName ->
            Log.v("BranchSDK", logMessage)
        }
        Branch.enableLogging(loggingCallbacks)
    }

    override fun getMainComponentName(): String = "main"

    override fun createReactActivityDelegate(): ReactActivityDelegate {
        return ReactActivityDelegateWrapper(
            this,
            BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
            object : DefaultReactActivityDelegate(
                this,
                mainComponentName,
                fabricEnabled
            ) {}
        )
    }
}
