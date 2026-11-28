/* Hide animated elements before first paint only when motion is allowed; failsafe reveals everything if igo.js does not start. */
(function (d) {
  d.classList.add('js');
  if ('IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    d.classList.add('motion');
    setTimeout(function () { if (!d.classList.contains('motion-ready')) d.classList.remove('motion'); }, 3000);
  }
})(document.documentElement);
