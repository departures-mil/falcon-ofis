/* Falcon Ofis — gelen ödeme ↔ açık fatura eşleştirme (1.88.0). Masaüstü + telefon.
 * Kasaya GİRİŞ olarak düşen Sham Cash dekontlu bir ödeme («Paylaş → Falcon Ofis», Telegram, dekont kutusu, Para Girişi formuna
 * eklenen dekont, başka cihazdan eşitlenen kayıt…) açık bir faturanın KALAN tutarına uyuyorsa «Bu ödeme şu faturaya mı?» diye sorar.
 * «Evet» → servis linkInvoicePayment: ödeme faturaya tahsilat olarak bağlanır (yeni kasa hareketi yazılmaz), fatura ödendi / kısmi ödendi.
 * «Hayır» → o ödeme için bir daha sorulmaz (ayar invoice_match_no, eşitlenir). «Sonra» → bu oturumda sorulmaz.
 * Adayları servis invoiceMatchesForTx bulur (tutar birebir kalan; gönderen adı müşteriyle eşleşiyorsa önce; ad eşleşip tutar azsa kısmi ödeme).
 */
(function () {
  'use strict';
  if (window.FalconEslestir) return;
  var VERSION = '1.88.0';
  var TX = {
    tr: { title: 'Bu ödeme şu faturaya mı?', lead: 'Kasaya gelen bu ödemenin tutarı açık bir faturaya uyuyor.', pay: 'Gelen ödeme', from: 'Gönderen', ref: 'İşlem no',
      exact: 'Tutar birebir', partial: 'Kısmi ödeme', name: 'Ad eşleşiyor', rem: 'Kalan', total: 'Toplam', yes: '✓ Evet, tahsil edildi', no: 'Hayır, bu faturalarla ilgisi yok',
      later: 'Sonra', done: '{n} faturası tahsil edildi olarak işaretlendi.', donePart: '{n} faturasına kısmi tahsilat yazıldı.', notifyBody: '{a} {c} — {n} faturasına mı?', due: 'Vade' },
    en: { title: 'Is this payment for this invoice?', lead: 'The amount of this incoming payment matches an open invoice.', pay: 'Incoming payment', from: 'Sender', ref: 'Transaction no',
      exact: 'Exact amount', partial: 'Partial payment', name: 'Name matches', rem: 'Remaining', total: 'Total', yes: '✓ Yes, mark as collected', no: 'No, not related to these invoices',
      later: 'Later', done: 'Invoice {n} marked as collected.', donePart: 'A partial payment was recorded on invoice {n}.', notifyBody: '{a} {c} — for invoice {n}?', due: 'Due' },
    ar: { title: 'هل هذه الدفعة لهذه الفاتورة؟', lead: 'مبلغ هذه الدفعة الواردة يطابق فاتورة مفتوحة.', pay: 'دفعة واردة', from: 'المرسل', ref: 'رقم العملية',
      exact: 'المبلغ مطابق', partial: 'دفعة جزئية', name: 'الاسم مطابق', rem: 'المتبقي', total: 'الإجمالي', yes: '✓ نعم، تم التحصيل', no: 'لا، لا علاقة لها بهذه الفواتير',
      later: 'لاحقاً', done: 'تم تعليم الفاتورة {n} كمحصّلة.', donePart: 'تم تسجيل تحصيل جزئي على الفاتورة {n}.', notifyBody: '{a} {c} — للفاتورة {n}؟', due: 'الاستحقاق' }
  };
  var ui = function () { var l = (document.documentElement.lang || 'tr').slice(0, 2); return TX[l] ? l : 'tr'; };
  var t = function (k, v) { var s = TX[ui()][k] || TX.tr[k] || k; if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; };
  var F = function () { return window.falcon || {}; };
  var unwrap = function (r) { if (r && typeof r === 'object' && 'ok' in r) { if (!r.ok) { var e = new Error(r.error || 'ERR'); e.code = r.error; throw e; } return r.data; } return r; };
  function call(n, p) { return Promise.resolve(F().call(n, p)).then(unwrap); }
  function dbAll(sql, p) { try { return Promise.resolve(F().db.all(sql, p || [])).then(function (r) { return Array.isArray(r) ? r : (r && r.data) || []; }, function () { return []; }); } catch (e) { return Promise.resolve([]); } }
  function sget(k) { try { return Promise.resolve(F().settings.get(k)).then(function (v) { return v == null ? '' : String(v); }, function () { return ''; }); } catch (e) { return Promise.resolve(''); } }
  function sset(k, v) { try { return Promise.resolve(F().settings.set(k, v)).catch(function () {}); } catch (e) { return Promise.resolve(); } }
  function toast(msg, kind) {
    try { if (window.FalconToast) return window.FalconToast(msg, kind); } catch (e) {}
    var d = document.createElement('div'); d.className = 'toast' + (kind === 'error' ? ' error' : ''); d.textContent = msg;
    d.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;padding:10px 16px;border-radius:12px;max-width:90vw';
    document.body.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 4200);
  }
  function el(tag, a, kids) {
    var n = document.createElement(tag);
    if (a) for (var k in a) { var v = a[k]; if (v == null || v === false) continue; if (k === 'text') n.textContent = v; else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  var DEC = { SYP: 0 };
  function money(a, c) {
    var d = DEC[c] != null ? DEC[c] : 2, n = Number(a) || 0;
    try { return n.toLocaleString(ui() === 'ar' ? 'ar-SY-u-nu-latn' : ui() === 'en' ? 'en-US' : 'tr-TR', { minimumFractionDigits: n % 1 ? d : 0, maximumFractionDigits: d }) + ' ' + (c || ''); } catch (e) { return n + ' ' + (c || ''); }
  }
  function dmy(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : (d || ''); }
  function css() {
    if (document.getElementById('eslestir-falcon-css')) return;
    var s = document.createElement('style'); s.id = 'eslestir-falcon-css';
    s.textContent =
      '.esl-bd{z-index:9000}.esl-pay{display:flex;flex-wrap:wrap;gap:6px 18px;padding:12px 14px;border:1px solid var(--border);border-radius:12px;margin:10px 0 14px;background:var(--panel-hover,#ffffff08)}' +
      '.esl-pay b{font-size:18px;font-variant-numeric:tabular-nums}.esl-pay .muted{font-size:12.5px}' +
      '.esl-list{display:flex;flex-direction:column;gap:8px}.esl-inv{display:flex;gap:12px;align-items:flex-start;padding:11px 13px;border:1px solid var(--border);border-radius:12px;cursor:pointer}' +
      '.esl-inv.on{border-color:var(--accent,#22d3ee);box-shadow:0 0 0 3px #22d3ee22}.esl-inv input{margin-top:4px;flex:none}.esl-inv .nm{font-weight:700}' +
      '.esl-inv .ln{font-size:12.5px;opacity:.85;margin-top:2px}.esl-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}' +
      '.esl-tag{font-size:11px;font-weight:700;border-radius:999px;padding:2px 9px;background:#22a06b22;color:#22a06b}.esl-tag.p{background:#e2a40022;color:#c98f00}.esl-tag.n{background:#4f46e522;color:#6d64f0}' +
      '.esl-foot{flex-wrap:wrap}.esl-foot .sp{flex:1}';
    document.head.appendChild(s);
  }

  var showing = false, later = Object.create(null), queue = [], timer = null;
  function noList() { return sget('invoice_match_no').then(function (v) { try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }); }
  function addNo(id) { return noList().then(function (a) { if (a.indexOf(id) < 0) a.push(id); return sset('invoice_match_no', JSON.stringify(a.slice(-500))); }); }

  // Kasaya giren, henüz faturaya bağlanmamış (son 60 gün) Sham Cash dekontlu ödemeler
  function candidates() {
    return dbAll("SELECT COUNT(*) AS n FROM invoices WHERE status IN ('pending','partial')").then(function (r) {
      if (!r[0] || !r[0].n) return [];
      return dbAll("SELECT t.id FROM cash_transactions t WHERE t.direction = 'in' AND t.related_type IS NULL AND COALESCE(t.info_only,0) = 0 AND t.date >= date('now','-60 days') " +
        "AND (t.pay_method = 'shamcash' OR t.sc_ref IS NOT NULL OR t.sc_doc IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM invoice_payments ip WHERE ip.cash_transaction_id = t.id) ORDER BY t.id DESC LIMIT 40")
        .then(function (rows) { return rows.map(function (x) { return x.id; }); });
    });
  }
  function check(onlyId) {
    // PIN ekranı açıkken (kilitli) sorulmaz — kilit açılınca yarım dakikalık yoklama ya da öne gelme yeniden dener
    if (showing || !F().call || !F().db || document.querySelector('.lock-screen, .lock-card')) return Promise.resolve();
    return Promise.all([onlyId ? Promise.resolve([onlyId]) : candidates(), noList()]).then(function (r) {
      var ids = r[0].filter(function (id) { return r[1].indexOf(id) < 0 && !later[id]; });
      var next = function () {
        if (!ids.length || showing) return null;
        var id = ids.shift();
        return call('invoiceMatchesForTx', { id: id }).then(function (m) { if (m && m.list && m.list.length && !showing) return show(m); return next(); }, next);
      };
      return next();
    }).catch(function () {});
  }
  function show(m) {
    css(); showing = true;
    var sel = m.list[0].id;
    var bd = el('div', { class: 'modal-backdrop esl-bd' });
    var close = function () { if (bd.parentNode) bd.parentNode.removeChild(bd); document.removeEventListener('keydown', onKey); showing = false; setTimeout(function () { check(); }, 400); };
    var onKey = function (e) { if (e.key === 'Escape') { later[m.tx] = 1; close(); } };
    var cards = m.list.map(function (inv) {
      var rb = el('input', { type: 'radio', name: 'esl-inv', value: inv.id });
      rb.checked = inv.id === sel;
      var card = el('label', { class: 'esl-inv' + (inv.id === sel ? ' on' : '') }, [rb, el('div', null, [
        el('div', { class: 'nm' }, [inv.number + ' · ' + (inv.customer_name || '')]),
        el('div', { class: 'ln', dir: 'auto' }, [dmy(inv.date) + (inv.due_date ? ' · ' + t('due') + ' ' + dmy(inv.due_date) : '') + ' · ' + t('total') + ' ' + money(inv.total, inv.currency) + ' · ' + t('rem') + ' ' + money(inv.remaining, inv.currency)]),
        el('div', { class: 'esl-tags' }, [inv.kind === 'exact' ? el('span', { class: 'esl-tag', text: t('exact') }) : el('span', { class: 'esl-tag p', text: t('partial') }),
          inv.name_match ? el('span', { class: 'esl-tag n', text: t('name') }) : null])
      ])]);
      rb.addEventListener('change', function () { sel = inv.id; cards.forEach(function (c) { c.classList.toggle('on', c.querySelector('input').checked); }); });
      return card;
    });
    var yes = el('button', { type: 'button', class: 'btn primary', text: t('yes') });
    yes.addEventListener('click', function () {
      yes.disabled = true;
      var inv = m.list.filter(function (x) { return x.id === sel; })[0] || m.list[0];
      call('linkInvoicePayment', { invoice_id: inv.id, tx_id: m.tx }).then(function (r) {
        toast(t(r && r.status === 'paid' ? 'done' : 'donePart', { n: inv.number }));
        var rf = window.__falconScRefresh || window.__falconLanRefresh; if (rf) try { rf(); } catch (e) {}
        try { window.dispatchEvent(new CustomEvent('falcon-invoices-changed')); } catch (e) {}
        close();
      }, function (e) { yes.disabled = false; toast(String(e && (e.code || e.message) || e), 'error'); });
    });
    var no = el('button', { type: 'button', class: 'btn', text: t('no'), onclick: function () { addNo(m.tx); close(); } });
    var lt = el('button', { type: 'button', class: 'btn ghost', text: t('later'), onclick: function () { later[m.tx] = 1; close(); } });
    var box = el('div', { class: 'modal', dir: document.documentElement.dir || 'ltr' }, [
      el('div', { class: 'modal-header' }, [el('h2', { text: '🧾 ' + t('title') }), el('button', { type: 'button', class: 'icon-btn', text: '✕', onclick: function () { later[m.tx] = 1; close(); } })]),
      el('div', { class: 'modal-body' }, [
        el('div', { class: 'muted', text: t('lead') }),
        el('div', { class: 'esl-pay' }, [
          el('div', null, [el('div', { class: 'muted', text: t('pay') + ' · ' + dmy(m.date) }), el('b', { dir: 'ltr', text: money(m.amount, m.currency) })]),
          m.name ? el('div', null, [el('div', { class: 'muted', text: t('from') }), el('div', { dir: 'auto', text: m.name })]) : null,
          m.ref ? el('div', null, [el('div', { class: 'muted', text: t('ref') }), el('div', { dir: 'ltr', text: m.ref })]) : null
        ]),
        el('div', { class: 'esl-list' }, cards)
      ]),
      el('div', { class: 'modal-footer esl-foot' }, [lt, el('span', { class: 'sp' }), no, yes])
    ]);
    box.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    bd.appendChild(box); document.body.appendChild(bd); document.addEventListener('keydown', onKey);
    if (document.hidden) try { if (F().notify) F().notify('🧾 ' + t('title'), t('notifyBody', { a: money(m.amount, ''), c: m.currency, n: m.list[0].number })); } catch (e) {}
    return m;
  }
  function soon(id) { clearTimeout(timer); timer = setTimeout(function () { check(id); }, 1200); }

  // Paylaş / Telegram / dekont kutusu kaydından hemen sonra
  function wrap() {
    var D = window.FalconShamDekont;
    if (!D || !D.autoImport || D.autoImport.__esl) return !!(D && D.autoImport && D.autoImport.__esl);
    var orig = D.autoImport;
    D.autoImport = function () {
      return orig.apply(this, arguments).then(function (r) { if (r && r.id && !r.duplicate && r.direction === 'in') soon(r.id); return r; });
    };
    D.autoImport.__esl = true;
    return true;
  }
  var tries = 0, wi = setInterval(function () { if (wrap() || ++tries > 60) clearInterval(wi); }, 1000);
  // elle girilen / eşitlenen kayıtlar: açılışta, öne gelince ve ekran açıkken yarım dakikada bir
  setTimeout(function () { check(); }, 9000);
  setInterval(function () { if (!document.hidden) check(); }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) soon(); });
  window.addEventListener('focus', function () { soon(); });

  window.FalconEslestir = { check: check, show: show, version: VERSION, _t: t };
})();
