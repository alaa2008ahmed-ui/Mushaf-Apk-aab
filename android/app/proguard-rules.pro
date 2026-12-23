# ==============================================================================
# R8 / ProGuard Configuration for com.AhmedLaila.Quran (Capacitor 8 / SDK 36)
# ==============================================================================

# Keep debug line numbers and generic attributes for Play Console crash deobfuscation
-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# ==============================================================================
# 1. Capacitor Core & WebView Bridge
# ==============================================================================
-keep class com.getcapacitor.** { *; }
-keep public class * extends com.getcapacitor.Plugin { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.Permission <methods>;
}
-keep @com.getcapacitor.NativePlugin public class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# ==============================================================================
# 2. App Native Plugin, Reflection Entrypoints, Receivers, Services & Widgets
# ==============================================================================
-keep class com.AhmedLaila.Quran.MainActivity { *; }
-keep class com.AhmedLaila.Quran.AutoSilentPlugin { *; }

# Invoked via Class.forName reflection from patched TimedNotificationPublisher
-keep class com.AhmedLaila.Quran.PrayerSilentReceiver { *; }
-keepclassmembers class com.AhmedLaila.Quran.PrayerSilentReceiver {
    public static boolean handleLocalNotificationTrigger(android.content.Context, int, boolean);
}

# Alarms, Playback Foreground Services & Home Screen Widgets
-keep class com.AhmedLaila.Quran.AdhanAlarmReceiver { *; }
-keep class com.AhmedLaila.Quran.AdhanPlaybackService { *; }
-keep class com.AhmedLaila.Quran.DailyWirdAlarmReceiver { *; }
-keep class com.AhmedLaila.Quran.AlertsGroupReceiver { *; }
-keep class com.AhmedLaila.Quran.QuranPlaybackKeepAliveService { *; }
-keep class com.AhmedLaila.Quran.PrayerAClassicWidgetProvider { *; }
-keep class com.AhmedLaila.Quran.PrayerCompactWidgetProvider { *; }
-keep class com.AhmedLaila.Quran.PrayerSinglePrayerWidgetProvider { *; }
-keep class com.AhmedLaila.Quran.PrayerWidgetProvider { *; }
-keep class com.AhmedLaila.Quran.WidgetConfigureActivity { *; }

# ==============================================================================
# 3. Installed Capacitor, Community & Google Sign-In Plugins
# ==============================================================================
# Official Capacitor plugins (app, browser, camera, filesystem, geolocation,
# haptics, keyboard, local-notifications, preferences, screen-orientation, share)
-keep class com.capacitorjs.plugins.** { *; }

# Community plugins (keep-awake, speech-recognition, text-to-speech)
-keep class com.getcapacitor.community.** { *; }

# Voice Recorder plugin (capacitor-voice-recorder)
-keep class com.tchvu3.capacitorvoicerecorder.** { *; }

# Google Sign-In (@capawesome/capacitor-google-sign-in) & Credential Manager
-keep class io.capawesome.capacitorjs.plugins.googlesignin.** { *; }
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }

# Geolocation library & Gson models (@capacitor/geolocation -> iongeolocation-android + gson)
-keep class io.ionic.libs.iongeolocationlib.** { *; }
-keepclassmembers,allowobfuscation class * {
    @com.google.gson.annotations.SerializedName <fields>;
}
-keepclassmembers class * extends com.google.gson.TypeAdapter { *; }
-keepclassmembers class * implements com.google.gson.TypeAdapterFactory { *; }
-keepclassmembers class * extends com.google.gson.reflect.TypeToken { *; }

# ==============================================================================
# 4. Cordova Plugins (cordova-plugin-local-notification & cordova-plugin-device)
# ==============================================================================
-keep public class * extends org.apache.cordova.CordovaPlugin {
    public <methods>;
    public <fields>;
}
-keep class org.apache.cordova.** { *; }
-keep class de.appplant.cordova.plugin.localnotification.** { *; }

# ==============================================================================
# 5. AndroidX, Parcelables, FileProvider & Safe Third-Party Suppressions
# ==============================================================================
-keep class androidx.core.content.FileProvider { *; }
-keepclassmembers class * implements android.os.Parcelable {
    public static final android.os.Parcelable$Creator *;
}

-dontwarn org.codehaus.mojo.animal_sniffer.IgnoreJRERequirement
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**

# ==============================================================================
# 6. Strip verbose/debug/info Android Log calls in release builds
# ==============================================================================
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

