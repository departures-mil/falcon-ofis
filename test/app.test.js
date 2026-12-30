// Falcon Ofis — Node testleri (Electron gerekmez): sürüm, ortak çekirdek kopyası, arayüz bağlantıları, güncelleme kanalı,
// eşitlemede "hiçbir kayıt silinmez" kuralı (Wi‑Fi + bulut → arşiv), eski kanal paketi, paketleme ayarları.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const semver = (v) => String(v).split('.').map(Number);
const cmp = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };

test('sürüm: X.Y.Z, yayınlanmış en yüksek sürümden (1.57.0) büyük, notlar üç dilde', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.ok(cmp(pkg.version, '1.57.0') > 0, pkg.version);
  const notes = JSON.parse(read('release-notes.json'));
  for (const l of ['tr', 'en', 'ar']) assert.ok(String(notes[l] || '').length > 20, 'release-notes ' + l);
  assert.match(read('dist/assets/fc-falcon.js'), new RegExp(`'${pkg.version.replace(/\./g, '\\.')}': \\{`), 'neler yeni (NEWS) bu sürüm');
  assert.strictEqual(pkg.name, 'falcon-ofis');
  assert.strictEqual(pkg.productName, 'Falcon Ofis');
  assert.strictEqual(pkg.build.appId, 'com.falcon.ofis');
  assert.strictEqual(pkg.build.productName, 'Falcon Ofis');
  assert.strictEqual(String(pkg.falconElectron), String(pkg.devDependencies.electron).replace(/^\D*/, '').split('.')[0], 'falconElectron = Electron ana sürümü (eski kabuk köprüsü)');
});

test('karşılama yazısı: güncelleme sonrası ilk açılışta bir kez, ekranın ortasında yeşil-mavi çerçevede «deneme deepseek 222»', () => {
  const src = read('dist/assets/karsilama-falcon.js');
  assert.ok(src.includes('el.textContent = "deneme deepseek 222"'), 'karşılama yazısı');
  assert.ok(src.includes(`const version = "${pkg.version}"`), 'karşılama sürüm damgası package.json ile aynı');
  assert.ok(src.includes('border:3px solid transparent'), 'çerçeve');
  assert.ok(src.includes('padding-box') && src.includes('linear-gradient(135deg,#22c55e,#22d3ee,#3b82f6) border-box'), 'yeşil-mavi çerçeve');
  assert.ok(!src.includes('123DENEME321'), 'eski deneme yazısı kalmadı');
  assert.ok(!src.includes('güncellendi'), 'eski karşılama yazısı kalmadı');
  assert.ok(src.includes("localStorage.getItem(key)"), 'bir kez gösterme anahtarı');
  assert.ok(/position:fixed;left:50%;top:50%;transform:translate\(-50%,-50%\)/.test(src), 'ekranın ortası');
  assert.ok(read('dist/index.html').includes('./assets/karsilama-falcon.js'), 'index.html etiketi');
  assert.ok(read('dist/index.html').indexOf('karsilama-falcon.js') < read('dist/index.html').indexOf('type="module"'), 'modülden önce');
  assert.ok(read('araclar/telefon-yayinla.js').includes("'karsilama-falcon.js'"), 'telefon paketine kopyalanır');
  assert.ok(!src.includes('fetch('), 'ilk açılış internet gerektirmez');
  assert.ok(src.includes('info.version !== version'), 'yalnızca hedef sürümde');
  assert.ok(src.includes('setTimeout(() => el.remove(), 5000)'), 'bir süre sonra kendiliğinden kapanır');
});

test('ortak çekirdek kopyası: VERSION, dosyalar, kapsamlı CSS', () => {
  const v1 = read('cekirdek/VERSION'), v2 = read('dist/cekirdek/VERSION');
  assert.match(v1, /^ortak-cekirdek [0-9a-f]{40}\n/);
  assert.strictEqual(v1, v2);
  for (const f of ['cekirdek/electron/fc-electron-main.js', 'cekirdek/electron/fc-preload.js', 'cekirdek/electron/fcd1.js', 'dist/cekirdek/fc-core.js', 'dist/cekirdek/css/tokens.css', 'dist/cekirdek/css/core.css', 'dist/cekirdek/css/core-falcon.css']) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  const core = read('dist/cekirdek/fc-core.js');
  for (const m of ['FC.updater = api', 'FC.topbar = api', 'FC.crash = api', 'FC.onboarding = api', 'FC.whatsnew', 'FC.agent']) assert.ok(core.includes(m), m);
  assert.ok(/HTTP_404\\b\/\.test\(txt\)\) return null/.test(core), 'kabuk indirmesinde 404 = güncel (çekirdekte)');
  assert.ok(core.includes("status: p ? (bgOk ? 'queued' : 'available')"), 'otomatik güncelleme (arka planda indir, kapanınca kur)');
  // core-falcon.css: Falcon'un kendi görünümünü değiştiren kapsamsız seçici yok
  const css = read('dist/cekirdek/css/core-falcon.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const sels = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter((s) => s && !s.startsWith('@'));
  for (const s of sels) for (const p of s.split(/,(?![^()]*\))/)) assert.ok(/\.fc-scope/.test(p), 'kapsamsız seçici: ' + p);
  assert.ok(!fs.existsSync(path.join(ROOT, 'dist/assets/fc-agent.js')), 'bağımsız fc-agent kopyası kaldırıldı (çekirdek FC.agent)');
  assert.ok(!fs.existsSync(path.join(ROOT, 'electron/fc-agent-main.js')));
});

test('arayüz: index.html çekirdeği yükler, CSP gerekli adresleri içerir', () => {
  const html = read('dist/index.html');
  const i = (s) => html.indexOf(s);
  assert.ok(i('cekirdek/fc-core.js') > 0 && i('cekirdek/fc-core.js') < i('assets/fc-falcon.js'), 'fc-core.js → fc-falcon.js');
  assert.ok(i('assets/fc-falcon.js') < i('type="module"'), 'yapıştırıcı React paketinden önce');
  assert.ok(i('index-') < i('cekirdek/css/tokens.css'), 'tokens.css Falcon CSS\'inden sonra (şemalar geçerli olsun)');
  assert.ok(i('cekirdek/css/core-falcon.css') > 0 && i('cekirdek/css/core.css') < 0, 'yalnız kapsamlı çekirdek CSS');
  for (const h of ['https://firestore.googleapis.com', 'https://formsubmit.co', 'https://generativelanguage.googleapis.com', 'https://github.com']) assert.ok(html.includes(h), 'CSP ' + h);
  assert.ok(!/fc-agent\.js|agent-baslat/.test(html));
  const bundle = fs.readdirSync(path.join(ROOT, 'dist/assets')).find((f) => /^index-.*\.js$/.test(f));
  assert.ok(read('dist/assets/' + bundle).includes('window.falcon?.appInfo().then(e=>o(e.version))'), 'ekranda tam sürüm (patch-ui-158)');
  const glue = read('dist/assets/fc-falcon.js');
  for (const m of ["data-win': 'half'", 'FC.settings.about', 'FC.crash.card', 'FC.onboarding.maybeStart', 'fo-contact', "setupChannel: 'win-setup'", 'fo.bridge.title']) assert.ok(glue.includes(m), m);
  assert.ok(!glue.includes("registerScheme('klasik'"), 'klasik şema kaydedilmez (Falcon görünümü zaten varsayılan)');
});

test('güncelleme yalnız GitHub: eski Firebase / raw güncelleyici ve yayın kutusu kaldırıldı', () => {
  const main = read('electron/main.js'), pre = read('electron/preload.js');
  assert.ok(!fs.existsSync(path.join(ROOT, 'electron/updater.js')));
  assert.ok(!fs.existsSync(path.join(ROOT, 'electron/yayin.js')));
  assert.ok(!/createUpdater|createPublisher|guncellemeler|update:install|watchLocalUpdate/.test(main));
  assert.ok(!/'update:check'|update:\s*\{/.test(pre), 'eski falcon.update köprüsü yok');
  assert.ok(pre.includes("require('../cekirdek/electron/fc-preload.js')"));
  assert.ok(main.includes("require('../cekirdek/electron/fc-electron-main')"));
  for (const m of ["'fc:update:full'", "'fc:update:patch'", 'writeDataPointer', 'Uninstall Falcon Ofis.exe', 'rememberCrash', 'beforeUpdate']) assert.ok(main.includes(m), m);
  const wf = read('.github/workflows/release.yml');
  assert.ok(wf.includes('departures-mil/ortak-cekirdek/.github/workflows/reusable-release.yml@main'));
  assert.ok(/win-app=app\.asar/.test(wf) && /win-setup=\*Setup\*\.exe/.test(wf));
  assert.ok(/needs: \[build, build-phone\]/.test(wf), 'Windows ve Android hazır olmadan yayın yapılmaz');
  assert.ok(wf.includes('android=Falcon-Ofis-v*.apk') && wf.includes('telefon-*.fopk'));
  assert.ok(/needs: \[build, release\]/.test(wf), 'telefonun canlı kanalı yayın başarıyla tamamlandıktan sonra açılır');
  assert.ok(!fs.existsSync(path.join(ROOT, '.github/workflows/kurulum.yml')), 'eski kurulum iş akışı kaldırıldı (release ile çakışmasın)');
});

test('Windows Güncelle: sürümü denetler, eşzamanlı tıklamalarda tek indirme yapar', async () => {
  const { webcrypto, createHash } = require('node:crypto');
  const vm = require('node:vm');
  const bytes = Buffer.from('new app.asar');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  let publish, checks = 0, downloads = 0, installs = 0;
  const manifest = new Promise((resolve) => { publish = resolve; });
  const sandbox = { crypto: webcrypto, Uint8Array, TextDecoder, URL, setTimeout, clearTimeout };
  vm.runInNewContext(read('dist/cekirdek/fc-core.js'), sandbox);
  const { FC } = sandbox;
  FC.host = {
    can: { update: true },
    update: {
      deferred: true, applyStaged() {}, applyPatch() {},
      async installFull(data, meta) {
        installs++;
        assert.strictEqual(meta.deferred, undefined);
        assert.strictEqual(Buffer.from(data).toString(), bytes.toString());
        return 'done';
      }
    },
    net: {
      async download(url) {
        if (url.endsWith('latest.json')) { checks++; return manifest; }
        downloads++;
        assert.ok(url.endsWith('/v2.0.0/app.asar'));
        return bytes;
      }
    }
  };
  FC.updater._config({ repo: 'falcon-ofis', version: '1.89.4' });
  const startup = FC.updater.check({ silent: true });
  const clicked = FC.updater.run({ check: true });
  const clickedAgain = FC.updater.run({ check: true });
  publish(Buffer.from(JSON.stringify({
    schema: 1, version: '2.0.0', assets: {
      'win-app': { file: 'app.asar', size: bytes.length, sha256 }
    }
  })));
  await Promise.all([startup, clicked, clickedAgain]);
  assert.deepStrictEqual([checks, downloads, installs], [1, 1, 1]);
  assert.strictEqual(FC.updater.state().status, 'done');
});

test('paketleme: NSIS kullanıcı başına, tek tık, tr/en/ar; çekirdek pakette', () => {
  const b = pkg.build;
  assert.deepStrictEqual(b.win.target.map((t) => t.target), ['nsis']);
  assert.strictEqual(b.nsis.oneClick, true);
  assert.strictEqual(b.nsis.perMachine, false);
  assert.strictEqual(b.nsis.deleteAppDataOnUninstall, false);
  assert.deepStrictEqual(b.nsis.installerLanguages, ['tr_TR', 'en_US', 'ar_SA']);
  assert.ok(b.files.includes('cekirdek/**'));
  assert.ok(fs.existsSync(path.join(ROOT, b.win.icon)), 'simge');
  assert.match(b.nsis.artifactName, /Setup/);
});

async function openDb() {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs({ wasmBinary: fs.readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm')) });
  const { DatabaseCore } = require('../electron/db-core');
  class Mem extends DatabaseCore { save() {} }
  return new Mem().openWith(SQL, null);
}

test('Wi‑Fi eşitleme: öbür cihazda silinen kayıt silinmez, arşive alınır ve geri yüklenebilir', async () => {
  const { createLanStore, merge } = require('../electron/lan-db');
  const A = await openDb(), B = await openDb();
  const la = createLanStore(A), lb = createLanStore(B);
  la.prepare(); lb.prepare();
  A.run("INSERT INTO people (id, name) VALUES (777, 'Ahmet')");
  // ilk eşitleme: kayıt iki tarafta
  let m = merge(la.exportState(), lb.exportState());
  la.applyState(m); lb.applyState(m);
  assert.ok(B.get('SELECT name FROM people WHERE id = 777'));
  // A'da silinir, sonra eşitlenir
  await new Promise((r) => setTimeout(r, 5));
  A.run('DELETE FROM people WHERE id = 777');
  m = merge(la.exportState(), lb.exportState());
  const rep = lb.applyState(m, { dev: 'telefon' });
  assert.strictEqual(rep.deleted, 0);
  assert.strictEqual(rep.archived, 1);
  const arc = lb.archiveList();
  assert.strictEqual(arc.length, 1);
  assert.strictEqual(arc[0].tbl, 'people');
  assert.strictEqual(JSON.parse(arc[0].data).name, 'Ahmet');
  assert.strictEqual(arc[0].kaynak, 'wifi');
  // geri yükleme
  lb.archiveRestore(arc[0].n);
  assert.strictEqual(B.get('SELECT name FROM people WHERE id = 777').name, 'Ahmet');
  assert.ok(lb.archiveList()[0].restored_at);
  assert.throws(() => lb.archiveRestore(arc[0].n), /ERR_ARCHIVE_TAKEN/);
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'electron/lan-db.js'), 'utf8'), fs.readFileSync(path.join(ROOT, 'dist/assets/lan-db.js'), 'utf8'), 'masaüstü ve arayüz kopyası aynı');
});

