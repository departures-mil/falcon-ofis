(function () {
  'use strict';

  const limit = 50 * 1024 * 1024;
  const uploads = new WeakMap();
  let nextKey = 0;
  const messages = {
    tr: { add: 'Görsel veya PDF ekle', attachments: 'Ekler', remove: '{name} ekini kaldır', type: 'PDF, JPEG, PNG, WebP veya GIF seçin.', size: 'Her ek en fazla 50 MB olabilir.', preparing: 'Dosya seçimi tamamlanınca kaydedin.', upload: 'Dosya eklenemedi', open: 'Dosya açılamadı. Dosya başka bir cihazdan eklendiyse eşitlemeyi kontrol edin.' },
    en: { add: 'Add image or PDF', attachments: 'Attachments', remove: 'Remove {name}', type: 'Choose a PDF, JPEG, PNG, WebP or GIF.', size: 'Attachments can be up to 50 MB each.', preparing: 'Wait for file selection to finish before saving.', upload: 'Could not attach the file', open: 'Could not open the file. Check sync if it was added on another device.' },
    ar: { add: 'إرفاق صورة أو PDF', attachments: 'المرفقات', remove: 'إزالة المرفق {name}', type: 'اختر ملف PDF أو JPEG أو PNG أو WebP أو GIF.', size: 'الحد الأقصى لكل مرفق 50 ميغابايت.', preparing: 'انتظر اكتمال اختيار الملفات قبل الحفظ.', upload: 'تعذّر إرفاق الملف', open: 'تعذّر فتح الملف. تحقق من المزامنة إذا أُضيف من جهاز آخر.' },
  };
  function t(key, values = {}) {
    const lang = (document.documentElement.lang || 'tr').slice(0, 2);
    return (messages[lang] || messages.tr)[key].replace(/\{(\w+)\}/g, (_, name) => values[name] || '');
  }

  function unwrap(result) {
    if (result && typeof result.ok === 'boolean') {
      if (!result.ok) throw new Error(result.error || 'ERR_UNEXPECTED');
      return result.data;
    }
    return result;
  }

  function fileKind(bytes) {
    const prefix = (offset, text) => Array.from(text).every((char, i) => bytes[offset + i] === char.charCodeAt(0));
    const startsWith = (signature) => signature.every((value, index) => bytes[index] === value);
    if (prefix(0, '%PDF-')) return ['pdf', 'application/pdf'];
    if (startsWith([0xff, 0xd8, 0xff])) return ['jpg', 'image/jpeg'];
    if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return ['png', 'image/png'];
    if (prefix(0, 'RIFF') && prefix(8, 'WEBP')) return ['webp', 'image/webp'];
    if (prefix(0, 'GIF87a') || prefix(0, 'GIF89a')) return ['gif', 'image/gif'];
    return null;
  }

  function existing(note) {
    try {
      const files = JSON.parse(note.attachments || '[]');
      return Array.isArray(files) ? files : [];
    } catch {
      return [];
    }
  }

  async function save(run, note, fields, draft, showError) {
    if (draft.selecting) {
      showError(t('preparing'));
      throw new Error('NOTE_FILE_SELECTION');
    }
    const newFiles = [];
    for (const item of draft.pending) {
      try {
        if (!uploads.has(item.file)) {
          const result = Promise.resolve().then(async () => {
            const bytes = new Uint8Array(await item.file.arrayBuffer());
            const saved = unwrap(await window.falcon.files.saveFile(bytes, 'attachment.' + item.extension));
            if (!saved || !saved.relPath) throw new Error('ERR_FILE_TYPE');
            return { relPath: saved.relPath, originalName: item.file.name, mime: item.mime };
          }).catch((error) => { uploads.delete(item.file); throw error; });
          uploads.set(item.file, result);
        }
        newFiles.push(await uploads.get(item.file));
      } catch (error) {
        showError(t('upload') + ' · ' + item.file.name);
        throw error;
      }
    }
    return run('saveNote', { id: note.id, ...fields, newFiles, removeFileIds: draft.removed });
  }

  async function open(file, showError) {
    try {
      const result = unwrap(await window.falcon.files.open(file.file_path));
      if (result === false || (typeof result === 'string' && result)) throw new Error(result);
    } catch {
      showError(t('open'));
    }
  }

  function list(h, note, showError, draft, setDraft) {
    const rows = existing(note).filter((file) => !draft || !draft.removed.includes(file.id))
      .map((file) => ({ key: file.id, name: file.original_name, mime: file.mime_type, open: () => open(file, showError), id: file.id }));
    if (draft) draft.pending.forEach((item) => rows.push({ key: 'new-' + item.key, name: item.file.name, mime: item.mime, item }));
    if (!rows.length) return null;
    return h('ul', { className: 'note-file-list', 'aria-label': t('attachments') }, rows.map((row) => {
      const name = [row.mime === 'application/pdf' ? 'PDF · ' : '', h('bdi', { key: 'name' }, row.name)];
      return h('li', { key: row.key },
        row.open ? h('button', { type: 'button', className: 'btn small note-file-name', onClick: row.open, title: row.name }, name)
          : h('span', { className: 'note-file-name', title: row.name }, name),
        draft && h('button', { type: 'button', className: 'icon-btn tiny', 'aria-label': t('remove', { name: row.name }), title: t('remove', { name: row.name }),
          onClick: () => setDraft((prev) => row.item ? { ...prev, pending: prev.pending.filter((item) => item !== row.item) }
            : { ...prev, removed: [...prev.removed, row.id] }) }, '×'));
    }));
  }

  function editor(h, note, draft, setDraft, showError) {
    async function select(event) {
      const input = event.currentTarget;
      const files = Array.from(input.files);
      input.value = '';
      if (!files.length) return;
      setDraft((prev) => ({ ...prev, selecting: prev.selecting + 1 }));
      const added = [];
      try {
        for (const file of files) {
          try {
            if (file.size > limit) { showError(t('size') + ' · ' + file.name); continue; }
            const kind = fileKind(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
            if (!kind) { showError(t('type') + ' · ' + file.name); continue; }
            added.push({ key: ++nextKey, file, extension: kind[0], mime: kind[1] });
          } catch {
            showError(t('upload') + ' · ' + file.name);
          }
        }
      } finally {
        setDraft((prev) => ({ ...prev, selecting: prev.selecting - 1, pending: [...prev.pending, ...added] }));
      }
    }
    return h('div', { className: 'note-files-editor' },
      h('label', { className: 'btn note-file-picker' }, t('add'),
        h('input', { type: 'file', multiple: true, accept: '.pdf,.jpg,.jpeg,.png,.webp,.gif', onChange: select, 'aria-label': t('add') })),
      list(h, note, showError, draft, setDraft));
  }

  const stateLabels = {
    tr: { complete: 'Tamamlandı olarak işaretle', reopen: 'Tamamlandı işaretini kaldır', collapse: 'Notu küçült', expand: 'Notu genişlet' },
    en: { complete: 'Mark as completed', reopen: 'Mark as incomplete', collapse: 'Collapse note', expand: 'Expand note' },
    ar: { complete: 'وضع علامة مكتملة', reopen: 'إلغاء علامة الاكتمال', collapse: 'طي الملاحظة', expand: 'توسيع الملاحظة' },
  };

  function stateClass(note) {
    return (note.completed ? ' note-completed' : '') + (note.collapsed ? ' note-collapsed' : '');
  }

  function stateActions(h, note, run) {
    const lang = (document.documentElement.lang || 'tr').slice(0, 2);
    const labels = stateLabels[lang] || stateLabels.tr;
    const completed = !!note.completed;
    const collapsed = !!note.collapsed;
    const completeLabel = completed ? labels.reopen : labels.complete;
    const collapseLabel = collapsed ? labels.expand : labels.collapse;
    const saveState = (state) => run('setNoteState', { id: note.id, ...state }).catch(() => {});
    return [
      h('button', { key: 'completed', type: 'button', className: 'icon-btn tiny note-state-button note-complete-button',
        title: completeLabel, 'aria-label': completeLabel, 'aria-pressed': completed,
        onClick: () => saveState({ completed: !completed }) }, '✓'),
      h('button', { key: 'collapsed', type: 'button', className: 'icon-btn tiny note-state-button note-collapse-button',
        title: collapseLabel, 'aria-label': collapseLabel, 'aria-expanded': !collapsed,
        onClick: () => saveState({ collapsed: !collapsed }) }, collapsed ? '+' : '−'),
    ];
  }

  window.FalconNoteFiles = { save, list, editor, t, stateClass, stateActions };
  const style = document.createElement('style');
  style.textContent = [
    '.notes-grid .note-card.note-completed{border-top-color:#34d399;background:color-mix(in srgb,var(--card,#101827) 92%,#15805c)}',
    'html.theme-light .notes-grid .note-card.note-completed{border-top-color:#16805a;background:#ecfdf5}',
    '.notes-grid .note-card.note-collapsed{padding-block:8px;gap:0;min-height:0}',
    '.note-collapsed .note-head{align-items:center}',
    '.note-collapsed .note-title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:default}',
    '.note-head .note-card-actions{display:grid;grid-auto-flow:column;gap:4px;flex:none}',
    '.note-state-button{font-weight:700;font-size:16px;line-height:1}',
    '.note-state-button[aria-pressed=true]{color:#6ee7b7;background:#065f464d;border-color:#34d39977}',
    'html.theme-light .note-state-button[aria-pressed=true]{color:#065f46;background:#d1fae5;border-color:#a7f3d0}',
    '@media(max-width:480px){.note-head .note-card-actions{grid-template-columns:repeat(3,auto);grid-auto-flow:row}.note-collapsed .note-head .note-card-actions{grid-template-columns:repeat(2,auto)}.note-state-button{min-width:32px;min-height:32px}}',
    '.note-file-list{list-style:none;display:grid;gap:.35rem;margin:.5rem 0;padding:0;min-width:0}',
    '.note-file-list li{display:flex;align-items:center;gap:.45rem;min-width:0}',
    '.note-file-name{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.note-file-picker{display:inline-flex!important;position:relative;align-items:center;cursor:pointer;width:fit-content}',
    '.note-file-picker input[type=file]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}',
    '.note-file-picker:focus-within{outline:2px solid var(--accent,#38bdf8);outline-offset:2px}',
  ].join('');
  document.head.appendChild(style);
})();
