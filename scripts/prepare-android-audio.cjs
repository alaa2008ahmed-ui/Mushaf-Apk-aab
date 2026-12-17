const fs = require('fs');
const path = require('path');

// Configuration
const SOURCE_DIR = path.join(__dirname, '../public/assets/audio');
const DEST_DIR = path.join(__dirname, '../android/app/src/main/res/raw');

const JAVA_RESERVED_KEYWORDS = new Set([
    '_', 'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch',
    'char', 'class', 'const', 'continue', 'default', 'do', 'double', 'else',
    'enum', 'extends', 'final', 'finally', 'float', 'for', 'goto', 'if',
    'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native',
    'new', 'package', 'private', 'protected', 'public', 'return', 'short',
    'static', 'strictfp', 'super', 'switch', 'synchronized', 'this', 'throw',
    'throws', 'transient', 'try', 'void', 'volatile', 'while',
    'true', 'false', 'null', 'var', 'yield', 'record', 'sealed', 'permits',
]);

function isValidAndroidResourceBase(baseName) {
    return (
        typeof baseName === 'string' &&
        /^[a-z][a-z0-9_]*$/.test(baseName) &&
        !JAVA_RESERVED_KEYWORDS.has(baseName)
    );
}

async function prepareAudio() {
    console.log('--- Starting Audio Preparation ---');

    if (!fs.existsSync(SOURCE_DIR)) {
        console.log(`Creating directory: ${SOURCE_DIR}`);
        fs.mkdirSync(SOURCE_DIR, { recursive: true });
    }

    try {
        if (!fs.existsSync(DEST_DIR)) {
            fs.mkdirSync(DEST_DIR, { recursive: true });
        }

        // Clean up any stale or invalid Android res/raw filenames (e.g., "_.mp3" from stripped non-ASCII names)
        for (const existing of fs.readdirSync(DEST_DIR)) {
            const ext = path.extname(existing);
            const base = existing.slice(0, existing.length - ext.length);
            if (!isValidAndroidResourceBase(base)) {
                fs.unlinkSync(path.join(DEST_DIR, existing));
                console.log(`Removed invalid Android res/raw file: ${existing}`);
            }
        }

        const seenRawBases = new Set();
        const files = fs.readdirSync(SOURCE_DIR);
        files.forEach(file => {
            const ext = path.extname(file).toLowerCase();
            if (ext !== '.mp3' && ext !== '.wav' && ext !== '.ogg') {
                return;
            }

            const origBase = file.slice(0, file.length - ext.length);
            // WebView audio files with non-ASCII (e.g., Arabic) filenames are served directly from
            // dist/assets/audio (and Capacitor assets/public/assets/audio) and must not enter res/raw.
            if (/[^\x00-\x7F]/.test(origBase)) {
                console.log(`Skipped non-ASCII web audio for res/raw: ${file}`);
                return;
            }

            let sanitizedBase = origBase
                .toLowerCase()
                .replace(/\s+/g, '_')
                .replace(/[^a-z0-9_]/g, '')
                .replace(/^_+|_+$/g, '');

            if (!sanitizedBase || !/[a-z0-9]/.test(sanitizedBase)) {
                console.log(`Skipped empty/invalid Android resource name: ${file}`);
                return;
            }

            if (/^\d/.test(sanitizedBase) || JAVA_RESERVED_KEYWORDS.has(sanitizedBase)) {
                sanitizedBase = 'sound_' + sanitizedBase;
            }

            if (!isValidAndroidResourceBase(sanitizedBase) || seenRawBases.has(sanitizedBase)) {
                return;
            }
            seenRawBases.add(sanitizedBase);

            const sourcePath = path.join(SOURCE_DIR, file);
            const destFilename = `${sanitizedBase}${ext}`;
            const destPath = path.join(DEST_DIR, destFilename);
            fs.copyFileSync(sourcePath, destPath);
            console.log(`Copied: ${file} -> res/raw/${destFilename}`);
        });

    } catch (e) {
        console.warn(`Warning: Could not copy to Android dir. This is normal if the Android platform is not added yet.`);
    }
    
    // Remove duplicate ASCII audio files from Android assets/public/assets/audio since res/raw already holds them
    cleanDuplicateAndroidWebAudio();

    // Prevent Android AAPT2 "Duplicate resources" errors (e.g. ic_stat_name.xml vs ic_stat_name.png)
    sanitizeAndroidResources();

    // Ensure Capacitor LocalNotifications plugin retains wake lock and alarm attributes
    patchCapacitorNotifications();

    console.log('--- Audio Preparation Complete ---');
}

