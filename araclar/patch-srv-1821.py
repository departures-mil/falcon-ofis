#!/usr/bin/env python3
# v1.82.1: scDocFill güvenliği + 1.82.0 hasarının onarımı.
#   python3 araclar/patch-srv-1821.py <electron/services.js | telefon index-*.js>
#  - 'reread' (eski kaydı yeniden okuma): kayıttaki tutar YALNIZ kuruş farkıysa değişir (tam sayı kısmı aynı). 1.82.0'da dekontta tutar yoksa
#    okunan tutar doğrudan kayda yazılıyordu; çevrimdışı okuma binlik / ondalık ayracını karıştırdığında (1,234.56 → 1234556; 12,500 → 12.5) kayıt bozuluyordu.
#  - 'repair' (1.82.1 açılışta bir kez): okuma güvenilirse (çevrimdışı oylama Sham Cash biçimine uydu) ve kayıttaki tutar dekonttaki (yanlış)
#    tutarla aynıysa (kullanıcı değiştirmemiş) ve ikisi arasında en az 10 kat fark varsa tutar düzeltilir; 1.82.0'ın yazdığı anlamsız not
#    («CC» gibi ≤3 harf) doğru notla değişir (Notum / Açıklama da yalnız o anlamsız metinse).
import sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-1821-guard' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

def rep(old, new):
    global s
    if s.count(old) != 1:
        sys.exit('bulunamadı (%d): %s … %s' % (s.count(old), old[:80], p))
    s = s.replace(old, new)

rep("""    const late = mode === 'late';
    const changed = [];
    const out = Object.assign({}, old);""", """    const late = mode === 'late';
    const repair = mode === 'repair' && !!(doc && doc._amount_ok); // falcon-1821-guard
    const changed = [];
    const out = Object.assign({}, old);
    const junkNote = (v) => /^[A-Za-z]{1,3}$/.test(String(v || '').trim());""")
rep("""      if (!take && late && k !== 'read_by') take = true;""", """      if (!take && late && k !== 'read_by') take = true;
      if (!take && mode === 'repair' && k === 'note' && junkNote(out.note) && String(nv).trim().length >= 4) take = true;
      if (!take && repair && k === 'amount' && toNum(nv) > 0 && toNum(out.amount) > 0 && (toNum(nv) / toNum(out.amount) >= 10 || toNum(out.amount) / toNum(nv) >= 10)) take = true;
      // yeniden okumada kayıttaki tutarla tam sayı kısmı tutmayan okuma dekonta da yazılmaz (yanlış okuma kalıcı olmasın)
      if (take && k === 'amount' && !late && !repair && Math.trunc(toNum(nv)) !== Math.trunc(Number(t.amount))) take = false;""")
rep("""    if (newAmt > 0 && newAmt !== Number(t.amount) && (oldAmt === Number(t.amount) || !old.amount)) {""",
    """    const amtOk = late || (repair && oldAmt === Number(t.amount)) || Math.trunc(newAmt) === Math.trunc(Number(t.amount));
    if (newAmt > 0 && newAmt !== Number(t.amount) && amtOk && (oldAmt === Number(t.amount) || !old.amount)) {""")
rep("""    if (dnote && !optText(t.sc_note)) { sets.push('sc_note=?'); vals.push(dnote); changed.push('sc_note'); }
    if (dnote && !optText(t.description)) { sets.push('description=?'); vals.push(dnote); changed.push('description'); }""",
    """    const oldNote = String(old.note || '').trim();
    const noteFix = mode === 'repair' && junkNote(oldNote) && dnote && dnote !== oldNote;
    if (dnote && (!optText(t.sc_note) || (noteFix && String(t.sc_note).trim() === oldNote))) { sets.push('sc_note=?'); vals.push(dnote); changed.push('sc_note'); }
    if (dnote && (!optText(t.description) || (noteFix && String(t.description).trim() === oldNote))) { sets.push('description=?'); vals.push(dnote); changed.push('description'); }""")
open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
