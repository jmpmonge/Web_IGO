(function () {
  'use strict';

  var toggles = Array.prototype.slice.call(
    document.querySelectorAll('.page--wellness .wellness-feature__toggle')
  );

  function setExpanded(toggle, expanded) {
    var panelId = toggle.getAttribute('aria-controls');
    var panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) return;
    toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    panel.hidden = !expanded;
  }

  toggles.forEach(function (toggle) {
    toggle.addEventListener('click', function () {
      var isExpanded = toggle.getAttribute('aria-expanded') === 'true';
      toggles.forEach(function (other) {
        if (other !== toggle) setExpanded(other, false);
      });
      setExpanded(toggle, !isExpanded);
    });
  });
}());
