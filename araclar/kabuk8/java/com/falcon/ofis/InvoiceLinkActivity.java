package com.falcon.ofis;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** Receives invoice links from Android’s camera and leaves lookup to the unlocked app. */
public final class InvoiceLinkActivity extends Activity {
    static final String PENDING_INVOICE_LINK = "pendingInvoiceLink";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            Intent source = getIntent();
            String link = source == null ? null : source.getDataString();
            if (source == null || !Intent.ACTION_VIEW.equals(source.getAction()) || link == null
                    || !link.matches("falcon-ofis://invoice/[a-f0-9]{32}")) return;
            synchronized (FalconShare.class) {
                FalconNative.prefs(this).edit().putString(PENDING_INVOICE_LINK, link).apply();
            }
            Intent main = new Intent(this, MainActivity.class);
            main.setAction(Intent.ACTION_MAIN);
            main.addCategory(Intent.CATEGORY_LAUNCHER);
            main.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(main);
        } finally {
            finish();
        }
    }
}
