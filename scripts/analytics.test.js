'use strict';
const assert = require('assert');
const politica = require('./analytics');
const navegador = require('../assets/analytics');

const config = { enabled: false, gtmId: 'GTM-N656B4XV', ga4Id: 'G-RR0S2QTXYE', domain: 'https://wearmonad.com', adsEnabled: false };
const activo = Object.assign({}, config, { enabled: true });

assert.strictEqual(politica.puedeCargar(config, 'wearmonad.com', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(activo, 'localhost', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(activo, '127.0.0.1', { analytics: true }), false);
assert.strictEqual(politica.puedeCargar(activo, 'wearmonad.com', { analytics: false }), false);
assert.strictEqual(politica.puedeCargar(activo, 'www.wearmonad.com', { analytics: true }), true);
assert.deepStrictEqual(politica.estadoConsentimiento(activo, { analytics: true, advertising: true }), {
  analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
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
assert.ok(!html.includes('googletagmanager.com'));
assert.ok(!html.includes('google-analytics.com'));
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

const fuenteConsentimiento = require('fs').readFileSync(require('path').join(__dirname, '../assets/analytics.js'), 'utf8');
assert.ok(!fuenteConsentimiento.includes('consent__manage'));
assert.ok(fuenteConsentimiento.includes("closest('[data-consent-open]')"));
assert.ok(fuenteConsentimiento.includes('data-aceptar'));
assert.ok(fuenteConsentimiento.includes('data-rechazar'));
assert.ok(fuenteConsentimiento.includes("analytics: false, advertising: false"));
const paginas = require('fs').readdirSync(require('path').join(__dirname, '../src'), { recursive: true })
  .filter((nombre) => String(nombre).endsWith('.html'));
assert.ok(paginas.length >= 8);
paginas.forEach((nombre) => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '../src', nombre), 'utf8');
  assert.ok(html.includes('data-consent-open'), 'falta el enlace de cookies en ' + nombre);
});
assert.ok(require('fs').readFileSync(require('path').join(__dirname, '../probador/index.html'), 'utf8').includes('data-consent-open'));

console.log('analytics: ok');