test('bulut eşitleme: buluttan gelen silme de arşive gider (dosyalar silinmez)', () => {
  const s = read('electron/sync.js');
  assert.ok(/archiveRow\(db, tbl, pk, old, 'bulut'/.test(s));
  assert.ok(!/removedFiles\.add\(/.test(s), 'silinen kaydın dosyası silinmez');
});

test('eski kanal paketi (FOPK1): oluşturma / açma, yol güvenliği, imza doğrulaması', () => {
  const pack = require('../electron/update-pack');
  const os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-pack-'));
  fs.writeFileSync(path.join(dir, 'a.txt'), 'merhaba');
  const gz = pack.createPack('1.58.0', [{ path: 'package.json', file: path.join(ROOT, 'package.json') }, { path: 'electron/a.txt', file: path.join(dir, 'a.txt') }]);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fo-out-'));
  const r = pack.extractPack(gz, out);
  assert.strictEqual(r.version, '1.58.0');
  assert.strictEqual(fs.readFileSync(path.join(out, 'electron/a.txt'), 'utf8'), 'merhaba');
  assert.strictEqual(pack.verify('masaustu', '1.58.0', pack.sha256(gz), 'bozuk'), false);
  const crypto = require('crypto');
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const sig = pack.sign(privateKey.export({ type: 'pkcs8', format: 'pem' }), 'masaustu', '1.58.0', pack.sha256(gz));
  const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  assert.ok(pack.verify('masaustu', '1.58.0', pack.sha256(gz), sig, pub));
  assert.ok(!pack.verify('telefon', '1.58.0', pack.sha256(gz), sig, pub), 'platform imzaya dahil');
  assert.strictEqual(pack.compareVersions('1.58.0', '1.57.0'), 1);
});

test('her açılışta tam ekran (1.58.1): pencere seçimi kalıcı değil, açılış ayara bağlı değil', () => {
  const m = read('electron/main.js');
  assert.ok(!/security\.windowMode\(\)/.test(m), 'açılış security.windowMode() okumamalı');
  assert.ok(!/security\.setWindowMode\(/.test(m), 'pencere seçimi kalıcı kaydedilmemeli');
  assert.match(m, /const fullscreen = true;/);
  const js = fs.readdirSync(path.join(ROOT, 'dist/assets')).filter((f) => /^index-.*\.js$/.test(f)).map((f) => read('dist/assets/' + f)).join('');
  assert.ok(js.includes('`rate-value rate-empty`'), 'kur girilmedi küçük metin yaması');
  assert.match(read('dist/assets/fc-falcon.css'), /html\[dir=rtl\] \.fa-fab/);
});

test('güncelleme takası betiği (1.58.2): gizli, takılmaz, Türkçe yol betiğe yazılmaz', () => {
  const takas = require('../electron/takas');
  const s = takas.script();
  assert.ok(/^[\x00-\x7f]*$/.test(s), 'betik yalnız ASCII (yollar ortam değişkeninde)');
  assert.ok(!/\(\s*[^)]*%[NM]%/.test(s) && !s.includes('!N!'), 'sayaç parantez bloğu içinde okunmuyor');
  assert.match(s, /if %N% EQU 15 taskkill \/F \/PID %FCU_PID%/, 'kapanmayan program zorla kapatılır');
  assert.match(s, /if %N% GEQ 30 goto gone/, 'bekleme sınırlı');
  assert.match(s, /if %M% GEQ 10 goto copy/, 'taşıma denemesi sınırlı, sonra kopyalama');
  assert.match(s, /fc \/B "%FCU_N%" "%FCU_T%" >NUL 2>&1 \|\| goto crestore/, 'kopya bayt bayt doğrulanır, tutmazsa eskisi geri konur');
  assert.ok(read('electron/main.js').includes("a !== '--hidden'"), 'Güncelle sonrası program görünür açılır (--hidden taşınmaz)');
  const main = read('electron/main.js');
  assert.ok(main.includes("require('./takas').start("), 'main.js güvenli takası kullanır');
  assert.ok(/FCU_NORUN%"=="1" goto son/.test(s), 'kapanışta kurulum: program yeniden açılmaz');
  assert.ok(main.includes("ipcMain.handle('fc:update:applyStaged'") && main.includes("app.on('will-quit'"), 'otomatik güncelleme: hazırla, kapanınca kur');
  assert.ok(!/spawn\(exe, \[\], \{ detached: true, stdio: 'ignore', windowsHide: false \}\)/.test(main), 'kurulum görünür açılmaz (sessiz)');
  assert.ok(!/fcMain\.swapAndRelaunch\(\{\}, st\);\s*return 'restarting'/.test(main), 'çekirdeğin pencereli betiği kullanılmıyor');
  assert.ok(read('.github/workflows/release.yml').includes('node test/win-takas.js'), 'Windows CI testi');
});

test('fatura (1.59): kalemler, vergi, kasaya giriş yap / yapma, kısmi tahsilat, silme; para çıkışında ödeme yöntemi', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const r = s.call('saveInvoice', { date: '2026-11-27', customer: { name: 'Ahmet' }, currency: 'USD', items: [{ name: 'Kablo', qty: 2, price: 10.5 }, { name: 'Montaj', qty: 1, price: 30 }], discount: 1, tax_rate: 10, record_cash: true, pay_amount: 20 });
  let inv = db.get('SELECT * FROM invoices WHERE id = ?', [r.id]);
  assert.strictEqual(inv.total, 55); assert.strictEqual(inv.paid, 20); assert.strictEqual(inv.status, 'partial');
  assert.match(inv.number, /^FAL-2026-0001$/);
  const tx = db.get("SELECT * FROM cash_transactions WHERE related_type = 'invoice'");
  assert.strictEqual(tx.direction, 'in'); assert.strictEqual(tx.amount, 20); assert.strictEqual(tx.category, 'sale');
  const r2 = s.call('saveInvoice', { date: '2026-11-27', customer: 'Veli', currency: 'SYP', items: [{ name: 'X', qty: 1, price: 150000 }] });
  assert.strictEqual(db.get('SELECT status FROM invoices WHERE id = ?', [r2.id]).status, 'pending');
  assert.strictEqual(db.get("SELECT COUNT(*) AS n FROM cash_transactions WHERE related_type = 'invoice'").n, 1, 'kasaya giriş yapma: kasa değişmez');
  assert.throws(() => s.call('addInvoicePayment', { invoice_id: r.id, amount: 36 }), /ERR_INVOICE_OVERPAY/);
  s.call('addInvoicePayment', { invoice_id: r.id, amount: 35, date: '2026-11-28' });
  assert.strictEqual(db.get('SELECT status FROM invoices WHERE id = ?', [r.id]).status, 'paid');
  s.call('deleteInvoice', { id: r.id });
  assert.strictEqual(db.get("SELECT COUNT(*) AS n FROM cash_transactions WHERE related_type = 'invoice'").n, 0);
  assert.ok(db.get("SELECT COUNT(*) AS n FROM trash_items WHERE kind = 'invoices'").n >= 1, 'silinenler kutusunda');
  s.call('saveGift', { person: { name: 'Ali' }, amount: 5, currency: 'USD', date: '2026-11-27', pay_method: 'shamcash', sc_account: '123', sc_save_payee: true });
  assert.strictEqual(db.get("SELECT pay_method FROM cash_transactions WHERE related_type = 'gift'").pay_method, 'shamcash');
  const acc = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD'").id;
  const c = s.call('saveCashTx', { account_id: acc, direction: 'out', amount: 3, date: '2026-11-27', pay_method: 'bank', sc_ref: 'H-1', sc_account: 'x' });
  const ct = db.get('SELECT pay_method, sc_ref, sc_account FROM cash_transactions WHERE id = ?', [c.id]);
  assert.deepStrictEqual([ct.pay_method, ct.sc_ref, ct.sc_account], ['bank', 'H-1', null]);
});

test('fatura (1.60): PDF çevrimdışı okuma — e-Fatura düzeni (satıcı, SAYIN, bilgiler, kalemler, toplamlar)', () => {
  const P = require('../dist/assets/fatura-pdf.js');
  const r = P.normalize(P.parseLayout(JSON.parse(read('test/fixtures/efatura-sayfa.json'))));
  assert.strictEqual(r.buyer.name, 'İSTANİFY TEKNOLOJİ ANONİM ŞİRKETİ');
  assert.strictEqual(r.buyer.tax_no, '4811330402'); assert.strictEqual(r.buyer.tax_office, 'GÜNEŞLİ VERGİ DAİRESİ');
  assert.strictEqual(r.buyer.city, 'İSTANBUL'); assert.strictEqual(r.buyer.district, 'BAĞCILAR'); assert.strictEqual(r.buyer.email, 'istanify@gmail.com');
  assert.strictEqual(r.seller.name, 'İNFOTEK ELEKTRONİK SAN.VE TİC.A.Ş.'); assert.strictEqual(r.seller.tax_no, '4781182963'); assert.strictEqual(r.seller.mersis, '0478118296300001');
  assert.deepStrictEqual([r.meta.date, r.meta.number, r.meta.scenario, r.meta.inv_type, r.meta.customization, r.meta.issue_time], ['2026-11-12', 'ARM2026000030399', 'TEMELFATURA', 'SATIS', 'TR1.2', '15:05:03']);
  assert.strictEqual(r.meta.ettn, '67104465-1801-4E2A-92F7-5ECE6F290863'); assert.strictEqual(r.meta.campaign, 'MT1211551886'); assert.match(r.meta.cargo, /^MNG KARGO/);
  assert.strictEqual(r.items.length, 4); assert.strictEqual(r.currency, 'TRY');
  assert.deepStrictEqual(r.items[0], { name: 'WD19X-P1 19mm Anahtarlı Mandal Buton 2NO+2NC', code: 'BTN.MTL.01.000621', depot: 'K1B04', qty: 5, unit: 'Adet', price: 357, amount: 1785, vat: 20, vat_amount: 357, disc_rate: null, disc_amount: null });
  assert.strictEqual(r.items[1].price, 291.72); assert.strictEqual(r.items[3].qty, 20);
  assert.deepStrictEqual(r.totals, { subtotal: 6690.18, discount: 0, vat: 1338.04, total: 8028.22, payable: 8028.22 });
  const r2 = P.normalize(P.parseLayout(JSON.parse(read('test/fixtures/earsiv-sayfa.json'))));
  assert.deepStrictEqual(r2.items.map((x) => [x.name, x.qty, x.unit, x.price, x.vat, x.disc_amount]), [['Laptop çantası 15.6" su geçirmez siyah renk', 2, 'Adet', 450, 20, 0], ['USB-C kablo 1m', 10, 'Adet', 35.5, 10, 35.5], ['Kurulum hizmeti', 1.5, 'Saat', 1200, 20, 0]]);
  assert.deepStrictEqual([r2.buyer.name, r2.buyer.tax_no, r2.buyer.district, r2.seller.name, r2.meta.scenario, r2.meta.date, r2.totals.vat], ['Ahmet Yılmaz', '12345678901', 'KEÇİÖREN', 'ABC BİLİŞİM LTD. ŞTİ.', 'EARSIVFATURA', '2026-10-05', 571.95]);
  // PDF, Depo ve Stok Kodu hücrelerini tek metin parçası yapmışsa da ayrılır (gerçek faturada görüldü)
  const pg = JSON.parse(read('test/fixtures/efatura-sayfa.json'));
  const its = pg[0].items, d0 = its.findIndex((x) => x.str === 'K1B04'), c0 = its.findIndex((x) => x.str === 'BTN.MTL.01.000621');
  its[d0] = Object.assign({}, its[d0], { str: 'K1B04 BTN.MTL.01.000621', w: its[c0].x + its[c0].w - its[d0].x }); its.splice(c0, 1);
  const r3 = P.parseLayout(pg);
  assert.deepStrictEqual([r3.items[0].depot, r3.items[0].code, r3.items[0].name], ['K1B04', 'BTN.MTL.01.000621', 'WD19X-P1 19mm Anahtarlı Mandal Buton 2NO+2NC']);
  assert.strictEqual(P.num('1.785,00 TL'), 1785); assert.strictEqual(P.num('%20,00'), 20); assert.strictEqual(P.num('1,234.50'), 1234.5);
  assert.deepStrictEqual(P.rankModels(['gemini-3.8-flash', 'gemini-3.5-pro', 'gemini-3.6-pro-preview', 'gemini-3.6-pro-preview-tts']), ['gemini-3.6-pro-preview', 'gemini-3.5-pro', 'gemini-3.8-flash']);
  assert.deepStrictEqual(P.rankModels(['gemini-4-carbon', 'gemini-4-hydrogen', 'gemini-4-hydrogen-image', 'gemini-3.8-flash']), ['gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-3.8-flash']);
  const html = read('dist/index.html');
  assert.ok(html.indexOf('assets/qrcode-gen.js') < html.indexOf('assets/fatura-falcon.js') && html.includes('./assets/fatura-pdf.js'), 'karekod ve PDF okuyucu yüklenir');
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/assets/pdfjs/pdf.min.mjs')) && fs.existsSync(path.join(ROOT, 'dist/assets/pdfjs/pdf.worker.min.mjs')), 'pdf.js çevrimdışı okuma için pakette');
});

test('PDF aktarımı belge para biriminde kalır, kuruş farkları teyit edilmez', () => {
  const P = require('../dist/assets/fatura-pdf.js');
  const r = P.normalize({ currency: 'TL', items: [{ name: 'Kalem', qty: 2, price: '12.345,67 TL', amount: '24.691,34 TL' }],
    totals: { total: '24.691,34 TL' } });
  assert.strictEqual(r.currency, 'TRY');
  assert.strictEqual(P.selfCheck(r), true);
  const x = structuredClone(r);
  x.items[0].price += 0.01;
  assert.strictEqual(P.selfCheck(x), false);
  x.currency = 'USD';
  const restored = P.verify(x, r);
  assert.strictEqual(restored.currency, 'TRY');
  assert.strictEqual(restored.items[0].price, 12345.67);
  assert.strictEqual(P.selfCheck({ ...r, totals: { total: 24691.35 } }), false);
  assert.ok(P.normalize({ items: [{ name: 'A', cur: 'TRY' }, { name: 'B', cur: 'USD' }] }).mixedCurrencies);
  const code = read('dist/assets/fatura-falcon.js');
  const imp = code.slice(code.indexOf('function importPreview('), code.indexOf('function loadCust()'));
  assert.ok(imp.includes('data.currency = srcCur;'));
  assert.doesNotMatch(imp, /dstCur|invoiceMarketRates\(|invoiceFx(Draft|Value|Item)\(/);
});



test('LM Studio fatura taraması yalnız yerel adres ve görsel modeli kullanır', async () => {
  const { readLocalInvoice } = require('../electron/invoice-local');
  const input = { image: 'data:image/jpeg;base64,YQ==', prompt: 'Read the invoice.' };
  const opts = { enabled: true, endpoint: 'http://127.0.0.1:1234/v1',
    tasks: { invoiceVision: ['text-only', 'tested-vision'], vision: ['other'] } };
  const paths = [];
  const http = async (url, request) => {
    assert.equal(url.origin, 'http://127.0.0.1:1234');
    assert.equal(request.redirect, 'error');
    paths.push(url.pathname);
    if (url.pathname === '/api/v1/models') return { ok: true, json: async () => ({ models: [
      { key: 'text-only', capabilities: { vision: false } },
      { key: 'tested-vision', display_name: 'Test vision', capabilities: { vision: true, reasoning: { allowed_options: ['off', 'on'] } } }
    ] }) };
    const body = JSON.parse(request.body);
    assert.equal(body.model, 'tested-vision');
    assert.equal(body.reasoning, 'off');
    assert.equal(body.context_length, 4096);
    assert.equal(body.store, false);
    assert.equal(body.input[0].data_url, input.image);
    assert.equal(body.integrations, undefined);
    return { ok: true, json: async () => ({ output: [{ type: 'message', content: '{"currency":"USD"}' }] }) };
  };
  assert.deepEqual(await readLocalInvoice(opts, input, http), { data: { currency: 'USD' }, model: 'Test vision' });
  assert.deepEqual(paths, ['/api/v1/models', '/api/v1/chat']);
  assert.equal(await readLocalInvoice({ ...opts, endpoint: 'http://192.0.2.12:1234/v1' }, input, http), null);
  assert.equal(await readLocalInvoice({ ...opts, preferLocal: false }, input, http), null);
  assert.equal(await readLocalInvoice(opts, { ...input, image: 'https://example.test/image.png' }, http), null);
  assert.equal(paths.length, 2);
});

test('PDF tablo sayacı kalem olmaz ve orijinal marka adları ile tutarlar korunur', () => {
  const P = require('../dist/assets/fatura-pdf.js');
  const rows = [
    [40, [20, 'Invoice No: TEST-1']],
    [100, [20, 'Goods / Services'], [285, 'Quantity'], [365, 'Unit Price'], [490, 'Amount']],
    [125, [20, 'FortiGate FG-50G UTM License'], [285, '1'], [365, '4,000.00 USD'], [490, '4,000.00 USD']],
    [145, [20, 'HPE 10G SFP+ Module'], [285, '1'], [365, '300.00 USD'], [490, '300.00 USD']],
    [165, [265, 'Lines · Total quantity'], [490, '2 · 2']],
    [185, [290, 'Grand Total'], [490, '4,300.00 USD']]
  ];
  const doc = P.parseBest([{ width: 595, height: 842, items: rows.flatMap(([y, ...x]) =>
    x.map(([p, str]) => ({ x: p, y, str, w: 6 * str.length, h: 10 }))) }]);
  assert.equal(doc.totals.total, 4300);
  assert.deepEqual(doc.items.map(x => [x.name, x.price]), [['FortiGate FG-50G UTM License', 4000], ['HPE 10G SFP+ Module', 300]]);
  const changed = structuredClone(doc);
  changed.items[0].name = 'Invented security product';
  assert.equal(P.verify(changed, doc).items[0].name, 'FortiGate FG-50G UTM License');
});

test('İngilizce fatura miktarında AD ve Adet, ürün çevirisi açık olmasa da pcs görünür', () => {
  const vm = require('node:vm');
  const window = {};
  vm.runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const inv = { lang: 'en', currency_code: 'USD', template: 'falcon', items: JSON.stringify([
    { name: 'Module', qty: 1, unit: 'AD', price: 200 },
    { name: 'Router', qty: 2, unit: 'Adet', price: 300 },
    { name: 'Patch cable', qty: 3, unit: 'm', price: 10 }
  ]), total: 830 };
  const html = window.FalconFatura.html(inv, { company: {} }, true);
  assert.match(html, /\b1 pcs\b/);
  assert.match(html, /\b2 pcs\b/);
  assert.match(html, /\b3 m\b/);
  assert.match(window.FalconFatura.html({ ...inv, lang: 'tr' }, { company: {} }, true), /\b1 AD\b/);
});

test('Borç dekontu PDF’yi saklar, mükerrer işlemi engeller ve eşitlemede geri gelir', async () => {
  const db = await openDb();
  const removed = [];
  const service = require('../electron/services').createServices(db, { removeFile: path => removed.push(path) });
  const primary = { person: { name: 'Test alıcı' }, direction: 'lent', amount: 120, currency: 'USD', date: '2026-12-15', record_cash: false };
  const pdf = { relPath: 'receipts/debt-test.pdf', originalName: 'Örnek dekont.pdf', fingerprint: 'a'.repeat(64), ref: '928100004' };
  const saved = service.call('saveDebt', { ...primary, receipt: pdf });
  const row = () => db.get('SELECT * FROM debts WHERE id = ?', [saved.id]);
  assert.equal(row().receipt_path, pdf.relPath);
  assert.equal(row().receipt_name, pdf.originalName);
  assert.equal(row().amount, 120);
  assert.equal(row().cash_transaction_id, null);
  assert.throws(() => service.call('checkDebtReceipt', { ...pdf, id: null }), /ERR_SC_DUPLICATE/);
  assert.throws(() => service.call('saveDebt', { ...primary, receipt: { ...pdf, ref: '928100008' } }), /ERR_SC_DUPLICATE/);
  assert.throws(() => service.call('saveDebt', { ...primary, receipt: { ...pdf, fingerprint: 'b'.repeat(64) } }), /ERR_SC_DUPLICATE/);
  assert.throws(() => service.call('importShamCashReceipt', { doc: { ref: pdf.ref } }), /ERR_SC_DUPLICATE/);
  assert.equal(db.get('SELECT COUNT(*) AS n FROM debts').n, 1);
  service.call('saveDebt', { id: saved.id, ...primary, amount: 125 });
  assert.equal(row().receipt_path, pdf.relPath);
  const peer = await openDb();
  const { createLanStore } = require('../electron/lan-db');
  const columns = require('../electron/sync').FILE_COLUMNS;
  const sender = createLanStore(db, { fileColumns: columns });
  const state = sender.exportState();
  assert.ok(sender.fileRefs(state).includes(pdf.relPath));
  createLanStore(peer, { fileColumns: columns }).applyState(state);
  assert.equal(peer.get('SELECT receipt_path FROM debts WHERE id = ?', [saved.id]).receipt_path, pdf.relPath);
  service.call('deleteDebt', { id: saved.id });
  assert.deepEqual(removed, []);
  const deleted = db.get("SELECT id FROM trash_items WHERE kind = 'debts'");
  service.call('restoreTrash', { id: deleted.id });
  assert.equal(row().receipt_path, pdf.relPath);
});

test('Borç formu güvenilir Sham Cash alanlarını ve onaylı orijinal baytları kayda gönderir', async () => {
  const checks = [], errors = [];
  const context = { console, document: { documentElement: { lang: 'tr' }, createElement: () => ({}), head: { appendChild() {} } },
    window: { falcon: { call: async (method, p) => { checks.push([method, p.ref]); return { ok: true, data: {} }; },
      files: { saveReceipt: async (bytes, name) => {
        checks.push([name, ...bytes]); return { ok: true, data: { relPath: 'receipts/debt-test.pdf' } };
      } } } } };
  require('node:vm').runInNewContext(read('dist/assets/debt-receipt-falcon.js'), context);
  const api = context.window.FalconDebtReceipt;
  const doc = { to_name: 'Test alıcı', amount: '120', currency: 'USD', date: '15/12/2026' };
  const reader = { directionOf: () => 'out', amountNum: Number, toIso: () => '2026-12-15' };
  const fields = { ...api.receiptFields(doc, reader, {}), record_cash: false };
  assert.equal(fields.direction, 'lent');
  assert.equal(fields.person, doc.to_name);
  assert.ok(!Object.hasOwn(api.receiptFields({ ...doc, amount: '' }, reader, {}), 'amount'));
  const draft = { file: { name: 'Örnek.pdf' }, bytes: new Uint8Array([37,80,68,70,45]), fingerprint: 'c'.repeat(64), ref: '928100004' };
  const run = async (method, payload) => {
    assert.equal(method, 'saveDebt');
    assert.equal(payload.amount, 120);
    assert.equal(payload.receipt.originalName, draft.file.name);
    assert.equal(payload.receipt.relPath, 'receipts/debt-test.pdf');
    return { id: 5 };
  };
  await assert.rejects(api.save(run, {}, fields, draft, message => errors.push(message)), /DEBT_RECEIPT_REVIEW/);
  assert.equal(checks.length, 0);
  draft.confirmed = JSON.stringify([fields.person, fields.direction, fields.amount, fields.currency, fields.date, fields.record_cash]);
  await assert.rejects(api.save(run, {}, { ...fields, amount: 125 }, draft, () => {}), /DEBT_RECEIPT_REVIEW/);
  assert.equal(checks.length, 0);
  assert.equal((await api.save(run, {}, fields, draft, () => {})).id, 5);
  assert.deepEqual(checks, [['checkDebtReceipt', draft.ref], [draft.file.name, ...draft.bytes]]);
});

test('Fatura QR bağlantısı mevcut kaydı açar, kilitliyken bekler ve düzenlemede kimliği korunur', async () => {
  const db = await openDb();
  const svc = require('../electron/services').createServices(db);
  const fields = { number: 'TEST-QR-0001', date: '2026-12-15', customer: 'Test alıcısı', currency: 'USD',
    items: [{ name: 'Test kalemi', qty: 1, price: 250 }], save_customer: false, save_products: false };
  const existing = svc.call('saveInvoice', fields);
  const get = () => db.get('SELECT * FROM invoices WHERE id = ?', [existing.id]);
  const key = get().qr_id;
  assert.match(key, /^[a-f0-9]{32}$/);
  assert.throws(() => svc.call('ensureInvoiceQr', { id: -1 }));
  const events = [], route = { hash: '#/' }, win = { qrcode: require('../dist/assets/qrcode-gen.js'),
    dispatchEvent: event => events.push(event.type), addEventListener() {} };
  let unlocked = false, listener, dequeues = 0, queued;
  win.falcon = { security: { status: () => ({ unlocked }) } };
  win.FalconShare = { takeInvoiceLink() { dequeues++; const current = queued; queued = null; return current; } };
  const fake = { window: win, document: { documentElement: { lang: 'tr' }, addEventListener() {} },
    location: route, Event: class { constructor(type) { this.type = type; } }, setInterval: fn => { listener = fn; } };
  require('node:vm').runInNewContext(read('dist/assets/invoice-qr-falcon.js'), fake);
  const qr = win.FalconInvoiceQr;
  const url = qr.link(key);
  const lookup = (query) => qr.lookup(query, (sql, params) => db.all(sql, Array.from(params)));
  assert.equal(qr.parse(url + '?edit=1'), null);
  assert.equal(qr.parse('https://example.test/invoice/' + key), null);
  const legacy = qr.parse(JSON.stringify({ no: fields.number, tarih: fields.date, parabirimi: 'USD', ettn: '', vergidahil: '250' }));
  assert.equal((await lookup(legacy)).id, existing.id);
  const noEttn = qr.parse(JSON.stringify({ no: fields.number, tarih: fields.date, parabirimi: 'USD', vergidahil: '250' }));
  assert.equal((await lookup(noEttn)).id, existing.id, 'ETTN alanı olmayan QR da okunur');
  assert.equal((await lookup({ ...legacy, currency: 'SYP' })).id, existing.id, 'çıktı para birimi değişse de tek kayıt bulunur');
  assert.equal(await lookup({ ...legacy, date: '2026-12-14' }), null);
  assert.equal(await qr.lookup(legacy, async () => [get(), { ...get(), id: existing.id + 1, currency_code: 'SYP' }]), null, 'belirsiz kayıt açılmaz');
  assert.equal(await lookup({ ...legacy, ettn: 'wrong-reference' }), null);
  assert.equal(await lookup({ key: 'f'.repeat(32) }), null);
  queued = url;
  listener(); await Promise.resolve(); await Promise.resolve();
  assert.equal(dequeues, 0);
  assert.equal(qr.next(), null);
  unlocked = true;
  listener(); await Promise.resolve(); await Promise.resolve();
  assert.equal(route.hash, '#/invoices');
  assert.deepEqual(events, ['falcon-invoice-qr']);
  assert.equal((await lookup(qr.next())).id, existing.id);
  svc.call('saveInvoice', { ...fields, id: existing.id, number: 'TEST-QR-RENAMED' });
  assert.equal((await lookup(qr.parse(url))).number, 'TEST-QR-RENAMED');
  assert.equal(svc.call('ensureInvoiceQr', { id: existing.id }).qr_id, key);
  assert.equal(db.get('SELECT COUNT(*) AS n FROM invoices').n, 1);
  const peer = await openDb();
  const { createLanStore } = require('../electron/lan-db');
  createLanStore(peer).applyState(createLanStore(db).exportState());
  const synced = await qr.lookup(qr.parse(url), (sql, params) => peer.all(sql, Array.from(params)));
  assert.equal(synced.number, 'TEST-QR-RENAMED');
  assert.equal(peer.get('SELECT COUNT(*) AS n FROM invoices').n, 1);
  require('node:vm').runInNewContext(read('dist/assets/fatura-falcon.js'), fake);
  const makeQr = win.qrcode;
  let payloads = [];
  win.qrcode = (...args) => {
    const code = makeQr(...args), add = code.addData;
    code.addData = (value, ...rest) => { payloads.push(value); return add.call(code, value, ...rest); };
    return code;
  };
  for (const template of ['falcon', 'efatura', 'classic', 'minimal']) {
    for (const lang of ['tr', 'en', 'ar']) {
      for (const forPdf of [true, false]) {
        payloads = [];
        const rendered = win.FalconFatura.html({ ...get(), template, lang }, { company: {} }, forPdf);
        const html = forPdf ? rendered : rendered.body;
        assert.equal(payloads.length, 1, template + ' ' + lang);
        assert.equal((html.match(/viewBox="-4 -4 /g) || []).length, 1, template);
        assert.ok(!html.includes('appqr') && !html.includes('Open in Falcon Ofis'));
        assert.equal(JSON.parse(payloads[0]).no, 'TEST-QR-RENAMED');
        assert.equal((await lookup(qr.parse(payloads[0]))).id, existing.id);
      }
    }
  }
  payloads = [];
  win.FalconFatura.html({ ...get(), template: 'falcon|nq' }, { company: {} }, true);
  assert.equal(payloads.length, 0, 'kullanıcının mevcut QR kapatma seçeneği korunur');
});

test('Fatura PDF çıktısı toplu standart ayarını ve sonraki fatura tercihlerini uygular', async () => {
  const settings = new Map([
    ['invoice_defaults', JSON.stringify({ template: 'falcon', lang: 'en', vat_on: false })],
    ['invoice_pv_Q-001', JSON.stringify({ tpl: 'minimal', lang: 'tr', summaryRows: { paid: false } })],
    ['invoice_output_standard_batch', JSON.stringify({ token: 'batch-1', keys: ['invoice_pv_Q-001'] })]
  ]);
  const window = { falcon: {
    settings: { get: async key => settings.get(key) },
    report: { savePdf: (html, name) => ({ html, name }) }
  } };
  require('node:vm').runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const inv = { id: 1, number: 'Q-001', lang: 'tr', template: 'minimal', currency_code: 'USD',
    items: '[{"name":"Module","qty":1,"price":100}]', subtotal: 100, tax_rate: 20, tax: 20, total: 120, paid: 50 };
  const original = JSON.stringify(inv);
  const first = await window.FalconFatura.savePdf(inv);
  assert.equal(first.name, 'INVOICE-Q-001.pdf');
  assert.match(first.html, /data-invoice-section="items"/);
  assert.match(first.html, /Tax \(20%\)/);
  assert.match(first.html, />Paid</);
  assert.match(first.html, /120\.00 \$/);
  assert.equal(JSON.stringify(inv), original);
  settings.set('invoice_pv_Q-001', JSON.stringify({ standard: true, standardToken: 'batch-1', lang: 'tr', summaryRows: { paid: false } }));
  const second = await window.FalconFatura.savePdf(inv);
  assert.equal(second.name.toUpperCase(), 'FATURA-Q-001.PDF');
  assert.doesNotMatch(second.html, />Ödenen</);
});

test('Fatura özet satırları bağımsız olarak önizleme ve PDF çıktısından gizlenir', () => {
  const window = {};
  require('node:vm').runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const html = window.FalconFatura.html;
  const inv = { lang: 'en', currency_code: 'USD', template: 'falcon', items: '[{"name":"Module","qty":2,"price":50}]',
    subtotal: 100, discount: 0, tax_rate: 20, tax: 20, total: 120, paid: 50 };
  const original = { ...inv };
  const cfg = { company: {}, layout: { summaryRows: { paid: false } } };
  const block = markup => markup.match(/<table class="tot">[^]*?<\/table>/)?.[0] || '';
  const labels = { quantity: 'Lines · Total quantity', subtotal: 'Subtotal', tax: 'Tax (20%)', grand: 'Grand Total', paid: 'Paid', remaining: 'Balance Due' };
  for (const [key, label] of Object.entries(labels)) {
    const overrides = { paid: true, [key]: false };
    const expected = Object.keys(labels).filter(k => k !== key).map(k => labels[k]);
    for (const body of [block(html(inv, cfg, false, overrides).body), block(html(inv, cfg, true, overrides))]) {
      assert.ok(!body.includes(label), label);
      for (const other of expected) assert.ok(body.includes(other), other);
    }
  }
  assert.ok(!block(html(inv, cfg, true)).includes('Paid'));
  assert.ok(block(html(inv, cfg, true)).includes('Balance Due'));
  assert.ok(block(html(inv, cfg, true, { paid: true })).includes('Paid'));
  assert.equal(block(html(inv, cfg, true, Object.fromEntries(Object.keys(labels).map(k => [k, false])))), '');
  const gib = block(html({ ...inv, template: 'efatura|nv' }, cfg, true, { remaining: false }));
  assert.ok(gib.includes('Grand Total'));
  assert.ok(!gib.includes('Amount Payable'));
  assert.deepStrictEqual(inv, original);
});

test('Falcon fatura şablonu satıcıyı solda, alıcıyı ve tarihleri sağda, karekodu üstte gösterir', () => {
  const window = { qrcode: require('../dist/assets/qrcode-gen.js') };
  require('node:vm').runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const html = window.FalconFatura.html;
  const inv = { lang: 'tr', template: 'falcon|nb', currency_code: 'USD', number: 'FAL-2026-0099',
    date: '2026-12-21', due_date: '2027-01-05', customer_name: 'Örnek Alıcı A.Ş.',
    items: '[{"name":"Modül","qty":1,"price":100}]', subtotal: 100, total: 100 };
  const cfg = { company: { name: 'Falcon System', address: 'Satıcı adresi' }, layout: {} };
  for (const pdf of [false, true]) {
    const out = html(inv, cfg, pdf);
    const markup = pdf ? out : out.body;
    assert.match(markup, /class="falcon-qr"[^>]*><svg/);
    const seller = markup.indexOf('class="box falcon-seller"');
    const buyer = markup.indexOf('class="box falcon-buyer"');
    assert.ok(seller > 0 && buyer > seller);
    assert.ok(markup.slice(seller, buyer).includes('Satıcı adresi'));
    assert.match(markup.slice(buyer), /Örnek Alıcı A\.Ş\.[\s\S]*Fatura Tarihi[\s\S]*21\.12\.2026[\s\S]*Ödeme Tarihi[\s\S]*05\.01\.2027/);
  }
  assert.ok(html({ ...inv, due_date: '' }, cfg, false).body.indexOf('Ödeme Tarihi') < 0);
  assert.ok(html({ ...inv, template: 'falcon|nb|nq' }, cfg, false).body.indexOf('class="falcon-qr"') < 0);
  assert.ok(html(inv, { ...cfg, layout: { qr: false } }, true).indexOf('class="falcon-qr"') < 0);
  assert.ok(html({ ...inv, template: 'classic' }, cfg, false).body.indexOf('class="box falcon-seller"') < 0);
});

test('Fatura şekillendirme bölüm sırasını ve dile özgü başlıkları çıktıya uygular', () => {
  const window = {};
  require('node:vm').runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const html = window.FalconFatura.html;
  const inv = { lang: 'en', template: 'falcon', currency_code: 'USD', subtotal: 100, total: 100,
    items: '[{"name":"Example module","qty":1,"price":100}]' };
  const cfg = { company: {}, layout: { invoiceShape: {
    labels: { document: { en: 'Sales & Service' }, grand: { en: 'Final amount' } },
    sections: [
      { id: 'text-1', title: { en: 'Terms' }, text: { en: '<example>\nSecond line', tr: 'İkinci satır' } },
      { id: 'parties' }, { id: 'details', on: false }, { id: 'parties' }, { id: 'unknown' }, { id: 'totals' }
    ]
  } } };
  for (const output of [html(inv, cfg, false).body, html(inv, cfg, true)]) {
    assert.deepEqual([...output.matchAll(/data-invoice-section="([^"]+)"/g)].map(m => m[1]), ['text-1', 'parties', 'totals', 'items']);
    assert.match(output, /<h1>Sales &amp; Service<\/h1>/);
    assert.match(output, />Final amount</);
    assert.ok(output.includes('&lt;example&gt;\nSecond line'));
    assert.ok(output.includes('Example module') && output.includes('100.00 $'));
  }
  const tr = html({ ...inv, lang: 'tr' }, cfg, false).body;
  assert.ok(tr.includes('İkinci satır') && !tr.includes('Sales &amp; Service'));
  assert.ok(!html({ ...inv, template: 'classic' }, cfg, false).body.includes('Final amount'));
});

test('Falcon kur bloğu fatura bilgileriyle birlikte veya taşınabilir iki satır olarak basılır', () => {
  const window = {};
  require('node:vm').runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const html = window.FalconFatura.html;
  const inv = { lang: 'tr', template: 'falcon|fx', currency_code: 'USD', subtotal: 100, total: 100,
    items: '[{"name":"Ürün","qty":1,"price":100}]',
    meta: JSON.stringify({ fx_day: JSON.stringify({ date: '2026-12-20', rates: { USD: 1, TRY: 51.34, SYP: 152 } }) }) };
  const sections = [{ id: 'parties' }, { id: 'details' }, { id: 'items' }, { id: 'totals' }, { id: 'rates', title: { tr: 'Piyasa kuru' } }];
  const cfg = { company: {}, layout: { invoiceShape: { ratePlacement: 'block', rateLines: 2, sections } } };
  for (const output of [html(inv, cfg, false).body, html(inv, cfg, true)]) {
    const block = output.match(/<section[^>]*data-invoice-section="rates"[^>]*>[^]*?<\/section>/)?.[0];
    assert.ok(block && output.indexOf(block) > output.indexOf('data-invoice-section="totals"'));
    assert.match(block, /Piyasa kuru[^]*<b dir="ltr" class="falcon-rate-lines"><span>1 USD = 51,34 TRY<\/span><span>1 USD = 152,00 SYP<\/span>/);
    assert.equal((output.match(/1 USD = 51,34 TRY/g) || []).length, 1);
  }
  const inline = html(inv, { company: {} }, false).body;
  assert.match(inline, /data-invoice-section="details"[^]*1 USD = 51,34 TRY · 1 USD = 152,00 SYP/);
  assert.doesNotMatch(inline, /data-invoice-section="rates"/);
  const disabled = html({ ...inv, template: 'falcon|nf' }, cfg, false).body;
  assert.doesNotMatch(disabled, /1 USD =|data-invoice-section="rates"/);
});

test('Fatura alt bilgisi: maddeler tablo dışında kalır, sürer ve düzenlenerek saklanır', async () => {
  const P = require('../dist/assets/fatura-pdf.js');
  const page = (rows) => ({ width: 595, height: 842, items: rows.flatMap(([y, ...cells]) =>
    cells.map(([x, str]) => ({ x, y, str, w: 5 * str.length, h: 10 }))) });
  const result = P.parseBest([
    page([
      [60, [42, 'Ödeme Koşulları: peşin']],
      [200, [45, 'Mal Hizmet'], [320, 'Miktar'], [390, 'Birim Fiyat'], [485, 'Tutar']],
      [225, [45, 'Ürün A'], [320, '1'], [390, '4.000,00 TL'], [485, '4.000,00 TL']],
      [250, [350, 'Genel Toplam'], [485, '4.000,00 TL']],
      [315, [45, 'Notlar ve Fiyatlandırma Koşulları']],
      [334, [45, '• Türkçe fiyat açıklaması']],
      [347, [54, 'alt satırda devam eder.']],
      [366, [45, '• Garantili ürün.']],
      [795, [520, 'Sayfa 1 / 2']]
    ]),
    page([[44, [45, '• Son koşul.']], [795, [520, 'Sayfa 2 / 2']]])
  ]);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].price, 4000);
  assert.deepEqual(result.footer, [{
    title: 'Notlar ve Fiyatlandırma Koşulları',
    text: '• Türkçe fiyat açıklaması alt satırda devam eder.\n• Garantili ürün.\n• Son koşul.'
  }]);
  assert.deepEqual(P.verify(P.normalize({ ...result, footer: [{ title: 'AI', text: 'farklı' }] }), result).footer, result.footer);
  assert.deepEqual(P.parseBest([page([[50, [42, 'نص خاص بالتسليم فقط.']]])], { footerOnly: true }).footer, [
    { title: '', text: 'نص خاص بالتسليم فقط.' }
  ]);
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const original = { customer: 'Alt bilgi testi', date: '2026-03-01', items: [{ name: 'Ürün', qty: 1, price: 10 }], currency: 'TRY' };
  const id = api.call('saveInvoice', original).id;
  const footer = JSON.stringify([{ title: 'Faturaya özel koşullar', text: 'Türkçe alt bilgi.\n'.repeat(250) }]);
  api.call('saveInvoice', { ...original, id, meta: { invoice_footer: footer } });
  assert.equal(JSON.parse(db.get('SELECT meta FROM invoices WHERE id=?', [id]).meta).invoice_footer, footer);
  api.call('saveInvoice', { ...original, id, meta: {} });
  assert.equal(db.get('SELECT meta FROM invoices WHERE id=?', [id]).meta, null);
});


test('Fatura kuru arşivde tam tarihle eşleşir; güncel kura ve farklı güne düşmez', async () => {
  const { fetchOnlineRates, parseArchiveRates } = require('../electron/rates');
  const date = '2026-12-12';
  const page = '<link rel="canonical" href="https://sp-today.com/en/archive/' + date + '"/><table>' +
    '<tr><th><a href="/en/currency/us-dollar">USD</a></th><td>155.75 <span>15,575 old</span></td><td>156.25 <span>15,625 old</span></td></tr>' +
    '<tr><th><a href="/en/currency/turkish-lira">TRY</a></th><td>3.05 <span>305 old</span></td><td>3.08 <span>308 old</span></td></tr></table>';
  assert.equal(parseArchiveRates(page, '2026-12-11'), null);
  const links = [];
  const result = await fetchOnlineRates(async (u) => { links.push(u); return { ok: true, text: async () => page }; }, { date, prevSyp: 14000 });
  assert.equal(result.date, date);
  assert.equal(result.rates.SYP.sell, 15625);
  assert.equal(result.rates.TRY.sell, 51.2295082);
  assert.deepEqual(links, ['https://sp-today.com/en/archive/2026-12-12']);
  await assert.rejects(fetchOnlineRates(async () => ({ ok: false, status: 404 }), { date: '2026-12-11' }), /ERR_RATES_OFFLINE/);
  await assert.rejects(fetchOnlineRates(async () => { throw Error('unexpected network request'); }, { date: '2026-02-30' }), /ERR_RATES_DATE/);
});

test('İki adımlı fatura dönüşümü ara fiyatı, ilk fiyatı ve kurları kayıtta korur', async () => {
  const code = read('dist/assets/fatura-falcon.js');
  const window = {};
  require('node:vm').runInNewContext(code, { window, document: { addEventListener() {} } });
  const convert = window.FalconFatura.invoiceFxDraft;
  const doc = { items: [{ name: 'Ürün', qty: 3, price: 800 }], discount: 40, pay_amount: 80 };
  const usd = convert(doc, 'TRY', 'USD', { TRY: 40, USD: 1 });
  const syp = convert(usd, 'USD', 'SYP', { TRY: 50, USD: 1, SYP: 100 });
  assert.deepStrictEqual([syp.items[0].price, syp.discount, syp.pay_amount], [2000, 100, 200]);
  assert.strictEqual(usd.items[0].fx.via, undefined);
  const live = convert(syp, 'SYP', 'SYP', { TRY: 50, USD: 1, SYP: 100 });
  assert.strictEqual(live.items[0].price, 1600);
  assert.strictEqual(live.items[0].fx.via.p, 16);
  assert.throws(() => convert(doc, 'TRY', 'USD', { TRY: 0, USD: 1 }), /rate/);
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const { id } = api.call('saveInvoice', { customer: 'Test', date: '2026-01-02', items: syp.items, currency: 'SYP' });
  const saved = JSON.parse(db.get('SELECT items FROM invoices WHERE id=?', [id]).items);
  assert.deepStrictEqual(saved[0].fx, { p: 800, c: 'TRY', k: 0.025, via: { p: 20, c: 'USD', k: 100 } });
  const back = convert({ ...syp, items: saved }, 'SYP', 'USD', {});
  assert.strictEqual(back.items[0].price, 20);
  const original = convert(back, 'USD', 'TRY', {});
  assert.deepStrictEqual([original.items[0].price, original.discount, original.pay_amount], [800, 40, 80]);
  assert.strictEqual(original.items[0].fx, undefined);
});

test('PDF: eğik taramadaki satırların hizası düzelir', () => {
  const D = require('../dist/assets/dekont-falcon.js');
  const angle = -Math.PI * 2.2 / 180;
  const point = ([x, y]) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  const words = [80, 160, 240, 320, 400, 480].map((x, i) => ({
    text: String(i), score: 0.99, box: [[x, 120], [x + 45, 120], [x + 45, 131], [x, 131]].map(point)
  }));
  const items = D.invoiceOcrWords(words, 600, 400);
  assert.strictEqual(items.length, 6);
  assert.ok(items.every((it) => Math.abs(it.y - items[0].y) < 0.1));
});

test('PDF: USD tutarları, binlik ayraçları ve OCR tam sayıları korunur', () => {
  const pdf = require('../dist/assets/fatura-pdf.js');
  for (const [printed, amount] of [
    ['4,000 USD', 4000], ['4 000 USD', 4000], ['٤٬٠٠٠ USD', 4000],
    ['3 00 USD', 300], ['300 USD', 300], ['4000 USD', 4000], ['4 USD', 4], ['3 USD', 3], ['3.75 USD', 3.75], ['0.125 USD', 0.125],
  ]) {
    const lines = [
      [20, [[20, 'INVOICE']]],
      [100, [[20, 'Description'], [260, 'Qty'], [370, 'Unit Price'], [496, 'Amount']]],
      [120, [[20, 'Service'], [260, '1'], [370, printed], [496, printed]]],
      [150, [[370, 'Subtotal'], [496, printed]]],
      [170, [[370, 'Grand Total'], [496, printed]]],
      [190, [[370, 'Amount Due'], [496, printed]]],
    ];
    for (const conf of [undefined, 95]) {
      const items = lines.flatMap(([y, cells]) => cells.map(([x, str]) => ({ x, y, str, w: str.length * 6, h: 10, conf })));
      const invoice = pdf.parseBest([{ width: 650, height: 800, items }]);
      assert.deepStrictEqual(invoice.items.map((r) => [r.qty, r.price, r.amount]), [[1, amount, amount]], printed);
      assert.strictEqual(invoice.totals.payable, amount, printed);
    }
  }
});

test('İnternet: eski kayıtlar ve birden fazla iletişim bilgisi korunur', async () => {
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const provider = 'Örnek sağlayıcı';
  const original = { provider, phone: '+100', telegram: '@first' };
  const { id } = api.call('saveInternet', original);
  const getRow = () => db.get('SELECT * FROM internet_services WHERE id=?', [id]);
  assert.deepStrictEqual([getRow().phone, getRow().telegram, getRow().additional_contacts], ['+100', '@first', null]);
  api.call('setInternetReach', { id, channel: 'telegram', ok: true });
  const extra = Array.from({ length: 40 }, (_, i) => '@contact' + i);
  api.call('saveInternet', { id, provider, contacts: {
    phone: ['+100', '+200'], whatsapp: ['+300', '+400'],
    telegram: ['@first', ...extra, ' @first ', ' '],
  } });
  const stored = JSON.stringify({ phone: ['+200'], whatsapp: ['+400'], telegram: extra });
  assert.strictEqual(getRow().additional_contacts, stored);
  assert.strictEqual(getRow().telegram_ok, 1);
  api.call('saveInternet', { id, ...original, whatsapp: '+300', note: 'Güncel' });
  assert.strictEqual(getRow().additional_contacts, stored);
  api.call('saveInternet', { id, provider, contacts: { phone: [], whatsapp: [], telegram: extra } });
  assert.deepStrictEqual([getRow().phone, getRow().whatsapp, getRow().telegram, getRow().telegram_ok],
    [null, null, extra[0], null]);
  assert.deepStrictEqual(JSON.parse(getRow().additional_contacts).telegram, extra.slice(1));
});

test('Malzeme filtresi Bej ve Sarı renkleri ayrı sınıflandırır', () => {
  const source = read('dist/assets/index-DkKBqqT7.js');
  const classify = source.match(/function \w+\(e\)\{let t=(\w+)\(e\);if\(!t\|\|!\/\^#.*?family:d,hue:u,light:c\}\}/);
  assert.ok(classify);
  const family = require('node:vm').runInNewContext('(' + classify[0] + ')', { [classify[1]]: (hex) => hex });
  assert.strictEqual(family('#e6daa6').family, 'beige');
  assert.strictEqual(family('#facc15').family, 'yellow');
  assert.strictEqual(family('#fafafa').family, 'white');
  assert.strictEqual(family('#795548').family, 'brown');
});

test('fatura (1.61.2): yapay zeka okuması çevrimdışı okumayla teyit edilir', () => {
  const P = require('../dist/assets/fatura-pdf.js');
  const off = () => P.normalize(P.parseLayout(JSON.parse(read('test/fixtures/efatura-sayfa.json'))));
  const ai = () => Object.assign(JSON.parse(JSON.stringify(off())), { source: 'ai', model: 'gemini-test' });
  assert.strictEqual(P.selfCheck(off()), true, 'e-Fatura çevrimdışı okuması kendi içinde tutarlı');
  // 1) aynı rakamlar → teyit edildi
  const a = P.verify(ai(), off());
  assert.strictEqual(a.check.status, 'match'); assert.strictEqual(a.source, 'ai');
  // 2) yapay zeka bir fiyatı ve toplamı yanlış okudu → rakamlar ve özgün adlar PDF yazısından
  const x = ai(); x.items[1].price = 297.12; x.items[1].amount = 2971.2; x.totals.total = 8082.22; x.items[0].name = 'WD19X-P1 19 mm Anahtarlı Mandal Buton 2NO+2NC';
  const b = P.verify(x, off());
  assert.strictEqual(b.check.status, 'fixed'); assert.ok(b.check.diffs.length >= 3);
  assert.ok(b.check.diffs.some((d) => d.f === 'item' && d.i === 1 && d.k === 'price' && d.a === 297.12 && d.b === 291.72));
  assert.strictEqual(b.items[1].price, 291.72); assert.strictEqual(b.totals.total, 8028.22); assert.strictEqual(b.items[0].name, off().items[0].name);
  assert.strictEqual(b.source, 'ai'); assert.strictEqual(b.alt.items[1].price, 297.12, 'yapay zeka okuması yedekte durur');
  // 3) yapay zeka bir satırı atladı ve tutarsız → çevrimdışı okuma kullanılır
  const y = ai(); y.items.splice(2, 1);
  const c = P.verify(y, off());
  assert.strictEqual(c.check.status, 'fixed'); assert.strictEqual(c.check.whole, true); assert.strictEqual(c.items.length, 4); assert.strictEqual(c.source, 'offline');
  // 4) taranmış PDF (çevrimdışı okunamıyor) → teyit yok, yapay zeka sonucu
  const scan = P.normalize({ warnings: ['scanned'] });
  const d = P.verify(ai(), scan);
  assert.deepStrictEqual([d.check.status, d.check.why, d.items.length], ['none', 'scanned', 4]);
  assert.strictEqual(P.normalize({ buyer: { name: 'İSTANİFY TEKNOLOJİ ANONİM ŞİRKETİ SN.' } }).buyer.name, 'İSTANİFY TEKNOLOJİ ANONİM ŞİRKETİ');
  // 5) çevrimdışı okuma da tutarsızsa karar kullanıcıya bırakılır (farklar işaretlenir)
  const o2 = off(); o2.totals.subtotal = 1; const z = ai(); z.items[3].qty = 21;
  const e = P.verify(z, o2);
  assert.strictEqual(e.check.status, 'diff'); assert.strictEqual(e.items[3].qty, 21); assert.strictEqual(e.alt, o2);
  // ana süreç: yapay zeka isteğinde süre aşımı "internet yok" sayılmaz
  const main = read('electron/main.js');
  assert.ok(/handle\('ai:request', async \(_e, \{ url, body, key, timeout \}/.test(main) && main.includes("timedOut ? 'timeout'"));
  const ui = read('dist/assets/fatura-falcon.js');
  ['pdfWhy_timeout', 'vMatch', 'vFixed', 'vDiff', 'vNone', 'rereadAi', 'pdfSkipAi'].forEach((k) => assert.strictEqual(ui.split(k + ':').length - 1, 3, k + ' üç dilde'));
});

test('fatura (1.60): müşteri kaydı (VKN eşleşir), ürün kaydı (stok kodu / ad), fiyat geçmişi, satır KDV, başlık bilgileri', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const items = [
    { name: 'WD19X-P1 19mm Anahtarlı Mandal Buton 2NO+2NC', code: 'BTN.MTL.01.000621', depot: 'K1B04', qty: 5, unit: 'Adet', price: 357, vat: 20 },
    { name: 'TL-W5F2 6-36V 5mm PNP NC Endüktif Mesafe Sensörü', code: 'SNS.CCM.01.000202', depot: 'K1B11', qty: 4, unit: 'Adet', price: 291.72, vat: 20 },
    { name: '6 Kanal Oto Bıçak Sigorta Kutusu', code: 'KOM.SGT.07.000040', depot: 'K1B14', qty: 2, unit: 'Adet', price: 262.65, vat: 20, x: { brand: 'Ack' } },
  ];
  const meta = { ettn: '67104465-1801-4E2A-92F7-5ECE6F290863', scenario: 'TEMELFATURA', inv_type: 'SATIS', customization: 'TR1.2', issue_time: '15:05:03', campaign: 'MT1211551886' };
  const r = s.call('saveInvoice', { date: '2026-11-12', customer: { name: 'İSTANİFY TEKNOLOJİ ANONİM ŞİRKETİ' }, customer_tax: '4811330402', customer_phone: '5324915586',
    customer_extra: { tax_office: 'GÜNEŞLİ VERGİ DAİRESİ', city: 'İSTANBUL' }, currency: 'TRY', items, meta });
  const inv = db.get('SELECT * FROM invoices WHERE id = ?', [r.id]);
  assert.strictEqual(inv.subtotal, 3477.18);
  assert.strictEqual(inv.tax, 357 + 233.38 + 105.06, 'satır KDV ayrı yuvarlanır');
  assert.strictEqual(inv.tax_rate, 20);
  assert.strictEqual(JSON.parse(inv.meta).ettn, meta.ettn);
  const its = JSON.parse(inv.items);
  assert.strictEqual(its[0].code, 'BTN.MTL.01.000621'); assert.strictEqual(its[0].depot, 'K1B04'); assert.strictEqual(its[2].x.brand, 'Ack');
  assert.ok(its.every((x) => x.product_id), 'kalemler ürüne bağlandı');
  const c = db.get('SELECT * FROM customers');
  assert.strictEqual(c.tax_office, 'GÜNEŞLİ VERGİ DAİRESİ'); assert.strictEqual(inv.customer_id, c.id);
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM products').n, 3);
  const p = db.get("SELECT * FROM products WHERE code = 'SNS.CCM.01.000202'");
  assert.strictEqual(p.sale_price, 291.72); assert.strictEqual(p.cost_currency, 'TRY'); assert.strictEqual(p.vat_rate, 20); assert.strictEqual(p.depot, 'K1B11');
  // ikinci fatura: aynı VKN (adı farklı yazılmış) → aynı müşteri; aynı ürün adı (stok kodu yok) → aynı ürün, yeni fiyat
  const r2 = s.call('saveInvoice', { date: '2026-11-20', customer: { name: 'Istanify Teknoloji A.Ş.' }, customer_tax: '481 133 0402', currency: 'TRY',
    items: [{ name: 'tl-w5f2 6-36V 5mm PNP NC endüktif mesafe sensörü', qty: 1, price: 300, vat: 20 }], meta: { ettn: 'X' } });
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM customers').n, 1, 'VKN eşleşti: çift kayıt yok');
  assert.strictEqual(db.get('SELECT tax_office FROM customers').tax_office, 'GÜNEŞLİ VERGİ DAİRESİ', 'eldeki bilgi silinmedi');
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM products').n, 3, 'ad eşleşti: çift ürün yok');
  assert.strictEqual(db.get('SELECT sale_price FROM products WHERE id = ?', [p.id]).sale_price, 300, 'son fiyat güncel fiyat');
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM product_prices WHERE product_id = ?', [p.id]).n, 2, 'fiyat geçmişi korunur');
  // eski tarihli faturayı düzenlemek güncel fiyatı geri götürmez
  s.call('saveInvoice', { id: r.id, date: '2026-11-12', customer: { name: 'İSTANİFY TEKNOLOJİ ANONİM ŞİRKETİ' }, customer_tax: '4811330402', currency: 'TRY', items });
  assert.strictEqual(db.get('SELECT sale_price FROM products WHERE id = ?', [p.id]).sale_price, 300);
  assert.strictEqual(JSON.parse(db.get('SELECT meta FROM invoices WHERE id = ?', [r.id]).meta).ettn, meta.ettn, 'meta gönderilmezse korunur');
  // ürün kartı: elle fiyat → geçmişe yazılır; müşteri silinir, faturası bozulmaz
  s.call('saveProductCard', { id: p.id, name: p.name, code: p.code, unit: 'Adet', sale_price: 310, currency: 'TRY', vat_rate: 20, depot: 'K1B12', extra: { marka: 'X' } });
  assert.strictEqual(db.get("SELECT COUNT(*) AS n FROM product_prices WHERE product_id = ? AND source = 'manual'", [p.id]).n, 1);
  assert.strictEqual(db.get('SELECT depot FROM products WHERE id = ?', [p.id]).depot, 'K1B12');
  assert.throws(() => s.call('saveProductCard', { name: 'Y', code: p.code }), /ERR_DUPLICATE_CODE/);
  s.call('deleteCustomer', { id: c.id });
  assert.ok(db.get('SELECT id FROM invoices WHERE id = ?', [r2.id]));
  assert.ok(db.get("SELECT COUNT(*) AS n FROM trash_items WHERE kind = 'customers'").n >= 1);
  // eski faturalardan aktarma
  db.run('UPDATE invoices SET customer_id = NULL');
  assert.strictEqual(s.call('importInvoiceCustomers', {}).added, 1);
  // satır KDV'si olmayan (eski biçim) fatura eskisi gibi hesaplanır
  const r3 = s.call('saveInvoice', { date: '2026-11-27', customer: 'Veli', currency: 'USD', items: [{ name: 'Z', qty: 1, price: 100 }], tax_rate: 10, save_products: false, save_customer: false });
  assert.strictEqual(db.get('SELECT total FROM invoices WHERE id = ?', [r3.id]).total, 110);
});


test('Kullanım Limitleri kartı tek (1.59): arayüz eşitleme kartının yanına başka öğe eklese de çoğalmaz', () => {
  const src = read('dist/assets/kullanim.js');
  assert.ok(src.includes("querySelectorAll('.kul-kart[data-kul-yer]')"), 'sayfadaki kopyalar aranır');
  assert.ok(read('dist/index.html').includes('./assets/fatura-falcon.js'), 'fatura eklentisi yüklenir');
  assert.ok(read('dist/assets/fatura-falcon.js').includes('window.FalconFatura'));
});

test('Arapça / dar ekran (1.60.1): varsayılan adlar ekranda çevrilir, tarih yereli dile bağlı, üst çubuk taşmaz, duyuru teması', () => {
  const html = read('dist/index.html');
  assert.ok(html.includes('./assets/adlar-falcon.js') && html.indexOf('adlar-falcon.js') < html.indexOf('type="module"'), 'ad çevirisi eklentisi React paketinden önce yüklenir');
  const adlar = read('dist/assets/adlar-falcon.js');
  for (const ad of ['Dolar Kasası', 'TL Kasası', 'Suriye Lirası Kasası', 'Nakit Dolar', 'Nakit TL', 'Nakit Suriye Lirası', 'Ana Depo']) assert.ok(adlar.includes(`'${ad}': { en: '`), ad);
  assert.ok(/INPUT: 1, TEXTAREA: 1/.test(adlar), 'giriş kutularındaki kayıt adına dokunulmaz');
  const main = read('electron/main.js');
  assert.match(main, /appendSwitch\('lang', LOCALE_MAP\[l\]\)/, 'Chromium yereli dil.json ile açılışta seçilir');
  assert.match(main, /if \(key === 'language'\) rememberLocale/, 'dil değişince dil.json yazılır');
  assert.ok(main.indexOf("appendSwitch('lang'") < main.indexOf('app.whenReady()'), 'yerel, uygulama hazır olmadan seçilir');
  const css = read('dist/assets/fc-falcon.css');
  assert.match(css, /@media \(max-width:1500px\)\{[^}]*top-act-label\{display:none\}/, 'dar ekranda düğme yazıları gizlenir');
  assert.match(css, /\.topbar-actions\{flex-wrap:wrap/, 'üst çubuk taşmak yerine alt satıra iner');
  const duyuru = read('dist/assets/duyuru-falcon.js');
  assert.ok(duyuru.includes('.aduy-kut{background:var(--modal-bg') && !duyuru.includes('prefers-color-scheme'), 'duyuru penceresi programın temasını izler');
  assert.ok(duyuru.includes('.aduy-zil{position:fixed;inset-inline-end:'), 'bildirim düğmesi kenar çubuğunun üstüne binmez');
});

test('Sor asistanı çevrimdışı (1.60.1): kasa bakiyesi ve azalan stok soruları tr/en/ar tanınır, dönem soruları pakete kalır', () => {
  const html = read('dist/index.html');
  assert.ok(html.indexOf('sor-yerel-falcon.js') > 0 && html.indexOf('sor-yerel-falcon.js') < html.indexOf('type="module"'));
  const bundle = fs.readdirSync(path.join(ROOT, 'dist/assets')).filter((f) => /^index-.*\.js$/.test(f)).map((f) => read('dist/assets/' + f)).join('');
  assert.ok(bundle.includes('if(window.FalconAskLocal){try{var pre=await window.FalconAskLocal(text,ctx,range);if(pre)return pre}catch(e){}}'), 'FA.local kancası (patch-ui-1601)');
  const g = { document: { documentElement: { getAttribute: () => 'tr' } } };
  g.window = g;
  new Function('window', 'document', read('dist/assets/sor-yerel-falcon.js'))(g, g.document);
  const { RX, norm } = g.FalconAskLocal._test;
  const bal = (s) => RX.balance.test(norm(s)) && !RX.period.test(norm(s));
  const low = (s) => RX.stockWord.test(norm(s)) && RX.stockLow.test(norm(s)) && !RX.period.test(norm(s));
  for (const s of ['Kasada ne kadar para var?', 'Bakiye nedir', 'How much money do we have?', 'كم المال في الصندوق؟', 'ما هو رصيد الصناديق']) assert.ok(bal(s), s);
  for (const s of ['Bu ay ne kadar harcadık?', 'Dün kasaya ne kadar giriş oldu?', 'كم صرفنا هذا الشهر؟']) assert.ok(!bal(s), s);
  for (const s of ['Stokta azalan malzemeler hangileri?', 'Which items are running low?', 'ما المواد التي نفدت من المخزون؟', 'biten ürünler']) assert.ok(low(s), s);
  for (const s of ['Stokta kaç ürün var?', 'Bu ay hangi malzemeler bitti?']) assert.ok(!low(s), s);
});

test('Sham Cash dekontu (1.65): giriş / çıkış, Arapça adlar aynen, aynı işlem no tekrar yazılmaz, not ayrı, formdan düzenleme korur', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const usd = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1").id;
  const doc = { kind: 'SEND', ref: '626382846', date: '26/11/2026', time: '19:03:45', from_name: 'أحمد أمين علي', from_account: '************1739',
    to_name: 'خليل ابراهيم علاء الدين شنكحيا', to_account: '************5465', amount: '300', currency: 'USD', note: '-', file_name: 'sham_cash_receipt.pdf' };
  const r = s.call('importShamCashReceipt', { account_id: usd, direction: 'out', amount: 300, date: '2026-11-26', doc, receipt: { relPath: 'receipts/x.pdf', originalName: 'sham_cash_receipt.pdf', mime: 'application/pdf' } });
  let tx = db.get('SELECT * FROM cash_transactions WHERE id = ?', [r.id]);
  assert.strictEqual(tx.direction, 'out'); assert.strictEqual(tx.amount, 300); assert.strictEqual(tx.pay_method, 'shamcash');
  assert.strictEqual(tx.sc_name, 'خليل ابراهيم علاء الدين شنكحيا'); assert.strictEqual(tx.sc_account, '************5465'); assert.strictEqual(tx.sc_ref, '626382846');
  assert.deepStrictEqual(JSON.parse(tx.sc_doc).from_name, 'أحمد أمين علي');
  assert.strictEqual(db.get('SELECT original_name FROM receipts WHERE transaction_id = ?', [r.id]).original_name, 'sham_cash_receipt.pdf');
  const again = s.call('importShamCashReceipt', { account_id: usd, direction: 'out', amount: 300, date: '2026-11-26', doc });
  assert.deepStrictEqual(again, { id: r.id, duplicate: true });
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM cash_transactions WHERE sc_ref = ?', ['626382846']).n, 1);
  s.call('setShamCashNote', { id: r.id, note: 'gerçek sahibi: Ahmet' });
  // eski form (yön / sc_on gönderir) dekont bilgilerini silmez, yalnız notu yazar
  s.call('saveCashTx', { id: r.id, account_id: usd, direction: 'out', amount: 300, date: '2026-11-26', sc_on: false, sc_note: 'Ahmet', pay_method: 'cash' });
  tx = db.get('SELECT * FROM cash_transactions WHERE id = ?', [r.id]);
  assert.strictEqual(tx.pay_method, 'shamcash'); assert.strictEqual(tx.sc_note, 'Ahmet'); assert.strictEqual(tx.sc_name, 'خليل ابراهيم علاء الدين شنكحيا');
  const inn = s.call('importShamCashReceipt', { account_id: usd, direction: 'in', amount: 50, date: '2026-11-27', note: 'kira', doc: Object.assign({}, doc, { ref: '700', from_name: 'باسل', to_name: 'أحمد أمين علي' }) });
  tx = db.get('SELECT * FROM cash_transactions WHERE id = ?', [inn.id]);
  assert.strictEqual(tx.direction, 'in'); assert.strictEqual(tx.sc_name, 'باسل'); assert.strictEqual(tx.sc_note, 'kira'); assert.strictEqual(tx.pay_method, 'shamcash');
  assert.throws(() => s.call('importShamCashReceipt', { account_id: usd, direction: 'in', amount: 1, date: '2026-11-27', doc: {} }), /ERR_REQUIRED/);
});

test('Sham Cash onayı: kasaya işlemeden sakla, tekrar kayıt oluşturma ve kasaya eklemeyi ayrı uygula', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const usd = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1").id;
  const before = db.get("SELECT SUM(amount) AS total FROM cash_transactions WHERE account_id=? AND COALESCE(info_only,0)=0", [usd]).total;
  const payload = { direction: 'in', amount: 125.5, date: '2026-11-17', doc: { currency: 'USD', ref: 'review-test', amount: '125.50', amount_confirmed: '1' }, add_to_cash: false };
  const entry = s.call('importShamCashReceipt', payload);
  assert.deepStrictEqual(db.get('SELECT account_id, amount, info_only, date FROM cash_transactions WHERE id=?', [entry.id]), { account_id: usd, amount: 125.5, info_only: 1, date: '2026-11-17' });
  assert.strictEqual(db.get("SELECT SUM(amount) AS total FROM cash_transactions WHERE account_id=? AND COALESCE(info_only,0)=0", [usd]).total, before);
  assert.strictEqual(s.call('importShamCashReceipt', { ...payload, account_id: usd, add_to_cash: true }).duplicate, true);
  const correct = { from_name: 'سلمى إبراهيم أحمد', from_account: '************0826', to_name: 'أحمد أمين علي', to_account: '************1739' };
  s.call('scDocFill', { id: entry.id, mode: 'confirm_parties', doc: correct });
  const corrected = db.get('SELECT sc_name, sc_account, sc_ref, amount, info_only FROM cash_transactions WHERE id=?', [entry.id]);
  assert.deepStrictEqual(corrected, { sc_name: correct.from_name, sc_account: correct.from_account, sc_ref: 'review-test', amount: 125.5, info_only: 1 });
  assert.throws(() => s.call('scDocFill', { id: entry.id, mode: 'confirm_parties', doc: { ...correct, from_account: 'EEEEEEEX826' } }));
  s.call('scDocFill', { id: entry.id, mode: 'late', doc: { amount: '9000', currency: 'EUR' } });
  const savedAmount = db.get('SELECT amount, sc_doc FROM cash_transactions WHERE id=?', [entry.id]);
  assert.equal(savedAmount.amount, 125.5);
  assert.equal(JSON.parse(savedAmount.sc_doc).amount, '125.50');
  assert.equal(JSON.parse(savedAmount.sc_doc).currency, 'USD');
  const posted = s.call('importShamCashReceipt', { ...payload, account_id: usd, add_to_cash: true, doc: { ...payload.doc, ref: 'post-test' } });
  assert.strictEqual(db.get('SELECT info_only FROM cash_transactions WHERE id=?', [posted.id]).info_only, 0);
});

test('Fatura tahsilatı dekontu (1.66): Sham Cash / banka dekontu çevrimdışı ayrıştırılır, yapay zeka okuması teyit edilir, OCR dosyaları pakette', () => {
  const D = require('../dist/assets/dekont-falcon.js');
  let r = D.parse('Sham Cash\nTransfer Successful\nAmount: 2,145.75 USD\nDate: 27/11/2026 14:32\nFrom: Ahmad Khalil\nTo: Falcon Company\nTransaction ID: SC-88412093\nFee: 0.00 USD');
  assert.deepStrictEqual([r.provider, r.amount, r.currency, r.date, r.time, r.sender, r.ref, r.fee], ['shamcash', 2145.75, 'USD', '2026-11-27', '14:32', 'Ahmad Khalil', 'SC-88412093', 0]);
  r = D.parse('شام كاش\nالمبلغ: ١٥٠٬٠٠٠ ل.س\nالمرسل: أحمد خليل\nرقم العملية: 774512903\nالتاريخ: 2026/11/27');
  assert.deepStrictEqual([r.provider, r.amount, r.currency, r.sender, r.ref, r.date], ['shamcash', 150000, 'SYP', 'أحمد خليل', '774512903', '2026-11-27']);
  r = D.parse('Tutar 3.250,50 TL\nGönderen: Mehmet Yılmaz\nİşlem No: TR2026112700451\nTarih 27.11.2026');
  assert.deepStrictEqual([r.amount, r.currency, r.ref, r.date], [3250.5, 'TRY', 'TR2026112700451', '2026-11-27']);
  assert.deepStrictEqual([D.num('150,000'), D.num('2.145,75'), D.num('1.5'), D.num('1.500.000')], [150000, 2145.75, 1.5, 1500000]);
  // teyit: yapay zekanın tutarı / işlem no'su çevrimdışı metinde geçiyorsa match, değilse diff
  const text = 'Amount: 1,000.00 USD\nTransaction ID: SC-88412093';
  const off = D.parse(text);
  assert.strictEqual(D.verify(D.norm({ amount: 1000, currency: 'USD', ref: 'SC-88412093' }), off, text).check.status, 'match');
  const bad = D.verify(D.norm({ amount: 1500, currency: 'USD', ref: 'SC-88412099' }), off, text).check;
  assert.strictEqual(bad.status, 'diff');
  assert.deepStrictEqual(bad.diffs.map((d) => d.k).sort(), ['amount', 'ref']);
  // paket: betik sırası, OCR dosyaları, ana süreç okuma izni, telefon kopyası
  const html = read('dist/index.html');
  assert.ok(html.indexOf('fatura-pdf.js') < html.indexOf('dekont-falcon.js') && html.indexOf('dekont-falcon.js') < html.indexOf('type="module"'));
  for (const f of ['tesseract-core-simd-lstm.wasm.js', 'ara.traineddata.gz', 'eng.traineddata.gz']) assert.ok(fs.statSync(path.join(ROOT, 'dist/assets/ocr', f)).size > 1e6, f);
  const main = read('electron/main.js');
  assert.ok(main.includes("(wasm|traineddata\\.gz)$/") && main.includes("handle('files:saveReceipt'"));
  assert.ok(read('electron/preload.js').includes("saveReceipt: (bytes, name) => ipcRenderer.invoke('files:saveReceipt', bytes, name)"));
  assert.ok(read('araclar/telefon-yayinla.js').includes("'dekont-falcon.js', 'ocr/tesseract-core-simd-lstm.wasm.js'"));
  assert.ok(read('dist/assets/dekont-falcon.js').includes("ocr/tesseract-core-simd-lstm.wasm.js"), 'Kasa okuyucusuyla aynı çekirdek dosyası');
  // sunucu: sc (Sham Cash dekontu) → sc_ref / sc_doc, aynı işlem no ikinci kez yazılmaz; telefon yaması hazırlamada
  const srv = read('electron/services.js');
  assert.ok(srv.includes("function addInvoicePayment({ invoice_id, amount, date, account_id, note, sc, no_cash, payment_currency, fx, receipt })") && srv.includes("throw new AppError('ERR_SC_DUPLICATE')"));
  assert.ok(read('araclar/telefon-hazirla.sh').includes('patch-srv-166.py'));
});

test('Fatura tahsilatı Sham Cash (1.66): sc → hareketin sc_ref / sc_doc alanları, aynı işlem no ikinci kez yazılmaz, sc yoksa eski davranış', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const usd = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1").id;
  const inv = s.call('saveInvoice', { date: '2026-11-27', customer: { name: 'Müşteri' }, currency: 'USD', items: [{ name: 'Hizmet', qty: 1, price: 2145.75 }], discount: 0, tax_rate: 0 });
  const doc = { ref: '626382846', from_name: 'أحمد أمين علي', from_account: '************1739', amount: '1000', currency: 'USD', file_name: 'sham.pdf', read_by: 'ai' };
  const p1 = s.call('addInvoicePayment', { invoice_id: inv.id, amount: 1000, date: '2026-11-27', account_id: usd, note: 'Sham Cash', sc: { ref: '626382846', name: 'أحمد أمين علي', account: '************1739', doc } });
  const tx = db.get('SELECT t.* FROM cash_transactions t JOIN invoice_payments p ON p.cash_transaction_id = t.id WHERE p.id = ?', [p1.id]);
  assert.strictEqual(tx.direction, 'in'); assert.strictEqual(tx.sc_ref, '626382846'); assert.strictEqual(tx.pay_method, 'shamcash'); assert.strictEqual(tx.sc_name, 'أحمد أمين علي');
  assert.strictEqual(JSON.parse(tx.sc_doc).from_name, 'أحمد أمين علي');
  assert.throws(() => s.call('addInvoicePayment', { invoice_id: inv.id, amount: 10, account_id: usd, sc: { ref: '626382846' } }), /ERR_SC_DUPLICATE/);
  // Kasa → Sham Cash dekontu ile kaydedilmiş işlem no da tahsilatta tekrar kullanılamaz (ve tersi: importShamCashReceipt duplicate döner)
  s.call('importShamCashReceipt', { account_id: usd, direction: 'in', amount: 5, date: '2026-11-27', doc: { ref: '900' } });
  assert.throws(() => s.call('addInvoicePayment', { invoice_id: inv.id, amount: 5, account_id: usd, sc: { ref: '900' } }), /ERR_SC_DUPLICATE/);
  assert.strictEqual(s.call('importShamCashReceipt', { account_id: usd, direction: 'in', amount: 1, date: '2026-11-27', doc: { ref: '626382846' } }).duplicate, true);
  const p2 = s.call('addInvoicePayment', { invoice_id: inv.id, amount: 100, account_id: usd, note: 'elden' });
  assert.strictEqual(db.get('SELECT t.sc_doc FROM cash_transactions t JOIN invoice_payments p ON p.cash_transaction_id = t.id WHERE p.id = ?', [p2.id]).sc_doc, null);
  assert.strictEqual(db.get('SELECT status, paid FROM invoices WHERE id = ?', [inv.id]).paid, 1100);
});

test('1.74: çevrimdışı teknik çeviri kütüphanesi güncel ve Türkçe kelime bırakmıyor', () => {
  const { execFileSync } = require('child_process');
  const before = fs.readFileSync(path.join(ROOT, 'dist/assets/sozluk-falcon.js'), 'utf8');
  execFileSync(process.execPath, [path.join(ROOT, 'araclar/sozluk-derle.js')]);
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'dist/assets/sozluk-falcon.js'), 'utf8'), before, 'sozluk-falcon.js kaynaklardan derlenmemiş (node araclar/sozluk-derle.js)');
  delete require.cache[require.resolve(path.join(ROOT, 'dist/assets/sozluk-falcon.js'))];
  const S = require(path.join(ROOT, 'dist/assets/sozluk-falcon.js'));
  assert.ok(S.size > 2000, 'terim sayısı');
  const cases = {
    'Fiber Optik Patch Panel Rack Tipi 24 PortSC Duplex Boş': 'Fiber Optic Patch Panel Rack Type 24 Port SC Duplex Blank',
    'Keystone Jack CAT6 UTP 180° Beyaz': 'Keystone Jack CAT6 UTP 180° White',
    'Kapaklı Plastik Kutu 10x20': 'Plastic Box with Cover 10x20',
    'Data Patch Panel 24-Port UTP Modüler Boş': 'Data Patch Panel 24-Port UTP Modular Blank',
    'Fiber Optik Patch Cord Duplex LC/LC SM LSZH 2Mt': 'Fiber Optic Patch Cord Duplex LC/LC SM LSZH 2 m',
    'Sunucu İçin Yedekli Güç Kaynağı 800W': 'Redundant Power Supply for Server 800W',
    'Solder Tip T12': 'Solder Tip T12',
    'Stepper Motor Nema 23': 'Stepper Motor Nema 23',
  };
  for (const [k, v] of Object.entries(cases)) assert.strictEqual(S.translate(k, 'en').text, v, k);
  ['Ağ Cihazlarının Kurulumu ve Yapılandırılması', 'Kontaktör 3 Kutuplu 25A 220V Bobin', 'Siber Güvenlik Danışmanlık Hizmeti 1 Yıl', 'Bulaşık Makinesi Rezistansı']
    .forEach((x) => { const r = S.translate(x, 'en'); assert.ok(!/[çğıöşüÇĞİÖŞÜ]/.test(r.text) && !r.left.length, x + ' → ' + r.text); });
  assert.ok(S.translate('Fiber Optik Kablo', 'ar').text.includes('ألياف'), 'Arapça');
});

test('1.75: KDV oranı — yapışık oran / tutar hücreleri ve genel KDV denetimi', () => {
  const P = require('../dist/assets/fatura-pdf.js');
  for (const [c, v] of [['% 20,00', 20], ['% 20,00) 2296.57', 20], ['% 20,00|%462/36', 20], ['20,002.896,47', 20], ['20,00334,21', 20], ['%18', 18], ['8 %', 8], ['2.896,47', null], ['', null]])
    assert.strictEqual(P.rateNum(c), v, c);
  const n = P.normalize({ items: [
    { name: 'A', qty: 1, price: 14482.364, amount: 14482.36, vat: 2896.47 },
    { name: 'B', qty: 2, price: 16710.42, amount: 33420.84, vat: 20, vat_amount: 6684.17 },
    { name: 'C', qty: 2, price: 16153.406, amount: 32306.81, vat: 462 },
    { name: 'D', qty: 1, price: 1671.042, amount: 1671.04, vat: 2, vat_amount: 334.21 },
    { name: 'E', qty: 1, price: 10, amount: 10 }
  ], totals: { subtotal: 85223.13, vat: 17044.63 } });
  assert.deepStrictEqual(n.items.map((i) => i.vat), [20, 20, 20, 20, null]);
  const m = P.normalize({ items: [{ name: 'X', qty: 3, price: 10, amount: 30, vat: 1800 }], totals: { subtotal: 30, vat: 5.4 } });
  assert.strictEqual(m.items[0].vat, 18);
  const ui = read('dist/assets/fatura-falcon.js');
  assert.ok(ui.includes('impProdErr') && ui.includes("ERR_INVALID_AMOUNT: 'Geçersiz sayı"), 'aktarım hatası satır adıyla, anlaşılır mesaj');
});

test('1.76: takım tezgâhı terimleri, kısaltmalar ve MK → MT', () => {
  delete require.cache[require.resolve(path.join(ROOT, 'dist/assets/sozluk-falcon.js'))];
  const S = require(path.join(ROOT, 'dist/assets/sozluk-falcon.js'));
  const en = (x, o) => S.translate(x, 'en', o).text;
  assert.strictEqual(en('DÖNER PUNTA MK5-05 TAK.UC- SET- GÖVDE+4UC+ANHT.'), 'LIVE CENTER MT5-05 WITH INTERCHANGEABLE TIPS - SET: BODY + 4 CENTER TIPS + WRENCH');
  assert.strictEqual(en('DÖNER PUNTA MK5-05', { keepCodes: true }), 'LIVE CENTER MK5-05');
  assert.strictEqual(en('HYUNDAI SE2600M BMT55 DIŞ ÇAP TUTUCU 25mm KISA'), 'HYUNDAI SE2600M BMT55 OD TURNING TOOL HOLDER 25mm SHORT');
  assert.strictEqual(en('HWACHEON CUTEX-160A-B/MC_BMT55 DKT+UDT Ø40 H60'), 'HWACHEON CUTEX-160A-B/MC_BMT55 BORING BAR HOLDER + U-DRILL HOLDER Ø40 H60');
  assert.strictEqual(en('DELİK KATER SOKETİ D40 d12'), 'BORING BAR SLEEVE D40 d12');
  assert.strictEqual(S.translate('DELİK KATER SOKETİ D40 d12', 'ar').text, 'جلبة قضيب التجويف D40 d12');
  assert.deepStrictEqual(S.abbrs('X DKT+UDT').filter((a) => !a.sure).map((a) => a.k), ['DKT', 'UDT']);
  assert.strictEqual(S.stdCodes('Kablo MK5', 'Cable MK5', false), 'Cable MK5', 'bağlam yoksa MK değişmez');
  assert.strictEqual(en('Röle 2NO+2NC 24V'), 'Relay 2 NO+2 NC 24V', 'kısaltma yoksa ad olduğu gibi işlenir');
  const ui = read('dist/assets/fatura-falcon.js');
  assert.ok(ui.includes("'invoice_name_user'") && ui.includes('var learn = function') && ui.includes("pvKeepCodes: 'الإبقاء"), 'öğrenen sözlük + kod koruma seçeneği (tr/en/ar)');
});

test('1.76.3: fatura PDF kaydedilince dosya kendiliğinden açılmaz', () => {
  const ui = read('dist/assets/fatura-falcon.js');
  const calls = ui.match(/F\(\)\.report\.savePdf\([^;]*\)/g) || [];
  assert.ok(calls.length >= 2 && calls.every((c) => c.includes('{ open: false }')), 'faturanın bütün savePdf çağrıları open:false');
  const main = read('electron/main.js');
  assert.ok(main.includes("handle('report:savePdf', wrap(async (_e, html, name, opts)") && main.includes('if (!(opts && opts.open === false)) shell.openPath(target);'), 'ana süreç open:false\'ta açmaz');
  assert.ok(read('electron/preload.js').includes("savePdf: (html, name, opts) => ipcRenderer.invoke('report:savePdf', html, name, opts)"), 'preload seçeneği geçirir');
});

test('1.77: güçlü teknik sözlük — İngilizce adlar → Arapça, Arapça sözcük sırası, zorunlu terim listesi', () => {
  delete require.cache[require.resolve(path.join(ROOT, 'dist/assets/sozluk-falcon.js'))];
  const S = require(path.join(ROOT, 'dist/assets/sozluk-falcon.js'));
  const en = (x) => S.translate(x, 'en').text, ar = (x) => S.translate(x, 'ar').text;
  assert.ok(S.size > 3800, 'sözlük ' + S.size + ' terim');
  // Türkçe → İngilizce: alan terimleri, iyelikli tamlama + -lı, sayılar
  assert.strictEqual(en('Hibrit İnvertör 5kW MPPT Şarj Kontrol Cihazlı'), 'Hybrid Inverter 5kW with MPPT Charge Controller');
  assert.strictEqual(en('Hareket Sensörlü Tavan Armatürü'), 'Ceiling Luminaire with Motion Sensor');
  assert.strictEqual(en('Bilyalı Vidalı Mil 1605 Somunlu'), 'Ball Screw 1605 with Nut');
  assert.strictEqual(en('HSS Matkap Ucu Seti 1-13mm 25 Parça'), 'HSS Drill Bit Set 1-13mm 25-Piece');
  assert.strictEqual(en('Kaçak Akım Rölesi 40A 30mA 4 Kutuplu'), 'Residual Current Device 40A 30mA 4-Pole');
  assert.strictEqual(en('Monofaze Asenkron Motor 1,5 kW 1400 dev/dk'), 'Single-Phase Induction Motor 1,5 kW 1400 rpm');
  // İngilizce yazılmış ad → Arapça
  assert.strictEqual(ar('BORING BAR SLEEVE D40 d12'), 'جلبة قضيب التجويف D40 d12');
  assert.strictEqual(ar('Safety Helmet with Chin Strap'), 'خوذة أمان مع حزام الذقن');
  assert.strictEqual(ar('Deep Groove Ball Bearing 6205-2RS'), 'محمل كريات ذو أخدود عميق 6205-2RS');
  // Arapça sıra: sonradan gelen sıfat yerinde, «مع …» sonda, «için» → «لـ», «ve» → «و»
  assert.strictEqual(ar('Acil Stop Butonu Kırmızı 40mm'), 'زر الإيقاف الطارئ أحمر 40mm');
  assert.strictEqual(ar('Pano Filtreli Fanı 230V'), 'مروحة لوحة مع مرشح 230V');
  assert.strictEqual(ar('Planet Redüktör 1:10 Servo Motor İçin'), 'علبة تروس كوكبية 1:10 لمحرك سيرفو');
  assert.strictEqual(ar('Montaj Hizmeti ve Devreye Alma'), 'خدمة التركيب وتشغيل تجريبي');
  assert.strictEqual(ar('Kesilmez Eldiven Seviye 5'), 'قفازات مقاومة للقطع مستوى 5');
  assert.strictEqual(ar('Endüktif Sensör M18 PNP NO'), 'حساس حثي M18 PNP NO', 'büyük harfli NO kontak tipidir');
  // yapay zekâya zorunlu terim listesi
  const g = S.glossary(['Dış Çap Mikrometresi 0-25mm', 'BORING BAR SLEEVE D40 d12'], 'ar');
  assert.deepStrictEqual(g.map((x) => x[1]), ['ميكرومتر خارجي', 'جلبة قضيب التجويف']);
  const pdf = read('dist/assets/fatura-pdf.js'), ui = read('dist/assets/fatura-falcon.js');
  assert.ok(pdf.includes('function glossaryLines') && pdf.includes('MANDATORY GLOSSARY') && pdf.includes('.concat(glossaryLines(list, lg))'), 'istemde zorunlu terim listesi');
  assert.ok(ui.includes('function aiCheck') && ui.includes('var v = aiCheck(x,'), 'Türkçe kalan yapay zekâ çevirisi sözlükle düzeltilir');
  // fatura: son bırakılan senaryo / tip / özelleştirme no (boş da) + Enter = Kaydet
  assert.ok(ui.includes("if (Object.prototype.hasOwnProperty.call(LM, k)) { if (LM[k]) st.meta[k] = LM[k]; else delete st.meta[k]; }"), 'boş bırakılan alan boş kalır');
  assert.ok(!ui.includes("scenario: 'TEMELFATURA', inv_type: 'SATIS', customization: 'TR1.2' }, cfg.defaults)"), 'Ayarlar varsayılanı kendiliğinden TEMELFATURA değil');
  assert.ok(ui.includes("form.addEventListener('keydown'") && ui.includes('if (!b1.disabled) submit(false, b1);'), 'Enter = Kaydet');
});

test('1.78: kişi ulaşım — program başına numara + @kullanıcı adı', () => {
  const srv = read('electron/services.js'), ui = read('dist/assets/' + fs.readdirSync(path.join(ROOT, 'dist/assets')).find((f) => /^index-.*\.js$/.test(f)));
  assert.ok(srv.includes('falcon-178-reach') && srv.includes("if (user && user[0] !== '@') user = '@' + user;"), 'cleanContacts _d saklar');
  assert.ok(ui.includes('function FalconReachEd') && ui.includes('(FalconReachEd,{value:i.contacts') && ui.includes('+FalconReachTip(e,i)'), 'kişi formu + ipucu');
  assert.ok(ui.includes("COALESCE(phone,'') || ' ' || COALESCE(contacts,'')) LIKE"), 'aramada programa özel bilgiler');
  assert.ok(read('araclar/telefon-hazirla.sh').includes('patch-ui-178.py') && read('araclar/telefon-hazirla.sh').includes('patch-srv-178.py'), 'telefona da girer');
  // servis davranışı (cleanContacts) — kopyasını çalıştır
  const m = /const CONTACT_KEYS = [^\n]+\n  function cleanContacts\(c\) \{[\s\S]*?\n  \}\n/.exec(srv)[0];
  const cleanContacts = new Function(m + 'return cleanContacts;')();
  assert.deepStrictEqual(JSON.parse(cleanContacts({ telegram: true, x: 1, _d: { telegram: { user: ' nuh ', no: '' }, whatsapp: { no: ' +963 9 ' }, bad: { no: '1' } } })),
    { telegram: 1, _d: { telegram: { user: '@nuh' }, whatsapp: { no: '+963 9' } } });
});

test('1.79: sunucu / ağ / siber güvenlik terimleri, işlemci seviyesi kod olarak kalır', () => {
  delete require.cache[require.resolve(path.join(ROOT, 'dist/assets/sozluk-falcon.js'))];
  const S = require(path.join(ROOT, 'dist/assets/sozluk-falcon.js'));
  const en = (x) => S.translate(x, 'en').text, ar = (x) => S.translate(x, 'ar').text;
  assert.ok(S.size > 4100, 'sözlük ' + S.size + ' terim');
  assert.strictEqual(en('Yedekli Güç Kaynağı 750W Çalışırken Değiştirilebilir'), 'Redundant Power Supply 750W Hot-Swap');
  assert.strictEqual(en('Sunucu Belleği 32GB DDR4 2666MHz ECC Kayıtlı'), 'Server Memory 32GB DDR4 2666MHz ECC Registered');
  assert.strictEqual(en('Raf Tipi Sunucu 2U Çift İşlemcili Yedekli Güç Kaynaklı'), 'Rack Server 2U Dual-Processor with Redundant Power Supply');
  assert.strictEqual(en('Yama Kablosu Cat6A FTP 2 Metre'), 'Patch Cord Cat6A FTP 2 m');
  assert.strictEqual(en('Kartlı Geçiş Kontrol Cihazı Parmak İzi Okuyuculu'), 'Card Access Controller with Fingerprint Reader');
  assert.strictEqual(en('Sanallaştırma Lisansı 2 İşlemci Kalıcı Lisans'), 'Virtualization License 2 Processor Perpetual License');
  assert.strictEqual(ar('DELL R740XD - 16LFF / 4SFF, 2 x Gold 6152, 768GB DDR4 (24 x 32GB 2666)'), 'DELL R740XD - 16LFF / 4SFF, 2 x Gold 6152, 768GB DDR4 (24 x 32GB 2666)');
  assert.strictEqual(ar('Intel Xeon Silver 4214R İşlemci 12 Çekirdek'), 'Intel Xeon Silver 4214R معالج 12 نواة');
  assert.ok(!/[çğıöşüÇĞİÖŞÜ]/.test(en('Kesintisiz Güç Kaynağı 3kVA Online Çift Dönüşüm')), 'UPS satırında Türkçe kalmaz');
});

test('1.80: hızlı telefon güncellemesi — yama, ham paket, istemciyle bayt bayt aynı, Wi‑Fi önbelleği', () => {
  const vm = require('vm');
  const zlib = require('zlib');
  const crypto = require('crypto');
  const pack = require(path.join(ROOT, 'electron/update-pack'));
  const Y = require(path.join(ROOT, 'araclar/telefon-yama'));
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  // istemci (telefon) kodu: aynı ham paket + saklı gzip
  const win = {};
  vm.runInNewContext(read('dist/assets/hizli-guncelleme.js'), { window: win, TextEncoder, TextDecoder, Uint8Array, Uint32Array, JSON, Math, Promise, console });
  const H = win.FalconHizli;
  const files = [{ path: 'index.html', data: Buffer.from('<p>ç</p>') }, { path: 'assets/a.js', data: crypto.randomBytes(200000) }, { path: 'assets/b.bin', data: Buffer.alloc(0) }];
  const nodeGz = Y.storedGzip(Y.buildRaw('9.9.9', files));
  const jsGz = Buffer.from(H.storedGzip(H.buildRaw('9.9.9', files.map((f) => [f.path]), files.map((f) => new Uint8Array(f.data)))));
  assert.ok(nodeGz.equals(jsGz), 'telefondaki ham paket sunucudakiyle aynı');
  assert.strictEqual(H.crc32(new Uint8Array(files[1].data)), zlib.crc32(files[1].data) >>> 0);
  const back = pack.readPack(nodeGz);
  assert.deepStrictEqual(back.files.map((f) => f.path), files.map((f) => f.path));
  // yama üretimi: değişen dosya yamada, değişmeyen yok; yeniden kurulan paket tam paketle aynı dosyalar
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'yama-'));
  const mk = (v, fl) => { const d = path.join(tmp, v); fl.forEach((f) => { fs.mkdirSync(path.dirname(path.join(d, f.path)), { recursive: true }); fs.writeFileSync(path.join(d, f.path), f.data); }); return pack.createPack(v, pack.listFiles(d).map((r) => ({ path: r, file: path.join(d, r) }))); };
  const big = crypto.randomBytes(300000);
  const oldGz = mk('1.0.0', [{ path: 'index.html', data: Buffer.from('eski') }, { path: 'assets/big.bin', data: big }]);
  const newGz = mk('1.0.1', [{ path: 'index.html', data: Buffer.from('yeni') }, { path: 'assets/big.bin', data: big }, { path: 'assets/yeni.js', data: Buffer.from('x') }]);
  const r = Y.build('1.0.1', newGz, [{ version: '1.0.0', gz: oldGz }], null);
  assert.deepStrictEqual(Object.keys(r.patches), ['1.0.0']);
  const pk = pack.readPack(r.patchFiles[r.patches['1.0.0'].file]);
  assert.deepStrictEqual(pk.files.map((f) => f.path).sort(), ['assets/yeni.js', 'index.html']);
  assert.ok(r.patches['1.0.0'].size < newGz.length * 0.7);
  assert.strictEqual(r.files.length, 3);
  // %70 kuralı: her şey değiştiyse yama yayınlanmaz
  const allNew = mk('1.0.2', [{ path: 'index.html', data: Buffer.from('z') }, { path: 'assets/big.bin', data: crypto.randomBytes(300000) }]);
  const r2 = Y.build('1.0.2', allNew, [{ version: '1.0.0', gz: oldGz }], null);
  assert.deepStrictEqual(r2.patches, {}); assert.strictEqual(r2.skipped.length, 1);

  // yayınlanmış telefon paketi: ham paket imzası + her yama telefondaki gibi uygulanınca aynı paket
  const m = JSON.parse(read('guncelleme/telefon.json'));
  if (m.raw) {
    const full = fs.readFileSync(path.join(ROOT, 'guncelleme', m.file));
    assert.strictEqual(sha(full), m.sha256);
    assert.ok(pack.verify('telefon', m.version, m.raw.sha256, m.raw.sig), 'ham paket imzası');
    const cur = pack.readPack(full);
    assert.deepStrictEqual(cur.files.map((f) => [f.path, f.data.length, sha(f.data)]), m.files);
    for (const [from, p] of Object.entries(m.patches || {})) {
      const pg = fs.readFileSync(path.join(ROOT, 'guncelleme', p.file));
      assert.strictEqual(sha(pg), p.sha256, from);
      assert.ok(pg.length <= full.length * 0.7, from + ' yama %70 altında');
      const pm = new Map(pack.readPack(pg).files.map((f) => [f.path, f.data]));
      const rebuilt = cur.files.map((f) => ({ path: f.path, data: pm.get(f.path) || f.data }));
      assert.strictEqual(sha(Y.storedGzip(Y.buildRaw(m.version, rebuilt))), m.raw.sha256, from + ' yeniden kurulan paket');
    }
    if (m.cdn) assert.match(m.cdn, /^https:\/\/cdn\.jsdelivr\.net\/gh\/departures-mil\/falcon-ofis@[0-9a-f]{40}\/guncelleme\/$/);
  }

  // masaüstü: Wi‑Fi önbelleği parçaları ve indirme penceresi
  const C = require(path.join(ROOT, 'electron/telefon-onbellek'));
  assert.ok(C.NAME_RE.test('telefon-1.80.0.fopk') && C.NAME_RE.test('telefon-yama-1.78.0-1.80.0.fopk') && !C.NAME_RE.test('../x.fopk'));
  assert.match(read('electron/lan-server.js'), /\/lan\/telefon\/parca/);
  assert.match(read('dist/assets/' + fs.readdirSync(path.join(ROOT, 'dist/assets')).find((f) => /^index-.*\.js$/.test(f))), /function FalconDlMode/);
  assert.match(read('araclar/telefon-hazirla.sh'), /patch-srv-180\.py/);
});

test('kasa kalibrasyonu (1.81): açılış bakiyesi harekete döner, bakiye korunur; gerçek tutar → fark hareketi', async () => {
  const db = await openDb();
  const acc = db.get("SELECT id, currency_code FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1");
  db.run('UPDATE cash_accounts SET opening_balance = -3070 WHERE id = ?', [acc.id]);
  db.run("INSERT INTO cash_transactions (account_id, direction, amount, date, category) VALUES (?, 'in', 11518.33, '2026-10-01', 'sale')", [acc.id]);
  const bal = () => db.get(`SELECT a.opening_balance + COALESCE((SELECT SUM(CASE WHEN direction='in' THEN amount ELSE -amount END) FROM cash_transactions WHERE account_id=a.id AND info_only=0),0) AS b FROM cash_accounts a WHERE a.id=?`, [acc.id]).b;
  assert.strictEqual(Math.round(bal() * 100) / 100, 8448.33);
  // açılışta: açılış bakiyesi sıfırlanır, sabit numaralı hareket yazılır, bakiye aynı
  const s = require('../electron/services').createServices(db);
  assert.strictEqual(db.get('SELECT opening_balance AS o FROM cash_accounts WHERE id = ?', [acc.id]).o, 0);
  const fold = db.get('SELECT * FROM cash_transactions WHERE id = ?', [8e15 + acc.id]);
  assert.ok(fold && fold.direction === 'out' && fold.amount === 3070 && fold.date <= '2026-10-01');
  assert.strictEqual(Math.round(bal() * 100) / 100, 8448.33);
  // ikinci açılış hiçbir şey yazmaz
  const n0 = db.get('SELECT COUNT(*) AS n FROM cash_transactions').n;
  require('../electron/services').createServices(db);
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM cash_transactions').n, n0);
  // gerçek tutar: fark giriş
  let r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '8500', description: '⚖️ Kalibrasyon' });
  assert.strictEqual(r.calibrated.diff, 51.67);
  assert.strictEqual(Math.round(bal() * 100) / 100, 8500);
  // gerçek tutar: fark çıkış (virgüllü)
  r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '8400,5' });
  assert.strictEqual(r.calibrated.diff, -99.5);
  assert.strictEqual(Math.round(bal() * 100) / 100, 8400.5);
  // aynı tutar / boş: hareket yok
  const n1 = db.get('SELECT COUNT(*) AS n FROM cash_transactions').n;
  s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '8400.50' });
  s.call('saveAccount', { id: acc.id, name: 'Yeni ad', actual: '' });
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM cash_transactions').n, n1);
  assert.strictEqual(db.get('SELECT name FROM cash_accounts WHERE id = ?', [acc.id]).name, 'Yeni ad');
  // eski istemci açılış bakiyesi gönderirse hemen harekete döner
  s.call('saveAccount', { id: acc.id, name: 'Yeni ad', opening_balance: 100 });
  assert.strictEqual(db.get('SELECT opening_balance AS o FROM cash_accounts WHERE id = ?', [acc.id]).o, 0);
  assert.strictEqual(Math.round(bal() * 100) / 100, 8500.5);
  // gerçek tutar 0 → kasa sıfırlanır
  s.call('saveAccount', { id: acc.id, name: 'Yeni ad', actual: '0' });
  assert.strictEqual(Math.round(bal() * 100) / 100 + 0, 0);
  // arayüz: açılış bakiyesi alanı yok, kalibrasyon metni üç dilde
  const ui = read('dist/assets/' + fs.readdirSync(path.join(__dirname, '..', 'dist/assets')).find((f) => /^index-.*\.js$/.test(f)));
  assert.ok(ui.includes('falcon-181-kalibrasyon') && !ui.includes('cash.openingHint') && !ui.includes('cash.openingBalance') && !ui.includes('Programa başlamadan önce'));
  assert.ok(ui.includes('Uygulamalarda ve gerçek kasalarda görünen miktarın aynı olması için kalibrasyon.'));
  assert.ok(ui.includes('cash.calibTip') && ui.includes('معايرة') && ui.includes('Calibration'));
});

