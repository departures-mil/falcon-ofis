#!/usr/bin/env python3
# v1.82.0: Sham Cash dekontu — bütün bilgiler eksiksiz + karşı taraf «Kişiler»e.
#   python3 araclar/patch-srv-182.py <electron/services.js | telefon index-*.js>
# importShamCashReceipt:
#   - sc_doc'a dekonttaki her alan (bilinmeyen etiketler `extra` {ETİKET: değer} olarak, atılmaz) + time_src (doc | file).
#   - Karşı taraf (girişte gönderen, çıkışta alıcı) kişi olarak eklenir (`scPerson`): ad (büyük/küçük harf, boşluk, Arapça
#     hemze / te merbuta / elif maksure / harekeler farkı gözetilmeden) ya da kişinin notundaki Sham Cash hesabı eşleşirse o kişi;
#     yoksa yeni kişi «Sham Cash: <hesap>» notuyla. Kişi notunda hesap yoksa eklenir.
#   - Notum boşsa dekont NOTE'u; Açıklama boşsa yine NOTE.
# scDocFill({ id, doc, mode }): kayıttaki dekont bilgisini sonradan gelen (ya da yeniden yapılan) okumayla tamamlar.
#   mode 'late' (aynı kaydın geç gelen yapay zekâ okuması) / 'reread' (eski kayıtların yeniden okunması):
#   - sc_doc: boş alanlar doldurulur; dosya adından alınmış saat (time_src=file ya da dosya adındaki saat) dekonttakiyle değişir;
#     'late'de yapay zekânın okuduğu alanlar esas alınır.
#   - tutar / tarih: kayıttaki değer ESKİ dekont okumasının verdiğine eşitse (kullanıcı değiştirmemiş) yenisi yazılır;
#     'reread'de tutar yalnız kuruşları kaybolmuşsa (tam sayı kısmı aynı) düzeltilir.
#   - Notum / Açıklama boşsa NOTE; kişi yoksa karşı taraf eklenir; sc_name / sc_account eskisiyle aynıysa güncellenir.
import sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-182-shamcash' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

old = """  function importShamCashReceipt(p) {
    const doc = p && p.doc && typeof p.doc === 'object' ? p.doc : {};
    const ref = optText(doc.ref);
    if (!ref) throw new AppError('ERR_REQUIRED');
    const dup = db.get('SELECT id FROM cash_transactions WHERE sc_ref = ? AND sc_doc IS NOT NULL ORDER BY id LIMIT 1', [ref]);
    if (dup) return { id: dup.id, duplicate: true };
    const direction = p.direction === 'in' ? 'in' : p.direction === 'out' ? 'out' : null;
    if (!direction) throw new AppError('ERR_REQUIRED');
    const keep = {};
    for (const k of ['kind', 'ref', 'date', 'time', 'from_name', 'from_account', 'to_name', 'to_account', 'amount', 'currency', 'note', 'file_name', 'read_by', 'generated']) {
      if (doc[k] !== undefined && doc[k] !== null && String(doc[k]) !== '') keep[k] = String(doc[k]);
    }
    const r = saveCashTxCore({
      account_id: p.account_id, direction, amount: p.amount, date: p.date, category: p.category || 'other',
      person: p.person, people: p.people, description: p.description, add_to_cash: p.add_to_cash !== false,
      newReceipts: p.receipt ? [p.receipt] : [],
    });
    const other = direction === 'out' ? { name: keep.to_name, account: keep.to_account } : { name: keep.from_name, account: keep.from_account };
    db.run(`UPDATE cash_transactions SET sc_name=?, sc_account=?, sc_ref=?, sc_note=?, pay_method='shamcash', sc_doc=?, updated_at=${now} WHERE id=?`,
      [optText(other.name), optText(other.account), ref, optText(p.note), JSON.stringify(keep), r.id]);
    return { id: r.id, duplicate: false };
  }"""
