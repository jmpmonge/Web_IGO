'use strict';
/* Genera dist/lang-redirect.js: la entrada neutra elige idioma y redirige
   conservando la consulta (?utm_*…) y el fragmento (#…) de la URL original. */

function fuente(codes, fallback) {
  return '(function () {\n  var supported = ' + JSON.stringify(codes) + ', fallback = ' + JSON.stringify(fallback) + ', pick = fallback;\n'
    + '  try { var saved = localStorage.getItem("igo-lang"); if (saved && supported.indexOf(saved) > -1) pick = saved; else throw 0; }\n'
    + '  catch (e) {\n    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || fallback];\n'
    + '    for (var i = 0; i < prefs.length; i++) { var c = String(prefs[i]).toLowerCase().split("-")[0]; if (supported.indexOf(c) > -1) { pick = c; break; } }\n  }\n'
    + '  location.replace(pick + "/index.html" + location.search + location.hash);\n})();\n';
}

module.exports = { fuente };
