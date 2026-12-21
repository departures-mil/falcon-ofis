"""Connect the Android updater's verified availability to its startup dialog."""
from pathlib import Path
import sys


path = Path(sys.argv[1])
source = path.read_text(encoding="utf-8")
if "function FalconPhoneUpdatePrompt(" in source:
    sys.exit(0)

entry = "function FalconUpdateBtn(){"
hook = "u=lu();if(!Yl())return null;let info=u.info"
if source.count(entry) != 1 or source.count(hook) != 1:
    raise SystemExit("Android update button changed; cannot connect the update dialog")

dialog = """
const phoneUpdatePrompted = new Set();
let phoneUpdatePrompt = null;
function FalconPhoneUpdatePrompt(state, tr, language) {
    const version = state.info?.available && state.info.version;
    if (phoneUpdatePrompt && (!version || state.installed || state.busy ||
        phoneUpdatePrompt.dataset.updateVersion !== version)) {
        phoneUpdatePrompt.remove();
        phoneUpdatePrompt = null;
    }
    if (!version || state.installed || state.busy || phoneUpdatePrompted.has(version)) return;
    phoneUpdatePrompted.add(version);
    const words = ({
      tr: ['Şimdi güncelle', 'Daha sonra'],
      en: ['Update now', 'Later'],
      ar: ['حدّث الآن', 'لاحقاً']
    })[language] || ['Update now', 'Later'];
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.dataset.updateVersion = version;
    const dialog = document.createElement('div');
    dialog.className = 'modal';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const heading = document.createElement('h2');
    heading.textContent = tr('update.available', { v: version });
    dialog.setAttribute('aria-label', heading.textContent);
    const header = document.createElement('div');
    header.className = 'modal-header';
    header.append(heading);
    const footer = document.createElement('div');
    footer.className = 'modal-footer';
    const close = () => {
        backdrop.remove();
        if (phoneUpdatePrompt === backdrop) phoneUpdatePrompt = null;
    };
    const later = document.createElement('button');
    later.type = 'button';
    later.className = 'btn';
    later.textContent = words[1];
    later.addEventListener('click', close);
    const now = document.createElement('button');
    now.type = 'button';
    now.className = 'btn primary';
    now.textContent = words[0];
    now.addEventListener('click', async () => {
        close();
        await FalconCheckAndInstall();
        if (Xl.installed) await ru();
    });
    footer.append(later, now);
    dialog.append(header, footer);
    backdrop.append(dialog);
    phoneUpdatePrompt = backdrop;
    document.body.append(backdrop);
    now.focus();
}
"""

source = source.replace(entry, dialog + entry, 1)
source = source.replace(
    hook,
    "u=lu();d.useEffect(()=>{FalconPhoneUpdatePrompt(u,tr,lg)},[u,lg]);"
    "if(!Yl())return null;let info=u.info",
    1,
)
path.write_text(source, encoding="utf-8")
