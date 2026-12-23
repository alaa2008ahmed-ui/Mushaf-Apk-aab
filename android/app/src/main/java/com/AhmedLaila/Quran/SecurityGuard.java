package com.AhmedLaila.Quran;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.webkit.WebView;
import java.security.MessageDigest;

/**
 * Lightweight runtime protections for release builds with zero startup overhead.
 * Intentionally kept out of proguard-rules.pro -keep rules so R8 obfuscates/inlines it.
 */
final class SecurityGuard {
    private static final String EXPECTED_PACKAGE = "com.AhmedLaila.Quran";

    /**
     * Optional SHA-256 signing certificate allowlist (uppercase hex without colons).
     * Leave empty until the exact Play App Signing / release keystore SHA-256 values
     * are added, so legitimate Play Store and direct signed builds are never blocked.
     */
    private static final String[] ALLOWED_CERT_SHA256 = new String[] {};

    private SecurityGuard() {}

    static boolean applyLaunchProtections(Activity activity) {
        if (activity == null) {
            return true;
        }
        try {
            boolean isDebuggable = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            if (isDebuggable) {
                return true;
            }

            // Lock down remote Chrome DevTools WebView inspection in release builds.
            try {
                WebView.setWebContentsDebuggingEnabled(false);
            } catch (Throwable ignored) {}

            // Prevent simple repackaging under a modified package identifier.
            String runtimePkg = activity.getPackageName();
            if (runtimePkg == null || !EXPECTED_PACKAGE.equals(runtimePkg)) {
                return false;
            }

            // Optional signing certificate check (active only once fingerprints are configured).
            if (ALLOWED_CERT_SHA256.length > 0 && !isSignatureAllowed(activity)) {
                return false;
            }
        } catch (Throwable ignored) {
            // Never crash legitimate users if an OEM ROM restricts package metadata queries.
        }
        return true;
    }

    private static boolean isSignatureAllowed(Activity activity) {
        try {
            PackageManager pm = activity.getPackageManager();
            String pkg = activity.getPackageName();
            Signature[] signatures;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (info == null || info.signingInfo == null) {
                    return false;
                }
                signatures = info.signingInfo.hasMultipleSigners()
                    ? info.signingInfo.getApkContentsSigners()
                    : info.signingInfo.getSigningCertificateHistory();
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                if (info == null) {
                    return false;
                }
                @SuppressWarnings("deprecation")
                Signature[] legacy = info.signatures;
                signatures = legacy;
            }

            if (signatures == null || signatures.length == 0) {
                return false;
            }

            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (Signature sig : signatures) {
                if (sig == null) continue;
                byte[] digest = md.digest(sig.toByteArray());
                md.reset();
                String hex = toUpperHex(digest);
                for (String allowed : ALLOWED_CERT_SHA256) {
                    if (allowed != null && allowed.replace(":", "").trim().equalsIgnoreCase(hex)) {
                        return true;
                    }
                }
            }
            return false;
        } catch (Throwable ignored) {
            return true;
        }
    }

    private static String toUpperHex(byte[] bytes) {
        char[] hexChars = "0123456789ABCDEF".toCharArray();
        char[] out = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xFF;
            out[i * 2] = hexChars[v >>> 4];
            out[i * 2 + 1] = hexChars[v & 0x0F];
        }
        return new String(out);
    }
}
