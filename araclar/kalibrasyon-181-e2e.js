#!/usr/bin/env node
// 1.81 kasa kalibrasyonu uçtan uca (gerçek Electron, xvfb):
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/kalibrasyon-181-e2e.js <çıktı-klasörü>
// Kasa kartındaki ✏️ → ipucu kalibrasyon metni; pencerede açılış bakiyesi yok, alan boş; gerçek tutar yazılınca fark görünür;
// Kaydet → bakiye gerçek tutara eşit, alan yeniden açılınca boş. tr + ar ekran görüntüsü.
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'ekran-cikti/kalibrasyon');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const errors = [];
  for (const lang of ['tr', 'ar']) {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-kal-'));
    const app = await pw._electron.launch({
      executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
      env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
    });
    let page = await app.firstWindow();
    page.on('pageerror', (e) => errors.push(lang + ': ' + e.message));
    await page.waitForSelector('.topbar-actions', { timeout: 30000 });
    const id = await page.evaluate(async (lang) => {
      const set = (k, v) => localStorage.setItem('fc.' + k, JSON.stringify(v));
      set('onboarding.done', true); set('whatsnew.seen', '9.9.9');
      localStorage.setItem('falcon-theme', 'dark');
      await window.falcon.settings.set('language', lang);
      const a = await window.falcon.db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1");
      await window.falcon.call('saveAccount', { id: a.id, name: 'Sham Cash USD' });
      await window.falcon.call('saveCashTx', { account_id: a.id, direction: 'in', amount: 8448.33, date: '2026-11-01', category: 'sale' });
      return a.id;
    }, lang);
    await page.reload();
    await page.waitForSelector('.topbar-actions .fc-update-wrap', { timeout: 30000 });
    await page.addStyleTag({ content: '.aduy-ort{display:none!important}' }); // internetten gelen admin duyurusu
    await page.evaluate(() => { location.hash = '#/cash'; });
    await page.waitForTimeout(2000);
    let btn = page.locator('button.icon-btn.tiny.push').first();
    if (!(await btn.count())) { await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(2000); btn = page.locator('button.icon-btn.tiny.push').first(); }
    const tip = await btn.getAttribute('title');
    console.log('ipucu:', tip);
    if (lang === 'tr') assert.ok(/Kalibrasyon: uygulamalarda ve gerçek kasalarda/.test(tip), 'kalem ipucu');
    await btn.click();
    await page.waitForTimeout(800);
    const dlg = await page.evaluate(() => document.querySelector('.modal, [role=dialog], .modal-card')?.innerText || document.body.innerText.slice(0, 2000));
    assert.ok(!/Açılış bakiyesi|Programa başlamadan/.test(dlg), 'açılış bakiyesi yazısı yok');
    if (lang === 'tr') assert.ok(dlg.includes('Uygulamalarda ve gerçek kasalarda görünen miktarın aynı olması için kalibrasyon.'), 'açıklama');
    const inp = page.locator('input[placeholder="0"][inputmode=decimal]');
    assert.strictEqual(await inp.inputValue(), '', 'alan boş');
    await inp.fill('8500');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `kalibrasyon-${lang}.png`) });
    await inp.press('Enter');
    await page.waitForTimeout(1500);
    const b = await page.evaluate(async (id) => (await window.falcon.call('accountBalance', { id })).data, id);
    console.log(lang, 'bakiye:', b.balance);
    assert.strictEqual(Math.round(b.balance * 100) / 100, 8500);
    await page.screenshot({ path: path.join(OUT, `kalibrasyon-${lang}-sonra.png`) });
    await page.locator('button.icon-btn.tiny.push').first().click();
    await page.waitForTimeout(600);
    assert.strictEqual(await page.locator('input[placeholder="0"][inputmode=decimal]').inputValue(), '', 'yeniden açılınca alan boş');
    await app.close();
    fs.rmSync(ud, { recursive: true, force: true });
    console.log('✓', lang);
  }
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exit(1); });
