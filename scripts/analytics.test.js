'use strict';
const assert = require('assert');
const politica = require('./analytics');
const navegador = require('../assets/analytics');

const config = { enabled: false, gtmId: 'GTM-W5DJVRVL', ga4Id: 'G-RR0S2QTXYE', domain: 'https://wearmonad.com', adsEnabled: false };
const activo = Object.assign({}, config, { enabled: true });

assert.strictEqual(politica.puedeCargar(config, 'wearmonad.com', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(activo, 'localhost', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(activo, '127.0.0.1', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(activo, 'wearmonad.com', { analytics: false }), false);
assert.strictEqual(politica.puedeCargar(activo, 'www.wearmonad.com', { analytics: true }), true);
assert.strictEqual(politica.puedeCargar(Object.assign({}, activo, { gtmId: 'GTM-N656B4XV' }), 'wearmonad.com', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(Object.assign({}, activo, { gtmId: '' }), 'wearmonad.com', { analytics: true }), false);
assert.strictEqual(politica.urlDeCarga(config, 'wearmonad.com', { analytics: true }), '');
assert.strictEqual(politica.urlDeCarga(activo, 'wearmonad.com', { analytics: false }), '');
assert.strictEqual(politica.urlDeCarga(activo, 'wearmonad.com', { analytics: true }), 'https://www.googletagmanager.com/gtm.js?id=GTM-W5DJVRVL');
assert.deepStrictEqual(politica.estadoConsentimiento(activo, { analytics: true, advertising: true }), {
  analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  functionality_storage: 'denied', personalization_storage: 'denied', security_storage: 'granted'
});
assert.strictEqual(politica.estadoConsentimiento(activo, { analytics: false, advertising: false }).analytics_storage, 'denied');
assert.strictEqual(politica.estadoConsentimiento(Object.assign({}, activo, { adsEnabled: true }), { analytics: true, advertising: true }).ad_storage, 'granted');

const html = politica.fragmento(config, '../', { es: { title: 'Cookies' } });
const consentimiento = require('fs').readFileSync(require('path').join(__dirname, '../assets/consent-default.js'), 'utf8');
assert.ok(html.includes('assets/consent-default.js'));
assert.ok(consentimiento.includes("analytics_storage: 'denied'"));
assert.ok(consentimiento.includes("ad_storage: 'denied'"));
assert.ok(consentimiento.includes("ad_user_data: 'denied'"));
assert.ok(consentimiento.includes("ad_personalization: 'denied'"));
assert.ok(consentimiento.includes("functionality_storage: 'denied'"));
assert.ok(consentimiento.includes("personalization_storage: 'denied'"));
assert.ok(consentimiento.includes("security_storage: 'granted'"));
assert.ok(!html.includes('googletagmanager.com'));
assert.ok(!html.includes('google-analytics.com'));
const conPropiedad = politica.fragmento(Object.assign({}, config, { ga4PropertyId: '566159681', ga4StreamId: '16435696764' }), '../', { es: { title: 'Cookies' } });
assert.ok(conPropiedad.includes('GTM-W5DJVRVL'));
assert.ok(conPropiedad.includes('"enabled":false'));
assert.ok(!conPropiedad.includes('566159681'));
assert.ok(!conPropiedad.includes('16435696764'));
assert.ok(!html.includes('gtag/js'));
assert.ok(!html.includes('analytics.css'));

assert.strictEqual(navegador.puedeCargar(activo, 'wearmonad.com', null), false);
assert.deepStrictEqual(navegador.sanear({ email: 'a@b.c', item_id: 'gafas', items: [{ item_id: 'anillo', email: 'a@b.c' }] }), {
  item_id: 'gafas',
  items: [{ item_id: 'anillo' }]
});
assert.strictEqual(navegador.productoDe('IGO Vision').item_id, 'gafas');
assert.strictEqual(navegador.productoDe('IGO Wellness').item_id, 'anillo');
assert.strictEqual(navegador.productoDe('pulsera').item_id, 'pulsera');
const vistoItem = navegador.prepararEvento('view_item', [navegador.productoDe('gafas')], null);
assert.strictEqual(vistoItem.items[0].item_id, 'gafas');
assert.strictEqual(vistoItem.item_list_id, undefined);
assert.strictEqual(vistoItem.value, undefined);
const elegido = navegador.prepararEvento('select_item', [navegador.productoDe('anillo')], { id: 'navegacion', nombre: 'Navegación' });
assert.strictEqual(elegido.item_list_id, 'navegacion');
assert.strictEqual(elegido.item_list_name, 'Navegación');
assert.strictEqual(elegido.items[0].index, 0);
assert.strictEqual(elegido.items[0].item_id, 'anillo');
const lista = navegador.prepararEvento('view_item_list', [navegador.productoDe('gafas'), navegador.productoDe('anillo')], { id: 'productos', nombre: 'Productos' });
assert.strictEqual(lista.items.length, 2);
assert.strictEqual(lista.items[1].item_list_name, 'Productos');
var jar = [];
var doc = { location: { hostname: 'wearmonad.com' } };
Object.defineProperty(doc, 'cookie', {
  get: function () { return '_ga=1; _gid=2; idioma=es'; },
  set: function (v) { jar.push(v); }
});
navegador.limpiarCookiesAnaliticas(doc);
assert.ok(jar.some(function (v) { return v.indexOf('_ga=') === 0 && v.indexOf('Max-Age=0') > 0; }));
assert.ok(jar.some(function (v) { return v.indexOf('_gid=') === 0; }));
assert.ok(!jar.some(function (v) { return v.indexOf('idioma=') === 0; }));

const visto = {};
function unaVez(clave) {
  if (visto[clave]) return false;
  visto[clave] = true;
  return true;
}
assert.strictEqual(unaVez('view:gafas'), true);
assert.strictEqual(unaVez('view:gafas'), false);

for (const nombre of ['view_item', 'select_item', 'generate_lead', 'amazon_click', 'tryon_interaction']) {
  for (const id of ['vision_casual', 'vision_sport', 'band', 'ring']) {
    const evento = navegador.eventoDatos(nombre, { item_id: id, product_concept: id }, 'es');
    assert.strictEqual(evento.product_concept, id);
  }
}
assert.strictEqual(navegador.eventoDatos('view_item', { item_id: 'gafas' }, 'es').product_concept, undefined);
assert.strictEqual(navegador.eventoDatos('tryon_interaction', { action: 'model', model: 'vision_sport' }, 'es').product_concept, 'vision_sport');
const comercial = navegador.eventoDatos('generate_lead', { method: 'early_access', token: 'secreto', utm_source: 'ig' }, 'es');
assert.strictEqual(comercial.token, undefined);
assert.strictEqual(comercial.utm_source, 'ig');
assert.strictEqual(navegador.rutaSinMedicion('/es/confirm'), true);
assert.strictEqual(navegador.rutaSinMedicion('/es/unsubscribe'), true);
assert.strictEqual(navegador.rutaSinMedicion('/recuperacion'), true);
assert.strictEqual(navegador.rutaSinMedicion('/es/index.html'), false);
assert.strictEqual(navegador.urlSinToken('https://wearmonad.com/es/confirm?token=abc&utm_source=ig&utm_campaign=lanzamiento'), '/es/confirm?utm_source=ig&utm_campaign=lanzamiento');

const apagado = { enabled: false, adsEnabled: false };
const soloMedicion = { enabled: true, adsEnabled: false };
const ambos = { enabled: true, adsEnabled: true };
const textos = navegador.textoAviso({}, apagado, {
  textIdle: 'sin analisis ni publicidad',
  textNecessary: 'solo necesarias',
  textAnalytics: 'analiticas si aceptas',
  textAds: 'publicidad si aceptas'
});
assert.strictEqual(textos, 'sin analisis ni publicidad');
assert.strictEqual(textos.includes('analiticas'), false);
assert.strictEqual(navegador.textoAviso({}, soloMedicion, {
  textNecessary: 'solo necesarias',
  textAnalytics: 'analiticas si aceptas',
  textAds: 'publicidad si aceptas'
}), 'solo necesarias analiticas si aceptas');
assert.strictEqual(navegador.faltaDecision(apagado, null), false);
assert.strictEqual(navegador.faltaDecision(soloMedicion, null), true);
assert.strictEqual(navegador.faltaDecision(soloMedicion, { asked: { analytics: true, advertising: false } }), false);
assert.strictEqual(navegador.faltaDecision(ambos, { asked: { analytics: true, advertising: false } }), true);
const aceptado = navegador.decidir(soloMedicion, null, 'aceptar');
assert.strictEqual(aceptado.analytics, true);
assert.strictEqual(aceptado.advertising, false);
assert.strictEqual(aceptado.asked.advertising, false);
const rechazado = navegador.decidir(ambos, null, 'rechazar');
assert.strictEqual(rechazado.analytics, false);
assert.strictEqual(rechazado.advertising, false);
assert.strictEqual(rechazado.asked.analytics, true);
const guardado = navegador.decidir(ambos, null, 'guardar', { analytics: false, advertising: true });
assert.strictEqual(guardado.analytics, false);
assert.strictEqual(guardado.advertising, true);
assert.strictEqual(navegador.estadoConsentimiento(soloMedicion, aceptado).analytics_storage, 'granted');
assert.strictEqual(navegador.estadoConsentimiento(soloMedicion, aceptado).ad_storage, 'denied');

console.log('analytics: ok');
