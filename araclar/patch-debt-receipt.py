#!/usr/bin/env python3
"""Port the debt receipt service and the form hook to the packaged bundles."""
from pathlib import Path
import re
import sys


def replace_once(code, old, new):
    if code.count(old) != 1:
        raise ValueError(f'Expected one match for {old[:90]}')
    return code.replace(old, new, 1)


def service(code):
    if "name: 'debt-shamcash-receipt'" in code:
        return code
    schema = Path('electron/schema.js').read_text(encoding='utf8')
    migration = schema[schema.rindex('migrations.push({'):]
    anchor = '    CREATE UNIQUE INDEX idx_invoice_qr_id ON invoices(qr_id) WHERE qr_id IS NOT NULL;\n  `,\n});'
    code = replace_once(code, anchor, anchor + '\n\n' + migration)

    desktop = Path('electron/services.js').read_text(encoding='utf8')
    for start, end in [
        ('  function saveDebt(', '  function addDebtPayment('),
        ('  function deleteDebt(', '  // ---------- Hediyeler'),
        ('  function importShamCashReceipt(', '  // Sonradan gelen okumayla'),
        ('  function attachShamDoc(', '  // v1.67: Sham Cash kasası'),
    ]:
        i = code.index(start)
        x = desktop.index('  function debtReceiptByReference(' if 'saveDebt(' in start else start)
        code = code[:i] + desktop[x:desktop.index(end, x)] + code[code.index(end, i):]

    code = replace_once(code, "    if (scRef && (db.get('SELECT id FROM cash_transactions",
                        "    if (scRef && (debtReceiptByReference(scRef) || db.get('SELECT id FROM cash_transactions")
    code = replace_once(code, '  const reads = { nextSerial:', '  const reads = { checkDebtReceipt, nextSerial:')
    code = replace_once(code, "internet_files: 'file_path' };", "internet_files: 'file_path', debts: 'receipt_path' };")
    return replace_once(code, "['internet_files', 'file_path']];", "['internet_files', 'file_path'], ['debts', 'receipt_path']];")


def ui(code):
    if 'FalconDebtReceipt.editor(' in code:
        return code
    i = code.index('onSubmit:()=>r(`saveDebt`,{id:e.id,...i,person:{name:i.person}})')
    start = code.rindex('function ', 0, i)
    end = code.index('function ', i)
    form = code[start:end]
    react = re.search(r'\(0,([\w$]+)\.useState\)', form)[1]
    form = replace_once(form, '{run:r}', '{run:r,toast:debtToast}')
    form = replace_once(form, '),o=e=>t=>', f'),receiptControl=window.FalconDebtReceipt.useReceipt({react}),o=e=>t=>')
    form = replace_once(form, 'onSubmit:()=>r(`saveDebt`,{id:e.id,...i,person:{name:i.person}})',
        'onSubmit:()=>window.FalconDebtReceipt.save(r,e,i,receiptControl.draft,debtToast)')
    tail = 'n(`debts.recordCashOut`)]})]})}'
    form = replace_once(form, tail, 'n(`debts.recordCashOut`)]}),' +
        f'window.FalconDebtReceipt.editor({react}.createElement,e,i,a,receiptControl,debtToast)]}})}}')
    return code[:start] + form + code[end:]


mode, file = sys.argv[1:]
path = Path(file)
original = path.read_text(encoding='utf8')
updated = {'service': service, 'ui': ui}[mode](original)
if updated != original:
    path.write_text(updated, encoding='utf8')
