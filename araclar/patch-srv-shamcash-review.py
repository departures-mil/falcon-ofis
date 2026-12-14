from pathlib import Path
import sys

target = Path(sys.argv[1])
source = Path("electron/services.js").read_text(encoding="utf-8")
text = target.read_text(encoding="utf-8")
if "account_id: accountId, direction, amount: p.amount, date: p.date" not in text:
    anchor = "    const dnote = scNoteOf(keep);\n    const r = saveCashTxCore({\n      account_id: p.account_id, direction, amount: p.amount, date: p.date, category: p.category || 'other',"
    start = source.index("    let accountId = p.account_id;", source.index("  function importShamCashReceipt"))
    end = source.index("\n      person: p.person", start)
    assert text.count(anchor) == 1, "Sham Cash phone service anchor changed"
    target.write_text(text.replace(anchor, source[start:end], 1), encoding="utf-8")
