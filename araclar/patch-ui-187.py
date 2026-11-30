#!/usr/bin/env python3
# v1.87.0 (masaüstü index-*.js + telefon main-*.js):
#  1) SİYAH EKRAN DÜZELTMESİ: 1.65'in FalconScDocRows'u yerel `L` (çeviri) ve `d` (dekont) adlarını kullanıyordu. Telefon paketinde
#     çeviri kancası `L`, React ad alanı `d` olduğu için bu adlar dıştakileri gölgeliyordu → "Cannot access 'L' before initialization"
#     → Sham Cash dekontlu bir hareketin Düzenle penceresi (ve Sham Cash ayrıntıları) açılınca React ağacı çöküyor, ekran simsiyah kalıyordu.
#     Yerel adlar scL / scd yapıldı (masaüstünde davranış aynı).
#  2) HATA KALKANI: arayüzde bir pencere hata verirse program kararmaz; «Bir sorun oluştu» kartı (Geri dön / Ana sayfa, geri tuşu da
#     çalışır) çıkar, kayıtlara dokunulmaz.
#  3) GENEL BAKIŞ → SON PARA HAREKETLERİ: harekete uzun basınca (telefon) ya da çift tık / sağ tık / uzun basma (masaüstü) Kasa'daki
#     düzenleme penceresi o hareketle açılır; pencere kapanınca Genel Bakış'a dönülür.
#   python3 araclar/patch-ui-187.py <paket.js>
import re, sys

p = sys.argv[1]
s = open(p, encoding='utf8').read()
if 'falcon-187-' in s:
    print('atlandı (zaten yamalı):', p); sys.exit(0)


def one(rx, txt=None):
    ms = list(re.finditer(rx, s if txt is None else txt))
    if len(ms) != 1:
        sys.exit('desen %d kez: %s (%s)' % (len(ms), rx[:80], p))
    return ms[0]


# ---------- 1) FalconScDocRows yerel adları ----------
a = s.find('function FalconScDocRows(')
if a < 0:
    sys.exit('FalconScDocRows yok: ' + p)
b = s.find('function ', a + 10)
F = s[a:b]
DECL_L = ',L=k=>D?D.t(k):k,'
DECL_D = ',d=null;try{d=t.sc_doc?JSON.parse(t.sc_doc):null}catch(e){d=null}'
if F.count(DECL_L) != 1 or F.count(DECL_D) != 1:
    sys.exit('FalconScDocRows beklenen biçimde değil: ' + p)
i = F.index(DECL_L)
head, rest = F[:i], F[i + len(DECL_L):]
rest = re.sub(r'(?<![\w$.])L\(', 'scL(', rest)
j = rest.index(DECL_D)
r1, r2 = rest[:j], rest[j + len(DECL_D):]
r2 = re.sub(r'(?<![\w$.`])d(?=[.?&])', 'scd', r2)
F = head + ',scL=k=>D?D.t(k):k,' + r1 + ',scd=null;try{scd=t.sc_doc?JSON.parse(t.sc_doc):null}catch(e){scd=null}/*falcon-187-scdoc*/' + r2
s = s[:a] + F + s[b:]