function cleanDuplicateAndroidWebAudio() {
    try {
        const androidWebAudioDir = path.join(__dirname, '../android/app/src/main/assets/public/assets/audio');
        if (fs.existsSync(DEST_DIR) && fs.existsSync(androidWebAudioDir)) {
            const rawBases = new Set(
                fs.readdirSync(DEST_DIR).map(f => path.basename(f, path.extname(f)).toLowerCase())
            );
            let removed = 0;
            for (const entry of fs.readdirSync(androidWebAudioDir)) {
                const ext = path.extname(entry);
                const base = entry.slice(0, entry.length - ext.length).toLowerCase();
                if (rawBases.has(base)) {
                    fs.unlinkSync(path.join(androidWebAudioDir, entry));
                    removed++;
                }
            }
            if (removed > 0) {
                console.log(`Deduplicated ${removed} audio file(s) from android assets/public/assets/audio (kept single copy in res/raw)`);
            }
        }
        const androidAiStudioDir = path.join(__dirname, '../android/app/src/main/assets/public/assets/aistudio');
        if (fs.existsSync(androidAiStudioDir)) {
            fs.rmSync(androidAiStudioDir, { recursive: true, force: true });
        }
    } catch (e) {
        console.warn('Warning while deduplicating Android web audio:', e);
    }
}

function sanitizeAndroidResources() {
    try {
        const resDir = path.join(__dirname, '../android/app/src/main/res');
        if (!fs.existsSync(resDir)) return;

        // 1. ic_stat_name.png already exists in density-qualified folders (drawable-mdpi..xxxhdpi).
        // Remove unqualified drawable/ic_stat_name.* and drawable-nodpi/ic_stat_name.* so they never
        // collide with CI-generated or leftover ic_stat_name.xml in res/drawable/.
        const hasDensityStatIcon = fs.existsSync(path.join(resDir, 'drawable-hdpi', 'ic_stat_name.png'));
        if (hasDensityStatIcon) {
            const redundantStatFiles = [
                path.join(resDir, 'drawable', 'ic_stat_name.png'),
                path.join(resDir, 'drawable', 'ic_stat_name.xml'),
                path.join(resDir, 'drawable-nodpi', 'ic_stat_name.png'),
                path.join(resDir, 'drawable-nodpi', 'ic_stat_name.xml'),
            ];
            for (const filePath of redundantStatFiles) {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                    console.log(`Removed redundant/conflicting resource: ${path.relative(resDir, filePath)}`);
                }
            }
        }

        // 2. Scan all drawable* and mipmap* folders for any same-name duplicate extensions (e.g. foo.xml + foo.png)
        const subdirs = fs.readdirSync(resDir, { withFileTypes: true })
            .filter(d => d.isDirectory() && (d.name.startsWith('drawable') || d.name.startsWith('mipmap')))
            .map(d => path.join(resDir, d.name));

        for (const dir of subdirs) {
            const entries = fs.readdirSync(dir);
            const byBaseName = new Map();
            for (const entry of entries) {
                const ext = path.extname(entry).toLowerCase();
                if (!['.xml', '.png', '.jpg', '.jpeg', '.webp'].includes(ext)) continue;
                const base = entry.slice(0, entry.length - ext.length).replace(/\.9$/, '');
                if (!byBaseName.has(base)) byBaseName.set(base, []);
                byBaseName.get(base).push(entry);
            }
            for (const [base, files] of byBaseName.entries()) {
                if (files.length > 1) {
                    // Prefer custom PNG/WebP icon over auto-generated XML fallback when both exist in the same folder
                    const preferred = files.find(f => f.endsWith('.png')) || files.find(f => f.endsWith('.webp')) || files[0];
                    for (const f of files) {
                        if (f !== preferred) {
                            fs.unlinkSync(path.join(dir, f));
                            console.log(`Resolved duplicate resource in ${path.basename(dir)}: removed ${f}, kept ${preferred}`);
                        }
                    }
                }
            }
        }
    } catch (e) {
        console.warn('Warning while sanitizing Android resources:', e);
    }
}

