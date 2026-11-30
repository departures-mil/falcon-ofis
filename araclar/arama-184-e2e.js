#!/usr/bin/env node
// v1.84 uçtan uca: üst çubuktaki «Ara (Ctrl K)» derin arama — dekont metni (sc_doc), Notum, eş anlamlılar (tr/en/ar), ek, yazım hatası,
// sayı / tarih, faturalar ve müşteriler, sonuca tıklayınca doğru sayfa.
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/arama-184-e2e.js <çıktı>
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'ekran-184');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const errors = [];
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-184-'));
  const app = await pw._electron.launch({
    executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
    env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1500, height: 960 }).catch(() => {});
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.evaluate(async (ver) => {
    const set = (k, v) => localStorage.setItem('fc.' + k, JSON.stringify(v));
    set('scheme', 'falcon'); set('onboarding.done', true); set('whatsnew.seen', ver);
    await window.falcon.settings.set('language', 'tr');
  }, require('../package.json').version);
  await page.reload();
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.addStyleTag({ content: '.aduy-ort,.aduy-zil{display:none!important}' });
  assert.ok(await page.evaluate(() => !!(window.FalconDeepSearch && /^1\.(8[4-9]|9\d)\./.test(window.FalconDeepSearch.version))), 'arama eklentisi yüklü');

  // örnek veriler (uydurma; gerçek dekont bilgisi yok)
  await page.evaluate(async () => {
    const c = async (n, a) => { const r = await window.falcon.call(n, a); if (r && r.ok === false) throw new Error(n + ': ' + r.error); return r && r.data !== undefined ? r.data : r; };
    const acc = (await window.falcon.db.all('SELECT id FROM cash_accounts ORDER BY id LIMIT 1'))[0].id;
    await c('saveCashTx', { account_id: acc, direction: 'out', amount: 500, date: '2026-01-05', category: 'rent', description: 'Ocak kirası' });
    await c('saveCashTx', { account_id: acc, direction: 'out', amount: 1500.5, date: '2026-11-01', category: 'salary', description: 'Personel maaşları' });
    await c('saveCashTx', { account_id: acc, direction: 'out', amount: 30, date: '2026-11-02', category: 'bill', description: 'Elektrik faturası' });
    await c('importShamCashReceipt', { doc: { kind: 'RECEIVE', ref: 'ZX4471902', date: '28-11-2026', time: '10:20', from_name: 'مكتب النور', from_account: '************7781', amount: '120', currency: 'USD', note: 'ثمن المولدة', extra: { BRANCH: 'Halep Merkez' } },
      direction: 'in', account_id: acc, amount: 120, date: '2026-11-28', description: '', note: 'jeneratör payı', add_person: false });
    await c('saveInvoice', { number: 'FAL-2026-0042', date: '2026-11-20', customer: { name: 'Yıldız Makina Ltd' }, currency: 'USD', items: [{ name: 'Döner punta MK4', qty: 2, unit: 'Adet', price: 75 }], discount: 0, tax_rate: 0, lang: 'tr', note: 'acil teslim' });
  });

  const open = async () => { await page.keyboard.press('Escape').catch(() => {}); await page.keyboard.press('Control+k'); await page.waitForSelector('.fx-palette input', { timeout: 5000 }); };
  const search = async (q) => {
    await open();
    await page.fill('.fx-palette input', q);
    await sleep(700);
    return page.evaluate(() => Array.from(document.querySelectorAll('.fx-pal-group')).map((g) => ({
      t: (g.querySelector('.fx-pal-gt') || {}).textContent || '',
      items: Array.from(g.querySelectorAll('.fx-pal-item')).map((b) => b.textContent),
    })));
  };
  const has = (res, re) => res.some((g) => g.items.some((x) => re.test(x)));
  const cases = [
    ['ZX4471902', /ZX4471902/, 'dekonttaki işlem no'],
    ['halep', /Halep Merkez/, 'dekontun diğer alanı'],
    ['المولدة', /المولدة/, 'dekonttaki Arapça not'],
    ['jeneratör', /jeneratör payı|المولدة/, 'Notum + eş anlam'],
    ['generator', /jeneratör payı|المولدة/, 'İngilizce eş anlam → Notum / dekont'],
    ['rent', /Ocak kirası/, 'İngilizce → kira'],
    ['إيجار', /Ocak kirası/, 'Arapça → kira'],
    ['kiralar', /Ocak kirası/, 'Türkçe ek'],
    ['salary', /maaşları/, 'maaş eş anlamı'],
    ['elektirk', /Elektrik faturası/, 'yazım hatası'],
    ['كهرباء', /Elektrik faturası/, 'Arapça → elektrik'],
    ['1.500,50', /maaşları/, 'sayı biçimi'],
    ['28.11.2026', /ZX4471902|120/, 'tarih biçimi'],
    ['مكتب النور', /مكتب النور/, 'dekonttaki ad'],
    ['yıldız', /FAL-2026-0042/, 'fatura müşterisi'],
    ['punta', /FAL-2026-0042/, 'fatura kalemi'],
    ['invoice', /FAL-2026-0042|Elektrik faturası/, 'fatura eş anlamı'],
  ];
  let i = 0;
  for (const [q, re, why] of cases) {
    const res = await search(q);
    if (!has(res, re)) { await page.screenshot({ path: path.join(OUT, 'HATA-' + i + '.png') }); assert.fail(why + ' — «' + q + '» ' + JSON.stringify(res)); }
    if (['ZX4471902', 'generator', 'rent', 'yıldız'].includes(q)) await page.screenshot({ path: path.join(OUT, (++i) + '-' + q.replace(/[^a-z0-9]/gi, '') + '.png') });
  }
  // eş anlamlı satırı görünür
  const r1 = await search('rent');
  assert.ok(r1.some((g) => /Eş anlamlılar da arandı/.test(g.t)), 'eş anlamlılar satırı');
  // sonuç tıklanınca doğru sayfa: fatura
  await search('FAL-2026-0042');
  await page.click('.fx-pal-item:has-text("FAL-2026-0042")');
  await sleep(800);
  assert.ok(/invoices/.test(await page.evaluate(() => location.hash)), 'fatura sayfası açılır');
  // dekont → kasa sayfası
  await search('ZX4471902');
  await page.click('.fx-pal-item:has-text("ZX4471902")');
  await sleep(800);
  assert.ok(/cash/.test(await page.evaluate(() => location.hash)), 'kasa sayfası açılır');
  await page.screenshot({ path: path.join(OUT, '9-kasa.png') });
  // Arapça arayüz
  await page.evaluate(() => window.falcon.settings.set('language', 'ar'));
  await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.addStyleTag({ content: '.aduy-ort,.aduy-zil{display:none!important}' });
  const ra = await search('إيجار');
  assert.ok(has(ra, /Ocak kirası/) && ra.some((g) => /تم البحث أيضاً/.test(g.t)), 'Arapça arayüz');
  await page.screenshot({ path: path.join(OUT, '10-ar.png') });
  assert.deepStrictEqual(errors, [], 'sayfa hatası yok');
  await app.close();
  console.log('arama 1.84 e2e: tamam (' + cases.length + ' arama)');
})().catch((e) => { console.error(e); process.exit(1); });
