"""Patch the two minified renderers from the same source; fail on unknown layouts."""
import re
import sys
from pathlib import Path


def once(s, before, after):
    if s.count(before) != 1:
        raise ValueError(before)
    return s.replace(before, after, 1)


def place_cash_transfer(s):
    """Place one compact transfer action between the account cards and the filters."""
    if 'cash-transfer-compact' in s:
        return s
    button = re.search(r'\(0,\w+\.jsxs\)\(`button`,\{(?:type:`button`,)?className:`btn(?: primary cash-transfer-primary)?`,onClick:\(\)=>\w+\(!0\),children:\[\(0,\w+\.jsx\)\(\w+,\{size:(?:16|21)\}\),` `,\w+\(`cash\.transfer`\)\]\}\)', s)
    toolbar = re.search(r'\(0,\w+\.jsx\)\(\w+,\{editable:!0\}\),(?=\(0,\w+\.jsxs\)\(`div`,\{className:`toolbar falcon-cash-toolbar`)', s)
    if not button or not toolbar:
        raise ValueError('Cash transfer action or account cards missing')
    action = re.sub(r'(?:type:`button`,)?className:`btn(?: primary cash-transfer-primary)?`', 'type:`button`,className:`btn small cash-transfer-compact`', button[0]).replace('size:21', 'size:16')
    return once(once(s, button[0] + ',', ''), toolbar[0], toolbar[0] + action + ',')


def patch_cash_review(s):
    if 'FalconDesk?.reviewTransfer' in s:
        return s.replace("FalconDesk.reviewTransfer(transfer)))return false;","FalconDesk.reviewTransfer(transfer)))throw new Error('TRANSFER_CANCELLED');")
    submit = re.search(r'onSubmit:\(\)=>(FalconTrSave\((\w+)\)\|\|)(\w+)\(`transfer`,(\{\.\.\.[^{}]+\})\)', s)
    if not submit:
        raise ValueError('Transfer submit handler missing')
    prefix, form, run, payload = submit.groups()
    review = ('onSubmit:async()=>{const transfer='+payload+';'
              'if(window.FalconDesk?.reviewTransfer&&!(await window.FalconDesk.reviewTransfer(transfer)))throw new Error('TRANSFER_CANCELLED');'
              +prefix+run+'(`transfer`,transfer)}')
    s=once(s,submit[0],review)
    card=re.search(r'\.\.\.falconGo\((\w+)\.id\),className:`card cash-card',s)
    if not card:
        raise ValueError('Cash account card missing')
    return once(s,card[0],"'data-office-account':"+card[1]+".id,"+card[0])


