#!/bin/bash
# APK kabuk 6 (v1.83.0): «Paylaş → Falcon Ofis» — ShareActivity (ACTION_SEND / SEND_MULTIPLE, PDF + resim) + window.FalconShare.
#   bash araclar/kabuk6/build-apk.sh <taban.apk (kabuk 5, 1.53.0)> <telefon www klasörü> <sürüm> <android-imza.jks> <android-imza-sifre.txt> <çıktı klasörü>
# Araçlar: apktool (apt), Android build-tools 34 + platform 34 (dl.google.com) → $T (vars. /home/claude/apk/tools).
# Taban APK'nın kabuk 5 sınıfları (smali_classes2) olduğu gibi kalır; yeni sınıflar classes3.dex'te. Değişen smali: SHELL / shellLevel / level 5 → 6,
# FalconNative.attach başına FalconShare.attach. İmza: aynı anahtar (a1f2c09c…). Anahtar / şifre depoya GİRMEZ.
set -e
BASE="$1"; WWW="$2"; V="$3"; JKS="$4"; PWF="$5"; OUT="$6"
T=${T:-/home/claude/apk/tools}; BT=$T/android-14; AJ=$T/android-34/android.jar
D=$(cd "$(dirname "$0")" && pwd); W=$(mktemp -d /tmp/kabuk6.XXXX)
VC=$(echo "$V" | awk -F. '{printf "%d", $1*10000+$2*100+$3}')
# v1.83.1: gömülü www eksiksiz mi? (1.83.0'da paylas-falcon.js yoktu → Paylaş sessiz kalıyordu)
for f in paylas-falcon.js shamcash-falcon.js hizli-guncelleme.js; do
  [ -f "$WWW/assets/$f" ] && grep -q "assets/$f" "$WWW/index.html" || { echo "HATA: www'de $f yok — önce telefon-hazirla.sh (eklentileri kopyalar)"; exit 1; }
done
echo "taban $BASE → $V (versionCode $VC), iş klasörü $W"
apktool d -f -o "$W/dec" "$BASE" >/dev/null
OLDV=$(grep -o "versionName: .*" "$W/dec/apktool.yml" | awk '{print $2}' | tr -d "'")
echo "taban sürüm $OLDV"
# 1) manifest: ShareActivity
python3 - "$W/dec" "$VC" "$V" <<'PY'
import sys, re
d, vc, v = sys.argv[1:4]
p = d + '/AndroidManifest.xml'; s = open(p, encoding='utf8').read()
act = '''        <activity android:excludeFromRecents="true" android:exported="true" android:label="Falcon Ofis" android:name="com.falcon.ofis.ShareActivity" android:taskAffinity="" android:theme="@android:style/Theme.Translucent.NoTitleBar">
            <intent-filter android:label="Falcon Ofis">
                <action android:name="android.intent.action.SEND"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <data android:mimeType="application/pdf"/>
                <data android:mimeType="image/*"/>
            </intent-filter>
            <intent-filter android:label="Falcon Ofis">
                <action android:name="android.intent.action.SEND_MULTIPLE"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <data android:mimeType="application/pdf"/>
                <data android:mimeType="image/*"/>
            </intent-filter>
        </activity>
'''
if 'ShareActivity' not in s:
    assert '</application>' in s
    s = s.replace('    </application>', act + '    </application>', 1)
open(p, 'w', encoding='utf8').write(s)
y = d + '/apktool.yml'; t = open(y, encoding='utf8').read()
t = re.sub(r"versionCode: '?\d+'?", "versionCode: '%s'" % vc, t)
t = re.sub(r"versionName: .*", "versionName: %s" % v, t)
open(y, 'w', encoding='utf8').write(t)
PY
# 2) smali: gömülü www sürümü, kabuk seviyesi 6, FalconShare.attach
sed -i "s/\"$OLDV\"/\"$V\"/g" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali" "$W/dec/smali/com/falcon/ofis/MainActivity.smali"
sed -i 's/^\.field static final SHELL:I = 0x5/.field static final SHELL:I = 0x6/' "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
python3 - "$W/dec" <<'PY'
import sys, glob, re
d = sys.argv[1]
def method(path, sig, fn):
    s = open(path, encoding='utf8').read(); i = s.find(sig); assert i >= 0, (path, sig); j = s.find('.end method', i)
    blk = s[i:j]; nb = fn(blk); assert nb != blk, (path, sig); s = s[:i] + nb + s[j:]; open(path, 'w', encoding='utf8').write(s)
