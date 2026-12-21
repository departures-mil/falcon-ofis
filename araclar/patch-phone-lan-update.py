"""Use the paired PC's cached update manifest when GitHub is unavailable."""
from pathlib import Path
import sys

index, main = map(Path, sys.argv[1:])
source = index.read_text(encoding="utf-8")
if "function falconLanUpdateManifest(" not in source:
    old = 'let r=await fetch(__FG+"telefon.json?t="+Date.now(),{cache:"no-store"});if(!r.ok)return null;let j=await r.json();'
    if source.count(old) != 1:
        raise SystemExit("Android update manifest check changed")
    helper = """
async function falconLanUpdateManifest() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
        const response = await fetch(__FG + "telefon.json?t=" + Date.now(),
            { cache: "no-store", signal: controller.signal });
        if (response.ok) {
            const remote = await response.json();
            if (remote?.version) return remote;
        }
    } catch { /* The computer may still have the signed update files. */ }
    finally { clearTimeout(timer); }
    return window.FalconHizli?.cachedManifest?.().catch(() => null);
}
"""
    source = source.replace(old, 'let j=await falconLanUpdateManifest();')
    index.write_text(source.replace("async function __fgU()", helper + "async function __fgU()", 1), encoding="utf-8")

source = main.read_text(encoding="utf-8")
old = "window.__falconUpdateCheck=()=>{(!Xl.lastCheck||Date.now()-Date.parse(Xl.lastCheck)>18e5)&&tu({silent:!0})}"
new = "window.__falconUpdateCheck=force=>(force||!Xl.lastCheck||Date.now()-Date.parse(Xl.lastCheck)>18e5)?tu({silent:!0}):null"
if new not in source:
    if source.count(old) != 1:
        raise SystemExit("Android update recheck hook changed")
    main.write_text(source.replace(old, new), encoding="utf-8")
