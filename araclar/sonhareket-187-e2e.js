#!/usr/bin/env node
// 1.87 uçtan uca (gerçek Electron, xvfb): Genel Bakış → Son para hareketleri → çift tık / uzun basma → Kasa düzenleme penceresi;
// Sham Cash dekontlu hareketin Düzenle penceresi açılır (1.65 FalconScDocRows); hata kalkanı. tr + ar.
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/sonhareket-187-e2e.js <çıktı-klasörü>
// Telefon paketi aynı yamayla başsız Chrome'da (360 px, dokunmatik uzun basma) ayrıca denendi.
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'ekran-cikti/sonhareket-187');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const errors = [];
  for (const lang of ['tr', 'ar']) {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-sh-'));
    const app = await pw._electron.launch({
      executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
      env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
    });
    const page = await app.firstWindow();
    page.on('pageerror', (e) => errors.push(lang + ': ' + e.message));
    await page.waitForSelector('.topbar-actions', { timeout: 30000 });
    const ids = await page.evaluate(async (lang) => {
      const set = (k, v) => localStorage.setItem('fc.' + k, JSON.stringify(v));
      set('onboarding.done', true); set('whatsnew.seen', '9.9.9');
      await window.falcon.settings.set('language', lang);
      const syp = (await window.falcon.db.all("SELECT id FROM cash_accounts WHERE currency_code = 'SYP' ORDER BY id"))[0];
      const usd = (await window.falcon.db.all("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id"))[0];
      const a = await window.falcon.call('saveCashTx', { account_id: usd.id, direction: 'in', amount: 250, date: '2026-11-29', category: 'sale', description: 'düz kayıt' });
      const doc = { ref: '9000000001', amount: '8146792', currency: 'SYP', date: '2026-11-30', time: '10:00:00', from_name: 'Ben Test', from_account: '************1234', to_name: 'أحمد محمد طويلة', to_account: '************0051', kind: 'SEND' };
      const b = await window.falcon.call('importShamCashReceipt', { doc, direction: 'out', account_id: syp.id, amount: 8146792, date: '2026-11-30', category: 'other', description: '📲 Paylaş' });
      return [(b.data || b).id, (a.data || a).id];
    }, lang);
    await page.reload();
    await page.waitForSelector('.topbar-actions .fc-update-wrap', { timeout: 30000 });
    await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/'; });
    await page.waitForTimeout(1500);
    const rows = page.locator('[data-falcon-tx]');
    assert.ok(await rows.count() >= 2, 'son hareketler satırları');
    await page.screenshot({ path: path.join(OUT, `1-genel-${lang}.png`) });
    // (1) çift tık → Sham Cash dekontlu hareket
    await rows.first().dblclick();
    await page.waitForTimeout(1500);
    assert.ok(/#\/cash/.test(page.url()), 'Kasa sayfası');
    assert.ok(await page.locator('.modal').count() > 0, 'düzenleme penceresi');
    const vals = await page.locator('.modal input').evaluateAll((es) => es.map((e) => e.value));
    assert.ok(vals.includes('8146792'), 'doğru hareket: ' + vals.join('|'));
    assert.ok(await page.locator('.modal .sc-doc').count() > 0, 'dekont bilgileri görünüyor');
    await page.screenshot({ path: path.join(OUT, `2-duzenle-${lang}.png`) });
    await page.locator('.modal input[type=number]').first().fill('8146790');
    await page.locator('.modal button').filter({ hasText: /Kaydet|حفظ|Save/ }).last().click();
    await page.waitForTimeout(1500);
    const v = await page.evaluate((id) => window.falcon.db.get('SELECT amount FROM cash_transactions WHERE id = ?', [id]), ids[0]);
    assert.strictEqual(Number(v.amount), 8146790, 'kaydedildi');
    assert.ok(!/#\/cash/.test(page.url()), 'Genel Bakış\'a dönüldü: ' + page.url());
    // (2) uzun basma (fare) → düz kayıt; İptal → geri döner
    await page.locator('[data-falcon-tx="' + ids[1] + '"]').scrollIntoViewIfNeeded();
    const bx = await page.locator('[data-falcon-tx="' + ids[1] + '"]').boundingBox();
    await page.mouse.move(bx.x + 20, bx.y + bx.height / 2); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
    await page.waitForTimeout(1200);
    const v2 = await page.locator('.modal input').evaluateAll((es) => es.map((e) => e.value));
    assert.ok(v2.includes('250'), 'uzun basma: ' + v2.join('|'));
    await page.locator('.modal button').filter({ hasText: /İptal|إلغاء|Cancel/ }).first().click();
    await page.waitForTimeout(1000);
    assert.ok(!/#\/cash/.test(page.url()), 'iptalde de geri');
    // (3) Kasa'da Düzenle düğmesi her satırda açılır, program kararmaz
    await page.evaluate(() => { location.hash = '#/cash'; });
    await page.waitForTimeout(1500);
    const eb = page.locator('table button.icon-btn').filter({ has: page.locator('svg') });
    const edits = page.locator('button[title="Düzenle"], button[title="تعديل"]');
    const n = await edits.count();
    for (let i = 0; i < n; i++) {
      await edits.nth(i).click(); await page.waitForTimeout(800);
      assert.ok(await page.locator('.modal').count() > 0 && await page.locator('.falcon-eb').count() === 0, 'pencere ' + i);
      await page.locator('.modal button').filter({ hasText: /İptal|إلغاء|Cancel/ }).first().click(); await page.waitForTimeout(500);
    }
    void eb;
    // (4) hata kalkanı: bir bileşen hata verirse kart çıkar, Geri dön ile program döner
    await page.evaluate(() => { window.__falconTestBoom = 1; const o = window.FalconShamDekont; window.FalconShamDekont = new Proxy(o || {}, { get(t, k) { if (window.__falconTestBoom && k === 't') throw new Error('deneme hatası'); return t[k]; } }); });
    await edits.first().click(); await page.waitForTimeout(800);
    assert.strictEqual(await page.locator('.falcon-eb').count(), 1, 'kalkan kartı');
    await page.screenshot({ path: path.join(OUT, `3-kalkan-${lang}.png`) });
    await page.evaluate(() => { window.__falconTestBoom = 0; });
    await page.locator('.falcon-eb button.primary').click(); await page.waitForTimeout(1200);
    assert.strictEqual(await page.locator('.falcon-eb').count(), 0);
    assert.ok(await page.locator('.topbar-actions').count() > 0, 'program geri geldi');
    errors.splice(0, errors.length, ...errors.filter((e) => !/deneme hatası/.test(e)));
    await app.close();
    console.log(lang, 'tamam');
  }
  assert.deepStrictEqual(errors, [], 'sayfa hatası yok');
  console.log('BAŞARILI');
})().catch((e) => { console.error(e); process.exit(1); });