function patchCapacitorNotifications() {
    try {
        const chanMgrPath = path.join(__dirname, '../node_modules/@capacitor/local-notifications/android/src/main/java/com/capacitorjs/plugins/localnotifications/NotificationChannelManager.java');
        if (fs.existsSync(chanMgrPath)) {
            let content = fs.readFileSync(chanMgrPath, 'utf8');
            if (content.includes('AudioAttributes.USAGE_NOTIFICATION')) {
                content = content.replace(
                    '.setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)\n                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)\n                    .build()',
                    '.setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)\n                    .setUsage(AudioAttributes.USAGE_ALARM)\n                    .setFlags(AudioAttributes.FLAG_AUDIBILITY_ENFORCED)\n                    .build()'
                );
                fs.writeFileSync(chanMgrPath, content, 'utf8');
                console.log('Patched NotificationChannelManager with USAGE_ALARM');
            }
        }

        const pubPath = path.join(__dirname, '../node_modules/@capacitor/local-notifications/android/src/main/java/com/capacitorjs/plugins/localnotifications/TimedNotificationPublisher.java');
        if (fs.existsSync(pubPath)) {
            let pubContent = fs.readFileSync(pubPath, 'utf8');
            
            // Generate full clean content for TimedNotificationPublisher
            const newPubContent = `package com.capacitorjs.plugins.localnotifications;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import java.text.SimpleDateFormat;
import java.util.Date;

/**
 * Class used to create notification from timer event with background wake lock & direct alarm playback
 */
public class TimedNotificationPublisher extends BroadcastReceiver {

    public static String NOTIFICATION_KEY = "NotificationPublisher.notification";
    public static String CRON_KEY = "NotificationPublisher.cron";

    @Override
    public void onReceive(Context context, Intent intent) {
        // [MushafDirectMediaPlayer] Ensure wake lock is held during alarm presentation
        android.os.PowerManager pm = (android.os.PowerManager) context.getSystemService(Context.POWER_SERVICE);
        android.os.PowerManager.WakeLock wakeLock = null;
        if (pm != null) {
            try {
                wakeLock = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "Mushaf:AdhanWakeLock");
                wakeLock.acquire(120000); // 2 minutes wake lock for full adhan & reminders
            } catch (Exception ignored) {}
        }

        NotificationManager notificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        Notification notification;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notification = intent.getParcelableExtra(NOTIFICATION_KEY, Notification.class);
        } else {
            notification = getParcelableExtraLegacy(intent, NOTIFICATION_KEY);
        }

        if (notification != null) {
            notification.when = System.currentTimeMillis();
            notification.flags |= Notification.FLAG_AUTO_CANCEL;
            notification.flags |= Notification.FLAG_SHOW_LIGHTS;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                notification.visibility = Notification.VISIBILITY_PUBLIC;
                notification.priority = Notification.PRIORITY_MAX;
                notification.category = Notification.CATEGORY_ALARM;
            }
        }

        int id = intent.getIntExtra(LocalNotificationManager.NOTIFICATION_INTENT_KEY, Integer.MIN_VALUE);
        if (id == Integer.MIN_VALUE) {
            Logger.error(Logger.tags("LN"), "No valid id supplied", null);
        }
        NotificationStorage storage = new NotificationStorage(context);
        JSObject notificationJson = storage.getSavedNotificationAsJSObject(Integer.toString(id));
        LocalNotificationsPlugin.fireReceived(notificationJson);

        boolean handledNatively = false;
        if (id >= 7000 && id < 9000) {
            try {
                Class<?> receiverCls = Class.forName("com.AhmedLaila.Quran.PrayerSilentReceiver");
                java.lang.reflect.Method m = receiverCls.getMethod("handleLocalNotificationTrigger", Context.class, int.class, boolean.class);
                Object res = m.invoke(null, context, id, id < 8000);
                if (res instanceof Boolean && ((Boolean) res)) {
                    handledNatively = true;
                }
            } catch (Exception ignored) {}
        }

        if (!handledNatively && notification != null) {
            notificationManager.notify(id, notification);
        }

        // Release wake lock safely after notification dispatch
        if (wakeLock != null && wakeLock.isHeld()) {
            try { wakeLock.release(); } catch (Exception ignored) {}
        }

        if (!rescheduleNotificationIfNeeded(context, intent, id)) {
            storage.deleteNotification(Integer.toString(id));
        }
    }

    @SuppressWarnings("deprecation")
    private Notification getParcelableExtraLegacy(Intent intent, String string) {
        return intent.getParcelableExtra(NOTIFICATION_KEY);
    }

    private boolean rescheduleNotificationIfNeeded(Context context, Intent intent, int id) {
        String dateString = intent.getStringExtra(CRON_KEY);

        if (dateString != null) {
            DateMatch date = DateMatch.fromMatchString(dateString);
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);

            long trigger = date.nextTrigger(new Date());
            Intent clone = (Intent) intent.clone();
            int flags = PendingIntent.FLAG_CANCEL_CURRENT;
            if (android.os.Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                flags = flags | PendingIntent.FLAG_MUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getBroadcast(context, id, clone, flags);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                Logger.warn(
                    "Capacitor/LocalNotification",
                    "Exact alarms not allowed in user settings. Notification scheduled with non-exact alarm."
                );
                alarmManager.set(AlarmManager.RTC, trigger, pendingIntent);
            } else {
                alarmManager.setExact(AlarmManager.RTC, trigger, pendingIntent);
            }
            SimpleDateFormat sdf = new SimpleDateFormat("yyyy/MM/dd HH:mm:ss");
            Logger.debug(Logger.tags("LN"), "notification " + id + " will next fire at " + sdf.format(new Date(trigger)));
            return true;
        }

        return false;
    }
}
`;
            fs.writeFileSync(pubPath, newPubContent, 'utf8');
            console.log('Patched TimedNotificationPublisher with direct MediaPlayer, WakeLock and VISIBILITY_PUBLIC');
        }
    } catch (e) {
        console.warn('Could not patch Capacitor notifications:', e);
    }
}

prepareAudio();
