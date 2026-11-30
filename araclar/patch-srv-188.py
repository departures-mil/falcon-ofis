#!/usr/bin/env python3
# v1.88.0: GELEN ÖDEME ↔ AÇIK FATURA EŞLEŞTİRME (servis). Masaüstü electron/services.js + telefon index-*.js.
#   python3 araclar/patch-srv-188.py <electron/services.js | telefon index-*.js>   (zaten yamalıysa atlar)
# - invoiceMatchesForTx({ id }): kasadaki bir GİRİŞ hareketinin (Paylaş / Telegram / dekont kutusu / elle girilmiş Sham Cash dekontu…)
#   tutarı, aynı para birimindeki açık (bekleyen / kısmi) bir faturanın KALANINA eşitse aday listesi döner. Gönderen adı faturanın
#   müşterisiyle (ya da harekete bağlı kişiyle) eşleşiyorsa önce gelir; ad eşleşip tutar kalandan küçükse «kısmi ödeme» adayı olur.
# - linkInvoicePayment({ invoice_id, tx_id }): VAR OLAN kasa hareketini faturaya tahsilat olarak bağlar. Yeni kasa hareketi YAZILMAZ
#   (para kasaya bir kez girer); invoice_payments satırı cash_transaction_id = o hareket. Fatura ödendi / kısmi ödendi olur.
# - Bağlı hareket kasadan silinirse tahsilat da kalkar (fatura yeniden açık olur); tahsilat / fatura silinirse bağlı hareket SİLİNMEZ
#   (yalnız faturanın kendi açtığı related_type = 'invoice' hareketleri silinir); fatura düzenlenince bağlı hareketin açıklamasına dokunulmaz;
#   bağlı hareketin tutarı / tarihi / kasası değişirse tahsilat da güncellenir (yön çıkışa ya da para birimi değişirse bağ kalkar).
import sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-188-eslestir' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)


def rep(a, b, n=1):
    global s
    c = s.count(a)
    if c != n:
        sys.exit('çapa bulunamadı / birden çok (%d): %s … %s' % (c, p, a[:80]))
    s = s.replace(a, b)


