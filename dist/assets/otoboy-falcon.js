/*
 * v1.89.0 Falcon Ofis — açılır pencerelerdeki yazı kutuları içeriğe göre uzar (masaüstü + telefon).
 * Kullanıcı isteği: «Hareketi düzenle»de Açıklama tek kutuda tamamen görünsün, kutunun içinde aşağı kaydırma gerekmesin.
 * Pencere (.modal / .modal-backdrop / .fat-modal / [role=dialog]) içindeki her <textarea> açılışta, yazarken, program değeri
 * değiştirdiğinde (React, dekonttan doldurma) ve pencere boyu değişince scrollHeight kadar yükseltilir; iç kaydırma çubuğu çıkmaz,
 * gerekirse pencerenin kendisi kayar. Çok uzun metinde kutu ekranın %70'inde durur (o zaman içte kaydırma). Kutunun ilk (CSS) yüksekliğinden
 * küçülmez. İstisna: `data-otoboy="0"`.
 */
(function () {
  'use strict';
  if (window.FalconOtoBoy) return;
  var SEL = '.modal textarea, .modal-backdrop textarea, .fat-modal textarea, [role="dialog"] textarea';
  var CAP = 0.7;
  var seen = typeof WeakMap === 'function' ? new WeakMap() : null;
  function fit(ta) {
    if (!ta || ta.getAttribute('data-otoboy') === '0' || !ta.isConnected) return;
    var st = seen && seen.get(ta);
    if (!st) {
      var cs = getComputedStyle(ta);
      st = { min: parseFloat(cs.minHeight) || 0, base: ta.offsetHeight || 0, v: null, w: 0 };
      if (seen) seen.set(ta, st);
    }
    if (!ta.offsetParent && ta.offsetHeight === 0) return; // görünmüyor
    var w = ta.clientWidth;
    if (st.v === ta.value && st.w === w) return;
    st.v = ta.value; st.w = w;
    var cs2 = getComputedStyle(ta), bord = (parseFloat(cs2.borderTopWidth) || 0) + (parseFloat(cs2.borderBottomWidth) || 0);
    var box = cs2.boxSizing === 'border-box';
    var keep = ta.parentNode && ta.parentNode.scrollTop; // pencerenin kaydırma yeri korunur
    ta.style.height = 'auto';
    var need = ta.scrollHeight + (box ? bord : 0);
    var cap = ta.getAttribute('data-otoboy') === 'full' ? Infinity : Math.max(120, Math.round((window.innerHeight || 800) * CAP));
    var h = Math.max(need, st.min, Math.min(st.base, need + 2));
    if (h > cap) { ta.style.height = cap + 'px'; ta.style.overflowY = 'auto'; }
    else { ta.style.height = h + 'px'; ta.style.overflowY = 'hidden'; }
    if (keep && ta.parentNode) ta.parentNode.scrollTop = keep;
  }
  function all() { var l = document.querySelectorAll(SEL); for (var i = 0; i < l.length; i++) fit(l[i]); }
  function bas() {
    document.addEventListener('input', function (e) { var t = e.target; if (t && t.tagName === 'TEXTAREA' && t.closest && t.closest('.modal, .modal-backdrop, .fat-modal, [role="dialog"]')) { if (seen && seen.get(t)) seen.get(t).v = null; fit(t); } }, true);
    var bek = 0;
    new MutationObserver(function () { if (!bek) bek = requestAnimationFrame(function () { bek = 0; all(); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', function () { all(); });
    setInterval(all, 400); // React'ın değer değişikliği (dekonttan doldurma vb.) olay üretmez
    all();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bas); else bas();
  window.FalconOtoBoy = { version: '1.89.0', fit: fit, all: all };
})();
