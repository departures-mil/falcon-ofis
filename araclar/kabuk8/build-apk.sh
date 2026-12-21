#!/bin/bash
# APK kabuk 8 (v1.89.3): ortak çevrimdışı paket deposu — bütün APK'lar çeviri/OCR paketlerini /sdcard/ClaudeCevrimdisiPaketler/yerel-zeka-telefon'dan
# kullanır (ortak-cekirdek web/yerel-zeka/telefon/ORTAK-DEPO.md). window.FcPaketDeposu (FalconDepo.attach, FalconNative.attach başında),
# MainActivity$Client.shouldInterceptRequest başında FcPaketDeposu.kesisim(req) (https://fc-depo.invalid/<parça>), MANAGE_EXTERNAL_STORAGE.
# Kabuk 7'nin her şeyi (FalconWork ön plan servisi, Paylaş) aynen. level() = 8.
#   bash araclar/kabuk8/build-apk.sh <taban.apk (kabuk 7–10)> <telefon www> <sürüm> <android-imza.jks> <şifre.txt> <çıktı klasörü> [anahtar-şifresi.txt]
# Araçlar ($T, vars. /home/claude/apk/tools): apktool 2.9.3 (`apktool` komutu), build-tools 34 (android-14/), platform 34 (android-34/android.jar).
# Taban kabuk 6'nın classes3'ü (FalconShare + ShareActivity) atılır; kabuk 7 sınıfları (FalconShare, ShareActivity, FalconWork) yeni classes3.dex.
# Manifest: FOREGROUND_SERVICE + FOREGROUND_SERVICE_DATA_SYNC izinleri, FalconWork servisi (dataSync). İmza: aynı anahtar. Anahtar / şifre depoya GİRMEZ.
set -euo pipefail
BASE="$1"; WWW="$2"; V="$3"; JKS="$4"; PWF="$5"; OUT="$6"; KEY_PWF="${7:-$PWF}"
T=${T:-/home/claude/apk/tools}
BT=${ANDROID_BUILD_TOOLS:-$T/android-14}
AJ=${ANDROID_PLATFORM_JAR:-$T/android-34/android.jar}
apktool_run() {
  if [ -n "${APKTOOL_JAR:-}" ]; then java -jar "$APKTOOL_JAR" "$@"; else apktool "$@"; fi
}
[[ "$V" =~ ^[1-9][0-9]*\.(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)$ ]] || { echo "Geçersiz APK sürümü: $V"; exit 1; }
D=$(cd "$(dirname "$0")" && pwd); W=$(mktemp -d /tmp/kabuk8.XXXX)
trap 'rm -rf "$W"' EXIT
VC=$(echo "$V" | awk -F. '{printf "%d", $1*10000+$2*100+$3}')
for f in paylas-falcon.js shamcash-falcon.js hizli-guncelleme.js otoboy-falcon.js yz/fc-ortak-depo-telefon.js; do
  [ -f "$WWW/assets/$f" ] && grep -q "assets/$f" "$WWW/index.html" || { echo "HATA: www'de $f yok — önce telefon-hazirla.sh"; exit 1; }
done
grep -q '\.busy(' "$WWW/assets/paylas-falcon.js" || { echo "HATA: Paylaş ön plan servisi çağrısı eksik"; exit 1; }
echo "taban $BASE → $V (versionCode $VC), iş klasörü $W"
apktool_run d -f -o "$W/dec" "$BASE" >/dev/null
OLDV=$(grep -o "versionName: .*" "$W/dec/apktool.yml" | awk '{print $2}' | tr -d "'")
OLD_CODE=$(awk '/^[[:space:]]+versionCode:/ {gsub(/\047/, "", $2); print $2}' "$W/dec/apktool.yml")
[[ "$OLD_CODE" =~ ^[0-9]+$ ]] && (( VC > OLD_CODE && VC <= 2100000000 )) || { echo "APK versionCode artmalı: $OLD_CODE → $VC"; exit 1; }
SHELL_HEX=$(sed -n 's/^\.field static final SHELL:I = 0x\([789ab]\)$/\1/p' "$W/dec/smali/com/falcon/ofis/BuildInfo.smali")
[[ -n "$SHELL_HEX" ]] || { echo "HATA: taban kabuk 7–10 olmalı"; exit 1; }
echo "taban sürüm $OLDV (kabuk $((16#$SHELL_HEX)))"
python3 - "$W/dec" "$VC" "$V" <<'PY'
import sys, re
d, vc, v = sys.argv[1:4]
p = d + '/AndroidManifest.xml'; s = open(p, encoding='utf8').read()
def app_label(match):
    tag = re.sub(r'\s+android:label="[^"]*"', '', match.group())
    return tag.replace('>', ' android:label="Falcon Office">', 1)

