#!/usr/bin/env python3
# v1.81.0: kasa kalibrasyonu — açılış bakiyesi kalkar; gerçek kasadaki tutar girilir, fark hareket olarak yazılır.
#   python3 araclar/patch-srv-181.py <electron/services.js | telefon index-*.js>
# saveAccount({ id, name, actual, description }): actual verilirse (boş değilse) programdaki bakiye ile fark
#   hesaplanır ve bugünün tarihiyle 'other' kategorisinde giriş / çıkış hareketi yazılır (fark yoksa hiçbir şey yazılmaz).
#   Eski istemciler opening_balance gönderebilir: yazılır ve hemen harekete dönüştürülür (bakiye değişmez).
# foldOpeningBalances(): opening_balance ≠ 0 olan her kasada açılış bakiyesi, kasanın ilk tarihli tek bir harekete
#   dönüştürülür ve opening_balance = 0 olur; görünen bakiye aynen kalır. Hareketin numarası kasaya göre sabittir
#   (8e15 + kasa no) — iki cihaz aynı anda dönüştürse de eşitlemede tek kayıt olur. Açılışta bir kez çalışır.
import sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-181-kalibrasyon' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

old = """  function saveAccount({ id, name, opening_balance }) {
    db.run('UPDATE cash_accounts SET name=?, opening_balance=? WHERE id=?', [required(name), Number(opening_balance) || 0, id]);
    return { id };
  }"""
new = """  // falcon-181-kalibrasyon: açılış bakiyesi yerine kalibrasyon (gerçek kasadaki tutar → fark hareketi)
  const KAL_BASE = 8e15;
  function foldOpeningBalances(onlyId) {
    const rows = db.all('SELECT id, opening_balance, created_at, currency_code FROM cash_accounts WHERE opening_balance <> 0' + (onlyId ? ' AND id = ?' : ''), onlyId ? [onlyId] : []);
    let n = 0;
    for (const a of rows) {
      const amt = roundCur(Math.abs(Number(a.opening_balance) || 0), a.currency_code);
      if (!amt) { db.run('UPDATE cash_accounts SET opening_balance = 0 WHERE id = ?', [a.id]); continue; }
      const first = db.get('SELECT MIN(date) AS d FROM cash_transactions WHERE account_id = ?', [a.id])?.d;
      const made = String(a.created_at || '').slice(0, 10);
      let date = [first ? String(first).slice(0, 10) : '', made].filter((x) => /^\\d{4}-\\d{2}-\\d{2}$/.test(x)).sort()[0];
      if (!date) date = localDate(new Date());
      const dir = Number(a.opening_balance) > 0 ? 'in' : 'out';
      let lg = 'tr';
      try { lg = String(db.get("SELECT value FROM settings WHERE key = 'language'")?.value || 'tr').replace(/"/g, ''); } catch { /* varsayılan */ }
      const desc = { en: '⚖️ Opening balance (calibration)', ar: '⚖️ الرصيد الافتتاحي (معايرة)' }[lg] || '⚖️ Açılış bakiyesi (kalibrasyon)';
      const fixedId = KAL_BASE + Number(a.id);
      if (Number.isSafeInteger(fixedId) && !db.get('SELECT id FROM cash_transactions WHERE id = ?', [fixedId])) {
        db.run('INSERT INTO cash_transactions (id, account_id, direction, amount, date, category, description) VALUES (?,?,?,?,?,?,?)',
          [fixedId, a.id, dir, amt, date, 'other', desc]);
      } else {
        db.run('INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?,?,?,?,?,?)',
          [a.id, dir, amt, date, 'other', desc]);
      }
      db.run('UPDATE cash_accounts SET opening_balance = 0 WHERE id = ?', [a.id]);
      n++;
    }
    return n;
  }

  function saveAccount({ id, name, opening_balance, actual, description }) {
    if (!db.get('SELECT id FROM cash_accounts WHERE id = ?', [id])) throw new AppError('ERR_NOT_FOUND');
    db.run('UPDATE cash_accounts SET name=? WHERE id=?', [required(name), id]);
    // eski istemci (açılış bakiyesi alanı): yazılır ve hemen harekete dönüştürülür
    if (opening_balance !== undefined && opening_balance !== null && opening_balance !== '' && Number(opening_balance)) {
      db.run('UPDATE cash_accounts SET opening_balance = opening_balance + ? WHERE id = ?', [Number(opening_balance) || 0, id]);
    }
    foldOpeningBalances(id);
    let calibrated = null;
    const raw = actual === undefined || actual === null ? '' : String(actual).trim().replace(/\\s+/g, '').replace(',', '.');
    if (raw !== '') {
      const want = Number(raw);
      if (!Number.isFinite(want)) throw new AppError('ERR_INVALID_AMOUNT');
      const cur = accountCurrency(id);
      const before = roundCur(accountBalance(id), cur);
      const diff = roundCur(roundCur(want, cur) - before, cur);
      if (diff) {
        const txId = db.run('INSERT INTO cash_transactions (account_id, direction, amount, date, category, description) VALUES (?,?,?,?,?,?)',
          [id, diff > 0 ? 'in' : 'out', Math.abs(diff), localDate(new Date()), 'other', optText(description) || '⚖️ Kalibrasyon']).lastInsertRowid;
        calibrated = { tx_id: txId, before, after: roundCur(want, cur), diff };
      } else calibrated = { tx_id: null, before, after: before, diff: 0 };
    }
    return { id, calibrated };
  }"""
if old not in s:
    sys.exit('saveAccount bulunamadı: ' + p)
s = s.replace(old, new)

old2 = "  // Açılışta: tetikleyicileri kur, 30 günü dolan çöp kutusu kayıtlarını temizle (sonra her 6 saatte bir)\n"
new2 = """  // v1.81: eski açılış bakiyeleri kalibrasyon hareketine dönüştürülür (bakiye aynen kalır)
  try {
    if (db.get("SELECT 1 AS x FROM cash_accounts WHERE opening_balance <> 0 LIMIT 1")) db.tx(() => foldOpeningBalances());
  } catch {
    // sonraki açılışta yine denenir
  }

""" + old2
if old2 not in s:
    sys.exit('açılış bölümü bulunamadı: ' + p)
s = s.replace(old2, new2, 1)
open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
