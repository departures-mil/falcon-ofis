#!/usr/bin/env python3
# v1.85.0: kalibrasyon kayıtları kalabalık yapmasın (servis).
#   python3 araclar/patch-srv-185.py <electron/services.js | telefon index-*.js>
# saveAccount: aynı kasanın AYNI GÜNKÜ kalibrasyon hareketi varsa yeni hareket yazılmaz, o hareket güncellenir
#   (net fark; açıklama «ilk önce → son sonra»). Net fark sıfırlanırsa hareket silinir (deleteCashTx — olağan silme yolu).
#   Dönüş: calibrated { tx_id, before, after, diff, merged }.
import sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-185-kalibrasyon' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

old = """      if (diff) {
        const txId = db.run('INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?,?,?,?,?,?)',
          [id, diff > 0 ? 'in' : 'out', Math.abs(diff), localDate(new Date()), 'other', optText(description) || '⚖️ Kalibrasyon']).lastInsertRowid;
        calibrated = { tx_id: txId, before, after: roundCur(want, cur), diff };
      } else calibrated = { tx_id: null, before, after: before, diff: 0 };"""
new = """      if (diff) {
        // falcon-185-kalibrasyon: günde kasa başına TEK kalibrasyon hareketi (kayıtlar kalabalıklaşmasın)
        const today = localDate(new Date());
        const desc = optText(description) || '⚖️ Kalibrasyon';
        const prev = db.get("SELECT id, direction, amount, description FROM cash_transactions WHERE account_id = ? AND date = ? AND category = 'other' AND related_type IS NULL AND COALESCE(info_only, 0) = 0 AND description LIKE '⚖%' AND description NOT LIKE '%)' ORDER BY id DESC LIMIT 1", [id, today]);
        let txId = null;
        let merged = false;
        if (prev) {
          const net = roundCur((prev.direction === 'in' ? 1 : -1) * (Number(prev.amount) || 0) + diff, cur);
          merged = true;
          if (net) {
            const a0 = String(prev.description || '').split('→');
            const b0 = desc.split('→');
            const d2 = a0.length > 1 && b0.length > 1 ? a0[0].trimEnd() + ' →' + b0[b0.length - 1] : desc;
            db.run(`UPDATE cash_transactions SET direction=?, amount=?, description=?, updated_at=${now} WHERE id=?`, [net > 0 ? 'in' : 'out', Math.abs(net), d2, prev.id]);
            txId = prev.id;
          } else deleteCashTx({ id: prev.id });
        } else {
          txId = db.run('INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?,?,?,?,?,?)',
            [id, diff > 0 ? 'in' : 'out', Math.abs(diff), today, 'other', desc]).lastInsertRowid;
        }
        calibrated = { tx_id: txId, before, after: roundCur(want, cur), diff, merged };
      } else calibrated = { tx_id: null, before, after: before, diff: 0 };"""
if old not in s:
    sys.exit('kalibrasyon bölümü bulunamadı: ' + p)
s = s.replace(old, new)
open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
