"""Keep cloud queue counts in sync details, with explicit destination labels."""
from pathlib import Path
import re
import sys

def patch(path):
    source = path.read_text(encoding="utf-8")
    if "Buluta gönderilmeyi bekleyen" in source:
        return
    badges = r',(?P<s>n|st)\.connected&&(?P=s)\.pending>0&&\(0,\w+\.jsx\)\(`span`,\{className:`sync-badge`,children:(?P=s)\.pending>99\?`99\+`:(?P=s)\.pending\}\)'
    source, count = re.subn(badges, "", source)
    assert count == 2, (path, count)
    label = re.search(r"\b\w+\(`sync\.pending`\)", source).group()
    assert source.count(label) == 1
    source = source.replace(label, "({tr:'Buluta gönderilmeyi bekleyen',en:'Waiting to upload to cloud',ar:'بانتظار الرفع إلى السحابة'}[document.documentElement.lang]||"+label+")")
    path.write_text(source, encoding="utf-8")

if __name__ == "__main__":
    patch(Path(sys.argv[1]))
