#!/usr/bin/env node
// 1.83 «Paylaş → Falcon Ofis» (telefon kabuğu 6, window.FalconShare taklit; gerçek Electron, boş veri klasörü).
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/paylas-183-e2e.js [çıktı]
// 1) iki dekont birlikte paylaşılır (biri yazıyla «ekle kira») → online okuma → Para Girişi 250 + Para Çıkışı 75, Notum «kira», orijinal bayt bayt,
//    sonuç şeridi, FalconShare.done ikisi için. 2) aynı dekont tekrar → «zaten kayıtlı». 3) yanlış tür (.docx) ve yalnız yazı → uyarı, kayıt yok.
// 4) online yavaş → offline ile. 5) Ayarlar kartı: Paylaş bölümü «Hazır», Telegram bölümü anahtar yokken gizli, liste; ar.
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert'), crypto = require('crypto');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || '/tmp/paylas-183');
const SAMPLE = path.join(__dirname, 'dekont-ornek');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GIRIS = { kind: 'SEND', ref: '900111222', date: '27/11/2026', time: '14:32:10', from_name: 'Ahmad Khalil', from_account: '************1234',
  to_name: 'Metin Ercan Guler', to_account: '************0951', amount: '250', currency: 'USD', note: '-' };
const CIKIS = Object.assign({}, GIRIS, { ref: '900111333', amount: '75', from_name: 'Metin Ercan Guler', from_account: '************0951', to_name: 'Omar Saleh', to_account: '************5678' });

