# Falcon Ofis

Ofis / kasa / stok programı. Windows masaüstü (Electron 44, `electron/`) + Android (telefon kabuğunun kaynağı bu depoda YOK).
React kaynağı yok: arayüz derlenmiş `dist/assets/index-*.js/css`; özellikler yama betikleriyle (`araclar/patch-ui-*.py`) ya da
paketin yanındaki düz JS eklentileriyle (`dist/assets/*-falcon.js`) eklenir. Görünüm ortak çekirdeğin tasarım kaynağıdır (Falcon).

## Ortak çekirdek (v1.58.0'dan beri)
- `departures-mil/ortak-cekirdek` gömülü kopya: `cekirdek/electron/` (fc-electron-main, fc-preload, fcd1) + `dist/cekirdek/`
  (fc-core.js, css, yazı tipleri). Commit `cekirdek/VERSION`'da. Çekirdek deposunu buradan değiştirme.
  Yerel düzeltme: `dist/cekirdek/fc-core.js` → kabuk indirmesinde `latest.json` 404 = "güncel" ("falcon-ofis yerel düzeltmesi").
  Yerel düzeltme (1.58.2): Windows takası çekirdeğin `swapAndRelaunch` betiği yerine `electron/takas.js` ile yapılır (main.js
  `swapAndRelaunchSafe`): wscript ile gizli, yollar ortam değişkeninde (Türkçe harf), 15 sn'de kapanmayan program zorla kapatılır,
  günlük `%TEMP%\falcon-guncelleme.log`. Çekirdeğin betiğinde aynı hatalar var (ayrık cmd → siyah pencereler, `%N%` parantez içinde
  artmıyor → sonsuz bekleme, UTF-8 yollar bozuk); ortak-cekirdek oturumunda düzeltilmeli. CI: `node test/win-takas.js` (windows-latest).
- `dist/cekirdek/css/core-falcon.css` = core.css'in `.fc-scope` ile kapsanmış hali (`node araclar/cekirdek-css.js`); Falcon'un kendi
  görünümü değişmez. `tokens.css` Falcon CSS'inden SONRA yüklenir (renk şemaları).
- Yapıştırıcı `dist/assets/fc-falcon.js` (+ `fc-falcon.css`): dil ve tema Falcon'da kalır (React `<html lang>`, FalconFX
  `falcon-theme/zoom`), çekirdek izler; şema seçici Görünüm kartında (falcon varsayılan + yerleşik şemalar; `klasik` YOK — eski görünüm
  zaten falcon); üst çubuk: ✦ (Eşitle'nin önü), çekirdek Güncelle (Wi‑Fi'den sonra), pencere düğmelerine Orta; Ayarlar'da
  Asistan Agent · Otomatik hata raporu · Arşiv · Hakkında kartları, **Admin ile iletişim (`contact-falcon.js`) EN SONDA**;
  ilk açılış rehberi (PIN açılınca, yalnız yeni kullanıcıda; Firebase adımı → e-posta/şifre ile `falcon.sync.connect`; AI adımı →
  `ai_gemini_key`); "neler yeni" (`NEWS`); eski kabuk köprüsü penceresi. Kullanım Limitleri Falcon'un kendi kartı (`kullanim-falcon.js`).
- Ana süreç (`electron/main.js`): `fcMain.install` (Orta/pencere, indirme, ana süreç hataları); `fc:update:*` Falcon'da yeniden
  tanımlı: önce tam yedek (`guncelleme-oncesi-*.falcon`), sonra app.asar takası; kurulum kanalında `veri-konumu.json` yazılır ve kurulum açılır.
  Ana süreç çökmesi `cokme-bekleyen.json` → sonraki açılışta çökme raporu.

## Kurallar (kullanıcı)
- Yazışma dili Türkçe. Arayüz tr / en / ar (Arapça sağdan sola).
- Sürüm semver X.Y.Z, etiket tam `vX.Y.Z`. Tek kaynak `package.json`; ekranda tam sürüm görünür. Her sürümde `fc-falcon.js` `NEWS`
  ve `release-notes.json` (tr/en/ar) güncellenir; `npm test` tutarlılığı denetler.
- **Güncelleme yalnız GitHub Releases** (`latest.json` + FCD1 yama; kanallar `win-app` = app.asar, `win-setup` = NSIS). Firebase yalnız
  canlı kayıtlar içindir: güncelleme ya da paket Firebase'e YÜKLENMEZ (eski "yayın kutusu" ve `guncellemeler/<platform>` kaldırıldı).
- Yayın (onay beklemeden): dalda CI yeşil → main'e fast-forward → `gh api -X POST repos/departures-mil/falcon-ofis/actions/workflows/release.yml/dispatches -f ref=main`
  → `gh api repos/departures-mil/falcon-ofis/releases/latest` ile doğrula. Etiket push'u bu ortamda engelli.
- Kurulum: electron-builder NSIS, kullanıcı başına, tek tık, tr/en/ar (`%LOCALAPPDATA%\Programs`). **Veri kurulum klasörüne yazılmaz**
  (kaldırma o klasörü siler): kurulumlu sürüm `%APPDATA%\Falcon Ofis` ya da `veri-konumu.json`'un gösterdiği eski klasörü kullanır.
  Taşınabilir / eski kurulumlar (exe yanında "Falcon Ofis Veri") olduğu gibi çalışır ve app.asar'ı yerinde günceller.
  `productName`/`name`/`appId` (com.falcon.ofis) DEĞİŞMEZ. Electron ana sürümü değişirse `falconElectron` + `minVersion` ile kurulum zorlanır.
- Eşitleme kuralı: hiçbir kayıt kalıcı silinmez. Wi‑Fi (`electron/lan-db.js`, `dist/assets/lan-db.js` AYNI dosya) ve bulut
  (`electron/sync.js`) uzak silmeyi `local_arsiv`'e yazar (Ayarlar → Arşiv, geri yüklenebilir); çakışmada kaybeden `local_lan_conflicts`.
- ESKİ KANAL KÖPRÜSÜ: 1.51–1.57 `guncelleme/masaustu.json` (raw GitHub), ≤1.50 Firebase `guncellemeler/masaustu` okur; ikisi de ECDSA
  imzalı `.fopk`'yi overlay olarak çalıştırır. Köprü 1.58.0 ile bir kez konuldu (`araclar/kopru.js`, anahtar
  geliştiricinin bilgisayarındaki anahtar klasörü). Eski kabukta yeni sürüm "Yeni kurulum gerekli" der ve
  GitHub sürümünden program dosyalarını yeniler (yazılabilir klasör: app.asar takası; değilse kurulum). Yeni sürümler köprüye konmaz.
