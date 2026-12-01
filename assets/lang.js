'use strict';
/* IGO language selector: remembers a manual choice and closes the desktop menu. Pages work without it (the selector is plain links). */
(function () {
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-lang-switch]');
    if (!a) return;
    try { localStorage.setItem('igo-lang', a.getAttribute('data-lang-switch')); } catch (err) {}
    /* A language change opens the same page at the header. It does not keep the footer, the form, or any other section. */
    var href = a.getAttribute('href') || '';
    var hash = href.indexOf('#');
    if (hash > -1) href = href.slice(0, hash);
    if (href.indexOf('?') === -1 && location.search) href += location.search;
    a.setAttribute('href', href);
  });
  var menu = document.querySelector('[data-lang-menu]');
  if (!menu) return;
  document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) { menu.open = false; var s = menu.querySelector('summary'); if (s) s.focus(); }
  });
})();
