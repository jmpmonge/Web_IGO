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

  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-product-detail]');
    if (!trigger) return;

    var model = trigger.getAttribute('data-product-detail');
    var card = document.querySelector('[data-product-card="' + model + '"]');
    if (!card) return;

    var source = card.querySelector('.glass-card__photo img');
    var cardTry = card.querySelector('[data-probar]');
    if (!source || !title || !description || !image || !tryButton || !accessLink) return;

    title.textContent = card.getAttribute('data-model-title') || '';
    description.textContent = card.getAttribute('data-model-description') || '';
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    if (cardTry) {
      tryButton.setAttribute('data-probar', cardTry.getAttribute('data-probar') || '');
      tryButton.setAttribute('data-cam-denied', cardTry.getAttribute('data-cam-denied') || '');
    }
    accessLink.setAttribute('data-producto', card.getAttribute('data-model-interest') || '');
    dialog.showModal();
  });

  if (closeButton) closeButton.addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });
})();
