#!/bin/sh
# Falcon Ofis — yayını yalnız GitHub üzerinden başlatır ve durumu izler (gh CLI + GitHub oturumu gerekir).
# Kullanım: sh araclar/yayin-baslat.sh [sürüm]
# KURAL: Yayın GitHub'dan yapılır. Yerel bilgisayara önce hiçbir şey kopyalanmaz; kullanıcı uygulama içinde
# güncellemeyi (Güncelle / Şimdi kur ve yeniden aç) etkinleştirdiğinde program kendi sürümünü GitHub'dan çeker.
# Sıra: son etiket → açık iş → GitHub main'de package.json sürümü (dal taşıması zaten yapılmış olmalı)
#       → dispatch → status takibi → verify (etiket, latest.json, Windows kurulum, APK, telefon kanalı)
set -e
command -v gh >/dev/null || { echo "Open WebUI: use falcon_release(action=check), then publish with snapshot. No gh here." >&2; exit 1; }
V="${1:-$(node -p "require('./package.json').version")}"
R=departures-mil/falcon-ofis
W=release.yml

echo "== sürüm: v$V =="
latest=$(gh api "repos/$R/releases/latest" --jq .tag_name 2>/dev/null || echo "?")
echo "son etiket: $latest"
[ "$latest" = "v$V" ] && { echo "v$V zaten yayında — aynı etiketi ikinci kez yayımlamıyorum."; exit 0; }

busy=$(gh run list --repo "$R" --workflow "$W" --limit 5 --json status --jq '[.[]|select(.status=="queued" or .status=="in_progress")]|length')
echo "açık yayın işi: $busy"
[ "$busy" != "0" ] && { echo "Devam eden yayın var; önce onu bitir."; exit 1; }

# GitHub ana dalı bu sürümü içeriyor mu? (yerel commit'ler GitHub'a taşınmadan yayın başlatılmaz)
mainv=$(gh api "repos/$R/contents/package.json?ref=main" -H "Accept: application/vnd.github.raw" --jq .version 2>/dev/null || echo "?")
echo "GitHub main sürümü: $mainv"
if [ "$mainv" != "$V" ]; then
  echo "GitHub main hâlâ $mainv; bu sürümün commit'leri önce main'e taşınmalı (git push origin HEAD:main). Yayın başlatılmadı."
  exit 1
fi

echo "tetikleniyor: $W (ref=main)"
gh api -X POST "repos/$R/actions/workflows/$W/dispatches" -f ref=main

for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
  sleep 30
  st=$(gh run list --repo "$R" --workflow "$W" --limit 1 --json databaseId,status,conclusion,displayTitle)
  echo "$st"
  case "$st" in
    *'"status":"completed"'*) break;;
  esac
done

echo "== doğrulama (GitHub) =="
gh api "repos/$R/releases/tags/v$V" --jq '.tag_name, (.assets[].name)' || echo "v$V sürümü henüz görünmüyor"
gh api "repos/$R/contents/guncelleme/telefon.json?ref=main" -H "Accept: application/vnd.github.raw" --jq .version 2>/dev/null || true
