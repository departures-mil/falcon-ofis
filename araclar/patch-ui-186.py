#!/usr/bin/env python3
# v1.86.0: Kasalar Arası Aktarım — son seçilen çıkan / giren kasa bir dahaki açılışta varsayılan gelir
# (masaüstü index-*.js + telefon main-*.js).
#   python3 araclar/patch-ui-186.py <paket.js>
# Seçim değişince ve Kaydet'te localStorage['falcon_tr_last'] = {from, to} (bu cihaz) yazılır; pencere açılırken
# kayıtlı kasa hâlâ listede (gizli değil) ise o seçilir, yoksa eski varsayılan. Tutar / açıklama hatırlanmaz, tarih bugün.
import re, sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-186-aktarim' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

HELP = ("/* falcon-186-aktarim */function FalconTrInit(l,d){try{var m=JSON.parse(localStorage.getItem(`falcon_tr_last`)||`{}`),"
        "ok=function(i){return i!=null&&i!==``&&l.some(function(a){return String(a.id)===String(i)})};"
        "if(ok(m.from))d.from_account=Number(m.from);if(ok(m.to))d.to_account=Number(m.to)}catch(x){}return d}"
        "function FalconTrSave(o){try{var m=JSON.parse(localStorage.getItem(`falcon_tr_last`)||`{}`);"
        "if(o.from_account!=null&&o.from_account!==``)m.from=String(o.from_account);"
        "if(o.to_account!=null&&o.to_account!==``)m.to=String(o.to_account);"
        "localStorage.setItem(`falcon_tr_last`,JSON.stringify(m))}catch(x){}}\n")

# 1) başlangıç durumu: useState({from_account:…}) → useState(()=>FalconTrInit(liste,{…}))
rx = re.compile(r"([\w$]+)=[\w$]+\.filter\(e=>!e\.hidden\),\[([\w$]+),([\w$]+)\]=\(0,([\w$]+)\.useState\)\((\{from_account:.*?description:``\})\),([\w$]+)=e=>t=>\3\(")
ms = list(rx.finditer(s))
if len(ms) != 1:
    sys.exit('aktarım durumu bulunamadı (%d): %s' % (len(ms), p))
m = ms[0]
lst, st, setter, fld = m.group(1), m.group(2), m.group(3), m.group(6)
new = m.group(0).replace("useState)(" + m.group(5) + ")", "useState)(()=>FalconTrInit(%s,%s))" % (lst, m.group(5)), 1)
fn = s.rfind('function ', 0, m.start())
s = s[:fn] + HELP + s[fn:m.start()] + new + s[m.end():]


def rep(a, b):
    global s
    if s.count(a) != 1:
        sys.exit('çapa %d kez: %s (%s)' % (s.count(a), a[:70], p))
    s = s.replace(a, b)


# 2) seçim değişince kaydet
for k in ('from_account', 'to_account'):
    rep("onChange:%s(`%s`)" % (fld, k),
        "onChange:ev=>{FalconTrSave({%s:ev.target.value});%s(`%s`)(ev)}" % (k, fld, k))

# 3) Kaydet'te son aktarımın kasaları
s, k = re.subn(r"onSubmit:\(\)=>([\w$]+)\(`transfer`,\{\.\.\." + re.escape(st) + ",",
               lambda mm: "onSubmit:()=>FalconTrSave(%s)||%s(`transfer`,{...%s," % (st, mm.group(1), st), s)
if k != 1:
    sys.exit('aktarım kaydı bulunamadı (%d): %s' % (k, p))

open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
