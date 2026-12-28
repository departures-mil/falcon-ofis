// Falcon Office · shared desktop / Android finance workspace
(() => {
'use strict';
const page=()=>document.querySelector('main.content')?.dataset.officeRoute||location.hash.slice(1)||'/';
const privateMode=()=>document.documentElement.classList.contains('money-hidden');
const F=()=>window.falcon, q=(sql,p=[])=>F().db.all(sql,p),
  optional=async(sql,p)=>{try{return await q(sql,p)}catch{return []}},
  json=(v,d={})=>{try{return JSON.parse(v)??d}catch{return d}},
  get=async(k,d)=>json(await F().settings.get('office_'+k),d),
  put=(k,v)=>F().settings.set('office_'+k,JSON.stringify(v)),
  day=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')},
  fmt=(v,c='')=>Number(v).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:4})+' '+c,
  money=r=>fmt(r.amount,r.currency_code), norm=t=>String(t||'').toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu,'').replace(/ı/g,'i'),
  unwrap=r=>{if(r?.ok===false)throw Error(r.error?.message||r.error?.code||r.error||r.code||'İşlem yapılamadı');return r?.data??r},
  call=async(n,p)=>unwrap(await F().call(n,p)),
  el=(tag,...children)=>{const e=document.createElement(tag);e.append(...children);return e},
  safe=fn=>async e=>{try{await fn(e)}catch(err){alert(err.message||String(err))}},
  btn=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=safe(async e=>{b.disabled=true;try{await fn(e)}finally{b.disabled=false}});return b},
  input=(value='',type='text')=>Object.assign(el('input'),{type,value}),
  amount=(v='')=>Object.assign(input(v,'number'),{step:'any',min:0}),
  select=rows=>el('select',...rows.map(([id,name])=>new Option(name,id))),
  row=(...kids)=>Object.assign(el('div',...kids),{className:'of-row'}),
  label=(text,child)=>el('label',text,child),
  block=(title,...kids)=>Object.assign(el('section',el('strong',title),...kids),{className:'of-block'}),
  clean=()=>document.querySelectorAll('dialog.of').forEach(e=>e.remove());