# 1) tahsilat silinince yalnız faturanın açtığı hareket silinir
rep("""  function deleteInvoicePayment({ id }) {
    const p = db.get('SELECT * FROM invoice_payments WHERE id = ?', [id]);
    if (!p) return { ok: true };
    db.run('DELETE FROM invoice_payments WHERE id = ?', [id]);
    deleteTx(p.cash_transaction_id);""",
    """  // falcon-188-eslestir: faturaya sonradan BAĞLANAN kasa hareketi (Sham Cash dekontu vb.) faturayla birlikte silinmez
  function invTxDrop(txId) {
    if (!txId) return;
    const tx = db.get('SELECT related_type FROM cash_transactions WHERE id = ?', [txId]);
    if (tx && tx.related_type === 'invoice') deleteTx(txId);
  }
  function invTxLinked(txId) { return db.all('SELECT id, invoice_id FROM invoice_payments WHERE cash_transaction_id = ?', [txId]); }
  function invoiceMatchesForTx({ id }) {
    const tx = db.get('SELECT * FROM cash_transactions WHERE id = ?', [optId(id)]);
    if (!tx || tx.direction !== 'in' || tx.related_type || tx.info_only || !(tx.amount > 0)) return { tx: tx ? tx.id : null, list: [] };
    if (invTxLinked(tx.id).length) return { tx: tx.id, linked: true, list: [] };
    const cur = accountCurrency(tx.account_id);
    const amt = roundCur(tx.amount, cur);
    const names = new Set();
    const addName = (n) => { const k = scNorm(n); if (k && k.length >= 3) names.add(k); };
    addName(tx.sc_name);
    try { const d = tx.sc_doc ? JSON.parse(tx.sc_doc) : null; if (d) addName(d.from_name); } catch {}
    const pids = [tx.person_id];
    try { const ex = tx.people_ids ? JSON.parse(tx.people_ids) : []; if (Array.isArray(ex)) pids.push(...ex); } catch {}
    for (const pid of pids.filter(Boolean)) { const pr = db.get('SELECT name FROM people WHERE id = ?', [pid]); if (pr) addName(pr.name); }
    const out = [];
    for (const inv of db.all("SELECT * FROM invoices WHERE status IN ('pending','partial') AND currency_code = ? ORDER BY date DESC, id DESC LIMIT 2000", [cur])) {
      const rem = roundCur(inv.total - (inv.paid || 0), cur);
      if (!(rem > INV_PAY_EPS)) continue;
      const nk = scNorm(inv.customer_name);
      const nameHit = !!nk && [...names].some((k) => k === nk || (k.length >= 5 && nk.length >= 5 && (k.includes(nk) || nk.includes(k))))
        || (!!inv.person_id && pids.includes(inv.person_id));
      const exact = Math.abs(rem - amt) <= INV_PAY_EPS;
      if (!exact && !(nameHit && amt < rem)) continue;
      const days = Math.abs((Date.parse(tx.date) - Date.parse(inv.date)) / 864e5) || 0;
      out.push({ id: inv.id, number: inv.number, date: inv.date, due_date: inv.due_date, customer_name: inv.customer_name, currency: cur,
        total: inv.total, paid: inv.paid || 0, remaining: rem, kind: exact ? 'exact' : 'partial', name_match: nameHit,
        score: (exact ? 2 : 0) + (nameHit ? 1.5 : 0) - Math.min(days, 365) / 1000 });
    }
    out.sort((a, b) => b.score - a.score);
    return { tx: tx.id, amount: amt, currency: cur, date: tx.date, name: tx.sc_name || '', ref: tx.sc_ref || '', list: out.slice(0, 6) };
  }
  function linkInvoicePayment({ invoice_id, tx_id }) {
    const tx = db.get('SELECT * FROM cash_transactions WHERE id = ?', [optId(tx_id)]);
    if (!tx) throw new AppError('ERR_NOT_FOUND');
    if (tx.direction !== 'in' || tx.related_type || tx.info_only) throw new AppError('ERR_LINKED_TX');
    if (invTxLinked(tx.id).length) throw new AppError('ERR_INVOICE_LINKED');
    const inv = db.get('SELECT * FROM invoices WHERE id = ?', [optId(invoice_id)]);
    if (!inv) throw new AppError('ERR_NOT_FOUND');
    if (inv.status === 'cancelled') throw new AppError('ERR_INVOICE_CANCELLED');
    if (accountCurrency(tx.account_id) !== inv.currency_code) throw new AppError('ERR_INVALID_CURRENCY');
    const amt = roundCur(tx.amount, inv.currency_code);
    const paid = db.get('SELECT COALESCE(SUM(amount), 0) AS s FROM invoice_payments WHERE invoice_id = ?', [inv.id]).s;
    if (amt > inv.total - paid + INV_PAY_EPS) throw new AppError('ERR_INVOICE_OVERPAY');
    const note = '🔗 ' + (tx.sc_ref ? 'Sham Cash #' + tx.sc_ref : '#' + tx.id);
    const payId = db.run(`INSERT INTO invoice_payments (invoice_id, date, amount, account_id, cash_transaction_id, note, updated_at) VALUES (?,?,?,?,?,?,${now})`,
      [inv.id, tx.date, amt, tx.account_id, tx.id, note]).lastInsertRowid;
    // kategori «Diğer» ise «Satış» olur; kişi yoksa faturanın kişisi; açıklamaya fatura no eklenir (dekont bilgileri olduğu gibi kalır)
    const desc = optText(tx.description);
    const tag = `🧾 ${inv.number}`;
    db.run(`UPDATE cash_transactions SET category = CASE WHEN category IS NULL OR category = 'other' THEN 'sale' ELSE category END,
      person_id = COALESCE(person_id, ?), description = ?, updated_at = ${now} WHERE id = ?`,
      [inv.person_id || null, desc && desc.includes(tag) ? desc : [desc, tag].filter(Boolean).join(' · '), tx.id]);
    refreshInvoice(inv.id);
    return { id: payId, status: db.get('SELECT status FROM invoices WHERE id = ?', [inv.id]).status };
  }
  function deleteInvoicePayment({ id }) {
    const p = db.get('SELECT * FROM invoice_payments WHERE id = ?', [id]);
    if (!p) return { ok: true };
    db.run('DELETE FROM invoice_payments WHERE id = ?', [id]);
    invTxDrop(p.cash_transaction_id);""")