test('Sham Cash dekontu (1.82): her alan saklanır, karşı taraf kişi olur, geç okuma kuruşu ve saati düzeltir', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const acc = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1");
  // çevrimdışı okuma: kuruş kaybı + saat dosya adından
  const doc = { kind: 'RECEIVE', ref: '631922322', date: '29/11/2026', time: '10:55:47', time_src: 'file', from_name: 'MUSA IBRAHIM', from_account: '************0921',
    to_name: 'أحمد أمين علي', to_account: '************1739', amount: '2,145', currency: 'USD', note: 'SW NUH CONNECTORS PROJECT', generated: '29/11/2026',
    file_name: 'sham_cash_receipt_20261129_105547_x.pdf', extra: { FEE: '0.00 USD' } };
  const r = s.call('importShamCashReceipt', { account_id: acc.id, direction: 'in', amount: 2145, date: '2026-11-29', doc, note: '' });
  let t = db.get('SELECT * FROM cash_transactions WHERE id = ?', [r.id]);
  assert.strictEqual(t.sc_note, 'SW NUH CONNECTORS PROJECT');
  assert.strictEqual(t.description, 'SW NUH CONNECTORS PROJECT');
  const p = db.get('SELECT * FROM people WHERE id = ?', [t.person_id]);
  assert.ok(p && p.name === 'MUSA IBRAHIM' && p.note.includes('************0921'));
  assert.deepStrictEqual(JSON.parse(t.sc_doc).extra, { FEE: '0.00 USD' });
  // geç gelen yapay zekâ okuması: 2,145.75 ve dekonttaki saat
  const f = s.call('scDocFill', { id: r.id, mode: 'late', doc: Object.assign({}, doc, { amount: '2,145.75', time: '10:55:29', time_src: 'doc', read_by: 'both:gemini' }) });
  t = db.get('SELECT * FROM cash_transactions WHERE id = ?', [r.id]);
  assert.strictEqual(t.amount, 2145.75);
  const d = JSON.parse(t.sc_doc);
  assert.strictEqual(d.time, '10:55:29'); assert.strictEqual(d.amount, '2,145.75');
  assert.ok(f.changed.includes('tx.amount'));
  // aynı kişi ikinci dekontta (küçük harf / boşluk farkı) yeniden oluşturulmaz
  const r2 = s.call('importShamCashReceipt', { account_id: acc.id, direction: 'in', amount: 10, date: '2026-11-29', doc: Object.assign({}, doc, { ref: '631922399', from_name: 'Musa  Ibrahim', extra: undefined }) });
  assert.strictEqual(db.get('SELECT person_id FROM cash_transactions WHERE id = ?', [r2.id]).person_id, p.id);
  // Arapça yazım farkı (hemze / te merbuta) da eşleşir; çıkışta karşı taraf alıcıdır
  const r3 = s.call('importShamCashReceipt', { account_id: acc.id, direction: 'out', amount: 5, date: '2026-11-29', doc: Object.assign({}, doc, { ref: '631922400', kind: 'SEND', to_name: 'أحمد سعادة', to_account: '************1111' }) });
  const r4 = s.call('importShamCashReceipt', { account_id: acc.id, direction: 'out', amount: 6, date: '2026-11-29', doc: Object.assign({}, doc, { ref: '631922401', kind: 'SEND', to_name: 'احمد سعاده', to_account: '************1111' }) });
  assert.strictEqual(db.get('SELECT person_id FROM cash_transactions WHERE id = ?', [r3.id]).person_id, db.get('SELECT person_id FROM cash_transactions WHERE id = ?', [r4.id]).person_id);
  // Ek kişi, karşı taraf, yorum ve ek not aynı kayıtta kalır.
  const saveWithPerson = (ref, person) => s.call('importShamCashReceipt', {
    doc: { ...doc, ref }, person, note: 'kira · Aralık', add_to_cash: false,
    direction: 'in', amount: 10, date: '2026-11-29'
  });
  const added = saveWithPerson('631922402', { name: 'Deniz Test' });
  const row = db.get('SELECT person_id, people_ids, sc_note FROM cash_transactions WHERE id = ?', [added.id]);
  assert.strictEqual(row.sc_note, 'kira · Aralık');
  assert.strictEqual(db.get('SELECT name FROM people WHERE id = ?', [row.person_id]).name, 'Deniz Test');
  assert.deepStrictEqual(JSON.parse(row.people_ids), [row.person_id, p.id]);
  const linked = saveWithPerson('631922403', { id: row.person_id });
  assert.strictEqual(db.get('SELECT person_id FROM cash_transactions WHERE id = ?', [linked.id]).person_id, row.person_id);
  // kullanıcının değiştirdiği tutar yeniden okumada ezilmez
  db.run('UPDATE cash_transactions SET amount = 9 WHERE id = ?', [r2.id]);
  s.call('scDocFill', { id: r2.id, mode: 'reread', doc: Object.assign({}, doc, { ref: '631922399', amount: '2,145.75' }) });
  assert.strictEqual(db.get('SELECT amount FROM cash_transactions WHERE id = ?', [r2.id]).amount, 9);
  // yeniden okuma: boş not doldurulur, kullanıcının notu ezilmez
  db.run("UPDATE cash_transactions SET sc_note = 'benim notum' WHERE id = ?", [r.id]);
  s.call('scDocFill', { id: r.id, mode: 'reread', doc: Object.assign({}, doc, { note: 'BAŞKA' }) });
  assert.strictEqual(db.get('SELECT sc_note FROM cash_transactions WHERE id = ?', [r.id]).sc_note, 'benim notum');
});

