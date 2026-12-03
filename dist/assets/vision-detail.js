'use strict';
(function () {
  var dialog = document.getElementById('vision-detail');
  if (!dialog || !dialog.showModal) return;

  var title = dialog.querySelector('[data-detail-title]');
  var description = dialog.querySelector('[data-detail-description]');
  var image = dialog.querySelector('[data-detail-image]');
  var tryButton = dialog.querySelector('[data-detail-try]');
  var accessLink = dialog.querySelector('[data-detail-access]');
  var closeButton = dialog.querySelector('[data-detail-close]');

  function openDetail(model) {
    var card = document.querySelector('[data-product-card="' + model + '"]');
    if (!card) return;

    /* Vision: la foto y el probador salen de la tarjeta. Home: de los atributos data-detail-* del modelo. */
    var source = card.querySelector('.glass-card__photo img');
    var cardTry = card.querySelector('[data-probar]');
    var imageSrc = card.getAttribute('data-detail-image') || (source && (source.currentSrc || source.src));
    var imageAlt = card.getAttribute('data-detail-alt') || (source && source.alt) || '';
    var probar = card.getAttribute('data-detail-probar') || (cardTry && cardTry.getAttribute('data-probar')) || '';
    var camDenied = card.getAttribute('data-cam-denied') || (cardTry && cardTry.getAttribute('data-cam-denied')) || '';
    if (!imageSrc || !title || !description || !image || !tryButton || !accessLink) return false;

    title.textContent = card.getAttribute('data-model-title') || '';
    description.textContent = card.getAttribute('data-model-description') || '';
    image.src = imageSrc;
    image.alt = imageAlt;
    tryButton.setAttribute('data-probar', probar);
    tryButton.setAttribute('data-cam-denied', camDenied);
    accessLink.setAttribute('data-producto', card.getAttribute('data-model-interest') || '');
    dialog.showModal();
    return true;
  }

  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-product-detail]');
    if (!trigger) return;
    /* En la home el disparador es un enlace a vision/?ficha=…: con la ficha disponible se abre aquí y no se navega. */
    if (openDetail(trigger.getAttribute('data-product-detail'))) event.preventDefault();
  });

  /* Desde la home: vision/?ficha=casual|sport abre directamente la ficha de ese modelo. */
  var params = new URLSearchParams(window.location.search);
  var requested = params.get('ficha');
  if (requested && /^(casual|sport)$/.test(requested) && openDetail(requested)) {
    dialog.addEventListener('close', function () {
      /* Al cerrar, la URL queda sin ficha (recargar no la reabre) y se muestran los modelos. */
      if (window.history && window.history.replaceState) {
        params.delete('ficha');
        var query = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (query ? '?' + query : '') + '#models');
      }
      var models = document.getElementById('models');
      if (models) models.scrollIntoView({ block: 'start' });
    }, { once: true });
  }

  if (closeButton) closeButton.addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });
})();