# ---------- 2) hata kalkanı (kök) ----------
HELP = r"""/* falcon-187-kalkan */function FalconEBMake(R){if(window.__FalconEB)return window.__FalconEB;
var TX={tr:[`Bir sorun oluştu`,`Bu ekran açılırken bir hata oldu. Kayıtlarınız güvende; hiçbir şey silinmedi.`,`Geri dön`,`Ana sayfa`],
en:[`Something went wrong`,`An error occurred while opening this screen. Your records are safe; nothing was deleted.`,`Go back`,`Home`],
ar:[`حدث خطأ ما`,`حدث خطأ أثناء فتح هذه الشاشة. سجلاتك بأمان ولم يُحذف شيء.`,`رجوع`,`الصفحة الرئيسية`]};
class EB extends R.Component{constructor(p){super(p);this.state={e:null,k:0};var me=this;this._h=function(){if(me.state.e)me.reset()};}
static getDerivedStateFromError(e){return{e:e}}
componentDidCatch(e,i){try{window.__falconLastUiError={m:String(e&&e.message||e),s:String(e&&e.stack||``).slice(0,2000),c:String(i&&i.componentStack||``).slice(0,2000),t:Date.now()};console.error(`[falcon-ui-hata]`,e&&e.message,i&&i.componentStack)}catch(x){}}
componentDidMount(){window.addEventListener(`hashchange`,this._h);window.addEventListener(`popstate`,this._h)}
componentWillUnmount(){window.removeEventListener(`hashchange`,this._h);window.removeEventListener(`popstate`,this._h)}
reset(){window.__falconEditBack=!1;try{document.body.style.overflow=``}catch(x){}this.setState(function(s){return{e:null,k:s.k+1}})}
render(){var me=this,h=R.createElement;if(!this.state.e)return h(R.Fragment,{key:this.state.k},this.props.children);
var lg=(document.documentElement.lang||`tr`).slice(0,2),T=TX[lg]||TX.tr,back=function(){me.reset();try{if(history.length>1)history.back();else location.hash=`#/`}catch(x){}},home=function(){me.reset();location.hash=`#/`};
return h(`div`,{className:`modal-backdrop falcon-eb`,dir:lg===`ar`?`rtl`:`ltr`,onMouseDown:function(ev){if(ev.target===ev.currentTarget)back()},style:{position:`fixed`,inset:0,zIndex:99999,display:`flex`,alignItems:`center`,justifyContent:`center`,padding:`16px`,background:`rgba(4,8,16,.72)`}},
h(`div`,{className:`card`,style:{maxWidth:`420px`,width:`100%`,padding:`20px`,borderRadius:`14px`,background:`var(--bg-card,var(--card,#111827))`,color:`var(--text,#e5e7eb)`,border:`1px solid var(--border,#ffffff22)`,boxShadow:`0 10px 40px rgba(0,0,0,.4)`}},
h(`div`,{style:{fontSize:`18px`,fontWeight:700,marginBottom:`8px`}},`⚠️ `,T[0]),h(`div`,{style:{fontSize:`14px`,opacity:.85,marginBottom:`10px`}},T[1]),
h(`div`,{className:`muted small`,dir:`ltr`,style:{fontSize:`11px`,opacity:.6,marginBottom:`14px`,wordBreak:`break-word`}},String(this.state.e&&this.state.e.message||this.state.e).slice(0,200)),
h(`div`,{style:{display:`flex`,gap:`8px`,justifyContent:`flex-end`,flexWrap:`wrap`}},h(`button`,{type:`button`,className:`btn`,onClick:home},T[3]),h(`button`,{type:`button`,className:`btn primary`,autoFocus:!0,onClick:back},T[2]))))}}
window.__FalconEB=EB;return EB}
"""
r0 = s.find(".createRoot)(document.getElementById(`root`)).render(")
if r0 < 0 or s.count(".createRoot)(document.getElementById(`root`)).render(") != 1:
    sys.exit('kök render bulunamadı: ' + p)
seg = s[r0:r0 + 600]
mR = re.search(r"\.render\(\(0,([\w$]+)\.jsx\)\(([\w$]+)\.StrictMode,", seg)
if not mR:
    sys.exit('StrictMode bulunamadı: ' + p)
JSX, RNS = mR.group(1), mR.group(2)
mA = None
for m in re.finditer(r"\(0," + re.escape(JSX) + r"\.jsx\)\(([\w$]+),\{\}\)", seg):
    mA = m; break
if not mA:
    sys.exit('uygulama öğesi bulunamadı: ' + p)
inner = mA.group(0)
seg2 = seg[:mA.start()] + "(0,%s.jsx)(FalconEBMake(%s),{children:%s})" % (JSX, RNS, inner) + seg[mA.end():]
s = s[:r0] + seg2 + s[r0 + 600:]