s, applications = re.subn(r'<application\b[^>]*>', app_label, s)
assert applications == 1
for activity in ('MainActivity', 'ShareActivity'):
    pattern = r'<activity\b(?=[^>]*android:name="(?:com\.falcon\.ofis)?\.' + activity + r'")[^>]*>'
    s, activities = re.subn(pattern, app_label, s)
    assert activities == 1, activity
s = re.sub(r'android:label="Falcon Ofis(?: 2)?"', 'android:label="Falcon Office"', s)

for perm in ('android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_DATA_SYNC', 'android.permission.MANAGE_EXTERNAL_STORAGE'):
    if perm not in s:
        s = s.replace('    <uses-permission android:name="android.permission.INTERNET"/>', '    <uses-permission android:name="android.permission.INTERNET"/>\n    <uses-permission android:name="%s"/>' % perm, 1)
svc = '        <service android:exported="false" android:foregroundServiceType="dataSync" android:name="com.falcon.ofis.FalconWork"/>\n'
if 'FalconWork' not in s:
    s = s.replace('    </application>', svc + '    </application>', 1)
invoice = """        <activity android:exported="true" android:name="com.falcon.ofis.InvoiceLinkActivity" android:noHistory="true">
            <intent-filter>
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <category android:name="android.intent.category.BROWSABLE"/>
                <data android:scheme="falcon-ofis" android:host="invoice"/>
            </intent-filter>
        </activity>
"""
if 'com.falcon.ofis.InvoiceLinkActivity' not in s:
    assert s.count('    </application>') == 1
    s = s.replace('    </application>', invoice + '    </application>', 1)
assert 'ShareActivity' in s and 'android.intent.action.SEND_MULTIPLE' in s and 'FalconWork' in s and 'FOREGROUND_SERVICE_DATA_SYNC' in s and 'MANAGE_EXTERNAL_STORAGE' in s
open(p, 'w', encoding='utf8').write(s)
y = d + '/apktool.yml'; t = open(y, encoding='utf8').read()
t = re.sub(r"versionCode: '?\d+'?", "versionCode: %s" % vc, t)
t = re.sub(r"versionName: .*", "versionName: %s" % v, t)
open(y, 'w', encoding='utf8').write(t)
PY
sed -i "s/\"${OLDV//./\\.}\"/\"$V\"/g" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali" "$W/dec/smali/com/falcon/ofis/MainActivity.smali"
if [ "$SHELL_HEX" = 7 ]; then
sed -i 's/^\.field static final SHELL:I = 0x7/.field static final SHELL:I = 0x8/' "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
python3 - "$W/dec" <<'PY'
import sys, glob
d = sys.argv[1]
def method(path, sig, fn):
    s = open(path, encoding='utf8').read(); i = s.find(sig); assert i >= 0, (path, sig); j = s.find('.end method', i)
    blk = s[i:j]; nb = fn(blk); assert nb != blk, (path, sig); s = s[:i] + nb + s[j:]; open(path, 'w', encoding='utf8').write(s)