new = """  // falcon-182-shamcash: dekonttaki her alan + karşı taraf kişi olarak
  const SC_KEYS = ['kind', 'ref', 'date', 'time', 'time_src', 'from_name', 'from_account', 'to_name', 'to_account', 'amount', 'currency', 'note', 'file_name', 'read_by', 'generated'];
  function scKeep(doc) {
    const keep = {};
    for (const k of SC_KEYS) if (doc[k] !== undefined && doc[k] !== null && String(doc[k]).trim() !== '') keep[k] = String(doc[k]).trim();
    if (doc.extra && typeof doc.extra === 'object' && !Array.isArray(doc.extra)) {
      const ex = {};
      for (const [k, v] of Object.entries(doc.extra)) {
        const kk = String(k).trim().slice(0, 80), vv = v == null ? '' : String(v).trim().slice(0, 500);
        if (kk && vv) ex[kk] = vv;
      }
      if (Object.keys(ex).length) keep.extra = ex;
    }
    return keep;
  }
  const scNoteOf = (doc) => { const n = String(doc && doc.note || '').trim(); return n && !/^[-–—~_.]+$/.test(n) ? n : ''; };
  function scNorm(s) {
    return String(s || '').toLowerCase().normalize('NFKC')
      .replace(/[\\u064B-\\u065F\\u0670\\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[\\s\\u200c-\\u200f\\u202a-\\u202e.,'’`"\\-_]/g, '');
  }
  const scDigits = (a) => String(a || '').replace(/\\D/g, '');
  // Karşı taraf → kişi (ad ya da kişi notundaki Sham Cash hesabı); yoksa oluşturulur. Kişinin numarası döner.
  function scPerson(name, account) {
    name = optText(name); account = optText(account);
    if (!name && !account) return null;
    const people = db.all('SELECT id, name, note FROM people');
    const key = scNorm(name), dg = scDigits(account);
    let hit = key ? people.find((x) => scNorm(x.name) === key) : null;
    if (!hit && dg.length >= 4 && account) {
      hit = people.find((x) => x.note && String(x.note).includes(account)) || null;
      if (!hit && dg.length >= 8) hit = people.find((x) => x.note && scDigits(x.note).includes(dg)) || null;
    }
    const line = account ? 'Sham Cash: ' + account : '';
    if (hit) {
      if (line && !String(hit.note || '').includes(account)) db.run('UPDATE people SET note=? WHERE id=?', [[optText(hit.note), line].filter(Boolean).join('\\n'), hit.id]);
      return hit.id;
    }
    const nm = name || account;
    const same = db.get('SELECT id FROM people WHERE lower(name) = lower(?)', [nm]);
    if (same) return same.id;
    return db.run('INSERT INTO people (name, note) VALUES (?,?)', [nm, line || null]).lastInsertRowid;
  }
  const scOther = (direction, d) => direction === 'out' ? { name: d.to_name, account: d.to_account } : { name: d.from_name, account: d.from_account };
  function scTxPeople(txId, add) {
    if (!add) return;
    const t = db.get('SELECT person_id, people_ids FROM cash_transactions WHERE id = ?', [txId]);
    if (!t) return;
    let ids = [];
    try { ids = t.people_ids ? JSON.parse(t.people_ids) || [] : []; } catch { ids = []; }
    if (!ids.length && t.person_id) ids = [t.person_id];
    if (ids.includes(add)) return;
    ids.push(add);
    db.run('UPDATE cash_transactions SET person_id=?, people_ids=? WHERE id=?', [ids[0], ids.length > 1 ? JSON.stringify(ids) : null, txId]);
  }

  function importShamCashReceipt(p) {
    const doc = p && p.doc && typeof p.doc === 'object' ? p.doc : {};
    const ref = optText(doc.ref);
    if (!ref) throw new AppError('ERR_REQUIRED');
    const dup = db.get('SELECT id FROM cash_transactions WHERE sc_ref = ? AND sc_doc IS NOT NULL ORDER BY id LIMIT 1', [ref]);
    if (dup) return { id: dup.id, duplicate: true };
    const direction = p.direction === 'in' ? 'in' : p.direction === 'out' ? 'out' : null;
    if (!direction) throw new AppError('ERR_REQUIRED');
    const keep = scKeep(doc);
    const dnote = scNoteOf(keep);
    const r = saveCashTxCore({
      account_id: p.account_id, direction, amount: p.amount, date: p.date, category: p.category || 'other',
      person: p.person, people: p.people, description: optText(p.description) || dnote || null, add_to_cash: p.add_to_cash !== false,
      newReceipts: p.receipt ? [p.receipt] : [],
    });
    const other = scOther(direction, keep);
    db.run(`UPDATE cash_transactions SET sc_name=?, sc_account=?, sc_ref=?, sc_note=?, pay_method='shamcash', sc_doc=?, updated_at=${now} WHERE id=?`,
      [optText(other.name), optText(other.account), ref, optText(p.note) || dnote || null, JSON.stringify(keep), r.id]);
    if (p.add_person !== false) scTxPeople(r.id, scPerson(other.name, other.account));
    return { id: r.id, duplicate: false };
  }

  // Sonradan gelen okumayla kaydı tamamla (geç gelen yapay zekâ okuması / eski kayıtların yeniden okunması)
  function scDocFill({ id, doc, mode }) {
    const t = db.get('SELECT * FROM cash_transactions WHERE id = ?', [id]);
    if (!t || !t.sc_doc) throw new AppError('ERR_NOT_FOUND');
    let old = {};
    try { old = JSON.parse(t.sc_doc) || {}; } catch { old = {}; }
    const nd = scKeep(doc && typeof doc === 'object' ? doc : {});
    const late = mode === 'late';
    const changed = [];
    const out = Object.assign({}, old);
    const fileTime = (() => { const m = /(20\\d{2})(\\d{2})(\\d{2})[_-](\\d{2})(\\d{2})(\\d{2})/.exec(String(old.file_name || '')); return m ? m[4] + ':' + m[5] + ':' + m[6] : ''; })();
    for (const k of SC_KEYS) {
      if (k === 'file_name' || k === 'time_src') continue;
      const nv = nd[k];
      if (!nv || nv === out[k]) continue;
      let take = !out[k] || /^[-–—~_.]+$/.test(String(out[k]));
      if (!take && k === 'time') take = out.time_src === 'file' || (fileTime && out.time === fileTime && nd.time_src !== 'file');
      if (!take && k === 'amount') take = toNum(out.amount) !== toNum(nv) && Math.trunc(toNum(out.amount)) === Math.trunc(toNum(nv)) && /[.,]\\d{1,2}$/.test(nv);
      if (!take && late && k !== 'read_by') take = true;
      if (k === 'read_by') take = true;
      if (take && k === 'time' && nd.time_src === 'file' && out.time) take = false;
      if (take) { out[k] = nv; changed.push(k); }
    }
    if (nd.time && changed.includes('time')) out.time_src = nd.time_src || 'doc';
    if (nd.extra) {
      const ex = Object.assign({}, out.extra || {});
      for (const [k, v] of Object.entries(nd.extra)) if (!ex[k] || late) { if (ex[k] !== v) { ex[k] = v; changed.push('extra'); } }
      out.extra = ex;
    }
    const sets = [], vals = [];
    // tutar: kayıttaki tutar eski okumanınkiyle aynıysa (kullanıcı değiştirmemiş)
    const oldAmt = toNum(old.amount), newAmt = toNum(out.amount);
    if (newAmt > 0 && newAmt !== Number(t.amount) && (oldAmt === Number(t.amount) || !old.amount)) {
      const cur = accountCurrency(t.account_id);
      sets.push('amount=?'); vals.push(roundCur(newAmt, cur)); changed.push('tx.amount');
    }
    const isoOf = (d) => { const m = /^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})$/.exec(String(d || '')); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
    const newIso = isoOf(out.date);
    if (newIso && newIso !== t.date && (isoOf(old.date) === t.date || !old.date)) { sets.push('date=?'); vals.push(newIso); changed.push('tx.date'); }
    const dnote = scNoteOf(out);
    if (dnote && !optText(t.sc_note)) { sets.push('sc_note=?'); vals.push(dnote); changed.push('sc_note'); }
    if (dnote && !optText(t.description)) { sets.push('description=?'); vals.push(dnote); changed.push('description'); }
    const oo = scOther(t.direction, old), no = scOther(t.direction, out);
    if (no.name && no.name !== t.sc_name && (!t.sc_name || t.sc_name === oo.name)) { sets.push('sc_name=?'); vals.push(no.name); changed.push('sc_name'); }
    if (no.account && no.account !== t.sc_account && (!t.sc_account || t.sc_account === oo.account)) { sets.push('sc_account=?'); vals.push(no.account); changed.push('sc_account'); }
    const docChanged = JSON.stringify(out) !== t.sc_doc;
    if (docChanged) { sets.push('sc_doc=?'); vals.push(JSON.stringify(out)); }
    if (sets.length) db.run(`UPDATE cash_transactions SET ${sets.join(', ')}, updated_at=${now} WHERE id=?`, [...vals, id]);
    if (!t.person_id && (no.name || no.account)) { scTxPeople(id, scPerson(no.name, no.account)); changed.push('people'); }
    return { id, changed: [...new Set(changed)] };
  }
  function toNum(s) {
    let x = String(s == null ? '' : s).replace(/[^\\d.,]/g, '');
    if (!x) return 0;
    if (x.includes(',') && x.includes('.')) x = x.lastIndexOf(',') > x.lastIndexOf('.') ? x.replace(/\\./g, '').replace(',', '.') : x.replace(/,/g, '');
    else if (/,\\d{3}(\\D|$)/.test(x)) x = x.replace(/,/g, '');
    else x = x.replace(',', '.');
    const n = Number(x);
    return Number.isFinite(n) ? n : 0;
  }"""
