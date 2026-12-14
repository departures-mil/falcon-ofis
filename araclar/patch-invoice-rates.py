# Windows ve telefon aynı tarihli kur kaynağını kullanır.
from pathlib import Path
import sys

target = Path(sys.argv[1])
source = target.read_text(encoding="utf-8")
rates = Path(__file__).resolve().parents[1] / "electron" / "rates.js"
reference = rates.read_text(encoding="utf-8")

start = source.index("const SOURCES = [")
end = source.index("// v1.12:", start)
new_start = reference.index("const SOURCES = [")
new_end = reference.index("// v1.12:", new_start)
source = source[:start] + reference[new_start:new_end] + source[end:]

anchor = "fetchOnline:J(async()=>{"
if anchor in source:
    assert source.count(anchor) == 1
    source = source.replace(anchor, "fetchOnline:J(async(date)=>{")
    old = "{prevSyp:i});return t.call("
    assert source.count(old) == 1
    source = source.replace(old, "{prevSyp:i,date});if(date!=null)return{rates:a,source:s,date};return t.call(")
else:
    assert "if(date!=null)return{rates:a,source:s,date};" in source

target.write_text(source, encoding="utf-8", newline="\n")
