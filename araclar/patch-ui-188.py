#!/usr/bin/env python3
# 1.88.0 DERİN ARAMA HER YERDE + SABİT ARAMA KUTUSU. Masaüstü index-*.js ve telefon main-*.js (aynı kod; kısa adlar regex ile).
#   python3 araclar/patch-ui-188.py <bundle.js>   (zaten yamalıysa atlar)
# 1) Kasa sayfasının arama kutusu: SQL LIKE yerine window.FalconDeepSearch.rows (her alan, her harf: açıklama, kişi, dekont metni,
#    Notum, işlem no, tutar, tarih…; ek / eş anlam / yazım hatası toleransı). Arama doluyken 1000 satır sınırı kalkar.
# 2) Kişiler sayfasının arama kutusu: aynı (ad, telefon, iletişim, not… her alan).
# 3) Üst çubuktaki «Ara» düğmesi SABİT bir arama kutusu görünümünde (her sayfada, ana ekranda da): tıklayınca / yazmaya başlayınca
#    Ctrl K penceresi yazılan harfle açılır. `falcon-search` olayı metin taşıyabilir (detail). Eklenti yoksa eski davranış.
import re
import sys

p = sys.argv[1]
s = open(p, encoding='utf-8').read()
if 'falcon-188-derin' in s:
    print('zaten yamalı:', p)
    sys.exit(0)


def rep(a, b, n=1):
    global s
    c = s.count(a)
    if c != n:
        sys.exit('bulunamadı (%d): %s … %s' % (c, p, a[:90]))
    s = s.replace(a, b)


DQ = 'window.FalconDeepSearch&&window.FalconDeepSearch.rows&&String(o.search||``).trim()'

# 1) Kasa
rep("ORDER BY t.date DESC, t.id DESC LIMIT 1000`,[o.account,o.account,",
    "ORDER BY t.date DESC, t.id DESC LIMIT ${/* falcon-188-derin */(%s)?1e6:1000}`,[o.account,o.account," % DQ)
rep("o.direction,o.search,o.from,o.from,o.to,o.to,o.search,o.search]",
    "o.direction,o.search,o.from,o.from,o.to,o.to,(%s)?``:o.search,(%s)?``:o.search]" % (DQ, DQ))
m = re.search(r",y=\(0,(\w+)\.useMemo\)\(\(\)=>\{let e=\{\};for\(let t of v\|\|\[\]\)t\.info_only\|\|\(e\[t\.currency_code\]\?\?=\{in:0,out:0\},e\[t\.currency_code\]\[t\.direction\]\+=t\.amount\);return e\},\[v\]\)", s)
if not m:
    sys.exit('Kasa toplamları bulunamadı: ' + p)
s = s.replace(m.group(0), ",y=(v=(%s)?window.FalconDeepSearch.rows(v,o.search,`cash`):v,%s)" % (DQ, m.group(0)[3:]), 1)

# 2) Kişiler
m = re.search(r"(\w+)=(\w+)\(\(\)=>(\w+)\(`SELECT \* FROM people WHERE \? = '' OR lower\(name \|\| ' ' \|\| COALESCE\(phone,''\) \|\| ' ' \|\| COALESCE\(contacts,''\)\) LIKE '%' \|\| lower\(\?\) \|\| '%' ORDER BY name COLLATE NOCASE`,\[r,r\]\),\[r\]\)", s)
if not m:
    sys.exit('Kişiler araması bulunamadı: ' + p)
PD = 'window.FalconDeepSearch&&window.FalconDeepSearch.rows&&String(r||``).trim()'
new = ("%s=(lq=>(%s)?window.FalconDeepSearch.rows(lq,r,`people`):lq)(%s(()=>%s(`SELECT * FROM people WHERE ? = '' OR lower(name || ' ' || COALESCE(phone,'') || ' ' || COALESCE(contacts,'')) LIKE '%%' || lower(?) || '%%' ORDER BY name COLLATE NOCASE`,(%s)?[``,``]:[r,r]),[r]))"
       % (m.group(1), PD, m.group(2), m.group(3), PD))
s = s.replace(m.group(0), new, 1)

# 3) Sabit arama kutusu + yazılan harfle açılış
rep("o=function(){setOpen(!0)};window.addEventListener(`keydown`,k);window.addEventListener(`falcon-search`,o);",
    "o=function(e){if(e&&typeof e.detail===`string`)window.__falconSearchInit=e.detail;setOpen(!0)};window.addEventListener(`keydown`,k);window.addEventListener(`falcon-search`,o);")
m = re.search(r"\(0,(\w+)\.jsxs\)\(`button`,\{type:`button`,className:`btn ghost top-act search-act`,title:FX\.t\(`searchTip`\),onClick:function\(\)\{setOpen\(!0\)\},children:\[FX\.ICON\(`search`,16\),\(0,\w+\.jsx\)\(`span`,\{className:`top-act-label`,children:FX\.t\(`search`\)\}\),\(0,\w+\.jsx\)\(`kbd`,\{className:`fx-kbd`,children:`Ctrl K`\}\)\]\}\)", s)
if not m:
    sys.exit('arama düğmesi bulunamadı: ' + p)
X = m.group(1)
btn = ("(0,%s.jsxs)(`button`,{type:`button`,className:`btn ghost top-act search-act`+(window.FalconDeepSearch&&window.FalconDeepSearch.placeholder?` fx-fixsearch`:``),title:FX.t(`searchTip`),"
       "onClick:function(){setOpen(!0)},onKeyDown:function(e){if(e.key&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();window.__falconSearchInit=e.key;setOpen(!0)}},"
       "children:[FX.ICON(`search`,16),(0,%s.jsx)(`span`,{className:`top-act-label fx-fs-ph`,children:window.FalconDeepSearch&&window.FalconDeepSearch.placeholder?window.FalconDeepSearch.placeholder():FX.t(`search`)}),(0,%s.jsx)(`kbd`,{className:`fx-kbd`,children:`Ctrl K`})]})"
       % (X, X, X))
s = s.replace(m.group(0), btn, 1)
m = re.search(r"function FalconSearchPanel\(o\)\{var i18=\w+\(\),tr=i18\.t,app=\w+\(\),nav=\w+\(\),s1=\(0,(\w+)\.useState\)\(``\)", s)
if not m:
    sys.exit('arama penceresi bulunamadı: ' + p)
s = s.replace(m.group(0), m.group(0)[:-4] + "(function(){var x=window.__falconSearchInit||``;window.__falconSearchInit=``;return x})", 1)
# imleç yazının sonuna
rep("setTimeout(function(){inRef.current&&inRef.current.focus()},30);",
    "setTimeout(function(){var el=inRef.current;if(el){el.focus();try{var n=el.value.length;el.setSelectionRange(n,n)}catch(e){}}},30);")

open(p, 'w', encoding='utf-8').write(s)
print('yamalandı:', p)
