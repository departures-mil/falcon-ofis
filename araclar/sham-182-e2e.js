#!/usr/bin/env node
// 1.82 Sham Cash dekontu — bütün bilgiler + karşı taraf kişi + geç okuma / yeniden okuma (gerçek Electron, boş veri klasörü, Gemini taklit).
//   PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/sham-182-e2e.js <görüntü-dekont.pdf> [çıktı]
// Dekont: RESİM tabanlı PDF (yazı katmanı yok), RECEIVE, 2,145.75 USD, saat 10:55:29, dosya adında 10:55:47, NOTE, FEE (bilinmeyen etiket).
// Örnek depoda YOK (açık depo) — üretmek için claude/surum-1.82.0.md'deki betik.
// 1) autoImport, yapay zekâ 12 sn gecikmeli, beklenen 3 sn → önce çevrimdışı okumayla kayıt; geç gelen yapay zekâ okuması kaydı tamamlar:
//    tutar 2145.75, saat 10:55:29, Kişiler = MUSA IBRAHIM (notunda hesap), Notum + Açıklama = NOTE, diğer alanlar (FEE).
// 2) Eski kayıt (kuruşsuz tutar, dosya saati, kişi / not yok) → rereadOld → aynı tamamlama; kullanıcının notu ezilmez.
// 3) Yalnız çevrimdışı okuma (internet yok): tutar ve saat dekonttaki gibi mi (rapor).
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const PDF = path.resolve(process.argv[2] || '/tmp/sc182/sham_cash_receipt_20261129_105547_631922322.pdf');
const OUT = path.resolve(process.argv[3] || '/tmp/sham-182');
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });
const AI = { kind: 'RECEIVE', ref: '631922322', date: '29/11/2026', time: '10:55:29', from_name: 'MUSA IBRAHIM', from_account: '************0921',
  to_name: 'متن ارجن جولر', to_account: '************0951', amount: '2,145.75', currency: 'USD', note: 'SW NUH CONNECTORS PROJECT', generated: '29/11/2026', extra: { FEE: '0.00 USD' } };