test('Sham Cash (1.82.1): yeniden okumada tutar yalnız kuruş farkıysa değişir; onarım güvenilir okumayla 1.82.0 hasarını düzeltir', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const acc = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1").id;
  const mk = (ref, doc, amount, extra) => { const r = s.call('importShamCashReceipt', Object.assign({ doc: Object.assign({ kind: 'RECEIVE', ref, date: '29/11/2026', currency: 'USD' }, doc), direction: 'in', account_id: acc, amount, date: '2026-11-29' }, extra || {})); return (r.data || r).id; };
  const amt = (id) => db.get('SELECT amount FROM cash_transactions WHERE id = ?', [id]).amount;
  // 1.82.0 durumu: dekontta tutar yok, okuma «1234556» → reread artık kaydı bozmaz
  let id = mk('800000001', {}, 1234);
  s.call('scDocFill', { id, doc: { amount: '1234556' }, mode: 'reread' });
  assert.strictEqual(amt(id), 1234);
  s.call('scDocFill', { id, doc: { amount: '1,234.56' }, mode: 'reread' }); // kuruş kaybı düzelir
  assert.strictEqual(amt(id), 1234.56);
  // bozulmuş kayıt (tutar 1234556, not CC) → güvenilir okumayla onarım; açıklama kullanıcınınsa korunur
  id = mk('800000002', { amount: '1234556', note: 'CC' }, 1234556, { note: 'CC', description: 'benim' });
  s.call('scDocFill', { id, doc: { amount: '1,234.56', note: 'TEST PROJE NOTU' }, mode: 'repair' }); // güvenilir değil → tutar aynı
  assert.strictEqual(amt(id), 1234556);
  s.call('scDocFill', { id, doc: { amount: '1,234.56', note: 'TEST PROJE NOTU', _amount_ok: true }, mode: 'repair' });
  const t = db.get('SELECT * FROM cash_transactions WHERE id = ?', [id]);
  assert.strictEqual(t.amount, 1234.56); assert.strictEqual(JSON.parse(t.sc_doc).note, 'TEST PROJE NOTU');
  assert.strictEqual(t.sc_note, 'TEST PROJE NOTU'); assert.strictEqual(t.description, 'benim');
  // kullanıcının değiştirdiği tutar: onarım dokunmaz
  id = mk('800000003', { amount: '12.5' }, 12.5);
  db.run('UPDATE cash_transactions SET amount = 12500 WHERE id = ?', [id]);
  s.call('scDocFill', { id, doc: { amount: '12,500', _amount_ok: true }, mode: 'repair' });
  assert.strictEqual(amt(id), 12500);
  const src = read('dist/assets/shamcash-falcon.js');
  assert.ok(src.includes("REREAD_KEY = 'sc_reread_1821'") && src.includes('AMT_FMT') && src.includes("'repair'"));
});

