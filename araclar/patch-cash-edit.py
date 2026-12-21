"""Expose the existing cash editor on transaction rows in both shipped renderers."""
import re
import sys
from pathlib import Path


def patch(path):
    source = path.read_text(encoding="utf-8")
    if "function FalconCashEditMenu(" in source:
        return

    def replace_one(pattern, replacement):
        nonlocal source
        source, count = re.subn(pattern, replacement, source)
        if count != 1:
            raise ValueError(f"{path}: expected one match for {pattern}, found {count}")

    # Retain the native edit callback, including linked-transaction rules.
    button = re.search(
        r'\(0,(\w+)\.jsx\)\(`button`,\{className:`icon-btn tiny`,'
        r'title:(\w+)\(`common.edit`\),onClick:\(\)=>(\w+)\((\w+)\),children:\(0,\1\.jsx\)\((\w+),\{size:14\}\)\}', source)
    if not button:
        raise ValueError("Cash edit action missing")
    jsx, translate, edit, row, icon = button.groups()
    old = button[0]
    new = (f'(0,{jsx}.jsxs)(`button`,{{type:`button`,className:`btn small ghost`,'
           f'onClick:()=>{edit}({row}),children:[(0,{jsx}.jsx)({icon},{{size:14}}),'
           f'{translate}(`common.edit`)]}}')
    replace_one(re.escape(old), lambda _: new)
    replace_one(r'(FalconSortAmt\([^)]*\)\.map\(\w+=>\(0,\w+\.jsxs\)\(`tr`,\{)',
                lambda m: m[1]+f'...FalconCashEditMenu(()=>{edit}({row})),')
    replace_one(r'function FalconTxPress\(id\)', """function FalconCashEditMenu(open){
return {onContextMenu:function(event){
if(event.target.closest('input,textarea,select,[contenteditable=true]'))return;
event.preventDefault();open()
}}}
function FalconTxPress(id)""")

    # SQL file ids belong to receipts. Carry the corresponding transaction id
    # explicitly, including the trade receipt when it has a cash posting.
    replace_one("'cash' AS src, r.id, r.file_path", "'cash' AS src, r.id, r.transaction_id AS cash_tx_id, r.file_path")
    replace_one("'trade', f.id, f.file_path", """'trade', f.id, (SELECT MIN(ct.id) FROM cash_transactions ct
             WHERE (ct.related_type='purchase' AND ct.related_id=f.purchase_id) OR
                   (ct.related_type='sale' AND ct.related_id=f.sale_id)
             HAVING COUNT(*)=1), f.file_path""")
    # Match the row schema to its model; ids from different tables overlap.
    patterns = [
        (r'(\w+)\.date\}\),\(0,\w+\.jsx\)\(`td`,\{children:\(0,\w+\.jsx\)\(\w+,\{rel:\1\.file_path', "cash_tx_id"),
        (r'(\w+)\.date\}\),\(0,\w+\.jsx\)\(`td`,\{children:\w+\(\1\.category\)\}\),\(0,\w+\.jsx\)\(`td`,\{children:\1\.person_name\|\|`—`', "id"),
        (r'(\w+)\.date\}\),\(0,\w+\.jsx\)\(`td`,\{children:\w+\(\1\.category\)\}\),\(0,\w+\.jsx\)\(`td`,\{children:\1\.description\}\),\(0,\w+\.jsx\)\(`td`,\{className:`num`,children:\(0,\w+\.jsx\)\(\w+,\{value:\1\.direction', "id"),
    ]
    for schema, key in patterns:
        pattern = r'\.map\(\w+=>\(0,\w+\.jsxs\)\(`tr`,\{(?=children:\[\(0,\w+\.jsx\)\(`td`,\{(?:className:`nowrap`,)?children:'+schema+')'
        replace_one(pattern, lambda m: m[0]+f'...({m[1]}.{key}!=null?FalconTxPress({m[1]}.{key}):{{}}),')
    # Global search also lists accounts and payees under cash. Mark only rows
    # returned by the transaction source, which includes direction and category.
    replace_one(re.escape("return{kind:`rec`,nav:n,title:"), "return{kind:`rec`,nav:n,cashId:src.nav===`cash`&&h.r.category!=null&&[`in`,`out`].includes(h.r.direction)?h.r.id:null,title:")
    replace_one(re.escape("className:`fx-pal-item`+(it.kind"), """...(it.cashId==null?{}:FalconCashEditMenu(function(){
o.onClose();if(location.hash===`#/cash`){window.dispatchEvent(new CustomEvent('falcon-edit-cash-row',{detail:it.cashId}));return}
window.__falconEditTx=it.cashId;window.__falconEditBack=true;location.hash=`#/cash`
})),className:`fx-pal-item`+(it.kind""")
    replace_one(re.escape("var op=(0,R.useRef)(!1);"), """var op=(0,R.useRef)(!1);
(0,R.useEffect)(function(){
var active=true;function edit(event){FalconTxRow(event.detail).then(function(row){if(active&&row)set(row)})}
window.addEventListener('falcon-edit-cash-row',edit);return function(){active=false;window.removeEventListener('falcon-edit-cash-row',edit)}
},[set]);""")
    path.write_text(source, encoding="utf-8")


if __name__ == "__main__":
    patch(Path(sys.argv[1]))
