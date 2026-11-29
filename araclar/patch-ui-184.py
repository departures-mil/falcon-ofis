#!/usr/bin/env python3
# 1.84.0 DERİN GENEL ARAMA: üst çubuktaki «Ara (Ctrl K)» penceresi dist/assets/arama-falcon.js (window.FalconDeepSearch) motorunu kullanır.
# Masaüstü index-*.js ve telefon main-*.js (aynı FX kodu). Eklenti yoksa eski arama aynen çalışır. Kullanım: python3 araclar/patch-ui-184.py <bundle.js>
import sys

p = sys.argv[1]
s = open(p, encoding='utf-8').read()
if 'FalconDeepSearch' in s:
    print('zaten yamalı:', p)
    sys.exit(0)

R = [
    # 1) kaynaklar: her tablonun her alanı + yeni tablolar
    ("Promise.all(FX.SRC.map(function(x){return FX.q(x.sql)}))",
     "(window.FalconDeepSearch&&(FX.SRC=window.FalconDeepSearch.sources(FX)),Promise.all(FX.SRC.map(function(x){return FX.q(x.sql)})))"),
    # 2) eşleştirici (ek / eş anlam / sözlük / yazım hatası / sayı / tarih)
    ("var k=FX.fold(q.trim()),words=k.split(/\\s+/).filter(Boolean),groups=[],flat=[];",
     "var k=FX.fold(q.trim()),words=k.split(/\\s+/).filter(Boolean),groups=[],flat=[],DS=window.FalconDeepSearch,M=DS&&data&&words.length?DS.matcher(q,FX,data):null;"),
    ("for(var i=0;i<list.length&&hits.length<60;i++){var h=list[i];if(h.f===null)h.f=FX.fold(src.text(h.r,ctx));if(words.every(function(w){return h.f.indexOf(w)>=0}))hits.push(h)}",
     "for(var i=0;i<list.length&&(M||hits.length<60);i++){var h=list[i];if(M){var sc=M(h,src,ctx);if(sc>0){h.s=sc;hits.push(h)}continue}if(h.f===null)h.f=FX.fold(src.text(h.r,ctx));if(words.every(function(w){return h.f.indexOf(w)>=0}))hits.push(h)}if(M)hits.sort(function(a,b){return b.s-a.s});"),
    # 3) alt satır: eşleşme görünmüyorsa nerede bulunduğu (ör. «Dekont: …»)
    ("sub:src.sub(h.r,ctx),find:src.find(h.r)}",
     "sub:M?DS.sub(src.sub(h.r,ctx),h):src.sub(h.r,ctx),find:src.find(h.r),s:h.s||0}"),
    # 4) aynı sayfanın grupları birleşir, gruplar en iyi sonuca göre sıralanır; «Eş anlamlılar da arandı» satırı
    ("groups.push({title:``,items:[{kind:`ask`",
     "if(M){var mg=[];groups.forEach(function(g){var o=null;for(var j=0;j<mg.length;j++)if(g.title&&mg[j].title===g.title&&mg[j].items[0].kind!==`page`)o=mg[j];if(o){o.total=(o.total||o.items.length)+(g.total||g.items.length);o.items=o.items.concat(g.items).sort(function(a,b){return(b.s||0)-(a.s||0)}).slice(0,6)}else mg.push(g)});mg.forEach(function(g,j){g.o=j;g.b=g.items[0].kind===`page`?1e9:Math.max.apply(null,g.items.map(function(x){return x.s||0}))});mg.sort(function(a,b){return b.b-a.b||a.o-b.o});groups=mg}"
     "groups.push({title:M?DS.info(M):``,items:[{kind:`ask`"),
]
for a, b in R:
    n = s.count(a)
    if n != 1:
        sys.exit('bulunamadı (%d): %s' % (n, a[:70]))
    s = s.replace(a, b)
open(p, 'w', encoding='utf-8').write(s)
print('yamalandı:', p)