method(d + '/smali/com/falcon/ofis/MainActivity$Bridge.smali', '.method public shellLevel()I', lambda b: b.replace('const/4 v0, 0x5', 'const/4 v0, 0x6'))
fn = [f for f in glob.glob(d + '/smali*/com/falcon/ofis/FalconNative.smali')][0]
method(fn, '.method public level()I', lambda b: b.replace('const/4 v0, 0x5', 'const/4 v0, 0x6'))
def att(b):
    m = re.search(r'(\.locals \d+\n)', b); assert m
    return b[:m.end()] + '\n    invoke-static {p0, p1}, Lcom/falcon/ofis/FalconShare;->attach(Landroid/app/Activity;Landroid/webkit/WebView;)V\n' + b[m.end():]
method(fn, '.method public static attach(Landroid/app/Activity;Landroid/webkit/WebView;)V', att)
print('smali tamam', fn)
PY
grep -c "\"$V\"" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
grep -q "SHELL:I = 0x6" "$W/dec/smali/com/falcon/ofis/BuildInfo.smali"
# 3) gömülü www
rm -rf "$W/dec/assets/www" && mkdir -p "$W/dec/assets/www" && cp -r "$WWW"/. "$W/dec/assets/www/" && rm -f "$W/dec/assets/www/.fopk-head.json"
# 4) yeni sınıflar (classes3.dex)
mkdir -p "$W/cls" "$W/dex" "$W/stub/com/falcon/ofis"
printf 'package com.falcon.ofis;\npublic class MainActivity extends android.app.Activity {}\n' > "$W/stub/com/falcon/ofis/MainActivity.java"
printf 'package com.falcon.ofis;\npublic class FalconNative { static android.content.SharedPreferences prefs(android.content.Context c) { return null; } }\n' > "$W/stub/com/falcon/ofis/FalconNative.java"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $AJ -cp $AJ -d "$W/cls" -sourcepath "$D/java:$W/stub" "$D"/java/com/falcon/ofis/*.java "$W"/stub/com/falcon/ofis/*.java 2>&1 | grep -v "warning\|bootstrap\|Note:\|Picked up" || true
rm -f "$W/cls/com/falcon/ofis/MainActivity.class" "$W/cls/com/falcon/ofis/FalconNative.class"
$BT/d8 --min-api 23 --lib $AJ --output "$W/dex" $(find "$W/cls" -name '*.class') 2>&1 | grep -v "Picked up" || true
# 5) paketle + classes3.dex
apktool b --use-aapt2 -a "$BT/aapt2" "$W/dec" -o "$W/unsigned-base.apk" >/dev/null
python3 - "$W" <<'PY'
import zipfile, sys
w = sys.argv[1]
src = zipfile.ZipFile(w + '/unsigned-base.apk'); out = zipfile.ZipFile(w + '/unsigned.apk', 'w')
names = [i.filename for i in src.infolist()]
assert 'classes3.dex' not in names, 'taban zaten classes3 içeriyor'
for info in src.infolist():
    if info.filename.startswith('META-INF/'): continue
    out.writestr(info, src.read(info.filename))
zi = zipfile.ZipInfo('classes3.dex', date_time=(2026, 11, 29, 0, 0, 0)); zi.compress_type = zipfile.ZIP_DEFLATED
out.writestr(zi, open(w + '/dex/classes.dex', 'rb').read()); out.close()
print('classes3.dex eklendi; dex:', [n for n in names if n.endswith('.dex')])
PY
# 6) hizala + imzala
mkdir -p "$OUT"
$BT/zipalign -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
PW=$(tr -d '\r\n' < "$PWF")
$BT/apksigner sign --ks "$JKS" --ks-key-alias falcon --ks-pass "pass:$PW" --key-pass "pass:$PW" --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$OUT/Falcon-Ofis-v$V-yanyana.apk" "$W/aligned.apk"
$BT/apksigner verify --print-certs "$OUT/Falcon-Ofis-v$V-yanyana.apk" | head -3
$BT/apksigner verify --print-certs "$BASE" | head -2
ls -la "$OUT/Falcon-Ofis-v$V-yanyana.apk"
$BT/aapt2 dump xmltree --file AndroidManifest.xml "$OUT/Falcon-Ofis-v$V-yanyana.apk" | grep -n "ShareActivity\|SEND\|versionCode\|versionName" | head
rm -rf "$W"
