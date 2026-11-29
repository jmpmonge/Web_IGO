(function () {
  var supported = ["en","es","fr"], fallback = "en", pick = fallback;
  try { var saved = localStorage.getItem("igo-lang"); if (saved && supported.indexOf(saved) > -1) pick = saved; else throw 0; }
  catch (e) {
    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || fallback];
    for (var i = 0; i < prefs.length; i++) { var c = String(prefs[i]).toLowerCase().split("-")[0]; if (supported.indexOf(c) > -1) { pick = c; break; } }
  }
  location.replace(pick + "/index.html" + location.search + location.hash);
})();
