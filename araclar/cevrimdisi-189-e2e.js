#!/usr/bin/env node
// 1.89.0 çevrimdışı önce dekont kaydı + uzayan açıklama kutusu (gerçek Electron, boş veri klasörü).
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/cevrimdisi-189-e2e.js [çıktı-klasörü]
// Yapay zekâ (Gemini) ana süreçte taklit edilir ve YAVAŞ (20 sn).
// 1) Metin katmanlı PDF (sham-cikis.pdf): autoImport çevrimdışı okumayla hemen kaydeder (< 8 sn, offFirst); online 20 sn sonra gelir,
//    farklı alan (saat) kayda işlenir, kayıt tek kalır.
// 2) Görüntü PDF (sham-goruntu.pdf): kıyaslama geçmişi yoksa / kötüyse online beklenir (offFirst yok); iyiyse kendi denetimine göre.
// 3) Kıyaslama geçmişi: iki okuma bitince sc_offq'ya yazılır.
// 4) Para Girişi penceresinde uzun, çok satırlı açıklama: kutu içerik kadar uzar, içinde kaydırma yok (tr + ar).
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || '/tmp/cevrimdisi-189');
const SAMPLE = path.join(__dirname, 'dekont-ornek');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DOC = { kind: 'SEND', ref: '900111333', date: '28/11/2026', time: '09:05:00', from_name: 'Kerem Aydin', from_account: '************3311',
  to_name: 'Omar Saleh', to_account: '************7788', amount: '75', currency: 'USD', note: '-', generated: '28/11/2026' };
const AI_IMG = { kind: 'SEND', ref: '612340987', date: '28/11/2026', time: '10:15:20', from_name: 'متن ارجن جولر', from_account: '************0951',
  to_name: 'محمد', to_account: '************4410', amount: '1,250.50', currency: 'USD', note: '-', generated: '28/11/2026' };

