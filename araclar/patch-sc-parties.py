#!/usr/bin/env python3
"""Add confirmed receipt party corrections to the Android service and UI bundles."""
from pathlib import Path
import re
import sys

path = Path(sys.argv[1])
source = path.read_text(encoding='utf8')

if path.name.startswith('index-'):
    if "mode === 'confirm_parties'" in source:
        sys.exit()
    desktop = Path('electron/services.js').read_text(encoding='utf8')
    start = desktop.index("    if (mode === 'confirm_parties')")
    marker = "    const late = mode === 'late';"
    end = desktop.index(marker, start)
    if source.count(marker) != 1:
        sys.exit(f'Sham Cash service marker missing or ambiguous in {path}')
    source = source.replace(marker, desktop[start:end] + marker)
else:
    start = source.index('function FalconScDocRows(')
    end = source.index('function ', start + 10)
    rows = source[start:end]
    if 'D.editParties' in rows:
        path.write_text(source[:start] + rows.replace('d=>{t.sc_doc=JSON.stringify(d);setCorrected(d);rf&&rf()}', 'updatedDoc=>{t.sc_doc=JSON.stringify(updatedDoc);setCorrected(updatedDoc);rf&&rf()}') + source[end:], encoding='utf8')
        sys.exit()
    hook = re.search(r'\[bz,setBz\]=\(0,([\w$.]+\.useState)\)\(!1\)', rows)[1]
    state = ',scd=null;try{scd=t.sc_doc?JSON.parse(t.sc_doc):null}'
    button = 'scL(`openOriginal`)):null),row(`kind`,scd.kind'
    if rows.count(state) != 1 or rows.count(button) != 1:
        sys.exit(f'Sham Cash UI markers missing or ambiguous in {path}')
    rows = rows.replace(state, f',[corrected,setCorrected]=(0,{hook})(null),scd=null;try{{scd=corrected||(t.sc_doc?JSON.parse(t.sc_doc):null)}}')
    rows = rows.replace(button, 'scL(`openOriginal`)):null,D&&D.editParties?FalconE(`button`,{type:`button`,className:`btn small ghost`,onClick:()=>D.editParties(t.id,scd,updatedDoc=>{t.sc_doc=JSON.stringify(updatedDoc);setCorrected(updatedDoc);rf&&rf()})},scL(`editParties`)):null),row(`kind`,scd.kind')
    source = source[:start] + rows + source[end:]
path.write_text(source, encoding='utf8')
