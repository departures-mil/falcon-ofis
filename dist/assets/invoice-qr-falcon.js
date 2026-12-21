(function () {
  'use strict';

  const prefix = 'falcon-ofis://invoice/';
  const keyPattern = /^[a-f0-9]{32}$/;
  const legacyDate = /^\d{4}-\d{2}-\d{2}$/;
  let pending = null;
  let listening = false;
  const messages = {
    tr: { title: 'Taranan fatura', missing: 'Fatura bu cihazda bulunamadı. Eşitlemeden sonra QR kodunu yeniden okutun.', readError: 'Fatura açılamadı.', edit: 'Faturayı düzenle', view: 'Faturayı görüntüle', label: 'Falcon Ofis bağlantısı' },
    en: { title: 'Scanned invoice', missing: 'No matching invoice on this device. Scan the code again after syncing.', readError: 'Could not open the invoice.', edit: 'Edit invoice', view: 'View invoice', label: 'Open in Falcon Ofis' },
    ar: { title: 'الفاتورة الممسوحة', missing: 'لم تُعثر على الفاتورة في هذا الجهاز. امسح الرمز مرة أخرى بعد المزامنة.', readError: 'تعذّر فتح الفاتورة.', edit: 'تعديل الفاتورة', view: 'عرض الفاتورة', label: 'فتح في فالكون أوفيس' }
  };

  function parse(text) {
    if (typeof text !== 'string' || text.length > 4096) return null;
    const value = text.trim();
    if (value.startsWith(prefix)) {
      const key = value.slice(prefix.length);
      return keyPattern.test(key) ? { key } : null;
    }
    if (!value.startsWith('{')) return null;
    try {
      const json = JSON.parse(value);
      if (typeof json.no !== 'string' || !json.no.trim() || json.no.length > 160 ||
          typeof json.tarih !== 'string' || !legacyDate.test(json.tarih) ||
          typeof json.parabirimi !== 'string' || !/^[A-Z]{3}$/.test(json.parabirimi) ||
          !Object.hasOwn(json, 'ettn') || typeof json.ettn !== 'string' || json.ettn.length > 64 ||
          !Object.hasOwn(json, 'vergidahil')) return null;
      return { number: json.no.trim(), date: json.tarih, currency: json.parabirimi, ettn: json.ettn.trim().toLowerCase(),
        buyerTax: typeof json.avkntckn === 'string' && /^\d{10,11}$/.test(json.avkntckn) ? json.avkntckn : '' };
    } catch {
      return null;
    }
  }

  async function lookup(query, dbAll) {
    if (query.key) {
      const rows = await dbAll('SELECT * FROM invoices WHERE qr_id = ? LIMIT 2', [query.key]);
      return rows.length === 1 ? rows[0] : null;
    }
    // PDF çıktısında para birimi değiştirilebilir; kayıt numarası ve tarihi değişmez.
    // ETTN ve alıcı kontrollerini koru, belirsiz eşleşmelerde hiçbir kaydı açma.
    const rows = await dbAll('SELECT * FROM invoices WHERE number = ? AND date = ?',
      [query.number, query.date]);
    const candidates = rows.filter((row) => {
      if (query.buyerTax && row.customer_tax && query.buyerTax !== String(row.customer_tax).replace(/\D/g, '')) return false;
      if (!query.ettn) return true;
      try { return String(JSON.parse(row.meta || '{}').ettn || '').toLowerCase() === query.ettn; }
      catch { return false; }
    });
    return candidates.length === 1 ? candidates[0] : null;
  }

  async function unlocked() {
    try { return (await window.falcon?.security?.status())?.unlocked === true; }
    catch { return false; }
  }

  function go(query) {
    pending = query;
    if (location.hash.split('?')[0] !== '#/invoices') location.hash = '#/invoices';
    window.dispatchEvent(new Event('falcon-invoice-qr'));
  }

  function accept(text) {
    const query = parse(text);
    if (!query) return false;
    go(query);
    return true;
  }

  async function poll() {
    const bridge = window.FalconShare;
    if (!bridge?.takeInvoiceLink || listening || document.hidden) return;
    listening = true;
    try {
      if (!await unlocked()) return;
      const text = bridge.takeInvoiceLink();
      if (text) accept(text);
    } finally { listening = false; }
  }

  const api = {
    parse, lookup, accept, unlocked,
    link(key) { return keyPattern.test(key || '') ? prefix + key : ''; },
    next() { const query = pending; pending = null; return query; },
    t(key, language) { return (messages[language] || messages.tr)[key]; }
  };
  window.FalconInvoiceQr = api;
  function check() { poll().catch(() => {}); }
  if (window.FalconShare?.takeInvoiceLink) {
    setInterval(check, 750);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
  }
})();
