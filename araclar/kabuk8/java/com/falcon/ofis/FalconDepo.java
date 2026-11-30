package com.falcon.ofis;

import android.app.Activity;
import android.webkit.WebView;

import com.departuresmil.ortak.FcPaketDeposu;

/** Kabuk 8: ortak çevrimdışı paket deposu (ortak-cekirdek web/yerel-zeka/telefon) → window.FcPaketDeposu.
 *  FalconNative.attach başında çağrılır; WebViewClient.shouldInterceptRequest başında FcPaketDeposu.kesisim(req). */
public final class FalconDepo {
    private FalconDepo() { }

    public static void attach(Activity a, WebView w) {
        try {
            w.addJavascriptInterface(new FcPaketDeposu(a), "FcPaketDeposu");
        } catch (Throwable ignored) { }
    }
}
