#!/usr/bin/env node
// 1.85 uçtan uca (gerçek Electron, xvfb): kalibrasyon kayıtları kalabalık yapmaz.
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/kalibrasyon-185-e2e.js <çıktı-klasörü>
// İki kalibrasyon (aynı gün) → tek hareket; Kasa listesinde ve ana sayfada görünmez; «⚖️ Kalibrasyonlar» süzgeci ve arama gösterir; bakiye doğru. tr + ar.
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'ekran-cikti/kalibrasyon-185');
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
    const page = await app.firstWindow();
    page.on('pageerror', (e) => errors.push(lang + ': ' + e.message));
    await page.waitForSelector('.topbar-actions', { timeout: 30000 });
    const id = await page.evaluate(async (lang) => {
      const set = (k, v) => localStorage.setItem('fc.' + k, JSON.stringify(v));
      set('onboarding.done', true); set('whatsnew.seen', '9.9.9');
      localStorage.setItem('falcon-theme', 'dark');
      await window.falcon.settings.set('language', lang);
      const a = await window.falcon.db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1");
      await window.falcon.call('saveAccount', { id: a.id, name: 'Sham Cash USD' });
      await window.falcon.call('saveCashTx', { account_id: a.id, direction: 'in', amount: 23102.08, date: '2026-11-01', category: 'sale', description: 'Satış ABC' });
      return a.id;
    }, lang);
    await page.reload();
    await page.waitForSelector('.topbar-actions .fc-update-wrap', { timeout: 30000 });
    await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
    const body = () => page.evaluate(() => [...document.querySelectorAll('tbody, .tx-list, .list')].map((x) => x.innerText).join('\n'));
    const calib = async (v) => {
      await page.locator('button.icon-btn.tiny.push').first().click();
      await page.waitForTimeout(700);
      const inp = page.locator('input[placeholder="0"][inputmode=decimal]');
      await inp.fill(v);
      await page.waitForTimeout(300);
      await inp.press('Enter');
      await page.waitForTimeout(1500);
    };
    await page.evaluate(() => { location.hash = '#/cash'; });
    await page.waitForTimeout(2000);
    await calib('23128');
    await calib('23140');
    const rows = await page.evaluate(() => window.falcon.db.all("SELECT direction, amount, description FROM cash_transactions WHERE description LIKE '⚖%'"));
    console.log(lang, JSON.stringify(rows));
    assert.strictEqual(rows.length, 1, 'aynı gün tek kalibrasyon hareketi');
    assert.ok(Math.abs(rows[0].amount - 37.92) < 1e-9 && rows[0].direction === 'in');
    const b = await page.evaluate(async (id) => (await window.falcon.call('accountBalance', { id })).data, id);
    assert.strictEqual(Math.round(b.balance * 100) / 100, 23140);
    let t = await body();
    assert.ok(t.includes('Satış ABC') && !t.includes('⚖'), 'Kasa listesinde kalibrasyon satırı yok');
    await page.screenshot({ path: path.join(OUT, `kasa-${lang}.png`) });
    // süzgeç
    const sel = page.locator('select:has(option[value="kal"])');
    await sel.selectOption('kal');
    await page.waitForTimeout(900);
    t = await body();
    assert.ok(t.includes('⚖') && !t.includes('Satış ABC'), 'süzgeç yalnız kalibrasyonları gösterir');
    await page.screenshot({ path: path.join(OUT, `kasa-${lang}-suzgec.png`) });
    await sel.selectOption('');
    // arama
    const q = page.locator('.falcon-cash-toolbar .search input');
    await q.fill(lang === 'ar' ? 'معايرة' : 'kalibrasyon');
    await page.waitForTimeout(900);
    t = await body();
    assert.ok(t.includes('⚖'), 'arama kalibrasyonu bulur');
    await q.fill('');
    // ana sayfa
    await page.evaluate(() => { location.hash = '#/'; });
    await page.waitForTimeout(2000);
    t = await body();
    assert.ok(t.includes('Satış ABC') && !t.includes('⚖'), 'ana sayfada kalibrasyon satırı yok');
    await page.screenshot({ path: path.join(OUT, `ana-${lang}.png`) });
    await app.close();
    fs.rmSync(ud, { recursive: true, force: true });
    console.log('✓', lang);
  }
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; } else console.log('kalibrasyon 1.85 e2e: tamam');
})().catch((e) => { console.error(e); process.exit(1); });
