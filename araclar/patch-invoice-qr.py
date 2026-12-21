#!/usr/bin/env python3
"""Wire the existing camera result and Android's embedded invoice services."""
import re
import sys
from pathlib import Path


def replace_once(code, old, new):
    if code.count(old) != 1:
        raise ValueError(f'Expected one match for {old[:80]}')
    return code.replace(old, new, 1)


def service(code):
    if "name: 'invoice-qr-reference'" in code:
        return code
    schema = Path('electron/schema.js').read_text(encoding='utf8')
    migration = schema[schema.rindex('migrations.push({'):]
    anchor = "    ALTER TABLE notes ADD COLUMN collapsed INTEGER NOT NULL DEFAULT 0 CHECK (collapsed IN (0, 1));\n  `,\n});"
    code = replace_once(code, anchor, anchor + '\n\n' + migration)
    desktop = Path('electron/services.js').read_text(encoding='utf8')
    start = '  function ensureInvoiceQr('
    end = '  function saveInvoice('
    helper = desktop[desktop.index(start):desktop.index(end, desktop.index(start))]
    code = replace_once(code, end, helper + end)
    code = replace_once(code, '    refreshInvoice(invId);\n', '    refreshInvoice(invId);\n    ensureInvoiceQr({ id: invId });\n')
    return replace_once(code, '    saveInvoice, addInvoicePayment,', '    saveInvoice, ensureInvoiceQr, addInvoicePayment,')


def ui(code):
    if 'FalconInvoiceQr?.accept(' in code:
        return code
    anchor = re.compile(r'(\(0,[\w$]+\.useEffect\)\(\(\)=>\{)([\w$]+\(e\.text\)\.then\([\w$]+\)\.catch\(\(\)=>[\w$]+\(\[\]\)\)\},\[e\.text,[\w$]+\]\))')
    matches = list(anchor.finditer(code))
    if len(matches) != 1:
        raise ValueError('Invoice QR camera result hook missing or ambiguous')
    return anchor.sub(r'\1if(window.FalconInvoiceQr?.accept(e.text)){t();return}\2', code)


mode, file = sys.argv[1:]
path = Path(file)
original = path.read_text(encoding='utf8')
updated = {'service': service, 'ui': ui}[mode](original)
if updated != original:
    path.write_text(updated, encoding='utf8')
