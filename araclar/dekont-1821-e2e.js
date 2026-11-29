#!/usr/bin/env node
// 1.82.1 Sham Cash dekontu (gerçek dekontlar): BÜTÜN bilgiler eksiksiz + gönderen kişi olarak + 1.82.0 hasarının onarımı (gerçek Electron, boş veri klasörü, yapay zekâ yok = çevrimdışı okuma).
//   SHAM_ORNEK=<klasör: dekont-a.pdf (kuruşlu tutar, alt satırda not), dekont-b.pdf (binlik ayraçlı tutar), beklenen.json> PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core \
//     xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/dekont-1821-e2e.js [çıktı-klasörü]
// Gerçek dekontlar ve beklenen değerler (adlar, işlem no, tutar) depoya KONMAZ (açık depo) — beklenen.json SHAM_ORNEK klasöründe:
//   {sender, me, sender_last4, me_last4, ref1, ref2, note1, note2, amount1, amount1n, amount1tr, amount2n, time1, date, iso}
// Yeni düzen: NOTE değeri etiketin ALTINDA, gönderen adı Latin harfli, tutar kuruşlu.
// 1) Para Girişi + dekont-a → kuruşlu tutar, tarih, kasa, gönderen Kişiler'de, dekont notu Notum'da; Kaydet →
//    sc_doc'ta bütün alanlar (tür, no, tarih, saat, gönderen + hesap, alıcı + hesap, tutar, not, oluşturma tarihi), kişi oluşturuldu ve bağlandı
// 2) Düzenle penceresi: dekont kutusunda bütün alanlar + Kopyala
// 3) dekont-b (binlik ayracı ondalık sanılmamalı) + aynı gönderen → mevcut kişiyle eşleşir (ikinci kişi oluşmaz)
// 4) 1.82.0'ın bozduğu kayıt (tutar binlik ayracı rakam sanılmış, not «CC») → açılıştaki onarım (rereadOld 'repair') doğru tutar ve notu yazar; kullanıcının açıklaması korunur
// 5) Aramada gönderen adı / hesap son 4 / işlem no ile bulunur  6) en / ar ekranları
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || '/tmp/dekont-1821');
const SAMPLE = process.env.SHAM_ORNEK;
if (!SAMPLE) { console.error('SHAM_ORNEK=<klasör> gerekli'); process.exit(2); }
const electron = require(path.join(ROOT, 'node_modules', 'electron'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const E = JSON.parse(fs.readFileSync(path.join(SAMPLE, 'beklenen.json'), 'utf8'));
const ME = E.me;

(async () => {
  const errors = [];
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-dekont1821-'));
  const app = await pw._electron.launch({
    executablePath: electron, args: [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + ud],
    env: { ...process.env, FALCON_TEST_NO_PIN: '1', FALCON_TEST_OLD_DATA_CHOICE: '1', FALCON_TEST_NO_UPDATE: '1', FALCON_TEST_DOCS_DIR: path.join(ud, 'belgeler') },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  const pickFile = (p) => app.evaluate(({ dialog }, p) => { dialog.showOpenDialogSync = () => [p]; }, p);
  await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('ai:request'); ipcMain.handle('ai:request', async () => ({ status: 0, data: null, error: 'net::ERR_INTERNET_DISCONNECTED' })); });
  const q = (sql, a) => page.evaluate(([sql, a]) => window.falcon.db.all(sql, a || []), [sql, a]);
  await page.waitForSelector('.topbar-actions', { timeout: 30000 });
  await page.evaluate(async ([ver, E]) => {
    localStorage.setItem('fc.onboarding.done', 'true'); localStorage.setItem('fc.whatsnew.seen', JSON.stringify(ver));
    await window.falcon.settings.set('language', 'tr');
    await window.falcon.call('saveAccount', { id: 1, name: 'Sham Cash USD' });
    await window.falcon.settings.set('shamcash_me', JSON.stringify({ names: [E.me], accounts: [E.me_last4] }));
  }, [require('../package.json').version, E]);
  const home = async () => {
    await page.reload(); await page.waitForSelector('.topbar-actions', { timeout: 30000 });
    await page.addStyleTag({ content: '.aduy-ort{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/cash'; }); await sleep(1500);
  };
  await home();
  const dlg = page.locator('.modal').last();
  const inputs = () => dlg.evaluate((d) => [...d.querySelectorAll('input,textarea')].map((i) => i.value));
  const save = async () => { await dlg.locator('button:visible', { hasText: /^(Kaydet|Save|حفظ)$/ }).last().click(); await dlg.waitFor({ state: 'detached', timeout: 15000 }); };
  const cancel = async () => { await dlg.locator('button:visible', { hasText: /^(İptal|Vazgeç|Cancel|إلغاء)$/ }).last().click().catch(() => page.keyboard.press('Escape')); await dlg.waitFor({ state: 'detached', timeout: 10000 }).catch(() => {}); };
  const readIn = async (file, btn) => {
    await page.getByRole('button', { name: btn || 'Para Girişi' }).first().click();
    await dlg.waitFor();
    await pickFile(file);
    await dlg.locator('.sc-attach-btn').click();
    await dlg.locator('.sc-read').waitFor({ timeout: 90000 });
    await page.waitForFunction(() => { const m = document.querySelector('.modal .sc-read .sc-msg'); return m && !/arkada sürüyor|in the background|في الخلفية/.test(m.textContent); }, null, { timeout: 90000 });
    await sleep(500);
  };
  const peopleOf = (id) => q('SELECT p.name FROM cash_transaction_people x JOIN people p ON p.id = x.person_id WHERE x.transaction_id = ?', [id]).catch(() => q('SELECT person_id FROM cash_transactions WHERE id = ?', [id]));

  // 1) dekont-a
  const t0 = Date.now();
  await readIn(path.join(SAMPLE, 'dekont-a.pdf'));
  console.log('okuma', Date.now() - t0, 'ms');
  let v = await inputs();
  assert.ok(v.includes(String(E.amount1n)), 'tutar kuruşlu ' + JSON.stringify(v));
  assert.ok(v.includes('2026-11-29'), 'tarih');
  assert.ok(v.some((x) => x.includes(E.sender)), 'gönderen Kişiler alanında ' + JSON.stringify(v));
  assert.ok(v.includes(E.note1), 'dekont notu ' + JSON.stringify(v));
  const rt = await dlg.locator('.sc-read').textContent();
  for (const s of [E.ref1, E.time1, E.sender, E.sender_last4, E.me_last4, E.amount1, E.note1]) assert.ok(rt.includes(s), 'okuma tablosunda ' + s + ' | ' + rt);
  await page.screenshot({ path: path.join(OUT, 'tr-1-okundu.png') });
  await save();
  let tx = (await q('SELECT * FROM cash_transactions WHERE sc_ref = ?', [E.ref1]))[0];
  assert.ok(tx, 'kaydedildi');
  assert.strictEqual(tx.direction, 'in'); assert.strictEqual(tx.amount, E.amount1n); assert.strictEqual(tx.date, E.iso); assert.strictEqual(tx.account_id, 1);
  assert.strictEqual(tx.sc_name, E.sender); assert.strictEqual(tx.sc_account, '************' + E.sender_last4);
  assert.strictEqual(tx.sc_note, E.note1);
  let doc = JSON.parse(tx.sc_doc);
  assert.deepStrictEqual({ kind: doc.kind, ref: doc.ref, date: doc.date, time: doc.time, from_name: doc.from_name, from_account: doc.from_account, to_name: doc.to_name, to_account: doc.to_account, amount: doc.amount, currency: doc.currency, note: doc.note, generated: doc.generated },
    { kind: 'RECEIVE', ref: E.ref1, date: E.date, time: E.time1, from_name: E.sender, from_account: '************' + E.sender_last4, to_name: ME, to_account: '************' + E.me_last4, amount: E.amount1, currency: 'USD', note: E.note1, generated: E.date });
  const persons = await q('SELECT * FROM people WHERE name = ?', [E.sender]);
  assert.strictEqual(persons.length, 1, 'kişi oluşturuldu');
  console.log('1) dekont-a: bütün alanlar + kişi ✓', JSON.stringify(await peopleOf(tx.id)));

  // 2) Düzenle: dekont kutusunda bütün alanlar
  await home();
  // Sham Cash çipi: girişte tutar artı, «Gönderen»
  await page.locator('tr', { hasText: E.amount1tr }).first().locator('.sc-chip').click();
  await dlg.waitFor(); await sleep(400);
  const chip = await dlg.textContent();
  assert.ok(!chip.includes('-' + E.amount1tr), 'çipte giriş eksi görünmemeli ' + chip.slice(0, 120));
  assert.ok(/Gönderen/.test(chip), 'çipte Gönderen');
  await page.screenshot({ path: path.join(OUT, 'tr-2a-cip.png') });
  await dlg.locator('button', { hasText: /^(Kapat|Close|إغلاق)$/ }).last().click(); await dlg.waitFor({ state: 'detached' }).catch(() => {});
  // Hareketi düzenle
  await page.locator('tr', { hasText: E.amount1tr }).first().locator('button.icon-btn:not(.danger)').last().click();
  await dlg.waitFor();
  await sleep(500);
  const box = await dlg.locator('.sc-doc').textContent();
  for (const s of ['RECEIVE', E.ref1, E.time1, E.sender, '************' + E.sender_last4, ME, '************' + E.me_last4, E.amount1 + ' USD', E.note1, E.date]) assert.ok(box.includes(s), 'dekont kutusunda ' + s + ' | ' + box);
  await page.screenshot({ path: path.join(OUT, 'tr-2-duzenle.png') });
  const outside = await dlg.evaluate((d) => { const c = d.cloneNode(true); c.querySelectorAll('.sc-doc').forEach((x) => x.remove()); return c.textContent + ' ' + [...d.querySelectorAll('input')].map((i) => i.value).join(' '); });
  assert.ok(outside.includes(E.sender), 'düzenlemede Kişiler');
  assert.ok(await dlg.locator('.sc-doc button', { hasText: 'Kopyala' }).count() >= 3, 'Kopyala düğmeleri (no + iki hesap)');
  await page.screenshot({ path: path.join(OUT, 'tr-2-duzenle.png') });
  await cancel();
  console.log('2) düzenleme penceresi ✓');

  // 3) dekont-b — aynı gönderen, mevcut kişi
  await readIn(path.join(SAMPLE, 'dekont-b.pdf'));
  v = await inputs();
  assert.ok(v.includes(String(E.amount2n)), 'tutar (binlik ayracı ondalık sanılmamalı) ' + JSON.stringify(v));
  assert.ok(v.includes(E.note2), 'not');
  await save();
  tx = (await q('SELECT * FROM cash_transactions WHERE sc_ref = ?', [E.ref2]))[0];
  assert.strictEqual(tx.amount, E.amount2n);
  assert.strictEqual((await q('SELECT * FROM people WHERE name = ?', [E.sender])).length, 1, 'ikinci kişi oluşmadı');
  console.log('3) dekont-b + mevcut kişi ✓');

  // 4) 1.82.0 hasarı: tutarın ondalık ayracı rakam sanılmış (×1000), not «CC» (kayıt + Notum aynı), kullanıcı açıklaması ayrı
  const first = (await q('SELECT id FROM cash_transactions WHERE sc_ref = ?', [E.ref1]))[0];
  await page.evaluate((id) => window.falcon.call('deleteCashTx', { id }), first.id);
  const badAmt = String(Math.round(E.amount1n * 1000));
  const oldId = await page.evaluate(async ([b64, E, bad]) => {
    const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const fn = 'sham_cash_receipt_' + E.iso.replace(/-/g, '') + '_000000.pdf';
    let f = await window.falcon.files.saveReceipt(u8, fn); f = f && f.data ? f.data : f;
    let r = await window.falcon.call('importShamCashReceipt', { doc: { kind: 'RECEIVE', ref: E.ref1, date: E.date, time: E.time1, from_name: E.sender, amount: bad, currency: 'USD', note: 'CC', file_name: fn },
      direction: 'in', account_id: 1, amount: Number(bad), date: E.iso, description: 'benim açıklamam', note: 'CC', receipt: { relPath: f.relPath, originalName: fn, mime: 'application/pdf' } });
    r = r && r.data ? r.data : r;
    return r.id;
  }, [fs.readFileSync(path.join(SAMPLE, 'dekont-a.pdf')).toString('base64'), E, badAmt]);
  await page.evaluate(() => localStorage.removeItem('sc_reread_1821'));
  const nfix = await page.evaluate(() => window.FalconShamDekont.rereadOld(40));
  console.log('onarılan kayıt:', nfix);
  tx = (await q('SELECT * FROM cash_transactions WHERE id = ?', [oldId]))[0];
  doc = JSON.parse(tx.sc_doc);
  assert.strictEqual(tx.amount, E.amount1n, 'tutar onarıldı ' + tx.amount);
  assert.strictEqual(doc.note, E.note1, 'not onarıldı');
  assert.strictEqual(tx.sc_note, E.note1);
  assert.strictEqual(tx.description, 'benim açıklamam', 'kullanıcının açıklaması korunur');
  assert.strictEqual((await q('SELECT amount FROM cash_transactions WHERE sc_ref = ?', [E.ref2]))[0].amount, E.amount2n, 'sağlam kayda dokunulmadı');
  console.log('4) 1.82.0 hasarı onarıldı ✓');

  // 5) arama
  await home();
  for (const s of [E.sender.split(' ')[0], E.sender_last4, E.ref1]) {
    const inp = page.locator('input[type=search], input[placeholder*="Ara"]').first();
    await inp.fill(s); await sleep(600);
    assert.ok(await page.locator('tbody tr', { hasText: 'Sham Cash' }).count() >= 1, 'aramada bulundu: ' + s);
  }
  await page.locator('input[type=search], input[placeholder*="Ara"]').first().fill('');
  console.log('5) arama ✓');

  // 6) en / ar
  for (const lg of ['en', 'ar']) {
    await page.evaluate((lg) => window.falcon.settings.set('language', lg), lg);
    await home();
    await page.locator('tbody tr').first().locator('button.icon-btn:not(.danger)').last().click();
    await dlg.waitFor(); await sleep(500);
    const b = await dlg.locator('.sc-doc').textContent();
    assert.ok(b.includes(E.sender), lg + ' kutu');
    assert.ok(!/[ğüşıİ]/.test(b.split(E.note1).join('').split(E.note2).join('')), lg + ': Türkçe karışmadı ' + b);
    await page.screenshot({ path: path.join(OUT, lg + '-duzenle.png') });
    await cancel();
  }

  const bad = errors.filter((e) => !/ResizeObserver/.test(e));
  assert.deepStrictEqual(bad, [], 'sayfa hatası yok');
  await app.close();
  console.log('dekont-1821 e2e: TAMAM →', OUT);
})().catch(async (e) => { console.error('HATA:', e && e.stack || e); process.exit(1); });
