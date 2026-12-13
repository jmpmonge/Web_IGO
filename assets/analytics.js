'use strict';
/* Consent, Consent Mode v2 and the dataLayer. GTM is inserted only after analytics consent,
   and only when site.json has enabled analytics on the official domain. GA4 is not loaded here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') api.iniciar(document, root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var CLAVE = 'monad-consent-v1';
  var PRIVADO = { email: 1, mail: 1, correo: 1, nombre: 1, name: 1, firstname: 1, lastname: 1, apellido: 1, phone: 1, telefono: 1, telephone: 1, address: 1, direccion: 1, token: 1, consulta: 1, message: 1, health: 1, biometric: 1, password: 1, sleep: 1, sueno: 1, hrv: 1, heart: 1, heartrate: 1, heart_rate: 1, pulso: 1 };
  PRIVADO['sueño'] = 1;
  var CAMPANA = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var ITEM = ['items', 'item_id', 'item_list_id', 'item_list_name', 'product_concept'];
  var CATALOGO = {
    page_view: ['page_path', 'page_title'],
    select_content: ['content_type', 'content_id'],
    view_item: ITEM,
    select_item: ITEM,
    view_item_list: ITEM,
    begin_checkout: ITEM,
    purchase: ITEM,
    generate_lead: ['method', 'product_concept', 'item_id'],
    contact_click: ['method', 'contact_id'],
    language_change: ['language_to'],
    product_video_start: ['video_id', 'product_concept'],
    product_video_complete: ['video_id', 'product_concept'],
    product_interest: ['item_id', 'product_concept'],
    sign_up: ['method', 'item_id', 'product_concept'],
    support_request: ['method'],
    tryon_interaction: ['action', 'item_id', 'model', 'product_concept'],
    amazon_click: ['item_id', 'item_category', 'product_concept']
  };
  var TEXTOS = {
    es: { title: 'Utilizamos cookies con diversos fines', banner: 'Utilizamos cookies y tecnologías similares necesarias para garantizar el correcto funcionamiento de nuestro sitio web. También podemos utilizar cookies opcionales de analítica y estadísticas, y de marketing y redes sociales, para mejorar tu experiencia y ofrecerte contenidos relevantes.', policyLink: 'Para más información, consulta nuestra Política de cookies.', accept: 'Aceptar', reject: 'Rechazar', configure: 'Configurar', save: 'Guardar preferencias', close: 'Cerrar', necessary: 'Necesarias', necessaryHelp: 'Permiten el funcionamiento del sitio web y la gestión de tus preferencias de privacidad.', analytics: 'Analítica y estadísticas', analyticsHelp: 'Permiten conocer cómo se utiliza nuestro sitio web y mejorar sus contenidos y servicios.', marketing: 'Marketing y redes sociales', marketingHelp: 'Permiten ofrecer contenidos y comunicaciones publicitarias relevantes, medir campañas y facilitar la interacción con redes sociales.', always: 'Siempre activas', manage: 'Configuración de cookies', manageTip: 'Configuración de cookies', privacy: 'Política de cookies' },
    en: { title: 'We use cookies for different purposes', banner: 'We use cookies and similar technologies that are necessary for our website to function properly. We may also use optional analytics and statistics, and marketing and social media cookies to improve your experience and offer relevant content.', policyLink: 'For more information, read our Cookie Policy.', accept: 'Accept', reject: 'Reject', configure: 'Settings', save: 'Save preferences', close: 'Close', necessary: 'Necessary', necessaryHelp: 'Enable the website to function and manage your privacy choices.', analytics: 'Analytics and statistics', analyticsHelp: 'Help us understand how our website is used and improve its content and services.', marketing: 'Marketing and social media', marketingHelp: 'Help provide relevant content and advertising, measure campaigns and enable interaction with social networks.', always: 'Always active', manage: 'Cookie settings', manageTip: 'Cookie settings', privacy: 'Cookie Policy' },
    fr: { title: 'Nous utilisons des cookies à différentes fins', banner: 'Nous utilisons des cookies et technologies similaires nécessaires au bon fonctionnement de notre site. Nous pouvons également utiliser des cookies facultatifs d’analyse et de statistiques, ainsi que de marketing et de réseaux sociaux, afin d’améliorer votre expérience et de proposer des contenus pertinents.', policyLink: 'Pour en savoir plus, consultez notre Politique relative aux cookies.', accept: 'Accepter', reject: 'Refuser', configure: 'Configurer', save: 'Enregistrer mes préférences', close: 'Fermer', necessary: 'Nécessaires', necessaryHelp: 'Permettent le fonctionnement du site et la gestion de vos choix de confidentialité.', analytics: 'Analyse et statistiques', analyticsHelp: 'Nous aident à comprendre l’utilisation du site et à améliorer ses contenus et services.', marketing: 'Marketing et réseaux sociaux', marketingHelp: 'Aident à proposer des contenus et publicités pertinents, à mesurer les campagnes et à faciliter les interactions avec les réseaux sociaux.', always: 'Toujours actives', manage: 'Paramètres des cookies', manageTip: 'Paramètres des cookies', privacy: 'Politique relative aux cookies' }
  };

  function hostOficial(dominio, hostname) {
    var nombre = '';
    try { nombre = new URL(dominio).hostname.toLowerCase(); } catch (e) { return false; }
    if (nombre.indexOf('www.') === 0) nombre = nombre.slice(4);
    var host = String(hostname || '').toLowerCase();
    return host === nombre || host === 'www.' + nombre;
  }
  var GTM_OFICIAL = 'GTM-W5DJVRVL';
  function idGtmOficial(id) {
    return id === GTM_OFICIAL;
  }
  function puedeCargar(config, hostname, consentimiento) {
    return !!(config && config.enabled === true && idGtmOficial(config.gtmId) && consentimiento && consentimiento.analytics === true && hostOficial(config.domain, hostname));
  }
  function urlDeCarga(config, hostname, consentimiento) {
    if (!puedeCargar(config, hostname, consentimiento)) return '';
    return 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(config.gtmId);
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
  function serviciosOpcionales(config) {
    return { preferences: !!(config && config.preferencesEnabled), analytics: !!(config && config.enabled), advertising: !!(config && config.adsEnabled) };
  }
  function fraseConsentimiento(ui, base, clave) {
    return (ui && ui[clave]) || (base && base[clave]) || '';
  }
  function faltaDecision(config, guardado) {
    var servicios = serviciosOpcionales(config);
    if (!servicios.analytics && !servicios.advertising) return false;
    if (!guardado || !guardado.asked) return true;
    if (servicios.analytics && guardado.asked.analytics !== true) return true;
    if (servicios.advertising && guardado.asked.advertising !== true) return true;
    return false;
  }
  function textoAviso(ui, config, base) {
    var servicios = serviciosOpcionales(config);
    if (!servicios.analytics && !servicios.advertising) {
      return fraseConsentimiento(ui, base, 'textIdle') || fraseConsentimiento(ui, base, 'banner');
    }
    var partes = [];
    var necesaria = fraseConsentimiento(ui, base, 'textNecessary');
    var analitica = servicios.analytics ? fraseConsentimiento(ui, base, 'textAnalytics') : '';
    var anuncios = servicios.advertising ? fraseConsentimiento(ui, base, 'textAds') : '';
    if (necesaria) partes.push(necesaria);
    if (analitica) partes.push(analitica);
    if (anuncios) partes.push(anuncios);
    return partes.length ? partes.join(' ') : fraseConsentimiento(ui, base, 'banner');
  }
  function decidir(config, previo, accion, marcas) {
    var servicios = serviciosOpcionales(config);
    var asked = {
      preferences: true,
      analytics: !!(previo && previo.asked && previo.asked.analytics),
      advertising: !!(previo && previo.asked && previo.asked.advertising)
    };
    var preferences = false;
    var analytics = false;
    var advertising = false;
    if (accion === 'aceptar') {
      analytics = servicios.analytics;
      advertising = servicios.advertising;
    } else if (accion === 'guardar') {
      analytics = servicios.analytics && !!(marcas && marcas.analytics);
      advertising = servicios.advertising && !!(marcas && (marcas.advertising || marcas.marketing));
    }
    if (servicios.analytics) asked.analytics = true;
    if (servicios.advertising) asked.advertising = true;
    return { necessary: true, preferences: preferences, analytics: analytics, advertising: advertising, asked: asked };
  }
  function estadoConsentimiento(config, guardado) {
    var analitica = !!(config && config.enabled && guardado && guardado.analytics);
    var anuncios = !!(config && config.adsEnabled && guardado && guardado.advertising);
    return {
      analytics_storage: analitica ? 'granted' : 'denied',
      ad_storage: anuncios ? 'granted' : 'denied',
      ad_user_data: anuncios ? 'granted' : 'denied',
      ad_personalization: anuncios ? 'granted' : 'denied',
      functionality_storage: 'denied',
      personalization_storage: 'denied',
      security_storage: 'granted'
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
        var digitos = valor.replace(/\D/g, '');
        if (valor.indexOf('@') >= 0 || valor.length > 120 || digitos.length >= 7) return;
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
  function conceptoDe(texto) {
    var s = String(texto || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
    if (s === 'vision casual') return 'vision_casual';
    if (s === 'vision sport') return 'vision_sport';
    if (s === 'band' || s === 'pulsera' || s === 'bracelet') return 'band';
    if (s === 'ring' || s === 'anillo') return 'ring';
    return null;
  }
  function conConcepto(datos, texto) {
    var concepto = conceptoDe(texto);
    if (concepto) datos.product_concept = concepto;
    return datos;
  }
  function rutaSinMedicion(pathname) {
    return /\/(confirm|unsubscribe|baja|recuper)/i.test(String(pathname || ''));
  }
  function urlSinToken(href) {
    var u;
    try { u = new URL(href, 'https://wearmonad.com'); } catch (e) { return String(href || ''); }
    ['token', 't', 'code', 'confirm', 'sid', 'lead'].forEach(function (k) { u.searchParams.delete(k); });
    return u.pathname + u.search + u.hash;
  }
  function eventoDatos(nombre, datos, idioma) {
    var limpio = sanear(datos || {});
    if (limpio.language && !limpio.language_to) limpio.language_to = String(limpio.language).slice(0, 8);
    delete limpio.language;
    limpio.page_language = String(idioma || 'es').slice(0, 2);
    var concepto = conceptoDe(limpio.product_concept || '');
    if (!concepto && limpio.model) concepto = conceptoDe(limpio.model);
    if (!concepto && limpio.item_id) concepto = conceptoDe(limpio.item_id);
    if (concepto) limpio.product_concept = concepto;
    else delete limpio.product_concept;
    limpio.event = nombre;
    return filtrarEvento(nombre, limpio);
  }
  function filtrarEvento(nombre, datos) {
    var permitidos = { event: 1, page_language: 1 };
    CAMPANA.forEach(function (clave) { permitidos[clave] = 1; });
    (CATALOGO[nombre] || []).forEach(function (clave) { permitidos[clave] = 1; });
    var salida = {};
    Object.keys(datos).forEach(function (clave) {
      if (permitidos[clave]) salida[clave] = datos[clave];
    });
    return salida;
  }
  function contactoDe(href) {
    var raw = String(href || '');
    var method = /^mailto:/i.test(raw) ? 'email' : (/^tel:/i.test(raw) ? 'phone' : '');
    if (!method) return null;
    var local = raw.replace(/^(mailto:|tel:)/i, '').split('?')[0].split('@')[0].toLowerCase();
    var id = 'other';
    if (method === 'email' && /^(info|support|privacy|social|sales|comercial)$/.test(local)) id = local === 'comercial' ? 'sales' : local;
    return { method: method, contact_id: id };
  }
  function videoDe(src) {
    var name = String(src || '').split('?')[0].split('/').pop().replace(/\.mp4$/i, '');
    var ids = { card_camara: 'camara', card_captura: 'captura', card_app: 'sensores', card_pulsera_monad: 'pulsera', card_manoslibres: 'manoslibres', card_sensores: 'sensores' };
    return ids[name] || '';
  }
  function aceptaGenerateLead(detail) {
    return !!(detail && detail.firstConfirmation === true && typeof detail.leadEventId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(detail.leadEventId));
  }

  function iniciar(doc, win) {
    if (win.location && rutaSinMedicion(win.location.pathname)) return;
    var config = leerConfig(doc);
    var lang = ((doc.documentElement && doc.documentElement.lang) || 'es').slice(0, 2);
    var reserva = TEXTOS[lang] || TEXTOS.es;
    var ui = (config.ui && config.ui[lang]) || reserva;
    if (!ui.manageTip) ui.manageTip = reserva.manageTip;
    if (!ui.close) ui.close = reserva.close;
    if (!ui.textIdle) ui.textIdle = reserva.textIdle;
    var vistos = {};
    var guardado = leer();

    function leer() {
      try {
        var dato = JSON.parse(win.localStorage.getItem(CLAVE) || 'null');
        if (!dato || typeof dato !== 'object') return null;
        var asked = dato.asked && typeof dato.asked === 'object'
          ? { preferences: dato.asked.preferences === true, analytics: dato.asked.analytics === true, advertising: dato.asked.advertising === true }
          : { preferences: false, analytics: true, advertising: true };
        return { necessary: true, preferences: dato.preferences === true, analytics: dato.analytics === true, advertising: dato.advertising === true, asked: asked };
      } catch (e) { return null; }
    }
    function guardar(dato) {
      guardado = {
        necessary: true,
        preferences: dato.preferences === true,
        analytics: dato.analytics === true,
        advertising: dato.advertising === true,
        asked: {
          preferences: !!(dato.asked && dato.asked.preferences),
          analytics: !!(dato.asked && dato.asked.analytics),
          advertising: !!(dato.asked && dato.asked.advertising)
        },
        updated: new Date().toISOString()
      };
      win.localStorage.setItem(CLAVE, JSON.stringify(guardado));
    }
    function aplicar() {
      var estado = estadoConsentimiento(config, guardado);
      win.dataLayer = win.dataLayer || [];
      win.gtag = win.gtag || function () { win.dataLayer.push(arguments); };
      win.gtag('consent', 'update', estado);
      if (estado.analytics_storage !== 'granted') limpiarCookiesAnaliticas(doc);
      if (puedeCargar(config, win.location.hostname, guardado)) cargarGtm();
    }
    function posicion() {
      return { x: win.scrollX || win.pageXOffset || 0, y: win.scrollY || win.pageYOffset || 0 };
    }
    function quedarse(punto) {
      if (win.scrollX !== punto.x || win.scrollY !== punto.y) win.scrollTo(punto.x, punto.y);
    }
    function cargarGtm() {
      var url = urlDeCarga(config, win.location.hostname, guardado);
      if (doc.getElementById('monad-gtm') || !url) return;
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var script = doc.createElement('script');
      script.id = 'monad-gtm';
      script.async = true;
      script.src = url;
      doc.head.appendChild(script);
    }
    function emitir(nombre, datos) {
      if (!puedeCargar(config, win.location.hostname, guardado || leer())) return;
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push(eventoDatos(nombre, datos, lang));
    }
    function unaVez(clave, nombre, datos) {
      if (vistos[clave] || !puedeCargar(config, win.location.hostname, guardado || leer())) return;
      vistos[clave] = true;
      emitir(nombre, datos);
    }
    function verProducto(id) {
      var item = productoDe(id);
      if (!item) return;
      unaVez('view:' + item.item_id, 'view_item', conConcepto(prepararEvento('view_item', [item], null), id));
    }

    win.MONAD = {
      evento: emitir,
      verProducto: verProducto,
      seleccionarProducto: function (id) {
        var item = productoDe(id);
        if (item) emitir('select_item', conConcepto(prepararEvento('select_item', [item], { id: 'catalogo', nombre: 'Catálogo' }), id));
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

    var aviso = textoAviso(ui, config, reserva);
    var nota = doc.querySelector('#cookies p');
    if (nota) nota.textContent = aviso;
    pintar(doc, ui, config, guardado, function (dato) {
      var punto = posicion();
      guardar(dato);
      aplicar();
      if (guardado.analytics) {
        verPagina();
        verRuta(win.location.pathname);
      }
      quedarse(punto);
      win.requestAnimationFrame(function () { quedarse(punto); });
    }, reserva);
    if (guardado) aplicar();
    if (guardado && guardado.analytics) {
      verPagina();
      verRuta(win.location.pathname);
    }
    escuchar(doc, win, emitir, verProducto, unaVez);

    function verPagina() {
      unaVez('page:' + (win.location.pathname || ''), 'page_view', {
        page_path: String(win.location.pathname || '').slice(0, 120),
        page_title: String(doc.title || '').slice(0, 120)
      });
    }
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
    var base = { enabled: false, gtmId: '', ga4Id: '', domain: 'https://wearmonad.com', adsEnabled: false, preferencesEnabled: false, ui: null };
    if (!nodo) return base;
    try {
      var dato = JSON.parse(nodo.textContent || '{}');
      base.enabled = dato.enabled === true;
      base.gtmId = typeof dato.gtmId === 'string' ? dato.gtmId : '';
      base.ga4Id = typeof dato.ga4Id === 'string' ? dato.ga4Id : '';
      base.domain = typeof dato.domain === 'string' && dato.domain ? dato.domain : base.domain;
      base.adsEnabled = dato.adsEnabled === true;
      base.preferencesEnabled = dato.preferencesEnabled === true;
      base.ui = dato.ui || null;
    } catch (e) {}
    return base;
  }

  function pintar(doc, ui, config, guardado, alGuardar, reserva) {
    function frase(clave) { return (ui && ui[clave]) || (reserva && reserva[clave]) || ''; }
    function estilo() {
      if (doc.getElementById('monad-consent-style')) return;
      var propio = doc.querySelector('script[src*="analytics.js"]');
      if (!propio) return;
      var hoja = doc.createElement('link');
      hoja.id = 'monad-consent-style';
      hoja.rel = 'stylesheet';
      hoja.href = propio.src.replace(/analytics\.js(?:\?.*)?$/, 'analytics.css');
      doc.head.appendChild(hoja);
    }
    var barra = doc.createElement('section');
    barra.className = 'consent';
    barra.setAttribute('role', 'dialog');
    barra.setAttribute('aria-labelledby', 'consent-title');
    barra.innerHTML = '<div class="consent__inner"><p class="consent__brand">MONAD</p><h2 class="consent__title" id="consent-title"></h2><p class="consent__text" data-banner></p><a class="consent__link" data-policy></a><div class="consent__actions"><button type="button" data-rechazar></button><button type="button" data-configurar></button><button type="button" data-aceptar></button></div></div>';
    barra.querySelector('.consent__title').textContent = frase('title');
    barra.querySelector('[data-banner]').textContent = frase('banner');
    barra.querySelector('[data-policy]').textContent = frase('policyLink');
    barra.querySelector('[data-aceptar]').textContent = frase('accept');
    barra.querySelector('[data-rechazar]').textContent = frase('reject');
    barra.querySelector('[data-configurar]').textContent = frase('configure');
    var propio = doc.querySelector('script[src*="analytics.js"]');
    try {
      var urlPolitica = new URL(propio ? propio.src : doc.baseURI, doc.baseURI);
      var idioma = (doc.documentElement.lang || 'es').slice(0, 2);
      if (!/^(es|en|fr)$/.test(idioma)) idioma = 'es';
      urlPolitica.pathname = urlPolitica.pathname.replace(/assets\/analytics\.js$/, idioma + '/cookies/index.html');
      urlPolitica.hash = '';
      barra.querySelector('[data-policy]').href = urlPolitica.href;
    } catch (e) { barra.querySelector('[data-policy]').href = '#cookies'; }

    var dialogo = doc.createElement('div');
    dialogo.className = 'consent__dialog';
    dialogo.hidden = true;
    dialogo.innerHTML = '<div class="consent__panel" role="dialog" aria-modal="true" aria-labelledby="consent-pref-title"><h2 id="consent-pref-title"></h2><p class="consent__text" data-resumen></p><a class="consent__link" data-policy></a><label class="consent__choice"><input type="checkbox" checked disabled><span></span><small></small></label><label class="consent__choice"><input type="checkbox" data-analitica><span></span><small></small></label><label class="consent__choice"><input type="checkbox" data-marketing><span></span><small></small></label><div class="consent__prefs"><button type="button" data-guardar></button><button type="button" data-aceptar-panel></button><button type="button" data-rechazar-panel></button><button type="button" data-cerrar></button></div></div>';
    var panel = dialogo.querySelector('.consent__panel');
    panel.querySelector('[data-policy]').textContent = frase('policyLink');
    panel.querySelector('[data-policy]').href = barra.querySelector('[data-policy]').href;
    var bloques = dialogo.querySelectorAll('.consent__choice');
    bloques[0].querySelector('span').textContent = frase('necessary');
    bloques[0].querySelector('small').textContent = frase('necessaryHelp') + ' ' + frase('always');
    bloques[1].querySelector('span').textContent = frase('analytics');
    bloques[1].querySelector('small').textContent = frase('analyticsHelp');
    bloques[2].querySelector('span').textContent = frase('marketing');
    bloques[2].querySelector('small').textContent = frase('marketingHelp');
    dialogo.querySelector('[data-guardar]').textContent = frase('save');
    dialogo.querySelector('[data-aceptar-panel]').textContent = frase('accept');
    dialogo.querySelector('[data-rechazar-panel]').textContent = frase('reject');
    dialogo.querySelector('[data-cerrar]').textContent = frase('close');
    doc.body.appendChild(barra);
    doc.body.appendChild(dialogo);

    function punto() { return { x: winScroll(doc), y: winScroll(doc, true) }; }
    function restaurar(puntoInicial) {
      var ver = doc.defaultView;
      if (ver && (ver.scrollX !== puntoInicial.x || ver.scrollY !== puntoInicial.y)) ver.scrollTo(puntoInicial.x, puntoInicial.y);
    }
    function cerrarSinMover(puntoInicial) {
      barra.hidden = true;
      dialogo.hidden = true;
      restaurar(puntoInicial);
    }
    function preparar(pedir) {
      var resumen = textoAviso(ui, config, reserva);
      barra.querySelector('.consent__text').textContent = resumen;
      dialogo.querySelector('[data-resumen]').textContent = resumen;
      dialogo.querySelector('#consent-pref-title').textContent = frase('manage');
      dialogo.querySelector('[data-analitica]').checked = !!(guardado && guardado.analytics);
      dialogo.querySelector('[data-marketing]').checked = !!(guardado && guardado.advertising);
    }
    function mostrarBarra(visible) {
      if (visible) estilo();
      preparar(true);
      barra.hidden = !visible;
    }
    function abrir() {
      var inicio = punto();
      estilo();
      preparar(true);
      barra.hidden = true;
      dialogo.hidden = false;
      var destino = dialogo.querySelector('[data-cerrar]');
      if (destino && destino.focus) {
        try { destino.focus({ preventScroll: true }); } catch (e) { destino.focus(); }
      }
      restaurar(inicio);
    }
    function resolver(accion, marcas) {
      var inicio = punto();
      guardado = decidir(config, guardado, accion, marcas);
      alGuardar(guardado);
      cerrarSinMover(inicio);
    }
    barra.querySelector('[data-aceptar]').addEventListener('click', function (e) { e.preventDefault(); resolver('aceptar'); });
    barra.querySelector('[data-rechazar]').addEventListener('click', function (e) { e.preventDefault(); resolver('rechazar'); });
    barra.querySelector('[data-configurar]').addEventListener('click', function (e) { e.preventDefault(); abrir(); });
    dialogo.querySelector('[data-aceptar-panel]').addEventListener('click', function (e) { e.preventDefault(); resolver('aceptar'); });
    dialogo.querySelector('[data-rechazar-panel]').addEventListener('click', function (e) { e.preventDefault(); resolver('rechazar'); });
    dialogo.querySelector('[data-cerrar]').addEventListener('click', function (e) {
      e.preventDefault();
      var inicio = punto();
      dialogo.hidden = true;
      if (faltaDecision(config, guardado)) mostrarBarra(true);
      restaurar(inicio);
    });
    dialogo.querySelector('[data-guardar]').addEventListener('click', function (e) {
      e.preventDefault();
      resolver('guardar', {
        analytics: dialogo.querySelector('[data-analitica]').checked,
        marketing: dialogo.querySelector('[data-marketing]').checked
      });
    });
    doc.addEventListener('click', function (e) {
      var enlace = e.target && e.target.closest ? e.target.closest('a[data-cookie-settings], a[href*="#cookies"]') : null;
      if (!enlace || !enlace.closest('footer, .ft')) return;
      e.preventDefault();
      abrir();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || dialogo.hidden) return;
      var inicio = punto();
      dialogo.hidden = true;
      if (faltaDecision(config, guardado)) mostrarBarra(true);
      restaurar(inicio);
    });
    mostrarBarra(faltaDecision(config, guardado));
  }
  function winScroll(doc, vertical) {
    var ver = doc.defaultView || {};
    return vertical ? (ver.scrollY || ver.pageYOffset || 0) : (ver.scrollX || ver.pageXOffset || 0);
  }

  function escuchar(doc, win, emitir, verProducto, unaVez) {
    var una = unaVez || function () {};
    doc.addEventListener('click', function (e) {
      var nodo = e.target && e.target.closest ? e.target.closest('a, button') : null;
      if (!nodo) return;
      var contacto = contactoDe(nodo.getAttribute('href') || '');
      if (contacto) {
        emitir('contact_click', contacto);
        return;
      }
      if (nodo.hasAttribute('data-lang-switch')) {
        emitir('language_change', { language_to: nodo.getAttribute('data-lang-switch') || '' });
        return;
      }
      if (nodo.closest('[data-amazon-linea]')) {
        var linea = nodo.closest('[data-amazon-linea]').getAttribute('data-amazon-linea');
        var item = productoDe(linea);
        if (item) emitir('amazon_click', conConcepto({ item_id: item.item_id, item_category: item.item_category }, linea));
        return;
      }
      var destino = nodo.getAttribute('href') || '';
      var marca = nodo.hasAttribute('data-sale-model') ? nodo : (nodo.querySelector ? nodo.querySelector('[data-sale-model]') : null);
      if (marca) {
        var elegido = productoDe(marca.getAttribute('data-sale-model'));
        if (elegido) emitir('select_item', conConcepto(prepararEvento('select_item', [elegido], { id: 'modelos', nombre: 'Modelos' }), marca.getAttribute('data-sale-model')));
        return;
      }
      var interes = nodo.tagName === 'A' ? productoDe(destino) : null;
      if (interes) {
        emitir('select_item', conConcepto(prepararEvento('select_item', [interes], { id: 'navegacion', nombre: 'Navegación' }), destino));
        return;
      }
      if (nodo.classList.contains('header-cta') || nodo.classList.contains('cta') || nodo.classList.contains('buy__cta') || nodo.id === 'info-cta') {
        emitir('select_content', { content_type: 'cta', content_id: destino.split('?')[0].slice(0, 80) });
      }
      if (nodo.id === 'btn-camera') emitir('tryon_interaction', conConcepto({ action: 'camera', item_id: 'gafas' }, nodo.getAttribute('data-product-concept')));
      if (nodo.id === 'btn-photo') emitir('tryon_interaction', conConcepto({ action: 'photo', item_id: 'gafas' }, nodo.getAttribute('data-product-concept')));
      if (nodo.hasAttribute('data-model')) emitir('tryon_interaction', conConcepto({ action: 'model', item_id: 'gafas', model: nodo.getAttribute('data-model') }, nodo.getAttribute('data-model')));
    });
    doc.addEventListener('change', function (e) {
      var campo = e.target;
      if (!campo) return;
      if (campo.id === 'ea-interest') {
        var interes = productoDe(campo.value);
        if (interes) emitir('product_interest', conConcepto({ item_id: interes.item_id }, campo.value));
      }
      if (campo.name === 'sale-model') {
        var modelo = productoDe(campo.value);
        if (modelo) emitir('select_item', prepararEvento('select_item', [modelo], { id: 'modelos', nombre: 'Modelos' }));
      }
      if (campo.id === 'btn-upload') emitir('tryon_interaction', { action: 'upload', item_id: 'gafas' });
    });
    doc.addEventListener('monad:waitlist', function (e) {
      var interes = productoDe(e.detail && e.detail.interest);
      var datos = { method: 'waitlist', conversion: false };
      if (interes) datos.item_id = interes.item_id;
      emitir('sign_up', conConcepto(datos, e.detail && e.detail.interest));
    });
    doc.addEventListener('monad:support', function () {
      emitir('support_request', { method: 'support', conversion: false });
    });
    doc.addEventListener('monad:confirmed', function (e) {
      if (!aceptaGenerateLead(e.detail)) return;
      una('lead:' + e.detail.leadEventId, 'generate_lead', { method: 'waitlist' });
    });
    [].forEach.call(doc.querySelectorAll('video[data-card-video]'), function (video) {
      var source = video.querySelector('source');
      var id = videoDe(source && source.getAttribute('src'));
      if (!id) return;
      var datos = { video_id: id };
      if (id === 'pulsera') datos.product_concept = 'band';
      video.addEventListener('play', function () { una('video-start:' + id, 'product_video_start', datos); });
      video.addEventListener('ended', function () { una('video-end:' + id, 'product_video_complete', datos); });
    });
    ['#vision', '#wellness'].forEach(function (sel) {
      if (doc.querySelector(sel)) verProducto(sel === '#vision' ? 'gafas' : 'anillo');
    });
  }

  return { hostOficial: hostOficial, idGtmOficial: idGtmOficial, puedeCargar: puedeCargar, urlDeCarga: urlDeCarga, estadoConsentimiento: estadoConsentimiento, serviciosOpcionales: serviciosOpcionales, faltaDecision: faltaDecision, textoAviso: textoAviso, decidir: decidir, limpiarCookiesAnaliticas: limpiarCookiesAnaliticas, sanear: sanear, productoDe: productoDe, conceptoDe: conceptoDe, eventoDatos: eventoDatos, contactoDe: contactoDe, videoDe: videoDe, aceptaGenerateLead: aceptaGenerateLead, rutaSinMedicion: rutaSinMedicion, urlSinToken: urlSinToken, prepararEvento: prepararEvento, iniciar: iniciar };
});