test('Not durumu eski kayıtlarda varsayılan, geri alınabilir ve eşitlenir', async () => {
  const SQL = await require('sql.js')({ wasmBinary: fs.readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm')) });
  const { migrations } = require('../electron/schema');
  const { DatabaseCore } = require('../electron/db-core');
  class Mem extends DatabaseCore { save() {} }
  const legacy = new SQL.Database();
  legacy.run('CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT, applied_at TEXT)');
  for (const migration of migrations.filter(m => m.version < 37)) {
    legacy.exec(migration.sql);
    legacy.run('INSERT INTO schema_migrations (version, name) VALUES (?, ?)', [migration.version, migration.name]);
  }
  const id = 701;
  legacy.run('INSERT INTO notes (id, title, body, color) VALUES (?, ?, ?, ?)', [id, 'Eski not', 'Not içeriği', 'blue']);
  const db = new Mem().openWith(SQL, legacy.export());
  legacy.close();
  const service = require('../electron/services').createServices(db);
  const get = store => store.get('SELECT completed, collapsed, title, body, color FROM notes WHERE id = ?', [id]);
  assert.deepEqual(get(db), { completed: 0, collapsed: 0, title: 'Eski not', body: 'Not içeriği', color: 'blue' });
  const { createLanStore } = require('../electron/lan-db');
  const other = await openDb();
  const sender = createLanStore(db), receiver = createLanStore(other);
  sender.prepare(); receiver.prepare();
  service.call('setNoteState', { id, completed: true });
  service.call('setNoteState', { id, collapsed: true });
  service.call('saveNote', { id, title: 'Güncellenen not', body: 'Not içeriği', color: 'blue' });
  receiver.applyState(sender.exportState());
  assert.deepEqual(get(other), { completed: 1, collapsed: 1, title: 'Güncellenen not', body: 'Not içeriği', color: 'blue' });
  service.call('setNoteState', { id, completed: false });
  assert.equal(get(db).collapsed, 1);
  service.call('setNoteState', { id, collapsed: false });
  assert.deepEqual(get(db), { ...get(other), completed: 0, collapsed: 0 });
});

test('Not ekleri: yalnız dosyayla kayıt, notlar arasında sınır ve silinen notu geri alma', async () => {
  const db = await openDb();
  const removed = [];
  const service = require('../electron/services').createServices(db, { removeFile: path => removed.push(path) });
  const pdf = { relPath: 'belgeler/sample.pdf', originalName: 'Belge.pdf', mime: 'application/pdf' };
  const image = { relPath: 'belgeler/sample.png', originalName: 'Fotoğraf.png', mime: 'image/png' };
  const { id } = service.call('saveNote', { newFiles: [pdf, image] });
  const other = service.call('saveNote', { title: 'Başka not' }).id;
  const files = db.all('SELECT * FROM note_files WHERE note_id = ? ORDER BY id', [id]);
  assert.deepEqual(files.map(f => f.original_name), ['Belge.pdf', 'Fotoğraf.png']);
  service.call('saveNote', { id: other, title: 'Başka not', removeFileIds: [files[0].id] });
  assert.equal(db.all('SELECT * FROM note_files').length, 2);
  assert.throws(() => service.call('saveNote', { id, removeFileIds: files.map(f => f.id) }));
  assert.equal(db.all('SELECT * FROM note_files').length, 2, 'failed update rolls back file removals');
  assert.throws(() => service.call('saveNote', { newFiles: [{ ...pdf, relPath: 'belgeler/../bad.pdf' }] }));
  service.call('saveNote', { id, removeFileIds: [files[0].id] });
  assert.deepEqual(removed, [pdf.relPath]);
  service.call('deleteNote', { id });
  assert.equal(db.get('SELECT id FROM notes WHERE id = ?', [id]), null);
  assert.equal(db.all('SELECT id FROM note_files WHERE note_id = ?', [id]).length, 0);
  assert.deepEqual(removed, [pdf.relPath], 'deleted note retains its file for restore');
  const archived = db.get("SELECT id FROM trash_items WHERE kind = 'notes'");
  service.call('restoreTrash', { id: archived.id });
  assert.equal(db.get('SELECT file_path FROM note_files WHERE note_id = ?', [id]).file_path, image.relPath);
  assert.equal(require('../electron/sync').FILE_COLUMNS.note_files, 'file_path');
  assert.ok(read('dist/assets/lan-falcon.js').includes("note_files: 'file_path'"));
});

test('Not eki seçimi dosyayı kayda kadar taslakta tutar, PDF ve görsel baytlarını kaydeder', async () => {
  const calls = [], errors = [];
  const context = { console, document: { documentElement: { lang: 'tr' }, createElement: () => ({}), head: { appendChild() {} } },
    window: { falcon: { files: { saveFile: async (bytes, name) => {
      calls.push([name, [...bytes]]);
      return { ok: true, data: { relPath: 'belgeler/' + name } };
    }, open: async rel => { calls.push(['open', rel]); } } } } };
  require('node:vm').runInNewContext(read('dist/assets/note-files-falcon.js'), context);
  const api = context.window.FalconNoteFiles;
  const h = (tag, props, ...children) => ({ tag, props, children });
  const note = { id: 15, attachments: JSON.stringify([{ id: 12, file_path: 'belgeler/existing.pdf', original_name: 'Eski.pdf', mime_type: 'application/pdf' }]) };
  let draft = { pending: [], removed: [], selecting: 0 };
  const setDraft = update => { draft = update(draft); };
  const error = message => errors.push(message);
  const files = [
    new File(['%PDF-1.7'], 'Yeni.pdf'),
    new File([new Uint8Array([137,80,78,71,13,10,26,10,0])], 'Fotoğraf.png'),
    new File(['<script>'], 'Geçersiz.png'),
  ];
  const picker = api.editor(h, note, draft, setDraft, error).children[0].children[1];
  await picker.props.onChange({ currentTarget: { files } });
  assert.equal(draft.pending.length, 2);
  assert.equal(errors.length, 1);
  assert.equal(calls.length, 0);
  const stored = api.list(h, note, error).children[0][0];
  await stored.children[0].props.onClick();
  assert.deepEqual(calls.shift(), ['open', 'belgeler/existing.pdf']);
  api.list(h, note, error, draft, setDraft).children[0][0].children[1].props.onClick();
  const run = async (name, data) => {
    assert.equal(name, 'saveNote');
    assert.equal(data.id, 15);
    assert.deepEqual(Array.from(data.removeFileIds), [12]);
    assert.deepEqual(Array.from(data.newFiles, file => file.mime), ['application/pdf', 'image/png']);
    assert.deepEqual(calls.map(call => call[0]), ['attachment.pdf', 'attachment.png']);
    return { id: 15 };
  };
  assert.equal((await api.save(run, note, { title: 'Ekli not' }, draft, error)).id, 15);
});

test('Paylaş (1.83.1): telefon-hazirla www\'si (APK\'ya gömülen) paylaşım eklentisini içerir; build-apk eksik www\'yi reddeder', async () => {
  const cp = require('child_process'); const osm = require('os');
  const w = fs.mkdtempSync(path.join(osm.tmpdir(), 'pyf-'));
  try {
    cp.execFileSync('sh', ['araclar/telefon-hazirla.sh', w.replace(/\\/g, '/'), pkg.version], { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
    const h = fs.readFileSync(path.join(w, 'index.html'), 'utf8');
    assert.ok(h.includes('./assets/paylas-falcon.js'), 'index.html etiketi');
    assert.ok(h.indexOf('shamcash-falcon.js') < h.indexOf('paylas-falcon.js'), 'okuyucudan sonra');
    assert.strictEqual(fs.readFileSync(path.join(w, 'assets', 'paylas-falcon.js'), 'utf8'), read('dist/assets/paylas-falcon.js'));
    assert.strictEqual(fs.readFileSync(path.join(w, 'assets', 'shamcash-falcon.js'), 'utf8'), read('dist/assets/shamcash-falcon.js'));

    const assets = path.join(w, 'assets');
    const bundle = fs.readFileSync(path.join(assets, fs.readdirSync(assets).find((f) => /^index-.*\.js$/.test(f))), 'utf8');
    assert.equal(h.split('./assets/merkez-falcon.js').length,2);
    const mobileMain=fs.readFileSync(path.join(assets,fs.readdirSync(assets).find(f=>/^main-.*[.]js$/.test(f))),'utf8');
    assert.ok(mobileMain.includes('window.FalconAskLocal')&&mobileMain.includes('FalconDesk?.duplicate')&&mobileMain.includes('data-falcon-cash'));
    assert.ok(h.includes('sor-yerel-falcon.js'));
    for (const renderer of [mobileMain,read('dist/assets/index-DkKBqqT7.js')]) {
      assert.equal(renderer.split('cash-transfer-compact').length,2);
      assert.match(renderer,/editable:!0.{0,100}cash-transfer-compact.{0,220}cash\.transfer.{0,85}falcon-cash-toolbar/);
    }
    assert.ok(mobileMain.includes('data-office-route') && mobileMain.includes('window.officeNavigate=navigate'));
    assert.ok(read('dist/assets/merkez-falcon.js').includes('.money-hidden #officeBar'));
    assert.equal(fs.readFileSync(path.join(assets,'merkez-falcon.js'),'utf8'),read('dist/assets/merkez-falcon.js'));
    assert.ok(bundle.includes('function financeSplit(')&&bundle.includes('startAudit();')&&bundle.includes('linkedPayments.reduce'));
    assert.ok(bundle.includes('if(date!=null)return{rates:a,source:s,date};'), 'APK has historical rate bridge');
    assert.ok(bundle.includes("mode === 'confirm_parties'"));
    assert.ok(bundle.includes("old.amount_confirmed !== '1'"));
    assert.ok(bundle.includes("name: 'invoice-qr-reference'") && bundle.includes('saveInvoice, ensureInvoiceQr,'));
    assert.ok(h.includes('./assets/invoice-qr-falcon.js'));
    assert.ok(h.includes('./assets/debt-receipt-falcon.js'));
    assert.ok(bundle.includes("name: 'debt-shamcash-receipt'") && bundle.includes("debts: 'receipt_path'"));

    assert.ok(bundle.includes("name: 'note-attachments'") && bundle.includes("note_files: 'file_path'"));
    assert.ok(h.includes('./assets/note-files-falcon.js'));
    assert.strictEqual(fs.readFileSync(path.join(assets, 'note-files-falcon.js'), 'utf8'), read('dist/assets/note-files-falcon.js'));
    const phoneUi = fs.readFileSync(path.join(assets, fs.readdirSync(assets).find((f) => /^main-.*\.js$/.test(f))), 'utf8');
    assert.ok(bundle.includes('function editLinkedCash(') && bundle.includes('editInvoiceOnlyPayment, invoiceMatchesForTx'));
    assert.ok(bundle.includes('function syncCashInvoice('));
    const desktopUi=read('dist/assets/'+fs.readdirSync(path.join(ROOT,'dist/assets')).find(x=>/^index-.*\.js$/.test(x)));
    for (const ui of [desktopUi,phoneUi]) {
      assert.ok(ui.includes('FalconE(FalconMovementHost,{navigate:'));
      assert.ok(ui.includes('kind===`material`?FalconLinkedPress'));
      const start=ui.indexOf('function FalconTxPress(');
      const end=ui.indexOf('function FalconTxRow(',start);
      const w=new EventTarget();
      const loc={hash:'#/'};
      const press=new Function('window','location','navigator','document',ui.slice(start,end)+';return FalconTxPress;')
        (w,loc,{}, {documentElement:{lang:'tr'}});
      const opened=[];
      w.addEventListener('falcon-open-movement',event=>{event.preventDefault();opened.push(event.detail.id);});
      for(const id of [77,78])press(id).onContextMenu({preventDefault(){}});
      assert.deepEqual(opened,[77,78]);
      assert.equal(loc.hash,'#/');
    }
    assert.ok(phoneUi.includes('FalconInvoiceQr?.accept(e.text)'));
    assert.ok(phoneUi.includes('FalconDebtReceipt.editor('));
    assert.ok(phoneUi.includes('D.editParties(t.id'));
    assert.ok(phoneUi.includes('window.FalconNoteFiles.editor') && phoneUi.includes('window.FalconNoteFiles.list'));
    assert.ok(bundle.includes('function parseArchiveRates(html, date)'), 'APK contains the historical parser');
    const readFunction = (name) => { const i = bundle.indexOf('  function ' + name + '('); return bundle.slice(i, bundle.indexOf('\n  }', i) + 4); };
    const phoneMeta = require('node:vm').runInNewContext([readFunction('extraJson'), readFunction('metaJson'), 'metaJson'].join('\n'), { optText: (x) => x.trim() || null });
    const footer = JSON.stringify([{ title: 'Teslimat', text: 'Maddenin açıklaması.\n'.repeat(250) }]);
    assert.equal(JSON.parse(phoneMeta({ invoice_footer: footer })).invoice_footer, footer, 'uzun alt bilgi APK kaydında korunur');
    const main = fs.readFileSync(path.join(assets, fs.readdirSync(assets).find((f) => /^main-.*\.js$/.test(f))), 'utf8');
    const updateUi = main.slice(main.indexOf('var Yl=()=>'), main.indexOf('function ru(){var e;return(e=Yl())'));
    let checks = 0, downloads = 0, respond;
    const pending = new Promise((resolve) => { respond = resolve; });
    const sandbox = {
      window: { falcon: { update: {
        check() { checks++; return pending; },
        async install() { downloads++; return { ok: true, data: { installed: pkg.version } }; }
      } } }
    };
    require('node:vm').runInNewContext(updateUi, sandbox);
    const autoCheck = sandbox.tu({ silent: true });
    const clicked = sandbox.FalconCheckAndInstall();
    const clickedAgain = sandbox.FalconCheckAndInstall();
    respond({ ok: true, data: { available: true, size: 12, version: pkg.version } });
    await Promise.all([autoCheck, clicked, clickedAgain]);
    assert.deepStrictEqual([checks, downloads], [1, 1], 'tek dokunuş: denetle ve indir');
    assert.strictEqual(sandbox.Xl.installed, pkg.version);
  } finally { fs.rmSync(w, { recursive: true, force: true }); }
  assert.ok(read('araclar/kabuk6/build-apk.sh').includes('for f in paylas-falcon.js shamcash-falcon.js hizli-guncelleme.js'));
  const src = read('dist/assets/paylas-falcon.js');
  assert.ok(src.includes('noreader') && src.includes("t('got')") && src.includes('qDrop(it)') && src.includes('onSaved:'));
  assert.ok(read('dist/assets/shamcash-falcon.js').includes('toCash.checked = false;'));
});

test('Beş paylaşılan PDF: Android sırası, ayrı onay ve sonraya bırakma', async () => {
  const vm = require('node:vm');
  const files = Array.from({ length: 5 }, (_, i) => ({ path: '/share/' + i, at: 1, mime: 'application/pdf', name: i + '.pdf', size: 1 }));
  const logs = new Map(), removed = [], jobs = [], progress = [], started = [];
  let acknowledged = false, batch, close;
  function element() { return { style: {}, appendChild() {}, setAttribute() {}, remove() {} }; }
  const document = { readyState: 'loading', documentElement: { lang: 'tr' }, body: element(), createElement: element, addEventListener() {} };
  const window = { falcon: { platform: 'android' }, FalconNative: {}, FalconShare: {
    pending: () => !acknowledged, peek: () => JSON.stringify(files), ack() { acknowledged = true; },
    read: (path) => Buffer.from(path.slice(-1)).toString('base64'), remove: (path) => removed.push(path)
  } };
  const ctx = vm.createContext({ window, document, console, clearTimeout, atob, setInterval, clearInterval, setTimeout: (callback, delay) => { if (!delay) queueMicrotask(callback); }, localStorage: {
    getItem: (key) => logs.get(key), setItem: (key, value) => logs.set(key, value)
  } });
  vm.runInContext(read('dist/assets/shamcash-falcon.js'), ctx);
  const review = window.FalconShamDekont.createReviewQueue((item, complete) => {
    started.push(item.file.originalName);
    jobs.push({
      save(r) { item.onSaved(r); complete(r.duplicate ? 'duplicate' : 'saved'); },
      defer() { complete('later'); }
    });
  }, (counts, active) => progress.push({ ...counts, active }));
  window.FalconShamDekont.open = (opts) => { batch = opts.items; close = opts.onClose; review(batch); };
  vm.runInContext(read('dist/assets/paylas-falcon.js'), ctx);
  window.FalconPaylas.run();
  assert.strictEqual(batch, undefined);
  window.FalconPaylas._test.reviewItems(files);
  assert.strictEqual(batch.length, 5);
  assert.strictEqual(acknowledged, true);
  assert.deepStrictEqual(started, ['0.pdf']);
  assert.strictEqual(JSON.parse(logs.get('paylas_queue')).length, 5);
  window.FalconShamDekont.read = async (bytes, mime, name, side, step, options) => {
    assert.strictEqual(options.localOnly, true);
    assert.strictEqual(String.fromCharCode(bytes[0]) + '.pdf', name);
    return { doc: {} };
  };
  await batch[0].readResult(await batch[0].loadBytes(), 'application/pdf', '0.pdf');
  let deadline, scanOptions;
  ctx.setTimeout = (fn, ms) => { if (ms === 27000) deadline = fn; };
  window.FalconShamDekont.read = (...args) => { scanOptions = args[5]; return new Promise(() => {}); };
  const stalled = batch[0].readResult(new Uint8Array([1]), 'application/pdf', '0.pdf');
  deadline();
  assert.strictEqual((await stalled).source, 'none');
  assert.strictEqual(scanOptions.stopped, true);
  const manual = await batch[0].readResult(new Uint8Array([1]), 'application/pdf', '0.pdf', Promise.resolve());
  assert.strictEqual(manual.source, 'none');

  jobs[0].save({ id: 1 });
  jobs[1].defer();
  jobs[2].save({ id: 2, duplicate: true });
  jobs[3].save({ id: 3 });
  jobs[4].save({ id: 4 });
  assert.deepStrictEqual(started, files.map((item) => item.name));
  assert.deepStrictEqual(removed, ['/share/0', '/share/2', '/share/3', '/share/4']);
  assert.deepStrictEqual(JSON.parse(logs.get('paylas_queue')).map((item) => item.path), ['/share/1']);
  assert.deepStrictEqual(progress.at(-1), { total: 5, saved: 3, duplicate: 1, later: 1, cancelled: 0, active: false });
  window.FalconPaylas._test.reviewItems(files);
  assert.strictEqual(batch.length, 5, 'ertelenen dosya aynı incelemeye geri gelmez');
  close();
  window.FalconPaylas._test.reviewItems(files);
  assert.deepStrictEqual(Array.from(batch, (item) => item.file.originalName), ['1.pdf']);
  assert.strictEqual(started.at(-1), '1.pdf');
});

test('Telefonda dekont okuma (1.83.2): Sham Cash bölge OCR\'ı telefonda da, Tesseract.js telefona kopyalanır, tutar yoksa geç okuma beklenir', () => {
  const sc = read('dist/assets/shamcash-falcon.js');
  assert.ok(/function ocrAvailable\(\) \{ return isDesk\(\) \? [^:]+: typeof Worker !== 'undefined'/.test(sc), 'telefonda bölge OCR');
  assert.ok(sc.includes("langPath: isDesk() ? 'falcon://app/ocr' : B + 'ocr'"), 'telefonda dil verisi assets/ocr');
  assert.ok(sc.includes('if (amountNum((res.doc || {}).amount) || !res.late) return res;'), 'geç okuma beklenir');
  const ty = read('araclar/telefon-yayinla.js');
  for (const f of ['ocr/tesseract.min.js', 'ocr/worker.min.js']) { assert.ok(ty.includes("'" + f + "'"), f); assert.ok(fs.existsSync(path.join(__dirname, '..', 'dist', 'assets', f)), f); }
  const py = read('dist/assets/paylas-falcon.js');
  assert.ok(py.includes('localOnly: true') && py.includes("reject(new Error('read'))"), 'paylaşılan dosya çevrimdışı okunur; eksik kopya reddedilir');
});

test('Derin genel arama (1.84.0): dekont metni, eş anlamlılar, ekler, yazım hatası, sayı / tarih; iki bundle yamalı', () => {
  const D = require(path.join(__dirname, '..', 'dist', 'assets', 'arama-falcon.js'));
  assert.ok(/^1\.(8[4-9]|9\d)\./.test(D.version), D.version);
  const html = read('dist/index.html');
  assert.ok(html.indexOf('assets/sozluk-falcon.js') < html.indexOf('assets/arama-falcon.js') && html.indexOf('assets/arama-falcon.js') < html.indexOf('type="module"'), 'eklenti sözlükten sonra, modülden önce');
  const bundle = fs.readdirSync(path.join(__dirname, '..', 'dist', 'assets')).find((f) => /^index-.*\.js$/.test(f));
  const js = read('dist/assets/' + bundle);
  assert.ok(js.includes('window.FalconDeepSearch.sources(FX)') && js.includes('DS.matcher(q,FX,data)') && js.includes('DS.sub(src.sub(h.r,ctx),h)') && js.includes('DS.info(M)'), 'masaüstü bundle yamalı');
  assert.ok(read('araclar/telefon-hazirla.sh').includes('patch-ui-184.py') && read('araclar/telefon-yayinla.js').includes("'arama-falcon.js'"), 'telefon');
  const FX = { SRC: [{ nav: 'cash', sql: '', text: (r) => [r.description, r.category, String(r.amount), r.date].join(' '), title: (r) => r.description || r.category, sub: (r) => r.date, find: (r) => r.description }], money: (a) => String(a), dmy: (d) => d, pathOf: (x) => '/' + x };
  const src = D.sources(FX);
  assert.strictEqual(FX.pathOf('invoices'), '/invoices');
  assert.ok(src.some((s) => /FROM invoices/.test(s.sql)) && src.some((s) => /FROM customers/.test(s.sql)) && /sc_doc|t\.\*/.test(src[0].sql), 'kaynaklar');
  const cash = src[0];
  const rows = [
    { id: 1, description: 'Ocak kirası', category: 'rent', amount: 500, date: '2026-01-05' },
    { id: 2, description: '', category: 'other', amount: 120, date: '2026-11-28', sc_doc: JSON.stringify({ from_name: 'مكتب النور', ref: 'ZX4471902', note: 'ثمن المولدة', extra: { BRANCH: 'Halep Merkez' } }), sc_note: 'jeneratör payı' },
    { id: 3, description: 'Personel maaşları', category: 'salary', amount: 1500.5, date: '2026-11-01' },
    { id: 4, description: 'Elektrik faturası', category: 'bill', amount: 30, date: '2026-11-02' },
  ];
  const data = [rows.map((r) => ({ src: cash, r, f: null }))];
  const ids = (q) => { const M = D.matcher(q, FX, data); return data[0].filter((h) => M(h, cash, {}) > 0).map((h) => h.r.id); };
  const cases = { kira: 1, rent: 1, 'إيجار': 1, kiraları: 1, ZX4471902: 2, halep: 2, 'المولدة': 2, generator: 2, salary: 3, 'maaşı': 3, elektirk: 4, 'كهرباء': 4, '1.500,50': 3, '28.11.2026': 2, faturalar: 4 };
  for (const q of Object.keys(cases)) assert.ok(ids(q).includes(cases[q]), q + ' → ' + JSON.stringify(ids(q)));
  assert.deepStrictEqual(ids('kira'), [1], 'kira başka kayda taşmaz');
  const M = D.matcher('ZX4471902', FX, data); const h = data[0][1]; M(h, cash, {});
  assert.ok(/İşlem no|Dekont|ZX4471902/.test(D.sub('28.11.2026', h)), 'eşleşmenin yeri gösterilir');
  assert.ok(/rent/.test(D.info(D.matcher('kira', FX, data))), 'eş anlamlılar satırı');
  assert.deepStrictEqual(D.stems('kiralari'), ['kira']);
  assert.ok(D.stems('kitabi').includes('kitap'));
});

test('kalibrasyonlar kalabalık yapmaz (1.85.0): günde kasa başına tek hareket; listelerde gizli, bakiye aynı', async () => {
  const db = await openDb();
  const acc = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1");
  const s = require('../electron/services').createServices(db);
  db.run("INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?, 'in', 23102.08, '2026-11-01', 'sale', 'Satış')", [acc.id]);
  const bal = () => Math.round(db.get("SELECT COALESCE(SUM(CASE WHEN direction='in' THEN amount ELSE -amount END),0) AS b FROM cash_transactions WHERE account_id=? AND info_only=0", [acc.id]).b * 100) / 100;
  const KAL = "(COALESCE(t.description,'') LIKE '⚖%' AND COALESCE(t.description,'') NOT LIKE '%)')";
  const kals = () => db.all('SELECT t.* FROM cash_transactions t WHERE t.account_id = ? AND ' + KAL, [acc.id]);
  // ilk kalibrasyon: tek hareket
  let r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '23128', description: '⚖️ Kalibrasyon: 23.102,08 → 23.128 USD' });
  assert.strictEqual(r.calibrated.diff, 25.92);
  assert.strictEqual(r.calibrated.merged, false);
  assert.strictEqual(kals().length, 1);
  const first = r.calibrated.tx_id;
  // aynı gün ikinci ve üçüncü: yeni satır YOK, aynı hareket güncellenir (ilk önce → son sonra)
  r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '23100', description: '⚖️ Kalibrasyon: 23.128 → 23.100 USD' });
  assert.strictEqual(r.calibrated.merged, true);
  assert.strictEqual(r.calibrated.tx_id, first);
  let k = kals();
  assert.strictEqual(k.length, 1);
  assert.ok(k[0].direction === 'out' && Math.abs(k[0].amount - 2.08) < 1e-9, JSON.stringify(k[0]));
  assert.strictEqual(k[0].description, '⚖️ Kalibrasyon: 23.102,08 → 23.100 USD');
  assert.strictEqual(bal(), 23100);
  r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '23150.5', description: '⚖️ Kalibrasyon: 23.100 → 23.150,5 USD' });
  assert.strictEqual(kals().length, 1);
  assert.strictEqual(bal(), 23150.5);
  // fark sıfıra dönerse hareket kalkar
  r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '23102,08', description: '⚖️ Kalibrasyon: 23.150,5 → 23.102,08 USD' });
  assert.strictEqual(r.calibrated.tx_id, null);
  assert.strictEqual(kals().length, 0);
  assert.strictEqual(bal(), 23102.08);
  // başka günün kalibrasyonu ile birleşmez; açılış bakiyesi kalibrasyon sayılmaz; açıklamasız kayıt görünür kalır
  db.run("INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?, 'in', 5, '2026-11-02', 'other', '⚖️ Kalibrasyon: 1 → 6 USD')", [acc.id]);
  db.run("INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?, 'in', 7, '2026-10-01', 'other', '⚖️ Açılış bakiyesi (kalibrasyon)')", [acc.id]);
  db.run("INSERT INTO cash_transactions (account_id, direction, amount, date, category) VALUES (?, 'out', 1, '2026-11-03', 'expense')", [acc.id]);
  r = s.call('saveAccount', { id: acc.id, name: 'Sham Cash USD', actual: '23200', description: '⚖️ معايرة: 23.113,08 → 23.200 USD' });
  assert.strictEqual(r.calibrated.merged, false);
  assert.strictEqual(kals().length, 2);
  const shown = db.all('SELECT t.description FROM cash_transactions t WHERE t.account_id = ? AND NOT ' + KAL, [acc.id]).map((x) => x.description);
  assert.deepStrictEqual(shown.sort(), ['Satış', '⚖️ Açılış bakiyesi (kalibrasyon)', null].sort());
  // arayüz: iki bundle yaması + telefon
  const bundle = fs.readdirSync(path.join(__dirname, '..', 'dist', 'assets')).find((f) => /^index-.*\.js$/.test(f));
  const js = read('dist/assets/' + bundle);
  assert.ok(js.includes('falcon-185-kalibrasyon') && js.includes("? = 'kal' OR ? <> '' OR NOT " + KAL) && js.includes('value:`kal`') && js.includes('⚖️ المعايرات') && js.includes('⚖️ Calibrations'));
  assert.ok(js.includes('WHERE NOT ' + KAL + ' ORDER BY t.date DESC, t.id DESC LIMIT 8'));
  const sh = read('araclar/telefon-hazirla.sh');
  assert.ok(sh.includes('patch-srv-185.py') && sh.includes('patch-ui-185.py'));
  assert.ok(read('electron/services.js').includes('falcon-185-kalibrasyon'));
});