if old not in s:
    sys.exit('importShamCashReceipt bulunamadı: ' + p)
s = s.replace(old, new)
o3 = """    const keep = {};
    for (const k of ['kind', 'ref', 'date', 'time', 'from_name', 'from_account', 'to_name', 'to_account', 'amount', 'currency', 'note', 'file_name', 'file_path', 'read_by']) {
      if (doc[k] !== undefined && doc[k] !== null && String(doc[k]) !== '') keep[k] = String(doc[k]);
    }
    const ref = optText(keep.ref) || optText(p.sc_ref);"""
n3 = """    const keep = scKeep(doc);
    if (doc.file_path) keep.file_path = String(doc.file_path);
    const ref = optText(keep.ref) || optText(p.sc_ref);"""
if o3 not in s:
    sys.exit('attachShamDoc bulunamadı: ' + p)
s = s.replace(o3, n3, 1)
o4 = """      addReceiptRows(txId, [{ relPath: file.relPath, originalName: optText(file.originalName), mime: optText(file.mime) }]);
    }
  }"""
n4 = """      addReceiptRows(txId, [{ relPath: file.relPath, originalName: optText(file.originalName), mime: optText(file.mime) }]);
    }
    // v1.82: kişi seçilmemişse dekonttaki karşı taraf kişi olarak
    const tx2 = db.get('SELECT direction, person_id FROM cash_transactions WHERE id = ?', [txId]);
    if (tx2 && !tx2.person_id) { const o = scOther(tx2.direction, keep); scTxPeople(txId, scPerson(o.name, o.account)); }
  }"""
if s.count(o4) < 1:
    sys.exit('attachShamDoc sonu bulunamadı: ' + p)
s = s.replace(o4, n4, 1)
o2 = "    saveCashTx, importShamCashReceipt, setShamCashNote,"
if o2 not in s:
    sys.exit('servis listesi bulunamadı: ' + p)
s = s.replace(o2, "    saveCashTx, importShamCashReceipt, scDocFill, setShamCashNote,", 1)
open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
