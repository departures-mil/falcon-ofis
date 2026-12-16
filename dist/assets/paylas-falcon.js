(function () {
  'use strict';
  var VERSION = '1.90.27';
  if (!window.FalconNative) return; // yalnız telefon (kabuk köprüsü)
  var TX = {

    tr: { reading: 'Dekont okunuyor · {n}/{total}', timing: 'Geçen {elapsed} sn · Tahmini kalan {remaining} sn', cancel: 'İptal et', cancelAll: 'Tümünü iptal et', got: 'Paylaşılan dekont alındı.', noreader: 'Paylaşılan dekont açılamadı. Dosyalar saklandı.', title: 'Paylaş ile dekont ekleme', desc: 'Sham Cash PDF veya görselini Paylaş → Falcon Ofis ile gönderin. Uygulama dekontu okur ve kasaya ekleme seçimini onayınıza sunar.', old: 'Paylaşım desteği için uygulamayı güncelleyin.', ready: 'Falcon Ofis paylaşım listesinde hazır.', last: 'Son paylaşılanlar', none: 'Henüz paylaşılan dekont yok.', big: 'Dosya 25 MB sınırını aşıyor: {n}', nofile: 'Paylaşımda okunabilir dosya yok.', notype: 'PDF veya görsel seçin: {n}', open: 'İncele' },
    en: { reading: 'Reading receipt · {n}/{total}', timing: 'Elapsed {elapsed} s · About {remaining} s left', cancel: 'Cancel', cancelAll: 'Cancel all', got: 'Shared receipt received.', noreader: 'Could not open the shared receipt. The files are kept.', title: 'Add receipts by sharing', desc: 'Send a Sham Cash PDF or image via Share → Falcon Ofis. Review the receipt and choose whether to post it to the cash box.', old: 'Update the app to enable sharing.', ready: 'Falcon Ofis is available in the share menu.', last: 'Recently shared', none: 'No receipts shared yet.', big: 'File exceeds the 25 MB limit: {n}', nofile: 'No readable file was shared.', notype: 'Choose a PDF or image: {n}', open: 'Review' },
    ar: { reading: 'قراءة الإيصال · {n}/{total}', timing: 'المدة {elapsed} ث · المتبقي تقريبًا {remaining} ث', cancel: 'إلغاء', cancelAll: 'إلغاء الكل', got: 'تم استلام الإيصال.', noreader: 'تعذّر فتح الإيصال. حُفظت الملفات.', title: 'إضافة الإيصالات بالمشاركة', desc: 'أرسل إيصال شام كاش بصيغة PDF أو صورة عبر مشاركة ← Falcon Ofis. راجع الإيصال واختر ترحيله إلى الصندوق.', old: 'حدّث التطبيق لتفعيل المشاركة.', ready: 'Falcon Ofis متاح في قائمة المشاركة.', last: 'الإيصالات الأخيرة', none: 'لم تتم مشاركة أي إيصال بعد.', big: 'يتجاوز الملف 25 ميغابايت: {n}', nofile: 'لم تتم مشاركة ملف قابل للقراءة.', notype: 'اختر ملف PDF أو صورة: {n}', open: 'مراجعة' }
  };
  var ui = function () { var l = (document.documentElement.lang || 'tr').slice(0, 2); return TX[l] ? l : 'tr'; };
  var t = function (k, o) { var s = (TX[ui()] || TX.tr)[k] || TX.tr[k] || k; if (o) Object.keys(o).forEach(function (x) { s = s.split('{' + x + '}').join(o[x] == null ? '' : o[x]); }); return s; };
  var S = function () { return window.FalconShare || null; };
  var level = function () { try { return S() ? Number(S().level()) || 0 : 0; } catch (e) { return 0; } };
  var LOG = 'paylas_log';
  function getLog() { try { return JSON.parse(localStorage.getItem(LOG) || '[]') || []; } catch (e) { return []; } }
  function addLog(o) { var l = getLog(); l.unshift(o); try { localStorage.setItem(LOG, JSON.stringify(l.slice(0, 30))); } catch (e) {} if (kart) render(); }

  // ---------- kısa mesaj ----------
  function toast(msg, act) {
    var d = document.createElement('div');
    d.className = 'pyf-toast'; d.setAttribute('dir', 'auto');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:84px;z-index:99999;background:#0f172a;color:#f1f5f9;border:1px solid #334155;border-radius:12px;padding:12px 14px;font-size:14px;box-shadow:0 8px 30px rgba(0,0,0,.45);display:flex;gap:10px;align-items:center';
    var s = document.createElement('span'); s.style.flex = '1'; s.textContent = msg; d.appendChild(s);
    if (act) { var b = document.createElement('button'); b.className = 'btn small primary'; b.textContent = act.label; b.onclick = function () { d.remove(); act.fn(); }; d.appendChild(b); }
    if (!act) d.style.pointerEvents = 'none';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, act ? 9000 : 2200);
    return d;
  }
  function notice(title, body) { try { if (window.FalconNative && window.FalconNative.showNotice && document.hidden) window.FalconNative.showNotice(title, body); } catch (e) {} }
  var reviewLabel = { tr: 'Paylaşılan dekontları incele', en: 'Review shared receipts', ar: 'مراجعة الإيصالات المشتركة' };

  // ---------- dosyayı parça parça oku ----------
  function bytesOf(it, job) {
    var CH = 512 * 1024, size = Number(it.size), got = 0;
    return new Promise(function (resolve, reject) {
      if (!Number.isSafeInteger(size) || size <= 0 || size > 25 * 1024 * 1024) return reject(new Error('read'));
      var bytes = new Uint8Array(size);
      function step() {
        try {
          if (job && job.cancelled) return reject(new Error('cancelled'));
          var bin = atob(S().read(it.path, got, Math.min(CH, size - got)) || '');
          if (!bin.length || got + bin.length > size) return reject(new Error('read'));
          for (var i = 0; i < bin.length; i++) bytes[got++] = bin.charCodeAt(i);
          if (got === size) resolve(bytes);
          else setTimeout(step, 0);
        } catch (e) { reject(e); }
      }
      step();
    });
  }
  var isOk = function (it) { return /pdf|image\//i.test(it.mime || '') || /\.(pdf|jpe?g|png|webp)$/i.test(it.name || ''); };
  // «ekle kira» / «sisteme ekle: kira» → «kira»; yalnız tetik → ''
  function noteOf(text) {
    var s = String(text || '').trim();
    if (/^https?:\/\//i.test(s)) return '';
    return s.replace(/^(sisteme\s+)?ekle\b[\s:,\-–]*/i, '').trim().slice(0, 300);
  }

  // v1.89: kalıcı sıra — kabuktan alınan paylaşımlar işlenip bitene kadar burada durur (program kapanırsa açılışta devam)
  var QK = 'paylas_queue';
  function cancelled(path) { return localStorage.getItem('paylas_cancel:' + path) === '1'; }
  function qGet() { try { var a = JSON.parse(localStorage.getItem(QK) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return !cancelled(x.path); }) : []; } catch (e) { return []; } }
  function qSet(a) { localStorage.setItem(QK, JSON.stringify(a)); }
  function qDrop(it) { qSet(qGet().filter(function (x) { return !(x.path === it.path && x.at === it.at); })); }

  var busy = false, recovering = false, activeReads = 0, shown = new Set();
  function readProgress(change) {
    activeReads += change;
    if (!S() || typeof S().busy !== 'function') return;
    try { if (activeReads === 1 && change === 1) S().busy(true, ''); if (activeReads === 0) S().busy(false, ''); } catch (e) {}
  }
  var READ_TIMEOUT = 27000;
  function scanReceipt(u8, mime, name, manual) {
    var reader = window.FalconShamDekont;
    var started = Date.now();
    var options = { localOnly: true, shared: true }, timer;
    var fallback = function () { return { doc: {}, source: 'none', diffs: [], preview: options.preview }; };
    readProgress(1);
    var scan = Promise.resolve().then(function () {
      return reader.read(u8, mime, name, null, null, options);
    }).catch(fallback);
    var deadline = new Promise(function (resolve) { timer = setTimeout(resolve, READ_TIMEOUT); });
    return Promise.race(manual ? [scan, manual, deadline] : [scan, deadline]).then(function (result) {
      return Object.assign({}, result || fallback(), { readMs: Date.now() - started });
    }).finally(function () {
      options.stopped = true;
      clearTimeout(timer);
      readProgress(-1);
    });
  }

  // Yalnız yeni paylaşımları tara. Kalıcı sıradaki eski dosyalar kullanıcıyı bekler.
  var background = null, results = new Map(), averageRead = READ_TIMEOUT;
  function cancelBackground() {
    if (!background) return;
    background.cancelled = true;
    if (background.active) background.active.cancel();
    background.bar.remove();
    background = null;
  }
  function enqueueBackground(items) {
    if (!items.length) return;
    if (background) {
      items.forEach(background.add);
      background.update();
      return;
    }
    var status = el('span', { role: 'status', style: 'flex:1;min-width:0' });
    var cancel = el('button', { type: 'button', class: 'btn small', text: t('cancelAll') });
    var list = el('div', { style: 'max-height:25vh;overflow:auto;display:grid;gap:4px' });
    var bar = el('div', { class: 'pyf-progress', dir: ui() === 'ar' ? 'rtl' : 'ltr',
      style: 'position:fixed;inset-inline:12px;bottom:calc(78px + env(safe-area-inset-bottom,0px));margin:auto;max-width:420px;z-index:99999;display:grid;gap:8px;padding:8px 12px;background:#0f172a;color:#f1f5f9;border:1px solid #334155;border-radius:12px;font-size:14px'
    }, [el('div', { style: 'display:flex;align-items:center;gap:8px' }, [status, cancel]), list]);
    var job = background = { items: [], bar: bar, index: 0, completed: 0 };
    job.update = function () { status.textContent = t('reading', { n: job.index + 1, total: job.items.length }); };
    job.add = function (it) {
      var button = el('button', { type: 'button', class: 'btn small', text: t('cancel'), 'aria-label': t('cancel') + ' · ' + it.name });
      var row = el('div', { style: 'display:flex;align-items:center;gap:8px' }, [
        el('span', { dir: 'auto', text: it.name, style: 'flex:1;min-width:0;overflow-wrap:anywhere' }), button
      ]);
      var task = { file: it, row: row };
      task.interrupt = new Promise(function (resolve) {
        task.cancel = function () {
          task.cancelled = true;
          resolve();
          row.remove();
        };
      });
      button.onclick = task.cancel;
      job.items.push(task);
      list.appendChild(row);
    };
    items.forEach(job.add);
    cancel.onclick = cancelBackground;
    var timing = el('div', { class: 'muted' });
    bar.appendChild(timing);
    job.started = Date.now();
    job.updateTime = function () {
      var now = Date.now();
      var pending = job.items.slice(job.index + 1).filter(function (task) { return !task.cancelled; }).length;
      var activeTime = job.active ? now - job.active.started : 0;
      var remaining = Math.max(0, averageRead - activeTime) + pending * averageRead;
      timing.textContent = t('timing', { elapsed: Math.floor((now - job.started) / 1000), remaining: Math.ceil(remaining / 1000) });
    };
    job.timer = setInterval(job.updateTime, 1000);
    document.body.appendChild(bar);
    processBatch(job);
  }
  async function processBatch(job) {
    readProgress(1);
    try {
      for (; job.index < job.items.length && !job.cancelled; job.index++) {
        var task = job.items[job.index];
        if (task.cancelled) continue;
        task.started = Date.now();
        job.active = task;
        job.update();
        job.updateTime();
        var it = task.file;
        try {
          var bytes = await bytesOf(it, task);
          if (task.cancelled) continue;
          var result = await scanReceipt(bytes, it.mime, it.name, task.interrupt);
          // Önizlemeyi incelerken üret, çok sayıda büyük tuvali bellekte tutma.
          if (task.cancelled) continue;
          if (result.source !== 'none') {
            averageRead = Math.max(1000, 0.7 * (Date.now() - task.started) + 0.3 * averageRead);
            results.set(it.path, Object.assign({}, result, { preview: null, canvas: null }));
          }
        } catch (e) { /* Okunamayan asıl dosya elle inceleme için sırada kalır. */ }
        finally {
          if (!task.cancelled) job.completed++;
          task.row.remove();
          job.active = null;
        }
      }
    } finally {
      clearInterval(job.timer);
      readProgress(-1);
      job.bar.remove();
      if (background === job) background = null;
    }
    if (job.cancelled || !job.completed) return;
    notice('Falcon Ofis', reviewLabel[ui()]);
    if (!document.hidden) toast(t('got'), { label: t('open'), fn: openPending });
  }
  function openPending() {
    cancelBackground();
    var reader = window.FalconShamDekont;
    if (!reader) { toast(t('noreader')); return; }
    var items = qGet().filter(function (it) { return !shown.has(it.path); });

    var review = items.map(function (it) {
      shown.add(it.path);
      return {
        file: { originalName: it.name || 'dekont', mime: it.mime },
        loadBytes: function () { return bytesOf(it); },
        result: results.get(it.path),
        readResult: scanReceipt,
        shared: true,
        note: noteOf(it.text),
        onCancel: function () {
          // Android recovery can return the same staged path after a restart.
          localStorage.setItem('paylas_cancel:' + it.path, '1');
          results.delete(it.path);
          shown.delete(it.path);
          try { qDrop(it); } catch (_) { /* filtered by qGet */ }
          try { S().remove(it.path); } catch (_) { /* filtered on recovery */ }
          if (kart) render();
        },
        onSaved: function (r) {
          results.delete(it.path);
          qDrop(it);
          S().remove(it.path);
          shown.delete(it.path);
          addLog({ at: Date.now(), n: it.name, tx: r.id, dup: r.duplicate, ref: r.ref, amt: r.amount, cur: r.currency, dir: r.direction });
        }
      };
    });
    reader.open({ items: review, onClose: function () { shown.clear(); } });
  }

  function run() {
    if (busy || !S()) return;
    busy = true;
    try {
      var pending = S().pending();
      var canPeek = typeof S().peek === 'function';
      var incoming = pending ? JSON.parse((canPeek ? S().peek() : S().take()) || '[]') : [];
      var fresh = incoming.filter(function (it) {
        if (it.error === 'big') toast(t('big', { n: it.name }));
        else if (it.error || !it.path) toast(t('nofile'));
        else if (!isOk(it)) { S().remove(it.path); toast(t('notype', { n: it.name })); }
        else return true;
        return false;
      });
      if (!recovering && typeof S().recover === 'function') {
        fresh = fresh.concat(JSON.parse(S().recover() || '[]').filter(isOk));
      }
      var list = qGet();
      var added = [];
      fresh.forEach(function (it) {
        if (cancelled(it.path)) return;
        if (!list.some(function (inQueue) { return inQueue.path === it.path; })) { list.push(it); added.push(it); }
      });
      if (added.length) qSet(list);
      if (canPeek && pending) S().ack(JSON.stringify(incoming));
      recovering = true;
      if (pending && activeReads === 0 && typeof S().busy === 'function') S().busy(false, '');
      if (added.length && kart) render();
      if (window.FalconShamDekont) {
        enqueueBackground(added.filter(function (it) { return incoming.some(function (x) { return x.path === it.path; }); }));
      }
    } catch (error) {
      if (!warned) { warned = true; toast(t('noreader')); }
      console.warn('FalconShare', error);
    } finally { busy = false; }
  }
  var warned = false;

  // ---------- Ayarlar kartı ----------
  var kart = null;
  function el(tag, a, kids) { var e = document.createElement(tag); if (a) Object.keys(a).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); }); (kids || []).forEach(function (k) { if (k) e.appendChild(k); }); return e; }
  function css() {
    if (document.getElementById('pyf-css')) return;
    var s = document.createElement('style'); s.id = 'pyf-css';
    s.textContent = '.pyf-kart{padding:16px;margin-top:14px}.pyf-kart h3{margin:0 0 8px;font-size:15px;font-weight:600}.pyf-kart .pyf-d{font-size:13px;opacity:.8;line-height:1.5;margin:0 0 10px}' +
      '.pyf-kart .pyf-s{font-size:13px;margin:0 0 10px}.pyf-kart .pyf-l{font-size:12.5px;border-top:1px solid rgba(148,163,184,.2);padding:6px 0;display:flex;gap:8px;justify-content:space-between}.pyf-kart .pyf-e{color:#f59e0b}';
    document.head.appendChild(s);
  }
  function render() {
    if (!kart) return;
    kart.setAttribute('dir', ui() === 'ar' ? 'rtl' : 'ltr');
    kart.innerHTML = '';
    kart.appendChild(el('h3', { text: t('title') }));
    kart.appendChild(el('p', { class: 'pyf-d', text: t('desc') }));
    kart.appendChild(el('p', { class: 'pyf-s', text: level() >= 6 ? t('ready') : t('old') }));
    kart.appendChild(el('div', { class: 'muted', style: 'font-size:12px;margin:6px 0 2px', text: t('last') }));
    var items = qGet();
    if (items.length) {
      var pending = el('button', { type: 'button', class: 'btn', text: reviewLabel[ui()] + ' (' + items.length + ')' });
      pending.onclick = openPending;
      kart.appendChild(pending);
    }
    var l = getLog();
    if (!l.length) kart.appendChild(el('div', { class: 'pyf-l muted', text: t('none') }));
    l.slice(0, 8).forEach(function (x) {
      var d = new Date(x.at), when = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      var txt = x.err ? '⚠ ' + (x.n || '') : x.dup ? 'ℹ #' + (x.ref || '') : (x.dir === 'in' ? '↙ ' : '↗ ') + x.amt + ' ' + (x.cur || '') + (x.other ? ' · ' + x.other : '');
      kart.appendChild(el('div', { class: 'pyf-l' + (x.err ? ' pyf-e' : '') }, [el('span', { dir: 'auto', text: txt }), el('span', { class: 'muted', text: when })]));
    });
  }
  function yerlestir() {
    var h = document.querySelector('.tgf-kart') || document.querySelector('.dk-kart') || document.querySelector('.kul-kart');
    var kopya = document.querySelectorAll('.pyf-kart');
    for (var i = 0; i < kopya.length; i++) if (kopya[i] !== kart) kopya[i].remove();
    if (!h || !h.parentNode) { if (kart && !document.body.contains(kart)) kart = null; return; }
    if (h.nextElementSibling === kart) return;
    css();
    var yeni = !kart;
    if (!kart) kart = el('div', { class: 'card pyf-kart' });
    h.parentNode.insertBefore(kart, h.nextSibling);
    if (yeni) render();
  }
  function bas() {
    yerlestir();
    var bek = 0;
    new MutationObserver(function () { if (!bek) bek = setTimeout(function () { bek = 0; yerlestir(); }, 120); }).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(function () { if (kart) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    // v1.89: ekran gizliyken (program aşağı alınmış) de çalışır; kabuk WebView'i duraklatmaz
    setTimeout(run, 600);
    setInterval(run, 2000);
    document.addEventListener('visibilitychange', function () { setTimeout(run, document.hidden ? 50 : 400); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bas); else bas();
  window.FalconPaylas = { version: VERSION, run: run, openPending: openPending, level: level, _test: { noteOf: noteOf, getLog: getLog, qGet: qGet } };
})();
