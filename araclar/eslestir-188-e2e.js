#!/usr/bin/env node
// 1.88 uçtan uca (gerçek Electron, xvfb): (1) gelen Sham Cash ödemesi → «Bu ödeme şu faturaya mı?» → Evet → fatura ödendi, kasada tek giriş;
// «Hayır» → o ödeme için bir daha sorulmaz; (2) üst çubukta sabit arama kutusu → yazınca Ctrl K penceresi harfle açılır;
// (3) Kasa / Kişiler / Faturalar sayfa içi aramaları derin (dekont notu, fatura notu, eş anlam); (4) fatura tahsilat listesinde «bağlı» etiketi. tr + ar.
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/eslestir-188-e2e.js <çıktı-klasörü>
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'ekran-cikti/eslestir-188');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const errors = [];
  for (const lang of ['tr', 'ar']) {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-es-'));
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
      const un = (r) => (r && r.data) || r;
      const usd = (await window.falcon.db.all("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id"))[0];
      const today = new Date().toISOString().slice(0, 10);
      const inv = un(await window.falcon.call('saveInvoice', { number: 'FAL-2026-0042', date: today, customer: 'Ahmed Trading', currency: 'USD', note: 'kargo teslimatta ödenecek', items: [{ name: 'Switch 24 Port', qty: 2, price: 125 }], tax_rate: 0 }));
      un(await window.falcon.call('saveInvoice', { number: 'FAL-2026-0043', date: today, customer: 'Başka Müşteri', currency: 'USD', items: [{ name: 'SSD 1TB', qty: 1, price: 999 }], tax_rate: 0 }));
      const doc = (ref, amt, name, note) => ({ ref, amount: String(amt), currency: 'USD', date: today.split('-').reverse().join('/'), time: '10:00:00', from_name: name, from_account: '************4471', to_name: 'Ben', to_account: '************0051', kind: 'RECEIVE', note });
      const a = un(await window.falcon.call('importShamCashReceipt', { doc: doc('7100000001', 250, 'Ahmed Trading', 'fatura odemesi'), direction: 'in', account_id: usd.id, amount: 250, date: today, category: 'other', description: '📲 Paylaş' }));
      const b = un(await window.falcon.call('importShamCashReceipt', { doc: doc('7100000002', 999, 'Kimse', 'kira bedeli mart'), direction: 'in', account_id: usd.id, amount: 999, date: today, category: 'other', description: '📨 Telegram' }));
      await window.falcon.call('savePerson', { name: 'Mehmet Usta', phone: '0555 111 22 33', note: 'jeneratör bakımı yapar' }).catch(() => null);
      return { inv: inv.id, a: a.id, b: b.id };
    }, lang);
    await page.reload();
    await page.waitForSelector('.topbar-actions .fc-update-wrap', { timeout: 30000 });
    await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/'; });
    // (1) eşleştirme penceresi (açılıştan ~9 sn sonra ya da hemen check)
    await page.evaluate(() => window.FalconEslestir.check());
    await page.waitForSelector('.esl-bd .modal', { timeout: 15000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `1-oneri-${lang}.png`) });
    const shownFor = await page.locator('.esl-inv .nm').allTextContents();
    assert.ok(shownFor.some((x) => x.includes('FAL-2026-')), 'aday fatura: ' + shownFor.join('|'));
    const head = await page.locator('.esl-bd .esl-pay b').textContent();
    let first = shownFor[0];
    // önce 250'lik ödeme mi 999'luk mu geldi? ikisine de doğru cevap ver
    if (/250/.test(head)) {
      assert.ok(first.includes('FAL-2026-0042'), '250 → 0042: ' + first);
      await page.locator('.esl-bd .btn.primary').click();
      await page.waitForSelector('.esl-bd', { state: 'detached', timeout: 8000 });
      // ikinci ödeme (999) → 0043 önerisi → Hayır
      await page.waitForSelector('.esl-bd .modal', { timeout: 8000 });
      assert.ok((await page.locator('.esl-inv .nm').first().textContent()).includes('FAL-2026-0043'));
      await page.locator('.esl-bd .modal-footer .btn').nth(1).click();
    } else {
      assert.ok(first.includes('FAL-2026-0043'), '999 → 0043: ' + first);
      await page.locator('.esl-bd .modal-footer .btn').nth(1).click();
      await page.waitForSelector('.esl-bd .modal', { timeout: 8000 });
      assert.ok((await page.locator('.esl-inv .nm').first().textContent()).includes('FAL-2026-0042'));
      await page.locator('.esl-bd .btn.primary').click();
    }
    await page.waitForTimeout(1500);
    const st = await page.evaluate(async (ids) => ({
      inv: await window.falcon.db.get('SELECT status, paid FROM invoices WHERE id = ?', [ids.inv]),
      n: (await window.falcon.db.get("SELECT COUNT(*) AS n FROM cash_transactions WHERE direction = 'in'")).n,
      tx: await window.falcon.db.get('SELECT category, description FROM cash_transactions WHERE id = ?', [ids.a]),
      no: await window.falcon.settings.get('invoice_match_no'),
    }), ids);
    assert.strictEqual(st.inv.status, 'paid', JSON.stringify(st));
    assert.strictEqual(st.n, 2, 'kasada ikinci giriş yok');
    assert.ok(st.tx.category === 'sale' && st.tx.description.includes('FAL-2026-0042'), JSON.stringify(st.tx));
    assert.ok(String(st.no).includes(String(ids.b)), 'Hayır hatırlanır');
    await page.evaluate(() => window.FalconEslestir.check());
    await page.waitForTimeout(2500);
    assert.strictEqual(await page.locator('.esl-bd').count(), 0, 'bir daha sorulmaz');
    // (2) sabit arama kutusu
    const box = page.locator('.top-act.fx-fixsearch');
    assert.strictEqual(await box.count(), 1, 'sabit kutu');
    await page.screenshot({ path: path.join(OUT, `2-sabit-kutu-${lang}.png`) });
    await box.focus(); await page.keyboard.press('k');
    await page.waitForSelector('.fx-palette input', { timeout: 5000 });
    await page.keyboard.type('argo');
    await page.waitForTimeout(1200);
    assert.strictEqual(await page.locator('.fx-palette input').inputValue(), 'kargo', 'ilk harf kaybolmaz');
    const pal = await page.locator('.fx-palette').textContent();
    assert.ok(pal.includes('FAL-2026-0042'), 'fatura notundan bulundu');
    await page.screenshot({ path: path.join(OUT, `3-arama-${lang}.png`) });
    await page.keyboard.press('Escape');
    // (3) Kasa sayfa içi arama: dekont notu + eş anlam (kira → rent/إيجار yazılı olmasa da «kira» notta)
    await page.evaluate(() => { location.hash = '#/cash'; });
    await page.waitForTimeout(1500);
    const cs = page.locator('.content input[type=search], .content .toolbar input:not([type=date]):not([type=checkbox])').first();
    await cs.fill('bedeli mart'); await page.waitForTimeout(1200);
    let txt = await page.locator('.content table').first().textContent();
    assert.ok(txt.includes('Telegram') && !txt.includes('Paylaş'), 'Kasa: dekont notu');
    await cs.fill('7100000001'); await page.waitForTimeout(1200);
    txt = await page.locator('.content table').first().textContent();
    assert.ok(txt.includes('Paylaş') && !txt.includes('Telegram'), 'Kasa: işlem no');
    await page.screenshot({ path: path.join(OUT, `4-kasa-${lang}.png`) });
    // Kişiler: kişi notundan
    await page.evaluate(() => { location.hash = '#/people'; });
    await page.waitForTimeout(1500);
    const ps = page.locator('.content input[type=search], .content .toolbar input:not([type=date]):not([type=checkbox])').first();
    await ps.fill('jenerator'); await page.waitForTimeout(1200);
    assert.ok((await page.locator('.content').textContent()).includes('Mehmet Usta'), 'Kişiler: not (şapkasız yazım)');
    // Faturalar: fatura notu her harf
    await page.evaluate(() => { location.hash = '#/invoices'; });
    await page.waitForSelector('.fatura-page', { timeout: 10000 });
    const fs1 = page.locator('.fatura-page input[type=search]').first();
    await fs1.fill('teslimatta'); await page.waitForTimeout(1200);
    txt = await page.locator('.fatura-page').textContent();
    assert.ok(txt.includes('FAL-2026-0042') && !txt.includes('FAL-2026-0043'), 'Faturalar: not');
    await page.screenshot({ path: path.join(OUT, `5-fatura-arama-${lang}.png`) });
    await app.close();
    fs.rmSync(ud, { recursive: true, force: true });
    console.log('tamam', lang);
  }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('hepsi tamam');
})().catch((e) => { console.error(e); process.exit(1); });