# 2) fatura silinince bağlı (dışarıdan gelen) hareket kalır
rep("    for (const p of db.all('SELECT cash_transaction_id AS t FROM invoice_payments WHERE invoice_id = ?', [id])) deleteTx(p.t);",
    "    for (const p of db.all('SELECT cash_transaction_id AS t FROM invoice_payments WHERE invoice_id = ?', [id])) invTxDrop(p.t);")

# 3) fatura düzenlenince yalnız faturanın açtığı hareketlerin açıklaması güncellenir
rep("""      for (const p of db.all('SELECT cash_transaction_id AS t, note FROM invoice_payments WHERE invoice_id = ? AND cash_transaction_id IS NOT NULL', [id])) {""",
    """      for (const p of db.all("SELECT ip.cash_transaction_id AS t, ip.note FROM invoice_payments ip JOIN cash_transactions ct ON ct.id = ip.cash_transaction_id WHERE ip.invoice_id = ? AND ct.related_type = 'invoice'", [id])) {""")

# 4) bağlı hareket kasadan silinirse tahsilat kalkar
rep("""    if (tx.related_type) throw new AppError('ERR_LINKED_TX');
    deleteTx(id);""",
    """    if (tx.related_type) throw new AppError('ERR_LINKED_TX');
    for (const lp of invTxLinked(id)) { db.run('DELETE FROM invoice_payments WHERE id = ?', [lp.id]); refreshInvoice(lp.invoice_id); }
    deleteTx(id);""")

# 5) bağlı hareket düzenlenince tahsilat da (tutar / tarih / kasa); giriş olmaktan çıkar ya da para birimi değişirse bağ kalkar
rep("""          [required(account_id), direction, roundCur(positive(amount), accountCurrency(account_id)), required(date), category || 'other', pc.personId, pc.peopleIds, optText(description), infoOnly, id],
        );
      }""",
    """          [required(account_id), direction, roundCur(positive(amount), accountCurrency(account_id)), required(date), category || 'other', pc.personId, pc.peopleIds, optText(description), infoOnly, id],
        );
        for (const lp of invTxLinked(id)) {
          const inv = db.get('SELECT currency_code FROM invoices WHERE id = ?', [lp.invoice_id]);
          const nt = db.get('SELECT * FROM cash_transactions WHERE id = ?', [id]);
          if (!inv || nt.direction !== 'in' || nt.info_only || accountCurrency(nt.account_id) !== inv.currency_code) db.run('DELETE FROM invoice_payments WHERE id = ?', [lp.id]);
          else db.run(`UPDATE invoice_payments SET amount = ?, date = ?, account_id = ?, updated_at = ${now} WHERE id = ?`, [roundCur(nt.amount, inv.currency_code), nt.date, nt.account_id, lp.id]);
          refreshInvoice(lp.invoice_id);
        }
      }""")

# 6) servis listesi
rep("    saveInvoice, addInvoicePayment, deleteInvoicePayment,",
    "    saveInvoice, addInvoicePayment, invoiceMatchesForTx, linkInvoicePayment, deleteInvoicePayment,")

open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