test('aktarımda son seçilen kasalar varsayılan (1.86.0)', () => {
  const bundle = fs.readdirSync(path.join(__dirname, '..', 'dist', 'assets')).find((f) => /^index-.*\.js$/.test(f));
  const js = read('dist/assets/' + bundle);
  assert.ok(js.includes('falcon-186-aktarim') && js.includes('FalconTrInit(o,{from_account:') && js.includes('FalconDesk.reviewTransfer(transfer)') && js.includes('FalconTrSave(s)||a(`transfer`,transfer)'));
  assert.ok(/onChange:ev=>\{FalconTrSave\(\{from_account:ev\.target\.value\}\)/.test(js) && /onChange:ev=>\{FalconTrSave\(\{to_account:ev\.target\.value\}\)/.test(js));
  // yardımcıların davranışı: kayıtlı kasa listede yoksa (gizli / silinmiş) eski varsayılan kalır
  const i = js.indexOf('function FalconTrInit'), j = js.indexOf('\n', i);
  const store = {};
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const fns = new Function('localStorage', js.slice(i, j) + ';return {FalconTrInit, FalconTrSave};')(localStorage);
  const list = [{ id: 1 }, { id: 2 }, { id: 5 }];
  assert.deepStrictEqual(fns.FalconTrInit(list, { from_account: 2, to_account: 1 }), { from_account: 2, to_account: 1 });
  fns.FalconTrSave({ from_account: '5' });
  fns.FalconTrSave({ to_account: '2' });
  assert.deepStrictEqual(fns.FalconTrInit(list, { from_account: 2, to_account: 1 }), { from_account: 5, to_account: 2 });
  assert.deepStrictEqual(fns.FalconTrInit([{ id: 1 }, { id: 2 }], { from_account: 2, to_account: 1 }), { from_account: 2, to_account: 2 });
  store.falcon_tr_last = 'bozuk';
  assert.deepStrictEqual(fns.FalconTrInit(list, { from_account: 2, to_account: 1 }), { from_account: 2, to_account: 1 });
  assert.ok(read('araclar/telefon-hazirla.sh').includes('patch-ui-186.py'));
});

test('telefon imza sırrı onarılır ve doğrulanır (1.86.0)', () => {
  const y = read('.github/workflows/release.yml');
  assert.ok(y.includes('set -euo pipefail') && y.includes('node araclar/anahtar-duzelt.js'));
  const os = require('os'); const cp = require('child_process'); const crypto = require('crypto');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'anh-'));
  const run = (txt) => { const f = path.join(d, 'k.pem'); fs.writeFileSync(f, txt); return cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'araclar', 'anahtar-duzelt.js'), f], { encoding: 'utf8' }); };
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
  for (const bad of ['\uFEFF' + pem.replace(/\n/g, '\r\n'), pem.replace(/\n/g, ' '), Buffer.from(pem).toString('base64'), '"' + pem.trim() + '"']) {
    const r = run(bad);
    assert.ok(/EŞLEŞMİYOR/.test(r.stderr) && !r.stderr.includes(pem.split('\n')[1]), 'onarıldı, anahtar yazdırılmadı');
  }
  assert.ok(/AÇIK anahtar/.test(run(crypto.createPublicKey(privateKey).export({ format: 'pem', type: 'spki' })).stderr));
  assert.ok(/okunamadı/.test(run('çöp').stderr));
  fs.rmSync(d, { recursive: true, force: true });
});


