'use strict';
/* Consent, Consent Mode v2 and the dataLayer. GTM is inserted only after analytics consent,
   and only when site.json has enabled analytics on the official domain. GA4 is not loaded here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') api.iniciar(document, root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var CLAVE = 'monad-consent-v1';
  var PRIVADO = { email: 1, mail: 1, nombre: 1, name: 1, phone: 1, telefono: 1, token: 1, consulta: 1, message: 1, health: 1, biometric: 1, password: 1 };
  var TEXTOS = {
    es: { title: 'Cookies y medida de audiencia', text: 'Las cookies necesarias recuerdan el idioma y esta elección. Las analíticas solo miden visitas anónimas si las aceptas. Las publicitarias están separadas y todavía no se usan.', accept: 'Aceptar todas', reject: 'Rechazar todas', configure: 'Configurar preferencias', save: 'Guardar preferencias', necessary: 'Necesarias', necessaryHelp: 'Guardan el idioma y tu decisión. Siempre activas.', analytics: 'Analíticas', analyticsHelp: 'Miden páginas y clics, sin nombre, correo ni datos de salud.', ads: 'Publicitarias', adsHelp: 'Reservadas para anuncios. Hoy no se activan.', always: 'Siempre activas', manage: 'Cookies', privacy: 'Privacidad' },
    en: { title: 'Cookies and audience measurement', text: 'Necessary cookies remember the language and this choice. Analytics cookies measure anonymous visits only if you accept them. Advertising cookies are separate and are not used yet.', accept: 'Accept all', reject: 'Reject all', configure: 'Set preferences', save: 'Save preferences', necessary: 'Necessary', necessaryHelp: 'They store the language and your decision. Always on.', analytics: 'Analytics', analyticsHelp: 'They measure pages and clicks, without name, email or health data.', ads: 'Advertising', adsHelp: 'Reserved for ads. They are not switched on today.', always: 'Always on', manage: 'Cookies', privacy: 'Privacy' },
    fr: { title: "Cookies et mesure d'audience", text: "Les cookies nécessaires retiennent la langue et ce choix. Les cookies analytiques mesurent des visites anonymes seulement si vous les acceptez. Les cookies publicitaires sont séparés et ne sont pas encore utilisés.", accept: 'Tout accepter', reject: 'Tout refuser', configure: 'Régler les préférences', save: 'Enregistrer', necessary: 'Nécessaires', necessaryHelp: 'Ils gardent la langue et votre décision. Toujours actifs.', analytics: 'Analytiques', analyticsHelp: 'Ils mesurent les pages et les clics, sans nom, e-mail ni donnée de santé.', ads: 'Publicitaires', adsHelp: "Réservés aux annonces. Ils ne sont pas activés aujourd'hui.", always: 'Toujours actifs', manage: 'Cookies', privacy: 'Confidentialité' }
  };

  function hostOficial(dominio, hostname) {
    var nombre = '';
    try { nombre = new URL(dominio).hostname.toLowerCase(); } catch (e) { return false; }
    if (nombre.indexOf('www.') === 0) nombre = nombre.slice(4);
    var host = String(hostname || '').toLowerCase();
    return host === nombre || host === 'www.' + nombre;
  }
  function puedeCargar(config, hostname, consentimiento) {
    return !!(config && config.enabled === true && config.gtmId && consentimiento && consentimiento.analytics === true && hostOficial(config.domain, hostname));
  }
  function esCookieAnalitica(nombre) {
    return nombre === '_gid' || nombre === '_gat' || nombre === '_gcl_au' || nombre.indexOf('_ga') === 0 || nombre.indexOf('_gac_') === 0;
  }
  function limpiarCookiesAnaliticas(doc) {
    var actual = String((doc && doc.cookie) || '');
    if (!actual) return [];
    var host = doc.location && doc.location.hostname ? doc.location.hostname : '';
    var borradas = [];
    actual.split(';').forEach(function (parte) {
      var nombre = parte.split('=')[0].replace(/^\s+/, '');
      if (!esCookieAnalitica(nombre)) return;
      var base = nombre + '=; Max-Age=0; path=/';
      doc.cookie = base;
      if (host && host !== 'localhost') doc.cookie = base + '; domain=' + host;
      borradas.push(nombre);
    });
    return borradas;
  }
  function estadoConsentimiento(config, guardado) {
    var analitica = !!(config && config.enabled && guardado && guardado.analytics);
    var anuncios = !!(config && config.adsEnabled && guardado && guardado.advertising);
    return {
      analytics_storage: analitica ? 'granted' : 'denied',
      ad_storage: anuncios ? 'granted' : 'denied',
      ad_user_data: anuncios ? 'granted' : 'denied',
      ad_personalization: anuncios ? 'granted' : 'denied'
    };
  }
  function sanear(datos) {
    var limpio = {};
    if (!datos || typeof datos !== 'object') return limpio;
    Object.keys(datos).forEach(function (clave) {
      if (PRIVADO[String(clave).toLowerCase()]) return;
      var valor = datos[clave];
      if (valor == null) return;
      if (clave === 'items' && Array.isArray(valor)) {
        limpio.items = valor.map(function (item) { return sanear(item); }).filter(function (item) { return item.item_id; }).slice(0, 8);
        return;
      }
      if (typeof valor === 'string') {
        if (valor.indexOf('@') >= 0 || valor.length > 120) return;
        limpio[clave] = valor;
      } else if (typeof valor === 'number' || typeof valor === 'boolean') limpio[clave] = valor;
    });
    return limpio;
  }
  function prepararEvento(nombre, items, lista) {
    var filas = (items || []).filter(Boolean).map(function (item, indice) {
      var fila = { item_id: item.item_id, item_name: item.item_name, item_category: item.item_category };
      if (lista) {
        fila.item_list_id = lista.id;
        fila.item_list_name = lista.nombre;
        fila.index = typeof lista.indice === 'number' ? lista.indice : indice;
      }
      return fila;
    });
    var datos = { items: filas };
    if (lista) {
      datos.item_list_id = lista.id;
      datos.item_list_name = lista.nombre;
    }
    return datos;
  }
  function productoDe(texto) {
    var s = String(texto || '').toLowerCase();
    if (s.indexOf('pulsera') >= 0 || s.indexOf('bracelet') >= 0 || s.indexOf('band') >= 0) return { item_id: 'pulsera', item_name: 'Pulsera', item_category: 'pulsera' };
    if (s.indexOf('vision') >= 0 || s.indexOf('gafa') >= 0 || s.indexOf('glass') >= 0 || s === 'casual' || s === 'mask' || s === 'shield') return { item_id: 'gafas', item_name: 'Gafas', item_category: 'gafas' };
    if (s.indexOf('well') >= 0 || s.indexOf('anillo') >= 0 || s.indexOf('ring') >= 0) return { item_id: 'anillo', item_name: 'Anillo', item_category: 'anillo' };
    return null;
  }

  function iniciar(doc, win) {
    var config = leerConfig(doc);
    var lang = ((doc.documentElement && doc.documentElement.lang) || 'es').slice(0, 2);
    var ui = (config.ui && config.ui[lang]) || TEXTOS[lang] || TEXTOS.es;
    var vistos = {};
    var guardado = leer();

    function leer() {
      try {
        var dato = JSON.parse(win.localStorage.getItem(CLAVE) || 'null');
        if (!dato || typeof dato !== 'object') return null;
        return { necessary: true, analytics: dato.analytics === true, advertising: dato.advertising === true };
      } catch (e) { return null; }
    }
    function guardar(dato) {
      guardado = { necessary: true, analytics: dato.analytics === true, advertising: dato.advertising === true, updated: new Date().toISOString() };
      win.localStorage.setItem(CLAVE, JSON.stringify(guardado));
    }
    function aplicar(recargar) {
      var estado = estadoConsentimiento(config, guardado);
      win.dataLayer = win.dataLayer || [];
      win.gtag = win.gtag || function () { win.dataLayer.push(arguments); };
      win.gtag('consent', 'update', estado);
      if (estado.analytics_storage !== 'granted' || estado.ad_storage !== 'granted') limpiarCookiesAnaliticas(doc);
      var cargado = !!doc.getElementById('monad-gtm');
      if (puedeCargar(config, win.location.hostname, guardado)) cargarGtm();
      else if (recargar && cargado) win.location.reload();
    }
    function cargarGtm() {
      if (doc.getElementById('monad-gtm') || !config.gtmId) return;
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var script = doc.createElement('script');
      script.id = 'monad-gtm';
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(config.gtmId);
      doc.head.appendChild(script);
    }
    function emitir(nombre, datos) {
      if (!puedeCargar(config, win.location.hostname, guardado || leer())) return;
      win.dataLayer = win.dataLayer || [];
      var evento = sanear(datos);
      evento.event = nombre;
      win.dataLayer.push(evento);
    }
    function unaVez(clave, nombre, datos) {
      if (vistos[clave] || !puedeCargar(config, win.location.hostname, guardado || leer())) return;
      vistos[clave] = true;
      emitir(nombre, datos);
    }
    function verProducto(id) {
      var item = productoDe(id);
      if (!item) return;
      unaVez('view:' + item.item_id, 'view_item', prepararEvento('view_item', [item], null));
    }

    win.MONAD = {
      evento: emitir,
      verProducto: verProducto,
      seleccionarProducto: function (id) {
        var item = productoDe(id);
        if (item) emitir('select_item', prepararEvento('select_item', [item], { id: 'catalogo', nombre: 'Catálogo' }));
      },
      iniciarCompra: function (id) {
        var item = productoDe(id);
        if (item) emitir('begin_checkout', { items: [item] });
      },
      completarCompra: function (id) {
        var item = productoDe(id);
        if (item) emitir('purchase', { items: [item] });
      }
    };

    var propio = doc.querySelector('script[src*="analytics.js"]');
    var hoja = doc.createElement('link');
    hoja.rel = 'stylesheet';
    hoja.setAttribute('data-monad-consent', '');
    hoja.href = propio ? propio.getAttribute('src').replace(/analytics\.js(?:\?.*)?$/, 'analytics.css') : 'assets/analytics.css';
    doc.head.appendChild(hoja);
    pintar(doc, ui, guardado, function (dato) {
      var antes = !!(guardado && guardado.analytics);
      guardar(dato);
      aplicar(!dato.analytics && antes);
      if (dato.analytics) verRuta(win.location.pathname);
    });
    if (guardado) aplicar(false);
    if (guardado && guardado.analytics) verRuta(win.location.pathname);
    escuchar(doc, win, emitir, verProducto);

    function verRuta(ruta) {
      var s = String(ruta || '').toLowerCase();
      if (s.indexOf('/vision') >= 0) verProducto('gafas');
      if (s.indexOf('/wellness') >= 0) verProducto('anillo');
      if (s.indexOf('/products') >= 0) {
        unaVez('view:lista:productos', 'view_item_list', prepararEvento('view_item_list', [productoDe('gafas'), productoDe('anillo')], { id: 'productos', nombre: 'Productos' }));
      }
      if (s.indexOf('/sale') >= 0) verProducto('gafas');
    }
  }

  function leerConfig(doc) {
    var nodo = doc.getElementById('monad-analytics-config');
    var base = { enabled: false, gtmId: '', ga4Id: '', domain: 'https://wearmonad.com', adsEnabled: false, ui: null };
    if (!nodo) return base;
    try {
      var dato = JSON.parse(nodo.textContent || '{}');
      base.enabled = dato.enabled === true;
      base.gtmId = typeof dato.gtmId === 'string' ? dato.gtmId : '';
      base.ga4Id = typeof dato.ga4Id === 'string' ? dato.ga4Id : '';
      base.domain = typeof dato.domain === 'string' && dato.domain ? dato.domain : base.domain;
      base.adsEnabled = dato.adsEnabled === true;
      base.ui = dato.ui || null;
    } catch (e) {}
    return base;
  }

  function pintar(doc, ui, guardado, alGuardar) {
    var barra = doc.createElement('section');
    barra.className = 'consent';
    barra.setAttribute('role', 'dialog');
    barra.setAttribute('aria-labelledby', 'consent-title');
    barra.innerHTML = '<div class="consent__inner"><h2 class="consent__title" id="consent-title"></h2><p class="consent__text"></p><div class="consent__actions"><button type="button" class="consent__accept" data-aceptar></button><button type="button" data-rechazar></button><button type="button" data-configurar></button></div></div>';
    barra.querySelector('.consent__title').textContent = ui.title;
    barra.querySelector('.consent__text').textContent = ui.text;
    barra.querySelector('[data-aceptar]').textContent = ui.accept;
    barra.querySelector('[data-rechazar]').textContent = ui.reject;
    barra.querySelector('[data-configurar]').textContent = ui.configure;
    var dialogo = doc.createElement('div');
    dialogo.className = 'consent__dialog';
    dialogo.hidden = true;
    dialogo.innerHTML = '<div class="consent__panel" role="dialog" aria-modal="true" aria-labelledby="consent-pref-title"><h2 id="consent-pref-title"></h2><label class="consent__choice"><input type="checkbox" checked disabled><span></span><small></small></label><label class="consent__choice"><input type="checkbox" data-analitica><span></span><small></small></label><label class="consent__choice"><input type="checkbox" data-anuncios><span></span><small></small></label><div class="consent__prefs"><button type="button" class="consent__accept" data-guardar></button><button type="button" data-cerrar></button></div></div>';
    var bloques = dialogo.querySelectorAll('.consent__choice');
    bloques[0].querySelector('span').textContent = ui.necessary;
    bloques[0].querySelector('small').textContent = ui.necessaryHelp + ' ' + ui.always;
    bloques[1].querySelector('span').textContent = ui.analytics;
    bloques[1].querySelector('small').textContent = ui.analyticsHelp;
    bloques[2].querySelector('span').textContent = ui.ads;
    bloques[2].querySelector('small').textContent = ui.adsHelp;
    dialogo.id = 'consent-preferences';
    dialogo.querySelector('#consent-pref-title').textContent = ui.configure;
    dialogo.querySelector('[data-guardar]').textContent = ui.save;
    dialogo.querySelector('[data-cerrar]').textContent = ui.reject;
    doc.body.appendChild(barra);
    doc.body.appendChild(dialogo);

    var origen = null;
    function mostrarBarra(visible) { barra.hidden = !visible; }
    function abrir(desde) {
      origen = desde || doc.activeElement;
      dialogo.querySelector('[data-analitica]').checked = !!(guardado && guardado.analytics);
      dialogo.querySelector('[data-anuncios]').checked = !!(guardado && guardado.advertising);
      dialogo.hidden = false;
      dialogo.querySelector('[data-analitica]').focus();
    }
    function cerrar(devolver) {
      dialogo.hidden = true;
      if (!devolver) return;
      var visible = origen && origen.isConnected && !barra.contains(origen) && !dialogo.contains(origen);
      var destino = visible ? origen : doc.querySelector('[data-consent-open]');
      if (destino && typeof destino.focus === 'function') destino.focus();
    }
    function rechazar() {
      guardado = { analytics: false, advertising: false };
      alGuardar(guardado);
      cerrar(true);
      mostrarBarra(false);
    }
    barra.querySelector('[data-aceptar]').addEventListener('click', function () {
      guardado = { analytics: true, advertising: true };
      alGuardar(guardado);
      cerrar(true);
      mostrarBarra(false);
    });
    barra.querySelector('[data-rechazar]').addEventListener('click', rechazar);
    barra.querySelector('[data-configurar]').addEventListener('click', function () { abrir(barra.querySelector('[data-configurar]')); });
    doc.addEventListener('click', function (e) {
      var disparador = e.target && e.target.closest ? e.target.closest('[data-consent-open]') : null;
      if (!disparador) return;
      e.preventDefault();
      mostrarBarra(false);
      abrir(disparador);
    });
    dialogo.querySelector('[data-cerrar]').addEventListener('click', rechazar);
    dialogo.querySelector('[data-guardar]').addEventListener('click', function () {
      guardado = {
        analytics: dialogo.querySelector('[data-analitica]').checked,
        advertising: dialogo.querySelector('[data-anuncios]').checked
      };
      alGuardar(guardado);
      cerrar(true);
      mostrarBarra(false);
    });
    dialogo.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || dialogo.hidden) return;
      var focos = dialogo.querySelectorAll('button, input:not(:disabled)');
      if (!focos.length) return;
      var primero = focos[0];
      var ultimo = focos[focos.length - 1];
      if (e.shiftKey && doc.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && doc.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !dialogo.hidden) {
        cerrar(true);
        if (!guardado) mostrarBarra(true);
      }
    });
    mostrarBarra(!guardado);
  }

  function escuchar(doc, win, emitir, verProducto) {
    doc.addEventListener('click', function (e) {
      var nodo = e.target && e.target.closest ? e.target.closest('a, button') : null;
      if (!nodo) return;
      if (nodo.hasAttribute('data-lang-switch')) {
        emitir('language_change', { language: nodo.getAttribute('data-lang-switch') || '' });
        return;
      }
      if (nodo.closest('[data-amazon-linea]')) {
        var linea = nodo.closest('[data-amazon-linea]').getAttribute('data-amazon-linea');
        var item = productoDe(linea);
        if (item) emitir('amazon_click', { item_id: item.item_id, item_category: item.item_category });
        return;
      }
      var destino = nodo.getAttribute('href') || '';
      var marca = nodo.hasAttribute('data-sale-model') ? nodo : (nodo.querySelector ? nodo.querySelector('[data-sale-model]') : null);
      if (marca) {
        var elegido = productoDe(marca.getAttribute('data-sale-model'));
        if (elegido) emitir('select_item', prepararEvento('select_item', [elegido], { id: 'modelos', nombre: 'Modelos' }));
        return;
      }
      var interes = nodo.tagName === 'A' ? productoDe(destino) : null;
      if (interes) {
        emitir('select_item', prepararEvento('select_item', [interes], { id: 'navegacion', nombre: 'Navegación' }));
        return;
      }
      if (nodo.classList.contains('header-cta') || nodo.classList.contains('cta') || nodo.classList.contains('buy__cta') || nodo.id === 'info-cta') {
        emitir('select_content', { content_type: 'cta', content_id: destino.split('?')[0].slice(0, 80) });
      }
      if (nodo.id === 'btn-camera') emitir('tryon_interaction', { action: 'camera', item_id: 'gafas' });
      if (nodo.id === 'btn-photo') emitir('tryon_interaction', { action: 'photo', item_id: 'gafas' });
      if (nodo.hasAttribute('data-model')) emitir('tryon_interaction', { action: 'model', item_id: 'gafas', model: nodo.getAttribute('data-model') });
    });
    doc.addEventListener('change', function (e) {
      var campo = e.target;
      if (!campo) return;
      if (campo.id === 'ea-interest') {
        var interes = productoDe(campo.value);
        if (interes) emitir('select_item', prepararEvento('select_item', [interes], { id: 'interes', nombre: 'Interés' }));
      }
      if (campo.name === 'sale-model') {
        var modelo = productoDe(campo.value);
        if (modelo) emitir('select_item', prepararEvento('select_item', [modelo], { id: 'modelos', nombre: 'Modelos' }));
      }
      if (campo.id === 'btn-upload') emitir('tryon_interaction', { action: 'upload', item_id: 'gafas' });
    });
    doc.addEventListener('monad:waitlist', function (e) {
      var interes = productoDe(e.detail && e.detail.interest);
      var datos = { method: 'early_access' };
      if (interes) datos.item_id = interes.item_id;
      emitir('generate_lead', datos);
    });
    doc.addEventListener('monad:support', function () {
      emitir('generate_lead', { method: 'support' });
    });
    ['#vision', '#wellness'].forEach(function (sel) {
      if (doc.querySelector(sel)) verProducto(sel === '#vision' ? 'gafas' : 'anillo');
    });
  }

  return { hostOficial: hostOficial, puedeCargar: puedeCargar, estadoConsentimiento: estadoConsentimiento, limpiarCookiesAnaliticas: limpiarCookiesAnaliticas, sanear: sanear, productoDe: productoDe, prepararEvento: prepararEvento, iniciar: iniciar };
});
