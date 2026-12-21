(function () {
  'use strict';

  const messages = {
    tr: { title: 'Sham Cash PDF dekontu', add: 'PDF dekontu seç', replace: 'Başka PDF seç', reading: 'Dekont okunuyor…', cancel: 'Seçimi kaldır', open: 'Orijinal dekontu aç', apply: 'Okunan bilgileri forma aktar', invalid: 'En fazla 20 MB boyutunda bir PDF seçin.', review: 'Tutarı, yönü ve kişiyi orijinal dekonttan kontrol edin.', unread: 'Bazı bilgiler okunamadı. Eksik alanları elle girip PDF’yi saklayabilirsin.', confirm: 'Dekontu ve kaydedilecek bilgileri karşılaştırdım.', required: 'Kaydetmek için dekont onayını işaretleyin.', failed: 'PDF kaydedilemedi.', openFailed: 'Orijinal PDF açılamadı.', duplicate: 'Bu dekont başka bir kayda bağlanmış.', original: 'Kayıtlı PDF' },
    en: { title: 'Sham Cash PDF receipt', add: 'Choose PDF receipt', replace: 'Choose another PDF', reading: 'Reading receipt…', cancel: 'Remove selection', open: 'Open original receipt', apply: 'Apply receipt details', invalid: 'Choose a PDF up to 20 MB.', review: 'Check the amount, direction and person against the original receipt.', unread: 'Some fields could not be read. You can enter them manually and keep the PDF.', confirm: 'I checked the receipt against the details to be saved.', required: 'Tick the receipt confirmation to save.', failed: 'Could not save the PDF.', openFailed: 'Could not open the original PDF.', duplicate: 'This receipt already belongs to another record.', original: 'Saved PDF' },
    ar: { title: 'إيصال شام كاش PDF', add: 'اختر إيصال PDF', replace: 'اختر ملف PDF آخر', reading: 'جاري قراءة الإيصال…', cancel: 'إلغاء الاختيار', open: 'افتح الإيصال الأصلي', apply: 'انقل البيانات المقروءة', invalid: 'اختر ملف PDF بحجم لا يتجاوز 20 ميغابايت.', review: 'راجع المبلغ والاتجاه والطرف مع الإيصال الأصلي.', unread: 'تعذّرت قراءة بعض الحقول. يمكنك إدخالها يدويًا والاحتفاظ بالملف.', confirm: 'قارنت الإيصال بالبيانات التي ستُحفظ.', required: 'أكد مراجعة الإيصال للحفظ.', failed: 'تعذّر حفظ ملف PDF.', openFailed: 'تعذّر فتح ملف PDF الأصلي.', duplicate: 'هذا الإيصال مرتبط بسجل آخر.', original: 'ملف PDF محفوظ' },
  };
  const labels = () => messages[(document.documentElement.lang || 'tr').slice(0, 2)] || messages.tr;
  const signature = (fields) => JSON.stringify([fields.person, fields.direction, fields.amount, fields.currency, fields.date, fields.record_cash]);
  const uploadCache = new WeakMap();

  function unwrap(response) {
    if (response && typeof response.ok === 'boolean') {
      if (!response.ok) throw new Error(response.error);
      return response.data;
    }
    return response;
  }

  function receiptFields(doc, reader, me) {
    const direction = reader.directionOf(me, doc) || reader.kindDir(doc.kind);
    const person = direction === 'out' ? doc.to_name : direction === 'in' ? doc.from_name : '';
    const amount = reader.amountNum(doc.amount);
    const date = reader.toIso(doc.date);
    const fields = {};
    if (direction) fields.direction = direction === 'out' ? 'lent' : 'borrowed';
    if (person) fields.person = person;
    if (amount) fields.amount = amount;
    if (/^(USD|TRY|SYP|EUR)$/.test(doc.currency || '')) fields.currency = doc.currency;
    if (date) fields.date = date;
    return fields;
  }

  function useReceipt(React) {
    const [draft, setDraft] = React.useState(null);
    const request = React.useRef(null);
    React.useEffect(() => () => { if (request.current) request.current.stopped = true; }, []);
    return { draft, setDraft, request };
  }

  function editor(h, debt, fields, setFields, control, toast) {
    const { draft, setDraft, request } = control;
    const t = labels();
    const button = (label, action) => h('button', { type: 'button', className: 'btn small', onClick: action }, label);
    function cancel() {
      if (request.current) request.current.stopped = true;
      request.current = null;
      setDraft(null);
    }
    async function select(event) {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (!file) return;
      if (file.size < 8 || file.size > 20 * 1024 * 1024) { toast(t.invalid, 'error'); return; }
      if (request.current) request.current.stopped = true;
      const options = { localOnly: true, shared: true };
      request.current = options;
      const current = () => request.current === options && !options.stopped;
      setDraft({ file, reading: true });
      let bytes, fingerprint;
      try {
        bytes = new Uint8Array(await file.arrayBuffer());
        if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') {
          if (current()) { cancel(); toast(t.invalid, 'error'); }
          return;
        }
        fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
          (byte) => byte.toString(16).padStart(2, '0')).join('');
      } catch {
        if (current()) { cancel(); toast(t.failed, 'error'); }
        return;
      }
      if (!current()) return;
      let savedFields = {}, ref = '';
      const reader = window.FalconShamDekont;
      if (reader) {
        let timer;
        try {
          const outcome = await Promise.race([
            reader.read(bytes, 'application/pdf', file.name, null, null, options),
            new Promise((resolve) => { timer = setTimeout(() => resolve(null), 27000); })
          ]);
          if (outcome?.doc && outcome.source !== 'none') {
            const doc = outcome.doc;
            const me = await reader.getMe();
            savedFields = receiptFields(doc, reader, me);
            if (/^[A-Za-z0-9-]{5,64}$/.test(doc.ref || '')) ref = doc.ref;
          }
        } catch { /* The PDF can still be attached when OCR is unavailable. */ }
        finally { clearTimeout(timer); }
      }
      if (current()) {
        setDraft({ file, bytes, fingerprint, ref, fields: savedFields, reading: false, confirmed: null });
        request.current = null;
        options.stopped = true;
      }
    }

    async function openOriginal() {
      try {
        const response = unwrap(await window.falcon.files.open(debt.receipt_path));
        if (response === false || (typeof response === 'string' && response)) throw new Error();
      } catch {
        toast(t.openFailed, 'error');
      }
    }

    return h('section', { className: 'span-2 debt-receipt', 'aria-label': t.title },
      h('div', { className: 'field-label' }, t.title),
      debt.receipt_path && h('div', { className: 'debt-receipt-row' }, button(t.open, openOriginal),
        h('bdi', null, debt.receipt_name || t.original)),
      h('div', { className: 'debt-receipt-row' },
        h('label', { className: 'btn note-file-picker' }, debt.receipt_path || draft ? t.replace : t.add,
          h('input', { type: 'file', accept: 'application/pdf,.pdf', 'aria-label': t.add, onChange: select })),
        draft && button(t.cancel, cancel)),
      draft && h('div', { className: 'debt-receipt-row' }, h('bdi', null, draft.file.name)),
      draft?.reading && h('div', { role: 'status' }, t.reading),
      draft && !draft.reading && h('div', null,
        Object.keys(draft.fields).length > 0 && button(t.apply, () => {
          setFields((previous) => ({ ...previous, ...draft.fields }));
          setDraft((previous) => ({ ...previous, confirmed: null }));
        }),
        h('div', { className: 'field-hint' }, draft.fields.amount && draft.fields.person ? t.review : t.unread),
        h('label', { className: 'check debt-receipt-confirm' },
          h('input', { type: 'checkbox', checked: draft.confirmed === signature(fields),
            onChange: (event) => {
              const confirmed = event.target.checked ? signature(fields) : null;
              setDraft((previous) => ({ ...previous, confirmed }));
            } }), t.confirm)));
  }

  async function save(run, debt, fields, draft, toast) {
    const t = labels();
    if (draft?.reading || (draft && draft.confirmed !== signature(fields))) {
      toast(draft.reading ? t.reading : t.required, 'error');
      throw new Error('DEBT_RECEIPT_REVIEW');
    }
    let receipt;
    if (draft && draft.fingerprint !== debt.receipt_fingerprint) {
      try {
        unwrap(await window.falcon.call('checkDebtReceipt', { id: debt.id, fingerprint: draft.fingerprint, ref: draft.ref }));
        if (!uploadCache.has(draft.file)) {
          const upload = Promise.resolve().then(() => window.falcon.files.saveReceipt(draft.bytes, draft.file.name))
            .then(unwrap).catch((error) => { uploadCache.delete(draft.file); throw error; });
          uploadCache.set(draft.file, upload);
        }
        const file = await uploadCache.get(draft.file);
        if (!file?.relPath) throw new Error('ERR_FILE_TYPE');
        receipt = { relPath: file.relPath, originalName: draft.file.name, ref: draft.ref, fingerprint: draft.fingerprint };
      } catch (error) {
        toast(error.message === 'ERR_SC_DUPLICATE' ? t.duplicate : t.failed, 'error');
        throw error;
      }
    }
    try {
      return await run('saveDebt', { id: debt.id, ...fields, person: { name: fields.person }, receipt });
    } catch (error) {
      if ((error?.code || error?.message) === 'ERR_SC_DUPLICATE') toast(t.duplicate, 'error');
      throw error;
    }
  }

  window.FalconDebtReceipt = { useReceipt, editor, save, receiptFields };
  const style = document.createElement('style');
  style.textContent = '.debt-receipt{display:grid;gap:8px;min-width:0}.debt-receipt-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.debt-receipt-row bdi{overflow-wrap:anywhere;min-width:0}.debt-receipt-confirm{margin-top:8px}';
  document.head.appendChild(style);
})();