test('Sham Cash dekontlu hareketi düzenlemek telefonda kararmaz + kalkan + son hareketlerden düzenleme (1.87.0)', () => {
  const os = require('os'); const cp = require('child_process');
  const bundle = fs.readdirSync(path.join(__dirname, '..', 'dist', 'assets')).find((f) => /^index-.*\.js$/.test(f));
  const desk = read('dist/assets/' + bundle);
  // telefon paketine de uygulanır: yerel adlar dıştaki çeviri / React adlarını gölgelememeli
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p187-'));
  const tel = require('../guncelleme/telefon.json').version;
  require('../electron/update-pack').extractPack(fs.readFileSync(path.join(__dirname, '..', 'guncelleme', 'telefon-' + tel + '.fopk')), d);
  const main = fs.readdirSync(path.join(d, 'assets')).find((f) => /^main-.*\.js$/.test(f));
  const mp = path.join(d, 'assets', main);
  if (!fs.readFileSync(mp, 'utf8').includes('falcon-187-')) {
    const r = cp.spawnSync('python3', [path.join(__dirname, '..', 'araclar', 'patch-ui-187.py'), mp], { encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  }
  const correction = cp.spawnSync('python3', ['araclar/patch-sc-parties.py', mp], { cwd: ROOT, encoding: 'utf8' });
  assert.strictEqual(correction.status, 0, correction.stderr + correction.stdout);
  const phone = fs.readFileSync(mp, 'utf8');
  for (const js of [desk, phone]) {
    assert.ok(js.includes('falcon-187-scdoc') && js.includes('falcon-187-kalkan') && js.includes('falcon-187-sonhareket'));
    const a = js.indexOf('function FalconScDocRows('), b = js.indexOf('function ', a + 10), F = js.slice(a, b);
    const outer = new Set();
    for (const m of F.matchAll(/=([\w$]+)\(\),/g)) outer.add(m[1]);
    for (const m of F.matchAll(/\(0,([\w$]+)\.useState\)/g)) outer.add(m[1]);
    for (const n of outer) assert.ok(!new RegExp('[,{]' + n.replace('$', '\\$') + '=(?!=)').test(F), 'FalconScDocRows içinde ' + n + ' gölgeleniyor');
    assert.ok(/\.render\(\(0,[\w$]+\.jsx\)\([\w$]+\.StrictMode,\{children:\(0,[\w$]+\.jsx\)\([\w$]+,\{children:\(0,[\w$]+\.jsx\)\(FalconEBMake\([\w$]+\),\{children:/.test(js) || /FalconEBMake\([\w$]+\),\{children:\(0,[\w$]+\.jsx\)\([\w$]+,\{\}\)\}\)/.test(js), 'kök kalkanla sarılı');
    assert.strictEqual((js.match(/\.\.\.FalconTxPress\(/g) || []).length, 2, 'liste + tablo');
    assert.ok(/,falconPE=FalconPendEdit\([\w$]+,[\w$]+,[\w$]+\)/.test(js));
  }
  // FalconTxPress: uzun basma / çift tık / sağ tık → Kasa'ya düzenleme isteği
  const i = desk.indexOf('function FalconTxPress('), j = desk.indexOf('function FalconTxRow(');
  const w = { location: { hash: '#/' }, navigator: {}, document: { documentElement: { lang: 'tr' } } };
  const timers = [];
  const P = new Function('window', 'location', 'navigator', 'document', 'setTimeout', 'clearTimeout', desk.slice(i, j) + ';return FalconTxPress;')(
    w, w.location, w.navigator, w.document, (f) => { timers.push(f); return timers.length; }, () => {});
  const h = P(42);
  assert.ok(/basılı tutun/.test(h.title));
  h.onPointerDown({ button: 0, clientX: 5, clientY: 5 });
  timers[0]();
  assert.strictEqual(w.__falconEditTx, 42); assert.strictEqual(w.location.hash, '#/cash'); assert.strictEqual(w.__falconEditBack, true);
  assert.ok(read('araclar/telefon-hazirla.sh').includes('patch-ui-187.py'));
  fs.rmSync(d, { recursive: true, force: true });
});

test('gelen ödeme ↔ açık fatura eşleştirme (1.88.0): öneri, bağlama, silme kuralları', async () => {
  const db = await openDb();
  const s = require('../electron/services').createServices(db);
  const acc = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'USD' ORDER BY id LIMIT 1");
  const accT = db.get("SELECT id FROM cash_accounts WHERE currency_code = 'TRY' ORDER BY id LIMIT 1");
  const inv = (no, total, customer, cur = 'USD') => s.call('saveInvoice', { number: no, date: '2026-11-20', customer, currency: cur, items: [{ name: 'Switch', qty: 1, price: total }], tax_rate: 0 }).id;
  const a = inv('F-1', 250, 'Ahmed Ali'), b = inv('F-2', 400, 'Başka Firma'), c = inv('F-3', 250, 'Üçüncü', 'TRY');
  const sham = (amount, name, ref, dir = 'in', account = acc.id) => s.call('importShamCashReceipt', {
    doc: { ref, kind: 'RECEIVE', from_name: name, to_name: 'Ben', amount: String(amount), currency: 'USD', date: '28/11/2026' },
    direction: dir, account_id: account, amount, date: '2026-11-28', category: 'other', description: '📲 Paylaş' }).id;
  // tutar kalana eşit → aday; ad eşleşmesi önce gelir; para birimi farklı fatura aday değil
  const t1 = sham(250, 'احمد', 'R1');
  let m = s.call('invoiceMatchesForTx', { id: t1 });
  assert.deepStrictEqual(m.list.map((x) => x.number), ['F-1']);
  assert.strictEqual(m.list[0].kind, 'exact');
  // ad eşleşip tutar küçükse kısmi ödeme adayı
  const t2 = sham(100, 'Başka Firma', 'R2');
  m = s.call('invoiceMatchesForTx', { id: t2 });
  assert.deepStrictEqual(m.list.map((x) => [x.number, x.kind]), [['F-2', 'partial']]);
  // çıkış / bağlantısız ad + farklı tutar → aday yok
  assert.strictEqual(s.call('invoiceMatchesForTx', { id: sham(250, 'X', 'R3', 'out') }).list.length, 0);
  assert.strictEqual(s.call('invoiceMatchesForTx', { id: sham(99, 'Kimse', 'R4') }).list.length, 0);
  // bağla: yeni kasa hareketi YAZILMAZ, fatura ödendi, hareket satış + fatura no
  const nTx = () => db.get('SELECT COUNT(*) AS n FROM cash_transactions').n;
  const before = nTx();
  const r = s.call('linkInvoicePayment', { invoice_id: a, tx_id: t1 });
  assert.strictEqual(r.status, 'paid');
  assert.strictEqual(nTx(), before);
  let tx = db.get('SELECT * FROM cash_transactions WHERE id = ?', [t1]);
  assert.ok(tx.category === 'sale' && tx.description.includes('🧾 F-1') && tx.description.includes('📲 Paylaş') && tx.sc_doc, JSON.stringify(tx));
  assert.strictEqual(s.call('invoiceMatchesForTx', { id: t1 }).linked, true);
  assert.throws(() => s.call('linkInvoicePayment', { invoice_id: b, tx_id: t1 }), /ERR_INVOICE_LINKED/);
  assert.throws(() => s.call('linkInvoicePayment', { invoice_id: c, tx_id: t2 }), /ERR_INVALID_CURRENCY/);
  // fatura düzenlenince bağlı hareketin açıklaması korunur
  s.call('saveInvoice', { id: a, number: 'F-1', date: '2026-11-20', customer: 'Ahmed Ali', currency: 'USD', items: [{ name: 'Switch', qty: 1, price: 250 }], tax_rate: 0 });
  assert.ok(db.get('SELECT description FROM cash_transactions WHERE id = ?', [t1]).description.includes('📲 Paylaş'));
  // hareketin tutarı değişince tahsilat da değişir
  s.call('saveCashTx', { id: t1, account_id: acc.id, direction: 'in', amount: 200, date: '2026-11-28', category: 'sale', description: tx.description });
  assert.strictEqual(db.get('SELECT status, paid FROM invoices WHERE id = ?', [a]).status, 'partial');
  // tahsilat silinince hareket KASADA KALIR, fatura yeniden açık
  const pay = db.get('SELECT id FROM invoice_payments WHERE invoice_id = ?', [a]);
  s.call('deleteInvoicePayment', { id: pay.id });
  assert.ok(db.get('SELECT id FROM cash_transactions WHERE id = ?', [t1]));
  assert.strictEqual(db.get('SELECT status FROM invoices WHERE id = ?', [a]).status, 'pending');
  // yeniden bağla, sonra hareketi kasadan sil → tahsilat da kalkar
  s.call('saveCashTx', { id: t1, account_id: acc.id, direction: 'in', amount: 250, date: '2026-11-28', category: 'sale', description: tx.description });
  s.call('linkInvoicePayment', { invoice_id: a, tx_id: t1 });
  s.call('deleteCashTx', { id: t1 });
  assert.strictEqual(db.get('SELECT COUNT(*) AS n FROM invoice_payments WHERE invoice_id = ?', [a]).n, 0);
  assert.strictEqual(db.get('SELECT status FROM invoices WHERE id = ?', [a]).status, 'pending');
  // fatura silinince bağlı hareket kalır; faturanın kendi açtığı tahsilat hareketi silinir (eski davranış)
  s.call('linkInvoicePayment', { invoice_id: b, tx_id: t2 });
  s.call('addInvoicePayment', { invoice_id: b, amount: 50, date: '2026-11-29', account_id: acc.id });
  const own = db.get("SELECT id FROM cash_transactions WHERE related_type = 'invoice'").id;
  s.call('deleteInvoice', { id: b });
  assert.ok(db.get('SELECT id FROM cash_transactions WHERE id = ?', [t2]));
  assert.ok(!db.get('SELECT id FROM cash_transactions WHERE id = ?', [own]));
  void accT;
  assert.ok(read('araclar/telefon-hazirla.sh').includes('patch-srv-188.py'));
});

test('derin arama her yerde + sabit arama kutusu + fatura eşleştirme arayüzü (1.88.0)', () => {
  const D = require(path.join(__dirname, '..', 'dist', 'assets', 'arama-falcon.js'));
  const rows = [{ id: 1, description: 'Kira ödemesi', amount: 500, category: 'rent' },
    { id: 2, description: 'Satış', sc_doc: JSON.stringify({ from_name: 'أحمد علي', note: 'دفعة الفاتورة F-77' }), amount: 250 },
    { id: 3, number: 'F-9', customer_name: 'X', note: 'teslimatta ödenecek kargo', items: JSON.stringify([{ name: 'Switch 24 Port' }]), files_text: 'sozlesme.pdf gizli not' }];
  const ids = (q) => D.rows(rows, q, 't188').map((r) => r.id);
  assert.deepStrictEqual(ids('kira'), [1]); assert.deepStrictEqual(ids('rent'), [1]);
  assert.deepStrictEqual(ids('F-77'), [2]); assert.deepStrictEqual(ids('أحمد'), [2]);
  assert.deepStrictEqual(ids('ödenecek'), [3]); assert.deepStrictEqual(ids('kargo switch'), [3]); assert.deepStrictEqual(ids('gizli'), [3]);
  assert.deepStrictEqual(ids('250'), [2]); assert.strictEqual(D.rows(rows, '', 't'), rows); assert.deepStrictEqual(ids('qqqzz'), []);
  assert.ok(D.placeholder().length > 5);
  // iki bundle: Kasa + Kişiler derin arama, sabit kutu, ilk harfle açılış
  const bundle = fs.readdirSync(path.join(__dirname, '..', 'dist', 'assets')).find((f) => /^index-.*\.js$/.test(f));
  const js = read('dist/assets/' + bundle);
  assert.ok(js.includes('falcon-188-derin') && js.includes('window.FalconDeepSearch.rows(v,o.search,`cash`)') && js.includes('window.FalconDeepSearch.rows(lq,r,`people`)'));
  assert.ok(js.includes('fx-fixsearch') && js.includes('window.__falconSearchInit=e.key') && js.includes('var x=window.__falconSearchInit||``'));
  const sh = read('araclar/telefon-hazirla.sh');
  assert.ok(sh.includes('patch-ui-188.py') && sh.includes('patch-srv-188.py'));
  // fatura eklentisi: listede / müşteri / ürün sekmelerinde derin arama, bağlı tahsilat, kasadaki dekonta bağlama
  const fa = read('dist/assets/fatura-falcon.js');
  assert.ok(fa.includes("DS.rows(rows, dq, 'invoices')") && fa.includes("'customers'") && fa.includes("'products'") && fa.includes('files_text'));
  assert.ok(fa.includes("run('linkInvoicePayment'") && fa.includes('payLinkTag') && fa.includes('confirmUnlink') && fa.includes('ERR_INVOICE_LINKED'));
  // eşleştirme eklentisi: masaüstü + telefon
  const es = read('dist/assets/eslestir-falcon.js');
  assert.ok(es.includes("call('invoiceMatchesForTx'") && es.includes("call('linkInvoicePayment'") && es.includes('invoice_match_no') && es.includes('autoImport'));
  const html = read('dist/index.html');
  assert.ok(html.indexOf('assets/eslestir-falcon.js') > 0 && html.indexOf('assets/eslestir-falcon.js') < html.indexOf('type="module"'));
  assert.ok(read('araclar/telefon-yayinla.js').includes("'eslestir-falcon.js'"));
  // telefonda Kopyala düğmesi numaranın üstüne binmez
  const sc = read('dist/assets/shamcash-falcon.js');
  assert.ok(sc.includes('.sc-row .sc-val{min-width:0;overflow-wrap:anywhere') && sc.includes('.sc-row>.sc-val{grid-column:1/-1;grid-row:2'));
});

test('Sham Cash PDF: transfer tutarı ve yönü İngilizce ve Arapça etiketlerden doğru alınır', () => {
  const vm = require('node:vm');
  const win = { falcon: { platform: 'android' }, addEventListener() {} };
  const ctx = vm.createContext({ window: win, document: { documentElement: { lang: 'tr' }, addEventListener() {}, readyState: 'loading' }, console });
  vm.runInContext(read('dist/assets/shamcash-falcon.js'), ctx);
  const D = win.FalconShamDekont;
  const en = D.parseText('Sham Cash\nTRANSACTION: SEND\nTRANSACTION NUMBER:\n805123456\nTRANSACTION DATE: 2026-12-12 08:04:59\nSENDER NAME: أحمد أمين\nRECIPIENT NAME: سلمى إبراهيم\nTOTAL AMOUNT: 4,011.25 USD\nTRANSFER AMOUNT (USD): 4.000,00\nFEE: 11.25 USD');
  assert.deepStrictEqual([D.kindDir(en.kind), en.ref, en.date, en.time, D.amountNum(en.amount), en.currency, en.to_name, en.extra.FEE],
    ['out', '805123456', '12/12/2026', '08:04:59', 4000, 'USD', 'سلمى إبراهيم', '11.25 USD']);
  const ar = D.parseText('شام كاش\nنوع المعاملة: استلام\nرقم المعاملة: ٨٠٥١٢٣٤٥٧\nتاريخ المعاملة: ١٢/١٢/٢٠٢٦ ١١:٤٢:١٢\nالمرسل: أحمد أمين\n١٬٢٥٠٫٧٥ دولار المبلغ\nالحساب: ٠١٢٣');
  assert.deepStrictEqual([D.kindDir(ar.kind), ar.ref, ar.date, ar.time, D.amountNum(ar.amount), ar.currency, ar.from_name],
    ['in', '805123457', '12/12/2026', '11:42:12', 1250.75, 'USD', 'أحمد أمين']);
  const vote = D._test.resolveAmountReads;
  const reading = (text, style, conf = 92) => ({ text, style, conf });
  assert.equal(vote([reading('5,000 USD', 'plain'), reading('5000 USD', 'blur')]).text, '5,000');
  assert.equal(vote([reading('9,000 USD', 'blur'), reading('9,000 USD', 'blur'), reading('5,000 USD', 'plain')]).text, '');
  assert.equal(vote([reading('9,000 USD', 'blur'), reading('5,000 USD', 'plain')]).conflict, true);
  assert.equal(vote([reading('9,000 USD', 'blur')]).verified, false);
  const pickName = D._test.selectRegionName;
  const candidate = (text, conf) => ({ text, conf });
  assert.equal(pickName(candidate('سامر خليل', 89), candidate('Soler Khol', 40)), 'سامر خليل');
  assert.equal(pickName(candidate('123 456', 80), candidate('Çağrı Öztürk', 96)), 'Çağrı Öztürk');
  assert.equal(pickName(candidate('', 0), candidate('Alice Thompson', 94)), 'Alice Thompson');
  assert.equal(pickName(candidate('123 456', 90), candidate('EEEEEEEX826', 90)), '');
  const damaged = D.parseText('SENDER NAME: EEEEEEEX39]\nSENDER ACCOUNT: EEEEEEEX39]\nRECIPIENT NAME: EEEEEEEX826\nRECIPIENT ACCOUNT: EEEEEEEX826');
  assert.deepStrictEqual([damaged.from_name, damaged.from_account, damaged.to_name, damaged.to_account], ['', '', '', '']);
  const original = D.parseText('SENDER NAME: أحمد أمين علي\nSENDER ACCOUNT: ************1739\nRECIPIENT NAME: سلمى إبراهيم أحمد\nRECIPIENT ACCOUNT: ************0826');
  assert.equal(original.to_name, 'سلمى إبراهيم أحمد');
  assert.equal(original.from_account, '************1739');
  assert.equal(original.to_account, '************0826');
  const malformed = D.parseText('TRANSACTION: RECEIVE\nTRANSACTION DATE: 31/02/2026\nAMOUNT: 300 USD 50 USD\nFEE: 50 USD');
  assert.strictEqual(malformed.date, '');
  assert.strictEqual(malformed.amount, '');
  assert.strictEqual(D.amountNum('-300.00'), null);
  assert.strictEqual(D.amountNum('۳۰۰٫۵۰'), 300.5);
  assert.strictEqual(D.amountNum('4.000'), 4000);
});

test('çevrimdışı önce dekont + arka planda paylaşım + uzayan açıklama kutusu (1.89.0)', () => {
  const vm = require('vm');
  const store = {};
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const win = { falcon: { platform: 'android' }, localStorage: ls, navigator: { userAgent: 'node' }, addEventListener() {}, setTimeout, clearTimeout, setInterval, clearInterval };
  const ctx = vm.createContext(Object.assign(win, { window: win, document: { documentElement: { lang: 'tr' }, addEventListener() {}, createElement: () => ({ style: {} }), head: { appendChild() {} }, getElementById: () => null, querySelector: () => null, readyState: 'complete' }, console }));
  vm.runInContext(read('dist/assets/shamcash-falcon.js'), ctx);
  const D = win.FalconShamDekont;
  assert.strictEqual(D.version, pkg.version);
  const good = { ref: '900111333', amount: '1,250.50', currency: 'USD', date: '28/11/2026', _amountVoted: '1,250.50' };
  // geçmiş yok: görüntü okuması henüz kıyaslanmadı → güvenilmez (önce çevrimiçi); iyi geçmişte kendi denetimi
  assert.strictEqual(D.offTrusted(good), false);
  store.sc_offq = JSON.stringify(Array.from({ length: 3 }, (_, i) => ({ t: i, k: 'g' + i, amount: 1, ref: 1, date: 1, currency: 1 })));
  assert.strictEqual(D.offTrusted(good), true);
  assert.strictEqual(D.offTrusted(Object.assign({}, good, { _amountVoted: undefined })), false);
  assert.strictEqual(D.offTrusted(Object.assign({}, good, { amount: '1234556', _amountVoted: '1234556' })), true); // biçime uyuyor (ayraçsız)
  assert.strictEqual(D.offTrusted(Object.assign({}, good, { amount: '12.500', _amountVoted: '12.500' })), false); // 3 ondalık → şüpheli
  assert.strictEqual(D.offTrusted(Object.assign({}, good, { date: '31/13/2026' })), false);
  assert.strictEqual(D.offTrusted(Object.assign({}, good, { ref: '' })), false);
  assert.strictEqual(D.offTrusted(Object.assign({}, good, { currency: '' })), false);
  assert.strictEqual(D.offTrusted({ ref: '1234567', amount: '75', currency: 'USD', date: '28/11/2026', _text: true }), true); // PDF metin katmanı
  // kıyaslama geçmişi: tutar 4 kez farklı çıktıysa (≥ 3 örnek, < %90) görüntü okuması güvenilmez; metin katmanı yine güvenilir
  store.sc_offq = JSON.stringify([1, 2, 3, 4].map((i) => ({ t: i, k: 'r' + i, amount: 0, ref: 1, date: 1, currency: 1 })));
  assert.strictEqual(D.offQuality().ok, false);
  assert.strictEqual(D.offTrusted(good), false);
  assert.strictEqual(D.offTrusted({ ref: '1234567', amount: '75', currency: 'USD', date: '28/11/2026', _text: true }), true);
  store.sc_offq = JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ t: i, k: 'r' + i, amount: i === 0 ? 0 : 1, ref: 1, date: 1, currency: 1 })));
  assert.strictEqual(D.offQuality().ok, true); // 11/12 > %90
  assert.strictEqual(D.offTrusted(good), true);
  store.sc_off_first = '0'; assert.strictEqual(D.offTrusted(good), false); delete store.sc_off_first;
  const sc = read('dist/assets/shamcash-falcon.js');
  assert.ok(sc.includes('{ offFirst: opts.offFirst !== false }') && sc.includes('if (ai && off) offRecord(ai, off);') && sc.includes('pt._text = true'));
  // paylaşım: kalıcı sıra, ekran gizliyken de çalışır, geç teyit bildirimi
  const py = read('dist/assets/paylas-falcon.js');
  assert.ok(py.includes("var QK = 'paylas_queue'") && py.includes('setInterval(run, 2000)') && !py.includes('if (!document.hidden) run()'));
  assert.ok(py.includes('localOnly: true') && py.includes('onSaved:') && py.includes('S().ack(JSON.stringify(incoming))'));
  // açıklama kutusu: eklenti iki pakette, modülden önce
  const ob = read('dist/assets/otoboy-falcon.js');
  assert.ok(ob.includes('scrollHeight') && ob.includes(".modal textarea"));
  const html = read('dist/index.html');
  assert.ok(html.indexOf('assets/otoboy-falcon.js') > 0 && html.indexOf('assets/otoboy-falcon.js') < html.indexOf('type="module"'));
  assert.ok(read('araclar/telefon-yayinla.js').includes("'otoboy-falcon.js'"));
});

test('kabuk 7 (1.89.1): paylaşım işlenirken ön plan servisi', () => {
  const py = read('dist/assets/paylas-falcon.js');
  assert.ok(py.includes("typeof S().busy !== 'function'") && py.includes("S().busy(true, '')") && py.includes("S().busy(false, '')") && py.includes('readProgress(-1)'));
  const j = (f) => read('araclar/kabuk7/java/com/falcon/ofis/' + f);
  assert.ok(j('FalconShare.java').includes('public int level() { return 7; }') && j('FalconShare.java').includes('public boolean busy(boolean on, String text)'));
  assert.ok(j('FalconWork.java').includes('FOREGROUND_SERVICE_TYPE_DATA_SYNC') && j('FalconWork.java').includes('onTaskRemoved'));
  assert.ok(j('ShareActivity.java').includes('FalconWork.start(this'));
  const sh = read('araclar/kabuk7/build-apk.sh');
  assert.ok(sh.includes('FOREGROUND_SERVICE_DATA_SYNC') && sh.includes('foregroundServiceType="dataSync"') && sh.includes('SHELL:I = 0x7') && sh.includes('rm -rf "$W/dec/smali_classes3"'));
});

test('Paylaşım bildirimi: sessiz açılış, iptal, yeni paylaşım ve elle inceleme', async () => {
  const make = n => ({ path: '/' + n, name: n + '.pdf', size: 1, mime: 'application/pdf', at: n });
  const storage = new Map([['paylas_queue', JSON.stringify([make(0)])]]);
  const scans = [], service = [], views = [];
  let pending = [], batch;
  function element() {
    return { style: {}, children: [], setAttribute() {}, appendChild(x) { this.children.push(x); }, remove() { this.removed = true; } };
  }
  const document = { readyState: 'loading', documentElement: { lang: 'tr' }, body: { appendChild(x) { views.push(x); } }, createElement: element, addEventListener() {} };
  const window = { FalconNative: {}, FalconShare: {
    pending: () => pending.length, peek: () => JSON.stringify(pending), ack() { pending = []; },
    recover: () => JSON.stringify([make(1)]), read: () => 'YQ==', busy: on => service.push(on)
  }, FalconShamDekont: {
    open(opts) { batch = opts.items; },
    read(bytes, mime, name, side, step, options) {
      scans.push({ name, options });
      return ['2.pdf', '6.pdf'].includes(name) ? new Promise(() => {}) : Promise.resolve({ source: 'offline', doc: { ref: name }, preview: {} });
    }
  } };
  require('node:vm').runInNewContext(read('dist/assets/paylas-falcon.js'), {
    window, document, console, atob, setTimeout() {}, clearTimeout, setInterval, clearInterval, localStorage: {
      getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)
    }
  });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const share = window.FalconPaylas;
  share.run();
  await tick();
  assert.equal(views.length, 0);
  assert.equal(scans.length, 0);
  pending = [make(2), make(3)];
  share.run();
  await tick();
  assert.match(views[0].children[0].children[0].textContent, /1[/]2/);
  assert.match(views[0].children[2].textContent, /Geçen \d+ sn · Tahmini kalan \d+ sn/);
  views[0].children[0].children[1].onclick();
  await tick();
  share.run();
  await tick();
  assert.equal(scans[0].options.stopped, true);
  assert.equal(scans.length, 1);
  assert.equal(views.length, 1);
  assert.ok(views[0].removed);
  assert.equal(service.at(-1), false);
  assert.equal(share._test.qGet().length, 2);
  pending = [make(6), make(7), make(8)];
  share.run();
  await tick();
  const rows = views.at(-1).children[1].children;
  rows[1].children[1].onclick();
  rows[0].children[1].onclick();
  await tick();
  assert.equal(scans[1].options.stopped, true);
  assert.deepEqual(scans.map(x => x.name), ['2.pdf', '6.pdf', '8.pdf']);

  pending = [make(4), make(5)];
  share.run();
  await tick();
  assert.deepEqual(scans.map(x => x.name), ['2.pdf', '6.pdf', '8.pdf', '4.pdf', '5.pdf']);
  assert.equal(batch, undefined);
  views.at(-1).children[1].onclick();
  assert.equal(batch.length, 2);
  assert.deepEqual(Array.from(batch, x => x.file.originalName), ['4.pdf', '5.pdf']);
  assert.equal(batch[0].result.doc.ref, '4.pdf');
  assert.equal(batch[0].result.preview, null);
});

test('Bekleyen PDF yönetimi: kalıcı iptal, yeniden açılış ve eski okumayı beklemeyen yeni paylaşım', async () => {
  const make = n => ({ path: '/' + n, name: n + '.pdf', size: 1, mime: 'application/pdf', at: n });
  const storage = new Map([['paylas_queue', JSON.stringify([make(1), make(2)])]]);
  let incoming = [], recovered = [make(1), make(2)], views = [], batches = [], scans = [];
  function element() {
    return { style: {}, children: [], setAttribute() {}, appendChild(x) { this.children.push(x); }, remove() { this.removed = true; }, addEventListener() {},
      set innerHTML(_) { this.children = []; } };
  }
  function boot() {
    const document = { readyState: 'loading', documentElement: { lang: 'tr' }, body: { appendChild(x) { views.push(x); } }, createElement: element, addEventListener() {}, removeEventListener() {} };
    const window = { confirm: () => true, FalconNative: {}, FalconShare: {
      pending: () => incoming.length, peek: () => JSON.stringify(incoming), ack() { incoming = []; },
      recover: () => JSON.stringify(recovered), remove: () => false, read: () => 'YQ==', busy() {}
    }, FalconShamDekont: {
      open(opts) { batches.push(opts); },
      read(bytes, mime, name) { scans.push(name); return name === '3.pdf' ? new Promise(() => {}) : Promise.resolve({ source: 'offline', doc: {} }); }
    } };
    require('node:vm').runInNewContext(read('dist/assets/paylas-falcon.js'), { window, document, console, atob, setTimeout() {}, clearTimeout, setInterval, clearInterval,
      localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } });
    return window.FalconPaylas;
  }
  const tick = () => new Promise(resolve => setImmediate(resolve));
  let share = boot(); share.run(); await tick();
  assert.equal(views.length, 0, 'eski dosyalar açılışta sessiz');
  share.openPending();
  const dialog = views.at(-1), list = dialog.children[0].children[1];
  assert.equal(list.children[2].children[0].textContent, '2.pdf', 'yeniden eskiye sıra');
  list.children[2].children[2].children[1].onclick();
  assert.deepEqual(Array.from(share._test.qGet(), x => x.name), ['1.pdf']);
  dialog.children[0].children[0].children[1].onclick();
  views = []; share = boot(); share.run(); await tick();
  assert.deepEqual(Array.from(share._test.qGet(), x => x.name), ['1.pdf'], 'native remove başarısız olsa bile recover geri getirmez');
  incoming = [make(3)]; share.run(); await tick();
  incoming = [make(4)]; share.run(); await tick();
  assert.deepEqual(scans, ['3.pdf', '4.pdf'], 'takılmış eski okuma yeni paylaşımı durdurmaz');
  views.at(-1).children[1].onclick();
  assert.deepEqual(Array.from(batches.at(-1).items, x => x.file.originalName), ['4.pdf']);
  assert.equal(batches.at(-1).items[0].onCancel(), true);
  batches.at(-1).onClose();
  share.openPending();
  const list2 = views.at(-1).children[0].children[1];
  list2.children[1].onclick();
  assert.equal(share._test.qGet().length, 0);
  recovered = [1,2,3,4].map(make);
  share = boot(); share.run(); await tick();
  assert.equal(share._test.qGet().length, 0, 'toplu ve tekli iptal yeniden başlatmada kalıcı');
});

test('Fatura birleştirme müşteri adlarını, kaynak dillerini ve para birimlerini korur', async () => {
  const vm = require('node:vm');
  const window = { falcon: { settings: { get: async () => null, set: async () => {} } } };
  vm.runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} }, console, setTimeout, clearTimeout });
  const { mergeInvoiceDraft, applyMergedRates, translateNames } = window.FalconFatura;
  const sources = [
    { customer: 'Ada', currency: 'USD', items: [{ name: 'شبكة', qty: 2, price: 20, vat: 18 }], discount: 4 },
    { customer: 'Bora', currency: 'TRY', items: [{ name: 'Fiber optik', qty: 1, price: 500 }], tax_rate: 20, discount: 50 },
    { customer: 'Ada', currency: 'USD', items: [{ name: 'Server', qty: 3, price: 5, vat: 18 }], vatOn: false }
  ];
  const pending = mergeInvoiceDraft(sources, 'USD', {});
  assert.strictEqual(pending.items[1].price, '');
  assert.strictEqual(pending.discount, 4);
  const afterRate = applyMergedRates(pending, [pending.items[1]], { TRY: { k: 0.02, date: '2026-12-12', kind: 'archive' } });
  assert.strictEqual(afterRate.items[1].price, 10);
  assert.strictEqual(afterRate.discount, 5);
  assert.strictEqual(pending.items[1].price, '');
  const draft = mergeInvoiceDraft(sources, 'USD', { TRY: 0.02 });
  assert.strictEqual(draft.customer, 'Ada / Bora');
  assert.strictEqual(draft.discount, 5);
  assert.deepStrictEqual(Array.from(draft.items, (row) => [row.name, row.price, row.vat]),
    [['شبكة', 20, 18], ['Fiber optik', 10, 20], ['Server', 5, 0]]);
  assert.strictEqual(draft.items[1].fx.p, 500);
  assert.strictEqual(sources[1].items[0].price, 500);
  const restored = Object.assign({}, draft, JSON.parse(JSON.stringify(afterRate)));
  const rerated = applyMergedRates(restored, [restored.items[1]], { TRY: { k: 0.03 } });
  assert.strictEqual(rerated.items[1].price, 15);
  assert.strictEqual(rerated.discount, 5.5);
  const mixed = mergeInvoiceDraft([{ currency: 'TRY', discount: 30, items: [
    { name: 'A', qty: 1, price: 100 }, { name: 'B', qty: 1, price: 200 }
  ] }, { currency: 'SYP', items: [{ name: 'C', qty: 1, price: 10000 }] }], 'USD');
  Object.assign(mixed, applyMergedRates(mixed, [mixed.items[0]], { TRY: { k: 0.02 } }));
  assert.deepStrictEqual(Array.from(mixed.items, (row) => row.price), [2, '', '']);
  assert.strictEqual(mixed.discount, 0.2);
  Object.assign(mixed, applyMergedRates(mixed, mixed.items, { TRY: { k: 0.025 }, SYP: { k: 0.0001 } }));
  assert.deepStrictEqual(Array.from(mixed.items, (row) => row.price), [2.5, 5, 1]);
  assert.strictEqual(mixed.discount, 0.75);
  const sameCurrencyAppend = mergeInvoiceDraft([mixed], 'USD');
  assert.strictEqual(sameCurrencyAppend.items[1].x._invoice_merge_source, mixed.items[1].x._invoice_merge_source);
  assert.strictEqual(sameCurrencyAppend.discount, mixed.discount);
  window.FalconSozluk = require('../dist/assets/sozluk-falcon.js');
  const technical = ['FortiGate FG-50G 1 Yıllık UTM Lisansı', 'Ruijie RG-RAP2260 Wi-Fi 6 Kurumsal Erişim Noktası',
    '10 Gbps Simetrik Metro Ethernet İnternet Hizmeti', 'HPE 10G SFP+ Optik Modül'];
  window.FalconFaturaPdf = { translate: () => { throw Error('Technical names should use the glossary'); } };
  const en = await translateNames(technical, 'en', null, true);
  assert.deepStrictEqual(technical.map(x => en.map[x]), [
    'FortiGate FG-50G 1-Year UTM License', 'Ruijie RG-RAP2260 Wi-Fi 6 Enterprise Access Point',
    '10 Gbps Symmetric Metro Ethernet Internet Service', 'HPE 10G SFP+ Optical Transceiver'
  ]);
  const ar = await translateNames(technical, 'ar', null, true);
  ['FortiGate FG-50G', 'RG-RAP2260 Wi-Fi 6', '10 Gbps', 'HPE 10G SFP+'].forEach((value, i) =>
    assert.ok(ar.map[technical[i]].includes(value)));
  delete window.FalconFaturaPdf;
  const translated = await translateNames(['Fiber Optic Patch Cord'], 'tr', null, true);
  assert.match(translated.map['Fiber Optic Patch Cord'], /fiber optik/i);
});

test('Tarihli tahsilat özgün dövizi, sabit kuru ve fatura bakiyesini birlikte saklar', async () => {
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const invoice = api.call('saveInvoice', { customer: 'Test', date: '2026-01-01', currency: 'SYP',
    items: [{ name: 'Test', qty: 1, price: 24000 }] });
  const usdCash = db.run("INSERT INTO cash_accounts (name, currency_code) VALUES ('Test USD','USD')").lastInsertRowid;
  const fxA = { date: '2026-01-01', rates: { SYP: 120, TRY: 40 }, kind: 'archive', source: 'sp-today.com' };
  const fxB = { date: '2026-01-02', rates: { SYP: 150, TRY: 40 }, kind: 'manual' };
  const a = api.call('addInvoicePayment', { invoice_id: invoice.id, payment_currency: 'USD', date: fxA.date, amount: 100, account_id: usdCash, fx: fxA });
  const b = api.call('addInvoicePayment', { invoice_id: invoice.id, payment_currency: 'USD', date: fxB.date, amount: 50, no_cash: true, fx: fxB });
  const rows = db.all('SELECT * FROM invoice_payments WHERE invoice_id = ? ORDER BY date', [invoice.id]);
  assert.deepEqual(rows.map(r => r.amount), [12000, 7500]);
  assert.equal(db.get('SELECT amount FROM cash_transactions WHERE id=?', [rows[0].cash_transaction_id]).amount, 100);
  assert.deepEqual(JSON.parse(rows[0].fx), { ...fxA, rates: { USD: 1, TRY: 40, SYP: 120 }, currency: 'USD', amount: 100 });
  assert.equal(JSON.parse(rows[1].fx).rates.SYP, 150);
  assert.deepEqual(db.get('SELECT paid,status FROM invoices WHERE id=?', [invoice.id]), { paid: 19500, status: 'partial' });
  assert.throws(() => api.call('addInvoicePayment', { invoice_id: invoice.id, payment_currency: 'USD', amount: 100, no_cash: true, fx: fxB }), /ERR_INVOICE_OVERPAY/);
  assert.equal(db.all('SELECT id FROM invoice_payments').length, 2);
  api.call('deleteInvoicePayment', { id: b.id });
  assert.equal(db.get('SELECT paid FROM invoices WHERE id=?', [invoice.id]).paid, 12000);
  api.call('deleteInvoicePayment', { id: a.id });
  assert.equal(db.get('SELECT paid FROM invoices WHERE id=?', [invoice.id]).paid, 0);
});

test('Asistan açık tarih ve Türkçe binlik biçimiyle SYP/USD hesabını yerelde yapar', async () => {
  const vm = require('node:vm');
  const calls = [];
  const window = { falcon: { settings: { get: async (key) => {
    calls.push(key);
    return JSON.stringify({ date: '2026-11-15', rates: { USD: 1, SYP: 150 }, kind: 'manual' });
  } } } };
  vm.runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {}, documentElement: { lang: 'tr' } },
    navigator: { onLine: false }, setTimeout, clearTimeout });
  const { parseExchangeQuestion, answerExchangeQuestion } = window.FalconFatura;
  const prompt = '15 kasım da +9.620.000,00 SYP kaç dolar yapıyor';
  const request = parseExchangeQuestion(prompt, '2026-12-15');
  assert.equal(request.amount, 9620000);
  assert.equal(request.date, '2026-11-15');
  assert.equal(request.from, 'SYP');
  assert.equal(request.to, 'USD');
  const answer = await answerExchangeQuestion(prompt, { today: '2026-12-15' });
  assert.match(answer.text, /64\.133,33/);
  assert.match(answer.text, /15\.11\.2026/);
  assert.deepEqual(calls, ['invoice_rate_day_2026-11-15']);
  assert.equal(await answerExchangeQuestion('Merhaba', { today: '2026-12-15' }), null);
});