def patch_ui(s):
    s=patch_cash_review(place_cash_transfer(s))
    if 'data-office-route' not in s:
        shell=s.index('className:`shell${')
        route=re.search(r'pathname:(\w+)\}=\w+\(\),(\w+)=',s[s.rfind('function ',0,shell):shell])
        s=once(s,'(`main`,{className:`content`,children:[',"(`main`,{className:`content`,'data-office-route':"+route[1]+",children:[")
        s=once(s,'FalconE(FalconMovementHost,{})','FalconE(FalconMovementHost,{navigate:'+route[2]+'})') if 'function FalconMovementHost(' in s else s
        if 'function FalconMovementHost(' in s:
            s=once(s,'function FalconMovementHost(){','function FalconMovementHost({navigate}){window.officeNavigate=navigate;')
    if 'window.FalconAskLocal' not in s:
        ask='FA.local=async function(text,ctx,range,tr){'
        assert ask in s
        s=s.replace(ask,ask+'if(window.FalconAskLocal){try{var answerLocal=await window.FalconAskLocal(text,ctx,range);if(answerLocal)return answerLocal}catch(e){}}',1)
    if 'FalconDesk?.duplicate' not in s:
        m=re.search(r'await FX.checkSave\(Object.assign\(\{\},(\w+),\{account_id:Number\(\w+\.account_id\)\}\),e,\w+\),',s)
        s=once(s,m[0],m[0]+"!e.id && await window.FalconDesk?.duplicate("+m[1]+") ? false : ")
    if 'data-falcon-cash' not in s:
        menu=re.search(r'\.\.\.FalconCashEditMenu\(\(\)=>\w+\(t\)\)',s)[0]
        s=once(s,menu,"'data-falcon-cash':t.id,"+menu)
    if 'function FalconMovementHost(' in s:
        return s
    cash = re.search(r'function (\w+)\(\{tx:e,onClose:t,cashOnly:', s)[1]
    debt = re.search(r'function (\w+)\(\{debt:e,onClose:t\}\)\{.{0,120}debtToast', s)[1]
    react = re.search(r'falconPE=FalconPendEdit\((\w+),', s)[1]
    host = """function FalconMovementHost(){
  const [item,show]=REACT.useState(null);
  REACT.useEffect(()=>{
    let active=true,seq=0;
    async function edit(event){
      event.preventDefault();
      const {id,kind}=event.detail,token=++seq;
      try{
        const result=kind==='debt'
          ? await window.falcon.db.get('SELECT d.*,p.name AS person_name FROM debts d JOIN people p ON p.id=d.person_id WHERE d.id=?',[id])
          : await FalconTxRow(id);
        const row=result&&result.ok!==undefined?result.data:result;
        if(!active||seq!==token)return;
        if(!row||Number(row.id)!==Number(id))throw Error();
        show({kind,row,after:event.detail.after});
      }catch(err){
        if(active&&seq===token)window.alert(({ar:'تعذر فتح السجل',en:'Could not open record'})[document.documentElement.lang]||'Kayıt açılamadı. Listeyi yenileyip tekrar deneyin.');
      }
    }
    window.addEventListener('falcon-open-movement',edit);
    return ()=>{active=false;window.removeEventListener('falcon-open-movement',edit)};
  },[]);
  if(!item)return null;
  const close=()=>{show(null);if(item.after)item.after()};
  return item.kind==='debt'?FalconE(DEBT,{key:'debt'+item.row.id,debt:item.row,onClose:close}):FalconE(CASH,{key:'cash'+item.row.id,tx:item.row,onClose:close});
}
function FalconMovementNotice(tx){
 const lang=(document.documentElement.lang||'tr').slice(0,2);
 const labels=tx.related_type==='transfer'
 ? {tr:'Aynı tutarlı ve aynı para birimindeki transferin iki tarafı birlikte güncellenir. Döviz aktarımında karşı tutarı diğer satırdan düzenleyin.',en:'Equal transfers in one currency update both sides. Edit the other row separately for currency exchanges.',ar:'يتم تعديل طرفي التحويل المتساويين بنفس العملة معاً. عدّل الطرف الآخر بشكل مستقل عند الصرف.'}
 : {tr:'Tutar ve tarih bağlı kayıtta da güncellenir. İşlem yönü ve kategori kaynağa bağlıdır.',en:'Amount and date also update the linked record. Direction and category follow the source.',ar:'سيتم تحديث المبلغ والتاريخ في السجل المرتبط أيضاً. يحدد المصدر الاتجاه والفئة.'};
 return labels[lang]||labels.tr
}
""".replace('REACT',react).replace('DEBT',debt).replace('CASH',cash)
    s=once(s,'function FalconFinanceLabel()',host+'function FalconFinanceLabel()')
    s=once(s,'(`main`,{className:`content`,children:[','(`main`,{className:`content`,children:[FalconE(FalconMovementHost,{}),')
    s=once(s,'window.__falconEditTx=id;window.__falconEditBack=!0;',"""if(window.dispatchEvent&&!window.dispatchEvent(new CustomEvent('falcon-open-movement',{cancelable:true,detail:{id,kind:'cash'}})))return;
window.__falconEditTx=id;window.__falconEditBack=!0;""")
    s=once(s,'if(st.done&&Date.now()-st.done<800)return;st.done=Date.now();','if(st.id===id&&st.done&&Date.now()-st.done<500)return;st.id=id;st.done=Date.now();')
    s=once(s,'window.__falconPendingDebt=id;',"""if(!window.dispatchEvent(new CustomEvent('falcon-open-movement',{cancelable:true,detail:{id,kind:'debt'}})))return;
window.__falconPendingDebt=id;""")
    s=once(s,"return {onContextMenu:function(event){\nif(event.target.closest(", """let timer,x,y;
const stop=()=>{clearTimeout(timer);timer=null};
return {onPointerDown(ev){
 if(ev.pointerType!=='touch'||ev.target.closest('button,input,a,select,textarea'))return;
 stop();x=ev.clientX;y=ev.clientY;timer=setTimeout(()=>{stop();open()},550)
},onPointerMove(ev){if(Math.hypot(ev.clientX-x,ev.clientY-y)>10)stop()},onPointerCancel:stop,onPointerUp:stop,onPointerLeave:stop,
onContextMenu:function(event){
stop();if(event.target.closest(""")
    s=once(s,'event.preventDefault();open()','event.preventDefault();event.stopPropagation();open()')
    first=s.index('function '+cash+'({tx:e,')
    end=s.index('}function ',first)
    form=s[first:end]
    lock=re.search(r',(\w+)=!!e.related_type,',form)[1]
    for field in ['amount','date']:
        form=once(form,'(`'+field+'`),disabled:'+lock+',','(`'+field+'`),')
    form,n=re.subn(r'disabled:'+lock+r',children:(\w+)\.map\(e=>\(0,(\w+)\.jsxs\)\(`option`',r'children:\1.filter(acc=>!'+lock+r'||acc.currency_code===e.currency_code).map(e=>(0,\2.jsxs)(`option`',form,count=1)
    assert n==1
    form,n=re.subn(r'children:\w+\(`cash.linkedNotice`\)','children:FalconMovementNotice(e)',form)
    assert n==1
    s=s[:first]+form+s[end:]
    # Use only the cash foreign key. A gift, share or material id is not a transaction id.
    for marker,count in [('SELECT sh.*, s.date',2),('SELECT sh.*, p.name AS person_name',1),
                         ('SELECT mv.*, p.name AS person_name',1)]:
        a=s.index(marker)
        b=s.index('}function ',a)
        section,n=re.subn(r'\.map\((\w+)=>\(0,\w+\.jsxs\)\(`tr`,\{children:',r'.map(\1=>FalconFinanceRow(`tr`,{...FalconLinkedPress(\1),children:',s[a:b])
        assert n==count,(marker,n)
        s=s[:a]+section+s[b:]
    s=once(s,'function FalconFinanceLabel()', '''function FalconLinkedPress(row){return row.cash_transaction_id?FalconTxPress(row.cash_transaction_id):{}}
function FalconFinanceLabel()''')
    s=once(s,'className:`net-pay-row small`,children:[','className:`net-pay-row small`,...FalconLinkedPress(e),children:[e.cash_transaction_id?FalconFinancePencil(FalconLinkedPress(e).onContextMenu):null,')
    s=once(s,'key:px.id,className:`net-pay-row rec-pay-row','key:px.id,...FalconCashEditMenu(()=>onEditPay(px)),className:`net-pay-row rec-pay-row')
    s=once(s,'SELECT x.id, x.date, x.quantity, x.unit_price, x.currency_code, x.note, pr.name AS product_name, pr.note AS brand','SELECT x.id, x.cash_transaction_id, x.date, x.quantity, x.unit_price, x.currency_code, x.note, pr.name AS product_name, pr.note AS brand')
    a=s.index('FROM material_movements x JOIN')
    b=s.index('}function ',a)
    section=s[a:b]
    def material(match):
        name=match[1]
        if 'material' not in match[2]:
            return match[0]
        return '.map('+name+'=>FalconFinanceRow(`tr`,{...('+name+'.kind===`material`?FalconLinkedPress('+name+'):{}),children:'+match[2]
    section=re.sub(r'\.map\((\w+)=>\(0,\w+\.jsxs\)\(`tr`,\{children:(.{0,2300}?)(?=\},\1.id\)|\},`|\},\1.kind)',material,section)
    s=s[:a]+section+s[b:]
    s=once(s,'o.onClose();if(location.hash===`#/cash`)', '''o.onClose();if(!window.dispatchEvent(new CustomEvent('falcon-open-movement',{cancelable:true,detail:{id:it.cashId,kind:'cash'}})))return;
if(location.hash===`#/cash`)''')
    if 'FalconE(FalconMovementHost,{})' in s:
        s=once(s,'FalconE(FalconMovementHost,{})','FalconE(FalconMovementHost,{navigate:'+route[2]+'})')
        s=once(s,'function FalconMovementHost(){','function FalconMovementHost({navigate}){window.officeNavigate=navigate;')
    return s


