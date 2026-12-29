// Güncellemeden sonraki ilk görünür açılış. Masaüstü ve telefon aynı kodu kullanır.
(function () {
  'use strict';
  const version = "1.90.83";
  const id = 'falcon-update-greeting', key = id + ':' + version;
  let attempts = 0;
  async function show() {
    if (document.hidden) {
      document.addEventListener('visibilitychange', show, { once: true });
      return;
    }
    let info;
    try { info = await window.falcon.appInfo(); } catch (_) {}
    if (!info || !info.version) {
      if (++attempts < 60) setTimeout(show, 250);
      return;
    }
    if (info.version !== version || document.getElementById(id)) return;
    if (document.hidden) return show();
    try { if (localStorage.getItem(key)) return; } catch (_) { return; }
    const el = document.createElement('div');
    el.id = id;
    el.setAttribute('role', 'status');
    el.setAttribute('dir', 'auto');
    el.setAttribute('lang', 'tr');
    el.textContent = "Falcon Ofis v" + version + " güncellendi";
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;pointer-events:none;max-width:85vw;box-sizing:border-box;overflow-wrap:anywhere;padding:16px 32px;border-radius:20px;background:#000000;color:#fff;font:600 26px/1.3 system-ui,sans-serif;text-align:center;box-shadow:0 6px 26px #0005';
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Kapat');
    close.textContent = '×';
    close.style.cssText = 'pointer-events:auto;margin-inline-start:14px;cursor:pointer;color:inherit;background:transparent;border:0;font:inherit';
    close.addEventListener('click', () => el.remove());
    el.appendChild(close);
    document.body.appendChild(el);
    try { localStorage.setItem(key, '1'); } catch (_) {}
    setTimeout(() => el.remove(), 5000);
  }
  window.addEventListener('load', () => setTimeout(show, 1100), { once: true });
})();
