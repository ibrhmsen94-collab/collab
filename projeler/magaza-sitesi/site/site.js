// Dil seçimi: EN/DE; tercih localStorage'da (erişilemezse tarayıcı dili)
(() => {
  const root = document.documentElement;
  let l;
  try { l = localStorage.getItem('qw-lang'); } catch {}
  if (l !== 'en' && l !== 'de') l = (navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en';
  const set = (v) => {
    root.dataset.l = v; root.lang = v;
    document.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.set === v)));
    try { localStorage.setItem('qw-lang', v); } catch {}
  };
  set(l);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-set]'); if (b) set(b.dataset.set); });
})();