method(d + '/smali/com/falcon/ofis/MainActivity$Bridge.smali', '.method public shellLevel()I', lambda b: b.replace('const/4 v0, 0x7', 'const/16 v0, 0x8'))
fn = glob.glob(d + '/smali*/com/falcon/ofis/FalconNative.smali')[0]
method(fn, '.method public level()I', lambda b: b.replace('const/4 v0, 0x7', 'const/16 v0, 0x8'))
sh = '    invoke-static {p0, p1}, Lcom/falcon/ofis/FalconShare;->attach(Landroid/app/Activity;Landroid/webkit/WebView;)V\n'
method(fn, '.method public static attach(Landroid/app/Activity;Landroid/webkit/WebView;)V', lambda b: b.replace(sh, '    invoke-static {p0, p1}, Lcom/falcon/ofis/FalconDepo;->attach(Landroid/app/Activity;Landroid/webkit/WebView;)V\n\n' + sh, 1))
cl = d + '/smali/com/falcon/ofis/MainActivity$Client.smali'
def kes(b):
    k = '    .prologue\n'
    assert b.count(k) == 1 and '.locals 6' in b
    return b.replace(k, k + '''    invoke-static {p2}, Lcom/departuresmil/ortak/FcPaketDeposu;->kesisim(Landroid/webkit/WebResourceRequest;)Landroid/webkit/WebResourceResponse;

    move-result-object v0

    if-eqz v0, :fc_depo_yok

    return-object v0

    :fc_depo_yok
''', 1)
method(cl, '.method public shouldInterceptRequest(Landroid/webkit/WebView;Landroid/webkit/WebResourceRequest;)Landroid/webkit/WebResourceResponse;', kes)
assert 'FalconDepo;->attach' in open(fn, encoding='utf8').read()
print('smali tamam')
PY
fi
if [ "$SHELL_HEX" != b ]; then
python3 - "$W/dec" <<'PY10'
from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
info = root / 'smali/com/falcon/ofis/BuildInfo.smali'
content, replacements = re.subn(r'SHELL:I = 0x[89a](?=\s)', 'SHELL:I = 0xb', info.read_text())
assert replacements == 1
info.write_text(content)
bridges = [
    (root / 'smali/com/falcon/ofis/MainActivity$Bridge.smali', 'shellLevel'),
    (next(root.glob('smali*/com/falcon/ofis/FalconNative.smali')), 'level'),
]
for path, name in bridges:
    content = path.read_text()
    pattern = r'(\.method public ' + name + r'\(\)I(?:(?!\.end method).)*?const/16 v0, )0x[89a](?=\s)'
    content, replacements = re.subn(pattern, r'\g<1>0xb', content, count=1, flags=re.S)
    assert replacements == 1, (path, name)
    path.write_text(content)
