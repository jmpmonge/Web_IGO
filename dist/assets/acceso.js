'use strict';
/* Access request stays in a dialog on this page. Probar uses only the system camera prompt; the try-on page opens after it is allowed. */
(function () {
  if (!document.getElementById('acceso')) {
    var codigo = ((new URLSearchParams(location.search).get('lang') || document.documentElement.lang || 'es').slice(0, 2)).toLowerCase();
    var plantilla = document.querySelector('template[data-acceso-lang="' + codigo + '"]') || document.querySelector('template[data-acceso-lang="es"]');
    if (plantilla) document.body.appendChild(plantilla.content.cloneNode(true));
  }
  var dlg = document.getElementById('acceso');
  if (!dlg || !dlg.showModal) return;
  var form = dlg.querySelector('[data-ea-form]');

  function prefetch(url) {
    if (!url) return;
    var link = document.getElementById('acceso-prefetch');
    if (!link) {
      link = document.createElement('link');
      link.id = 'acceso-prefetch';
      link.rel = 'prefetch';
      document.head.appendChild(link);
    }
    link.href = url;
  }
  function abrir(next, producto) {
    if (form) {
      form.setAttribute('data-ea-next', next || '');
      var interes = form.elements['interest'];
      if (interes && producto) {
        Array.prototype.forEach.call(interes.options, function (opt) {
          if (opt.value === producto) interes.value = producto;
        });
      }
    }
    prefetch(next);
    if (!dlg.open) dlg.showModal();
    var first = form && !form.hidden && form.elements['name'];
    if (first) first.focus();
  }

  var camAviso = document.getElementById('camara-aviso');
  function avisoCamara(texto) {
    if (!camAviso) return;
    camAviso.hidden = !texto;
    camAviso.textContent = texto || '';
  }
  function pedirCamara(btn) {
    var destino = btn.getAttribute('data-probar') || '';
    if (!destino || btn.getAttribute('aria-busy') === 'true') return;
    prefetch(destino);
    avisoCamara('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      avisoCamara(btn.getAttribute('data-cam-denied') || '');
      return;
    }
    btn.setAttribute('aria-busy', 'true');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then(function (stream) {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        window.location.assign(destino);
      })
      .catch(function () {
        btn.removeAttribute('aria-busy');
        avisoCamara(btn.getAttribute('data-cam-denied') || '');
      });
  }

  document.addEventListener('click', function (e) {
    var probar = e.target.closest('[data-probar]');
    if (probar) {
      e.preventDefault();
      pedirCamara(probar);
      return;
    }
    var btn = e.target.closest('[data-acceso], a[href*="#early-access"]');
    if (!btn || btn.hasAttribute('data-acceso-cerrar') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    var producto = btn.getAttribute('data-producto') || '';
    if (!producto) {
      var href = btn.getAttribute('href') || '';
      producto = new URLSearchParams((href.split('#')[0].split('?')[1]) || '').get('producto') || '';
    }
    abrir(btn.getAttribute('data-then') || '', producto);
  });

  var cerrar = dlg.querySelector('[data-acceso-cerrar]');
  if (cerrar) cerrar.addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) dlg.close();
  });
})();
