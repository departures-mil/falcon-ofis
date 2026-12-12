# Android paketindeki gömülü hizmet, masaüstü ile aynı fatura alanlarını saklar.
import sys
from pathlib import Path

target = Path(sys.argv[1])
text = target.read_text(encoding="utf-8")
if 'row.fx.via =' not in text:
    service = Path('electron/services.js').read_text(encoding="utf-8")
    start = service.index('      if (it.fx && typeof it.fx')
    end = service.index('      // v1.62 mk:', start)
    block = service[start:end]
    anchor = block.splitlines()[0] + '\n'
    if text.count(anchor) != 1:
        sys.exit('Fatura döviz alanı bulunamadı')
    target.write_text(text.replace(anchor, block), encoding="utf-8")