function modal(title,small=false){
  if(privateMode())throw Error('İşlem ayrıntıları için önce göz simgesinden tutarları gösterin.');
  clean();
  const d=el('dialog'), close=btn('×',()=>d.close());
  d.className='of'+(small?' mini':'');d.append(row(el('h3',title),close));
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();return d;
}
function table(headers,rows){
  const t=el('table',el('thead',el('tr',...headers.map(h=>el('th',h)))),el('tbody',...rows.map(r=>el('tr',...r.map(x=>el('td',x??'—'))))));
  return Object.assign(el('div',t),{className:'of-scroll'});
}
const cashSql='SELECT c.*,a.currency_code,a.name AS box,p.name AS who FROM cash_transactions c JOIN cash_accounts a ON a.id=c.account_id LEFT JOIN people p ON p.id=c.person_id ';
const byId=async(tbl,id)=>(await q('SELECT * FROM '+tbl+' WHERE id=?',[id]))[0];
const changed=()=>{clean();refresh();if(window.__falconLanRefresh)window.__falconLanRefresh();else location.reload()};
async function apply(n,p,plan){
  if(!confirm(plan+'\n\nOnaylıyor musunuz?'))return;
  await call(n,p);changed();
}
async function history(kind,id){
  const rec=await byId(kind,id),d=modal('Değişiklik geçmişi · #'+id);
  const rows=await optional('SELECT * FROM local_finance_log WHERE kind=? AND rid=? ORDER BY seq DESC',[kind,id]);
  if(!rows.length)d.append('Bu cihazda kayıtlı değişiklik yok.');
  for(const h of rows){
    const a=json(h.before_json),b=json(h.after_json);
    const fields=Object.keys(b).filter(k=>!['updated_at','created_at'].includes(k)&&a[k]!==b[k]);
    if(!fields.length)continue;
    const line=block(h.stamp,h.before_json?table(['Alan','Önce','Sonra'],fields.map(k=>[k,a[k],b[k]])):'Oluşturuldu');
    if(h.before_json && fields.some(k=>['amount','description','date','items','total','customer_name','account_id','direction','category','people_ids','person_id','template','lang','note','due_date','discount','tax_rate'].includes(k))){
      const impact=kind==='invoices'?'Fatura toplamı '+rec.total+' → '+a.total:'Hareket '+rec.amount+' → '+a.amount+' · Kasa #'+rec.account_id+' → #'+a.account_id;
      line.append(btn('Önceki sürüme dön',()=>apply('financeRestore',{seq:h.seq,expected:JSON.stringify(rec)},impact+'\nBelge ve tahsilat geçmişi korunur.')));
    }
    d.append(line);
  }
}
async function split(tx,cur){
  if((await q('SELECT id FROM invoice_payments WHERE cash_transaction_id=?',[tx.id])).length)throw Error('Hareket zaten bir faturaya bağlanmış.');
  const d=modal('Faturalara dağıt · '+fmt(tx.amount,cur));
  const matches=await call('invoiceMatchesForTx',{id:tx.id}), hit=new Set(matches.list.map(m=>m.id));
  const list=await q("SELECT * FROM invoices WHERE status IN ('partial','pending') AND total>paid ORDER BY date DESC");
  const saved=await getRate(tx.date), tr=amount(saved.TRY), sy=amount(saved.SYP);
  const search=input(),status=el('strong'),fields=[];
  const preview=()=>{
    let sum=0,ok=true;const parts=[],lines=[];
    const fx={date:tx.date,rates:{USD:1,TRY:+tr.value,SYP:+sy.value},kind:'manual'};
    for(const {i,x,out} of fields){
      const v=+x.value,c=i.currency_code;
      if(!v){out.textContent='';continue}
      const z=cur===c?v:v*fx.rates[c]/fx.rates[cur],remaining=i.total-i.paid-z;
      if(v<0||!Number.isFinite(z)||z<=0||remaining<-.005)ok=false;
      sum+=v;out.textContent=z>0&&isFinite(z)?fmt(z,c)+' · Kalan '+fmt(remaining,c):'Kur gerekli';
      lines.push(i.number+' · '+out.textContent);parts.push({invoice_id:i.id,amount:v,fx});
    }
    status.textContent='Dağıtılmamış '+fmt(tx.amount-sum,cur);
    return {ok:ok&&sum>0&&sum<=tx.amount+1e-8,parts,lines};
  };
  d.append('Kasa değişmez. '+(tx.direction==='out'?'Çıkış hareketi tahsilata bağlanacak. ':'')+tx.date,row(label('USD / TRY',tr),label('USD / SYP',sy),label('Fatura ara',search)),row(status,btn('Dağılımı onayla',()=>{
    const {ok,parts,lines}=preview();if(!ok)throw Error('Tutarları, kalan bakiyeyi ve kurları kontrol edin.');
    return apply('financeSplit',{id:tx.id,expected:JSON.stringify(tx),parts},'Yeni kasa kaydı açılmaz.\n'+lines.join('\n'))
  })));
  for(const i of list.sort((a,b)=>Number(hit.has(b.id))-Number(hit.has(a.id)))){
    const x=amount(),out=el('span'),r=row(el('strong',(hit.has(i.id)?'★ ':'')+i.number+' · '+i.customer_name),fmt(i.total-i.paid,i.currency_code),label(cur,x),out);
    fields.push({x,i,out});d.append(r);x.oninput=preview;
    search.addEventListener('input',()=>r.hidden=!norm(r.textContent).includes(norm(search.value)));
  }
  tr.oninput=sy.oninput=preview;preview();if(!list.length)d.append('Bekleyen fatura yok.');
}
async function getRate(date){
  const saved=json(await F().settings.get('invoice_rate_day_'+date));
  const rates={USD:1,...saved.rates};
  for(const r of await q('SELECT currency_code,rate FROM exchange_rates WHERE substr(created_at,1,10)=? ORDER BY id DESC',[date]))rates[r.currency_code]??=r.rate;
  return rates;
}
async function menu(id){
  const tx=await byId('cash_transactions',id);if(!tx)return;
  const account=await byId('cash_accounts',tx.account_id),cur=account.currency_code;
  const locked=(await optional('SELECT id FROM local_finance_lock WHERE id=?',[id])).length>0;
  const d=modal((tx.direction==='in'?'+ ':'− ')+fmt(tx.amount,cur),true);
  const add=(title,fn)=>d.append(btn(title,fn));
  d.append(el('small',account.name+' · '+tx.date+' · #'+id));
  if(!locked)add('✎ Düzenle',()=>{clean();window.dispatchEvent(new CustomEvent('falcon-open-movement',{cancelable:true,detail:{id,kind:'cash',after:refresh}}))});
  if(tx.related_type==='transfer')add('Aktarımın iki hareketi',async()=>{
    const entries=await q(cashSql+"WHERE c.related_type='transfer' AND c.related_id=? ORDER BY c.direction DESC",[tx.related_id]);
    modal('Kasalar Arası Aktarım').append(table(['Kasa','Yön','Tutar','Tarih'],entries.map(r=>[r.box,r.direction==='in'?'Giriş':'Çıkış',money(r),r.date])));
  });
  add('Geçmiş ve geri al',()=>history('cash_transactions',id));
  add(locked?'Kilidi aç':'Bu cihazda kilitle',()=>apply('financeLock',{id,locked:!locked},locked?'Yerel kilit kalkacak.':'Bu cihazdaki düzenlemeler engellenecek.'));
  if(locked)return;
  add('Kopyala',()=>apply('saveCashTx',{date:day(),direction:tx.direction,account_id:tx.account_id,amount:tx.amount,description:tx.description,category:tx.category,add_to_cash:!tx.info_only,person:{id:tx.person_id}},'Bugün için bağımsız kopya · '+account.name+' '+(tx.info_only?'Bilgi kaydı':(tx.direction==='in'?'+':'−')+fmt(tx.amount,cur))));
  add('Başka kasaya aktar',async()=>{
    const boxes=await q('SELECT * FROM cash_accounts WHERE id<>?',[account.id]);
    const to=select(boxes.map(a=>[a.id,a.name+' · '+a.currency_code])),a=amount(tx.amount),b=amount();
    modal('Yeni kasa transferi').append(label('Hedef',to),label('Çıkış '+cur,a),label('Giriş',b),btn('Devam',()=>{
      const dest=boxes.find(t=>t.id===+to.value);if(!dest)throw Error('Hedef kasa gerekli');
      const n=dest.currency_code===cur?+a.value:+b.value;
      return apply('transfer',{from_account:account.id,to_account:dest.id,amount_from:+a.value,amount_to:n,date:day(),description:'Aktarım #'+id},account.name+' −'+fmt(a.value,cur)+' → '+dest.name+' +'+fmt(n,dest.currency_code));
    }));
  });
  if(!tx.related_type&&!tx.info_only)add('Faturaya bağla / paylaştır',()=>split(tx,cur));
  add('Dekont veya belge ekle',()=>{
    const f=input('','file');f.multiple=true;f.accept='.pdf,image/*';
    const box=modal('Dosya seçin veya buraya bırakın');
    const save=async files=>{
      if(!files.length||!confirm(files.length+' belge eklensin mi?'))return;
      const data=[];
      for(const file of files){
        if(!/\.(pdf|png|jpe?g|webp)$/i.test(file.name))throw Error('PDF, PNG, JPG veya WebP seçin.');
        data.push(unwrap(await F().files.saveReceipt(new Uint8Array(await file.arrayBuffer()),file.name)));
      }
      await call('addReceipts',{transaction_id:id,files:data});changed();
    };
    box.append(f);f.onchange=safe(()=>save(f.files));box.ondragover=e=>e.preventDefault();box.ondrop=safe(e=>{e.preventDefault();return save(e.dataTransfer.files)});
  });
  add('Kişiye bağla',async()=>{
    const list=await q('SELECT * FROM people ORDER BY name'),p=select(list.map(a=>[a.id,a.name]));
    modal('Ek kişi').append(p,btn('Bağla',()=>{
      const ids=[...new Set([tx.person_id,...json(tx.people_ids,[]),+p.value].filter(Boolean))];
      return apply('financePeople',{id,ids,expected:JSON.stringify(tx)},'Ek kişi · '+p.selectedOptions[0].text+'\nKasa değişmez.');
    }));
  });
  add('Kur bilgilerini düzenle',async()=>{
    const rates=await getRate(tx.date),t=amount(rates.TRY),s=amount(rates.SYP);
    modal(tx.date+' · Kur ajandası').append(label('USD / TRY',t),label('USD / SYP',s),btn('Kaydet',async()=>{
      if(!(t.value>0&&s.value>0))throw Error('İki pozitif kur girin.');
      if(confirm('Günün kurunu güncelle? Kayıtlı ödemeler değişmez.')){
        await F().settings.set('invoice_rate_day_'+tx.date,JSON.stringify({date:tx.date,rates:{USD:1,TRY:+t.value,SYP:+s.value},kind:'manual'}));clean();
      }
    }));
  });
  if(!tx.related_type||tx.related_type==='transfer')add('Sil',()=>apply('deleteCashTx',{id},'Hareket ve varsa bağlı ödeme veya transfer çifti kaldırılacak. '+fmt(tx.amount,cur)));
}

