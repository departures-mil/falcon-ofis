#!/usr/bin/env python3
# v1.81.0: kasa kartındaki ✏️ → kalibrasyon penceresi (masaüstü index-*.js + telefon main-*.js).
#   python3 araclar/patch-ui-181.py <paket.js>
# - Kalem ipucu: «Kalibrasyon: uygulamalarda ve gerçek kasalarda görünen miktarın aynı olması için» (tr/en/ar).
# - Pencere: ad + «Gerçek kasadaki tutar» (her açılışta BOŞ, yer tutucu 0). Programdaki bakiye ve fark canlı gösterilir.
#   Kaydet → saveAccount { id, name, actual, description } (sunucu farkı giriş / çıkış hareketi olarak yazar).
# - «Açılış bakiyesi» alanı ve «Programa başlamadan önce kasada bulunan para» yazısı yok.
import re, sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-181-kalibrasyon' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)

# 1) çeviriler (tr / en / ar): openingBalance / openingHint yerine kalibrasyon anahtarları
TR = {
    'calibTitle': 'Kasayı düzenle · Kalibrasyon',
    'calibTip': 'Kalibrasyon: uygulamalarda ve gerçek kasalarda görünen miktarın aynı olması için',
    'calibInfo': 'Uygulamalarda ve gerçek kasalarda görünen miktarın aynı olması için kalibrasyon.',
    'calibActual': 'Gerçek kasadaki tutar',
    'calibHint': 'Gerçek kasada gördüğün tutarı yaz. Program farkı kendisi hesaplar ve giriş / çıkış olarak işler. Boş bırakırsan bakiye değişmez.',
    'calibNow': 'Programdaki bakiye',
    'calibIn': 'fark giriş olarak işlenecek',
    'calibOut': 'fark çıkış olarak işlenecek',
    'calibSame': 'Fark yok — bakiye zaten aynı',
    'calibDesc': 'Kalibrasyon',
    'calibDone': 'Kasa gerçek tutara eşitlendi',
}
EN = {
    'calibTitle': 'Edit cash box · Calibration',
    'calibTip': 'Calibration: keeps the amount shown in the apps equal to the real cash box',
    'calibInfo': 'Calibration so that the amount shown in the apps matches the amount in the real cash boxes.',
    'calibActual': 'Actual amount in the cash box',
    'calibHint': 'Enter the amount you see in the real cash box. The program calculates the difference and records it as money in / out. Leave empty to keep the balance.',
    'calibNow': 'Balance in the program',
    'calibIn': 'the difference will be recorded as money in',
    'calibOut': 'the difference will be recorded as money out',
    'calibSame': 'No difference — the balance already matches',
    'calibDesc': 'Calibration',
    'calibDone': 'Cash box matched to the actual amount',
}
AR = {
    'calibTitle': 'تعديل الصندوق · معايرة',
    'calibTip': 'معايرة: لكي يتطابق المبلغ الظاهر في التطبيقات مع المبلغ الفعلي في الصندوق',
    'calibInfo': 'معايرة لكي يتطابق المبلغ الظاهر في التطبيقات مع المبلغ الموجود فعلياً في الصناديق.',
    'calibActual': 'المبلغ الفعلي في الصندوق',
    'calibHint': 'اكتب المبلغ الذي تراه في الصندوق الفعلي. يحسب البرنامج الفرق تلقائياً ويسجّله كإيداع أو سحب. إذا تركته فارغاً لا يتغيّر الرصيد.',
    'calibNow': 'الرصيد في البرنامج',
    'calibIn': 'سيُسجَّل الفرق كإيداع',
    'calibOut': 'سيُسجَّل الفرق كسحب',
    'calibSame': 'لا يوجد فرق — الرصيد مطابق',
    'calibDesc': 'معايرة',
    'calibDone': 'تمت مطابقة الصندوق مع المبلغ الفعلي',
}
LANGS = {'Açılış bakiyesi': TR, 'Opening balance': EN, 'الرصيد الافتتاحي': AR}
n = 0
def tr_sub(m):
    global n
    d = LANGS.get(m.group(1))
    if d is None:
        return m.group(0)
    n += 1
    return ','.join('%s:`%s`' % (k, v) for k, v in d.items())
s = re.sub(r'openingBalance:`([^`]*)`,openingHint:`[^`]*`', tr_sub, s)
if n != 3:
    sys.exit('çeviriler bulunamadı (%d/3): %s' % (n, p))

# 2) kalem düğmesinin ipucu
s2, k = re.subn(r'title:([A-Za-z_$]+)\(`cash\.editAccount`\),onClick:\(\)=>', r'title:\1(`cash.calibTip`),onClick:()=>', s)
if k != 1:
    sys.exit('kalem düğmesi bulunamadı (%d): %s' % (k, p))
s = s2

