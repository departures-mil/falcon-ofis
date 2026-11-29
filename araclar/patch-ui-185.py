#!/usr/bin/env python3
# v1.85.0: kalibrasyon kayıtları kalabalık yapmasın (masaüstü index-*.js + telefon main-*.js).
#   python3 araclar/patch-ui-185.py <paket.js>
# Kalibrasyon hareketi = açıklaması «⚖» ile başlayan ve «)» ile bitmeyen hareket (açılış bakiyesi «… (kalibrasyon)» görünür kalır).
# - Kasa listesi: kalibrasyonlar varsayılan olarak GİZLİ; süzgeçte «⚖️ Kalibrasyonlar» seçilince yalnız onlar,
#   arama yazılınca da görünürler. Bakiye değişmez (hareket duruyor), listedeki giriş / çıkış toplamına girmez.
# - Ana sayfa «son hareketler», «belgesi eksik çıkışlar» ve günlük özet: kalibrasyonlar sayılmaz.
import re, sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-185-kalibrasyon' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

KAL = "(COALESCE(t.description,'') LIKE '⚖%' AND COALESCE(t.description,'') NOT LIKE '%)')"


def rep(a, b):
    global s
    if s.count(a) != 1:
        sys.exit('çapa %d kez: %s (%s)' % (s.count(a), a[:70], p))
    s = s.replace(a, b)


# 1) Kasa listesi sorgusu
rep("OR (substr(?, 1, 3) = 'pm:' AND t.direction = 'out'",
    "OR (? = 'kal' AND " + KAL + ") OR (substr(?, 1, 3) = 'pm:' AND t.direction = 'out'")
rep("AND (? = '' OR t.date >= ?) AND (? = '' OR t.date <= ?)\n           AND (? = '' OR lower(COALESCE(t.description",
    "AND /* falcon-185-kalibrasyon */ (? = 'kal' OR ? <> '' OR NOT " + KAL + ") AND (? = '' OR t.date >= ?) AND (? = '' OR t.date <= ?)\n           AND (? = '' OR lower(COALESCE(t.description")
s, k = re.subn(r"\[(\w+)\.account,\1\.account,\1\.direction,\1\.direction,\1\.direction,\1\.direction,\1\.direction,\1\.category,\.\.\.([\w$]+),\1\.from,\1\.from,",
               r"[\1.account,\1.account,\1.direction,\1.direction,\1.direction,\1.direction,\1.direction,\1.direction,\1.category,...\2,\1.direction,\1.search,\1.from,\1.from,", s)
if k != 1:
    sys.exit('Kasa sorgu değişkenleri bulunamadı (%d): %s' % (k, p))

# 2) süzgeç seçeneği
s, k = re.subn(r"(FalconE\(`option`,\{value:`sc`\},[\w$]+\(`shamcash\.filter`\)\))",
               r"\1,FalconE(`option`,{value:`kal`},({en:`⚖️ Calibrations`,ar:`⚖️ المعايرات`})[document.documentElement.lang]||`⚖️ Kalibrasyonlar`)", s)
if k != 1:
    sys.exit('süzgeç seçeneği bulunamadı (%d): %s' % (k, p))

# 3) ana sayfa son hareketler
rep("LEFT JOIN people p ON p.id = t.person_id ORDER BY t.date DESC, t.id DESC LIMIT 8`",
    "LEFT JOIN people p ON p.id = t.person_id WHERE NOT " + KAL + " ORDER BY t.date DESC, t.id DESC LIMIT 8`")
# 4) belgesi eksik çıkışlar
rep("WHERE t.direction = 'out' AND t.category <> 'transfer'\n           AND NOT EXISTS (SELECT 1 FROM receipts r",
    "WHERE t.direction = 'out' AND t.category <> 'transfer' AND NOT " + KAL + "\n           AND NOT EXISTS (SELECT 1 FROM receipts r")
# 5) günlük özet
rep("WHERE t.date = ? AND t.category <> 'transfer' AND COALESCE(t.info_only, 0) = 0 GROUP BY t.direction, a.currency_code",
    "WHERE t.date = ? AND t.category <> 'transfer' AND COALESCE(t.info_only, 0) = 0 AND NOT " + KAL + " GROUP BY t.direction, a.currency_code")

open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
