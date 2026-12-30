// Güncellemeden sonraki ilk görünür açılış. Masaüstü ve telefon aynı kodu kullanır.
(function () {
  'use strict';
  const version = "1.90.85";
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
    el.textContent = "deneme deepseek 222";
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;pointer-events:none;max-width:85vw;box-sizing:border-box;overflow-wrap:anywhere;padding:20px 36px;border-radius:20px;border:3px solid transparent;background:linear-gradient(135deg,#052e16,#0c4a6e) padding-box,linear-gradient(135deg,#22c55e,#22d3ee,#3b82f6) border-box;color:#f0fdf4;font:700 28px/1.3 system-ui,sans-serif;text-align:center;box-shadow:0 0 22px #22c55e80,0 0 34px #3b82f680';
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