(async () => {
  const errors = [];
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-pay183-'));
  const app = await pw._electron.launch({
    executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
    env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  // Gemini taklidi: dosya adına göre dekont (giris/cikis)
  const aiMode = (cfg) => app.evaluate(({ ipcMain }, cfg) => {
    ipcMain.removeHandler('ai:request');
    ipcMain.handle('ai:request', async (_e, req) => {
      if (/models\?/.test(req.url)) return { status: 200, data: { models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }] } };
      if (cfg.delay) await new Promise((r) => setTimeout(r, cfg.delay));
      const body = JSON.stringify(req.body || req.data || req);
      const sz = cfg.bySize && Object.keys(cfg.bySize).find((k) => body.includes(k));
      const doc = sz ? cfg.bySize[sz] : cfg.doc;
      return { status: 200, data: { candidates: [{ content: { parts: [{ text: JSON.stringify(doc) }] } }] } };
    });
  }, cfg);
  const q = (sql, a) => page.evaluate(([sql, a]) => window.falcon.db.all(sql, a || []), [sql, a]);
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.evaluate(async (ver) => {
    localStorage.setItem('fc.onboarding.done', 'true'); localStorage.setItem('fc.whatsnew.seen', JSON.stringify(ver));
    await window.falcon.settings.set('language', 'tr');
    await window.falcon.settings.set('ai_gemini_key', 'TEST-KEY');
    await window.falcon.settings.set('shamcash_me', JSON.stringify({ names: ['Metin Ercan Guler'], accounts: [] }));
    await window.falcon.call('saveAccount', { id: 1, name: 'Sham Cash USD', opening_balance: 0 });
    localStorage.setItem('tg_wait', '3');
  }, require('../package.json').version);
  await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
  const files = {}; for (const f of ['sham-giris.pdf', 'sham-cikis.pdf']) files[f] = fs.readFileSync(path.join(SAMPLE, f)).toString('base64');
  // FalconShare taklidi (kabuk 6 köprüsü)
  await page.evaluate((files) => {
    window.__sh = { items: [], blobs: {}, done: [] };
    window.__shAdd = (o) => { const id = String(Date.now()) + '-' + window.__sh.items.length; const b = o.file ? atob(files[o.file]) : '';
      window.__sh.blobs[id] = b; window.__sh.items.push({ id, name: o.name || o.file || '', mime: o.mime || (o.file ? 'application/pdf' : ''), size: b.length, err: o.err || '', text: o.text || '', at: Date.now() }); return id; };
    window.FalconShare = { level: () => 6, list: () => JSON.stringify(window.__sh.items),
      read: (id, off, len) => { const b = window.__sh.blobs[id] || ''; const p = b.slice(off, off + len); return p ? btoa(p) : ''; },
      done: (id) => { window.__sh.done.push(id); window.__sh.items = window.__sh.items.filter((x) => x.id !== id); return true; } };
  }, files);
  const gsz = Buffer.from(files['sham-giris.pdf'], 'base64').length;

  // 1) iki dekont birlikte
  await aiMode({ doc: GIRIS, bySize: {} });
  // Gemini isteği dosyayı base64 taşır: iki dosyanın base64 başını ayırt etmek için içerik parçası kullan
  const gKey = files['sham-giris.pdf'].slice(2000, 2040), cKey = files['sham-cikis.pdf'].slice(2000, 2040);
  await aiMode({ doc: GIRIS, bySize: { [gKey]: GIRIS, [cKey]: CIKIS } });
  await page.evaluate(() => { window.__shAdd({ file: 'sham-giris.pdf' }); window.__shAdd({ file: 'sham-cikis.pdf', text: 'ekle kira' }); });
  await page.evaluate(() => window.FalconTelegram.shareScan());
  let tx = await q("SELECT id, direction, amount, sc_ref, sc_note, description FROM cash_transactions WHERE sc_ref IS NOT NULL ORDER BY sc_ref");
  console.log('1)', JSON.stringify(tx));
  assert.strictEqual(tx.length, 2);
  assert.deepStrictEqual(tx.map((x) => [x.sc_ref, x.direction, x.amount]), [['900111222', 'in', 250], ['900111333', 'out', 75]]);
  assert.strictEqual(tx[1].sc_note, 'kira'); assert.strictEqual(tx[0].description, '📤 Paylaşım');
  const rec = await q('SELECT file_path FROM receipts WHERE transaction_id = ?', [tx[0].id]);
  assert.strictEqual(crypto.createHash('sha256').update(fs.readFileSync(path.join(ud, 'data', 'files', rec[0].file_path))).digest('hex'),
    crypto.createHash('sha256').update(fs.readFileSync(path.join(SAMPLE, 'sham-giris.pdf'))).digest('hex'), 'orijinal bayt bayt');
  const ban = await page.locator('.tgf-banner').textContent();
  assert.ok(/Para Girişi eklendi · 250 USD/.test(ban) && /Para Çıkışı eklendi · 75 USD/.test(ban), ban);
  await page.screenshot({ path: path.join(OUT, 'serit.png') });
  assert.strictEqual(await page.evaluate(() => window.__sh.done.length), 2);
  assert.strictEqual(await page.evaluate(() => window.__sh.items.length), 0);
  await page.locator('.tgf-banner button', { hasText: "Kasa'da aç" }).click();
  await sleep(800); assert.ok(/#\/cash/.test(page.url()), page.url());

  // 2) aynı dekont tekrar
  await page.evaluate(() => window.__shAdd({ file: 'sham-giris.pdf' }));
  await page.evaluate(() => window.FalconTelegram.shareScan());
  assert.strictEqual((await q("SELECT id FROM cash_transactions WHERE sc_ref = '900111222'")).length, 1);
  assert.ok(/zaten kayıtlı \(#900111222\)/.test(await page.locator('.tgf-banner').textContent()));

  // 3) yanlış tür + yalnız yazı
  await page.evaluate(() => { window.__shAdd({ file: 'sham-giris.pdf', name: 'rapor.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }); window.__shAdd({ err: 'nofile', text: 'merhaba' }); });
  await page.evaluate(() => window.FalconTelegram.shareScan());
  const b3 = await page.locator('.tgf-banner').textContent();
  assert.ok(/yalnız PDF \/ JPEG \/ PNG/.test(b3) && /dosya yoktu/.test(b3), b3);
  assert.strictEqual((await q('SELECT id FROM cash_transactions WHERE sc_ref IS NOT NULL')).length, 2);

  // 4) online yavaş → offline
  await aiMode({ doc: Object.assign({}, CIKIS, { ref: '900111444' }), delay: 30000 });
  // sham-cikis offline'da kendi işlem no'sunu okur → farklı bir kayıt olsun diye önce 900111333'ü sil (çöp kutusuna)
  const offRef = (await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const r = await window.FalconShamDekont.read(u, 'application/pdf', 'x.pdf'); return r.offDoc && r.offDoc.ref; }, files['sham-cikis.pdf']));
  console.log('   offline ref:', offRef);
  const t0 = Date.now();
  await page.evaluate(() => window.__shAdd({ file: 'sham-cikis.pdf' }));
  await page.evaluate(() => window.FalconTelegram.shareScan());
  const d4 = Date.now() - t0;
  const b4 = await page.locator('.tgf-banner').textContent();
  console.log('4)', d4, 'ms', b4.replace(/\s+/g, ' ').slice(0, 200));
  assert.ok(d4 < 20000, 'beklemedi');

  // 5) Ayarlar kartı
  await page.evaluate(() => { location.hash = '#/settings'; }); await sleep(2000);
  await page.locator('.tgf-kart .tgf-it').first().waitFor({ timeout: 15000 });
  const txt = await page.locator('.tgf-kart').textContent();
  assert.ok(/Paylaş → Falcon Ofis/.test(txt) && /Hazır/.test(txt) && !/Telegram'a bağlan/.test(txt) && !/anahtarı tanımlı değil/.test(txt) && /Para Girişi · 250/.test(txt), txt.slice(0, 500));
  await page.locator('.tgf-kart').scrollIntoViewIfNeeded();
  await page.locator('.tgf-kart').screenshot({ path: path.join(OUT, 'tr-kart.png') });
  await page.evaluate(async () => { await window.falcon.settings.set('language', 'ar'); });
  await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
  await page.evaluate(() => { location.hash = '#/settings'; }); await sleep(2500);
  await page.locator('.tgf-kart .tgf-it').first().waitFor({ timeout: 15000 });
  const ar = await page.locator('.tgf-kart').textContent();
  assert.ok(/مشاركة/.test(ar) && /تعمل هذه الميزة على الهاتف/.test(ar), ar.slice(0, 300));
  await page.locator('.tgf-kart').screenshot({ path: path.join(OUT, 'ar-kart.png') });
  const bad = errors.filter((e) => !/ResizeObserver/.test(e));
  assert.deepStrictEqual(bad, [], 'sayfa hatası: ' + bad.join(' | '));
  await app.close();
  console.log('TAMAM paylas-183', OUT);
})().catch((e) => { console.error('HATA', e); process.exit(1); });
