"""Install finance-row editing and in-place debt payment corrections on both platforms."""
from pathlib import Path
import re
import sys


def one(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Expected one occurrence of {before[:90]}")
    return text.replace(before, after, 1)


def service(s):
    if 'function editDebtPayment(' in s:
        return s
    desktop = Path('electron/services.js').read_text(encoding='utf8')
    fn = desktop[desktop.index('  function editDebtPayment('):desktop.index('  function deleteDebtPayment(')]
    s = one(s, '  function deleteDebtPayment(', fn+'  function deleteDebtPayment(')
    return one(s, 'saveDebt, addDebtPayment, deleteDebtPayment', 'saveDebt, addDebtPayment, editDebtPayment, deleteDebtPayment')


def ui(s):
    if 'function FalconFinanceRow(' in s:
        return s
    start = s.index('SELECT * FROM debt_payments WHERE debt_id = ? ORDER BY date, id')
    stop = s.index('}function ', start)
    form = s[start:stop]
    jsx = re.search(r'return\(0,(\w+)\.jsxs\)', form)[1]
    today = re.search(r'amount:``,date:(\w+)\(\)', form)[1]
    init = '{amount:``,date:'+today+'(),note:``,record_cash:!0}'
    form = one(form, ',l=e=>', ',resetPay=()=>c('+init+'),editPay=p=>c({id:p.id,amount:p.amount,date:p.date,note:p.note||``,record_cash:!!p.cash_transaction_id}),l=e=>')
    form = one(form, 'await r(`addDebtPayment`,', 'await r(s.id?`editDebtPayment`:`addDebtPayment`,')
    form = one(form, '.then(()=>c(e=>({...e,amount:``,note:``})))', '.then(resetPay)')
    form = one(form, 'o>.004&&', '(s.id||o>.004)&&')
    form = one(form, 'max:o,value:s.amount', 'max:s.id?o+(a.find(p=>p.id===s.id)?.amount||0):o,value:s.amount')
    form = one(form, 'checked:s.record_cash,', 'disabled:!!s.id,checked:s.record_cash,')
    form = one(form, 'n(`debts.addPayment`)]})', 's.id?n(`common.save`):n(`debts.addPayment`)]}),s.id&&(0,'+jsx+'.jsx)(`button`,{type:`button`,className:`btn`,onClick:resetPay,children:n(`common.cancel`)})')
    actions = re.search(r'\(0,(\w+)\.jsx\)\((\w+),\{children:(\(0,\1\.jsx\)\(`button`,\{className:`icon-btn tiny danger`.*?size:14\}\)\}\))\}\)', form)
    form = one(form, actions[0],f'(0,{jsx}.jsxs)({actions[2]},{{children:[FalconFinancePencil(()=>editPay(t)),{actions[3]}]}})')
    s = s[:start]+form+s[stop:]

    # Existing edit actions stay attached to their own row, including nested
    # payment rows. Never trigger an action from a child table or another card.
    helper = """function FalconFinanceLabel(){return ({en:'Edit',ar:'تعديل',tr:'Düzenle'})[(document.documentElement.lang||'tr').slice(0,2)]||'Düzenle'}
function FalconFinancePencil(open){return FalconE('button',{key:'edit-finance-row',type:'button',className:'icon-btn tiny',title:FalconFinanceLabel(),'aria-label':FalconFinanceLabel(),'data-finance-edit':'',onPointerDown:e=>e.stopPropagation(),onClick:e=>{e.preventDefault();e.stopPropagation();open(e)}},'✎')}
function FalconFinanceRow(tag,props,key){
  const children=props.children.slice(),button=props['data-falcon-tx']||props.onContextMenu?FalconFinancePencil(props.onContextMenu):null;
  if(button){
    if(tag==='tr'){const last=children.pop();children.push(FalconE('td',{...last.props},last.props.children,button))}
    else children.push(button)
  }
  return FalconE(tag,{...props,key},...children)
}
document.addEventListener('contextmenu',function(e){
  if(e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  const selector='tr,li,.net-pay-row,.net-card,.cash-card,.sc-payee-row';
  const row=e.target.closest(selector);if(!row)return;
  for(const btn of row.querySelectorAll('button')){
    if(btn.closest(selector)!==row||btn.disabled)continue;
    if(btn.hasAttribute('data-finance-edit')||btn.querySelector('svg.lucide-pencil')){
      e.preventDefault();btn.click();return
    }
  }
});
function FalconDebtMenu(id){return FalconCashEditMenu(()=>{window.__falconPendingDebt=id;location.hash='#/debts'})}
"""
    s = one(s,'function FalconCashEditMenu(',helper+'function FalconCashEditMenu(')
    s,num=re.subn(r'\(0,\w+\.jsxs\)\((`(?:li|tr)`,\{\.\.\.(?:FalconTxPress|\(\w+\.(?:id|cash_tx_id)!=null\?FalconTxPress))',r'FalconFinanceRow(\1',s)
    if num != 5:
        raise ValueError(f'Unexpected cash row count {num}')
    # Open a specific debt directly, even when filters hide closed debts.
    query='FROM debts d JOIN people p ON p.id = d.person_id ORDER BY d.status, d.date DESC, d.id DESC`)),'
    at=s.index(query);head=s[s.rindex('}function ',0,at):at]
    states=re.findall(r'\[(\w+),(\w+)\]=\(0,(\w+)\.useState\)\(null\)',head)
    records=re.search(r',([\w$]+)=\w+\(\(\)=>\w+\(`SELECT d\.\*, p\.name AS person_name, COALESCE',head)[1]
    setter,react=states[0][1:]
    s=one(s,query,query+f'debtEffect=(0,{react}.useEffect)(()=>{{const id=window.__falconPendingDebt;if(!id||!{records})return;delete window.__falconPendingDebt;const row={records}.find(x=>x.id===id);if(row){setter}(row)}},[{records}]),')
    for schema in [r'\(0,\w+\.jsxs\)\(`li`,\{children:\[\(0,\w+\.jsxs\)\(`span`,\{children:\[(\w+)\.person_name,` `,\(0,\w+\.jsx\)\(\w+,\{tone:\1\.due_date',
                   r'\(0,\w+\.jsxs\)\(`tr`,\{children:\[\(0,\w+\.jsx\)\(`td`,\{children:(\w+)\.date\}\),\(0,\w+\.jsx\)\(`td`,\{children:\w+\(`debts\.\$\{\1\.direction\}']:
        m=re.search(schema,s)
        prefix=m[0].split('children:')[0]
        s=one(s,m[0],m[0].replace(prefix,'FalconFinanceRow('+prefix.split(')(')[1]+'...FalconDebtMenu('+m[1]+'.id),',1))
    return s


if __name__ == '__main__':
    mode, file = sys.argv[1:]
    path=Path(file)
    original=path.read_text(encoding='utf8')
    updated={'service':service,'ui':ui}[mode](original)
    if original!=updated:
        path.write_text(updated,encoding='utf8')
