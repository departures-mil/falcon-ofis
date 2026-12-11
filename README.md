# Falcon Ofis

Ofis / kasa programı: Windows masaüstü (Electron) + Android. Kayıtlar Firebase ve aynı Wi‑Fi üzerinden eşitlenir;
**kayıtlar bu depoda bulunmaz**.

- `electron/` ana süreç kodu, `dist/` derlenmiş arayüz, `build/` simge, `package.json` (sürüm).
- **Güncellemeler (v1.58.0'dan beri): yalnız GitHub Releases** — ortak çekirdek (`departures-mil/ortak-cekirdek`) `latest.json` +
  FCD1 yamalar; kanallar `win-app` (app.asar) ve `win-setup` (NSIS kurulum). Ayrıntı: `CLAUDE.md`.
- `guncelleme/masaustu.json` + `.fopk` yalnızca **eski kurulumlar için köprü** (1.51–1.57 buraya bakar; ≤1.50 Firebase'e bakardı,
  oraya son bir kez köprü konuldu). Yeni sürümler buraya konmaz. Telefon dosyaları (`telefon.json`) değişmedi; telefon kabuğunun kaynağı bu depoda yok.
- İmza anahtarı depoda yoktur (`Falcon Ofis Veri\yayin\anahtar`, geliştiricinin bilgisayarındaki anahtar klasörü).

## Windows ve Android yayını
1. `package.json` sürümünü yükselt, `dist/assets/fc-falcon.js` içindeki `NEWS`'e ve `release-notes.json`'a notları yaz (tr/en/ar).
2. `npm test` → main'e birleştir → `gh api -X POST repos/departures-mil/falcon-ofis/actions/workflows/release.yml/dispatches -f ref=main`.
   İş akışı testten sonra Windows ve Android'i paralel derler. GitHub yayını aynı sürümün Windows kurulumu, imzalı Android
   APK'sı ve iki platformun güncelleme paketleri hazır olduğunda açılır.
3. Windows güncelleyicisi GitHub Releases üzerindeki `latest.json` dosyasını okur. Yayın işi imzalı Android paketini,
   yamaları ve `telefon.json` dosyasını mevcut telefonların kullandığı `main/guncelleme` adresinde etkinleştirir.

**DİKKAT (telefon arayüzünü yeniden derleyenler):** telefon arayüzünün kaynağı bu depoda değil; 1.53.1'deki GitHub
desteği derlenmiş `index-*.js`'e eklendi (`__fgU` / `__fgD` yardımcıları, güncelleme `check` + `install` içinde) ve
`index.html` CSP `connect-src`'ye `https://raw.githubusercontent.com` eklendi. Kaynaktan yeni derleme yapan, bu ikisini
kaynağa da taşımalı; yoksa telefon yine yalnızca Firebase'den alır.

## Kullanım Limitleri (v1.54)
Ayarlar'da eşitleme kartının altında kullanıcının kendi Firebase hesabındaki günlük okuma/yazma/silme sayacı.
Ortak istemci `departures-mil/duyurular/istemci/kullanim.js` → `dist/assets/kullanim.js` ve `electron/kullanim.js` (aynı dosya).
Masaüstünde sayım ana süreçte (`main.js` → `Kullanim.fetchSar`, dosya `kullanim-limit.json`), pencereye `Kullanim.ice` ile aktarılır.
Telefonda `window.fetch` doğrudan izlenir; `araclar/telefon-yayinla.js` iki dosyayı www klasörüne kendisi ekler.

## Asistan Agent
v1.58.0'dan beri masaüstünde ortak çekirdeğin `FC.agent`'ı kullanılır (bağımsız `fc-agent.js` kaldırıldı): üst çubukta ✦, Ayarlar'da kart.
Telefon 1.57.0 www'si hâlâ bağımsız `fc-agent.js` taşır (telefon kaynağı bu depoda değil).
