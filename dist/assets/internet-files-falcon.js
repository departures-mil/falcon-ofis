(function(){
  'use strict';
  const messages={
    tr:{title:'Faturalar ve ekler',add:'Dosya ekle',empty:'Henüz belge yok.',date:'Son ödeme tarihi',paid:'Ödendi',unpaid:'Ödenmedi',note:'Not',save:'Kaydet',cancel:'Vazgeç',edit:'Düzenle',remove:'Sil',confirm:'Bu belge silinenler kutusuna taşınsın mı?',open:'Aç',download:'İndir',error:'İşlem tamamlanamadı.',size:'Her dosya 1 bayt – 50 MB olmalı.',busy:'Kaydediliyor…',all:'Tümü',noDate:'Tarihsiz'},
    en:{title:'Bills and attachments',add:'Add files',empty:'No documents yet.',date:'Due date',paid:'Paid',unpaid:'Unpaid',note:'Note',save:'Save',cancel:'Cancel',edit:'Edit',remove:'Delete',confirm:'Move this document to the trash?',open:'Open',download:'Download',error:'Could not complete the action.',size:'Each file must be 1 byte – 50 MB.',busy:'Saving…',all:'All',noDate:'No date'},
    ar:{title:'الفواتير والمرفقات',add:'إضافة ملفات',empty:'لا توجد مستندات بعد.',date:'تاريخ الاستحقاق',paid:'مدفوع',unpaid:'غير مدفوع',note:'ملاحظة',save:'حفظ',cancel:'إلغاء',edit:'تعديل',remove:'حذف',confirm:'هل تريد نقل المستند إلى سلة المحذوفات؟',open:'فتح',download:'تنزيل',error:'تعذّر إتمام العملية.',size:'يجب أن يكون حجم كل ملف من بايت واحد إلى 50 ميغابايت.',busy:'جارٍ الحفظ…',all:'الكل',noDate:'دون تاريخ'}
  };
  function t(k){return (messages[(document.documentElement.lang||'tr').slice(0,2)]||messages.tr)[k];}
  function unwrap(r){if(r&&r.ok===false)throw Error(r.error);return r&&r.ok===true?r.data:r;}
  function rows(row){try{const r=JSON.parse(row.attachments||'[]');return Array.isArray(r)?r:[];}catch{return [];}}
  function panel(React,row,run,confirm){
    const h=React.createElement, [draft,setDraft]=React.useState(null), [busy,setBusy]=React.useState(false), [error,setError]=React.useState(''), [filter,setFilter]=React.useState('all');
    const files=rows(row), shown=files.filter(f=>filter==='all'||Boolean(f.paid)===(filter==='paid')).sort((a,b)=>String(a.due_date||'9999').localeCompare(String(b.due_date||'9999'))||b.id-a.id);
    function change(k,v){setDraft(d=>({...d,[k]:v}));}
    async function select(e){const picked=Array.from(e.target.files||[]);e.target.value='';if(!picked.length)return;setError('');if(picked.some(f=>!f.size||f.size>50*1024*1024)){setError(t('size'));return;}setDraft({files:picked,due_date:row.paid_until||'',paid:false,note:''});}
    async function save(){if(!draft||busy)return;setBusy(true);setError('');try{
      const meta={service_id:row.id,due_date:draft.due_date||null,paid:draft.paid,note:draft.note};
      if(draft.id)await run('saveInternetFile',{...meta,id:draft.id});
      else for(const file of draft.files){const ext=(file.name.match(/\.([A-Za-z0-9]{1,6})$/)||[])[1]||'bin';const saved=unwrap(await window.falcon.files.saveFile(new Uint8Array(await file.arrayBuffer()),'attachment.'+ext));if(!saved?.relPath)throw Error('ERR_FILE_TYPE');await run('saveInternetFile',{...meta,relPath:saved.relPath,originalName:file.name,mime:saved.mime||file.type});setDraft(d=>({...d,files:d.files.filter(f=>f!==file)}));}
      setDraft(null);
    }catch{setError(t('error'));}finally{setBusy(false);}}
    async function remove(f){if(busy||!await confirm(t('confirm')))return;setError('');try{await run('deleteInternetFile',{service_id:row.id,id:f.id});}catch{setError(t('error'));}}
    async function open(f,download){setError('');try{const r=unwrap(await (download?window.falcon.files.saveAs(f.file_path,f.original_name):window.falcon.files.open(f.file_path)));if(!download&&(r===false||typeof r==='string'&&r))throw Error(String(r));}catch{setError(t('error'));}}
    const button=(label,fn,disabled=false)=>h('button',{type:'button',className:'btn small ghost',onClick:fn,disabled},label);
    const label=(title,child)=>h('label',{className:'internet-file-field'},h('span',null,title),child);
    return h('section',{className:'internet-file-panel'},
      h('div',{className:'internet-file-head'},h('strong',null,t('title')+' ('+files.length+')'),h('label',{className:'btn small note-file-picker'},'+ '+t('add'),h('input',{type:'file',multiple:true,disabled:busy||!!draft,onChange:select,'aria-label':t('add')}))),
      error&&h('p',{role:'alert',className:'small'},error),
      draft&&h('div',{className:'internet-file-draft'},draft.files&&h('div',null,draft.files.map((f,i)=>h('div',{key:i},f.name))),
        label(t('date'),h('input',{type:'date',value:draft.due_date||'',disabled:busy,onChange:e=>change('due_date',e.target.value)})),
        label(t('note'),h('input',{value:draft.note||'',disabled:busy,onChange:e=>change('note',e.target.value)})),
        h('label',null,h('input',{type:'checkbox',checked:!!draft.paid,disabled:busy,onChange:e=>change('paid',e.target.checked)}),' '+t('paid')),
        h('div',{className:'internet-file-actions'},button(busy?t('busy'):t('save'),save,busy||(!draft.id&&!draft.files?.length)),button(t('cancel'),()=>setDraft(null),busy))),
      files.length>0&&h('div',{className:'internet-file-actions'},['all','unpaid','paid'].map(k=>h('button',{key:k,type:'button',className:'btn small '+(filter===k?'primary':'ghost'),onClick:()=>setFilter(k)},t(k)))),
      !shown.length&&h('p',{className:'muted small'},t('empty')),
      shown.map(f=>h('div',{key:f.id,className:'internet-file-row'},h('bdi',{className:'internet-file-name'},f.original_name),h('div',{className:'small muted'},f.due_date||t('noDate'),' · ',t(f.paid?'paid':'unpaid')),f.note&&h('div',{className:'small'},f.note),h('div',{className:'internet-file-actions'},/\.(pdf|png|jpe?g|gif|webp|txt|docx?|xlsx?|csv)$/i.test(f.file_path)&&button(t('open'),()=>open(f,false),busy),button(t('download'),()=>open(f,true),busy),button(t('edit'),()=>{setDraft({...f,paid:!!f.paid});setError('');},busy||!!draft),button(t('remove'),()=>remove(f),busy||!!draft)))));
  }
  window.FalconInternetFiles={panel,rows,t};
  const style=document.createElement('style');style.textContent='.internet-file-panel{margin:.65rem 0;padding:.75rem;border:1px solid var(--border,#344155);border-radius:.7rem;display:grid;gap:.6rem;min-width:0}.internet-file-head,.internet-file-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem}.internet-file-head{justify-content:space-between}.internet-file-row,.internet-file-draft{display:grid;gap:.4rem;border-top:1px solid var(--border,#344155);padding-top:.6rem;min-width:0;overflow-wrap:anywhere}.internet-file-name{font-weight:600;overflow-wrap:anywhere}.internet-file-field{display:grid;gap:.25rem;min-width:0}.internet-file-field input{width:100%;min-width:0;box-sizing:border-box}.internet-file-panel p{margin:0}';document.head.appendChild(style);
})();
