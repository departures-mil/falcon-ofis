package com.falcon.ofis;

import android.app.Activity;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.io.File;
import java.io.RandomAccessFile;

/** v1.83 kabuk 6: JS adı window.FalconShare — paylaşılan dosyaları sayfaya verir.
 *  v1.89 kabuk 7: busy(on, metin) — dekont işlenirken ön plan servisi (FalconWork); program aşağı alınsa / kapatılsa da süreç yaşar. */
public class FalconShare {
    private final Activity activity;

    FalconShare(Activity a) { activity = a; }

    public static void attach(Activity a, WebView web) {
        try {
            web.addJavascriptInterface(new FalconShare(a), "FalconShare");
        } catch (Throwable t) {
            // yok say
        }
    }

    @JavascriptInterface
    public int level() { return 7; }

    /** Bekleyen paylaşımlar (JSON dizi) — alınınca liste boşalır; dosyalar `remove` çağrılana kadar durur. */
    @JavascriptInterface
    public synchronized String take() {
        String v = FalconNative.prefs(activity).getString("shared", "[]");
        FalconNative.prefs(activity).edit().putString("shared", "[]").apply();
        return v;
    }

    /** Alınmamış paylaşım var mı (yoklama için ucuz) */
    @JavascriptInterface
    public boolean pending() {
        String v = FalconNative.prefs(activity).getString("shared", "[]");
        return v.length() > 2;
    }

    private File own(String path) throws Exception {
        File dir = new File(activity.getFilesDir(), "paylasilan").getCanonicalFile();
        File f = new File(path).getCanonicalFile();
        if (!f.getPath().startsWith(dir.getPath() + File.separator)) throw new SecurityException("path");
        return f;
    }

    /** Dosyanın bir parçası (base64); büyük dosyalar parça parça okunur. */
    @JavascriptInterface
    public String read(String path, long offset, int len) {
        RandomAccessFile r = null;
        try {
            File f = own(path);
            r = new RandomAccessFile(f, "r");
            long left = r.length() - offset;
            if (left <= 0) return "";
            int n = (int) Math.min(Math.min(len, 2 * 1024 * 1024), left);
            byte[] b = new byte[n];
            r.seek(offset);
            r.readFully(b);
            return Base64.encodeToString(b, Base64.NO_WRAP);
        } catch (Throwable t) {
            return null;
        } finally {
            try { if (r != null) r.close(); } catch (Throwable ignored) {}
        }
    }

    /** İş sürüyor (true) / bitti (false). Metin bildirimde görünür. */
    @JavascriptInterface
    public boolean busy(boolean on, String text) {
        try {
            if (on) FalconWork.start(activity, text == null ? "" : text); else FalconWork.stop(activity);
            return true;
        } catch (Throwable t) { return false; }
    }

    @JavascriptInterface
    public boolean remove(String path) {
        try { return own(path).delete(); } catch (Throwable t) { return false; }
    }
}