lan = next(root.glob('smali*/com/falcon/ofis/FalconLan.smali'))
content, count = re.subn(r'invoke-virtual (\{\w+\}), Ljava/net/URL;->openConnection\(\)Ljava/net/URLConnection;', r'invoke-static \1, Lcom/falcon/ofis/FalconWifi;->open(Ljava/net/URL;)Ljava/net/URLConnection;', lan.read_text())
assert count == 1
lan.write_text(content)
PY10
fi
grep -q "SHELL:I = 0xb" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
grep -q "\"$V\"" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
rm -rf "$W/dec/smali_classes3"   # kabuk 7 sınıfları → yeni classes3.dex (kabuk 7 + FalconDepo + FcPaketDeposu)
rm -rf "$W/dec/assets/www" && mkdir -p "$W/dec/assets/www" && cp -r "$WWW"/. "$W/dec/assets/www/" && rm -f "$W/dec/assets/www/.fopk-head.json"
mkdir -p "$W/cls" "$W/dex" "$W/stub/com/falcon/ofis"
printf 'package com.falcon.ofis;\npublic class MainActivity extends android.app.Activity {}\n' > "$W/stub/com/falcon/ofis/MainActivity.java"
printf 'package com.falcon.ofis;\npublic class FalconNative { static android.content.SharedPreferences prefs(android.content.Context c) { return null; } }\n' > "$W/stub/com/falcon/ofis/FalconNative.java"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" -cp "$AJ" -d "$W/cls" -sourcepath "$D/java:$W/stub" "$D"/java/com/falcon/ofis/*.java "$D"/java/com/departuresmil/ortak/*.java "$W"/stub/com/falcon/ofis/*.java
rm -f "$W/cls/com/falcon/ofis/MainActivity.class" "$W/cls/com/falcon/ofis/FalconNative.class"
ls "$W/cls/com/falcon/ofis/FalconWork.class" "$W/cls/com/falcon/ofis/FalconShare.class" "$W/cls/com/falcon/ofis/ShareActivity.class" "$W/cls/com/falcon/ofis/InvoiceLinkActivity.class" "$W/cls/com/falcon/ofis/FalconDepo.class" "$W/cls/com/departuresmil/ortak/FcPaketDeposu.class" >/dev/null
"$BT/d8" --min-api 23 --lib "$AJ" --output "$W/dex" "$W/cls"/com/falcon/ofis/*.class "$W/cls"/com/departuresmil/ortak/*.class
apktool_run b --use-aapt2 -a "$BT/aapt2" "$W/dec" -o "$W/unsigned-base.apk" >/dev/null
python3 - "$W" <<'PY'
import zipfile, sys
w = sys.argv[1]
src = zipfile.ZipFile(w + '/unsigned-base.apk'); out = zipfile.ZipFile(w + '/unsigned.apk', 'w')
names = [i.filename for i in src.infolist()]
assert 'classes3.dex' not in names, 'classes3 atılmamış'
for info in src.infolist():
    if info.filename.startswith('META-INF/'): continue
    out.writestr(info, src.read(info.filename))
zi = zipfile.ZipInfo('classes3.dex', date_time=(2026, 11, 30, 0, 0, 0)); zi.compress_type = zipfile.ZIP_DEFLATED
out.writestr(zi, open(w + '/dex/classes.dex', 'rb').read()); out.close()
print('classes3.dex eklendi; dex:', [n for n in names if n.endswith('.dex')])
PY
mkdir -p "$OUT"
apk="$OUT/Falcon-Ofis-v$V.apk"
"$BT/zipalign" -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
"$BT/apksigner" sign --ks "$JKS" --ks-key-alias falcon --ks-pass "file:$PWF" --key-pass "file:$KEY_PWF" --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$apk" "$W/aligned.apk"
fingerprint() { "$BT/apksigner" verify --print-certs "$1" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p'; }
base_cert=$(fingerprint "$BASE")
new_cert=$(fingerprint "$apk")
[[ -n "$base_cert" && "$base_cert" = "$new_cert" ]] || { echo "APK imzası yayımlanmış taban ile uyuşmuyor"; exit 1; }
badging=$("$BT/aapt2" dump badging "$apk")
grep -Fq "package: name='com.falcon.ofis2' versionCode='$VC' versionName='$V'" <<< "$badging"
grep -Fxq "application-label:'Falcon Office'" <<< "$badging"
grep -Eq "^launchable-activity: name='com\.falcon\.ofis\.MainActivity'[[:space:]]+label='Falcon Office'" <<< "$badging"
manifest=$("$BT/aapt2" dump xmltree "$apk" --file AndroidManifest.xml)
grep -Fq 'com.falcon.ofis.InvoiceLinkActivity' <<< "$manifest"
grep -Fq 'falcon-ofis' <<< "$manifest"
if grep -Eq ':label.*="Falcon Ofis( 2)?"' <<< "$manifest"; then
  echo "Android etiketlerinden biri eski uygulama adını kullanıyor"; exit 1
fi
python3 - "$WWW" "$apk" <<'PY'
from pathlib import Path
from zipfile import ZipFile
import sys

www = Path(sys.argv[1])
with ZipFile(sys.argv[2]) as apk:
    for file in www.rglob('*'):
        if file.is_file() and file.name != '.fopk-head.json':
            name = 'assets/www/' + file.relative_to(www).as_posix()
            if apk.read(name) != file.read_bytes():
                raise SystemExit(f'APK içeriği hazırlanan arayüzle uyuşmuyor: {name}')
PY
echo "$apk: com.falcon.ofis2, versionCode $VC, sertifika $new_cert"