- ONARIM ARACI (`onarim/`, iş akışı `onarim.yml`): 1.58.0 overlay'inde takılanlar için tek tık `FalconOfis-Onarim.cmd` (WinForms, tr/en/ar):
  takılı `fc-update-*.cmd`/find pencerelerini kapatır, imzalı köprü paketinin zip'ini "onarim" ön sürümünden indirir (SHA-256),
  `…\guncelleme\1.58.2\` + `aktif.json` (BOM'suz) yazar. Link: releases/download/onarim/FalconOfis-Onarim.zip. Köprü değişirse
  `onarim.ps1` içindeki `$VERSION` de güncellenmeli (build.js denetler).
- 1.58.4: Güncelle sonrası program `--hidden`/`--watchdog` olmadan açılır (`relaunchArgs`); takas.js app.asar taşınamazsa açık kopyaları
  kapatır (`killImage`), olmazsa yerinde kopyalar + `fc /B` doğrular. Claude masaüstü dosya araçlarıyla `app.asar` İÇİ LİSTELENMEZ:
  Electron .asar'ı silinmeye kapalı açık tutar ve takası kilitler.
- Her sürüm, Windows kurulumu, imzalı Android APK ve iki platformun uygulama içi güncelleme paketleri ile yayımlanır.
  `latest.json` dosyasındaki `android` kanalı APK'yı gösterir. Telefonların mevcut `telefon.json` kanalı da yayın işinde güncellenir.
- İmza anahtarları / şifreler depoya girmez.

- 1.63 ÇIKTI AKIŞI: PDF'ler doğrudan kaydedilmez. Fatura: `openPreview` (dil → ürün adları olduğu gibi / çevrilmiş → önizle ve düzelt → PDF);
  diğer dökümler `dist/assets/cikti-falcon.js` (`FalconCikti.open`, ürün/malzeme dökümü `araclar/patch-ui-163.py` ile). Ürün adı çevirisi:
  `FalconFaturaPdf.translate` (Gemini) → olmazsa çevrimdışı `TERMS` sözlüğü; önbellek ayarı `invoice_name_tr`. Sayfa numarası: fatura HTML'indeki
  `<meta name="falcon-pdf-footer">` → main.js `htmlToPdf` footerTemplate. Test: `araclar/cikti-e2e.js`.
- 1.64 FATURA ÇIKTISI: tek dil (başlık altındaki diğer dil satırı yok; SYP simgesi `ل.س` yalnız Arapçada, `symOf`/`curLbl`; tip kodları `codeText`
  — «SATIŞ» da tanınır). «Fatura özeti» kartı yok (damga + QR + barkod `.stbox`). Döviz kuru satırı varsayılan GİZLİ: şablon bayrağı `fx` (göster) / `nf`
  (gizle), yoksa `layout.fx_show`. Önizleme durumu fatura başına `settings.invoice_pv_<no>` (eşitlenir): `ed[dil] = [{o, i, n}]` (orijinal metin + kaçıncı
  geçiş → yeni metin; şablon değişince korunur, ekranda yoksa saklanır), `cur` + `rates` (çıktı para birimi ve kullanılan kur; kayıt değişmez), `fxc`,
  `lang`/`tpl`. Enter düzeltmede kapalı. Test: `araclar/fatura-164-e2e.js`.

- 1.65 SHAM CASH DEKONTU: `dist/assets/shamcash-falcon.js` (`FalconShamDekont.open/read`, masaüstü + telefon). Okuma: Gemini (dosyanın kendisi) + çevrimdışı
  tesseract (`dist/assets/ocr`: tesseract.js 7 + core simd-lstm + eng/ara best_int; dil verisi `falcon://app/ocr/<ad>` — main.js protocol, ACAO *; yalnız masaüstü,
  telefona konmaz). Rakamlar nokta vuruşlu: bölge bulanıklaştırılıp eşiklenir; hesaplarda yalnız son 4 hane okunur ("************" + 4 hane); bilinen adlar
  (benim adlarım + geçmiş sc_name/sc_doc + alıcılar) boşluksuz eşleşirse bilinen yazılış kullanılır. Kayıt `importShamCashReceipt` (`cash_transactions.sc_doc`
  JSON = dekonttaki metin AYNEN; Arapça adlara dokunulmaz; aynı `sc_ref` ikinci kez yazılmaz → `{duplicate:true}`), not `setShamCashNote` (sc_note), dekonttan
  gelen harekette `saveShamCash` yalnız notu değiştirir. Yön: ayar `shamcash_me` {names, accounts(son 4)}. Kasa/kategori hatırlanır: `shamcash_acc_<CUR>`,
  `shamcash_cat_<in|out>`. Masaüstü dekont kutusu `<userData>\Sham Cash Dekontları` (peek → kayıtta take = receipts'e bayt bayt kopya → `İşlendi`); yanında aynı
  adlı .json (doğrulanmış alanlar + direction/me_name/me_account/category/note) ya da yapay zekâ + çevrimdışı birebir aynıysa kendiliğinden kaydedilir.
  Arayüz `araclar/patch-ui-165.py` (Kasa düğmesi, `sc` süzgeci girişleri de kapsar, aramada sc_doc, ayrıntıda dekont + Notum), servis `patch-srv-165.py`
  (migration 30). Test: `araclar/shamcash-e2e.js <dekont.pdf>`.

- 1.65.1 TUTAR SIRALAMASI: Kasa tablosunda TUTAR başlığı (`FalconAmtSortTh`) tıklanınca 0 → büyükten küçüğe → küçükten büyüğe → tarih sırası (bileşen durumu
  `falconSrt`). `FalconSortAmt` işaretli tutarı güncel kurla (`V().rates`, birim/USD) USD'ye çevirerek sıralar; eşitlikte tarih sırası korunur. Yama
  `araclar/patch-ui-1651.py` (masaüstü index + telefon main bundle; telefon-hazirla.sh'ta). Stil satır içi (telefona CSS gerekmez).

- 1.67 SHAM CASH HER YERDE: `FalconScSection` (Kasa formu iki yönde + bağlı kayıtlar, İnfak, düzenli ödeme — `FalconScFor`) içinde `FalconScDocAttach`:
  «📎 Sham Cash dekontu ekle» → `FalconShamDekont.pick({direction})` (files.import receipt = bayt bayt kopya → read → getMe/directionOf; yön yoksa formdaki yön
  + `addMe`; `pickAccount`; `dupOf`) → forma amount/date/direction(yalnız Kasa formu)/account_id/sc_name/sc_account/sc_ref + `sc_doc` (JSON) + `sc_doc_file`.
  Sunucu `saveShamCash` artık girişte de (payee yalnız çıkış) → `attachShamDoc` (sc_doc aynen + file_path, receipts satırı, aynı sc_ref → ERR_SC_DUPLICATE,
  db.tx geri alır). `isShamAccount` (ayar `shamcash_acc_<CUR>` ya da adında sham/شام) → `transfer` tarafları pay_method=shamcash. Kasa otomatiği arayüzde:
  `FalconScPmUp` (yöntem → kasa), `FalconScAccChange` (kasa → yöntem). sc_doc'lu kayıtta form `FalconScDocLocked`. `openOriginal` önce sc_doc.file_path.
  Yamalar `araclar/patch-srv-167.py` (electron/services.js + telefon index) ve `patch-ui-167.py` (iki bundle), telefon-hazirla.sh'ta. Test: `araclar/sham-her-yer-167-e2e.js`
  (örnekler `dekont-ornek/sham-giris.pdf`, `sham-cikis.pdf` — metin katmanlı; testte internetten gelen admin duyurusu gizlenir).

## Test
- `npm test`: `test/app.test.js` (sürüm, çekirdek kopyası, CSP, güncelleme kanalı, paketleme, Wi‑Fi arşiv kuralı sql.js ile, FOPK) +
  `test/electron-smoke.test.js` (gerçek Electron + xvfb, `FALCON_SMOKE=1`: açılış, üst çubuk, Ayarlar sırası; eski 1.57.0 kabuğunda
  overlay ile açılan yeni sürüm → "Yeni kurulum gerekli").
- Ekran görüntüleri: `PLAYWRIGHT_CORE=/opt/npm-tools/node_modules/playwright-core xvfb-run -a -s "-screen 0 1600x1000x24" node araclar/ekran.js <klasör>`.
- Test ortam değişkenleri: `FALCON_TEST_NO_PIN`, `FALCON_TEST_OLD_DATA_CHOICE`, `FALCON_TEST_NO_UPDATE`, `FALCON_TEST_DOCS_DIR`, `FALCON_TEST_UPDATE_DIR`.
- 1.66 FATURA TAHSİLATI (`openPay`, fatura-falcon.js): «Sham Cash (dekont)» / «Elle giriş» (`localStorage.fat_pay_mode`). Sham Cash'te önce `FalconShamDekont.read`
  (1.65 okuyucusu), tutar + işlem no yoksa genel okuyucu `dist/assets/dekont-falcon.js` (`FalconDekont.read`: Gemini `FalconFaturaPdf.gemini` + PDF metni / Tesseract
  OCR ana iş parçacığında, `ocr/tesseract-core-simd-lstm.wasm.js` + ara/eng; telefonda da). `addInvoicePayment` `sc: { ref, name, account, doc }` → hareketin
  sc_ref / sc_doc / pay_method (telefon: `araclar/patch-srv-166.py`); aynı sc_ref ikinci kez → `ERR_SC_DUPLICATE` (arayüz de açıklama / sc_ref ile engeller).
  Dekont `files.saveReceipt` (orijinal PDF / resim; telefonda JPEG) → `addReceipts`. Test: `araclar/tahsilat-166-e2e.js` (örnekler `araclar/dekont-ornek/`).

- 1.67.1 DEKONTTAN DOLDURMA + ONAY (Para Girişi / Çıkışı): `araclar/patch-ui-1671.py` (iki bundle; telefon-hazirla.sh'ta) `FalconScDocAttach` baştan: okuma özeti tablosu
  (`FalconShamDekont.rows/message/conflictText`), farklı alanda Online/Offline seçimi (`choose`), sürükle-bırak (`fromDrop` → files.saveReceipt, bayt bayt), vurgu (`markForm`:
  `.sc-filled` yeşil / `.sc-diff` turuncu), Tür sonradan değişince karşı taraf yeniden (`redirect`, yön dekonttan/formdan geldiyse «benim adım» öğrenilir). Forma yazılanlar
  `formPatch` (amount/date/direction/account_id/sc_*/sc_note/people/kayıtlı alıcı + geçici `sc_doc_info`); kayıt yalnız Kaydet ile. `FalconScApply` ortak; «Fişten oku»
  (`FalconOcrBtn`, `cur` = form değeri) `detect` ile Sham Cash dekontunu tanır (import `receipt`, PDF de). Yön sırası: benim adlarım → dekont türü (`kindDir`: SEND→out,
  RECEIVE→in; formla çelişirse yön değişir + uyarı, ad öğrenilmez) → formdaki yön. `read(…, onStep)`: online + offline paralel, `checks` alan alan (ok/diff/ai/off), `aiDoc`/`offDoc`;
  masaüstü OCR'ı yoksa (telefon) `FalconDekont.ocr` metni → `parseText` (`_partial`: ad/hesap teyitte kullanılmaz). Offline: ISO tarih (2026-11-28 - 12:34:34), tireli GENERATED,
  Arapça adlarda harf kutusu boşluğuyla kelime ayırma (`spacedName`). Test: `araclar/dekont-1671-e2e.js` (Gemini ana süreçte taklit; örnek `dekont-ornek/sham-goruntu.pdf` görüntü tabanlı).

- 1.67.2 DEKONT OKUMA HIZI (`shamcash-falcon.js` + `araclar/patch-ui-1672.py`, iki bundle; telefon-hazirla.sh'ta): Gemini isteği 25 sn (`AI_REQ`), toplam 45 sn (`AI_TOTAL`); 429/5xx → hemen
  sonraki model; düşünme kapalı (`thinkingConfig` thinkingLevel minimal/low → 400'de thinkingBudget 0/128 → ayarsız; çalışan biçim `localStorage.sc_ai_think`), model listesi
  `localStorage.sc_ai_models` (24 sa). `read`: online / offline ayrı izlenir, `onStep('tick', metin)` saniyeli durum; online gelince offline en çok `OFF_GRACE` 4 sn beklenir,
  bitmeyen taraf `res.late` (pick → `late`, file=relPath) → `FalconScApply` `D.late(v,x)` yalnız `sc_doc_info` (+ sc_doc.read_by) günceller, alanlara dokunmaz, farkta toast.
  `skipWait`/`canSkip` («⏭ Beklemeden doldur»), `warm` (form açılınca masaüstü OCR işçileri). Mesajlar `mAiWait`/`mOffWait`. Test: `araclar/dekont-1672-e2e.js`.

- 1.68 TELEGRAM → SHAM CASH DEKONTU: `dist/assets/telegram-falcon.js` (masaüstü + telefon; Ayarlar kartı `.tgf-kart`, Bildirimler kartından sonra) Telegram «Kayıtlı Mesajlar»ı
  izler (açılışta, ekran açıkken dakikada bir, öne gelince, internet gelince + GramJS NewMessage). GramJS tarayıcı paketi `dist/assets/telegram-vendor.js` (telegram@2.26.22,
  esbuild; yalnız oturum varken yüklenir; `LICENSE-gramjs.txt`), WebSocket `wss://*.web.telegram.org` (iki CSP'de). Oturum `localStorage.tg_session` (yalnız bu cihaz, eşitlenmez);
  uygulama anahtarı `localStorage.tg_api` > `guncelleme/telegram.json` {api_id, api_hash} (raw GitHub, `tg_api_remote`) > koddaki sabit. Tetik (1.69.1) `tg_trigger` > `guncelleme/telegram.json` `trigger` (`tg_trigger_remote`) > «ekle»; mesaj tetikle BAŞLAMALI (ya da yalnız tetik), «sisteme ekle» her zaman geçerli, eski kayıtlı «sisteme ekle» yok sayılır;
  altyazıda ya da dekonttan hemen önce 30 dk / hemen sonra 5 dk; arkasındaki yazı Notum). İşlenen mesajlar `tg_done`; başka cihazın «🦅 Falcon Ofis» yanıtı olan tetik atlanır;
  bir haftadan eski tetik işlenmez. Kayıt `FalconShamDekont.autoImport` (shamcash-falcon.js): files.saveReceipt (telefon: `araclar/patch-srv-168.py`) → read, `tg_wait` sn
  (vars. 15) sonra `waiting.skip` (offline hazırsa) → yön benim adlarım > dekont türü > Çıkış(+review) → `saveItem`/importShamCashReceipt, açıklama «📨 Telegram»; tutar yoksa
  ERR_SC_AMOUNT (kayıt yok, dosya saklı). Günlük eşitlenen ayar `telegram_log` [{m,d,tx,dir,amt,cur,ref,src,rv,ok,u,…}]: `rv` kodları gözden geçir listesi; kaydın
  updated_at'i `u`'dan farklıysa (düzenlendi) ya da «✓ Gözden geçirdim» → kalkar; geç gelen okuma farklıysa `latediff`. Telegram'a yanıt + `falcon.notify`.
  Arapça Ayarlar'da Kullanım / Bildirimler kartları bulunamıyordu (başlık metni) → `مزامنة الهاتف والحاسوب` eklendi. Test: `araclar/telegram-168-e2e.js` (Telegram istemcisi taklit).

- 1.69 ÇEVRİMDIŞI YAPAY ZEKÂ (ortak-cekirdek `web/yerel-zeka`, kopya `cekirdek/electron/yerel-zeka/` + `dist/cekirdek/fc-yerel-zeka-ui.js`): ana süreç
  `fc-yerel-zeka-main.install` (main.js), preload `window.fcYerelZeka`, Ayarlar kartı `yerelZekaCard` (Arşiv'den sonra, Hakkında'dan önce; smoke testi sırayı denetler).
  Paketler `<userData>/yerel-zeka` (GitHub `ortak-cekirdek` sürümü `yerel-zeka-v1`): runtime (onnxruntime-node DirectML, transformers.js, tesseract.js,
  node-llama-cpp Vulkan) · ocr (PaddleOCR PP-OCRv5 + Tesseract) · llm (TranslateGemma 12B/4B) · mt (NLLB-200). `FalconDekont.ocr` paket kuruluysa
  `FCYZ.ocr` (yoksa Tesseract); `FalconFaturaPdf.translate` Gemini olmazsa `FCYZ.translate`, o da olmazsa TERMS. Sham Cash'in bölgesel okuyucusu değişmedi.

- 1.70.0 SHAM CASH + YEREL ZEKÂ: `read` offline yolunda `viaYz` (FCYZ.ocr, `quality:'hizli'` = PP-OCRv5 mobil algılama, ~2–10 sn) ve Tesseract bölge okuması (`viaOcr`/`textOcr`)
  paralel; `mergeOff`: yapay zekâ okuması esas, boş alanlar + geçerli `************dddd` hesapları Tesseract'tan. Paket yoksa eski yol aynen.
  Test: `YZ_PAKET=<kurulu yerel-zeka klasörü> … node araclar/dekont-1671-e2e.js` (paket kopyalanır; sham-goruntu.pdf'te farklı alan 2 → 1, teyitli 6 → 7).
- 1.70.0 TELEFON YEREL ZEKÂ: telefon www'sine `assets/yz/` (ortak-cekirdek `web/yerel-zeka/telefon` + fc-ocr/fc-mt), `cekirdek/fc-yerel-zeka-ui.js` ve `assets/yz-falcon.js`
  (Ayarlar'da Telegram kartından sonra «Çevrimdışı yapay zekâ» kartı; yalnız `fcYerelZeka.telefon`) — `telefon-yayinla.js` kopyalar, etiketleri ve CSP (`cdn.jsdelivr.net`) ekler.
  Paketler `ortak-cekirdek` `yerel-zeka-telefon` dalından (PP-OCRv5 mobil + Tesseract ~36 MB, NLLB-200 8 bit ~896 MB), IndexedDB. `FalconDekont.ocr` ve Sham Cash `viaYz` telefonda da çalışır.

- 1.71.0 BELGEDEN DOLDUR (PDF + FOTOĞRAF) + ÜRÜN KAYDI + ÖZEL DOSYALAR: `fatura-pdf.js` `read` dosya türünü baytlardan alır (PDF / JPEG / PNG / WEBP). Resim ve metinsiz (taranmış) PDF:
  Gemini'ye resmin kendisi (`inline_data` image/*), çevrimdışı `FalconDekont.docOcr` (dekont-falcon.js): yerel zekâ kuruluysa PP-OCRv5 kutuları, yoksa Tesseract **tur+eng**
  (`ocr/tur.traineddata.gz` tessdata_best; TSV sözcük kutuları, psm 6) — ön işlem `docCanvas`: izdüşümle eğiklik (≥0,4°), yerel uyarlamalı eşik, tablo çizgisi silme; `docClean`
  ile temiz görüntü önce 'soft', fotoğraf önce 'lat', tutarsızsa öteki. Ayrıştırma `parseBest` = e-Fatura `parseLayout` ile genel `parseGeneric` (TR/EN sütun başlıkları, çok
  sayfa, liste fiyatı + iskonto + net, dikey ortalı / alta taşan açıklamalar, iki para birimli toplamlar, belgedeki kur «doc_fx_rate» / TL karşılığı, teklif no / geçerlilik);
  başlık okunamazsa `gItemsLoose` («15 ADET 700,00 $ 10.500,00 $» kalıbı). `normalize` Model / P/N / S/N'yi addan ayrıca çıkarır (alan yalnız varsa). ABD tarihi (10/22/2026).
  Arayüz (fatura-falcon.js): «Belgeden doldur» seçim penceresi (dosya, kamera, sürükle-bırak, Ctrl+V), önizlemede «Aktarım» seçenekleri (`localStorage.fat_imp_opts`): ürün
  kayıtlarına işle (`saveProducts` → saveProductCard; aynı ürün kod > seçili eşleşme > ad; fiyat güncelle / dokunma), müşteriyi aktar, kalemleri ekle / yerine koy, okunan
  belgeyi özel dosya yap; «Yalnız ürünlere kaydet»; Ürünler sekmesinde «Belgeden ürün ekle». `confirmBox` fat-modal açıkken kendi onay penceresi (programınki arkada kalıyordu).
  ÖZEL DOSYALAR: tablo `invoice_files` (migration 31, eşitlenir; FILE_COLUMNS / FILE_REFS / lan-falcon.js), servis `addInvoiceFiles` / `deleteInvoiceFile` (Silinenler kutusu) /
  `setInvoiceFileNote`, IPC `files:saveFile` (her tür, ≤50 MB, `belgeler/`); telefon `araclar/patch-srv-171.py` (servis + schema + sync + `files.saveFile`). Listede 🔒 (sayı),
  düzenleyicide «🔒 Özel dosyalar» (yeni faturada kayıtta eklenir). Çıktıya / PDF'e girmez. Test: `araclar/fatura-171-e2e.js` (gerçek örnekler depoda YOK — açık depo; `FATURA_ORNEK=<klasör>`).

- 1.72.0 TAHSİL EDİLDİ (KASAYA EKLENMEZ): `openPay` üçüncü mod `nocash` («✓ Tahsil edildi (kasaya eklenmez)»; hatırlanmaz, kasa yoksa tek yol) → `addInvoicePayment { no_cash: true }`
  → `invoicePay` kasa hareketi yazmaz (invoice_payments.account_id / cash_transaction_id NULL), fatura paid / partial olur. Listede «✓ kasaya eklenmedi» etiketi. Servis yaması
  `araclar/patch-srv-172.py` (electron/services.js + telefon index; telefon-hazirla.sh'ta). Test: `araclar/fatura-172-e2e.js`.
- 1.73.0 KDV EKLE: düzenleyicide `kvBox` («🧾 KDV ekle», Kâr ekle panelinin altında): oran + hazır oranlar (1/8/10/18/20) → «Tüm kalemlere uygula» = `setVat(true)` +
  kalem bazında KDV açıksa her kalemin `vat`'ı, değilse `st.tax_rate`; «KDV'yi kaldır» = `setVat(false)`. Özet `drawKvSum` (recalc ve setVat'ta). Test: `araclar/fatura-172-e2e.js` (4. adım).
  1.73.0 ayrıca: son seçimler `settings.invoice_last` {meta: scenario/inv_type/customization/campaign/cargo, currency, template, lang, tax_rate, vat} (kayıtta yazılır, yeni faturada uygulanır);
  ETTN `layOn` meta'dan her zaman düşer (düzenleyici, çıktı, barkod metni, karekod `ettn: ''`, belgeden okuma MK listesi). Ürün adı çevirisi `translateNames(list, lg, onLate)`: en güçlü model
  (fatura-pdf `translateAi`, istek 120 sn) `NM_FAST` 8 sn içinde gelmezse `offlineNames` (yerel zekâ mt, ≤20 sn; yoksa `offlineName` sözlüğü) → önizleme açılır, yapay zekâ gelince
  önbelleğe + `onLate` ile önizleme güncellenir. Sözlük `TERMS2` (~590 terim) + ekli kelimelerde kök arama (`TR_SUF`), «1Metre» → «1 m».

- 1.74.0 ÇEVRİMDIŞI ÇEVİRİ KÜTÜPHANESİ + EKRAN GÖRÜNTÜSÜNDEN ÜRÜN + ÇOKLU EKLEME: `dist/assets/sozluk-falcon.js` OTOMATİK ÜRETİLİR (`node araclar/sozluk-derle.js`; kaynak
  `araclar/sozluk/*.txt` «tr | en | ar» + `00-temel.tsv`, motor `araclar/sozluk-motor.js`; sonraki dosya öncekini ezer) → `window.FalconSozluk.translate(text, lg)` {text, hit, left}:
  çok kelimeli en uzun eşleşme, Türkçe ek çözümleme (ünlü uyumu denetimli; edilgen -ıl/-n, ikiz ünsüz, yumuşama), şapkasız BÜYÜK harf yazım (FOLD), `AMB` (İngilizcede de
  anlamlı kısa kelimeler yalnız adda kesin Türkçe varsa), «-lı» → «with X» (arkasındaki kelime dizisinin sonuna), sayı + «-lı» → «24-Port», «X İçin Y» → «Y for X», «N'li» → N-Pack/N-Way,
  sayı + Metre/Mt → «m». `offlineName` önce bunu kullanır; `offlineNames` sözlükte kalan Türkçe kelimeli adları yerel zekâya (NLLB) verir; `left` önizlemede gösterilir.
  Test: `test/app.test.js` (sözlük güncel + örnek adlarda Türkçe harf kalmaz). Kalite taraması: `node /tmp/qa/qa.js` benzeri (dictionary-en ile).
  Belge okuma: `dekont-falcon.js docCanvas` renkli / koyu bantları blok blok ters çevirir (beyaz yazı), düz renkli zemini beyaza boyar; `docOcr(cv,{mode,min})`. `fatura-pdf.js`: OCR'a dayanıklı
  başlık sözcükleri (Qry, Guantity, DESCR…, «usr PRICE» → liste), fiyatsız liste (`qtyOnly`: ad + miktar), `fixRow` (ondalık ayracı kaybı: liste × (1−isk.) = net, net × miktar = tutar),
  `status` (stok durumu), çok geçişli OCR (soft → lat → lat@3400, tutarlı satır puanı), `readMany(files)` (sırayla okur, sınırdaki tekrarları atar, toplam son sayfadan).
  Arayüz `pickPdf`: çoklu seçim / sürükle / art arda yapıştır listesi («▶ Oku ve birleştir (n)»), `r._files` hepsi özel dosya olur; belgede taraf yoksa müşteri bölümü gizli.
  Geliştirme aracı `araclar/ekran-oku.js <dosya…> [--birlestir] [--satirlar=lat:2600]`. Test: `araclar/fatura-174-e2e.js` (örnekler `araclar/fatura-ornek/ekran/`, depoda yok).

- 1.75.0 KDV ORANI DENETİMİ (`fatura-pdf.js`): `rateNum(hücre)` — önce «%»li sayı, sonra 0–100 arasındaki ilk sayı, sonra yapışık hücrenin başındaki oran («20,002.896,47» = «20,00» + «2.896,47»;
  ondalık ayracı kalanla aynı olmalı); `parseLayout`/`itemFrom` ve `gItems` `lastNum` yerine bunu kullanır. `normalize` → `fixVat(items, totals)` (çevrimdışı + yapay zekâ, her belge): 0–100 dışı oran
  atılır (KDV tutarı gibi görünüyorsa vat_amount olur) → vat_amount ÷ satır tutarı → öteki kalemlerin en sık oranı → toplam KDV ÷ (ara − iskonto); geçerli ama satırın KDV tutarıyla >1 puan çelişen
  oran tam sayı orana düzeltilir; `snapRate`. Miktar ≤ 0 → null (eksi işareti atılır), eksi fiyat (tutar eksi değilse) artı. Arayüz `saveProducts`: KDV 0–100 / fiyat ≥ 0 değilse alan boş gider,
  ERR_INVALID_AMOUNT'ta fiyatsız / KDV'siz bir kez daha, olmazsa satır atlanır ve `impProdErr` ile adıyla bildirilir (aktarım durmaz); faturaya aktarılan kalemler de aynı süzgeçten geçer;
  ERR tablosunda ERR_INVALID_AMOUNT / ERR_INVALID_QUANTITY (tr/en/ar). Örnek: NURSAN taranmış e-Fatura (örnek 5). Test: `test/app.test.js` (1.75), `araclar/fatura-171-e2e.js` 4b (KDV %20 + ürün kaydı).

- 1.76.0 TAKIM TEZGÂHI ÇEVİRİSİ (fatura ürün adları): sözlük `araclar/sozluk/60-takim-tezgahi.txt` (~70 terim; döner punta = Live Center, delik kater soketi = Boring Bar Sleeve,
  dış çap tutucu = OD Turning Tool Holder…). Motor (`sozluk-motor.js`, `version: 2`): `ABBR` kısaltma tablosu → Türkçe açık yazım (`expand`; TAK.UC, ANHT., DKT, UDT, DÇT, KLV, MNDR;
  `sure:false` olanlar `abbrs()` ile önizlemede «Yorumlanan kısaltmalar»), punta bağlamında UÇ = punta ucu, `stdCodes(src, out, keep)` MK0–6 → MT (yalnız `MORSE_CTX`).
  `translate(text, lg, {keepCodes})`; arayüz sözlüğü ham kodla çağırır, kod standardı `view()`'da `stdName` ile (ayar `localStorage['fat.keepCodes']`, önizlemede «Orijinal kodları koru»).
  Kullanıcı düzeltmesi: önizlemede çevrilmiş ad «Düzelt» ile değişince `learn()` → ayar `invoice_name_user` {dil: {kaynak: yeni}} (eşitlenir), `translateNames` önce bunu kullanır
  (`user` bayrağı: stdCodes uygulanmaz). Gemini istemi (`translateAi`) aynı terim / kısaltma kurallarını içerir. Test: `test/app.test.js` (1.76).
- 1.76.1 FATURA TABLOSU SAYFADAN TAŞMAZ (`fatura-falcon.js` `invoiceHtml` + önizleme `fitTable`): `table.it` `table-layout:fixed`; sütun genişlikleri içerikten (`tw`: karakter × 0,6 × pt) ve başlığın en uzun
  kelimesinden hesaplanır, toplam ≤ 182 mm − ad payı (`NAME_MIN` 42/50 mm); sığmazsa önce metin sütunları daralır, sonra hepsi orantılı + yazı `FK` (≥ 0,72). th yazı boyu em (tabloyla ölçeklenir),
  th kelime bölmez, td.cd / td.nm satır kırar, `.n` nowrap. Önizlemede `render` ve `input` (120 ms) sonrası `fitTable`: taşan hücre / tablo varsa satır içi font-size %4 adımla en çok %30 küçülür,
  yine olmazsa `.wrapall` (her hücre kırar) — stil önizleme gövdesiyle PDF'e girer. Bütün satırlarda boş depo / stok kodu / ek sütun gizli (`layout.empty_cols === 'show'` ile gösterilir).
  `codeClean(code, names)` (fatura-falcon.js + fatura-pdf.js, `normalize` ve `api.codeClean`): koda yapışık ürün adı ayrılır; çıktıda `_n0` (çeviri öncesi ad) ile de denetlenir.
  Test: `araclar/fatura-1751-e2e.js` (3 dil × 4 şablon, düzeltme sonrası, büyük SYP tutarları + KDV sütunları).
  1.76.1 önizleme düzeltmeleri: `collect` yeni metin düğümünü yalnız KENDİ hücresindeki kayda ekler (`ownerRec`, `cellOf`: td/th/.box/.wd/.sg; önce silinmiş düğümün kaydı) — eskiden
  bir önceki kayda eklendiği için ad «#» / kod hücresine yapışıyordu. Boş td/th'lere boş metin düğümü konur (anahtar `EMPTY` = '\u0002' + sıra). `repairEd` (applyEdits'te, dil başına):
  {o, n: o + kalan} + sonraki boşaltılmış kayıt → kalan o kayda taşınır; boş eş yoksa kalan sayfadaki bir metnin / ürün adının AYNISIYSA düzeltme atılır; onarım kaydedilir.
- 1.76.2 «📐 ŞEKLİ DÜZELT»: fatura önizlemesinde `shapeBtn` (Düzelt'in yanında) → `repairEd(liste, metinler, force=true)` bütün dillerin `pvs.ed`'ine (force: sıra no hücresine
  yapışmış yazı eşi olmasa da geri alınır) + savePv + render (fitTable). Dökümler (`cikti-falcon.js`): `fitDoc(d)` (iframe belgesinde taşan tablo → font %4 adımla ≤%30 küçülür, olmazsa
  fixed + her hücre kırar) açılışta, düzeltmede (150 ms) ve «📐 Şekli düzelt» düğmesiyle; `fitted` olunca PDF iframe HTML'inden alınır. `FalconCikti.fitDoc`. Test: fatura-1751-e2e 5. adım, cikti-e2e.

- 1.76.3 FATURA PDF'İ AÇILMAZ: `report:savePdf(html, name, opts)` — `opts.open === false` ise kaydedilen PDF `shell.openPath` ile açılmaz (preload üçüncü argümanı geçirir).
  Faturanın bütün PDF kayıtları (`savePdfHtml`, `savePdf`) `{ open: false }`; bildirim «PDF kaydedildi: <dosya adı>». Öteki dökümler (cikti-falcon.js, etiket, Excel) eskisi gibi açılır.
  Test: `test/app.test.js` (1.76.3).
- 1.77.0 GÜÇLÜ TEKNİK SÖZLÜK: `araclar/sozluk/70…81-*.txt` (~3.900 terim; elektrik/pano, kablo/aydınlatma, otomasyon, BT/CCTV, el aletleri, bağlantı/rulman, hidrolik/pnömatik/tesisat,
  kaynak/ölçü/İSG/kimyasal, takım tezgâhı 2, havacılık/otomotiv, ek terimler, malzeme/elektronik). Yeni dosya eklerken ÇAKIŞMA denetle (sonraki dosya öncekini ezer; tek kelimelik
  belirsiz anahtarları — anahtar, kesici, ayna, takım, kater, motor, gövde, lastik, sürücü — yeni anlamla ezme). Motor `version: 3`: `ENLEX` (İngilizce → Arapça ters dizin, İngilizce
  yazılmış adlar; «with/without/for/and» → مع/بدون/لـ/و, `EFW`), `POSS` (iyelikli tamlama + başka ek: «şarj kontrol cihazlı»), çok kelimeli -lı «with» sona, sayı + -lı yalnız <1000 ve
  boşlukla ayrılmış sayıda («1605 Somunlu» → «with Nut»), «25 Parça» → «25-Piece», «dev/dk» → rpm. Arapça sıra: öbekte baş isimden sonraki sıfatlar (`isAdj`: renk/malzeme, -ed/-al…,
  Türkçe -lı/-sız) yerinde, «مع/بدون» sonda, `TFW` (ve/veya/ile) ve sayıya bağlı / `LABEL` sözcükleri öbeği böler, «لـ X» → «لX», «N-Pack» → «N قطع». `glossary(list, lg)` → [[kaynak, karşılık]];
  `fatura-pdf.js glossaryLines` Gemini istemine «MANDATORY GLOSSARY» olarak ekler; `fatura-falcon.js aiCheck`: yapay zekâ çevirisinde Türkçe harf kaldıysa / Arapçaya hiç çevrilmediyse
  sözlük tam çevirebiliyorsa sözlük sonucu. Kalite taraması: `/tmp/qa/qa.js` benzeri (Türkçe harf kalmamalı; Arapçada 4+ harfli Latin kelime yalnız marka / kod).
  1.77.0 FATURA ALANLARI: yeni faturada senaryo / fatura tipi / özelleştirme no / kampanya / kargo `invoice_last.meta`'daki gibi (anahtar VARSA boş da olsa uygulanır); hiç kayıt yoksa yalnız
  Ayarlar'da elle girilmiş (`defaults.meta_set`) varsayılan; oluşma zamanı silindiyse (`meta.issue_time === ''`) yeni faturada da boş. Düzenleyicide Enter = Kaydet (input; ürün satırları,
  Kâr/KDV panelleri, tahsilat, özel dosyalar ve açık öneri listesi hariç). Test: `test/app.test.js` (1.77), `araclar/fatura-172-e2e.js` 6. adım.
- 1.78.0 KİŞİ ULAŞIM BİLGİLERİ: `people.contacts` JSON'u bayraklara (whatsapp/telegram/conversations/signal/phone = 1) ek olarak `_d: {<program>: {no, user}}` tutar
  (servis `cleanContacts`: no ≤40, user boşluksuz ≤64 ve «@» ile başlar; `togglePersonContact` `_d`'yi korur). Yamalar `araclar/patch-srv-178.py` (electron/services.js + telefon index)
  ve `araclar/patch-ui-178.py` (masaüstü index + telefon main; adlar paketten regex ile yakalanır): kişi formunda `FalconReachEd` (program başına kutu: simge aç/kapa + alt alta
  Numara / @kullanıcı adı; normal aramada yalnız numara; yazınca simge açılır; blur'da @ eklenir), listede simge ipucu `FalconReachTip`, kişi aramasında `contacts` da aranır,
  `reachHint` tr/en/ar. telefon-hazirla.sh'ta. Test: `araclar/kisi-178-e2e.js`, `test/app.test.js` (1.78).
- 1.79.0 SUNUCU / AĞ / SİBER GÜVENLİK SÖZLÜĞÜ: `araclar/sozluk/82-sunucu-ag-siber.txt` (~400 terim: sunucu + bellek, depolama, ağ cihazları, fiber / kablolama, kabin / PDU,
  siber güvenlik, CCTV / geçiş / alarm, BT enerjisi, bilgisayar + çevre birimleri, hizmet / garanti / lisans). Eskiyi ezen tek kelimelik anahtar YOK (arka panel = Backplane, güç kablosu,
  devir, projektör, regülatör… eski anlamında bırakıldı); 1.78'deki 3.723 terimin çevirisi değişmedi (eski / yeni derleme karşılaştırması). Motor: `tier` — Arapçada
  gold/silver/platinum/bronze + model no («Gold 6152», «Silver 4214R») ENLEX ile çevrilmez. Test: `test/app.test.js` (1.79).
- 1.80.0 HIZLI TELEFON GÜNCELLEMESİ: `dist/assets/hizli-guncelleme.js` (`window.FalconHizli.download`; telefon index.html'de modülden önce) — telefon index-*.js `__fgD`
  bunu çağırır (`araclar/patch-srv-180.py`: `__fgU` telefon.json'u `m` olarak taşır, kurulu sürüm + APK bayrağı geçer, «güncelleme var» boyutu yamanınki). Sıra: (1) YAMA:
  `telefon.json.patches[<kurulu>]` = yalnız değişen dosyaların FOPK'sı (gzip -9); değişmeyenler kurulu www'den (fetch, olmazsa XHR) okunur, her dosya `files [[yol, boyut, sha256]]`
  ile denetlenir, paket telefonda SAKLI gzip olarak (65535'lik sıkıştırmasız deflate blokları; `araclar/telefon-yama.js storedGzip` ile bayt bayt aynı) yeniden kurulur →
  `raw.sha256` + `raw.sig` (imza metni yine "telefon\nsürüm\nsha256") kabuğa gider; hazırlık bitmeden kabuğa bayt gönderilmez, olmazsa tam paket. (2) KAYNAK: önce Wi‑Fi'deki
  eşleşmiş bilgisayar (`localStorage['falcon-lan-meta'].pairs`, `FalconLan.lanHttp`; masaüstü `electron/telefon-onbellek.js` yeni telefon paketini + yamaları 90 sn / 30 dk'da bir
  indirir, imza + sha denetler, `<userData>/telefon-guncelleme`; lan-server `GET /lan/telefon`, `/lan/telefon/parca?ad=&bas=&uzun=` base64, ≤4 MB), sonra internet: jsDelivr
  (`telefon.json.cdn` = commit'e sabit `cdn.jsdelivr.net/gh/departures-mil/falcon-ofis@<sha>/guncelleme/`) + raw GitHub, 512 KB Range parçaları 6 bağlantı, kaynak seçimi ölçülen hıza
  göre, kuyruk boşalınca yavaş parça öbür kaynaktan da (ilk gelen), Range yoksa tek akış. (3) İLERLEME: `{done,total,speed (son 4 sn),mode: patch|full, src: lan|net, conns}`;
  `araclar/patch-ui-180.py` (telefon main + masaüstü index): `FalconDlStat` hız son 4 sn / `p.speed`, `FalconDlMode` satırı (tr/en/ar).
  YAYIN: `YAMA_TABAN=<eski telefon-*.fopk klasörü> OZEL_ANAHTAR=… node araclar/telefon-yayinla.js <sürüm> <www> "notlar"` (taban yoksa guncelleme/'deki önceki paket; eski paketler git
  geçmişinden `git show <commit>:guncelleme/telefon-<v>.fopk`) → son 5 sürüme yama (tam paketin %70'inden büyükse yok; her yama uygulanıp denetlenir) → commit A (paketler) main'e girince
  `node araclar/telefon-yayinla.js --cdn <A'nın tam sha'sı>` → commit B. Test: `test/app.test.js` (1.80: istemci / sunucu ham paket aynı, yamalar, imza), uçtan uca
  `node araclar/hizli-180-e2e.js <eski www> <guncelleme klasörü> <eski sürüm>` (yama, tam, bozuk yerel dosya, bozuk kaynak, Range yok, Wi‑Fi, yavaş hatta paralel ≈5 kat).
  NOT: 1.80'in kendisi telefona eski (1.78) kodla tam paket olarak iner; hızlı yol 1.80'den sonraki güncellemelerde çalışır.
- 1.81.0 KASA KALİBRASYONU: kasa kartındaki ✏️ (ipucu `cash.calibTip`) → pencere `cash.calibTitle`: ad + «Gerçek kasadaki tutar» (her açılışta BOŞ, yer tutucu 0; programdaki bakiye
  `accountBalance` (call sonucu `{ok,data}`) ya da SQL ile, fark canlı). `saveAccount { id, name, actual, description }` → fark ≠ 0 ise bugünün tarihli 'other' giriş / çıkış hareketi
  (açıklama «⚖️ Kalibrasyon: önce → sonra CUR»), dönüş `calibrated {tx_id, before, after, diff}`. «Açılış bakiyesi» alanı yok (`cash.openingBalance/openingHint` anahtarları kalktı).
  `foldOpeningBalances()` açılışta: opening_balance ≠ 0 → kasanın ilk tarihli tek hareketi (id = 8e15 + kasa no; iki cihaz aynı anda dönüştürse eşitlemede tek kayıt), opening_balance = 0,
  bakiye aynen kalır; eski istemcinin gönderdiği opening_balance da hemen dönüştürülür. Yamalar `araclar/patch-srv-181.py` (electron/services.js + telefon index) ve
  `araclar/patch-ui-181.py` (masaüstü index + telefon main; adlar regex ile), telefon-hazirla.sh'ta. Test: `test/app.test.js` (1.81), uçtan uca `araclar/kalibrasyon-181-e2e.js` (tr + ar;
  admin duyurusu `.aduy-ort` gizlenir).
- 1.82.0 SHAM CASH DEKONTU — HER ALAN + KİŞİ: `importShamCashReceipt` / `attachShamDoc` sc_doc'a `scKeep` (bilinen alanlar + `generated` + `time_src` doc|file + `extra` {ETİKET: değer},
  bilinmeyen etiket atılmaz); karşı taraf (girişte gönderen, çıkışta alıcı) `scPerson` ile kişi: ad `scNorm` (küçük harf, boşluk/noktalama, Arapça hemze/te merbuta/elif maksure/hareke)
  ya da kişi notundaki «Sham Cash: <hesap>» eşleşirse o, yoksa yeni kişi (not = hesap); Notum boşsa NOTE, Açıklama boşsa NOTE. `scDocFill({id, doc, mode: late|reread})`: boş alanları
  doldurur, dosya saatini dekont saatiyle değiştirir, `late`de yapay zekâ esas; tutar / tarih yalnız kayıttaki değer eski okumanınkiyle aynıysa (kullanıcı değiştirmemiş), `reread`de tutar
  yalnız kuruş kaybıysa; kişi yoksa ekler. Yamalar `araclar/patch-srv-182.py` (services + telefon index) ve `araclar/patch-ui-182.py` (dekont kutusunda oluşturma tarihi + «Diğer alanlar»,
  giriş kaydında başlık «Sham Cash girişi» / artı tutar / «Gönderen»), telefon-hazirla.sh'ta. Okuyucu (`shamcash-falcon.js` 1.82.0): istem kuruş + `extra`; `amountNum` tekrarlı ayraç
  («2.145.75»); çevrimdışı tutar bulanık + düz okuma, adlarda Latin harf için İngilizce motor, hesap son 4 hane üç okuma oylaması (bulanık / düz / çerçeveli bulanık, `framed`),
  not x0 0,25, tam sayfa metninden eksikler + `extrasOf`; iki okumadan kuruşlu olan esas; `autoImport` geç okumayı `fill` ile kayda işler; `rereadOld` (masaüstü, açılıştan 45 sn sonra,
  40 kayıt, `localStorage.sc_reread_182`). Test: `test/app.test.js` (1.82), `araclar/sham-182-e2e.js <görüntü dekont>` (örnek depoda yok; üretici claude/surum-1.82.0.md).
- 1.82.1 SHAM CASH ÇEVRİMDIŞI OKUMA (gerçek dekontlar) + GÜVENLİK: 1.82.0'ın çevrimdışı okuması gerçek nokta vuruşlu dekontlarda binlik / ondalık ayracını karıştırıyordu (12,500 → 12.5;
  1,234.56 → 1234556), alt satırdaki notu «CC» gibi okuyordu, GENERATED yılı yanlış. `viaOcr`: `crop(…, o)` {blur, thr, scale}; tutar 6 ön işleme kadar okunup `AMT_FMT` (1,234.56) uyan en sık
  okuma seçilir (`amtPart`, `out._amountOk` → `parseOcr` esas alır, `d._amountVoted`; `mergeOff` taşır); not NOTE kutusunun altından GENERATED'in üstüne (psm 6; Arapça not için ara; yoksa eski
  düzen sağdaki değer); GENERATED geçerli tarih çıkana kadar. Okuma tablosu (`rows`) iki tarafı + oluşturma tarihi + extra gösterir. Sunucu `araclar/patch-srv-1821.py` (`scDocFill`): `reread`de
  kayıttaki ve dekonttaki tutar yalnız tam sayı kısmı aynıysa (kuruş) değişir; `repair` modu (`doc._amount_ok` = çevrimdışı oylama biçime uydu, yapay zekâ varsa aynı): dekont tutarı ≥10 kat
  farklıysa düzeltilir, kayıttaki tutar yalnız eski dekont tutarına eşitse; ≤3 harfli anlamsız not (ve aynı metinse Notum / Açıklama) gerçek notla değişir. `rereadOld` anahtarı `sc_reread_1821`,
  mod `repair`. telefon-hazirla.sh'ta. Test: `test/app.test.js` (1.82.1), `SHAM_ORNEK=<dekont-a.pdf, dekont-b.pdf, beklenen.json> node araclar/dekont-1821-e2e.js` (gerçek dekontlar ve
  beklenen değerler depoda YOK).
- 1.83.0 «PAYLAŞ → FALCON OFİS» (telefon, KABUK 6): `araclar/kabuk6/` — `ShareActivity.java` (ACTION_SEND / SEND_MULTIPLE, application/pdf + image/*, dosyalar `filesDir/paylasilan`'a bayt bayt ≤25 MB,
  EXTRA_TEXT, prefs `shared`, MainActivity'yi açar), `FalconShare.java` (window.FalconShare: level 6, pending, take, read(path, offset, len) base64 parça, remove; yalnız paylasilan klasörü).
  `build-apk.sh <taban.apk (kabuk 5, 1.53.0)> <www> <sürüm> <jks> <şifre.txt> <çıktı>`: apktool d → manifest ShareActivity + intent-filter, SHELL / shellLevel / FalconNative.level 5→6,
  FalconNative.attach başına FalconShare.attach, gömülü www, yeni sınıflar classes3.dex, `apktool b --use-aapt2 -a $BT/aapt2` (apt'nin apktool 2.7.0'ı sistem aapt'yle çöküyor),
  zipalign + apksigner AYNI anahtar (SHA-256 a1f2c09c…; paket adı com.falcon.ofis2). Taban APK depoda / GitHub'da YOK: kullanıcının PC'sinde `…\Falcon Ofis Veri\yayin\yayinlandi\`
  (Türkçe harfli yolu apktool okuyamıyor → ASCII bir klasöre kopyala). Web: `dist/assets/paylas-falcon.js` (yalnız telefon; açılış / öne gelme / 3 sn yoklama → `FalconShamDekont.autoImport`
  (`opts.note`), «ekle kira» → Notum, açıklama «📲 Paylaş», Ayarlar kartı `.pyf-kart`, eski kabukta «güncelleyin», tr/en/ar), telefon-yayinla.js kopyalar. Yayın: telefon-hazirla.sh → build-apk.sh
  → `telefon-yayinla.js 1.83.0 <www> "notlar" <apk> 6` (minShell 6: kabuk 5 telefonlar Güncelle ile APK'yı indirip kurar). Test: `araclar/paylas-183-e2e.js` (köprü taklidi).
- 1.83.2 TELEFONDA DEKONT OKUMA: telefonda `ocrAvailable()` yalnız masaüstündü → Sham Cash bölge OCR'ı (viaOcr, nokta vuruşlu rakamlar, 1.82.1 oylama) telefonda çalışmıyor, yalnız tüm sayfa OCR'ı (textOcr) kalıyordu → gerçek dekontta tutar boş → ERR_SC_AMOUNT → Paylaş'ta «okunamadı». Telefon www'si https://appassets.androidplatform.net'ten geldiği için Tesseract.js iş parçacığı çalışır: `ocrAvailable` telefonda Worker+WebAssembly varsa true, yollar mutlak (`absBase`), langPath telefonda `<assets>/ocr`. telefon-yayinla.js `ocr/tesseract.min.js`, `ocr/worker.min.js` da kopyalar. autoImport: ilk okumada tutar yoksa `res.late` beklenir. paylas-falcon.js 1.83.2: hata nedenini yazar. Test: başsız Chrome'da platform 'android' + FalconShare taklidiyle sham-goruntu.pdf → bölge OCR + otomatik kayıt (araç: /home/claude/t, depoya girmedi).
- 1.83.1 PAYLAŞ DÜZELTMESİ: 1.83.0 APK'sına gömülen www'de `paylas-falcon.js` YOKTU (build-apk.sh, eklentileri kopyalayan telefon-yayinla.js'ten ÖNCE çalıştı; APK'nın www'si
  1.83.0 olduğu için telefon paketi de inmedi) → Paylaş programı açıyor ama hiçbir şey olmuyordu. Kabuk / ShareActivity doğruydu, paylaşımlar `falcon_native` prefs `shared`'da bekler.
  Düzeltme: `telefon-yayinla.js --kopya <www>` (yalnız eklentiler + index.html etiketleri, anahtarsız) `telefon-hazirla.sh` sonunda çağrılır; `build-apk.sh` www'de paylas / shamcash /
  hizli-guncelleme yoksa durur. paylas-falcon.js: okuyucu yoksa «alındı» + 20 sn'de uyarı. 1.83.1 yalnız telefon paketi (yeni APK yok, minShell 6). Test: `test/app.test.js` (1.83.1).
- 1.84.0 DERİN GENEL ARAMA (Ctrl K): `dist/assets/arama-falcon.js` (`window.FalconDeepSearch`, masaüstü + telefon; index.html'de sözlükten sonra) + `araclar/patch-ui-184.py`
  (masaüstü index + telefon main; telefon-hazirla.sh'ta): `FX.SRC` → `sources(FX)` (her tablonun BÜTÜN alanları `fieldsOf` — JSON alanlar (sc_doc, items, contacts, extra) açılır,
  kategori / durum anahtarlarına Türkçe karşılık eklenir, tarih hem ISO hem gg.aa.yyyy; kasa hareketinde bağlı dekont dosya adları `rcpt`; yeni kaynaklar: faturalar, faturaya özel dosyalar,
  müşteriler (nav `invoices`, `FX.pathOf` sarılır), alış / satış, elektrik, kasalar, Sham Cash alıcıları, borç / internet / düzenli ödeme ödemeleri, ürün / malzeme / demirbaş kodları).
  `matcher(q, FX, data)`: her terim (VE) birebir (10) > sayı / tarih (9) > ek ayıklama (8; tr ünlü kuralları + yumuşama, ar ال/و/ب + ات/ين…, en s/ing/ed) > eş anlam (6; `SYN_RAW`
  tr|en|ar grupları + `FalconSozluk.translate` en/ar) > yazım hatası (3; 5+ harf 1, 8+ harf 2 fark, Damerau; sözlük = verideki kelimeler `vocabOf`, panel açılışı başına); başlık / alt satırda
  geçen +puan. Çok kelimeli eş anlam (ör. «sham cash») tek terim. Sonuçlar puana göre; aynı sayfanın grupları birleşir, gruplar en iyi sonuca göre. `sub`: eşleşme görünmüyorsa «🔎 Dekont: …»
  parçası (`LABELS` tr/en/ar), `info`: «Eş anlamlılar da arandı: …». Eklenti yoksa eski arama aynen. Sayfa içi arama kutuları değişmedi.
  Test: `test/app.test.js` (1.84.0), uçtan uca `araclar/arama-184-e2e.js` (17 arama + tıklayınca sayfa + Arapça arayüz).
- 1.85.0 KALİBRASYONLAR KALABALIK YAPMAZ: kalibrasyon hareketi = açıklaması «⚖» ile başlayan ve «)» ile bitmeyen kasa hareketi (`KAL` SQL koşulu; açılış bakiyesi
  «⚖️ Açılış bakiyesi (kalibrasyon)» kalibrasyon SAYILMAZ, görünür kalır). Servis `araclar/patch-srv-185.py` (`saveAccount`): aynı kasanın aynı günkü kalibrasyon hareketi varsa
  yeni satır yazılmaz, o hareket net farkla güncellenir (açıklama «ilk önce → son sonra», `updated_at`), net 0 olursa `deleteCashTx`; dönüş `calibrated.merged`. Arayüz
  `araclar/patch-ui-185.py` (masaüstü index + telefon main): Kasa listesinde kalibrasyonlar varsayılan GİZLİ (yön süzgeci `kal` = «⚖️ Kalibrasyonlar» yalnız onları gösterir; arama
  doluysa da görünür; listedeki giriş / çıkış toplamına girmez), ana sayfa son hareketler, belgesi eksik çıkışlar ve günlük özet de saymaz. Bakiye, kategori raporu, analiz ve derin
  arama değişmedi (hareket veritabanında durur). telefon-hazirla.sh'ta. Test: `test/app.test.js` (1.85.0), uçtan uca `araclar/kalibrasyon-185-e2e.js` (tr + ar).
- TELEFON OTOMATİK YAYIN (1.85.0'dan sonra): `.github/workflows/telefon.yml` — `release` iş akışı main'de başarıyla bitince (ya da elle) `araclar/telefon-ci.sh`: package.json sürümü
  `guncelleme/telefon.json`'dakinden farklıysa son 5 telefon paketini git geçmişinden toplar (`git log --no-renames --diff-filter=A`; APK sürümünün tabanı APK'nın gömülü www'si),
  telefon-hazirla.sh (ESKI artık telefon.json'dan kendiliğinden) → telefon-yayinla.js (APK bilgisi + minShell korunur) → commit A → `--cdn` → commit B. İmza anahtarı depo sırrı
  `TELEFON_OZEL_ANAHTAR` (ozel-anahtar.pem içeriği; kullanıcı ekler, depoya / günlüğe girmez). SIR YOKSA iş hiçbir şey yapmaz → eski elle yol (imza klasörü) geçerli.
  Yeni telefon yaması ekleyen sürüm yalnız telefon-hazirla.sh'a satır ekler; yeni APK (kabuk değişimi) hâlâ elle.
- 1.86.0 AKTARIMDA SON SEÇİM: «Kasalar Arası Aktarım» (`cash.transfer`) penceresi son seçilen çıkan / giren kasayı hatırlar. `araclar/patch-ui-186.py` (masaüstü index + telefon main;
  telefon-hazirla.sh'ta): `useState(()=>FalconTrInit(liste, {...}))` — `localStorage.falcon_tr_last` {from, to} (bu cihaz, eşitlenmez) kasa görünür listede varsa uygulanır, yoksa eski varsayılan;
  `FalconTrSave` seçim değişince ve Kaydet'te. Tutar / açıklama hatırlanmaz, tarih bugün. Test: `test/app.test.js` (1.86.0), uçtan uca `araclar/aktarim-186-e2e.js` (tr + ar: kaydet, iptal,
  yeniden açılış, gizlenen kasa).
- 1.87.0 SİYAH EKRAN + HATA KALKANI + SON HAREKETTEN DÜZENLEME: `araclar/patch-ui-187.py` (masaüstü index + telefon main; telefon-hazirla.sh'ta). (1) 1.65 `FalconScDocRows` yerel `L` (çeviri) / `d` (dekont)
  adları telefonda dıştaki çeviri kancası `L` ve React ad alanı `d` ile çakışıyordu → «Cannot access 'L' before initialization» → Sham Cash dekontlu hareketin Düzenle penceresi / Sham Cash
  ayrıntıları açılınca kök çöküyor, ekran siyah kalıyordu. Yerel adlar `scL` / `scd`. YENİ YAMA YAZARKEN: telefon paketinde kısa adlar farklıdır (çeviri `L`, bağlam `z`, React `d`) — yamada tek
  harfli yerel ad KULLANMA (test 1.87.0 FalconScDocRows'ta gölgelemeyi denetler). (2) Kök `FalconEBMake(React)` hata sınırı (uygulama öğesini sarar): hata → `.modal-backdrop.falcon-eb` kartı
  (tr/en/ar; Geri dön = sıfırla + history.back, Ana sayfa; telefon geri tuşu `__falconBack` backdrop'a mousedown gönderir), hashchange / popstate'te sıfırlanır, `window.__falconLastUiError`.
  (3) Genel Bakış son hareketler (telefonda `recent-list li`, masaüstünde tablo `tr`) `FalconTxPress(id)`: 550 ms basılı tutma (10 px'den fazla kayarsa iptal), sağ tık / contextmenu, çift tık →
  `__falconEditTx` + `__falconEditBack` + `#/cash`; Kasa sayfasında `FalconPendEdit(React, setEdit, edit)` satırı `FalconTxRow` (listeyle aynı sütunlar) ile okuyup düzenleme penceresini açar,
  pencere kapanınca (kayıt / iptal) history.back. Test: `test/app.test.js` (1.87.0, telefon paketine de uygular), uçtan uca `araclar/sonhareket-187-e2e.js` (tr + ar). Telefon başsız Chrome'da
  (360 px, CDP dokunmatik uzun basma) denendi; araç depoya girmedi.
- 1.88.0 GELEN ÖDEME ↔ AÇIK FATURA + DERİN ARAMA HER YERDE + KOPYALA DÜĞMESİ: (1) servis `araclar/patch-srv-188.py` (electron/services.js + telefon index; telefon-hazirla.sh'ta):
  `invoiceMatchesForTx({id})` — kasadaki GİRİŞ hareketi (related_type yok, info_only değil, faturaya bağlı değil) için aynı para birimli açık faturalardan kalanı tutara EŞİT olanlar
  (+ gönderen adı `scNorm` ile müşteri adına / kişiye eşitse önde; ad eşleşip tutar azsa `kind: 'partial'`), en çok 6. `linkInvoicePayment({invoice_id, tx_id})` VAR OLAN hareketi
  `invoice_payments.cash_transaction_id` ile bağlar (yeni kasa hareketi YOK; not «🔗 Sham Cash #ref»; hareketin kategorisi other → sale, açıklamaya «🧾 <fatura no>», kişi yoksa faturanın kişisi);
  `ERR_INVOICE_LINKED`. Bağlı (related_type ≠ 'invoice') hareket: tahsilat / fatura silinince SİLİNMEZ (`invTxDrop`), fatura düzenlenince açıklamasına dokunulmaz, kasadan silinince
  tahsilat da kalkar (`deleteCashTx`), düzenlenince tahsilatın tutar / tarih / kasası güncellenir (çıkışa ya da başka para birimine dönerse bağ kalkar). Eklenti `dist/assets/eslestir-falcon.js`
  (masaüstü + telefon, index.html'de shamcash'ten sonra; telefon-yayinla.js kopyalar): `FalconShamDekont.autoImport` sarılır (Paylaş / Telegram / dekont kutusu → hemen), ayrıca açılıştan 9 sn
  sonra, öne gelince ve 30 sn'de bir son 60 günün Sham Cash dekontlu bağlanmamış girişleri → «Bu ödeme şu faturaya mı?» (Evet → link; Hayır → ayar `invoice_match_no` (eşitlenir);
  Sonra → oturumluk). PIN ekranı (`.lock-screen`) açıkken sorulmaz. fatura-falcon.js: tahsilat listesinde «🔗 kasadaki ödemeye bağlı» + silmede `confirmUnlink`; tahsilat penceresinde okunan
  dekont kasada zaten varsa (`rcDupLink`) bağlama önerilir; `falcon-invoices-changed` olayında liste yenilenir. (2) derin arama: arama-falcon.js `rows(liste, sorgu, tür)` (her alan, matcher ile aynı
  kurallar, liste sırası korunur, önbellekli) + `placeholder()` + üst çubuk CSS'i; `araclar/patch-ui-188.py` (masaüstü index + telefon main; telefon-hazirla.sh'ta): Kasa (arama doluyken SQL LIKE
  yok, LIMIT kalkar, `rows(v,o.search,'cash')`), Kişiler (`rows(lq,r,'people')`), üst çubuk «Ara» düğmesi `fx-fixsearch` = sabit arama kutusu (telefonda simge satırının altında tam genişlik
  çubuk), harf yazınca `window.__falconSearchInit` ile Ctrl K penceresi o harfle açılır, `falcon-search` olayı metin taşıyabilir. fatura-falcon.js Faturalar (not, kalemler, özel dosya adları +
  notları `files_text`, tahsilat notları `pay_notes`), Müşteriler, Ürünler sekmeleri `rows` ile. (3) shamcash-falcon.js CSS: `.sc-row .sc-val` satır kırar; ≤560 px etiket + Kopyala üstte, değer
  altta tam genişlik. Test: `test/app.test.js` (1.88.0 ×2), uçtan uca `araclar/eslestir-188-e2e.js` (tr + ar). Telefon paketi başsız Chrome'da (360 px) denendi (öneri penceresi, sabit çubuk,
  Kopyala); araç depoya girmedi.
- 1.89.0 ÇEVRİMDIŞI ÖNCE DEKONT + ARKA PLANDA PAYLAŞIM + UZAYAN AÇIKLAMA: (1) `shamcash-falcon.js`: `read(…, onStep, ro)` — `ro.offFirst` ve çevrimdışı okuma `offTrusted` ise
  online beklenmez (`res.offFirst`, online `res.late` → autoImport `fill(…,'late')` kaydı düzeltir). `autoImport` varsayılan `offFirst` (opts.offFirst === false ile kapanır; Paylaş, Telegram).
  `offTrusted(o)`: `offSelfOk` (tutar > 0 + Sham Cash biçimi `AMT_SC`, görüntüde `_amountVoted` ya da `_yz`, işlem no ≥5 hane, geçerli tarih, para birimi) VE (PDF metin katmanı `_text`
  YA DA `offQuality().ok`: son 30 kıyaslamada (`localStorage.sc_offq`, `offRecord` — combine'da iki okuma da varsa; metin katmanı / kısmi okuma yazılmaz) amount/ref/date/currency
  her biri ≥ 3 örnek ve ≥ %90 aynı). Kıyaslama yoksa görüntü okuması GÜVENİLMEZ (önce online). `localStorage.sc_off_first = '0'` kapatır. Test ortamında sham-goruntu.pdf'in
  çevrimdışı okuması tutarı yanlış okuyor (120 / 0) → kapı bu yüzden şart. (2) `paylas-falcon.js` 1.89.0: kalıcı sıra `localStorage.paylas_queue` (take sonrası yazılır, öğe bitince
  `qDrop`; açılışta yarım kalanlar işlenir, dosyası silinmişse sessiz atlanır), ekran gizliyken de çalışır (2 sn; kabuk WebView'i duraklatmaz — MainActivity.onPause yalnız
  `__falconPause` çağırır), her kayıttan sonra `__falconInternals.db.flush()`, geç teyit farkı bildirimi (`lateFix`). Program kapatılınca (süreç ölünce) iş SONRAKİ AÇILIŞTA
  biter; kapalıyken sürmesi için kabukta ön plan servisi gerekir (yeni APK, imza anahtarı kullanıcının bilgisayarında). (3) `dist/assets/otoboy-falcon.js` (masaüstü + telefon):
  pencerelerdeki textarea'lar scrollHeight kadar uzar (en çok ekranın %70'i), `data-otoboy="0"` istisna. Test: `test/app.test.js` (1.89.0), uçtan uca `araclar/cevrimdisi-189-e2e.js`
  (aynı programda ikinci görüntü OCR'ı bu ortamda Electron'u SIGTRAP ile düşürüyor — 1.88'de de aynı, ortam sorunu).
- 1.89.1 KABUK 7 APK (ön plan servisi): `araclar/kabuk7/` — `FalconWork.java` (Service, dataSync ön plan bildirimi «📲 Dekont işleniyor…» tr/en/ar, kısmi WakeLock, 10 dk güvenlik,
  onTaskRemoved'da sürer), `FalconShare.java` level 7 + `busy(on, metin)`, `ShareActivity.java` paylaşım gelince servisi hemen başlatır. `build-apk.sh <taban kabuk 6 APK> <www> <sürüm> <jks> <şifre> <çıktı>`:
  manifest FOREGROUND_SERVICE + FOREGROUND_SERVICE_DATA_SYNC + `<service FalconWork foregroundServiceType=dataSync>`, SHELL / shellLevel / FalconNative.level 6→7, tabanın smali_classes3'ü atılır,
  yeni sınıflar classes3.dex (JDK 21 javac'ın anonim sınıfı d8 8.2'yi çökertiyor → anonim sınıf YOK). Araçlar: apktool 2.9.3 jar (GitHub), build-tools 34 + platform-34-ext7 (dl.google.com) → /home/claude/apk/tools.
  Taban kabuk 6 APK artık depoda değil: `git show 1131bb3:guncelleme/Falcon-Ofis-v1.83.0.apk`. Yayın: telefon 1.89.1 = APK 1.89.1 + minShell 7 (kabuk ≤6 telefonlar Güncelle ile APK'yı kurar);
  telefon.json `apkVersion` 1.89.1 → telefon-ci sonraki sürümlerde APK bilgisini korur ve 1.89.1 tabanını APK'nın www'sinden üretir. paylas-falcon.js 1.89.1: kuyruk başlayınca `fg(true)`,
  sıra + geç teyitler bitince 1,5 sn sonra `busy(false)` (kabuk 6'da busy yok → sessiz).
- 1.89.3 KABUK 8 APK (ortak çevrimdışı paket deposu): `araclar/kabuk8/` — kabuk 7 + `FalconDepo.java` (window.FcPaketDeposu; FalconNative.attach başında) +
  `com/departuresmil/ortak/FcPaketDeposu.java` (ortak-cekirdek 89024e5 `web/yerel-zeka/telefon/android`), `MainActivity$Client.shouldInterceptRequest` başında
  `FcPaketDeposu.kesisim(req)` (https://fc-depo.invalid/<parça> → `/sdcard/ClaudeCevrimdisiPaketler/yerel-zeka-telefon`), manifest MANAGE_EXTERNAL_STORAGE,
  SHELL / shellLevel / level 7→8 (`const/16`: const/4 en çok 7). Web: `dist/assets/yz/fc-ortak-depo-telefon.js` + yeni `fc-yerel-zeka-web.js` (ORTAK katmanı);
  telefon-yayinla.js index.html'e ortak-depo betiğini yerel zekâdan önce ve CSP'ye `https://fc-depo.invalid` ekler. Bütün APK'lar (Kitaplık 2.16.5, Ofis Günlüğü 1.0.44)
  aynı klasörü kullanır; paket bir kez iner ya da bilgisayardan USB ile konur. İzin yoksa eski IndexedDB yolu. Yayın: telefon 1.89.3 = APK 1.89.3 + minShell 8
  (`build-apk.sh guncelleme/Falcon-Ofis-v1.89.1.apk <www> 1.89.3 …` → `APK_VERSION=1.89.3 telefon-yayinla.js 1.89.3 <www> notlar <apk> 8`). İzin USB'de:
  `adb shell appops set com.falcon.ofis2 MANAGE_EXTERNAL_STORAGE allow`.
