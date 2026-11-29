#!/usr/bin/env node
// 1.83 «Paylaş → Falcon Ofis» eklentisi (paylas-falcon.js) — gerçek Electron üzerinde kabuk köprüsü taklidiyle:
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/paylas-183-e2e.js [çıktı]
// window.FalconNative + window.FalconShare (kabuk 6) taklit edilir: paylaşılan iki dekont (biri «ekle kira» yazılı) + bir kopya + bir .docx.
// Beklenen: iki kayıt (Notum «kira»), kopya «zaten kayıtlı», .docx reddedilir, dosyalar silinir, Ayarlar kartı (tr / ar), eski kabukta «güncelleyin».
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || '/tmp/paylas-183');
const SAMPLE = path.join(__dirname, 'dekont-ornek');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });
const GIRIS = { kind: 'RECEIVE', ref: '900111222', date: '27/11/2026', time: '14:32:10', from_name: 'Ahmad Khalil', from_account: '************1234', to_name: 'Metin Ercan Guler', to_account: '************0951', amount: '250', currency: 'USD', note: '-', generated: '' };
const CIKIS = { kind: 'SEND', ref: '900111333', date: '28/11/2026', time: '09:05:00', from_name: 'Metin Ercan Guler', from_account: '************0951', to_name: 'Omar Saleh', to_account: '************7788', amount: '75', currency: 'USD', note: '-', generated: '' };
(async () => {
  const errors = [];
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-py183-'));
  const app = await pw._electron.launch({
    executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
    env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  await app.evaluate(({ ipcMain }, docs) => {
    ipcMain.removeHandler('ai:request');
    ipcMain.handle('ai:request', async (_e, req) => {
      if (/models\?/.test(req.url)) return { status: 200, data: { models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }] } };
      return { status: 200, data: { candidates: [{ content: { parts: [{ text: JSON.stringify(global.__nextDoc || docs[0]) }] } }] } };
    });
  }, [GIRIS]);
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.evaluate(async (ver) => {
    localStorage.setItem('fc.onboarding.done', 'true'); localStorage.setItem('fc.whatsnew.seen', JSON.stringify(ver)); localStorage.setItem('tg_wait', '3');
    await window.falcon.settings.set('language', 'tr');
    await window.falcon.settings.set('ai_gemini_key', ''); // yalnız çevrimdışı (örnek PDF'lerin yazı katmanı)
    await window.falcon.settings.set('shamcash_me', JSON.stringify({ names: ['Metin Ercan Guler'], accounts: ['0951'] }));
    await window.falcon.call('saveAccount', { id: 1, name: 'Sham Cash USD' });
  }, require('../package.json').version);
  const files = {}; for (const f of ['sham-giris.pdf', 'sham-cikis.pdf']) files[f] = fs.readFileSync(path.join(SAMPLE, f)).toString('base64');
  const setup = async (lvl, list) => page.evaluate(([lvl, list, files]) => {
    window.__sh = { list: list, files: {}, removed: [] };
    list.forEach((it) => { if (it.src) { window.__sh.files[it.path] = files[it.src]; it.size = atob(files[it.src]).length; } });
    window.FalconNative = { showNotice() { return true; }, level() { return lvl; } };
    if (lvl >= 6) window.FalconShare = {
      level: () => 6, pending: () => window.__sh.list.length > 0,
      take: () => { const v = JSON.stringify(window.__sh.list.map((x) => { const o = Object.assign({}, x); delete o.src; return o; })); window.__sh.list = []; return v; },
      read: (p, off, len) => { const b = atob(window.__sh.files[p] || ''); return btoa(b.slice(off, off + len)); },
      remove: (p) => { window.__sh.removed.push(p); return true; } };
    else delete window.FalconShare;
  }, [lvl, list, files]);
  // eski kabuk: kartta «güncelleyin»
  await setup(5, []);
  await page.evaluate(() => new Promise((r) => { const x = document.createElement('script'); x.src = './assets/paylas-falcon.js?' + Math.random(); x.onload = r; document.head.appendChild(x); }));
  await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
  await page.evaluate(() => { location.hash = '#/settings'; }); await page.waitForTimeout(2500);
  let txt = await page.evaluate(() => (document.querySelector('.pyf-kart') || {}).innerText || '');
  console.log('eski kabuk kart:', txt.split('\n').slice(0, 3).join(' | '));
  assert.ok(/güncelleyin/.test(txt), 'eski kabuk uyarısı');
  // kabuk 6: dört paylaşım
  await setup(6, [
    { name: 'sham-giris.pdf', mime: 'application/pdf', path: '/x/paylasilan/1_giris.pdf', src: 'sham-giris.pdf', text: 'ekle kira', at: 1 },
    { name: 'sham-cikis.pdf', mime: 'application/pdf', path: '/x/paylasilan/2_cikis.pdf', src: 'sham-cikis.pdf', text: '', at: 2 },
    { name: 'tekrar.pdf', mime: 'application/pdf', path: '/x/paylasilan/3_tekrar.pdf', src: 'sham-giris.pdf', text: '', at: 3 },
    { name: 'mektup.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', path: '/x/paylasilan/4.docx', size: 10, text: '', at: 4 },
  ]);
  // yapay zekâ: sıradaki dekont
  const order = [GIRIS, CIKIS, GIRIS];
  let k = 0;
  page.on('console', () => {});
  await app.evaluate((_x, d) => { global.__nextDoc = d; }, order[0]);
  const t0 = Date.now();
  await page.evaluate(() => window.FalconPaylas.run());
  for (let i = 0; i < 120; i++) {
    const n = await page.evaluate(() => window.falcon.db.all('SELECT COUNT(*) AS n FROM cash_transactions WHERE sc_ref IS NOT NULL').then((r) => (r.data || r)[0].n));
    if (n > k && k < order.length - 1) { k = n; await app.evaluate((_x, d) => { global.__nextDoc = d; }, order[k]); }
    const done = await page.evaluate(() => window.__sh.removed.length);
    if (done >= 4) break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(1500);
  const rows = await page.evaluate(() => window.falcon.db.all("SELECT direction, amount, sc_ref, sc_note, description FROM cash_transactions WHERE sc_ref IS NOT NULL ORDER BY id").then((r) => r.data || r));
  const sh = await page.evaluate(() => window.__sh);
  console.log((Date.now() - t0) + ' ms', JSON.stringify(rows), 'silinen:', sh.removed.length);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0].direction, 'in'); assert.strictEqual(rows[0].amount, 250); assert.strictEqual(rows[0].sc_note, 'kira');
  assert.strictEqual(rows[1].direction, 'out'); assert.strictEqual(rows[1].amount, 75);
  assert.ok(/Paylaş/.test(rows[0].description));
  assert.strictEqual(sh.removed.length, 4);
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(500);
  await page.evaluate(() => { location.hash = '#/settings'; }); await page.waitForTimeout(2500);
  const kart = page.locator('.pyf-kart');
  await kart.scrollIntoViewIfNeeded();
  txt = await kart.innerText();
  console.log('kart:', txt.replace(/\n/g, ' | '));
  assert.ok(/Hazır/.test(txt) && /250/.test(txt) && /75/.test(txt) && /mektup\.docx/.test(txt));
  await kart.screenshot({ path: path.join(OUT, 'kart-tr.png') });
  await page.evaluate(() => window.falcon.settings.set('language', 'ar')); await page.waitForTimeout(1500);
  await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await setup(6, []); await page.evaluate(() => new Promise((r) => { const x = document.createElement('script'); x.src = './assets/paylas-falcon.js?' + Math.random(); x.onload = r; document.head.appendChild(x); }));
  await page.evaluate(() => { location.hash = '#/settings'; }); await page.waitForTimeout(2500);
  await page.locator('.pyf-kart').scrollIntoViewIfNeeded();
  await page.locator('.pyf-kart').screenshot({ path: path.join(OUT, 'kart-ar.png') });
  await app.close();
  fs.rmSync(ud, { recursive: true, force: true });
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  console.log('TAMAM paylas-183', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