if __name__ == '__main__':
    for file in sys.argv[1:]:
        p=Path(file)
        text=p.read_text(encoding='utf8')
        if 'function saveCashTxCore(' in text:
            desktop=Path('electron/services.js').read_text(encoding='utf8')
            a='  function editInvoiceOnlyPayment('
            b='  function deleteCashTx('
            if 'addInvoicePayment, editInvoiceOnlyPayment,' not in text:
                text=once(text,'addInvoicePayment, invoiceMatchesForTx,','addInvoicePayment, editInvoiceOnlyPayment, invoiceMatchesForTx,')
            text=text[:text.index(a if a in text else '  function saveCashTxCore(')]+desktop[desktop.index(a):desktop.index(b)]+text[text.index(b):]
            start = '  function financeTransferPreview('
            target = start if start in text else '  function transfer('
            # Copy the transfer and preview without replacing the neighbouring account helpers.
            transfer_end = '    return { id: outId };\n  }'
            first = text.index(target)
            last = text.index(transfer_end, first) + len(transfer_end)
            newer = desktop.index(start)
            newer_end = desktop.index(transfer_end, newer) + len(transfer_end)
            text = text[:first] + desktop[newer:newer_end] + text[last:]
            if 'const reads = { financeTransferPreview,' not in text:
                text = once(text, 'const reads = {', 'const reads = { financeTransferPreview,')
            if 'function startAudit()' in text and 'financeResolveConflict,' not in text:
                text=once(text,'financeSplit, financePeople,','financeSplit, financePeople, financeResolveConflict,')
            if 'function startAudit()' in text:
                begin='  // Device-local audit'
                text=text[:text.index(begin)]+desktop[desktop.index(begin):desktop.index('  const writes = {',desktop.index(begin))]+text[text.index('  const writes = {',text.index(begin)):]
            else:
                block=desktop[desktop.index('  // Device-local audit'):desktop.index('    savePerson, deletePerson, mergePeople, togglePersonContact,',desktop.index('  // Device-local audit'))]
                text=once(text,'  const writes = {',block.rstrip())
                text=once(text,'    const fn = writes[name];',desktop[desktop.index('    const action = writes[name];'):desktop.index('    if (!fn) throw',desktop.index('    const action = writes[name];'))].rstrip())
        else:
            text=patch_ui(text)
        p.write_bytes(text.encode())