(async () => {
  const errors = [];
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-sc182-'));
  const app = await pw._electron.launch({
    executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
    env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  const aiMode = (cfg) => app.evaluate(({ ipcMain }, cfg) => {
    ipcMain.removeHandler('ai:request');
    ipcMain.handle('ai:request', async (_e, req) => {
      if (cfg.off) return { status: 0, error: 'net' };
      if (/models\?/.test(req.url)) return { status: 200, data: { models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }] } };
      if (cfg.delay) await new Promise((r) => setTimeout(r, cfg.delay));
      return { status: 200, data: { candidates: [{ content: { parts: [{ text: JSON.stringify(cfg.doc) }] } }] } };
    });
  }, cfg);
  const q = (sql, a) => page.evaluate(([sql, a]) => window.falcon.db.all(sql, a || []), [sql, a]);
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.evaluate(async (ver) => {
    localStorage.setItem('fc.onboarding.done', 'true'); localStorage.setItem('fc.whatsnew.seen', JSON.stringify(ver));
    localStorage.setItem('sc_reread_182', '{}');
    await window.falcon.settings.set('language', 'tr');
    await window.falcon.settings.set('ai_gemini_key', 'TEST-KEY');
    await window.falcon.settings.set('shamcash_me', JSON.stringify({ names: ['متن ارجن جولر'], accounts: ['0951'] }));
    await window.falcon.call('saveAccount', { id: 1, name: 'Sham Cash USD' });
  }, require('../package.json').version);
  await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  const b64 = fs.readFileSync(PDF).toString('base64'), name = path.basename(PDF);

  // 1) geç gelen yapay zekâ okuması
  await aiMode({ doc: AI, delay: 12000 });
  const r1 = await page.evaluate(async ([b64, name]) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const r = await window.FalconShamDekont.autoImport(u8, { name, mime: 'application/pdf', maxWait: 3 });
    const first = (await window.falcon.db.all('SELECT amount, sc_doc FROM cash_transactions WHERE id = ?', [r.id]))[0];
    await r.late; await new Promise((res) => setTimeout(res, 1500));
    return { id: r.id, source: r.source, first };
  }, [b64, name]);
  console.log('1) ilk kayıt (', r1.source, '):', r1.first.amount, JSON.parse(r1.first.sc_doc).time, JSON.parse(r1.first.sc_doc).amount);
  let t = (await q('SELECT t.*, p.name AS pname, p.note AS pnote FROM cash_transactions t LEFT JOIN people p ON p.id = t.person_id WHERE t.id = ?', [r1.id]))[0];
  let d = JSON.parse(t.sc_doc);
  console.log('   geç okumadan sonra:', t.amount, d.time, d.time_src, '|', t.pname, '|', t.pnote, '|', t.sc_note, '|', t.description, '|', JSON.stringify(d.extra), d.read_by);
  assert.strictEqual(t.amount, 2145.75); assert.strictEqual(d.time, '10:55:29'); assert.strictEqual(d.ref, '631922322');
  assert.strictEqual(t.pname, 'MUSA IBRAHIM'); assert.ok(String(t.pnote).includes('************0921'));
  assert.strictEqual(t.sc_note, 'SW NUH CONNECTORS PROJECT'); assert.strictEqual(t.description, 'SW NUH CONNECTORS PROJECT');
  assert.strictEqual(d.extra && d.extra.FEE, '0.00 USD'); assert.strictEqual(d.from_account, '************0921'); assert.strictEqual(d.generated, '29/11/2026');

  // 2) eski kayıt yeniden okunur
  const r2 = await page.evaluate(async ([b64, name]) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    let f = await window.falcon.files.saveReceipt(u8, name); f = f && f.data || f;
    const old = { kind: 'RECEIVE', ref: '631922999', date: '29/11/2026', time: '10:55:47', from_name: 'MUSA IBRAHIM', amount: '2,145', currency: 'USD', note: '-', file_name: name };
    let r = await window.falcon.call('importShamCashReceipt', { account_id: 1, direction: 'in', amount: 2145, date: '2026-11-29', doc: old, add_person: false, receipt: { relPath: f.relPath, originalName: name, mime: 'application/pdf' } });
    r = r.data || r;
    await window.falcon.call('setShamCashNote', { id: r.id, note: 'benim notum' });
    return { id: r.id };
  }, [b64, name]);
  await aiMode({ doc: Object.assign({}, AI, { ref: '631922999' }) });
  const n2 = await page.evaluate(async () => { localStorage.setItem('sc_reread_182', '{}'); return window.FalconShamDekont.rereadOld(5); });
  t = (await q('SELECT t.*, p.name AS pname FROM cash_transactions t LEFT JOIN people p ON p.id = t.person_id WHERE t.id = ?', [r2.id]))[0];
  d = JSON.parse(t.sc_doc);
  console.log('2) yeniden okuma (', n2, 'kayıt değişti):', t.amount, d.time, d.amount, '|', t.pname, '|', t.sc_note, '|', t.description, '|', JSON.stringify(d.extra));
  assert.strictEqual(t.amount, 2145.75); assert.strictEqual(d.time, '10:55:29'); assert.strictEqual(t.pname, 'MUSA IBRAHIM');
  assert.strictEqual(t.sc_note, 'benim notum'); assert.strictEqual(t.description, 'SW NUH CONNECTORS PROJECT'); assert.strictEqual(d.from_account, '************0921');
  const people = await q("SELECT COUNT(*) AS n FROM people WHERE name = 'MUSA IBRAHIM'");
  assert.strictEqual(people[0].n, 1, 'kişi bir kez');

  // 3) yalnız çevrimdışı okuma
  await aiMode({ off: true });
  const off = await page.evaluate(async ([b64, name]) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const r = await window.FalconShamDekont.read(u8, 'application/pdf', name);
    const d = Object.assign({}, r.doc); delete d._conf; return { source: r.source, doc: d };
  }, [b64, name]);
  console.log('3) çevrimdışı:', off.source, JSON.stringify(off.doc));

  // 4) ayrıntıdaki dekont kutusu (ekran görüntüsü)
  await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
  await page.evaluate(() => { location.hash = '#/cash'; });
  await page.waitForTimeout(2500);
  const row = page.locator('tr', { hasText: 'SW NUH' }).first();
  if (await row.count()) {
    await row.click(); await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, 'dekont-kutusu.png') });
    const txt = await page.evaluate(() => document.body.innerText);
    console.log('4) kutuda:', ['631922322', 'MUSA IBRAHIM', '************0921', 'FEE', 'Diğer alanlar', 'Dekont oluşturma'].map((k) => k + ':' + txt.includes(k)).join(' '));
  } else console.log('4) satır bulunamadı');
  await app.close();
  fs.rmSync(ud, { recursive: true, force: true });
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  console.log('TAMAM sham-182', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
