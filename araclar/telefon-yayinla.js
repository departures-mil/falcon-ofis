// Falcon Ofis — telefon güncellemesini GitHub'a yayınlar (depo kökünden):
//   OZEL_ANAHTAR=<ozel-anahtar.pem> node araclar/telefon-yayinla.js <sürüm> <www klasörü> "notlar" [apk dosyası] [minShell]
// www klasörü = APK'daki assets/www (index.html + assets/). Telefon (1.53.1 ve sonrası) önce guncelleme/telefon.json'a bakar,
// Firebase'deki sürüm daha yeniyse onu alır (eski yol yedek olarak çalışır). APK verilirse kabuk seviyesi minShell'den düşük
// telefonlar APK'yı indirip kurar. İmza metinleri programla aynı: "telefon\nsürüm\nsha256", "telefon-apk\nsürüm\nsha256".
const fs = require('fs');
const path = require('path');
const pack = require('../electron/update-pack');

// v1.80: yalnız jsDelivr adresini yazmak için (paket commit'i main'e girdikten sonra):  node araclar/telefon-yayinla.js --cdn <commit>
if (process.argv[2] === '--cdn') {
  const sha = String(process.argv[3] || '');
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('tam commit kimliği gerekli');
  const mp = path.join(__dirname, '..', 'guncelleme', 'telefon.json');
  const mj = JSON.parse(fs.readFileSync(mp, 'utf8'));
  mj.cdn = `https://cdn.jsdelivr.net/gh/departures-mil/falcon-ofis@${sha}/guncelleme/`;
  fs.writeFileSync(mp, JSON.stringify(mj, null, 1));
  console.log('cdn', mj.cdn);
  process.exit(0);
}
// v1.83.1: yalnız eklentileri kopyala + index.html etiketleri (telefon-hazirla.sh sonunda çağırır; APK'ya gömülen www de eksiksiz olsun —
// 1.83.0'da build-apk.sh bu adımdan ÖNCE çalıştığı için APK'nın içindeki www'de paylas-falcon.js yoktu):  node araclar/telefon-yayinla.js --kopya <www>
const KOPYA = process.argv[2] === '--kopya';
const [version, www, notes = '', apkPath, minShell] = KOPYA ? ['', process.argv[3]] : process.argv.slice(2);
if (KOPYA && !www) throw new Error('kullanım: --kopya <www>');
if (!KOPYA && (!version || !www)) throw new Error('kullanım: sürüm www-klasörü "notlar" [apk] [minShell]');
const G = path.join(__dirname, '..', 'guncelleme');

