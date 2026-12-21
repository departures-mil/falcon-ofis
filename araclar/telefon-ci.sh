#!/bin/sh
# Telefon paketini hazırlar (GitHub Actions `release.yml`; elle de çalışır, depo kökünden):
#   OZEL_ANAHTAR=<ozel-anahtar.pem> sh araclar/telefon-ci.sh
# package.json sürümü guncelleme/telefon.json'dakinden farklıysa: son 5 telefon paketini git geçmişinden toplar (YAMA_TABAN),
# www'yi telefon-hazirla.sh ile üretir, telefon-yayinla.js ile imzalar. TELEFON_WWW ve TELEFON_APK hazır derlemeyi kullanır.
#   commit A (paketler) → node araclar/telefon-yayinla.js --cdn <A> → commit B.  Çıkış 0 + «GEREKSIZ» = yapılacak iş yok.
# Git geçmişi tam olmalı (fetch-depth: 0). TELEFON_SURUM ile sürüm zorlanabilir (deneme).
set -e
V="${TELEFON_SURUM:-$(node -p "require('./package.json').version")}"
ESKI=$(node -p "require('./guncelleme/telefon.json').version")
[ "$V" = "$ESKI" ] && { echo "GEREKSIZ: telefon zaten $V"; exit 0; }
[ -s "${OZEL_ANAHTAR:-}" ] || { echo "HATA: imza anahtarı yok (OZEL_ANAHTAR)"; exit 1; }
APKV=$(node -p "require('./guncelleme/telefon.json').apkVersion || ''")
MINS=$(node -p "require('./guncelleme/telefon.json').minShell || 0")
# The launcher name is part of the Android package, so shell 9 needs an APK update.
[ "$MINS" -ge 11 ] || MINS=11
T=$(mktemp -d "${TMPDIR:-/tmp}/telefon-ci.XXXXXX")
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/taban"
# son 5 sürümün paketleri (en yenisi guncelleme/'de; öncekiler git geçmişinde)
cp "guncelleme/telefon-$ESKI.fopk" "$T/taban/"
n=1; sha=""
git log --no-renames --format='@%H' --diff-filter=A --name-only -- 'guncelleme/telefon-[0-9]*.fopk' | while read -r l; do
  case "$l" in
    @*) sha="${l#@}" ;;
    guncelleme/telefon-*.fopk)
      f="${l#guncelleme/}"
      [ -e "$T/taban/$f" ] && continue
      [ "$f" = "telefon-$V.fopk" ] && continue
      [ "$n" -ge 5 ] && break
      git show "$sha:$l" > "$T/taban/$f" && n=$((n + 1)) ;;
  esac
done
# APK'yı kuranların www'si OTA paketinden farklı olabilir (1.83.0): o sürümün tabanı APK'nın gömülü www'sidir
APK=""
if [ -n "$APKV" ] && [ -f "guncelleme/Falcon-Ofis-v$APKV.apk" ]; then
  APK="$T/Falcon-Ofis-v$APKV.apk"; cp "guncelleme/Falcon-Ofis-v$APKV.apk" "$APK"
  if [ -e "$T/taban/telefon-$APKV.fopk" ] || [ "$(ls "$T/taban" | wc -l)" -lt 5 ]; then
    mkdir -p "$T/apk"; (cd "$T/apk" && unzip -q "$APK" 'assets/www/*')
    node -e "const p=require('./electron/update-pack'),fs=require('fs'),path=require('path');const w='$T/apk/assets/www';fs.writeFileSync('$T/taban/telefon-$APKV.fopk',p.createPack('$APKV',p.listFiles(w).map(r=>({path:r,file:path.join(w,r)}))))"
  fi
fi
echo "tabanlar: $(ls "$T/taban" | tr '\n' ' ')"
WWW=${TELEFON_WWW:-"$T/www"}
if [ -z "${TELEFON_WWW:-}" ]; then sh araclar/telefon-hazirla.sh "$WWW" "$V"; fi
if [ -n "${TELEFON_APK:-}" ]; then APK="$TELEFON_APK"; APKV="$V"; fi
NOTES=$(node -p "require('./release-notes.json').tr")
if [ -n "$APK" ]; then
  YAMA_TABAN="$T/taban" APK_VERSION="$APKV" node araclar/telefon-yayinla.js "$V" "$WWW" "$NOTES" "$APK" "$MINS"
else
  YAMA_TABAN="$T/taban" node araclar/telefon-yayinla.js "$V" "$WWW" "$NOTES" "" "$MINS"
fi
echo "HAZIR: telefon $V"