# 3) pencere bileşeni
m = re.search(r'function ([A-Za-z_$]+)\(\{account:e,onClose:t\}\)\{let\{t:n\}=([A-Za-z_$]+)\(\),\{run:r\}=([A-Za-z_$]+)\(\),\[i,a\]=\(0,([A-Za-z_$]+)\.useState\)\(\{name:e\.name,opening_balance:e\.opening_balance\}\);return\(0,([A-Za-z_$]+)\.jsxs\)\(([A-Za-z_$]+),\{title:n\(`cash\.editAccount`\),onClose:t,onSubmit:\(\)=>r\(`saveAccount`,\{id:e\.id,\.\.\.i\}\),children:\[\(0,\5\.jsx\)\(([A-Za-z_$]+),', s)
if not m:
    sys.exit('kasa düzenleme penceresi bulunamadı: ' + p)
end = s.index('var FALCON_WALLET_KINDS', m.start())
FN, TH, RH, RE, JX, MD, FD = m.groups()
comp = (
 'function FN({account:e,onClose:t}){/* falcon-181-kalibrasyon */let{t:n}=TH(),{run:r}=RH(),[i,a]=(0,RE.useState)({name:e.name,actual:``}),[b,sb]=(0,RE.useState)(null);'
 '(0,RE.useEffect)(()=>{let ok=!0;(async()=>{let v=null;try{let x=await window.falcon.call(`accountBalance`,{id:e.id});x=x&&x.data!==undefined?x.data:x;v=x&&x.balance!=null?Number(x.balance):NaN}catch(_e){}'
 'if(!Number.isFinite(v))try{let y=await window.falcon.db.get(`SELECT COALESCE(a.opening_balance,0)+COALESCE((SELECT SUM(CASE WHEN direction=\'in\' THEN amount ELSE -amount END) FROM cash_transactions WHERE account_id=a.id AND info_only=0),0) AS b FROM cash_accounts a WHERE a.id=?`,[e.id]);v=Number(y&&y.b)}catch(_e){}'
 'ok&&Number.isFinite(v)&&sb(v)})();return()=>{ok=!1}},[e.id]);'
 'let cur=e.currency_code,lg=document.documentElement.lang||`tr`,fm=x=>{try{return Number(x).toLocaleString(lg===`ar`?`ar-SY`:lg,{maximumFractionDigits:8})}catch(_e){return String(x)}},'
 'raw=String(i.actual==null?``:i.actual).trim().replace(/\\s+/g,``).replace(`,`,`.`),w=raw===``?null:Number(raw),'
 'df=w!==null&&Number.isFinite(w)&&b!==null?Math.round((w-b)*1e8)/1e8:null,'
 'info=df===null?null:df===0?n(`cash.calibSame`):`${df>0?`+`:`−`}${fm(Math.abs(df))} ${cur} → ${n(df>0?`cash.calibIn`:`cash.calibOut`)}`;'
 'return(0,JX.jsxs)(MD,{title:n(`cash.calibTitle`),onClose:t,onSubmit:()=>{let p={id:e.id,name:i.name};if(raw!==``){p.actual=raw;p.description=`⚖️ ${n(`cash.calibDesc`)}: ${b===null?``:fm(b)} → ${fm(w)} ${cur}`}'
 'return raw!==``?r(`saveAccount`,p,{success:n(`cash.calibDone`)}):r(`saveAccount`,p)},children:['
 '(0,JX.jsx)(`div`,{className:`notice info span-2`,children:n(`cash.calibInfo`)}),'
 '(0,JX.jsx)(FD,{label:n(`common.name`),children:(0,JX.jsx)(`input`,{value:i.name,onChange:e=>a(t=>({...t,name:e.target.value}))})}),'
 '(0,JX.jsx)(FD,{label:`${n(`cash.calibActual`)} (${cur})`,hint:n(`cash.calibHint`),children:(0,JX.jsx)(`input`,{type:`text`,inputMode:`decimal`,autoComplete:`off`,placeholder:`0`,value:i.actual,onChange:e=>a(t=>({...t,actual:e.target.value}))})}),'
 '(0,JX.jsxs)(`div`,{className:`muted span-2`,style:{fontSize:13,lineHeight:1.5},children:[`${n(`cash.calibNow`)}: `,(0,JX.jsx)(`b`,{children:b===null?`…`:`${fm(b)} ${cur}`}),info?(0,JX.jsxs)(`div`,{style:{marginTop:4,fontWeight:600,color:df>0?`var(--success,#22c55e)`:df<0?`var(--danger,#ef4444)`:`inherit`},children:[info]}):null]})'
 ']})}'
)
for a_, b_ in (('FN', FN), ('TH', TH), ('RH', RH), ('RE', RE), ('JX', JX), ('MD', MD), ('FD', FD)):
    comp = comp.replace(a_ + '(', b_ + '(').replace(a_ + '.', b_ + '.').replace('(' + a_ + ',', '(' + b_ + ',')
s = s[:m.start()] + comp + s[end:]
open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
