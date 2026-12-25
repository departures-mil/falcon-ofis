/*
 * Yerel ağ eşitleme (internetsiz Wi‑Fi eşitleme) — arayüz çekirdeği. Uygulamadan bağımsızdır.
 * Gerekenler: lan-vendor.js (QR üretme + okuma) önce yüklenir, sonra bu dosya, sonra uygulama
 * window.LanCore.init(adapter) çağırır. Adaptörün alanları LAN-KILAVUZ.md içinde anlatılır.
 *
 * Birleştirme kuralları (iki tarafta da aynı sonuç çıkar, hiçbir kayıt kaybolmaz):
 *  - Kayıt yalnızca bir tarafta varsa eklenir; ancak öbür tarafta o kayıttan SONRA silinmişse silinir.
 *  - İki tarafta da varsa ve farklıysa daha yeni değiştirilen kalır, eskisi "çakışma yedeği"ne yazılır.
 *  - Silme kayıtları birleştirilir; silmeden sonra düzenlenen kayıt geri gelir (veri kaybı olmaz).
 *  - Fotoğraf / dosya: yalnızca eksik olan taraf alır; var olan dosyanın üstüne asla yazılmaz.
 */
(function () {
  'use strict';

  const TXT = {
    tr: {
      title: 'Wi‑Fi ile eşitleme (internetsiz)', open: 'Wi‑Fi eşitlemeyi aç', stop: 'Wi‑Fi eşitlemeyi kapat',
      desk_on: 'Telefonda bu programı açın → 📶 → "QR kodu okut". Kod bir kez okutulur, sonra tek tuşla eşitlenir.',
      desk_off: 'Açınca bu bilgisayar aynı Wi‑Fi\'deki telefonlarınızla internetsiz eşitlenir. Windows "erişime izin ver" sorarsa İzin ver deyin.',
      code: 'Bağlantı kodu', reset: 'Eşleşmeyi sıfırla', reset_q: 'Eşleşmiş cihazlar yeniden QR okutmak zorunda kalır. Devam?',
      scan: 'QR kodu okut', scan_hint: 'Bilgisayardaki Wi-Fi eşleştirme kodunu çerçeveye getirin', photo: 'Fotoğrafını çek', image: 'Görsel seç',
      manual: 'Kod ile bağlan', manual_ph: 'ör. J7-ABCD-2345', connect: 'Bağlan',
      paired: 'Eşleşmiş cihazlar', sync: 'Eşitle', forget: 'Unut', none: 'Henüz eşleşmiş cihaz yok.',
      finding: 'Cihaz aranıyor…', sending: 'Kayıtlar gönderiliyor…', merging: 'Kayıtlar birleştiriliyor…', photos: 'Fotoğraflar',
      done: 'Eşitlendi', added: 'yeni', updated: 'güncellendi', removed: 'arşive alındı', conflicts: 'çakışma yedeklendi', files: 'dosya',
      nochange: 'Her şey zaten aynı.', filesPending: 'Bazı ekler bekliyor. Bağlantı geldiğinde yeniden denenecek.',
      e_find: 'Cihaz bulunamadı. İkisi aynı Wi‑Fi\'de mi (ya da bilgisayar telefonun hotspot\'una bağlı mı) ve bilgisayarda program açık mı?',
      e_key: 'Eşleşme geçersiz. Bilgisayardaki QR kodu yeniden okutun.', e_app: 'Bu kod başka bir programa ait.',
      e_acc: 'Bu iki cihaz farklı hesaplarda. Aynı hesaptaki cihazlar eşitlenebilir.', e_qr: 'QR kod okunamadı. Yeniden deneyin.',
      e_cam: 'Kamera açılamadı, fotoğrafını çekerek deneyin.', e_old: 'Bu özellik için önce uygulamayı güncelleyin (Ayarlar → Güncelle).',
      e_net: 'Bağlantı koptu', tip: 'İnternet ya da modem yoksa: telefonun hotspot\'unu açın, bilgisayarı ona bağlayın, sonra eşitleyin.',
      this_pc: 'Bu bilgisayar', other: 'Başka bir bilgisayara bağlan', from: 'ile eşitlendi', last: 'Son', auto: 'Aynı ağdayken otomatik eşitle',
      close: 'Kapat', busy: 'Eşitleme sürüyor…', e_ver: 'İki cihaz farklı sürümde. Önce ikisini de güncelleyin (sağ üstteki Güncelle), sonra eşitleyin.', e_save: 'Kayıtlar yazılamadı; hiçbir şey değiştirilmedi. Yeniden deneyin.', conf: 'Çakışma yedekleri', e_master: 'Önce ana şifreyi girin: Wi‑Fi eşitleme kayıtları ana şifreyle şifreleyerek gönderir. İki cihazda aynı ana şifre olmalı.'
    },
    en: {
      title: 'Wi‑Fi sync (no internet)', open: 'Turn on Wi‑Fi sync', stop: 'Turn off Wi‑Fi sync',
      desk_on: 'On the phone open this app → 📶 → "Scan QR code". Scan once, then sync with one tap.',
      desk_off: 'When on, this computer syncs with your phones on the same Wi‑Fi without internet. If Windows asks to allow access, choose Allow.',
      code: 'Connection code', reset: 'Reset pairing', reset_q: 'Paired devices will have to scan the QR code again. Continue?',
      scan: 'Scan QR code', scan_hint: 'Center the computer’s Wi-Fi pairing code', photo: 'Take a photo of it', image: 'Choose image',
      manual: 'Connect with code', manual_ph: 'e.g. J7-ABCD-2345', connect: 'Connect',
      paired: 'Paired devices', sync: 'Sync', forget: 'Forget', none: 'No paired devices yet.',
      finding: 'Looking for the device…', sending: 'Sending records…', merging: 'Merging records…', photos: 'Photos',
      done: 'Synced', added: 'new', updated: 'updated', removed: 'archived', conflicts: 'conflicts backed up', files: 'files',
      nochange: 'Everything is already the same.', filesPending: 'Some attachments are pending. They will be retried when the connection returns.',
      e_find: 'Device not found. Are both on the same Wi‑Fi (or the computer on the phone\'s hotspot), and is the app open on the computer?',
      e_key: 'Pairing is no longer valid. Scan the QR code on the computer again.', e_app: 'This code belongs to another app.',
      e_acc: 'These two devices use different accounts. Only devices on the same account can sync.', e_qr: 'Could not read the QR code. Try again.',
      e_cam: 'Camera could not start; try taking a photo instead.', e_old: 'Please update the app first (Settings → Update).',
      e_net: 'Connection lost', tip: 'No internet or router? Turn on the phone\'s hotspot, connect the computer to it, then sync.',
      this_pc: 'This computer', other: 'Connect to another computer', from: 'synced', last: 'Last', auto: 'Sync automatically on the same network',
      close: 'Close', busy: 'Sync in progress…', e_ver: 'The two devices run different versions. Update both first (Update, top right), then sync.', e_save: 'Records could not be written; nothing was changed. Try again.', conf: 'Conflict backups', e_master: 'Enter the master password first: Wi‑Fi sync sends records encrypted with it. Both devices need the same master password.'
    },
    ar: {
      title: 'المزامنة عبر Wi‑Fi (بدون إنترنت)', open: 'تشغيل مزامنة Wi‑Fi', stop: 'إيقاف مزامنة Wi‑Fi',
      desk_on: 'على الهاتف افتح هذا البرنامج ← 📶 ← "مسح رمز QR". يُمسح الرمز مرة واحدة ثم تتم المزامنة بلمسة واحدة.',
      desk_off: 'عند التشغيل يتزامن هذا الحاسوب مع هواتفك على نفس شبكة Wi‑Fi بدون إنترنت. إذا سأل Windows عن السماح بالوصول فاختر سماح.',
      code: 'رمز الاتصال', reset: 'إعادة تعيين الاقتران', reset_q: 'ستحتاج الأجهزة المقترنة إلى مسح رمز QR من جديد. متابعة؟',
      scan: 'مسح رمز QR', scan_hint: 'ضع رمز اقتران Wi-Fi من الحاسوب في منتصف الإطار', photo: 'التقط صورة له', image: 'اختر صورة',
      manual: 'الاتصال بالرمز', manual_ph: 'مثال J7-ABCD-2345', connect: 'اتصال',
      paired: 'الأجهزة المقترنة', sync: 'مزامنة', forget: 'إزالة', none: 'لا توجد أجهزة مقترنة بعد.',
      finding: 'جارٍ البحث عن الجهاز…', sending: 'جارٍ إرسال السجلات…', merging: 'جارٍ دمج السجلات…', photos: 'الصور',
      done: 'تمت المزامنة', added: 'جديد', updated: 'محدَّث', removed: 'نُقل إلى الأرشيف', conflicts: 'تعارضات محفوظة احتياطياً', files: 'ملفات',
      nochange: 'كل شيء متطابق مسبقاً.', filesPending: 'هناك مرفقات معلقة. ستُعاد المحاولة عند عودة الاتصال.',
      e_find: 'لم يُعثر على الجهاز. هل الجهازان على نفس شبكة Wi‑Fi (أو الحاسوب متصل بنقطة اتصال الهاتف) والبرنامج مفتوح على الحاسوب؟',
      e_key: 'الاقتران لم يعد صالحاً. امسح رمز QR على الحاسوب من جديد.', e_app: 'هذا الرمز يخص برنامجاً آخر.',
      e_acc: 'هذان الجهازان على حسابين مختلفين. لا تتزامن إلا أجهزة الحساب نفسه.', e_qr: 'تعذّرت قراءة رمز QR. حاول مجدداً.',
      e_cam: 'تعذّر تشغيل الكاميرا، جرّب التقاط صورة.', e_old: 'يرجى تحديث التطبيق أولاً (الإعدادات ← تحديث).',
      e_net: 'انقطع الاتصال', tip: 'لا يوجد إنترنت أو موجّه؟ شغّل نقطة اتصال الهاتف وصِل الحاسوب بها ثم زامن.',
      this_pc: 'هذا الحاسوب', other: 'الاتصال بحاسوب آخر', from: 'تمت المزامنة مع', last: 'آخر مرة', auto: 'مزامنة تلقائية على نفس الشبكة',
      close: 'إغلاق', busy: 'المزامنة جارية…', e_ver: 'الجهازان بإصدارين مختلفين. حدّث الاثنين أولاً (زر التحديث أعلى اليمين) ثم زامن.', e_save: 'تعذّر حفظ السجلات ولم يتغيّر شيء. حاول مجدداً.', conf: 'نسخ التعارض الاحتياطية', e_master: 'أدخل كلمة المرور الرئيسية أولاً: مزامنة Wi‑Fi ترسل السجلات مشفّرة بها. يجب أن تكون كلمة المرور الرئيسية نفسها على الجهازين.'
    }
  };

  let A = null;
  let running = false;
  const tt = k => { const l = (A && A.lang && A.lang()) || 'tr'; return (TXT[l] || TXT.tr)[k] || TXT.tr[k] || k; };
  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nat = () => A.native;
  const has = fn => typeof nat()[fn] === 'function';
  const isDesk = () => !!A.isDesktop();
  const locTag = () => { const l = (A.lang && A.lang()) || 'tr'; return l === 'ar' ? 'ar-u-nu-latn' : l === 'en' ? 'en-GB' : 'tr-TR'; };

  /* ---------------- birleştirme ---------------- */

  function canon(x) {
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
    return '{' + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  }
  const body = d => (A && A.body ? A.body(d) : d);
  const stamp = d => (A && A.stamp ? A.stamp(d) : Number(d && (d.ua || d.updatedAt || d.ca) || 0)) || 0;

  /** Her iki tarafta aynı sonucu veren birleştirme. state = {docs: {id: kayıt}, dels: {id: silinme zamanı}} */
  function merge(a, b) {
    const da = (a && a.docs) || {}, db = (b && b.docs) || {};
    const dels = Object.assign({}, (a && a.dels) || {});
    Object.entries((b && b.dels) || {}).forEach(([id, ts]) => { if (!(dels[id] >= ts)) dels[id] = ts; });
    const docs = {}, conflicts = [];
    new Set(Object.keys(da).concat(Object.keys(db))).forEach(id => {
      const x = da[id], y = db[id];
      if (x && y) {
        const cx = canon(body(x)), cy = canon(body(y));
        if (cx === cy) { docs[id] = x; return; }
        const sx = stamp(x), sy = stamp(y);
        const xWins = sx > sy || (sx === sy && cx > cy);
        docs[id] = xWins ? x : y;
        conflicts.push(xWins ? y : x);
        return;
      }
      const d = x || y;
      if (dels[id] && dels[id] >= stamp(d)) return; // silindikten sonra değişmemiş: silinir
      docs[id] = d;
    });
    return { docs, dels, conflicts };
  }

  function summary(before, merged) {
    const r = { added: 0, updated: 0, removed: 0, conflicts: merged.conflicts.length };
    Object.keys(merged.docs).forEach(id => {
      if (!before.docs[id]) r.added++;
      else if (canon(body(before.docs[id])) !== canon(body(merged.docs[id]))) r.updated++;
    });
    Object.keys(before.docs).forEach(id => { if (!merged.docs[id]) r.removed++; });
    return r;
  }

  function pruneDels(dels) {
    const old = Date.now() - 400 * 86400000;
    Object.keys(dels).forEach(id => { if (dels[id] < old) delete dels[id]; });
    return dels;
  }

  const photoIds = st => (A.photoIds ? A.photoIds(st) : []);
  const blobIds = st => (A.blobIds ? A.blobIds(st) : []);
  const seal = async str => (A.seal ? A.seal(str) : str);
  const unseal = async str => (A.seal ? A.unseal(str) : str);
  const hasPhoto = id => (A.hasPhoto ? A.hasPhoto(id) : false);
  const waitIdle = async () => { for (let i = 0; i < 120 && A.busy && A.busy(); i++) await new Promise(r => setTimeout(r, 250)); };

  /* ---------------- sunucu tarafı (bilgisayar) ---------------- */

  async function serverHandle(text) {
    let p;
    try { p = JSON.parse(text); } catch (e) { return { ok: false, error: 'json' }; }
    if (p.app !== A.app) return { ok: false, error: 'app' };
    const mine = A.account ? A.account() : '';
    const accErr = A.accountCheck ? A.accountCheck(p.account || '', mine) : (p.account && mine && p.account !== mine ? 'account' : '');
    if (accErr) return { ok: false, error: accErr, account: mine };
    if (A.seal && !p.sealed) return { ok: false, error: 'account' };
    if (A.ready && A.ready()) return { ok: false, error: A.ready() };
    if (p.op === 'getBlob') { const d = await A.getBlob(p.id); return { ok: !!d, data: d ? await seal(d) : '' }; }
    if (p.op === 'putBlob') { if (!A.hasBlob(p.id)) await A.putBlob(p.id, await unseal(p.data)); return { ok: true }; }
    if (p.sealed) p.state = JSON.parse(await unseal(p.state));
    await waitIdle();
    running = true;
    try {
      const local = await A.exportState();
      const merged = A.merge ? A.merge(local, p.state) : merge(local, p.state);
      merged.dels = pruneDels(merged.dels);
      const rep = summary(local, merged);
      const ids = photoIds(merged);
      const photos = ids.filter(id => hasPhoto(id));
      const blobs = blobIds(merged).filter(id => A.hasBlob(id));
      await A.applyState(merged, rep);
      const dev = (p.dev && p.dev.name) || '';
      const m = meta(); m.lastIn = { at: Date.now(), dev }; saveMeta(m);
      toast('📶 ' + (dev ? dev + ' ' : '') + tt('from') + ' ✓');
      return { ok: true, v: 1, account: mine, dev: A.device(), sealed: !!A.seal, state: A.seal ? await seal(JSON.stringify(local)) : local, photos, blobs };
    } finally { running = false; }
  }

  /* ---------------- istemci tarafı ---------------- */

  function shortCode(info) {
    const host = info.ips[0];
    if (!host) return '';
    const parts = host.split('.').map(Number);
    const address = parts[0] === 192 && parts[1] === 168
      ? parts[2] * 256 + parts[3]
      : 65536 + parts.reduce((value, part) => value * 256 + part, 0);
    const locator = (address * 9 + info.port - 47381).toString(36).toUpperCase();
    return locator + '-' + info.key.slice(0, 4) + '-' + info.key.slice(4);
  }

  function parseTarget(text) {
    const s = String(text || '').trim();
    const ip = h => typeof h === 'string' && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(h) && h.split('.').every(x => +x <= 255);
    const port = p => Number.isInteger(p) && p > 0 && p <= 65535;
    try {
      const j = JSON.parse(s);
      if (j && j.t === 'lan1' && Array.isArray(j.h) && /^[A-Z0-9]{8}$/i.test(j.k) && port(j.p)) {
        const hosts = [...new Set(j.h.filter(ip))];
        if (hosts.length) return { app: j.a, hosts, port: j.p, key: j.k, name: j.n || '' };
      }
    } catch (e) { /* elle yazılmış kod olabilir */ }
    const compact = s.toUpperCase().match(/^([0-9A-Z]{1,7})[- ]([A-Z0-9]{4})[- ]?([A-Z0-9]{4})$/);
    if (compact) {
      const locator = parseInt(compact[1], 36);
      const encoded = Math.floor(locator / 9);
      const address = encoded < 65536 ? 3232235520 + encoded : encoded - 65536;
      if (address <= 0xffffffff) {
        const host = [24, 16, 8, 0].map(bits => (address >>> bits) & 255).join('.');
        return { app: A.app, hosts: [host], port: 47381 + locator % 9, key: compact[2] + compact[3], name: host };
      }
    }
    const m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3})\s*:\s*(\d{1,5})\s*[-–·\s]\s*([A-Za-z0-9]{8})$/);
    if (m && ip(m[1]) && port(+m[2])) return { app: A.app, hosts: [m[1]], port: +m[2], key: m[3].toUpperCase(), name: m[1] };
    return null;
  }

  const call = (fn, ...a) => A.call(fn, ...a);
  const base = (h, p) => `http://${h}:${p}`;

  async function ping(h, t) {
    const r = await call('lanHttp', 'GET', base(h, t.port) + '/lan/ping', '', 1800, t.key);
    if (r.status === 403) return 'key';
    if (r.status !== 200) return '';
    try { const j = JSON.parse(r.body); return j.app === A.app ? 'ok' : 'app'; } catch (e) { return ''; }
  }

  async function locate(t, quiet, step) {
    let problem = '';
    const candidates = isDesk() ? t.hosts : [...new Set([...t.hosts, '127.0.0.1'])];
    for (const h of candidates) {
      const r = await ping(h, t);
      if (r === 'ok') return h;
      if (r === 'key' || r === 'app') problem = r === 'key' ? 'e_key' : 'e_app';
    }
    if (problem) throw new Error(problem);
    if (quiet || !has('lanFind')) return '';
    step(tt('finding'));
    const f = await call('lanFind', t.port, t.key, A.app);
    return f && f.ok ? f.host : '';
  }

  async function connect(t, opts) {
    opts = opts || {};
    const step = opts.step || (() => {});
    if (!has('lanHttp')) throw new Error('e_old');
    if (t.app && t.app !== A.app) throw new Error('e_app');
    if (running || (A.busy && A.busy())) throw new Error('busy');
    running = true;
    try {
      step(tt('finding'));
      const host = await locate(t, opts.quiet, step);
      if (!host) throw new Error('e_find');
      step(tt('sending'));
      const local = await A.exportState();
      if (A.ready) { const why = A.ready(); if (why) throw new Error(why); }
      const body = JSON.stringify({ v: 1, app: A.app, account: A.account ? A.account() : '', dev: A.device(), sealed: !!A.seal, state: A.seal ? await seal(JSON.stringify(local)) : local });
      const r = await call('lanHttp', 'POST', base(host, t.port) + '/lan/sync', body, 180000, t.key);
      if (r.status === 403) throw new Error('e_key');
      let j = null;
      try { j = JSON.parse(r.body); } catch (e) { /* */ }
      if (!j) throw new Error(tt('e_net') + (r.body ? ': ' + String(r.body).slice(0, 80) : ''));
      if (!j.ok) throw new Error(j.error === 'account' ? 'e_acc' : j.error === 'app' ? 'e_app' : TXT.tr[j.error] ? j.error : String(j.error || 'error'));
      if (A.accountCheck) { const ae = A.accountCheck(j.account || '', A.account ? A.account() : ''); if (ae) throw new Error(ae === 'account' ? 'e_acc' : ae); }
      if (j.sealed) j.state = JSON.parse(await unseal(j.state));
      step(tt('merging'));
      const merged = A.merge ? A.merge(local, j.state) : merge(local, j.state);
      merged.dels = pruneDels(merged.dels);
      const now = await A.exportState(); // gönderim sırasında değişen olduysa onu da katar
      const final = canon(now.docs) === canon(local.docs) ? merged : (A.merge ? A.merge(now, j.state) : merge(now, j.state));
      const rep = summary(now, final);
      await A.applyState(final, rep);
      // fotoğraflar / dosyalar: yalnızca eksik taraf alır
      const remote = new Set(j.photos || []);
      const ids = photoIds(final);
      const todo = ids.filter(id => (!hasPhoto(id) && remote.has(id)) || (hasPhoto(id) && !remote.has(id)));
      rep.files = 0;
      rep.filesPending = 0;
      let n = 0;
      for (const id of todo) {
        step(`${tt('photos')}: ${++n} / ${todo.length}`);
        const fn = hasPhoto(id) ? 'lanPutPhoto' : 'lanGetPhoto';
        try {
          const response = await call(fn, base(host, t.port) + '/lan/photo/' + encodeURIComponent(id), id, t.key);
          if (response?.ok === false || (response?.status != null && response.status !== 200)) throw new Error('photo');
          rep.files++;
        } catch { rep.filesPending++; }
      }
      // uygulamanın kendi içinde tuttuğu ekler (ör. dosyalar): yalnızca eksik taraf alır
      const rb = new Set(j.blobs || []);
      const btodo = blobIds(final).filter(id => (!A.hasBlob(id) && rb.has(id)) || (A.hasBlob(id) && !rb.has(id)));
      let bn = 0;
      for (const id of btodo) {
        step(`${tt('photos')}: ${++bn} / ${btodo.length}`);
        try {
          const mineHas = A.hasBlob(id);
          const req = mineHas ? { op: 'putBlob', id, data: await seal(await A.getBlob(id)) } : { op: 'getBlob', id };
          const reply = await call('lanHttp', 'POST', base(host, t.port) + '/lan/sync', JSON.stringify(Object.assign({ v: 1, app: A.app, account: A.account ? A.account() : '', sealed: !!A.seal }, req)), 180000, t.key);
          const result = JSON.parse(reply.body);
          if (reply.status !== 200 || !result.ok || (!mineHas && !result.data)) throw new Error('blob');
          if (!mineHas) await A.putBlob(id, await unseal(result.data));
          rep.files++;
        } catch { rep.filesPending++; }
      }
      if (rep.files && A.photosChanged) A.photosChanged();
      // eşleşmeyi hatırla (adres en başta)
      const m = meta();
      const name = (j.dev && j.dev.name) || t.name || host;
      m.pairs = (m.pairs || []).filter(x => x.key !== t.key);
      m.pairs.unshift({ app: A.app, key: t.key, port: t.port, hosts: [host].concat(t.hosts.filter(h => h !== host)).slice(0, 4), name, last: Date.now() });
      saveMeta(m);
      window.dispatchEvent(new CustomEvent('office-lan-result',{detail:{usb:host==='127.0.0.1',pending:rep.filesPending||0}}));
      return rep;
    } finally { running = false; }
  }

  function repText(r) {
    const parts = [];
    if (r.added) parts.push(`${r.added} ${tt('added')}`);
    if (r.updated) parts.push(`${r.updated} ${tt('updated')}`);
    if (r.removed) parts.push(`${r.removed} ${tt('removed')}`);
    if (r.files) parts.push(`${r.files} ${tt('files')}`);
    if (r.conflicts) parts.push(`${r.conflicts} ${tt('conflicts')}`);
    return '✅ ' + tt('done') + ' — ' + (parts.join(', ') || tt('nochange'));
  }

  const errText = e => { const k = String(e && e.message || e); return TXT.tr[k] ? tt(k) : k; };

  /* ---------------- kayıtlı eşleşmeler ---------------- */

  function meta() { try { return Object.assign({ pairs: [], auto: true }, A.loadMeta() || {}); } catch (e) { return { pairs: [], auto: true }; } }
  function saveMeta(m) { A.saveMeta(m); }

  /** Uygulama açılınca / öne gelince sessizce dener (yalnızca kayıtlı adresler, hızlı). */
  async function autoTry() {
    if (!A || isDesk() || !has('lanHttp') || running) return;
    const m = meta();
    if (!m.auto || !m.pairs.length) return;
    if (m.lastAuto && Date.now() - m.lastAuto < 90000) return;
    m.lastAuto = Date.now(); saveMeta(m);
    for (const p of m.pairs) {
      try { const r = await connect({ app: p.app, hosts: p.hosts, port: p.port, key: p.key, name: p.name }, { quiet: true }); if (r) { if (r.added || r.updated || r.removed || r.files) toast('📶 ' + repText(r)); A.refresh && A.refresh(); return; } }
      catch (e) { /* sessiz */ }
    }
  }

  // v1.54: bulut kotası dolunca Eşitle düğmesi eşleşmiş cihazlarla hemen Wi‑Fi eşitlemesi dener (otomatik ayarından bağımsız)
  async function forceTry() {
    if (!A || isDesk() || !has('lanHttp') || running) return null;
    const m = meta();
    for (const p of m.pairs) {
      try { const r = await connect({ app: p.app, hosts: p.hosts, port: p.port, key: p.key, name: p.name }, { quiet: true }); if (r) { toast('📶 ' + repText(r)); A.refresh && A.refresh(); return r; } }
      catch (e) { /* sıradaki */ }
    }
    return null;
  }

  /* ---------------- QR ---------------- */

  function qrSvg(text) {
    const q = window.qrcode(0, 'M');
    q.addData(String(text).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))); // QR yalnız ASCII taşır; JSON kaçışı
    q.make();
    return q.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
  }

  async function decodeImage(img, canvas, detector, live) {
    const width = img.naturalWidth || img.videoWidth, height = img.naturalHeight || img.videoHeight;
    if (!width || !height) return '';
    const c = canvas;
    const g = c.getContext('2d', { willReadFrequently: true });
    const square = Math.round(Math.min(width, height) * 0.8);
    const crop = [(width - square) / 2, (height - square) / 2, square, square];
    for (const [x, y, w, h] of live ? [crop, [0, 0, width, height]] : [[0, 0, width, height], crop]) {
      const sc = Math.min(1, 1600 / Math.max(w, h));
      c.width = Math.max(1, Math.round(w * sc));
      c.height = Math.max(1, Math.round(h * sc));
      g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
      if (typeof window.jsQR === 'function') {
        const data = g.getImageData(0, 0, c.width, c.height);
        const result = window.jsQR(data.data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
        if (result && parseTarget(result.data)) return result.data;
      }
    }
    if (detector) {
      const results = await detector.detect(img).catch(() => []);
      return results.find(r => parseTarget(r.rawValue))?.rawValue || '';
    }
    return '';
  }

  function pickImage(camera) {
    return new Promise(resolve => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      if (camera) inp.setAttribute('capture', 'environment');
      inp.style.display = 'none';
      inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); resolve(f ? URL.createObjectURL(f) : ''); };
      inp.oncancel = () => { inp.remove(); resolve(''); };
      document.body.appendChild(inp);
      inp.click();
    });
  }

  function scan() {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'lanx-scan';
      box.innerHTML = `<video playsinline muted></video><div class="lanx-frame"></div>
        <p role="status">${escH(tt('scan_hint'))}</p><div class="lanx-row"><button class="lanx-btn" data-x="photo">📷 ${escH(tt('photo'))}</button><button class="lanx-btn" data-x="image">${escH(tt('image'))}</button><button class="lanx-btn" data-x="close">✕ ${escH(tt('close'))}</button></div>`;
      document.body.appendChild(box);
      const video = box.querySelector('video');
      const hint = box.querySelector('p'), canvas = document.createElement('canvas');
      let detector;
      try { if (window.BarcodeDetector) detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {}
      let stream = null, done = false, picking = false, timer;
      const end = v => {
        if (done) return; done = true;
        clearTimeout(timer);
        if (stream) stream.getTracks().forEach(t => t.stop());
        box.remove();
        resolve(v);
      };
      const fromPhoto = async camera => {
        if (picking) return;
        picking = true;
        let url = '';
        if (camera && stream) {
          clearTimeout(timer);
          stream.getTracks().forEach(t => t.stop());
          stream = null;
        }
        try {
          url = await pickImage(camera);
          if (!url || done) return;
          const img = new Image();
          await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url; });
          const value = await decodeImage(img, document.createElement('canvas'), detector, false);
          if (value) end(value);
          else hint.textContent = tt('e_qr');
        } catch (e) { hint.textContent = tt('e_qr'); }
        finally {
          if (url) URL.revokeObjectURL(url);
          picking = false;
          if (camera && !done && !stream) startCamera();
        }
      };
      box.addEventListener('click', e => {
        const x = e.target.closest('[data-x]');
        if (!x) return;
        if (x.dataset.x === 'close') end('');
        if (x.dataset.x === 'photo' || x.dataset.x === 'image') fromPhoto(x.dataset.x === 'photo');
      });
      function startCamera() {
        if (!navigator.mediaDevices?.getUserMedia) { hint.textContent = tt('e_cam'); return; }
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then(s => {
        if (done) { s.getTracks().forEach(t => t.stop()); return; }
        stream = s;
        video.srcObject = s;
        video.play().catch(() => {});
        const tick = async () => {
          if (done) return;
          if (!picking && video.readyState >= 2 && video.videoWidth) {
            try {
              const v = await decodeImage(video, canvas, detector, true);
              if (!picking && v) return end(v);
            } catch (e) {}
          }
          if (!done) timer = setTimeout(tick, 180);
        };
        tick();
        }).catch(() => { if (!done) hint.textContent = tt('e_cam'); });
      }
      startCamera();
    });
  }

  /* ---------------- ekran ---------------- */

  function css() {
    if (document.getElementById('lanx-css')) return;
    const st = document.createElement('style');
    st.id = 'lanx-css';
    st.textContent = `
.lanx-back{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:12px}
.lanx{background:var(--card,#fff);color:var(--text,#222);border-radius:16px;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3);font:inherit}
.lanx h3{margin:0 0 10px;font-size:1.15em;display:flex;align-items:center;gap:8px}.lanx h3 .x{margin-inline-start:auto}
.lanx h4{margin:16px 0 6px;font-size:1em}.lanx p{margin:6px 0;line-height:1.45}.lanx .mut{opacity:.7;font-size:.9em}
.lanx-btn{border:1px solid rgba(0,0,0,.15);background:var(--btn,#f3f4f1);color:inherit;border-radius:10px;padding:10px 14px;font:inherit;cursor:pointer}
.lanx-btn.pri{background:var(--accent,#2f7d5b);color:#fff;border-color:transparent}.lanx-btn.wide{width:100%;margin:6px 0}
.lanx-btn.sm{padding:6px 10px;font-size:.9em}.lanx-btn.dan{color:#b3261e}
.lanx-qr{background:#fff;border-radius:12px;padding:10px;margin:8px auto;width:260px;max-width:80%}.lanx-qr svg{display:block;width:100%;height:auto}
.lanx-code{text-align:center;font-family:monospace;font-size:1.05em;user-select:all;direction:ltr;background:rgba(0,0,0,.05);border-radius:8px;padding:8px;margin:6px 0}
.lanx-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lanx-row input{flex:1;min-width:150px;padding:10px;border-radius:10px;border:1px solid rgba(0,0,0,.2);font:inherit;direction:ltr}
.lanx-pair{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(0,0,0,.08)}.lanx-pair b{flex:1}
.lanx-st{margin:10px 0;padding:10px;border-radius:10px;background:rgba(0,0,0,.05);white-space:pre-wrap}.lanx-st.err{background:#fde8e6;color:#8c1d13}.lanx-st.ok{background:#e5f4ea;color:#1d5e36}
.lanx-scan{position:fixed;inset:0;background:#000;z-index:9500;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center}
.lanx-scan video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lanx-frame{position:relative;width:64vmin;height:64vmin;border:3px solid #4fd18b;border-radius:16px;box-shadow:0 0 0 2000px rgba(0,0,0,.35)}
.lanx-scan p,.lanx-scan .lanx-row{position:relative;margin-top:16px}.lanx-scan .lanx-btn{background:rgba(255,255,255,.9);color:#111}
.lanx-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#222;color:#fff;padding:10px 16px;border-radius:20px;z-index:9600;max-width:90vw;font-size:.95em}
.lanx label{display:flex;flex-direction:row;gap:8px;align-items:center;justify-content:flex-start;margin:10px 0;text-align:start;width:auto}.lanx label input{width:auto;flex:none;margin:0}`;
    document.head.appendChild(st);
  }

  function toast(s) {
    css();
    const el = document.createElement('div');
    el.className = 'lanx-toast';
    el.textContent = s;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  let dlg = null;
  async function open() {
    css();
    close();
    dlg = document.createElement('div');
    dlg.className = 'lanx-back';
    dlg.dir = (A.lang && A.lang()) === 'ar' ? 'rtl' : 'ltr';
    dlg.innerHTML = `<div class="lanx"><h3>📶 ${escH(tt('title'))}<button class="lanx-btn sm x" data-x="close">✕</button></h3><div class="lanx-body"></div><div class="lanx-st" hidden></div></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', onClick);
    dlg.addEventListener('mousedown', e => { if (e.target === dlg) close(); });
    await paint();
  }

  function close() { if (dlg) { dlg.remove(); dlg = null; } }

  function status(text, cls) {
    if (!dlg) { if (cls) toast(text); return; }
    const el = dlg.querySelector('.lanx-st');
    el.hidden = !text;
    el.className = 'lanx-st' + (cls ? ' ' + cls : '');
    el.textContent = text || '';
  }

  function pairsHtml() {
    const m = meta();
    const list = m.pairs.map((p, i) => `<div class="lanx-pair"><span>${isDesk() ? '🖥️' : '💻'}</span><b>${escH(p.name || p.hosts[0])}<br><span class="mut">${p.last ? escH(tt('last')) + ': ' + new Date(p.last).toLocaleString(locTag()) : ''}</span></b>
      <button class="lanx-btn sm pri" data-x="sync" data-i="${i}">🔄 ${escH(tt('sync'))}</button><button class="lanx-btn sm dan" data-x="forget" data-i="${i}">✕</button></div>`).join('');
    return `<h4>${escH(tt('paired'))}</h4>${list || `<p class="mut">${escH(tt('none'))}</p>`}
      <label><input type="checkbox" data-x="auto" ${m.auto ? 'checked' : ''}> ${escH(tt('auto'))}</label>`;
  }

  async function paint() {
    if (!dlg) return;
    const body = dlg.querySelector('.lanx-body');
    if (!has('lanHttp')) { body.innerHTML = `<p>${escH(tt('e_old'))}</p>`; return; }
    let html = '';
    if (isDesk()) {
      let info = nat().lanInfo();
      if (info && typeof info.then === 'function') info = await info;
      if (typeof info === 'string') info = JSON.parse(info);
      if (info.on) {
        const payload = JSON.stringify({ t: 'lan1', a: A.app, h: info.ips, p: info.port, k: info.key });
        html += `<h4>${escH(tt('this_pc'))}</h4><p>${escH(tt('desk_on'))}</p><div class="lanx-qr">${qrSvg(payload)}</div>
          <div class="lanx-code">${escH(shortCode(info))}</div>
          ${info.ips.length > 1 ? `<p class="mut" style="text-align:center;direction:ltr">${escH(info.ips.join('  ·  '))}</p>` : ''}
          <div class="lanx-row"><button class="lanx-btn sm" data-x="reset">♻️ ${escH(tt('reset'))}</button><button class="lanx-btn sm dan" data-x="stop">⏻ ${escH(tt('stop'))}</button></div>`;
      } else {
        html += `<p>${escH(tt('desk_off'))}</p><button class="lanx-btn pri wide" data-x="serve">📶 ${escH(tt('open'))}</button>`;
      }
      html += `<h4>${escH(tt('other'))}</h4><div class="lanx-row"><input data-x="code" placeholder="${escH(tt('manual_ph'))}"><button class="lanx-btn pri" data-x="go">${escH(tt('connect'))}</button></div>`;
      if (meta().pairs.length) html += pairsHtml();
    } else {
      html += pairsHtml();
      html += `<button class="lanx-btn pri wide" data-x="scan">📷 ${escH(tt('scan'))}</button>
        <h4>${escH(tt('manual'))}</h4><div class="lanx-row"><input data-x="code" placeholder="${escH(tt('manual_ph'))}"><button class="lanx-btn" data-x="go">${escH(tt('connect'))}</button></div>`;
    }
    html += `<p class="mut">💡 ${escH(tt('tip'))}</p>`;
    if (!isDesk()) html += '<label><input type="checkbox" data-x="live" ' + (meta().live !== false ? 'checked' : '') + '> Canlı eşitleme</label>';
    html += `<details><summary>Kendi sunucumla nasıl eşleştiririm?</summary><p>Windows uygulaması kayıtlarını kendi bilgisayarında tutar. Telefon, başka bir ağdayken kişisel WireGuard sunucun üzerinden bu bilgisayara bağlanır. İki cihazda aynı uygulamayı aç. Bu bağlantı için bir Falcon bulut hesabı gerekmez.</p>
<details open><summary>1 · Sunucuyu hazırla</summary><p>Kendi yönettiğin, internetten erişilebilen bir Linux sunucu seç. Evde sunucu kullanıyorsan modeminde WireGuard için seçtiğin UDP portunu o sunucuya yönlendir. Operatörün gelen bağlantıya izin vermiyorsa genel IP adresi olan kendi sunucunu kullan. Uygulamanın eşitleme portunu internete açma.</p><p>Sunucuda PiVPN kurulumunu başlat, WireGuard seç, cihazların ulaşabildiği sunucu adresini ve UDP portunu gir. Kurulumun sonunda bunları kontrol et. <a href="https://docs.pivpn.io/install/">PiVPN kurulum adımları</a></p></details>
<details><summary>2 · Her cihaz için ayrı profil oluştur</summary><p>Sunucuda <code>pivpn add</code> çalıştırıp ilk profile <b>bilgisayar</b> adını ver. Komutu tekrarla ve ikinci profile <b>telefon</b> adını ver. Windows ve Android için WireGuard uygulamasını kur. <a href="https://www.wireguard.com/install/">WireGuard indirmeleri</a></p></details>
<details><summary>3 · Cihazları özel ağa bağla</summary><ol><li>Bilgisayar profilinin .conf dosyasını güvenli biçimde Windows’a aktar. WireGuard’da dosyadan tünel içe aktarmayı seç ve tüneli etkinleştir.</li><li>Sunucuda <code>pivpn -qr</code> çalıştır ve telefon profilini seç. Android’de WireGuard’ın + düğmesinden QR kodunu tara ve tüneli aç. Bu kod telefona özel erişim anahtarı içerir.</li><li>Sunucuda <code>pivpn -c</code> ile her iki cihazın bağlantısını kontrol et. Her profil karşı cihazın tünel IP adresine trafik yönlendirmeli ve sunucu iki eş arasındaki yönlendirmeye izin vermeli. Windows güvenlik duvarında uygulama portuna yalnız kendi telefonunun tünel IP adresinden erişim ver.</li></ol><a href="https://docs.pivpn.io/wireguard/">Profil ve bağlantı yardımı</a></details>
<details><summary>4 · Uygulamadaki kayıtları eşleştir</summary><p>Kişisel sunucu yolunu kullanmak istiyorsan önce uygulamada etkin bir bulut eşleşmesi varsa bağlantısını kaldır. Windows uygulamasında Wi-Fi eşitlemesini aç. Android’de aynı uygulamanın eşleştirme ekranından Windows’un gösterdiği uygulama QR kodunu tara. Uygulama elle bağlantı sunuyorsa Windows’un WireGuard IPv4 adresini, uygulamanın gösterdiği portu ve eşleşme kodunu gir. Her uygulama için bu adımı tekrarla.</p><p>“Canlı eşitleme” seçeneği olan sürümlerde telefonda bu seçeneği aç. Bilgisayarı ve uygulamayı açık tut.</p></details>
<details><summary>5 · Farklı ağda tek kelimeyle dene</summary><ol><li>Telefonda Wi-Fi’yi kapat. Mobil veri ve WireGuard açık kalsın.</li><li>Windows’ta deneme kaydı ekle. Telefonda eşitlemeye dokunmadan kaydın görünmesini bekle.</li><li>Tek bir kelimeyi değiştir ve kaydet. Telefonda aynı kaydın yeni metnini kontrol et.</li><li>Telefonda kaydı sil. Windows’ta uygulamanın silme veya arşivleme sonucunu kontrol et.</li></ol><p>Bağlantı kesildiyse iki tüneli ve uygulamaları yeniden aç. QR ile bulunamayan bilgisayarı tünel IP adresiyle ekle. Telefonu kaybedersen sunucuda <code>pivpn remove</code> ile telefon profilini kaldır ve uygulamada eşleşme anahtarını yenile.</p></details></details>`;
    html += '<h4>USB kablosu</h4><button class="lanx-btn" data-x="usb">Kablo ile eşitle</button>';
    body.innerHTML = html;
  }

  async function run(t) {
    try {
      const rep = await connect(t, { step: s => status('⏳ ' + s) });
      status(rep.filesPending ? repText(rep) + '\n' + tt('filesPending') : repText(rep), rep.filesPending ? 'err' : 'ok');
      A.refresh && A.refresh();
      await paint();
      if (!isDesk()) {
        Promise.resolve(window.__falconUpdateCheck?.(true)).then(info => {
          if (info?.available) close();
        }).catch(() => {});
      }
    } catch (e) {
      status('⚠️ ' + (String(e.message) === 'busy' ? tt('busy') : errText(e)), 'err');
    }
  }

  async function onClick(e) {
    const x = e.target.closest('[data-x]');
    if (!x) return;
    const m = meta();
    switch (x.dataset.x) {
      case 'usb': {
        if (isDesk()) {
          const result = await call('lanUsb');
          await paint();
          status(result.ok ? 'USB hazır. Telefonda Kablo ile eşitle düğmesine dokunun.' : result.error, result.ok ? 'ok' : 'err');
        } else {
          const entered = dlg.querySelector('input[data-x="code"]').value.trim();
          let target = entered ? parseTarget(entered) : (m.pairs.length === 1 ? m.pairs[0] : null);
          if (!target && !entered) {
            try { target = parseTarget(await scan()); } catch { /* cancelled */ }
          }
          if (!target) { status(tt('e_qr'), 'err'); break; }
          await run({...target, hosts:['127.0.0.1', ...target.hosts]});
        }
        break;
      }
      case 'live': m.live = x.checked; saveMeta(m); break;
      case 'close': close(); break;
      case 'serve': { const r = await call('lanServe'); if (!r.ok) status('⚠️ ' + (r.error || 'port'), 'err'); await paint(); break; }
      case 'stop': await call('lanStop'); await paint(); break;
      case 'reset': if (confirm(tt('reset_q'))) { await call('lanResetKey'); await paint(); } break;
      case 'scan': {
        try {
          const text = await scan();
          if (!text) break;
          const t = parseTarget(text);
          if (!t) { status('⚠️ ' + tt('e_qr'), 'err'); break; }
          await run(t);
        } catch (err) { status('⚠️ ' + errText(err), 'err'); }
        break;
      }
      case 'go': {
        const t = parseTarget(dlg.querySelector('input[data-x="code"]').value);
        if (!t) { status('⚠️ ' + tt('e_qr'), 'err'); break; }
        await run(t);
        break;
      }
      case 'sync': { const p = m.pairs[+x.dataset.i]; if (p) await run({ app: p.app, hosts: p.hosts, port: p.port, key: p.key, name: p.name }); break; }
      case 'forget': m.pairs.splice(+x.dataset.i, 1); saveMeta(m); await paint(); break;
      case 'auto': m.auto = x.checked; saveMeta(m); break;
    }
  }


  const cursors = new Map();
  let nextPeer = 0;
  let followTimer, following = false;
  function scheduleFollow(delay) {
    clearTimeout(followTimer);
    followTimer = setTimeout(followPairedDevices, delay);
  }
  async function followPairedDevices() {
    if (following) return;
    following = true;
    let delay = 950;
    try {
      const m = meta();
      if (document.hidden || m.live === false || !m.auto || !m.pairs.length) { delay = 2500; return; }
      if (running) return;
      const peer = m.pairs[nextPeer++ % m.pairs.length];
      let host, remote;
      for (const candidate of peer.hosts) {
        const reply = await call('lanHttp', 'GET', base(candidate, peer.port) + '/lan/revision', '', 1300, peer.key);
        if (reply.status !== 200) continue;
        const data = JSON.parse(reply.body);
        if (data.ok && data.app === A.app && Number.isSafeInteger(data.revision)) { host = candidate; remote = data; break; }
      }
      if (!remote) { delay = 2500; return; }
      const local = A.revision();
      const old = cursors.get(peer.key);
      if (old && old.host === host && old.local === local && old.remote === remote.revision) return;
      const latest = meta();
      if (latest.live === false || !latest.auto || document.hidden || !latest.pairs.some(p => p.key === peer.key)) return;
      const report = await connect({ ...peer, hosts: [host, ...peer.hosts.filter(h => h !== host)] }, { quiet: true });
      if (report.filesPending) { cursors.delete(peer.key); delay = 2500; }
      else cursors.set(peer.key, { host, local, remote: remote.revision });
      if (A.refresh) A.refresh();
    } catch { delay = 1500; }
    finally { following = false; scheduleFollow(delay); }
  }

  function init(adapter) {
    A = adapter;
    if (!isDesk() && typeof A.revision === 'function') {
      scheduleFollow(1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleFollow(100); });
      window.addEventListener('online', () => scheduleFollow(100));
    }
    if (typeof nat().onLanReq === 'function') nat().onLanReq((rid, body) => window.__lanReq && window.__lanReq(rid, body));
    window.__lanReq = async (rid, body) => {
      let r;
      try { r = await serverHandle(body); } catch (e) { r = { ok: false, error: String(e && e.message || e) }; }
      try { nat().lanReply(rid, JSON.stringify(r)); } catch (e) { /* */ }
    };
  }

  window.LanCore = { init, open, close, autoTry, forceTry, merge, canon, parseTarget, toast, __connect: (t, o) => connect(t, o || {}), available: () => !!(A && has('lanHttp')), busy: () => running };
})();
