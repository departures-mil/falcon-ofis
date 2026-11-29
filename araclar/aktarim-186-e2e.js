#!/usr/bin/env node
// 1.86 uçtan uca (gerçek Electron, xvfb): Kasalar Arası Aktarım son seçilen kasaları hatırlar.
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/aktarim-186-e2e.js <çıktı-klasörü>
// (1) İlk açılış eski varsayılan. (2) Seç + Kaydet → yeniden açılınca aynı kasalar, tutar / açıklama boş.
// (3) Yalnız seçip İptal → yine hatırlanır. (4) Program yeniden açılınca da kalır. (5) Hatırlanan kasa gizlenince eski varsayılan. tr + ar.
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'ekran-cikti/aktarim-186');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const errors = [];
  for (const lang of ['tr', 'ar']) {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-tr-'));
    const launch = async () => {
      const app = await pw._electron.launch({
        executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
        env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
      });
      const page = await app.firstWindow();
      page.on('pageerror', (e) => errors.push(lang + ': ' + e.message));
      await page.waitForSelector('.topbar-actions', { timeout: 30000 });
      return { app, page };
    };
    let { app, page } = await launch();
    const accs = await page.evaluate(async (lang) => {
      const set = (k, v) => localStorage.setItem('fc.' + k, JSON.stringify(v));
      set('onboarding.done', true); set('whatsnew.seen', '9.9.9');
      localStorage.setItem('falcon-theme', 'dark');
      await window.falcon.settings.set('language', lang);
      const a = await window.falcon.db.all('SELECT a.id FROM cash_accounts a JOIN currencies c ON c.code = a.currency_code WHERE COALESCE(a.hidden,0)=0 ORDER BY c.sort_order, a.id');
      await window.falcon.call('saveCashTx', { account_id: a[0].id, direction: 'in', amount: 1000, date: '2026-11-01', category: 'sale', description: 'x' });
      return a;
    }, lang);
    assert.ok(accs.length >= 4, 'en az 4 kasa: ' + accs.length);
    const reopen = async () => {
      await page.reload();
      await page.waitForSelector('.topbar-actions .fc-update-wrap', { timeout: 30000 });
      await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
      await page.evaluate(() => { location.hash = '#/cash'; });
      await page.waitForTimeout(1800);
    };
    const open = async () => {
      await page.locator('.page-actions button.btn, .actions button.btn, button.btn').filter({ hasText: lang === 'ar' ? /تحويل/ : /Aktarım/ }).first().click();
      await page.waitForTimeout(600);
      const sels = page.locator('.modal select');
      return { from: await sels.nth(0).inputValue(), to: await sels.nth(1).inputValue(), amt: await page.locator('.modal input[type=number]').first().inputValue(), sels };
    };
    const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); if (await page.locator('.modal').count()) await page.locator('.modal button.btn').filter({ hasText: /İptal|إلغاء|Cancel/ }).first().click(); await page.waitForTimeout(400); };
    await reopen();
    let v = await open();
    console.log(lang, 'ilk', JSON.stringify(v.from), JSON.stringify(v.to));
    assert.strictEqual(v.from, String(accs[1].id)); assert.strictEqual(v.to, String(accs[0].id));
    // (2) seç + kaydet
    await v.sels.nth(0).selectOption(String(accs[0].id));
    await v.sels.nth(1).selectOption(String(accs[2].id));
    await page.locator('.modal input[type=number]').first().fill('10'); await page.locator('.modal input[type=number]').nth(1).fill('400');
    await page.locator('.modal input:not([type])').last().fill('deneme');
    await page.screenshot({ path: path.join(OUT, `aktarim-${lang}-secim.png`) });
    await page.locator('.modal button.btn').filter({ hasText: /Kaydet|حفظ|Save/ }).first().click();
    await page.waitForTimeout(1200);
    const n = await page.evaluate(() => window.falcon.db.get("SELECT COUNT(*) AS c FROM cash_transactions WHERE category = 'transfer'"));
    assert.ok(n.c >= 2, 'aktarım kaydedildi');
    v = await open();
    assert.strictEqual(v.from, String(accs[0].id), 'çıkan kasa hatırlandı');
    assert.strictEqual(v.to, String(accs[2].id), 'giren kasa hatırlandı');
    assert.strictEqual(v.amt, '', 'tutar boş');
    await page.screenshot({ path: path.join(OUT, `aktarim-${lang}-hatirlandi.png`) });
    // (3) yalnız seçip vazgeç
    await v.sels.nth(1).selectOption(String(accs[3].id));
    await close();
    v = await open();
    assert.strictEqual(v.to, String(accs[3].id), 'iptalde de son seçim');
    await close();
    // (4) program yeniden açılınca
    await app.close();
    ({ app, page } = await launch());
    await reopen();
    v = await open();
    assert.strictEqual(v.from, String(accs[0].id)); assert.strictEqual(v.to, String(accs[3].id), 'yeniden açılışta kalır');
    await close();
    // (5) hatırlanan kasa gizlenirse eski varsayılan
    await page.evaluate((id) => window.falcon.call('setAccountHidden', { id, hidden: true }), accs[3].id);
    await reopen();
    v = await open();
    assert.strictEqual(v.from, String(accs[0].id)); assert.notStrictEqual(v.to, String(accs[3].id), 'gizli kasa seçilmez');
    await close();
    await app.close();
    fs.rmSync(ud, { recursive: true, force: true });
    console.log('✓', lang);
  }
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; } else console.log('aktarım 1.86 e2e: tamam');
})().catch((e) => { console.error(e); process.exit(1); });
