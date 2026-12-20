"""Share dated payments and assistant routing with the Android bundle."""
import re
import sys
from pathlib import Path


def once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Expected a single anchor: ' + old[:100])
    return source.replace(old, new, 1)


def block(source, a, b):
    pos = source.index(a)
    return source[pos:source.index(b, pos + len(a))]


def services(source):
    if 'invoice-payment-exchange-rates' in source:
        return source
    desktop = Path('electron/services.js').read_text(encoding='utf-8')
    for a, b, start in (
        ('  function invoicePay(', '  function saveInvoice(', '  function invoicePaymentQuote('),
        ('  function addInvoicePayment(', '  // falcon-188-eslestir:', None),
        ('  function invTxLinked(', '  function invoiceMatchesForTx(', None),
        ('  function linkInvoicePayment(', '  function deleteInvoicePayment(', None),
        ('        for (const lp of invTxLinked(id)) {', '      removeReceiptRows(removeReceiptIds);', None),
    ):
        source = once(source, block(source, a, b), block(desktop, start or a, b))
    schema = Path('electron/schema.js').read_text(encoding='utf-8')
    anchor = schema.index("name: 'invoice-payment-exchange-rates'")
    migration = schema[schema.rindex('migrations.push({', 0, anchor):schema.index('\n});', anchor) + 4].strip()
    note = source.index("name: 'note-attachments'")
    end = source.index('\n});', note) + len('\n});')
    return source[:end] + '\n\n' + migration + source[end:]


def interface(source):
    if 'function FalconRatesPage()' in source:
        return source
    view = re.search(r'function FalconInvoicesPage\(\)\{[^\n]+', source)
    if not view:
        raise ValueError('Invoice route missing')
    rates = view[0].replace('FalconInvoicesPage', 'FalconRatesPage').replace('FalconFatura.mount(', 'FalconFatura.mountRates(')
    rates = rates.replace('if(window.FalconFatura&&rf.current)', 'if(window.FalconFatura?.mountRates&&rf.current)')
    source = once(source, view[0], view[0] + '\n' + rates)
    tick = chr(96)
    source = once(source, f'key:{tick}groupSystem{tick},items:[',
                  f'key:{tick}groupSystem{tick},items:[{{id:{tick}marketRates{tick},path:{tick}/market-rates{tick},icon:FalconInvoiceIcon}},')
    source = once(source, 'notes:FalconNotesPage,invoices:FalconInvoicesPage,',
                  'notes:FalconNotesPage,invoices:FalconInvoicesPage,marketRates:FalconRatesPage,')
    source = once(source, f'notes:{tick}/notes{tick},products:', f'notes:{tick}/notes{tick},marketRates:{tick}/market-rates{tick},products:')
    translations = list(re.finditer(r'(\w+)\.nav\.invoices=' + tick + '[^' + tick + ']+' + tick + ',', source))
    if len(translations) != 3:
        raise ValueError('Invoice language anchors missing')
    for m, (title, subtitle) in reversed(list(zip(translations, [
        ('Kur', 'Suriye piyasası · kur ajandası ve para birimi hesaplayıcısı'),
        ('Rates', 'Syrian market · rate journal and currency converter'),
        ('أسعار الصرف', 'السوق السورية · سجل الأسعار وتحويل العملات'),
    ]))):
        source = source[:m.start()] + f'{m[1]}.nav.marketRates={tick}{title}{tick},{m[1]}.pages.marketRates={tick}{subtitle}{tick},' + source[m.start():]
    source = once(source, 'FA.http=async function(url,body,key){', 'FA.http=async function(url,body,key,ms=90000){')
    source = once(source, 'request({url:url,body:body,key:key});if(r&&r.status===0)', 'request({url:url,body:body,key:key,timeout:ms});if(r&&r.status===0)')
    source = once(source, 'tm=setTimeout(function(){ctrl.abort()},90000);', 'tm=setTimeout(function(){ctrl.abort()},ms);')
    source = once(source, 'FA.ai=async function(text,history,ctx,key,lang,model){', 'FA.ai=async function(text,history,ctx,key,lang,model,deadline=Infinity){')
    source = once(source, 'var r,more=mi<models.length-1;', 'var r,more=mi<models.length-1,left=deadline-Date.now();if(left<1000)throw new Error("timeout");')
    source = once(source, 'contents:conv,tools:FA.TOOLS},key)', 'contents:conv,tools:FA.TOOLS},key,Math.min(12000,left))')
    source = once(source, 'for(var ci=0;ci<calls.length;ci++){var fc=', 'for(var ci=0;ci<calls.length;ci++){if(Date.now()>=deadline)throw new Error("timeout");var fc=')
    source = once(source, '    try{let ctx=await FA.ctx(catLabel),range=from||to?{from:from,to:to||ctx.today}:null,ans=null,note=null;',
                  '    try{let converted=await window.FalconFatura?.answerExchangeQuestion?.(text,null,from||to?{from:from,to:to}:null);'
                  'if(converted){setMsgs(m=>m.concat([{role:"model",text:converted.text,mode:"local"}]));return}'
                  'let ctx=await FA.ctx(catLabel),range=from||to?{from:from,to:to||ctx.today}:null,ans=null,note=null;')
    source = once(source, 'let r=await FA.ai(qq,hist,ctx,cfg.key,lang,cfg.model||null);',
                  'let timer,r=await Promise.race([FA.ai(qq,hist,ctx,cfg.key,lang,cfg.model||null,Date.now()+18000),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("timeout")),18000)})]).finally(()=>clearTimeout(timer));')
    source = once(source, "let r=await FA.local(text,ctx,range,tr);ans={text:r.text,chart:r.chart||null,mode:`local`,note:note||(cfg&&!cfg.key?tr(`assist.noKeyNote`):null)}", "let r=await FA.local(text,ctx,range,tr);let llm=r.text===tr(`assist.notUnderstood`)?await window.falcon?.ai?.assistantLocal?.({question:text,language:lang}).catch(()=>null):null;ans={text:llm?.text||r.text,chart:r.chart||null,mode:`local`,note:llm?\"LM Studio · \"+llm.model:note||(cfg&&!cfg.key?tr(`assist.noKeyNote`):null)}")
    return source


