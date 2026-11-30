package com.falcon.ofis;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/**
 * v1.89 kabuk 7: paylaşılan dekont okunup kaydedilirken ön plan servisi. Bildirim «📲 Dekont işleniyor…» görünür; Android süreci
 * arka planda (program aşağı alınınca ya da son uygulamalardan kaydırılınca) öldürmez, WebView'deki okuma + kayıt biter.
 * JS işi bitince FalconShare.busy(false) ile durdurur; unutulursa 10 dk sonra kendiliğinden durur.
 */
public class FalconWork extends Service implements Runnable {
    static final String CH = "falcon_is";
    static final int ID = 7107;
    private static final long MAX_MS = 10 * 60 * 1000L;
    private final Handler h = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock lock;

    static void start(Context c, String text) {
        try {
            Intent i = new Intent(c.getApplicationContext(), FalconWork.class);
            i.putExtra("t", text == null ? "" : text);
            if (Build.VERSION.SDK_INT >= 26) c.getApplicationContext().startForegroundService(i);
            else c.getApplicationContext().startService(i);
        } catch (Throwable t) {
            // Android 12+: arka plandayken başlatılamaz — iş yine de sürer (kalıcı sıra açılışta tamamlar)
        }
    }

    static void stop(Context c) {
        try { c.getApplicationContext().stopService(new Intent(c.getApplicationContext(), FalconWork.class)); } catch (Throwable t) { /* yok */ }
    }

    private static String lang(Context c) {
        try {
            String l = FalconNative.prefs(c).getString("lang", "");
            if (l == null || l.isEmpty()) l = java.util.Locale.getDefault().getLanguage();
            return l;
        } catch (Throwable t) { return "tr"; }
    }

    private Notification build(String text) {
        String l = lang(this);
        String title = l.startsWith("ar") ? "📲 جارٍ معالجة الإيصال…" : l.startsWith("en") ? "📲 Processing receipt…" : "📲 Dekont işleniyor…";
        String body = text != null && !text.isEmpty() ? text
            : l.startsWith("ar") ? "تتم القراءة والحفظ في الخلفية" : l.startsWith("en") ? "Reading and saving in the background" : "Okuma ve kayıt arka planda sürüyor";
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "Falcon Ofis", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.setAction(Intent.ACTION_MAIN);
        open.addCategory(Intent.CATEGORY_LAUNCHER);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT : PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        int icon = getApplicationInfo().icon;
        b.setSmallIcon(icon != 0 ? icon : android.R.drawable.stat_sys_download).setContentTitle(title).setContentText(body)
            .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(pi).setProgress(0, 0, true);
        return b.build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String t = intent != null ? intent.getStringExtra("t") : "";
        try {
            Notification n = build(t);
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(ID, n);
        } catch (Throwable e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            if (lock == null) {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "falcon:is");
                lock.setReferenceCounted(false);
            }
            lock.acquire(MAX_MS);
        } catch (Throwable e) { /* yok */ }
        h.removeCallbacks(this);
        h.postDelayed(this, MAX_MS);
        return START_NOT_STICKY;
    }

    /** 10 dk güvenlik süresi doldu */
    @Override
    public void run() { stopSelf(); }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // program son uygulamalardan kaydırıldı: servis (ve süreç) iş bitene kadar sürer
    }

    @Override
    public void onDestroy() {
        h.removeCallbacks(this);
        try { if (lock != null && lock.isHeld()) lock.release(); } catch (Throwable e) { /* yok */ }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
