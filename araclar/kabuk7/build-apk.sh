#!/bin/bash
# APK kabuk 7 (v1.89): paylaşılan dekont işlenirken ön plan servisi (FalconWork) — program aşağı alınsa / son uygulamalardan kaydırılsa da
# okuma + kayıt biter. window.FalconShare.level() = 7, busy(on, metin).
#   bash araclar/kabuk7/build-apk.sh <taban.apk (kabuk 6, guncelleme/Falcon-Ofis-v1.83.0.apk)> <telefon www> <sürüm> <android-imza.jks> <şifre.txt> <çıktı klasörü>
# Araçlar ($T, vars. /home/claude/apk/tools): apktool 2.9.3 (`apktool` komutu), build-tools 34 (android-14/), platform 34 (android-34/android.jar).
# Taban kabuk 6'nın classes3'ü (FalconShare + ShareActivity) atılır; kabuk 7 sınıfları (FalconShare, ShareActivity, FalconWork) yeni classes3.dex.
# Manifest: FOREGROUND_SERVICE + FOREGROUND_SERVICE_DATA_SYNC izinleri, FalconWork servisi (dataSync). İmza: aynı anahtar. Anahtar / şifre depoya GİRMEZ.
set -e
BASE="$1"; WWW="$2"; V="$3"; JKS="$4"; PWF="$5"; OUT="$6"
T=${T:-/home/claude/apk/tools}; BT=$T/android-14; AJ=$T/android-34/android.jar
D=$(cd "$(dirname "$0")" && pwd); W=$(mktemp -d /tmp/kabuk7.XXXX)
VC=$(echo "$V" | awk -F. '{printf "%d", $1*10000+$2*100+$3}')
for f in paylas-falcon.js shamcash-falcon.js hizli-guncelleme.js otoboy-falcon.js; do
  [ -f "$WWW/assets/$f" ] && grep -q "assets/$f" "$WWW/index.html" || { echo "HATA: www'de $f yok — önce telefon-hazirla.sh"; exit 1; }
done
grep -q "VERSION = '1.89" "$WWW/assets/paylas-falcon.js" || { echo "HATA: paylas-falcon.js 1.89+ değil (busy çağrısı yok)"; exit 1; }
echo "taban $BASE → $V (versionCode $VC), iş klasörü $W"
apktool d -f -o "$W/dec" "$BASE" >/dev/null
OLDV=$(grep -o "versionName: .*" "$W/dec/apktool.yml" | awk '{print $2}' | tr -d "'")
grep -q "SHELL:I = 0x6" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali" || { echo "HATA: taban kabuk 6 değil"; exit 1; }
echo "taban sürüm $OLDV (kabuk 6)"
python3 - "$W/dec" "$VC" "$V" <<'PY'
import sys, re
d, vc, v = sys.argv[1:4]
p = d + '/AndroidManifest.xml'; s = open(p, encoding='utf8').read()
for perm in ('android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_DATA_SYNC'):
    if perm not in s:
        s = s.replace('    <uses-permission android:name="android.permission.INTERNET"/>', '    <uses-permission android:name="android.permission.INTERNET"/>\n    <uses-permission android:name="%s"/>' % perm, 1)
svc = '        <service android:exported="false" android:foregroundServiceType="dataSync" android:name="com.falcon.ofis.FalconWork"/>\n'
if 'FalconWork' not in s:
    s = s.replace('    </application>', svc + '    </application>', 1)