test('Kasa kişi filtresi tek ve ortak hareketleri diğer filtrelerle birlikte getirir', async () => {
  const file = fs.readdirSync(path.join(ROOT, 'dist/assets')).find(f => /^index-.*\.js$/.test(f));
  const js = read('dist/assets/' + file);
  const cash = js.slice(js.indexOf('function Fl(){let{t:e,lang:cashLang}'), js.indexOf('FalconE(FalconPayTotals,{rows:v}'));
  assert.ok(cash.includes('value:o.person,onChange:b(`person`)'));
  assert.ok(cash.includes('cashPersonOptions(cashPeople,cashLang)'));
  // Arayüzdeki sorguyu gerçek parametre sırasıyla çalıştır.
  const start = cash.indexOf('B(`SELECT t.*');
  const end = cash.indexOf(',[o,g.join(', start);
  assert.ok(start > 0 && end > start);
  const query = new Function('B', 'o', 'g', 'window', 'return ' + cash.slice(start, end));
  const db = await openDb();
  try {
    db.run("INSERT INTO people(id,name) VALUES (2,'Ali'),(12,'Ali')");
    db.run(`INSERT INTO cash_transactions(id,account_id,direction,person_id,people_ids,date,amount,category) VALUES
        (1,1,'in',2,NULL,'2026-01-01',10,'sale'),(2,2,'out',12,'[12,2]','2026-01-01',20,'sale'),
        (3,1,'in',12,'[12]','2026-01-01',30,'other'),(4,1,'out',NULL,'bad','2026-01-01',40,'other')`);
    const ids = (filters = {}) => {
      const o = { account:'', direction:'', category:'', person:'2', from:'', to:'', search:'', ...filters };
      return query((sql, args) => db.all(sql,args), o, o.category ? [o.category] : [], {}).map(t => t.id);
    };
    assert.deepStrictEqual(ids(), [2,1]);
    assert.deepStrictEqual(ids({direction:'out', category:'sale'}), [2]);
    assert.deepStrictEqual(ids({account:'1'}), [1]);
    assert.deepStrictEqual(ids({from:'2026-01-02'}), []);
    assert.deepStrictEqual(ids({person:'12'}), [3,2]);
    assert.deepStrictEqual(ids({person:''}), [4,3,2,1]);
    db.run("WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<1000) INSERT INTO cash_transactions(account_id,direction,person_id,date,amount) SELECT 1,'in',2,'2026-01-01',1 FROM n");
    assert.strictEqual(ids().length, 1002);
  } finally {
    db.db.close();
  }
});

test('Kasa filtre ayarları kalibrasyonu başlangıçta gizler ve özel filtre kişiyi korur', () => {
  const file = fs.readdirSync(path.join(ROOT, 'dist/assets')).find(f => /^index-.*\.js$/.test(f));
  const js = read('dist/assets/' + file);
  const menu = js.slice(js.indexOf('const cashMenuKey ='), js.indexOf('function FalconCashMenuSettings'));
  let saved = null;
  const {readCashMenu, cashDirections, cashMenuChoices, cashFilterChange} = new Function('localStorage',
    menu + 'return {readCashMenu,cashDirections,cashMenuChoices,cashFilterChange}')({getItem:()=>saved});
  const base = cashDirections(key=>key, 'tr');
  const categories = [{key:'rent'}];
  assert.ok(!cashMenuChoices(base,readCashMenu(),categories).some(x=>x.value==='kal'));
  const item = {value:'custom:1',label:'Kira',direction:'out',category:'rent'};
  saved = JSON.stringify({hidden:['in'],custom:[item]});
  const choices = cashMenuChoices(base,readCashMenu(),categories);
  assert.ok(choices.some(x=>x.value==='kal') && !choices.some(x=>x.value==='in'));
  assert.ok(!cashMenuChoices(base,readCashMenu(),[]).some(x=>x.value===item.value));
  const selected = cashFilterChange({person:'12'},'direction',item.value,choices);
  assert.deepStrictEqual(selected,{person:'12',preset:item.value,category:'rent',direction:'out'});
  assert.deepStrictEqual(cashFilterChange(selected,'direction','',choices),{person:'12',preset:'',category:'',direction:''});
});

test('Asistan dekontu kurla eşleştirir ve aynı dekont iki kez işlenemez', async () => {
  const vm = require('node:vm');
  const window = {};
  vm.runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const invoice = api.call('saveInvoice', { customer: 'إبراهيم محمد', currency: 'SYP', date: '2026-11-15',
    items: [{ name: 'Test', qty: 1, price: 15000 }] });
  const rows = db.all('SELECT * FROM invoices');
  const suggested = window.FalconFatura.receiptRank(rows, 'ابراهيم محمد', '', 40, 'USD', { SYP: 150 })[0];
  assert.equal(suggested.row.id, invoice.id);
  assert.equal(suggested.score, 40);
  assert.equal(suggested.posted, 6000);
  const cash = db.run("INSERT INTO cash_accounts (name,currency_code) VALUES ('Test USD','USD')").lastInsertRowid;
  const input = { invoice_id: invoice.id, payment_currency: 'USD', amount: 40, date: '2026-11-15',
    fx: { date: '2026-11-15', rates: { SYP: 150 } }, account_id: cash, sc: { ref: 'ASY-123' },
    receipt: { relPath: 'belgeler/test-asistan.pdf', originalName: 'test-asistan.pdf' } };
  api.call('addInvoicePayment', { ...input, no_cash: true });
  assert.equal(db.get('SELECT paid FROM invoices WHERE id=?', [invoice.id]).paid, 6000);
  assert.equal(db.get('SELECT COUNT(*) n FROM cash_transactions').n, 0);
  assert.equal(db.get('SELECT file_path FROM invoice_files WHERE invoice_id=?', [invoice.id]).file_path, input.receipt.relPath);
  assert.throws(() => api.call('addInvoicePayment', input), /ERR_SC_DUPLICATE/);
  api.call('addInvoicePayment', { ...input, receipt: null, sc: { ref: 'ASY-456' } });
  assert.equal(db.get('SELECT paid FROM invoices WHERE id=?', [invoice.id]).paid, 12000);
  assert.equal(db.get('SELECT amount FROM cash_transactions WHERE sc_ref=?', ['ASY-456']).amount, 40);
});

test('Kişileri birleştir: takma ad, ortak kasa hareketi, bağlı kayıtlar ve geri alma', async () => {
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const add = (name, phone, note, contacts) => api.call('savePerson', { name, phone, note, contacts }).id;
  const keep = add('Ada Örnek', '111', 'İlk not', { telegram: true, _d: { telegram: { user: '@first' } } });
  const duplicate = add('أدا التجريبية', '222', 'Sham Cash: ****0123', { whatsapp: true, _d: { telegram: { user: '@second' } } });
  const third = add('Bağımsız kişi');
  const account = db.run("INSERT INTO cash_accounts (name,currency_code) VALUES ('Test','USD')").lastInsertRowid;
  const movement = api.call('saveCashTx', { account_id: account, direction: 'in', amount: 20, date: '2026-11-20',
    people: [{ id: duplicate }, { id: keep }, { id: third }] }).id;
  const task = api.call('saveTask', { title: 'Aranacak', person_id: duplicate }).id;
  const invoice = api.call('saveInvoice', { customer: { name: 'Özgün ad', id: duplicate }, currency: 'USD', date: '2026-11-20',
    items: [{ name: 'Kalem', qty: 1, price: 10 }] }).id;
  db.run('INSERT INTO profit_share_defaults (person_id, percentage) VALUES (?,?)', [keep, 10]);
  db.run('INSERT INTO profit_share_defaults (person_id, percentage) VALUES (?,?)', [duplicate, 15]);

  assert.throws(() => api.call('mergePeople', { keep_id: keep, merge_id: keep }), /ERR_INVALID/);
  api.call('mergePeople', { keep_id: keep, merge_id: duplicate });
  const person = db.get('SELECT * FROM people WHERE id=?', [keep]);
  assert.equal(person.name, 'Ada Örnek');
  assert.equal(person.phone, '111');
  assert.match(person.note, /İlk not[\s\S]+Sham Cash:[\s\S]+222[\s\S]+@second/);
  assert.deepEqual(JSON.parse(person.contacts)._aliases, ['أدا التجريبية']);
  assert.equal(JSON.parse(person.contacts).whatsapp, 1);
  assert.equal(db.get('SELECT id FROM people WHERE id=?', [duplicate]), undefined);
  const tx = db.get('SELECT * FROM cash_transactions WHERE id=?', [movement]);
  assert.deepEqual(JSON.parse(tx.people_ids), [keep, third]);
  assert.equal(tx.person_id, keep);
  assert.equal(tx.amount, 20);
  assert.equal(db.get('SELECT person_id FROM tasks WHERE id=?', [task]).person_id, keep);
  assert.equal(db.get('SELECT person_id FROM invoices WHERE id=?', [invoice]).person_id, keep);
  assert.deepEqual(db.all('SELECT person_id,percentage FROM profit_share_defaults'), [{ person_id: keep, percentage: 25 }]);
  const next = api.call('saveCashTx', { account_id: account, direction: 'in', amount: 8, date: '2026-11-20',
    person: { name: 'ادا التجريبية' } }).id;
  assert.equal(db.get('SELECT person_id FROM cash_transactions WHERE id=?', [next]).person_id, keep);

  const undo = db.get("SELECT id FROM trash_items WHERE action='mergePeople'");
  api.call('restoreTrash', { id: undo.id });
  assert.equal(db.get('SELECT name FROM people WHERE id=?', [duplicate]).name, 'أدا التجريبية');
  assert.equal(db.get('SELECT person_id FROM tasks WHERE id=?', [task]).person_id, duplicate);
  assert.equal(db.get('SELECT person_id FROM cash_transactions WHERE id=?', [movement]).person_id, duplicate);
  assert.deepEqual(db.all('SELECT person_id,percentage FROM profit_share_defaults ORDER BY id'),
    [{ person_id: keep, percentage: 10 }, { person_id: duplicate, percentage: 15 }]);
});

test('Fatura hedef toplamı: indirim, kâr ve KDV kuruşu kayıtta ve PDF’de eşleşir', async () => {
  const vm = require('node:vm');
  const window = {};
  vm.runInNewContext(read('dist/assets/fatura-falcon.js'), { window, document: { addEventListener() {} } });
  const { targetInvoiceTotal, targetAmount, html } = window.FalconFatura;
  assert.equal(targetAmount('9.620.000,83'), 9620000.83);
  assert.equal(targetAmount('9,620,000.83'), 9620000.83);
  assert.equal(targetAmount('١٬٢٥٠٫٧٥'), 1250.75);
  assert.equal(targetAmount(''), null);
  assert.equal(targetAmount('-1'), null);
  const db = await openDb();
  const api = require('../electron/services').createServices(db);
  const cases = [
    { items: [{ name: 'A', qty: 2, price: 4810000.415 }], tax: 0, target: 9000000, c: 'SYP' },
    { items: [{ name: 'A', qty: 1, price: 100 }], tax: 20, target: 100.05, c: 'TRY' },
    { items: [{ name: 'A', qty: 3, price: 20, vat: 20 }, { name: 'B', qty: 2, price: 20, vat: 10 }], tax: 0, perLine: true, target: 200.01, c: 'USD', markup: true, initialDiscount: 6 },
    { items: Array.from({ length: 16 }, (_, i) => ({ name: 'A' + i, qty: 1, price: 20, vat: 20 })), tax: 0, perLine: true, target: 179.85, c: 'USD' }
  ];
  for (const c of cases) {
    const plan = targetInvoiceTotal(c.items, c.initialDiscount || 0, c.tax, c.c, c.perLine, c.target);
    assert.ok(plan);
    assert.equal(Boolean(plan.markup), Boolean(c.markup));
    assert.equal(Math.round((plan.baseTotal + plan.rounding) * 100) / 100, c.target);
    const payload = { customer: 'QA', date: '2026-12-16', currency: c.c, items: plan.items,
      discount: plan.discount, tax_rate: c.tax, template: 'falcon', lang: 'en',
      meta: plan.rounding ? { target_rounding: String(plan.rounding) } : {} };
    const row = db.get('SELECT * FROM invoices WHERE id=?', [api.call('saveInvoice', payload).id]);
    assert.equal(row.total, c.target);
    if (plan.rounding) assert.match(html(row, { company: {} }, true), /Rounding adjustment/);
    if (c.target === 100.05) assert.equal(Math.abs(plan.rounding), 0.01);
    assert.throws(() => api.call('saveInvoice', { ...payload, meta: { target_rounding: '350' } }), /ERR_INVALID_AMOUNT/);
  }
});

test('Internet attachments: scoped rows, due date, payment flag, trash and synchronization', async () => {
  const db = await openDb();
  const service = require('../electron/services').createServices(db);
  const a = service.call('saveInternet', {provider:'Starlink'}).id;
  const b = service.call('saveInternet', {provider:'Other ISP'}).id;
  const attachment = {service_id:a, relPath:'belgeler/invoice.pdf', originalName:'Invoice.pdf', mime:'application/pdf', due_date:'2027-01-10', paid:false};
  const id = service.call('saveInternetFile', attachment).id;
  assert.equal(db.get('SELECT * FROM internet_files WHERE id=?',[id]).service_id,a);
  assert.throws(()=>service.call('saveInternetFile',{...attachment,relPath:'belgeler/../bad.pdf'}));
  assert.throws(()=>service.call('saveInternetFile',{...attachment,relPath:'belgeler/n.pdf',due_date:'2027-02-31'}));
  assert.throws(()=>service.call('saveInternetFile',{service_id:b,id,paid:true}));
  service.call('saveInternetFile',{service_id:a,id,paid:true,due_date:'2027-01-10',note:'Paid separately'});
  assert.equal(db.get('SELECT paid FROM internet_files WHERE id=?',[id]).paid,1);
  assert.equal(db.all('SELECT * FROM internet_payments').length,0);
  assert.throws(()=>service.call('deleteInternetFile',{service_id:b,id}));
  service.call('deleteInternetFile',{service_id:a,id});
  const trash=db.get("SELECT id FROM trash_items WHERE kind='internet_files'");
  assert.ok(trash);service.call('restoreTrash',{id:trash.id});
  assert.ok(db.get('SELECT id FROM internet_files WHERE id=?',[id]));
  service.call('deleteInternet',{id:a});
  assert.equal(db.all('SELECT * FROM internet_files').length,0);
  assert.ok(db.get('SELECT id FROM internet_services WHERE id=?',[b]));
  const serviceTrash=db.get("SELECT id FROM trash_items WHERE kind='internet_services'");
  service.call('restoreTrash',{id:serviceTrash.id});
  assert.ok(db.get('SELECT id FROM internet_files WHERE id=?',[id]));
  assert.equal(require('../electron/sync').FILE_COLUMNS.internet_files,'file_path');
  assert.ok(read('dist/assets/lan-falcon.js').includes("internet_files: 'file_path'"));
});

test('Borç taksiti yerinde düzeltilir ve aynı kasa hareketini korur', async () => {
  const db = await openDb();
  const service = require('../electron/services').createServices(db);
  const debt = service.call('saveDebt', { person: { name: 'Test' }, direction: 'lent', amount: 100, currency: 'USD', date: '2026-01-01', record_cash: false });
  for (const record_cash of [true, false]) {
    const payload = { debt_id: debt.id, date: '2026-01-02', amount: 20, record_cash };
    const { id } = service.call('addDebtPayment', payload);
    const get = () => db.get('SELECT * FROM debt_payments WHERE id=?', [id]);
    const tx = get().cash_transaction_id;
    service.call('editDebtPayment', { ...payload, id, amount: 30, note: 'updated' });
    assert.equal(get().amount, 30);
    assert.equal(get().cash_transaction_id, tx);
    if (tx) assert.equal(db.get('SELECT amount FROM cash_transactions WHERE id=?', [tx]).amount, 30);
    assert.throws(() => service.call('editDebtPayment', { ...payload, id, amount: 150 }), /ERR_PAYMENT_EXCEEDS/);
    assert.equal(get().amount, 30);
  }
});

test('Kasa hareketinden onaylı pay faturaya işlenir ve dekont kopyası saklanır', async () => {
  const db = await openDb();
  const svc = require('../electron/services').createServices(db);
  const account = db.get("SELECT id FROM cash_accounts WHERE currency_code='USD' LIMIT 1").id;
  const invoice = svc.call('saveInvoice', { customer: 'Test', date: '2026-11-20', currency: 'USD', items: [{name:'Ürün',qty:1,price:100}] }).id;
  for (const [direction,allocation,status] of [['in',30,'partial'],['out',70,'paid']]) {
    const tx = svc.call('saveCashTx', {account_id:account,direction,date:'2026-11-21',category:'other',amount:90}).id;
    const payload={invoice_id:invoice,tx_id:tx,confirmed_direction:direction,allocation,copies:[{relPath:'invoices/'+tx+'.pdf',originalName:'Dekont.pdf'}]};
    assert.equal(svc.call('linkInvoicePayment',payload).status,status);
    assert.throws(()=>svc.call('linkInvoicePayment',payload),/ERR_INVOICE_LINKED/);
    assert.equal(db.get('SELECT amount FROM cash_transactions WHERE id=?',[tx]).amount,90);
  }
  assert.equal(db.get('SELECT total FROM invoices WHERE id=?',[invoice]).total,100);
  assert.equal(db.get('SELECT COUNT(*) AS n FROM invoice_files WHERE invoice_id=?',[invoice]).n,2);
});

test('Ana ekrandan borç, taksit, infak ve transfer düzeltme kayıt kimliklerini korur', async () => {
  const db=await openDb(), api=require('../electron/services').createServices(db);
  const date='2026-01-01', next='2026-01-04';
  const find=(kind,id)=>db.get('SELECT * FROM cash_transactions WHERE related_type=? AND related_id=?',[kind,id]);
  const edit=(row,amount)=>api.call('saveCashTx',{id:row.id,amount,date:next,account_id:row.account_id,description:'Düzeltme'});
  const person={name:'Deneme'}, currency='USD';
  const debt=api.call('saveDebt',{person,direction:'lent',amount:100,currency,date}).id;
  api.call('addDebtPayment',{debt_id:debt,amount:30,date});
  const pay=db.get('SELECT * FROM debt_payments WHERE debt_id=?',[debt]);
  edit(find('debt_payment',pay.id),50);
  assert.equal(db.get('SELECT amount FROM debt_payments WHERE id=?',[pay.id]).amount,50);
  const row=find('debt',debt);
  assert.throws(()=>edit(row,40),/ERR_AMOUNT_BELOW_PAID/);
  assert.equal(find('debt',debt).amount,100);
  edit(row,50);
  assert.equal(db.get('SELECT status FROM debts WHERE id=?',[debt]).status,'closed');
  const gift=api.call('saveGift',{person,amount:20,currency,date}).id;
  edit(find('gift',gift),35);
  assert.equal(db.get('SELECT amount FROM gifts WHERE id=?',[gift]).amount,35);
  const to=db.get("SELECT id FROM cash_accounts WHERE currency_code='TRY' LIMIT 1").id;
  api.call('transfer',{from_account:row.account_id,to_account:to,amount_from:5,amount_to:200,date});
  const pair=()=>db.all("SELECT * FROM cash_transactions WHERE related_type='transfer' ORDER BY id");
  edit(pair()[0],6);
  assert.deepEqual(pair().map(t=>[t.amount,t.date]),[[6,next],[200,next]]);
  assert.equal(db.get('SELECT COUNT(*) AS n FROM cash_transactions').n,5);
});

test('Ana ekran tahsilat düzeltmesi kısmi bağlantıyı korur ve fazla ödemeyi geri alır',async()=>{
  const db=await openDb(),api=require('../electron/services').createServices(db);
  const date='2026-01-01',account_id=db.get("SELECT id FROM cash_accounts WHERE currency_code='USD' LIMIT 1").id;
  const invoice_id=api.call('saveInvoice',{customer:'Test',date,currency:'USD',items:[{name:'Test',qty:1,price:100}]}).id;
  const inv=()=>db.get('SELECT paid,status FROM invoices WHERE id=?',[invoice_id]);
  const tx={date,account_id,amount:80,direction:'out'};
  const id=api.call('saveCashTx',tx).id;
  api.call('linkInvoicePayment',{invoice_id,tx_id:id,confirmed_direction:'out',allocation:30});
  api.call('saveCashTx',{...tx,id,amount:45,description:'Not'});
  assert.equal(inv().paid,30);
  assert.throws(()=>api.call('saveCashTx',{...tx,id,amount:25}),/ERR_AMOUNT_BELOW_PAID/);
  api.call('addInvoicePayment',{invoice_id,amount:25,date,account_id});
  const payment=db.get("SELECT * FROM cash_transactions WHERE related_type='invoice'");
  const edit=amount=>api.call('saveCashTx',{id:payment.id,amount,date,account_id});
  edit(70);
  assert.equal(inv().status,'paid');
  assert.throws(()=>edit(71),/ERR_INVOICE_OVERPAY/);
  assert.equal(inv().paid,100);
  edit(40);
  assert.deepEqual(inv(),{paid:70,status:'partial'});
  assert.equal(db.get('SELECT COUNT(*) AS n FROM invoice_payments').n,2);
});

test('Ana ekrandan alış, satış, malzeme, demirbaş, internet, düzenli ödeme ve kâr payı değişiklikleri',async()=>{
  const db=await openDb(),api=require('../electron/services').createServices(db);
  const date='2026-01-04',currency='USD',name='Test';
  const edit=(kind,amount)=>{
    const tx=db.get('SELECT * FROM cash_transactions WHERE related_type=?',[kind]);
    assert.ok(tx,kind);
    api.call('saveCashTx',{id:tx.id,amount,date:'2026-01-07',account_id:tx.account_id});
    assert.equal(db.get('SELECT amount FROM cash_transactions WHERE id=?',[tx.id]).amount,amount);
  };
  const location_id=api.call('saveLocation',{name}).id;
  const product_id=api.call('saveProduct',{name,unit:'pcs'}).id;
  const trade={product_id,location_id,date,quantity:2,unit_price:20,currency};
  api.call('savePurchase',trade);
  edit('purchase',50);
  assert.equal(db.get('SELECT unit_price FROM purchases').unit_price,25);
  api.call('saveSale',{...trade,unit_cost:10,shares:[{person:{name},percentage:25}]});
  edit('sale',60);
  assert.equal(db.get('SELECT profit FROM sales').profit,40);
  const share=db.get('SELECT * FROM sale_profit_shares');
  assert.equal(share.amount,10);
  api.call('payShare',{id:share.id,date});
  edit('profit_share',8);
  assert.equal(db.get('SELECT percentage FROM sale_profit_shares').percentage,20);
  assert.throws(()=>edit('sale',70),/ERR_SHARES_PAID/);
  const material_id=api.call('saveMaterial',{name,unit:'pcs',min_quantity:0,initial_quantity:0}).id;
  api.call('addMaterialMovement',{material_id,direction:'in',quantity:2,unit_price:10,date,currency,record_cash:true});
  edit('material',60);
  assert.equal(db.get('SELECT unit_price FROM material_movements').unit_price,30);
  api.call('saveAsset',{name,purchase_date:date,purchase_price:25,currency,record_cash:true});
  edit('asset',55);
  assert.equal(db.get('SELECT purchase_price FROM fixed_assets').purchase_price,55);
  const service_id=api.call('saveInternet',{provider:name}).id;
  api.call('payInternet',{service_id,date,amount:25,currency});
  edit('internet',45);
  assert.equal(db.get('SELECT amount FROM internet_payments').amount,45);
  const plan_id=api.call('saveRecurringPlan',{kind:'other',title:name,amount:10,currency,next_date:date}).id;
  api.call('saveRecurringPayment',{plan_id,date,amount:10,currency,paid:true,record_cash:true});
  edit('recurring',35);
  assert.equal(db.get('SELECT amount FROM recurring_payments').amount,35);
});

test('Kasasız döviz tahsilatını değiştirmek kuru korur ve para hareketi oluşturmaz',async()=>{
  const db=await openDb(),api=require('../electron/services').createServices(db);
  const date='2026-01-01';
  const invoice_id=api.call('saveInvoice',{customer:'Test',date,currency:'USD',items:[{name:'Test',qty:1,price:100}]}).id;
  const {id}=api.call('addInvoicePayment',{invoice_id,amount:1500,date,no_cash:true,payment_currency:'SYP',fx:{date,rates:{SYP:150}}});
  api.call('editInvoiceOnlyPayment',{invoice_id,id,date:'2026-01-02',amount:3000});
  assert.equal(db.get('SELECT paid FROM invoices').paid,20);
  assert.equal(db.get('SELECT COUNT(*) AS n FROM cash_transactions').n,0);
  assert.equal(JSON.parse(db.get('SELECT fx FROM invoice_payments').fx).date,date);
});

test('Finans merkezi / paylaştırma, kilit, geri alma ve eski görünüm koruması',async()=>{
  const db=await openDb(),api=require('../electron/services').createServices(db);
  const date='2026-01-01',account_id=db.get("SELECT id FROM cash_accounts WHERE currency_code='USD' LIMIT 1").id;
  const draft={customer:'Test',date,currency:'USD',items:[{name:'Test',qty:1,price:100}]};
  const a=api.call('saveInvoice',draft).id,b=api.call('saveInvoice',draft).id;
  const tx={date,account_id,amount:140,direction:'in'};
  const id=api.call('saveCashTx',tx).id;
  const snapshot=()=>JSON.stringify(db.get('SELECT * FROM cash_transactions WHERE id=?',[id]));
  const expected=snapshot();
  const split=n=>api.call('financeSplit',{id,expected,parts:[{invoice_id:a,amount:100},{invoice_id:b,amount:n}]});
  assert.throws(()=>split(41),/OVERPAY/);
  assert.equal(db.all('SELECT * FROM invoice_payments').length,0);
  split(40);assert.throws(()=>split(40));
  assert.equal(db.get('SELECT paid FROM invoices WHERE id=?',[b]).paid,40);
  assert.throws(()=>api.call('saveCashTx',{...tx,id,amount:115}));
  api.call('financeLock',{id,locked:true});
  assert.throws(()=>api.call('deleteCashTx',{id}),/LOCKED/);
  assert.equal(db.get('SELECT paid FROM invoices WHERE id=?',[b]).paid,40);
  api.call('financeLock',{id,locked:false});
  api.call('saveCashTx',{...tx,id,description:'Yeni'});
  const seq=db.get("SELECT max(seq) s FROM local_finance_log WHERE kind='cash_transactions'").s;
  assert.throws(()=>api.call('financeRestore',{seq,expected}),/STALE/);
  api.call('financeRestore',{seq,expected:snapshot()});
  assert.equal(JSON.parse(snapshot()).description,null);
  api.call('saveInvoice',{...draft,id:b,items:[{name:'Test',qty:1,price:110}]});
  const inv=()=>db.get('SELECT * FROM invoices WHERE id=?',[b]);
  api.call('financeRestore',{seq:db.get("SELECT max(seq) s FROM local_finance_log WHERE kind='invoices' AND rid=? AND json_extract(before_json,'$.total')=100",[b]).s,expected:JSON.stringify(inv())});
  assert.equal(inv().total,100);assert.equal(inv().paid,40);
});

test('Transfer preview is read-only and refuses stale balances before updating both accounts', async () => {
  const db=await openDb(), api=require('../electron/services').createServices(db);
  const a=db.run("INSERT INTO cash_accounts(name,currency_code,opening_balance) VALUES ('Test A','USD',100)").lastInsertRowid;
  const b=db.run("INSERT INTO cash_accounts(name,currency_code,opening_balance) VALUES ('Test B','TRY',50)").lastInsertRowid;
  const transfer={from_account:a,to_account:b,amount_from:10,amount_to:400,date:'2026-01-01'};
  const quote=api.call('financeTransferPreview',transfer);
  assert.deepEqual(quote,{before:[100,50],accounts:[{amount:10,balance:90},{amount:400,balance:450}]});
  assert.equal(db.get('SELECT count(*) n FROM cash_transactions').n,0);
  assert.throws(()=>api.call('transfer',{...transfer,expectedBalances:[99,50]}),/STALE_RECORD/);
  const saved=api.call('transfer',{...transfer,expectedBalances:quote.before});
  assert.equal(db.get('SELECT count(*) n FROM cash_transactions WHERE related_id=?',[saved.id]).n,2);
});