const accounts=()=>q("SELECT a.*,a.opening_balance+coalesce(sum(CASE WHEN c.direction='in' THEN c.amount ELSE -c.amount END),0) balance FROM cash_accounts a LEFT JOIN cash_transactions c ON a.id=c.account_id AND c.info_only=0 GROUP BY a.id");
async function dues(){
  return q("SELECT number title,due_date,customer_name who,currency_code,total-paid amount FROM invoices WHERE status IN ('pending','partial') UNION ALL SELECT 'Borç / Alacak',d.due_date,p.name,d.currency_code,(CASE WHEN d.direction='lent' THEN 1 ELSE -1 END)*(d.amount-coalesce((SELECT sum(amount) FROM debt_payments WHERE debt_id=d.id),0)) FROM debts d LEFT JOIN people p ON p.id=d.person_id WHERE d.status NOT IN ('closed','paid','cancelled') ORDER BY due_date");
}
function group(list,key='amount'){
  const totals=new Map();
  for(const r of list)totals.set(r.currency_code,(totals.get(r.currency_code)||0)+Number(r[key]));
  return Array.from(totals,([c,v])=>fmt(v,c)).join(' · ')||'—';
}
const pinKey = 'officePinnedAccounts';
function pinnedAccounts(){return json(localStorage.getItem(pinKey),[]).map(Number)}
function positionPinnedAccounts(){
  const pins=pinnedAccounts();
  document.querySelectorAll('[data-office-account]').forEach(card=>{
    const rank=pins.indexOf(Number(card.dataset.officeAccount));
    card.style.order=rank<0?'':String(rank-pins.length);
  });
}
async function pinAccounts(){
  const dialog=modal('Sık kullanılan kasalar');
  const current=pinnedAccounts();
  const boxes=(await accounts()).filter(box=>!box.hidden);
  for(const box of boxes){
    const checkbox=input('','checkbox');
    checkbox.checked=current.includes(box.id);
    checkbox.onchange=()=>{
      const next=pinnedAccounts().filter(id=>id!==box.id);
      if(checkbox.checked)next.push(box.id);
      localStorage.setItem(pinKey,JSON.stringify(next));positionPinnedAccounts();
    };
    dialog.append(row(checkbox,box.name+' · '+box.currency_code));
    checkbox.setAttribute('aria-label',box.name);
  }
  dialog.append(el('small','Sabitlenen kasalar kendi kasa gruplarında önce görünür.'));
}
let transferReviewPending=false;
async function reviewTransfer(transfer){
  if(transferReviewPending)return false;
  transferReviewPending=true;
  try{
    const boxes=await accounts();
    const from=boxes.find(box=>box.id===transfer.from_account),to=boxes.find(box=>box.id===transfer.to_account);
    const outgoing=Number(transfer.amount_from),incoming=Number(transfer.amount_to);
    if(!from||!to||from.id===to.id||!Number.isFinite(outgoing)||!Number.isFinite(incoming)||outgoing<=0||incoming<=0){
      alert('Farklı kasalar ve pozitif aktarım tutarları seçin.');return false;
    }
    const display=await call('financeTransferPreview',transfer);
    const dialog=modal('Aktarımı onayla');
    const [debited,credited]=display.accounts;
    dialog.append(table(['Kasa','Hareket','Yeni bakiye'],[
      [from.name,'−'+fmt(debited.amount,from.currency_code),fmt(debited.balance,from.currency_code)],
      [to.name,'+'+fmt(credited.amount,to.currency_code),fmt(credited.balance,to.currency_code)]
    ]));
    if(from.currency_code!==to.currency_code) dialog.append(el('p','Uygulanan kur · 1 '+from.currency_code+' = '+(credited.amount/debited.amount).toLocaleString('tr-TR',{maximumSignificantDigits:9})+' '+to.currency_code));
    else if(debited.amount!==credited.amount)dialog.append(el('p','Tutar farkı · '+fmt(debited.amount-credited.amount,from.currency_code)));
    return await new Promise(resolve=>{
      dialog.onclose=()=>{dialog.remove();resolve(false)};
      dialog.append(row(btn('Vazgeç',()=>dialog.close()),btn('Aktarımı kaydet',()=>{
        transfer.expectedBalances=display.before;
        dialog.close();resolve(true);
      })));
    });
  }catch(error){alert(error.message);return false}
  finally{transferReviewPending=false}
}
async function reconcile(){
  const d=modal('Kasa mutabakatı · sayım'),boxes=await accounts();
  for(const a of boxes){
    const actual=input('','number'),diff=el('span');actual.step='any';
    actual.oninput=()=>diff.textContent=actual.value?'Fark '+fmt(+actual.value-a.balance,a.currency_code):'';
    d.append(block(a.name+' · '+fmt(a.balance,a.currency_code),row(label('Sayılan',actual),diff,btn('Düzelt',async()=>{
      if(actual.value==='')throw Error('Sayım girin');
      if((await accounts()).find(x=>x.id===a.id)?.balance!==a.balance)throw Error('Bakiye değişti. Yeniden açın.');
      await apply('saveAccount',{id:a.id,name:a.name,actual:actual.value,description:'Mutabakat '+day()},a.name+' · '+diff.textContent+' düzeltme hareketi oluşturulacak.');
    }))));
  }
}
async function forecast(){
  const data=await dues(),d=modal('Tahsilat ve ödeme takvimi');
  d.append(table(['Dönem','Beklenen giriş','Beklenen çıkış'],[7,30,90].map(n=>{
    const set=data.filter(x=>x.due_date>=day()&&x.due_date<=day(n));
    return [n+' gün',group(set.filter(x=>x.amount>0)),group(set.filter(x=>x.amount<0))];
  })),el('p','Vadeye göre hesaplanır. Geciken ve vadesiz kayıtlar aşağıda listelenir.'),
  table(['Vade','Kişi','Kaynak','Tutar'],data.map(r=>[r.due_date||'Vadesiz',r.who,r.title,money(r)])));
}
async function rateDiff(a,b){
  const [x,y]=await Promise.all([getRate(a),getRate(b)]);
  return ['USD','TRY','SYP'].flatMap(c=>['USD','TRY','SYP'].filter(t=>t!==c).map(t=>{
    const old=x[t]/x[c],now=y[t]/y[c];
    return c+' / '+t+' · '+(old>0&&now>0&&isFinite(old+now)?old.toFixed(5)+' → '+now.toFixed(5)+' ('+((now/old-1)*100).toFixed(2)+'%)':'Kur eksik');
  })).join('\n');
}
function rates(){
  const d=modal('Kur farkı'),a=input(day(-30),'date'),b=input(day(),'date'),out=el('pre');
  const show=async()=>out.textContent=await rateDiff(a.value,b.value);
  d.append(row(a,b,btn('Hesapla',show)),out);return show();
}
async function checks(){
  const queries=[
    ['Tekrar eden dekont',"SELECT sc_ref detail FROM cash_transactions WHERE coalesce(sc_ref,'')<>'' GROUP BY sc_ref HAVING count(*)>1"],
    ['Benzer hareket',"SELECT date||' · #'||group_concat(id) detail FROM cash_transactions GROUP BY date,account_id,direction,person_id,amount,description HAVING count(*)>1"],
    ['Kişi adı tekrarı',"SELECT name detail FROM people GROUP BY lower(trim(name)) HAVING count(*)>1"],
    ['Negatif stok',"SELECT p.name||' · '||s.quantity detail FROM product_stock s JOIN products p ON p.id=s.product_id WHERE s.quantity<0"],
    ['Tahsilat farkı',"SELECT i.number detail FROM invoices i LEFT JOIN invoice_payments p ON i.id=p.invoice_id WHERE i.status<>'cancelled' GROUP BY i.id HAVING abs(i.paid-coalesce(sum(p.amount),0))>0.005 OR i.paid>i.total+0.005 OR (i.status='paid' AND abs(i.total-i.paid)>0.005)"],
    ['Eksik kasa bağlantısı',"SELECT p.id detail FROM invoice_payments p LEFT JOIN cash_transactions c ON c.id=p.cash_transaction_id WHERE p.cash_transaction_id IS NOT NULL AND (c.id IS NULL OR c.account_id<>p.account_id)"],
    ['Dağılım fazla',"SELECT c.id detail FROM invoice_payments p JOIN cash_transactions c ON c.id=p.cash_transaction_id GROUP BY c.id HAVING sum(CASE WHEN json_valid(p.fx) THEN coalesce(json_extract(p.fx,'$.amount'),p.amount) ELSE p.amount END)>c.amount+0.005"],
    ['Kur kontrolü',"SELECT DISTINCT c.date detail FROM cash_transactions c JOIN cash_accounts a ON a.id=c.account_id WHERE a.currency_code IN ('TRY','SYP') AND NOT EXISTS(SELECT 1 FROM settings WHERE key='invoice_rate_day_'||c.date) AND NOT EXISTS(SELECT 1 FROM exchange_rates WHERE currency_code=a.currency_code AND substr(created_at,1,10)=c.date)"]
  ];
  const warnings=[];
  for(const [title,sql] of queries){
    try{for(const r of await q(sql))warnings.push(title+' · '+r.detail)}
    catch{warnings.push(title+' · kontrol çalışmadı')}
  }
  return warnings;
}
async function health(){
  const d=modal('Sistem Sağlığı'),out=el('pre','Denetleniyor…');d.append(out);
  const warnings=await checks();
  out.textContent=warnings.join('\n')||'Kayıt kontrollerinde uyarı yok.';
  const backups=await F().backup?.list?.().then(unwrap).catch(()=>[]);
  const info=await F().appInfo?.(),key=window.FalconAndroid||window.__falconInternals?'apk':'windows';
  if(info?.version && await get('build_'+key,null)!==info.version)await put('build_'+key,info.version);
  const win=await get('build_windows','?'),apk=await get('build_apk','?');
  d.append(block('Son bildirilen sürümler','Windows '+win+' · APK '+apk+(win!==apk?' · Eşitlik doğrulanamadı':'')),block('Son yedek',backups?.[0]?.name||'Bilgi alınamadı',F().backup?.inspect?btn('İçeriği doğrula',()=>reviewBackup(backups?.[0]?.name)):''));
  const files=el('pre');
  d.append(row(btn('Belgeleri doğrula',async()=>{
    const all=await q('SELECT file_path FROM receipts UNION SELECT file_path FROM invoice_files UNION SELECT file_path FROM note_files');
    let errors=0;files.textContent='';
    for(const {file_path} of all){
      if(!d.isConnected)return;
      try{if(!unwrap(await F().files.read(file_path)))throw Error()}catch{files.append('Okunamadı · '+file_path+'\n');errors++}
    }
    files.append(all.length+' belge · '+errors+' sorun');
  }),btn('Mutabakat',reconcile),btn('Çakışmaları karşılaştır',conflicts)),files);
}
async function reviewBackup(name){
  const summary=unwrap(await F().backup.inspect(name));
  if(!summary)return;
  const dialog=modal('Doğrulanmış yedek');
  dialog.append(el('p',summary.name+' · '+new Date(summary.date).toLocaleString('tr-TR')),
    table(['Kayıt','Mevcut','Yedek','Eklenecek','Değişecek','Kaldırılacak'],
      summary.tables.map(r=>[r.label,r.live,r.saved,r.added,r.changed,r.removed])),
    el('p',summary.documents==null?'Eski veritabanı yedeği · belgeler pakette yok.':summary.documents+' ek dosya pakette'));
  dialog.append(btn('Geri yükle',async()=>{
    if(!confirm('Mevcut veriler yedekteki sürümle değiştirilsin mi?'))return;
    unwrap(await F().backup.restoreReviewed(summary.token));clean();
  }));
}
async function conflicts(){
  const d=modal('Eşitleme geçmişi · saklanan çakışmalar');
  const data=await optional('SELECT * FROM local_lan_conflicts ORDER BY n DESC LIMIT 200');
  if(!data.length)d.append('Bu cihazda görüntülenebilen çakışma yok.');
  for(const r of data){
    const details=el('details',el('summary',r.tbl+' · '+r.pk+' · '+r.saved_at));
    details.ontoggle=async()=>{
      if(!details.open||details.children.length>1)return;
      const prior=json(r.data),current=/^[a-z_]+$/.test(r.tbl)&&prior.id?(await optional('SELECT * FROM '+r.tbl+' WHERE id=?',[prior.id]))[0]:null;
      details.append(table(['Alan','Saklanan','Mevcut'],Object.keys(prior).filter(k=>prior[k]!==current?.[k]).map(k=>[k,String(prior[k]),current?.[k]])));
      const key='officeConflict:'+r.tbl+':'+r.pk+':'+r.at;
      if(localStorage.getItem(key)==='current'){details.append('Mevcut kayıt seçildi.');return;}
      if(!current)return;
      details.append(btn('Mevcut kaydı koru',()=>{
        localStorage.setItem(key,'current');details.append('Mevcut kayıt seçildi.');
      }));
      if(['cash_transactions','invoices'].includes(r.tbl)&&!current.related_type&&!current.sc_ref)
        details.append(btn('Saklananı uygula',()=>apply('financeResolveConflict',{seq:r.n,expected:JSON.stringify(current)},'Kayıt saklanan sürümle güncellenecek.')));
    };
    d.append(details);
  }
}
const salesSql='SELECT s.*,p.name product FROM sales s JOIN products p ON s.product_id=p.id ';
async function profit(){
  const d=modal('Ürün kârı · maliyet dağılımı'),start=input(day().slice(0,8)+'01','date'),end=input(day(),'date'),out=el('div');
  async function show(){
    const data=await q(salesSql+'WHERE s.date BETWEEN ? AND ?',[start.value,end.value]);
    out.replaceChildren();
    if(!data.length)out.append('Dönemde satış yok.');
    for(const c of new Set(data.map(t=>t.currency_code))){
      const items=data.filter(t=>t.currency_code===c),total=items.reduce((n,t)=>n+t.quantity*t.unit_price,0);
      const key='costs_'+start.value+'_'+end.value+'_'+c,stored=await get(key,[]);
      const costs=['Nakliye','Komisyon','Diğer'].map((_,i)=>amount(stored[i]||0)),res=el('div');
      function calc(){
        const cost=costs.reduce((n,x)=>n+Number(x.value),0);
        if(costs.some(x=>x.value<0)||(!total&&cost)){res.textContent='Maliyet veya ciro geçersiz';return}
        res.replaceChildren(table(['Ürün','Adet','Brüt kâr','Gider payı','Net kâr'],items.map(t=>{
          const share=total?cost*t.quantity*t.unit_price/total:0;
          return [t.product,t.quantity,fmt(t.profit,c),fmt(share,c),fmt(t.profit-share,c)];
        })),el('strong','Net '+fmt(items.reduce((a,t)=>a+t.profit,0)-cost,c)));
      }
      costs.forEach(x=>x.oninput=calc);calc();
      out.append(block(c+' · ciro oranında dağıtım',row(...costs.map((x,i)=>label(['Nakliye','Komisyon','Diğer'][i],x))),res,btn('Rapor maliyetlerini kaydet',async()=>{
        if(costs.some(x=>!x.checkValidity())||!total)throw Error('Maliyet veya ciro geçersiz.');
        if(confirm('Bu dönem raporuna kaydedilsin mi? Kasa ve stok değişmez.'))await put(key,costs.map(x=>+x.value));
      })));
    }
  }
  d.append(row(start,end,btn('Göster',show)),out);await show();
}