# ---------- 3) Genel Bakış son hareketler → düzenleme ----------
HELP3 = r"""/* falcon-187-sonhareket */function FalconTxPress(id){var TT={tr:`Düzenlemek için basılı tutun (masaüstünde çift tıklayın)`,en:`Press and hold to edit (double-click on desktop)`,ar:`اضغط مطوّلاً للتعديل (نقرتان على الحاسوب)`},
lg=(document.documentElement.lang||`tr`).slice(0,2),st=window.__falconTxP||(window.__falconTxP={}),
go=function(){if(st.t){clearTimeout(st.t);st.t=null}if(st.done&&Date.now()-st.done<800)return;st.done=Date.now();try{navigator.vibrate&&navigator.vibrate(25)}catch(x){}
window.__falconEditTx=id;window.__falconEditBack=!0;location.hash=`#/cash`},
stop=function(){if(st.t){clearTimeout(st.t);st.t=null}};
return{title:TT[lg]||TT.tr,"data-falcon-tx":id,style:{cursor:`pointer`,WebkitUserSelect:`none`,userSelect:`none`,WebkitTouchCallout:`none`},
onPointerDown:function(ev){if(ev.button>0)return;stop();st.x=ev.clientX;st.y=ev.clientY;st.t=setTimeout(go,550)},
onPointerMove:function(ev){if(st.t&&(Math.abs(ev.clientX-st.x)>10||Math.abs(ev.clientY-st.y)>10))stop()},
onPointerUp:stop,onPointerCancel:stop,onPointerLeave:stop,
onContextMenu:function(ev){ev.preventDefault();go()},onDoubleClick:function(ev){ev.preventDefault();go()}}}
function FalconTxRow(id){var db=window.falcon&&window.falcon.db;if(!db)return Promise.resolve(null);
return Promise.resolve(db.get(`SELECT t.*, a.name AS account_name, a.currency_code, COALESCE((SELECT group_concat(px.name, ', ') FROM json_each(CASE WHEN json_valid(t.people_ids) THEN t.people_ids ELSE '[]' END) jx JOIN people px ON px.id = jx.value), p.name) AS person_name,
 (SELECT COUNT(*) FROM receipts r WHERE r.transaction_id = t.id) AS receipt_count,
 (SELECT GROUP_CONCAT(r.file_path, char(10)) FROM receipts r WHERE r.transaction_id = t.id AND (r.mime_type LIKE 'image/%' OR lower(r.file_path) LIKE '%.jpg' OR lower(r.file_path) LIKE '%.jpeg' OR lower(r.file_path) LIKE '%.png' OR lower(r.file_path) LIKE '%.webp')) AS image_paths
 FROM cash_transactions t JOIN cash_accounts a ON a.id = t.account_id LEFT JOIN people p ON p.id = t.person_id WHERE t.id = ?`,[id])).then(function(r){return r&&r.data!==void 0&&r.ok!==void 0?r.data:r}).catch(function(){return null})}
function FalconPendEdit(R,set,cur){var op=(0,R.useRef)(!1);
(0,R.useEffect)(function(){var id=window.__falconEditTx;if(id==null)return;window.__falconEditTx=null;FalconTxRow(id).then(function(row){if(row){op.current=!0;set(row)}else window.__falconEditBack=!1})},[]);
(0,R.useEffect)(function(){if(cur){op.current=!0;return}if(op.current){op.current=!1;if(window.__falconEditBack){window.__falconEditBack=!1;try{history.back()}catch(x){}}}},[cur])}
"""
s, k = re.subn(r"([\w$]+)\.map\(([\w$]+)=>\(0,([\w$]+)\.jsxs\)\(`li`,\{children:\[\(0,\3\.jsxs\)\(`div`,\{className:`rl-main`",
               lambda m: "%s.map(%s=>(0,%s.jsxs)(`li`,{...FalconTxPress(%s.id),children:[(0,%s.jsxs)(`div`,{className:`rl-main`" % (m.group(1), m.group(2), m.group(3), m.group(2), m.group(3)), s)
if k != 1:
    sys.exit('son hareketler listesi bulunamadı (%d): %s' % (k, p))
s, k = re.subn(r"\.map\(([\w$]+)=>\(0,([\w$]+)\.jsxs\)\(`tr`,\{children:\[\(0,\2\.jsx\)\(`td`,\{className:`nowrap muted`,children:\1\.date\}\),\(0,\2\.jsx\)\(`td`,\{children:([\w$]+)\(\1\.category\)\}\),\(0,\2\.jsx\)\(`td`,\{className:`wrap`,children:\1\.person_name\|\|\1\.description\}\)",
               lambda m: m.group(0).replace("(`tr`,{children:[", "(`tr`,{...FalconTxPress(%s.id),children:[" % m.group(1), 1), s)
if k != 1:
    sys.exit('son hareketler tablosu bulunamadı (%d): %s' % (k, p))

# Kasa sayfası: bekleyen düzenleme isteği → düzenleme penceresi
m = one(r"FalconUseAccFilter\(([\w$]+)\),\[([\w$]+),([\w$]+)\]=\(0,([\w$]+)\.useState\)\(!1\),\[([\w$]+),([\w$]+)\]=\(0,\4\.useState\)\(null\)")
RX, CUR, SET = m.group(4), m.group(5), m.group(6)
# denetim: bu durum gerçekten Düzenle penceresi mi?
if not re.search(re.escape(CUR) + r"&&\(0,[\w$]+\.jsx\)\([\w$]+,\{tx:" + re.escape(CUR) + r",onClose:\(\)=>" + re.escape(SET) + r"\(null\)\}\)", s[m.end():m.end() + 20000]):
    sys.exit('Kasa düzenleme durumu doğrulanamadı: ' + p)
s = s[:m.end()] + ",falconPE=FalconPendEdit(%s,%s,%s)" % (RX, SET, CUR) + s[m.end():]

# yardımcıları FalconScDocRows'tan önce koy (ikisinde de var)
a = s.find('function FalconScDocRows(')
s = s[:a] + HELP + HELP3 + s[a:]

open(p, 'w', encoding='utf8').write(s)
print('tamam', p)
