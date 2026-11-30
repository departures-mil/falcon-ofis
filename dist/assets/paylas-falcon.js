/*
 * v1.83.0 Falcon Ofis — «Paylaş → Falcon Ofis» (yalnız telefon, kabuk 6).
 * Telegram, WhatsApp, Dosyalar, Gmail… herhangi bir uygulamadan Sham Cash dekontu (PDF / resim) paylaşılınca kabuk (ShareActivity)
 * dosyayı uygulamanın klasörüne bayt bayt kopyalar; bu eklenti açılışta / öne gelince alır ve FalconShamDekont.autoImport ile onay
 * beklemeden kaydeder (online → offline teyit, yön, kopya engeli, geç gelen okumayla tamamlama). Paylaşımla gelen yazı Notum olur
 * («ekle kira» → «kira»). Sonuç ekranda kısa mesaj + bildirim; Ayarlar'da «📲 Paylaş ile dekont ekleme» kartı (son kayıtlar).
 * Eski kabukta (≤5) Paylaş yok → kartta «uygulamayı güncelleyin».
 * v1.83.2: telefonda da Sham Cash bölge OCR'ı (nokta vuruşlu rakamlar; önceden yalnız masaüstü → gerçek dekontta tutar boş, «okunamadı»); okunamazsa nedeni yazılır.
 * v1.89.0: ÇEVRİMDIŞI ÖNCE + ARKA PLAN — dekont önce çevrimdışı okunur ve (çevrimiçiyle sürekli kıyaslanan kalite yeterliyse) hemen kaydedilir;
 *   çevrimiçi okuma arkada teyit eder, fark varsa kayıt düzeltilir ve bildirilir. Program aşağı alınsa da iş sürer (ekran gizliyken de çalışır,
 *   sonuç bildirimle); program kapatılırsa sıra `localStorage.paylas_queue`'da kalır ve bir sonraki açılışta kaldığı yerden devam eder.
 * v1.89.0 (kabuk 7): iş sürerken FalconShare.busy(true) → ön plan servisi + bildirim «📲 Dekont işleniyor…»; Android süreci aşağı alınınca /
 *   son uygulamalardan kaydırılınca öldürmez. Sıra ve geç teyitler bitince busy(false). Kabuk 6'da busy yok (yalnız kalıcı sıra).
 * v1.83.1: dekont okuyucusu yüklenmemişse sessiz beklemez (20 sn sonra uyarı, paylaşım kaybolmaz); paylaşım fark edilir edilmez «alındı» mesajı.
 */