assert 'ShareActivity' in s and 'FalconWork' in s and 'FOREGROUND_SERVICE_DATA_SYNC' in s
open(p, 'w', encoding='utf8').write(s)
y = d + '/apktool.yml'; t = open(y, encoding='utf8').read()
t = re.sub(r"versionCode: '?\d+'?", "versionCode: %s" % vc, t)
t = re.sub(r"versionName: .*", "versionName: %s" % v, t)
open(y, 'w', encoding='utf8').write(t)
PY
sed -i "s/\"$OLDV\"/\"$V\"/g" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali" "$W/dec/smali/com/falcon/ofis/MainActivity.smali"
sed -i 's/^\.field static final SHELL:I = 0x6/.field static final SHELL:I = 0x7/' "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
python3 - "$W/dec" <<'PY'
import sys, glob
d = sys.argv[1]
def method(path, sig, fn):
    s = open(path, encoding='utf8').read(); i = s.find(sig); assert i >= 0, (path, sig); j = s.find('.end method', i)
    blk = s[i:j]; nb = fn(blk); assert nb != blk, (path, sig); s = s[:i] + nb + s[j:]; open(path, 'w', encoding='utf8').write(s)
method(d + '/smali/com/falcon/ofis/MainActivity$Bridge.smali', '.method public shellLevel()I', lambda b: b.replace('const/4 v0, 0x6', 'const/4 v0, 0x7'))
fn = glob.glob(d + '/smali*/com/falcon/ofis/FalconNative.smali')[0]
method(fn, '.method public level()I', lambda b: b.replace('const/4 v0, 0x6', 'const/4 v0, 0x7'))
assert 'FalconShare;->attach' in open(fn, encoding='utf8').read()
print('smali tamam')
PY
grep -q "SHELL:I = 0x7" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
grep -q "\"$V\"" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
rm -rf "$W/dec/smali_classes3"   # kabuk 6 FalconShare / ShareActivity → yeni classes3.dex
rm -rf "$W/dec/assets/www" && mkdir -p "$W/dec/assets/www" && cp -r "$WWW"/. "$W/dec/assets/www/" && rm -f "$W/dec/assets/www/.fopk-head.json"
mkdir -p "$W/cls" "$W/dex" "$W/stub/com/falcon/ofis"
printf 'package com.falcon.ofis;\npublic class MainActivity extends android.app.Activity {}\n' > "$W/stub/com/falcon/ofis/MainActivity.java"
printf 'package com.falcon.ofis;\npublic class FalconNative { static android.content.SharedPreferences prefs(android.content.Context c) { return null; } }\n' > "$W/stub/com/falcon/ofis/FalconNative.java"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $AJ -cp $AJ -d "$W/cls" -sourcepath "$D/java:$W/stub" "$D"/java/com/falcon/ofis/*.java "$W"/stub/com/falcon/ofis/*.java 2>&1 | grep -v "warning\|bootstrap\|Note:\|Picked up" || true
rm -f "$W/cls/com/falcon/ofis/MainActivity.class" "$W/cls/com/falcon/ofis/FalconNative.class"
ls "$W/cls/com/falcon/ofis/FalconWork.class" "$W/cls/com/falcon/ofis/FalconShare.class" "$W/cls/com/falcon/ofis/ShareActivity.class" >/dev/null
$BT/d8 --min-api 23 --lib $AJ --output "$W/dex" $(find "$W/cls" -name '*.class') 2>&1 | grep -v "Picked up" || true
apktool b --use-aapt2 -a "$BT/aapt2" "$W/dec" -o "$W/unsigned-base.apk" >/dev/null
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
$BT/zipalign -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
PW=$(tr -d '\r\n' < "$PWF")
$BT/apksigner sign --ks "$JKS" --ks-key-alias falcon --ks-pass "pass:$PW" --key-pass "pass:$PW" --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$OUT/Falcon-Ofis-v$V.apk" "$W/aligned.apk"
$BT/apksigner verify --print-certs "$OUT/Falcon-Ofis-v$V.apk" | grep SHA-256
$BT/apksigner verify --print-certs "$BASE" | grep SHA-256
ls -la "$OUT/Falcon-Ofis-v$V.apk"
$BT/aapt2 dump xmltree --file AndroidManifest.xml "$OUT/Falcon-Ofis-v$V.apk" | grep -n "FalconWork\|FOREGROUND\|ShareActivity\|versionCode\|versionName" | head
rm -rf "$W"
