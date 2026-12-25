#!/bin/sh
# Telefon www klasörünü en son yayınlanan telefon paketinden yeniden üretir (depo kökünden):
#   sh araclar/telefon-hazirla.sh <hedef-www> <yeni-sürüm>
# son telefon fopk → sürüm dizeleri (1.59.0'ın patch-srv/ui-159 yamaları 1.59.1'den beri tabanda) → patch-srv-160 (1.60).
# Eklentiler (kullanim, fatura, duyuru-falcon.js) ve index.html etiketleri telefon-yayinla.js'te eklenir. Sonra:
#   OZEL_ANAHTAR=<ozel-anahtar.pem> node araclar/telefon-yayinla.js <yeni-sürüm> <hedef-www> "notlar"
set -e
W="$1"; V="$2"; ESKI=$(node -p "require('./guncelleme/telefon.json').version")  # 1.85.0'dan beri kendiliğinden (guncelleme/telefon.json); taban: son yayınlanan telefon fopk (159 yamaları içinde; eklentiler telefon-yayinla.js'te güncel kopyadan gelir)
[ -n "$W" ] && [ -n "$V" ] || { echo "kullanım: telefon-hazirla.sh <www> <sürüm>"; exit 1; }
rm -rf "$W"; mkdir -p "$W"
node -e "require('./electron/update-pack').extractPack(require('fs').readFileSync('guncelleme/telefon-$ESKI.fopk'),'$W')" >/dev/null
sed -i "s/\`$ESKI\`/\`$V\`/g" "$W"/assets/index-*.js
sed -i "s/$ESKI/$V/g" "$W"/assets/agent-baslat.js
# v1.60: müşteriler / ürün kartı / fiyat geçmişi / satır KDV (gömülü services + schema). Taban 1.60.0 olunca yama zaten içindedir (betik atlar).
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-160.py "$f"; python3 araclar/patch-srv-161.py "$f"; python3 araclar/patch-srv-162.py "$f"; python3 araclar/patch-srv-fx-chain.py "$f"; done
for f in "$W"/assets/index-*.js; do python3 araclar/patch-invoice-rates.py "$f"; done
# v1.65: Sham Cash dekontu (gömülü services + schema; arayüz: Kasa düğmesi, süzgeç, arama, ayrıntı penceresi)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-165.py "$f"; done
# v1.66: fatura tahsilatı Sham Cash dekontundan (addInvoicePayment sc → sc_ref / sc_doc; aynı işlem no iki kez yazılmaz)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-166.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-165.py "$f"; done
# v1.65.1: Kasa tablosunda TUTAR başlığına tıklayınca tutara göre sıralama
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-1651.py "$f"; done
# v1.67: Sham Cash her yerde (servis: girişlerde de, elle kayda dekont, aktarımda Sham Cash kasası; arayüz: dekont ekle, kasa otomatiği)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-167.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-167.py "$f"; done
# v1.67.1: Para girişi / çıkışı — dekonttan doldurma + onay (online → offline teyit, alan seçimi, sürükle-bırak, Fişten oku)
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-1671.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-1672.py "$f"; done
# v1.68: files.saveReceipt (Telegram dekontu bayt bayt receipts/ altına)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-168.py "$f"; done
# v1.71: faturaya özel dosyalar (invoice_files, migration 31) + files.saveFile; belge okuma eklentileri telefon-yayinla.js'te kopyalanır
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-171.py "$f"; done
# v1.72: fatura tahsilatı kasaya eklenmeden (no_cash)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-172.py "$f"; done
# v1.78: kişi ulaşım bilgileri — program başına numara + @kullanıcı adı (servis cleanContacts + kişi formu)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-178.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-178.py "$f"; done
# v1.80: hızlı güncelleme — __fgD hizli-guncelleme.js'e (yama, paralel + çok kaynak, Wi‑Fi); indirme penceresinde hız + indirme şekli
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-180.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-180.py "$f"; done
# v1.81: kasa kalibrasyonu — açılış bakiyesi harekete döner; ✏️ penceresinde gerçek kasadaki tutar → fark hareketi
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-181.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-181.py "$f"; done
# v1.82: Sham Cash dekontu — her alan, karşı taraf kişi, geç okuma / yeniden okuma ile tamamlama; dekont kutusunda diğer alanlar
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-182.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-182.py "$f"; done
# v1.82.1: scDocFill güvenliği (yeniden okumada tutar yalnız kuruş farkıysa) + 1.82.0 hasarının onarımı ('repair')
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-1821.py "$f"; done
# v1.84: derin genel arama (Ctrl K) — FX.SRC / eşleşme / alt satır arama-falcon.js'e (eklenti telefon-yayinla.js'te kopyalanır)
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-184.py "$f"; done
# v1.85: kalibrasyonlar kalabalık yapmasın — günde kasa başına tek kalibrasyon hareketi; Kasa listesinde gizli («⚖️ Kalibrasyonlar» süzgeci)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-185.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-185.py "$f"; done
# v1.86: Kasalar Arası Aktarım — son seçilen çıkan / giren kasa varsayılan (localStorage falcon_tr_last)
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-186.py "$f"; done
# v1.87: Sham Cash dekontlu hareketin Düzenle penceresi telefonda siyah ekran (FalconScDocRows ad gölgeleme) + hata kalkanı + Genel Bakış son hareketlerde uzun basınca düzenleme
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-187.py "$f"; done
for f in "$W"/assets/index-*.js "$W"/assets/main-*.js; do python3 araclar/patch-sc-parties.py "$f"; done
python3 araclar/patch-note-files.py service "$W"/assets/index-*.js
python3 araclar/patch-note-files.py ui "$W"/assets/main-*.js
# v1.88: gelen ödeme ↔ açık fatura (invoiceMatchesForTx / linkInvoicePayment; bağlı hareket faturayla silinmez) + Kasa / Kişiler'de derin arama + sabit arama kutusu
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-188.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-188.py "$f"; done
# Güncelle düğmesi: tek dokunuşta denetle ve varsa indirmeyi başlat.
for f in "$W"/assets/main-*.js; do python3 araclar/patch-ui-1895.py "$f"; done
for f in "$W"/assets/index-*.js; do python3 araclar/patch-internet-colors.py "$f" --phone-services; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-internet-colors.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-material-colors.py "$f"; done
# v1.83.1: eklentiler + index.html etiketleri burada da (APK'ya gömülen www eksiksiz olsun; telefon-yayinla.js aynı işi tekrar yapar, zararsız)
for f in "$W"/assets/index-*.js; do python3 araclar/patch-srv-shamcash-review.py "$f"; done
python3 araclar/patch-invoice-rates.py service "$W"/assets/index-*.js
python3 araclar/patch-invoice-rates.py ui "$W"/assets/main-*.js
python3 araclar/patch-invoice-rates.py receipt-service "$W"/assets/index-*.js
python3 araclar/patch-invoice-rates.py receipt-ui "$W"/assets/main-*.js
python3 araclar/patch-invoice-rates.py target-service "$W"/assets/index-*.js
python3 araclar/patch-people-merge.py service "$W"/assets/index-*.js
python3 araclar/patch-people-merge.py ui "$W"/assets/main-*.js
python3 araclar/patch-wallet-button.py "$W"/assets/main-*.js
python3 araclar/patch-internet-files.py service "$W"/assets/index-*.js
python3 araclar/patch-internet-files.py ui "$W"/assets/main-*.js
python3 araclar/patch-note-state.py service "$W"/assets/index-*.js
python3 araclar/patch-note-state.py ui "$W"/assets/main-*.js
python3 araclar/patch-invoice-qr.py service "$W"/assets/index-*.js
python3 araclar/patch-invoice-qr.py ui "$W"/assets/main-*.js
python3 araclar/patch-debt-receipt.py service "$W"/assets/index-*.js
python3 araclar/patch-debt-receipt.py ui "$W"/assets/main-*.js
python3 araclar/patch-phone-update-prompt.py "$W"/assets/main-*.js
python3 araclar/patch-phone-lan-update.py "$W"/assets/index-*.js "$W"/assets/main-*.js
node araclar/telefon-yayinla.js --kopya "$W"
echo "hazır: $W ($V)"

for f in "$W"/assets/main-*.js; do python3 araclar/patch-cloud-count.py "$f"; done
for f in "$W"/assets/main-*.js; do python3 araclar/patch-cash-edit.py "$f"; done
python3 araclar/patch-finance-edit.py service "$W"/assets/index-*.js
python3 araclar/patch-finance-edit.py ui "$W"/assets/main-*.js
python3 - "$W"/assets/index-*.js <<'PY'
from pathlib import Path
import sys
phone = Path(sys.argv[1])
s = phone.read_text(encoding="utf8")
desktop = Path("electron/services.js").read_text(encoding="utf8")
start, end = "  function linkInvoicePayment(", "  function deleteInvoicePayment("
phone.write_text(s[:s.index(start)] + desktop[desktop.index(start):desktop.index(end)] + s[s.index(end,s.index(start)):], encoding="utf8")
PY
python3 araclar/patch-movement-host.py "$W"/assets/main-*.js "$W"/assets/index-*.js
