# Android arayüz paketi: Güncelle düğmeleri aynı denetim ve indirme akışını kullanır.
import sys
from pathlib import Path

path = Path(sys.argv[1])
source = path.read_text(encoding='utf8')
if 'function FalconCheckAndInstall' in source:
    sys.exit(0)


def replace_once(old, new):
    global source
    count = source.count(old)
    if count != 1:
        raise ValueError(f"Güncelleme yaması: {count} e?le?me: {old[:80]}")
    source = source.replace(old, new)


start = source.index('var eu=!1;async function tu({silent:')
end = source.index('async function nu(){var e,t,n;', start)
replace_once(source[start:end], '''var falconUpdateCheck = null;
async function tu({silent = false} = {}) {
    if (!Yl() || Xl.busy) return Xl.info;
    if (!falconUpdateCheck) {
        falconUpdateCheck = Promise.resolve().then(async () => {
            try {
                const info = await $l(Yl().check());
                Ql({info, error: null, lastCheck: new Date().toISOString()});
                if (!Xl.checking) ou(info);
                return info;
            } catch (error) {
                Ql({info: null, error: error.code || "ERR_UNEXPECTED", lastCheck: new Date().toISOString()});
                return null;
            } finally {
                falconUpdateCheck = null;
                if (Xl.checking) Ql({checking: false});
            }
        });
    }
    if (!silent) Ql({checking: true, error: null});
    return falconUpdateCheck;
}
async function FalconCheckAndInstall() {
    if (!Yl() || Xl.busy || Xl.installed) return;
    const info = await tu();
    if (info && info.available && !Xl.installed) await nu();
    return info;
}
''')

start = source.index('let click=async()=>{if(u.busy||u.checking)')
end = source.index(',label=u.busy?', start)
replace_once(source[start:end], '''let click = async () => {
    if (Xl.busy || Xl.checking) return;
    const result = await FalconCheckAndInstall();
    if (Xl.error) toast(et({code: Xl.error}), `error`);
    else if (Xl.progress && Xl.progress.phase === `apk`) toast(tr(`update.apkOpened`));
    else if (Xl.installed) toast(tr(`update.ready`, {v: uu(Xl.installed)}));
    else if (result && result.needsFull) toast(tr(`update.needsFull`, {v: uu(result.version)}));
    else if (result && !result.available) toast(tr(`update.upToDate`));
}''')

replace_once('if((0,d.useEffect)(()=>{tu()},[]),', 'if((0,d.useEffect)(()=>{tu({silent:!0})},[]),')
replace_once('disabled:a.busy,onClick:nu', 'disabled:a.checking||a.busy,onClick:FalconCheckAndInstall')
replace_once('):null,(0,I.jsxs)(`button`,{className:`btn ghost`,disabled:a.checking||a.busy,onClick:()=>tu(),', '):null,a.installed||o?.available?null:(0,I.jsxs)(`button`,{className:`btn ghost`,disabled:a.checking||a.busy,onClick:FalconCheckAndInstall,')
replace_once('disabled:i.busy,onClick:nu,title:i.info.notes', 'disabled:i.checking||i.busy,onClick:FalconCheckAndInstall,title:i.info.notes')

path.write_text(source, encoding='utf8', newline='\n')
