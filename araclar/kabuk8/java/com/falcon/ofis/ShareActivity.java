package com.falcon.ofis;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;

/**
 * v1.83 kabuk 6/7: başka uygulamadan (Telegram, WhatsApp, Dosyalar, Gmail…) «Paylaş → Falcon Ofis».
 * Paylaşılan PDF / resimler uygulamanın kendi klasörüne bayt bayt kopyalanır (filesDir/paylasilan), liste
 * SharedPreferences'a yazılır ve uygulama açılır; sayfa FalconShare.take() ile alır ve kaydeder.
 */
public class ShareActivity extends Activity {
    static final long MAX = 25L * 1024 * 1024;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            Intent in = getIntent();
            LinkedHashSet<Uri> uris = new LinkedHashSet<>();
            String text = "";
            if (in != null) {
                String act = in.getAction();
                if (Intent.ACTION_SEND.equals(act)) {
                    Uri u = in.getParcelableExtra(Intent.EXTRA_STREAM);
                    if (u != null) uris.add(u);
                } else if (Intent.ACTION_SEND_MULTIPLE.equals(act)) {
                    ArrayList<Uri> l = in.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                    if (l != null) for (Uri u : l) if (u != null) uris.add(u);
                }
                if (in.getClipData() != null) {
                    for (int i = 0; i < in.getClipData().getItemCount(); i++) {
                        Uri u = in.getClipData().getItemAt(i).getUri();
                        if (u != null) uris.add(u);
                    }
                }
                CharSequence t = in.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (t != null) text = t.toString();
            }
            File dir = new File(getFilesDir(), "paylasilan");
            dir.mkdirs();
            JSONArray list = new JSONArray();
            ContentResolver cr = getContentResolver();
            long now = System.currentTimeMillis();
            int n = 0;
            for (Uri u : uris) {
                String name = nameOf(cr, u);
                String mime = "";
                try {
                    String type = cr.getType(u);
                    if (type != null) mime = type;
                } catch (Exception ignored) {}
                File f = new File(dir, now + "_" + (n++) + "_" + safe(name));
                File staged = File.createTempFile("share-", ".part", dir);
                long size = copy(cr, u, staged);
                if (size >= 0 && !staged.renameTo(f)) size = -1;
                if (size < 0) staged.delete();
                JSONObject o = new JSONObject();
                o.put("name", name);
                o.put("mime", mime);
                o.put("path", f.getAbsolutePath());
                o.put("size", size);
                o.put("text", text);
                o.put("at", now);
                if (size < 0) o.put("error", size == -2 ? "big" : "read");
                list.put(o);
            }
            if (uris.isEmpty() && text.length() > 0) {
                JSONObject o = new JSONObject();
                o.put("text", text); o.put("at", now); o.put("error", "nofile");
                list.put(o);
            }
            synchronized (FalconShare.class) {
                JSONArray queued = new JSONArray(FalconNative.prefs(this).getString("shared", "[]"));
                for (int i = 0; i < list.length(); i++) queued.put(list.getJSONObject(i));
                FalconNative.prefs(this).edit().putString("shared", queued.toString()).apply();
            }
            if (list.length() > 0) FalconWork.start(this, ""); // v1.89 kabuk 7: işlem bitene kadar ön plan servisi (Android arka planda öldürmesin)
            Intent i = new Intent(this, MainActivity.class);
            i.setAction(Intent.ACTION_MAIN);
            i.addCategory(Intent.CATEGORY_LAUNCHER);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            startActivity(i);
        } catch (Throwable t) {
            // yok say
        }
        finish();
    }

    static String safe(String s) {
        String r = s == null ? "dosya" : s.replaceAll("[^A-Za-z0-9._\\-]", "_");
        if (r.length() > 80) r = r.substring(r.length() - 80);
        return r.length() == 0 ? "dosya" : r;
    }

    static String nameOf(ContentResolver cr, Uri u) {
        String name = null;
        Cursor c = null;
        try {
            c = cr.query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) name = c.getString(0);
        } catch (Throwable t) {
            // yok say
        } finally {
            if (c != null) c.close();
        }
        if (name == null || name.length() == 0) {
            String p = u.getLastPathSegment();
            name = p == null ? "dosya" : p;
        }
        return name;
    }

    /** bayt sayısı; -1 okunamadı, -2 çok büyük */
    static long copy(ContentResolver cr, Uri u, File f) {
        InputStream in = null;
        FileOutputStream out = null;
        try {
            in = cr.openInputStream(u);
            if (in == null) return -1;
            out = new FileOutputStream(f);
            byte[] buf = new byte[65536];
            long total = 0;
            int r;
            while ((r = in.read(buf)) > 0) {
                total += r;
                if (total > MAX) return -2;
                out.write(buf, 0, r);
            }
            return total;
        } catch (Throwable t) {
            return -1;
        } finally {
            try { if (in != null) in.close(); } catch (Throwable ignored) {}
            try { if (out != null) out.close(); } catch (Throwable ignored) {}
        }
    }
}
