#!/usr/bin/env python3
# v1.82.0: kayıt ayrıntısındaki Sham Cash dekont kutusu — dekont oluşturma tarihi + «Diğer alanlar» (dekonttaki bilinmeyen etiketler,
# rakamlı olanlarda Kopyala). Masaüstü index-*.js + telefon main-*.js (1.65 yamasının FalconScDocRows'u).
#   python3 araclar/patch-ui-182.py <paket.js>
import sys
p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-182-docrows' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)
old = "row(`docNote`,d.note&&d.note!==`-`?d.note:null)):null,"
new = ("row(`docNote`,d.note&&d.note!==`-`?d.note:null),row(`generated`,d.generated,!0)/*falcon-182-docrows*/,"
       "d.extra&&typeof d.extra===`object`&&Object.keys(d.extra).length?FalconE(`div`,{className:`muted`,style:{fontSize:12,marginTop:6}},L(`extraFields`)):null,"
       "...Object.keys(d.extra&&typeof d.extra===`object`?d.extra:{}).map(k=>FalconE(FalconScRow,{key:`x`+k,label:k,value:String(d.extra[k]),copy:/\\d{4,}/.test(String(d.extra[k]))?String(d.extra[k]):void 0,ltr:!0}))):null,")
if s.count(old) != 1:
    sys.exit('dekont kutusu bulunamadı (%d): %s' % (s.count(old), p))
s = s.replace(old, new)
# giriş kaydında başlık / tutar işareti / ad etiketi (eskiden her kayıt «ödeme», eksi ve «Alıcının adı» görünüyordu)
pairs = [
    ("FalconE(Y,{value:-t.amount,code:t.currency_code,colored:!0,sign:!0})", "FalconE(Y,{value:t.direction===`in`?t.amount:-t.amount,code:t.currency_code,colored:!0,sign:!0})"),
    ("FalconE(FalconScRow,{label:tr(`shamcash.name`),value:t.sc_name})", "FalconE(FalconScRow,{label:t.direction===`in`&&window.FalconShamDekont?window.FalconShamDekont.t(`from_name`):tr(`shamcash.name`),value:t.sc_name})"),
    ("title:tr(`shamcash.title`),onClose:onClose,footer:", "title:t.direction===`in`&&window.FalconShamDekont?window.FalconShamDekont.t(`inTitle`):tr(`shamcash.title`),onClose:onClose,footer:"),
]
import re
for a, b in pairs:
    rx = re.escape(a).replace('Y', '([\\w$]+)', 1) if a.startswith('FalconE(Y') else re.escape(a)
    m = re.search(rx, s)
    if not m:
        sys.exit('Sham Cash görünümü bulunamadı: ' + a[:40] + ' ' + p)
    if a.startswith('FalconE(Y'):
        b = b.replace('FalconE(Y,', 'FalconE(' + m.group(1) + ',', 1)
    s = s[:m.start()] + b + s[m.end():]
open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
