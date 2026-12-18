"""Ana ekrana cüzdan kontrolü ekle. Masaüstü ve Android farklı derlemeler kullanıyor."""
from pathlib import Path
from string import Template
import sys

button = Template("""
function FalconWalletBtn(){
  const {t,lang}=$locale(), {refresh,toast,errorText}=$app(), notify=$notify();
  const [busy,setBusy]=$react.useState(false);
  if(!window.falcon?.wallets?.check)return null;
  const label=({tr:"Kripto cüzdanları güncelle",ar:"تحديث المحافظ الرقمية"})[lang]||"Refresh crypto wallets";
  const title=busy?t("wallets.checking"):label;
  async function check(){
    if(busy)return;
    setBusy(true);
    try{
      const row=await window.falcon.db.get("SELECT COUNT(*) AS n FROM crypto_wallets");
      if(!row)return toast(t("wallets.offline"),"error");
      if(!row.n)return toast(t("wallets.none"));
      const result=await $check(true);
      if(!result?.ok)return toast(result?errorText({code:result.error}):t("wallets.offline"),"error");
      const {added,swaps=[],errors}=result.data;
      if(added.length||swaps.length){
        refresh();
        notify(added,swaps);
      }else if(!errors.length)toast(t("wallets.nothingNew"));
      if(errors.length)toast(t("wallets.offline"),"error");
    }catch{
      toast(t("wallets.offline"),"error");
    }finally{
      setBusy(false);
    }
  }
  return $jsx.jsx("button",{type:"button",className:"icon-btn",title,"aria-label":title,
    "aria-busy":busy,disabled:busy,onClick:check,
    children:$jsx.jsx(busy?$spinner:$wallet,{size:17,className:busy?"spin":""})});
}
""")

path = Path(sys.argv[1])
source = path.read_text()
if 'function FalconWalletBtn()' in source:
    sys.exit(0)
if 'topbar-actions`,children:[(0,I.jsx)' in source:
    names = 'L z Hl d Vl I Ma _o u'
else:
    names = 'z V Ql _ Zl R Ua Do l'
bindings = dict(zip('locale app notify react check jsx spinner wallet page'.split(), names.split()))
anchor = 'topbar-actions`,children:['
marker = 'function FalconSyncBtn('
for token in [anchor, marker, 'await '+bindings['check']+'(!0)', 'nav.${'+bindings['page']+'.id}']:
    if source.count(token) != 1:
        sys.exit('Beklenmeyen arayüz: '+token)
entry = Template('$page.id==="dashboard"&&$jsx.jsx(FalconWalletBtn,{}),').substitute(bindings)
path.write_text(source.replace(marker, button.substitute(bindings)+marker).replace(anchor, anchor+entry))