(function () {
  'use strict';
  var VERSION = '1.89.1';
  if (!window.FalconNative) return; // yalnız telefon (kabuk köprüsü)
  var TX = {
    tr: { got: '📲 Paylaşılan dekont alındı, okunuyor…', noreader: '⚠ Dekont okuyucusu yüklenemedi — paylaşım saklandı, programı kapatıp açın.', title: '📲 Paylaş ile dekont ekleme', desc: 'Telegram, WhatsApp, Dosyalar ya da Gmail\'de Sham Cash dekontuna (PDF / resim) uzun basın → Paylaş → «Falcon Ofis». Program açılır ve dekontu onay beklemeden kasaya işler. Birden fazla dosya da paylaşılabilir; paylaşırken yazdığınız metin Notum olur. İnternet yoksa çevrimdışı okunur.',
      old: '⚠ Bu özellik için uygulamayı güncelleyin (üst çubuktaki Güncelle). Yeni sürümde «Falcon Ofis» paylaşım listesinde görünür.', ready: '✓ Hazır — paylaşım listesinde «Falcon Ofis» görünür.', last: 'Son paylaşılanlar', none: 'Henüz paylaşılan dekont yok.',
      added: '✅ {d} eklendi · {a} {c} · {acc}', dup: 'ℹ Bu dekont zaten kayıtlı (#{r})', fail: '⚠ Dekont okunamadı ({w}) — dosya saklandı: {n}', big: '⚠ Dosya çok büyük (en çok 25 MB): {n}', nofile: '⚠ Paylaşılan şeyde dosya yok', notype: '⚠ Yalnız PDF ve resim: {n}',
      reading: '📲 Paylaşılan dekont okunuyor… ({i}/{n})', open: 'Aç', in: 'Para Girişi', out: 'Para Çıkışı', review: 'gözden geçirin', why_amount: 'tutar okunamadı', why_type: 'PDF / resim değil', why_save: 'dosya saklanamadı', why_acc: 'kasa yok', why_dup: '', why_x: 'okuma hatası', fast: '⚡ çevrimdışı', lateFix: '🌐 Çevrimiçi kontrol {n} alanı düzeltti: {f}', lateOk: '✓ Çevrimiçi kontrol: aynı', resumed: '📲 Yarım kalan {n} paylaşım işleniyor…' },
    en: { got: '📲 Shared receipt received, reading…', noreader: '⚠ The receipt reader did not load — the share is kept, close and reopen the app.', title: '📲 Add receipts by sharing', desc: 'In Telegram, WhatsApp, Files or Gmail long-press a Sham Cash receipt (PDF / image) → Share → «Falcon Ofis». The app opens and records it to the cash box without asking. Several files can be shared at once; text you type while sharing becomes My note. Without internet it is read offline.',
      old: '⚠ Update the app for this feature (Update on the top bar). In the new version «Falcon Ofis» appears in the share list.', ready: '✓ Ready — «Falcon Ofis» appears in the share list.', last: 'Recently shared', none: 'No receipts shared yet.',
      added: '✅ {d} added · {a} {c} · {acc}', dup: 'ℹ This receipt is already recorded (#{r})', fail: '⚠ The receipt could not be read ({w}) — file kept: {n}', big: '⚠ File too large (max 25 MB): {n}', nofile: '⚠ Nothing to add: no file was shared', notype: '⚠ Only PDF and images: {n}',
      reading: '📲 Reading the shared receipt… ({i}/{n})', open: 'Open', in: 'Money in', out: 'Money out', review: 'please review', why_amount: 'amount not readable', why_type: 'not a PDF / image', why_save: 'file could not be stored', why_acc: 'no cash box', why_dup: '', why_x: 'read error', fast: '⚡ offline', lateFix: '🌐 Online check corrected {n} field(s): {f}', lateOk: '✓ Online check: identical', resumed: '📲 Resuming {n} unfinished share(s)…' },
    ar: { got: '📲 تم استلام الإيصال المُشارَك، جارٍ القراءة…', noreader: '⚠ تعذّر تحميل قارئ الإيصالات — حُفظت المشاركة، أغلق البرنامج وافتحه من جديد.', title: '📲 إضافة الإيصال بالمشاركة', desc: 'في تيليغرام أو واتساب أو الملفات أو Gmail اضغط مطولاً على إيصال شام كاش (PDF / صورة) ← مشاركة ← «Falcon Ofis». يُفتح البرنامج ويسجّل الإيصال في الصندوق دون انتظار موافقة. يمكن مشاركة عدة ملفات معاً، والنص الذي تكتبه عند المشاركة يصبح «ملاحظتي». بدون إنترنت يُقرأ دون اتصال.',
      old: '⚠ حدّث التطبيق لاستخدام هذه الميزة (زر التحديث في الشريط العلوي). في الإصدار الجديد يظهر «Falcon Ofis» في قائمة المشاركة.', ready: '✓ جاهز — يظهر «Falcon Ofis» في قائمة المشاركة.', last: 'آخر المشاركات', none: 'لم تتم مشاركة أي إيصال بعد.',
      added: '✅ أُضيف {d} · {a} {c} · {acc}', dup: 'ℹ هذا الإيصال مسجّل مسبقاً (#{r})', fail: '⚠ تعذّرت قراءة الإيصال ({w}) — حُفظ الملف: {n}', big: '⚠ الملف كبير جداً (25 ميغابايت كحد أقصى): {n}', nofile: '⚠ لا يوجد ملف في المشاركة', notype: '⚠ ملفات PDF والصور فقط: {n}',
      reading: '📲 جارٍ قراءة الإيصال المُشارَك… ({i}/{n})', open: 'فتح', in: 'إيداع', out: 'سحب', review: 'يرجى المراجعة', why_amount: 'تعذّرت قراءة المبلغ', why_type: 'ليس PDF / صورة', why_save: 'تعذّر حفظ الملف', why_acc: 'لا يوجد صندوق', why_dup: '', why_x: 'خطأ في القراءة', fast: '⚡ دون اتصال', lateFix: '🌐 صحّح التحقق عبر الإنترنت {n} حقلاً: {f}', lateOk: '✓ التحقق عبر الإنترنت: مطابق', resumed: '📲 متابعة {n} مشاركة غير مكتملة…' }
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
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, act ? 9000 : 6000);
    return d;
  }
  function notice(title, body) { try { if (window.FalconNative && window.FalconNative.showNotice && document.hidden) window.FalconNative.showNotice(title, body); } catch (e) {} }
  var goCash = function () { location.hash = '#/cash'; };

  // ---------- dosyayı parça parça oku ----------
  function bytesOf(it) {
    var CH = 1536 * 1024, size = Number(it.size) || 0, parts = [], got = 0;
    return new Promise(function (resolve, reject) {
      var step = function () {
        if (got >= size) {
          var u8 = new Uint8Array(got), o = 0;
          parts.forEach(function (p) { u8.set(p, o); o += p.length; });
          return resolve(u8);
        }
        var b64 = S().read(it.path, got, CH);
        if (b64 == null || b64 === '') return got ? step2() : reject(new Error('read'));
        var bin = atob(b64), p = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) p[i] = bin.charCodeAt(i);
        parts.push(p); got += p.length;
        setTimeout(step, 0);
      };
      var step2 = function () { size = got; step(); };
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
  function qGet() { try { var a = JSON.parse(localStorage.getItem(QK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function qSet(a) { try { localStorage.setItem(QK, JSON.stringify(a)); } catch (e) {} }
  function qDrop(it) { qSet(qGet().filter(function (x) { return !(x.path === it.path && x.at === it.at); })); }
  function flush() { try { var I = window.__falconInternals; if (I && I.db && I.db.flush) I.db.flush(); } catch (e) {} }
  var FL = { tr: { amount: 'tutar', ref: 'işlem no', date: 'tarih', time: 'saat', currency: 'para birimi', from_name: 'gönderen', to_name: 'alıcı', from_account: 'gönderen hesap', to_account: 'alıcı hesap', kind: 'tür' },
    en: { amount: 'amount', ref: 'transaction no', date: 'date', time: 'time', currency: 'currency', from_name: 'sender', to_name: 'recipient', from_account: 'sender account', to_account: 'recipient account', kind: 'type' },
    ar: { amount: 'المبلغ', ref: 'رقم العملية', date: 'التاريخ', time: 'الوقت', currency: 'العملة', from_name: 'المرسل', to_name: 'المستلم', from_account: 'حساب المرسل', to_account: 'حساب المستلم', kind: 'النوع' } };
  // v1.89 kabuk 7: ön plan servisi (iş bitene kadar)
  var lates = 0, fgOn = false, fgT = 0;
  function fg(on) {
    try {
      if (!S() || typeof S().busy !== 'function') return;
      if (on) { clearTimeout(fgT); if (!fgOn) { fgOn = true; S().busy(true, ''); } }
      else { clearTimeout(fgT); fgT = setTimeout(function () { if (!busy && lates <= 0 && fgOn) { fgOn = false; try { S().busy(false, ''); } catch (e) {} } }, 1500); }
    } catch (e) {}
  }
  var busy = false, waitSince = 0, warned = false, resumedOnce = false;
  function run() {
    if (busy || !S()) return;
    var hasPend = false; try { hasPend = !!(S().pending && S().pending()); } catch (e) {}
    if (!hasPend && !qGet().length) return;
    var D = window.FalconShamDekont;
    if (!D || !D.autoImport) { // okuyucu henüz yok: paylaşım kabukta durur, 20 sn sonra bir kez uyar
      if (!waitSince) { waitSince = Date.now(); toast(t('got')); }
      else if (!warned && Date.now() - waitSince > 20000) { warned = true; toast(t('noreader')); }
      setTimeout(run, 2000); return;
    }
    waitSince = 0;
    busy = true;
    var fresh = [];
    if (hasPend) { try { fresh = JSON.parse(S().take() || '[]') || []; } catch (e) { fresh = []; } }
    fresh.forEach(function (it) { if (!it.at) it.at = Date.now(); });
    var old = qGet();
    if (old.length && !resumedOnce && !fresh.length) toast(t('resumed', { n: old.length }));
    resumedOnce = true;
    var list = old.concat(fresh.filter(function (it) { return !old.some(function (x) { return x.path === it.path && x.at === it.at; }); }));
    qSet(list);
    if (list.length) fg(true);
    var seq = Promise.resolve(), n = list.length, i = 0;
    list.forEach(function (it) {
      seq = seq.then(function () { return one(it); }).then(function () { qDrop(it); }, function () { qDrop(it); });
    });
    function one(it) {
      return Promise.resolve().then(function () {
        i++;
        var nm = it.name || 'dekont';
        if (it.error === 'nofile') { toast(t('nofile')); return; }
        if (it.error === 'big') { toast(t('big', { n: nm })); addLog({ at: Date.now(), n: nm, err: 'big' }); return; }
        if (it.error || !it.path) { toast(t('fail', { n: nm, w: t('why_x') })); addLog({ at: Date.now(), n: nm, err: 'read' }); return; }
        if (!isOk(it)) { toast(t('notype', { n: nm })); S().remove(it.path); addLog({ at: Date.now(), n: nm, err: 'type' }); return; }
        if (old.indexOf(it) >= 0) { var probe = ''; try { probe = S().read(it.path, 0, 1); } catch (e) {} if (!probe) return; } // önceki oturumda bitmiş (dosya silinmiş)
        var wait = toast(t('reading', { i: i, n: n }));
        return bytesOf(it).then(function (u8) {
          var mw = Number(localStorage.getItem('tg_wait')) || 15;
          return D.autoImport(u8, { name: nm, mime: it.mime || '', maxWait: mw, description: '📲 ' + (ui() === 'ar' ? 'مشاركة' : ui() === 'en' ? 'Shared' : 'Paylaş'), note: noteOf(it.text), refHint: it.at });
        }).then(function (r) {
          wait.remove(); S().remove(it.path);
          var rf = window.__falconScRefresh || window.__falconLanRefresh; if (rf) try { rf(); } catch (e) {}
          if (r.duplicate) { toast(t('dup', { r: r.ref || '' }), { label: t('open'), fn: goCash }); addLog({ at: Date.now(), n: nm, dup: true, ref: r.ref, tx: r.id }); return; }
          var msg = t('added', { d: t(r.direction), a: Number(r.amount).toLocaleString(ui() === 'ar' ? 'ar-SY' : ui()), c: r.currency, acc: r.accountName }) + (r.review && r.review.length ? ' · ' + t('review') : '');
          if (r.offFirst) msg += ' · ' + t('fast');
          flush();
          toast(msg, { label: t('open'), fn: goCash });
          notice('Falcon Ofis', msg);
          var lg = { at: Date.now(), n: nm, tx: r.id, dir: r.direction, amt: r.amount, cur: r.currency, ref: r.ref, other: r.other || '', rv: r.review || [], fast: !!r.offFirst };
          addLog(lg);
          // v1.89: çevrimdışı kaydedildiyse çevrimiçi teyit arkada; fark varsa kayıt düzeltilir (shamcash fill 'late') ve bildirilir
          if (r.offFirst && r.late) { lates++; var lt = setTimeout(function () { lates = Math.max(0, lates - 1); fg(false); }, 120000); r.late.then(function (x) {
            if (!x || !x.aiDoc) return;
            var df = (x.diffs || []).filter(function (k) { return k !== 'time'; }), L = FL[ui()] || FL.tr;
            var rf2 = window.__falconScRefresh || window.__falconLanRefresh; if (rf2) try { rf2(); } catch (e) {}
            flush();
            if (df.length) { var m2 = t('lateFix', { n: df.length, f: df.map(function (k) { return L[k] || k; }).join(', ') }); toast(m2, { label: t('open'), fn: goCash }); notice('Falcon Ofis', m2); }
            var l2 = getLog(); for (var j = 0; j < l2.length; j++) if (l2[j].tx === r.id) { l2[j].chk = df.length ? 'fix' : 'ok'; break; }
            try { localStorage.setItem(LOG, JSON.stringify(l2)); } catch (e) {} if (kart) render();
          }, function () {}).then(function () { clearTimeout(lt); lates = Math.max(0, lates - 1); fg(false); }); }
        }).catch(function (e) {
          wait.remove();
          var c = String((e && (e.code || e.message)) || ''), w = /AMOUNT/.test(c) ? t('why_amount') : /type|FILE_TYPE/i.test(c) ? t('why_type') : /^save$/.test(c) ? t('why_save') : /ACCOUNT/.test(c) ? t('why_acc') : t('why_x');
          toast(t('fail', { n: nm, w: w }), { label: t('open'), fn: goCash });
          addLog({ at: Date.now(), n: nm, err: (e && (e.code || e.message)) || 'fail' });
        });
      });
    }
    seq.then(function () { busy = false; if (S().pending() || qGet().length) setTimeout(run, 300); else fg(false); }, function () { busy = false; fg(false); });
  }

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
    var l = getLog();
    if (!l.length) kart.appendChild(el('div', { class: 'pyf-l muted', text: t('none') }));
    l.slice(0, 8).forEach(function (x) {
      var d = new Date(x.at), when = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      var txt = x.err ? '⚠ ' + (x.n || '') : x.dup ? 'ℹ #' + (x.ref || '') : (x.dir === 'in' ? '↙ ' : '↗ ') + x.amt + ' ' + (x.cur || '') + (x.other ? ' · ' + x.other : '') + (x.rv && x.rv.length ? ' · ' + t('review') : '') + (x.fast ? ' · ⚡' : '') + (x.chk === 'fix' ? ' · 🌐✎' : x.chk === 'ok' ? ' · 🌐✓' : '');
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
  window.FalconPaylas = { version: VERSION, run: run, level: level, _test: { noteOf: noteOf, getLog: getLog, qGet: qGet } };
})();