// v1.54: Ayarlar > Kullanım Limitleri kartı telefona da girer (masaüstündeki dist/assets kopyaları kullanılır)
// v1.59: Fatura sekmesi eklentisi de (dist/assets/fatura-falcon.js) telefona girer
// v1.59.1: duyuru-falcon.js (yüzen 🔔 gizli, Ayarlar'da "Bildirimler ve Duyurular" kartı) da masaüstü kopyasından gelir
// v1.60: PDF'den doldur (fatura-pdf.js + pdf.js çevrimdışı okuyucu) ve karekod (qrcode-gen.js)
for (const f of ['kullanim.js', 'kullanim-falcon.js', 'sozluk-falcon.js', 'fatura-falcon.js', 'invoice-qr-falcon.js', 'debt-receipt-falcon.js', 'duyuru-falcon.js', 'ai-models.js', 'fatura-pdf.js', 'qrcode-gen.js', 'pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs', 'pdfjs/LICENSE.txt', 'shamcash-falcon.js', 'note-files-falcon.js', 'internet-files-falcon.js',
  // v1.66: fatura tahsilatı dekont okuyucu (Sham Cash / genel; çevrimdışı OCR ana iş parçacığında: Tesseract çekirdeği + Arapça / İngilizce)
  'dekont-falcon.js', 'ocr/tesseract-core-simd-lstm.wasm.js',
  // v1.83.2: Sham Cash bölge OCR'ı (nokta vuruşlu rakamlar) telefonda da — Tesseract.js + iş parçacığı (önceden yalnız masaüstü)
  'ocr/tesseract.min.js', 'ocr/worker.min.js', 'ocr/LICENSE-tesseract.js.md', 'ocr/ara.traineddata.gz', 'ocr/eng.traineddata.gz', 'ocr/LICENSE-tesseract-core.txt',
  // v1.71: belge (fatura / teklif fotoğrafı) OCR'ı için Türkçe model; faturaya özel dosyalar Wi‑Fi eşitlemesinde de (lan-falcon.js FILE_COLUMNS)
  'ocr/tur.traineddata.gz', 'ocr/LICENSE-tessdata.txt', 'lan.js', 'lan-falcon.js',
  // v1.68: Telegram «Kayıtlı Mesajlar» → Sham Cash dekontu otomatik kayıt (GramJS tarayıcı paketi yalnız açılınca yüklenir)
  'telegram-falcon.js', 'telegram-vendor.js', 'LICENSE-gramjs.txt',
  // v1.70: çevrimdışı yapay zekâ (telefon çalışma zamanı + kart): PP-OCRv5 + Tesseract OCR, NLLB-200 çeviri; paketler GitHub'dan bir kez iner
  'yz-falcon.js', ...fs.readdirSync(path.join(__dirname, '..', 'dist', 'assets', 'yz'), { recursive: true }).filter((f) => !fs.statSync(path.join(__dirname, '..', 'dist', 'assets', 'yz', f)).isDirectory()).map((f) => 'yz/' + f.split(path.sep).join('/')),
  // v1.80: hızlı güncelleme (yama + paralel + çok kaynak + Wi‑Fi)
  'hizli-guncelleme.js',
  // v1.83: «Paylaş → Falcon Ofis» (kabuk 6 ShareActivity + window.FalconShare)
  'paylas-falcon.js',
  // v1.84: derin genel arama (Ctrl K penceresi: her alan, dekont metni, eş anlamlılar, ek / yazım hatası toleransı)
  'arama-falcon.js',
  // v1.88: gelen ödeme ↔ açık fatura eşleştirme («Bu ödeme şu faturaya mı?»)
  'eslestir-falcon.js',
  // v1.89: açılır pencerelerdeki yazı kutuları içeriğe göre uzar (Açıklama kaydırmasız)
  'otoboy-falcon.js',
  'merkez-falcon.js', 'sor-yerel-falcon.js', 'karsilama-falcon.js',
  '../cekirdek/fc-yerel-zeka-ui.js'].map((f) => f.replace(/^\.\.\/cekirdek\//, '../cekirdek/'))) {
  fs.mkdirSync(path.dirname(path.join(www, 'assets', f)), { recursive: true });
  fs.copyFileSync(path.join(__dirname, '..', 'dist', 'assets', f), path.join(www, 'assets', f));
}
{
  const ih = path.join(www, 'index.html');
  let h = fs.readFileSync(ih, 'utf8');
  if (!h.includes('sor-yerel-falcon.js')) {
    h=h.replace('<script type="module"', '<script src="./assets/sor-yerel-falcon.js"></script>\n    <script type="module"');
    fs.writeFileSync(ih,h);
  }
  if (!h.includes('merkez-falcon.js')) {
    h=h.replace('<script type="module"', '<script src="./assets/merkez-falcon.js"></script>\n    <script type="module"');
    fs.writeFileSync(ih,h);
  }
  if (!h.includes('./assets/karsilama-falcon.js')) {
    if (!h.includes('<script type="module"')) throw Error('Telefon uygulaması giriş noktası eksik.');
    h = h.replace('<script type="module"', '<script src="./assets/karsilama-falcon.js"></script>\n    <script type="module"');
    fs.writeFileSync(ih, h);
  }
  // APK ve güncelleme paketi önceki telefon arayüzünden hazırlanabilir. Eski deneme kutusunu temizle.
  const withoutDemo = h.replace(/<div id="falcon-deneme-mesaji"[^>]*>[^<]*<\/div>/g, '');
  if (withoutDemo !== h) {
    h = withoutDemo;
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('kullanim.js')) {
    h = h.replace(/(<script type="module")/, '<script src="./assets/kullanim.js"></script>\n    <script src="./assets/kullanim-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('sozluk-falcon.js')) { h = h.replace(/(\s*<script src="\.\/assets\/fatura-falcon\.js"><\/script>)/, '\n    <script src="./assets/sozluk-falcon.js"></script>$1'); fs.writeFileSync(ih, h); }
  if (!h.includes('otoboy-falcon.js')) { h = h.replace(/(<script type="module")/, '<script src="./assets/otoboy-falcon.js"></script>\n    $1'); fs.writeFileSync(ih, h); } // v1.89
  if (!h.includes('eslestir-falcon.js')) { h = h.replace(/(<script type="module")/, '<script src="./assets/eslestir-falcon.js"></script>\n    $1'); fs.writeFileSync(ih, h); } // v1.88
  if (!h.includes('arama-falcon.js')) { h = h.replace(/(<script type="module")/, '<script src="./assets/arama-falcon.js"></script>\n    $1'); fs.writeFileSync(ih, h); } // v1.84 (sözlükten sonra, modülden önce)
  if (!h.includes('fatura-falcon.js')) {
    h = h.replace(/(<script src="\.\/assets\/kullanim-falcon\.js"><\/script>)/, '$1\n    <script src="./assets/fatura-falcon.js"></script>');
    fs.writeFileSync(ih, h);
  }
  // v1.65: Sham Cash dekontu (telefonda çevrimiçi yapay zekâ ile okur; çevrimdışı okuyucu dosyaları telefona konmaz)
  if (!h.includes('ai-models.js')) {
    h = h.replace(/(<script src="\.\/assets\/fatura-pdf\.js"><\/script>)/, '<script src="./assets/ai-models.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('invoice-qr-falcon.js')) {
    h = h.replace(/(<script type="module")/, '<script src="./assets/invoice-qr-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('debt-receipt-falcon.js')) {
    h = h.replace(/(<script type="module")/, '<script src="./assets/debt-receipt-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('shamcash-falcon.js')) {
    h = h.replace(/(<script type="module")/, '<script src="./assets/shamcash-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('fatura-pdf.js')) {
    h = h.replace(/(<script src="\.\/assets\/fatura-falcon\.js"><\/script>)/, '<script src="./assets/qrcode-gen.js"></script>\n    $1\n    <script src="./assets/fatura-pdf.js"></script>');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('internet-files-falcon.js')) {
    if (!h.includes('<script type="module"')) throw Error('Telefon uygulaması giriş noktası eksik.');
    h = h.replace(/(<script type="module")/, '<script src="./assets/internet-files-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('note-files-falcon.js')) {
    h = h.replace(/(<script type="module")/, '<script src="./assets/note-files-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('paylas-falcon.js')) { // v1.83: Paylaş ile dekont (dekont okuyucusundan sonra)
    h = h.replace(/(<script src="\.\/assets\/shamcash-falcon\.js"><\/script>)/, '$1\n    <script src="./assets/paylas-falcon.js"></script>');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('telegram-falcon.js')) {
    h = h.replace(/(<script src="\.\/assets\/shamcash-falcon\.js"><\/script>)/, '$1\n    <script src="./assets/telegram-falcon.js"></script>');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('wss://*.web.telegram.org')) {
    h = h.replace(/(connect-src 'self')/, "$1 wss://*.web.telegram.org");
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('yz-falcon.js')) { // v1.70: çevrimdışı yapay zekâ (önce çalışma zamanı, sonra arayüz, sonra kart; dekont okuyucusundan önce)
    h = h.replace(/(<script type="module")/, '<script src="./assets/yz/fc-yerel-zeka-web.js"></script>\n    <script src="./cekirdek/fc-yerel-zeka-ui.js"></script>\n    <script src="./assets/yz-falcon.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('fc-ortak-depo-telefon.js')) { // v1.89.3: ortak çevrimdışı paket deposu (kabuk 8 köprüsü) — yerel zekâdan ÖNCE
    h = h.replace('<script src="./assets/yz/fc-yerel-zeka-web.js"></script>', '<script src="./assets/yz/fc-ortak-depo-telefon.js"></script>\n    <script src="./assets/yz/fc-yerel-zeka-web.js"></script>');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('https://fc-depo.invalid')) { // ortak depo parçaları köprüden (shouldInterceptRequest) akar
    h = h.replace(/(connect-src 'self')/, "$1 https://fc-depo.invalid");
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('cdn.jsdelivr.net')) { // telefon paketleri raw.githubusercontent.com + jsDelivr'dan iner
    h = h.replace(/(connect-src 'self')/, "$1 https://raw.githubusercontent.com https://cdn.jsdelivr.net");
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('hizli-guncelleme.js')) { // v1.80: index-*.js __fgD bunu çağırır (modülden önce yüklenmeli)
    h = h.replace(/(<script type="module")/, '<script src="./assets/hizli-guncelleme.js"></script>\n    $1');
    fs.writeFileSync(ih, h);
  }
  if (!h.includes('dekont-falcon.js')) {
    h = h.replace(/(<script src="\.\/assets\/fatura-pdf\.js"><\/script>)/, '$1\n    <script src="./assets/dekont-falcon.js"></script>');
    fs.writeFileSync(ih, h);
  }
}
if (KOPYA) { console.log('eklentiler kopyalandı:', www); process.exit(0); }
const pem = fs.readFileSync(process.env.OZEL_ANAHTAR || '', 'utf8');
const files = pack.listFiles(www).map((r) => ({ path: r, file: path.join(www, r) }));
const gz = pack.createPack(version, files);
const sha256 = pack.sha256(gz);
const sig = pack.sign(pem, 'telefon', version, sha256);
if (!pack.verify('telefon', version, sha256, sig)) throw new Error('anahtar uyuşmuyor');
// v1.80: yamalar (yalnızca değişen kısımlar) — son 5 sürümün paketleri YAMA_TABAN klasöründen (telefon-<sürüm>.fopk;
// yoksa guncelleme/ içindeki önceki paket). Yama tam paketin %70'inden büyükse yayınlanmaz; her yama burada uygulanıp denetlenir.
const olds = [];
const tabanlar = [process.env.YAMA_TABAN, G].filter(Boolean);
for (const d of tabanlar) {
  if (!fs.existsSync(d)) continue;
  for (const f of fs.readdirSync(d)) {
    const mm = /^telefon-(\d+\.\d+\.\d+)\.fopk$/.exec(f);
    if (mm && mm[1] !== version && !olds.some((o) => o.version === mm[1])) olds.push({ version: mm[1], gz: fs.readFileSync(path.join(d, f)) });
  }
}
const yama = require('./telefon-yama').build(version, gz, olds, pem);
for (const f of fs.readdirSync(G)) if (/^telefon-.*\.fopk$|^Falcon-Ofis-.*\.apk$/.test(f)) fs.rmSync(path.join(G, f));
const file = `telefon-${version}.fopk`;
fs.writeFileSync(path.join(G, file), gz);
for (const [n, b] of Object.entries(yama.patchFiles)) fs.writeFileSync(path.join(G, n), b);
const m = { version, notes, size: gz.length, sha256, sig, file, minShell: Number(minShell) || 0, publishedAt: new Date().toISOString(),
  raw: yama.raw, patches: yama.patches, files: yama.files };
console.log('yamalar:', Object.entries(yama.patches).map(([v, p]) => `${v} → ${(p.size / 1048576).toFixed(2)} MB (${p.changed} dosya)`).join(', ') || 'yok', yama.skipped.length ? 'atlanan: ' + JSON.stringify(yama.skipped) : '');
if (apkPath) {
  const apk = fs.readFileSync(apkPath);
  const apkVersion = process.env.APK_VERSION || version; // APK'nın kendi sürümü (ör. 1.53.0) verilebilir
  m.apkFile = `Falcon-Ofis-v${apkVersion}.apk`;
  m.apkVersion = apkVersion;
  m.apkSize = apk.length;
  m.apkSha256 = pack.sha256(apk);
  m.apkSig = pack.sign(pem, 'telefon-apk', apkVersion, m.apkSha256);
  fs.writeFileSync(path.join(G, m.apkFile), apk);
}
fs.writeFileSync(path.join(G, 'telefon.json'), JSON.stringify(m, null, 1));
console.log('hazır telefon', version, gz.length, 'bayt', apkPath ? '+ APK' : '');