def market(source):
    """Match the Android archive implementation to the Windows rate provider."""
    reference = (Path(__file__).resolve().parents[1] / 'electron' / 'rates.js').read_text(encoding='utf-8')
    old = block(source, 'const SOURCES = [', '// v1.12:')
    source = once(source, old, block(reference, 'const SOURCES = [', '// v1.12:'))
    if 'fetchOnline:J(async()=>{' in source:
        source = once(source, 'fetchOnline:J(async()=>{', 'fetchOnline:J(async(date)=>{')
        source = once(source, '{prevSyp:i});return t.call(', '{prevSyp:i,date});if(date!=null)return{rates:a,source:s,date};return t.call(')
    elif 'if(date!=null)return{rates:a,source:s,date};' not in source:
        raise ValueError('Android historical rate handler missing')
    return source



def receipt_service(source):
    if 'invoice-shamcash-receipt' in source:
        return source
    desktop = Path('electron/services.js').read_text(encoding='utf-8')
    for start, end in (
        ('  function invoicePay(', '  function saveInvoice('),
        ('  function addInvoicePayment(', '  // falcon-188-eslestir:'),
        ('  function linkInvoicePayment(', '  function deleteInvoicePayment('),
    ):
        source = once(source, block(source, start, end), block(desktop, start, end))
    schema = Path('electron/schema.js').read_text(encoding='utf-8')
    name = schema.index("name: 'invoice-shamcash-receipt'")
    migration = schema[schema.rindex('migrations.push({', 0, name):schema.index('\n});', name) + 4]
    index = source.index("name: 'invoice-payment-exchange-rates'")
    end = source.index('\n});', index) + len('\n});')
    return source[:end] + '\n\n' + migration + source[end:]


def receipt_ui(source):
    if 'FalconFatura?.pickAssistantReceipt' in source:
        return source
    anchor = 'FalconMicBtn,{onText:t=>ask(t),disabled:busy}),'
    labels = '{tr:"Sham Cash dekontu seç",en:"Choose a Sham Cash receipt",ar:"اختر إيصال شام كاش"}'
    button = ('(0,R.jsx)("button",{type:"button",className:"btn small",title:(' + labels + ')[lang],'
              '"aria-label":(' + labels + ')[lang],text:"",onClick:()=>window.FalconFatura?.pickAssistantReceipt?.(),children:"📎"}),')
    # JSX runtime name differs between desktop and phone.
    runtime = re.search(r'\(0,(\w+)\.jsx\)\(FalconMicBtn,\{onText:t=>ask\(t\),disabled:busy\}\)', source)
    if not runtime:
        raise ValueError('Assistant attachment anchor missing')
    return once(source, anchor, anchor + button.replace('(0,R.jsx)', '(0,' + runtime[1] + '.jsx)').replace('text:"",', ''))


def target_service(source):
    if 'const targetRounding = Number(meta?.target_rounding' in source:
        return source
    desktop = Path('electron/services.js').read_text(encoding='utf-8')
    start, end = '  function saveInvoice(', '  function addInvoicePayment('
    return once(source, block(source, start, end), block(desktop, start, end))


modes = {'service': services, 'ui': interface, 'receipt-service': receipt_service, 'receipt-ui': receipt_ui,
         'target-service': target_service}
mode = sys.argv[1]
task = modes.get(mode, market)
for file in map(Path, sys.argv[2:] if mode in modes else sys.argv[1:]):
    current = file.read_text(encoding='utf-8')
    result = task(current)
    if result != current:
        file.write_text(result, encoding='utf-8', newline='\n')