(async () => {
  const errors = [];
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-189-'));
  const app = await pw._electron.launch({
    executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
    env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('crash', () => console.log('!! renderer çöktü')); page.on('close', () => console.log('!! sayfa kapandı')); app.process().on('exit', (c, sg) => console.log('!! electron çıktı', c, sg));
  const aiMode = (cfg) => app.evaluate(({ ipcMain }, cfg) => {
    ipcMain.removeHandler('ai:request');
    ipcMain.handle('ai:request', async (_e, req) => {
      if (/models\?/.test(req.url)) return { status: 200, data: { models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }] } };
      if (cfg.delay) await new Promise((r) => setTimeout(r, cfg.delay));
      return { status: 200, data: { candidates: [{ content: { parts: [{ text: JSON.stringify(cfg.doc) }] } }] } };
    });
  }, cfg);
  const q = (sql, a) => page.evaluate(([sql, a]) => window.falcon.db.all(sql, a || []), [sql, a]);
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.evaluate(async (ver) => {
    localStorage.setItem('fc.onboarding.done', 'true'); localStorage.setItem('fc.whatsnew.seen', JSON.stringify(ver));
    await window.falcon.settings.set('language', 'tr');
    await window.falcon.settings.set('ai_gemini_key', 'TEST-KEY');
    await window.falcon.call('saveAccount', { id: 1, name: 'Sham Cash USD', opening_balance: 0 });
    await window.falcon.settings.set('shamcash_acc_USD', '1');
  }, require('../package.json').version);
  await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
  const imp = (file, extra) => page.evaluate(async ([b64, name, extra]) => {
    const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const t0 = Date.now();
    const r = await window.FalconShamDekont.autoImport(u8, Object.assign({ name, mime: 'application/pdf', maxWait: 15, description: '📲 Paylaş' }, extra || {}));
    window.__late = r.late ? r.late.then((x) => ({ ok: !!x, ai: !!(x && x.aiDoc), diffs: x && x.diffs })) : null;
    return { ms: Date.now() - t0, id: r.id, offFirst: r.offFirst, source: r.source, amount: r.amount, ref: r.ref, dup: r.duplicate };
  }, [fs.readFileSync(path.join(SAMPLE, file)).toString('base64'), file, extra || null]);

  // 1) metin katmanlı PDF
  await aiMode({ doc: Object.assign({}, DOC, { time: '09:05:07' }), delay: 20000 });
  let r = await imp('sham-cikis.pdf');
  console.log('1) metin PDF:', JSON.stringify(r));
  assert.ok(r.id && !r.dup, 'kaydedildi');
  assert.strictEqual(r.offFirst, true, 'çevrimdışı önce');
  assert.ok(r.ms < 8000, 'hemen kaydedildi: ' + r.ms + ' ms');
  assert.strictEqual(r.amount, 75);
  const lt = await page.evaluate(() => window.__late);
  console.log('   geç teyit:', JSON.stringify(lt));
  assert.ok(lt && lt.ai, 'online arkadan geldi');
  await sleep(800);
  const rows1 = await q("SELECT id, amount, json_extract(sc_doc,'$.time') AS tm, json_extract(sc_doc,'$.read_by') AS rb FROM cash_transactions WHERE sc_ref = '900111333'");
  console.log('   kayıt:', JSON.stringify(rows1));
  assert.strictEqual(rows1.length, 1, 'tek kayıt');
  assert.strictEqual(rows1[0].amount, 75);

  // 2) görüntü PDF — geçmiş kötü → online beklenir
  await page.evaluate(() => localStorage.setItem('sc_offq', JSON.stringify([1, 2, 3, 4].map((i) => ({ t: i, k: 'x' + i, amount: 0, ref: 1, date: 1, currency: 1 })))));
  await aiMode({ doc: AI_IMG, delay: 6000 });
  r = await imp('sham-goruntu.pdf');
  console.log('2a) görüntü PDF, kötü geçmiş:', JSON.stringify(r));
  assert.ok(!r.offFirst, 'kalite düşükken online beklendi');
  assert.ok(r.ms >= 5500, 'online beklendi: ' + r.ms);
  await page.evaluate(() => window.__late); // offline geç bittiyse kıyaslama o zaman yazılır
  const q2 = await page.evaluate(() => JSON.parse(localStorage.getItem('sc_offq') || '[]'));
  console.log('   kıyaslama geçmişi:', q2.length, JSON.stringify(q2[q2.length - 1]));
  assert.ok(q2.length >= 5 && q2[q2.length - 1].k.indexOf('612340987') === 0, 'kıyaslama yazıldı');
  // (aynı programda ikinci görüntü OCR'ı bu test ortamında Electron'u düşürüyor — 1.88'de de aynı; iyi geçmiş yolu birim testinde)

  // 4) uzayan açıklama kutusu
  for (const lang of ['tr', 'ar']) {
    await page.evaluate((l) => window.falcon.settings.set('language', l), lang);
    await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
    await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/cash'; }); await sleep(1500);
    await page.getByRole('button', { name: lang === 'ar' ? 'إدخال أموال' : 'Para Girişi' }).first().click();
    const dlg = page.locator('.modal').last(); await dlg.waitFor();
    const ta = dlg.locator('textarea').first();
    await ta.fill('📲 Paylaş\n\nSarraf taksitler halinde parayı dolar olarak gönderecek\nikinci satır\nüçüncü satır\ndördüncü satır');
    await sleep(600);
    const m = await ta.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight, oy: getComputedStyle(e).overflowY }));
    console.log('4)', lang, JSON.stringify(m));
    assert.ok(m.sh <= m.ch + 2 && m.oy === 'hidden', 'kaydırma yok: ' + JSON.stringify(m));
    await page.screenshot({ path: path.join(OUT, lang + '-aciklama.png') });
    await page.keyboard.press('Escape'); await sleep(400);
  }

  assert.deepStrictEqual(errors.filter((e) => !/ResizeObserver|aduy|network/i.test(e)), [], 'sayfa hatası yok');
  console.log('TAMAM');
  await app.close();
})().catch((e) => { console.error(e); process.exit(1); });