async function statement(person){
  const id=person.id,rows=[];
  const add=(r,type,n,desc,act)=>rows.push([r.date,type,desc,fmt(n,r.currency_code),act]);
  for(const r of await q(cashSql+"WHERE c.person_id=? OR EXISTS(SELECT 1 FROM json_each(CASE WHEN json_valid(c.people_ids) THEN c.people_ids ELSE '[]' END) WHERE value=?)",[id,id]))
    add(r,r.info_only?'Bilgi':r.direction==='in'?'Giriş':'Çıkış',r.amount,r.description||r.box,btn('İşlem',()=>menu(r.id)));
  for(const r of await q('SELECT * FROM debts WHERE person_id=?',[id]))add(r,r.direction==='lent'?'Alacak':'Borç',r.amount,r.description);
  for(const r of await q(salesSql+'WHERE s.customer_id=?',[id]))add(r,'Satış',r.unit_price*r.quantity,r.product+' · Kâr '+fmt(r.profit,r.currency_code));
  for(const r of await q('SELECT t.*,p.name FROM purchases t JOIN products p ON p.id=t.product_id WHERE supplier_id=?',[id]))add(r,'Alış',r.unit_price*r.quantity,r.name);
  for(const r of await q('SELECT * FROM invoices WHERE person_id=? OR customer_name=?',[id,person.name]))add(r,'Fatura',r.total,r.number+' · '+r.status,btn('Geçmiş',()=>history('invoices',r.id)));
  for(const r of await q('SELECT c.*,a.currency_code,r.original_name,r.file_path FROM receipts r JOIN cash_transactions c ON c.id=r.transaction_id JOIN cash_accounts a ON c.account_id=a.id WHERE c.person_id=?',[id]))add(r,'Dekont',r.amount,r.original_name,btn('Aç',()=>F().files.open(r.file_path)));
  return rows.sort((a,b)=>b[0].localeCompare(a[0]));
}
const names=p=>[p.name,...json(p.contacts)._aliases||[]].join(' · ');
async function cards(){
  const d=modal('Müşteri ve tedarikçi ekstresi'),find=input(),list=el('div'),people=await q('SELECT * FROM people ORDER BY name');
  function show(){
    list.replaceChildren(...people.filter(p=>norm(names(p)).includes(norm(find.value))).map(p=>btn(names(p),async()=>{
      const rows=await statement(p),ds=modal(names(p)),head=['Tarih','Tür','Açıklama','Tutar'];
      const doc=el('article',el('h2',p.name),table(head,rows.map(r=>r.slice(0,4))));
      ds.append(row(btn('PDF',()=>F().report.savePdf('<!doctype html><meta charset="utf-8"><style>td,th{padding:6px;border-bottom:1px solid #ccc}</style>'+doc.outerHTML,'Ekstre-'+p.id+'.pdf')),btn('Excel · CSV',()=>{
        const csv=[head,...rows.map(r=>r.slice(0,4))].map(r=>r.map(x=>'"'+String(x??'').replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')).join('\r\n');
        const a=el('a');a.download='Ekstre-'+p.id+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
      })),table([...head,''],rows));
    })));
  }
  find.oninput=show;d.append(label('Ad veya diğer isim',find),list);show();
}
let templates={};
async function orders(){
  const d=modal('Teklifler ve siparişler'),list=await q('SELECT * FROM invoices ORDER BY date DESC');
  const docs=await q("SELECT key,value FROM settings WHERE key LIKE 'office_order_%' ORDER BY key DESC");
  d.append(btn('+ Yeni teklif',()=>quote()));
  for(const rec of docs){
    const o=json(rec.value);if(!o.items)continue;
    const inv=list.find(t=>t.id===o.invoice);
    const b=block(o.customer+' · '+o.date+' · '+(inv?inv.number+' / '+inv.status:o.invoice?'Bağlı fatura bulunamadı':o.stage),table(['Ürün','Miktar','Birim fiyat'],o.items.map(i=>[i.name,i.qty,fmt(i.price,o.currency)])));
    if(!o.invoice && o.stage==='Teklif')b.append(btn('Siparişe dönüştür',async()=>{
      if(confirm('Siparişi oluştur? Kasa ve stok değişmez.')){await put(o.key,{...o,stage:'Sipariş'});await orders()}
    }));
    else if(!o.invoice)b.append(btn('Fatura taslağı aç',async()=>{
      clean();if(window.officeNavigate)window.officeNavigate('/invoices');else location.hash='#/invoices';
      for(let i=0;i<35;i++){
        await new Promise(r=>setTimeout(r,100));
        if(window.FalconInvoiceDraft?.({customer:o.customer,items:o.items,currency:o.currency,_orderKey:o.key,...templates[norm(o.customer)]}))return;
      }
      throw Error('Fatura sayfası hazır değil.');
    }));
    d.append(b);
  }
  d.append(el('h3','Fatura geçmişi ve kişisel şablonlar'));
  for(const i of list)d.append(row(i.number+' · '+i.customer_name,btn('Geçmiş',()=>history('invoices',i.id)),btn('Müşteriye şablon ata',async()=>{
    if(!confirm(i.customer_name+' için bu şablon ve dil kullanılsın mı?'))return;
    templates[norm(i.customer_name)]={template:i.template,lang:i.lang};await put('templates',templates);
  }),btn('Alışla karşılaştır',async()=>modal(i.number).append(el('pre',await compare(i))))));
}
function quote(){
  const d=modal('Yeni teklif'),customer=input(),cur=select(['USD','TRY','SYP'].map(x=>[x,x])),lines=el('div'),items=[];
  function add(){
    const n=input(),a=amount(1),p=amount(),r=row(label('Ürün',n),label('Adet',a),label('Birim fiyat',p));
    items.push({n,a,p,r});lines.append(r);r.append(btn('×',()=>r.remove()));
  }
  add();d.append(row(label('Müşteri',customer),cur),lines,row(btn('+ Kalem',add),btn('Teklifi kaydet',async()=>{
    const data=items.filter(i=>i.r.isConnected).map(i=>({name:i.n.value.trim(),qty:+i.a.value,price:+i.p.value}));
    if(!customer.value.trim()||!data.length||data.some(i=>!i.name||!(i.qty>0)||!(i.price>0)))throw Error('Müşteri, ürün, adet ve fiyat gerekli.');
    const key='order_'+Date.now();
    await put(key,{key,date:day(),stage:'Teklif',customer:customer.value.trim(),currency:cur.value,items:data});await orders();
  })));
}
async function compare(i){
  const docs=await q('SELECT note FROM invoice_files WHERE invoice_id=?',[i.id]);
  const bought=docs.map(f=>json(f.note)).filter(r=>r.kind==='purchaseComparison').flatMap(r=>r.lines||[]);
  const sold=new Map();
  for(const item of json(i.items,[])){
    const key=JSON.stringify([item.name,item.unit||'']);
    sold.set(key,(sold.get(key)||0)+item.qty);
  }
  return [...sold].map(([k,v])=>{
    const [name,unit]=JSON.parse(k),matches=bought.filter(t=>t.key===k||(!unit&&norm(t.name)===norm(name)));
    const n=matches.reduce((a,b)=>a+Number(b.qty),0);
    return name+' · satış '+v+' '+unit+(matches.length?' · alış '+n+' · fark '+(n-v):' · eşleşen alış bilgisi yok');
  }).join('\n');
}
async function answer(text){
  if(privateMode())return null;
  const t=norm(text);
  if(/tutarsiz|mutabakat|sistem sagli/.test(t))return (await checks()).join('\n')||'Kayıt kontrollerinde fark bulunmadı. Fiziksel sayım için Kasa mutabakatı’nı açın.';
  if(/kur/.test(t)&&/fark/.test(t)){
    const m=t.match(/(\d{1,2})\s*(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)(?:\s+(\d{4}))?/);
    if(!m)return null;
    const month='ocak subat mart nisan mayis haziran temmuz agustos eylul ekim kasim aralik'.split(' ').indexOf(m[2])+1;
    let date=[m[3]||day().slice(0,4),String(month).padStart(2,'0'),m[1].padStart(2,'0')].join('-');
    if(!m[3]&&date>day())date=(+date.slice(0,4)-1)+date.slice(4);
    return date+' → '+day()+'\n'+await rateDiff(date,day());
  }
  if(/kar/.test(t)&&/malzeme|urun/.test(t)&&/bu ay/.test(t)){
    const rows=await q('SELECT p.name,s.currency_code,sum(s.profit) n FROM sales s JOIN products p ON p.id=s.product_id WHERE s.date BETWEEN ? AND ? GROUP BY p.id,s.currency_code ORDER BY n DESC',[day().slice(0,8)+'01',day()]);
    return rows.filter((r,i)=>rows.findIndex(x=>x.currency_code===r.currency_code)===i).map(x=>x.name+' · '+fmt(x.n,x.currency_code)).join('\n')||'Bu ay satış yok.';
  }
  if(/fatura/.test(t)&&/tahsil edilm|odenme/.test(t)){
    const rows=await q("SELECT * FROM invoices WHERE status IN ('pending','partial') AND date BETWEEN date(?,'-3 months') AND ?",[day(),day()]);
    return 'Son üç ay\n'+(rows.map(i=>i.number+' · '+i.customer_name+' · '+fmt(i.total-i.paid,i.currency_code)).join('\n')||'Açık fatura yok.');
  }
  if(/dekont/.test(t)&&/fatura/.test(t)){
    const id=t.match(/#(\d+)/)?.[1];if(!id)return 'Kasa hareketi numarasını ekleyin. Örneğin “Dekont #42 hangi faturaya ait?”';
    const m=await call('invoiceMatchesForTx',{id:+id});return m.list.map(r=>r.number+' · '+r.customer_name).join('\n')||'Otomatik eşleşme bulunamadı.';
  }
  if(/karsilastir|kiyasla/.test(t)&&/alis/.test(t)){
    const inv=(await q("SELECT * FROM invoices WHERE status<>'cancelled'")).filter(i=>t.includes(norm(i.number))||t.includes(norm(i.customer_name)));
    return inv.length?(await Promise.all(inv.map(async i=>i.number+'\n'+await compare(i)))).join('\n'):'Fatura numarası veya müşteri adını yazın.';
  }
  if(/odeme|hareket/.test(t)){
    const candidates=(await q('SELECT * FROM people')).filter(p=>names(p).split(' · ').some(n=>n&&t.includes(norm(n))));
    if(candidates.length!==1)return null;
    const rows=await statement(candidates[0]);
    return candidates[0].name+'\n'+(rows.filter(r=>['Giriş','Çıkış'].includes(r[1])).map(r=>r.slice(0,4).join(' · ')).join('\n')||'Hareket yok.');
  }
  return null;
}

const widgets=['Toplam kasa','Bugünkü giriş','Bugünkü çıkış','Aylık brüt kâr','Alacaklar','Yaklaşan ödemeler','Günün kurları','Son hareketler','Stok','Görevler','Kontrol uyarıları'];
const layout=()=>json(localStorage.officeLayout,widgets.map((title,i)=>({title,hidden:i>2,wide:false})));
function move(list,i,j){if(i!==j&&j>=0&&j<list.length)list.splice(j,0,...list.splice(i,1)[0])}
function persist(list){localStorage.officeLayout=JSON.stringify(list);refresh()}
function arrange(){
  const d=modal('Ana ekran kartları'),list=layout();
  function draw(){
    d.querySelectorAll('section').forEach(x=>x.remove());
    list.forEach((item,i)=>{
      const x=block('⠿ '+item.title,row(btn(item.hidden?'Göster':'Gizle',()=>{item.hidden=!item.hidden;draw()}),btn(item.wide?'Daralt':'Genişlet',()=>{item.wide=!item.wide;draw()}),btn('↑',()=>{move(list,i,i-1);draw()}),btn('↓',()=>{move(list,i,i+1);draw()})));
      x.draggable=true;x.ondragstart=e=>e.dataTransfer.setData('text/plain',i);x.ondragover=e=>e.preventDefault();x.ondrop=e=>{e.preventDefault();move(list,+e.dataTransfer.getData('text/plain'),i);draw()};
      d.append(x);
    });
  }
  d.append(btn('Uygula',()=>{persist(list);clean()}));draw();
}
async function value(title){
  switch(widgets.indexOf(title)){
    case 0:return group(await accounts(),'balance');
    case 1:case 2:return group(await q(cashSql+'WHERE c.date=? AND c.info_only=0 AND c.direction=? AND coalesce(c.related_type,\'\')<>\'transfer\'',[day(),title===widgets[1]?'in':'out']));
    case 3:return group(await q('SELECT profit,currency_code FROM sales WHERE date BETWEEN ? AND ?',[day().slice(0,8)+'01',day()]),'profit');
    case 4:return group((await dues()).filter(r=>r.amount>0));
    case 5:return group((await dues()).filter(r=>r.amount<0&&r.due_date>=day()&&r.due_date<=day(7)));
    case 6:{const x=await getRate(day());return '1 USD · '+(x.TRY||'—')+' TRY · '+(x.SYP||'—')+' SYP'}
    case 7:return el('div',...(await q(cashSql+'ORDER BY c.date DESC,c.id DESC LIMIT 5')).map(r=>btn((r.who||r.box)+' '+(r.direction==='in'?'+':'−')+money(r),()=>menu(r.id))));
    case 8:return (await q('SELECT count(*) n FROM product_stock WHERE quantity<=0'))[0].n+' sıfır veya eksi stok';
    case 9:return (await q("SELECT count(*) n FROM tasks WHERE status<>'done'"))[0].n+' açık görev';
    case 10:return (await checks()).length+' uyarı';
  }
}
function columns(){
  const tables=[...document.querySelectorAll('main.content table')].filter(t=>t.querySelector('thead tr')&&t.clientWidth);
  if(!tables.length)throw Error('Önce bir liste sayfası açın.');
  const d=modal('Tablo sütunları');
  for(const t of tables){
    const heads=[...t.querySelector('thead tr').cells],key=columnKey(t),items=json(localStorage[key],heads.map((h,i)=>({i,w:0})));
    const div=block(heads.map(h=>h.textContent).filter(Boolean).slice(0,3).join(' · ')),area=el('div');
    function draw(){
      area.replaceChildren(...items.map((c,i)=>{
        const w=amount(c.w||'');w.oninput=()=>c.w=Math.max(0,Math.min(900,+w.value));
        return row(heads[c.i].textContent||'İşlem',label('Genişlik (px)',w),btn(c.hide?'Göster':'Gizle',()=>{c.hide=!c.hide;draw()}),btn('↑',()=>{move(items,i,i-1);draw()}),btn('↓',()=>{move(items,i,i+1);draw()}));
      }));
    }
    div.append(area,btn('Uygula',()=>{if(items.every(c=>c.hide))throw Error('Bir sütun görünür kalmalı');localStorage[key]=JSON.stringify(items);styleTable(t);clean()}),btn('Sıfırla',()=>{localStorage.removeItem(key);styleTable(t);clean()}));d.append(div);draw();
  }
}
function columnKey(t){return 'ofColumns:'+page()+':'+[...t.tHead.rows[0].cells].map(c=>c.textContent).join('|')}
function styleTable(t){
  if(!t.tHead?.rows.length)return;
  const cols=json(localStorage[columnKey(t)],[]);
  t.classList.toggle('of-cols',!!cols.length);
  if(cols.length)for(const tr of t.rows){
    if(tr.cells.length!==cols.length)continue;
    cols.forEach(({i,w,hide},idx)=>{
      const c=tr.cells[i];c.style.setProperty('--order',idx);c.style.setProperty('--width',w?w+'px':'minmax');c.classList.toggle('of-hide',!!hide);
      c.style.setProperty('--size',w?'0 0 '+w+'px':'1 0 100px');
    });
  }
}
function center(){
  const d=modal('İşlem merkezi'),nav=el('div'),search=input(),out=el('pre');
  nav.className='of-grid';
  const list=[['Mutabakat',reconcile],['Vade tahmini',forecast],['Kur farkı',rates],['Kâr ve giderler',profit],['Cari ekstre',cards],['Teklif → Fatura',orders],['Sistem Sağlığı',health],['Çakışmalar',conflicts],['Ana ekran kartları',arrange],['Tablo sütunları',columns],['Sıkı / rahat görünüm',()=>{localStorage.ofCompact=document.body.classList.toggle('of-compact')?'1':'0'}],['Hareket ara',transactions]];
  const fav=json(localStorage.ofFav,[]);
  for(const [name,fn] of list.sort((a,b)=>+fav.includes(b[0])- +fav.includes(a[0]))){
    const on=fav.includes(name);
    nav.append(row(btn(name,fn),btn(on?'★':'☆',()=>{localStorage.ofFav=JSON.stringify(on?fav.filter(n=>n!==name):[...fav,name]);center()})));
  }
  search.placeholder='Ör. Bu ay en çok hangi üründen kâr ettik?';
  const ask=btn('Sor',async()=>{out.textContent=await answer(search.value)||'Kişi adı, fatura numarası veya dönem ekleyin.'});
  search.onkeydown=e=>{if(e.key==='Enter')ask.click()};
  d.append(nav,row(search,ask),out,el('small','Alt + M · İşlem merkezi     Alt + H · Hareket ara'));
}
async function transactions(){
  const d=modal('Hareket ara'),term=input(),from=input('','date'),to=input('','date'),out=el('div');
  const direction=select([['','Tümü'],['in','Giriş'],['out','Çıkış']]);
  const data=await q(cashSql+'ORDER BY c.date DESC,c.id DESC');
  const index=data.map(t=>[t,norm([t.who,t.box,t.description,t.amount,t.sc_ref,t.category].join(' '))]);
  let limit=60;
  function render(){
    const s=norm(term.value),rows=index.filter(([t,str])=>str.includes(s)&&(!direction.value||t.direction===direction.value)&&(!from.value||t.date>=from.value)&&(!to.value||t.date<=to.value));
    out.replaceChildren(el('p',rows.length+' hareket'),...rows.slice(0,limit).map(([t])=>row(t.date,t.who||t.box,t.description||'',btn((t.direction==='in'?'+':'−')+money(t),()=>menu(t.id)))));
    if(rows.length>limit)out.append(btn('Devamı',()=>{limit+=60;render()}));
  }
  d.append(row(term,direction,from,to),out);for(const e of [term,from,to,direction])e.oninput=render;render();term.focus();
}
const css=el('style',`
.money-hidden #officeBar,.money-hidden dialog.of{display:none!important}
.stack>.btn.cash-transfer-compact{align-self:flex-start;justify-self:start;display:inline-flex;align-items:center;gap:6px;width:fit-content;max-width:100%;min-height:32px;padding:4px 10px;font-size:13px;font-weight:500}
.stack>.btn.cash-transfer-compact{
  border:1px solid rgba(64,156,246,.56);
  background-color:rgba(51,143,239,.10);
  box-shadow:0 0 7px rgba(39,142,245,.22);
}
.stack>.btn.cash-transfer-compact>svg{color:#3897e7}
.stack>.btn.cash-transfer-compact:focus-visible{outline:2px solid #3897e7;outline-offset:2px}
@media(pointer:coarse){.stack>.btn.cash-transfer-compact{min-height:40px}}
.of,.of-bar{color:var(--text,#e5ecfa);font:inherit;line-height:1.45}
.of{box-sizing:border-box;max-width:min(96vw,900px);width:900px;max-height:86vh;padding:18px;background:var(--panel,#0d1728);border:1px solid #426383;border-radius:18px;margin:auto;overflow:auto;overflow-wrap:anywhere}
.of::backdrop{background:#020814aa}.of h3{margin:0;flex:1}.of.mini{width:340px}.of.mini>button{width:100%;margin-top:5px;text-align:start}
.of-row:not([hidden]){display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}
.of label{display:grid;gap:3px;flex:1;min-width:115px;font-size:13px}
.of button,.of-bar button,.of input,.of select{font:inherit;cursor:pointer;color:inherit;padding:8px 11px;background:transparent;border:1px solid #7285a459;border-radius:9px;min-height:36px;max-width:100%}
.of input[type=checkbox]:not([hidden]){width:auto;flex:none;min-height:auto}
.of input,.of select{cursor:text;min-width:0;flex:1;width:100%}.of option{background:#101a2b;color:white}
.of button:hover,.of-bar button:hover{background:#0d9eca2b;border-color:#1ab6de}.of button:focus-visible{outline:2px solid #38bdf8}
.of-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(225px,100%),1fr));gap:8px}.of-grid button:first-child{flex:1}
.of-block{padding:12px;border-radius:12px;background:#7188a510;border:1px solid #738dbb40;margin:6px 0;min-width:0}
.of-block>strong{display:block;color:#159bc2;font-size:13px;margin-bottom:4px}
.of pre{white-space:pre-wrap;font:inherit}.of-scroll{overflow:auto}.of td,.of th{padding:6px;text-align:start;max-width:350px;white-space:normal}.of summary{padding:10px;cursor:pointer}
.of-compact main.content td,.of-compact main.content th{padding-block:4px!important}
.of-cols tr{display:flex}.of-cols tr>:is(td,th){order:var(--order);flex:var(--size);min-width:0;overflow:auto}.of-cols tr>.of-hide{display:none!important}
.of-bar{margin:0 0 12px}.of-bar small{opacity:.78}.of-bar button{font-size:13px}
@media(max-width:550px){.of{padding:12px}.of button{min-height:42px}.of-grid{gap:2px}.of .of-row{gap:5px}.of-bar .of-grid{grid-template-columns:1fr}}
`);
document.head.append(css);
function refresh(){
  const main=document.querySelector('main.content');
  if(!main||!F()?.db)return;
  document.querySelector('#officeBar')?.remove();
  const bar=Object.assign(el('div'),{id:'officeBar',className:'of-bar'}),status=el('small');
  const local=el('small',localStorage.ofLan||'');
  local.id='officeLan';
  const top=row(btn('İşlem merkezi',center),status,local);
  if(page()==='/cash')top.append(btn('Kasaları sabitle',pinAccounts));
  if(page().includes('/settings'))top.append(btn('Sistem Sağlığı',health));
  if(page().includes('/invoices'))top.append(btn('Teklif ve siparişler',orders));
  bar.append(top);main.prepend(bar);
  async function sync(){
    if(!bar.isConnected)return;
    try{
      const s=unwrap(await F().sync.status()),n=(s.pending||0)+(s.filesPending||0);
      status.textContent='Bulut · '+(s.error?'Hata':s.phase==='syncing'?'Eşitleniyor':!s.connected?'Çevrimdışı':n?'Bekliyor':s.lastSync?'Eşitlendi':'Bağlı')+(n?' · '+n+' bekliyor':'')+(s.lastSync?' · Son başarılı '+new Date(s.lastSync).toLocaleString('tr-TR'):'');
    }catch{status.textContent='Bulut durumu alınamadı'}
  }
  sync();clearInterval(refresh.timer);refresh.timer=setInterval(sync,30000);
  optional('SELECT count(*) n FROM local_lan_conflicts').then(data=>{
    if(data[0]?.n)top.append(btn('Çakışma arşivi · '+data[0].n,conflicts));
  });
  if(page()==='/'&&!privateMode()){
    const grid=el('div');grid.className='of-grid';bar.append(grid);
    top.append(btn('Kartlar',arrange));
    for(const item of layout().filter(i=>!i.hidden)){
      const box=block(item.title,'…');if(item.wide)box.style.gridColumn='1 / -1';grid.append(box);
      value(item.title).then(v=>box.lastChild.replaceWith(v)).catch(()=>box.lastChild.replaceWith('Veri alınamadı'));
    }
  }
  main.querySelectorAll('table').forEach(styleTable);
  positionPinnedAccounts();
}
function init(){
  if(!F()?.db||!document.querySelector('main.content'))return setTimeout(init,400);
  document.body.classList.toggle('of-compact',localStorage.ofCompact==='1');
  get('templates',{}).then(x=>templates=x);
  const lanResult=(usb,pending)=>{
    const text=(usb?'USB':'Yerel ağ')+' · '+new Date().toLocaleString('tr-TR')+(pending?' · '+pending+' ek bekliyor':'');
    localStorage.ofLan=text;
    const indicator=document.querySelector('#officeLan');if(indicator)indicator.textContent=text;
  };
  window.addEventListener('office-lan-result',e=>lanResult(e.detail.usb,e.detail.pending));
  F().lan?.onDone?.(r=>lanResult(false,r?.rep?.filesPending));
  let hidden=privateMode();
  new MutationObserver(()=>{
    if(hidden===privateMode())return;
    hidden=privateMode();if(hidden)clean();refresh();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  document.addEventListener('keydown',e=>{if(e.altKey&&['KeyM','KeyH'].includes(e.code)){e.preventDefault();safe(e.code==='KeyM'?center:transactions)()}});
  const target=e=>e.target.closest?.('[data-falcon-tx],[data-falcon-cash]');
  let timer,x,y;
  const stop=()=>clearTimeout(timer);
  function show(t){stop();safe(()=>menu(Number(t.dataset.falconTx||t.dataset.falconCash)))()}
  document.addEventListener('contextmenu',e=>{const t=target(e);if(!privateMode()&&t&&!e.target.closest('input,textarea,button,a')){e.preventDefault();e.stopPropagation();show(t)}},true);
  document.addEventListener('pointerdown',e=>{
    stop();const t=target(e);
    if(privateMode()||!t||e.pointerType!=='touch'||e.target.closest('button,input,textarea,a'))return;
    e.stopPropagation();x=e.clientX;y=e.clientY;timer=setTimeout(()=>show(t),520);
  },true);
  document.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>10)stop()},true);
  for(const k of ['pointerup','pointercancel','scroll'])document.addEventListener(k,stop,true);
  refresh();
  let update;
  const later=()=>{clearTimeout(update);update=setTimeout(refresh,750)};
  F().sync?.onChanged?.(later);
  window.addEventListener('focus',later);
  let wait;
  new MutationObserver(ms=>{
    if(ms.some(m=>m.attributeName==='data-office-route')){refresh();return}
    if(!ms.some(m=>m.target.closest?.('main.content')&&!m.target.closest?.('#officeBar')))return;
    clearTimeout(wait);wait=setTimeout(()=>{
      if(!document.querySelector('#officeBar'))refresh();
      else {document.querySelectorAll('main.content table').forEach(styleTable);positionPinnedAccounts();}
    },180);
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-office-route']});
}
window.FalconDesk={answer,reviewTransfer,duplicate:async tx=>{
  const found=await q('SELECT id FROM cash_transactions WHERE account_id=? AND date=? AND direction=? AND amount=? AND info_only=? LIMIT 1',[Number(tx.account_id),tx.date,tx.direction,Number(tx.amount),tx.add_to_cash===false?1:0]);
  return found.length>0&&!confirm('Aynı kasada bu tarih, yön ve tutarda bir hareket var (#'+found[0].id+'). Ayrı bir hareket olarak kaydedilsin mi?');
},template:name=>templates[norm(name)],converted:async(key,id)=>{
  if(!/^order_\d+$/.test(key)||!id)return;
  const o=await get(key,null);if(o&&!o.invoice)await put(key,{...o,invoice:id});
}};
window.addEventListener('DOMContentLoaded',init);
})();
