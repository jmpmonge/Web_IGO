'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const navegador = require('../../assets/analytics');
const gtm = require('./gtm-validar');
const adaptadores = require('./adaptadores');
const lanzamiento = require('./lanzamiento');
const panel = require('./panel');
const jsonld = require('./jsonld');

const registry = JSON.parse(fs.readFileSync(path.join(__dirname, 'registry.json'), 'utf8'));
const UUID = '550e8400-e29b-41d4-a716-446655440000';

test('los eventos no llevan datos personales y generate_lead espera al servidor', () => {
  const lead = navegador.eventoDatos('generate_lead', { method: 'waitlist', email: 'a@b.c', hrv: 40, sueño: 7, utm_source: 'ig' }, 'es');
  assert.equal(lead.email, undefined);
  assert.equal(lead.hrv, undefined);
  assert.equal(lead['sueño'], undefined);
  assert.equal(lead.utm_source, 'ig');
  assert.equal(lead.method, 'waitlist');
  const vista = navegador.eventoDatos('page_view', { page_path: '/es/', page_title: 'MONAD', page_location: 'https://wearmonad.com/es/?email=a@b.c' }, 'es');
  assert.equal(vista.page_path, '/es/');
  assert.equal(vista.page_location, undefined);
  const contacto = navegador.contactoDe('mailto:info@wearmonad.com');
  assert.equal(contacto.contact_id, 'info');
  assert.equal(JSON.stringify(contacto).includes('@'), false);
  assert.equal(navegador.videoDe('../../assets/videos/card_pulsera_monad.mp4'), 'pulsera');
  assert.equal(navegador.aceptaGenerateLead({ firstConfirmation: true }), false);
  assert.equal(navegador.aceptaGenerateLead({ firstConfirmation: false, leadEventId: UUID }), false);
  assert.equal(navegador.aceptaGenerateLead({ firstConfirmation: true, leadEventId: UUID }), true);
  assert.equal(navegador.puedeCargar({ enabled: false, gtmId: 'GTM-W5DJVRVL' }, 'wearmonad.com', { analytics: true }), false);
  assert.equal(navegador.urlDeCarga({ enabled: true, gtmId: 'GTM-W5DJVRVL', domain: 'https://wearmonad.com', adsEnabled: true }, 'localhost', { analytics: true, advertising: true }), '');
});

test('el JSON de Tag Manager tiene que cumplir el contrato y no se publica', () => {
  const bueno = gtm.validarExportacion({
    publicId: 'GTM-W5DJVRVL',
    measurementId: 'G-RR0S2QTXYE',
    send_page_view: false,
    tag: [{ eventName: 'page_view' }]
  });
  assert.equal(bueno.compatible, true);
  assert.equal(bueno.publicar, false);
  const malo = gtm.validarExportacion({ publicId: 'GTM-N656B4XV', tag: [{ eventName: 'compra_secreta' }] });
  assert.equal(malo.compatible, false);
  const oficial = gtm.validarArchivo(path.join(__dirname, 'gtm', 'GTM-W5DJVRVL.official-export.json'));
  assert.equal(oficial.compatible, true);
  assert.equal(oficial.publicar, false);
  assert.equal(oficial.formato, 'google-oficial');
  assert.equal(oficial.pageView, 'automatico');
  assert.equal(oficial.exportacionSinCambios, true);
  assert.equal(oficial.errores.length, 0);
});

test('los adaptadores no consultan ni inventan ceros', async () => {
  const previaGsc = process.env.MONAD_GSC_CREDENTIALS;
  const previaGa4 = process.env.MONAD_GA4_CREDENTIALS;
  const previaConfig = process.env.MONAD_CONFIG_DIR;
  const previaBing = process.env.BING_WEBMASTER_API_KEY;
  process.env.MONAD_CONFIG_DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'monad-seo-vacio-'));
  delete process.env.MONAD_GSC_CREDENTIALS;
  delete process.env.MONAD_GA4_CREDENTIALS;
  delete process.env.BING_WEBMASTER_API_KEY;
  const estado = adaptadores.estadoTodo();
  assert.equal(estado.searchConsole.connected, false);
  assert.equal(estado.searchConsole.lastQuery, null);
  assert.equal(estado.searchConsole.caducidad, null);
  assert.equal(estado.analytics.rows, null);
  assert.equal(estado.analytics.caducidad, null);
  assert.equal(estado.bing.connected, false);
  const gsc = await adaptadores.consultar('searchConsole');
  const ga4 = await adaptadores.consultar('analytics');
  assert.equal(gsc.connected, false);
  assert.equal(gsc.lastQuery, null);
  assert.equal(ga4.connected, false);
  assert.equal(ga4.lastQuery, null);
  const falso = path.join('/tmp', 'monad-seo-sa-prueba.json');
  fs.writeFileSync(falso, JSON.stringify({ type: 'service_account', private_key: 'aplazada' }));
  process.env.MONAD_GSC_CREDENTIALS = falso;
  const rechazada = await adaptadores.consultar('searchConsole');
  fs.rmSync(falso, { force: true });
  assert.equal(rechazada.connected, false);
  assert.match(rechazada.bloqueo, /Cuenta de servicio aplazada/);
  if (previaGsc === undefined) delete process.env.MONAD_GSC_CREDENTIALS;
  else process.env.MONAD_GSC_CREDENTIALS = previaGsc;
  if (previaGa4 === undefined) delete process.env.MONAD_GA4_CREDENTIALS;
  else process.env.MONAD_GA4_CREDENTIALS = previaGa4;
  if (previaConfig === undefined) delete process.env.MONAD_CONFIG_DIR;
  else process.env.MONAD_CONFIG_DIR = previaConfig;
  if (previaBing === undefined) delete process.env.BING_WEBMASTER_API_KEY;
  else process.env.BING_WEBMASTER_API_KEY = previaBing;
  const filas = adaptadores.importarManual('searchConsole', [{ source: 'exportacion manual', consulted: '2026-12-01', clicks: 3, query: 'monad' }]);
  assert.equal(filas.connected, false);
  assert.equal(filas.imported[0].clicks, 3);
  assert.throws(() => adaptadores.importarManual('bing', [{ clicks: 0 }]));
});

test('el lanzamiento mantiene las autorizaciones separadas y apagadas', () => {
  const informe = lanzamiento.afirmarApagado();
  assert.equal(informe.puedeLanzar, false);
  assert.equal(informe.autorizaciones.publicarWeb, false);
  assert.equal(informe.autorizaciones.activarIndexacion, false);
  assert.equal(informe.autorizaciones.enviarSitemap, false);
  assert.equal(informe.autorizaciones.publicarTagManager, false);
  assert.equal(informe.autorizaciones.activarAnalitica, false);
  assert.equal(informe.autorizaciones.activarPublicidad, false);
  assert.equal(informe.independientes, true);
  assert.equal(informe.puedeLanzar, false);
  assert.equal(informe.candidato, 'MONAD SEO 1.0 RC');
  assert.equal(informe.cierre.puedeLanzar, false);
  assert.equal(informe.cierre.alcance, 'local');
});

test('WebPage usa datos reales y Offer sigue inactivo', () => {
  const home = jsonld.homeGraph('https://wearmonad.com', registry, { lang: 'es', title: 'MONAD', description: 'Texto real' });
  assert.deepEqual(home['@graph'].map((item) => item['@type']), ['Organization', 'WebSite', 'WebPage']);
  assert.equal(JSON.stringify(home).includes('price'), false);
  assert.equal(JSON.stringify(home).includes('aggregateRating'), false);
  const offer = registry.structuredData.types.find((item) => item.type === 'Offer');
  const article = registry.structuredData.types.find((item) => item.type === 'Article');
  assert.equal(offer.active, false);
  assert.equal(article.active, false);
  const webpage = home['@graph'][2];
  assert.equal(webpage.inLanguage, 'es');
  assert.equal(webpage.isPartOf['@id'], home['@graph'][1]['@id']);
});

test('la consola no puede encender la indexacion', () => {
  assert.throws(() => panel.aplicar({ pageId: 'home', lang: 'es', publish: true, fields: { title: 'Hola' } }, registry));
  const copia = JSON.parse(JSON.stringify(registry));
  const resultado = panel.aplicar({ pageId: 'home', lang: 'es', fields: { title: 'MONAD — Gafas, pulsera y anillo' } }, copia);
  assert.equal(resultado.locale.validation, 'borrador');
  assert.equal(resultado.indexacion, 'sin cambios');
  assert.equal(copia.pages.home.indexDecision, registry.pages.home.indexDecision);
});

test('las impresiones de Bing no rellenan el volumen', () => {
  const cero = registry.research.find((row) => row.term === 'anillo monad' && row.market === 'ES' && row.source === 'Bing Webmaster API GetKeyword');
  assert.ok(cero);
  assert.equal(cero.bingImpressions, 0);
  assert.equal(cero.volume, undefined);
  assert.equal(cero.bingImpressionsDisplayed === undefined || typeof cero.bingImpressionsDisplayed === 'string', true);
});

test('la seleccion no se presenta como volumen ni como demanda de marca', () => {
  ['home', 'vision', 'wellness'].forEach((id) => {
    const seleccion = registry.pages[id].seleccion;
    assert.equal(seleccion.validadaPorVolumen, false);
    assert.equal(seleccion.entidadDeMarca.demandaDemostrada, false);
    assert.equal(seleccion.entidadDeMarca.nombre, 'MONAD');
    ['es', 'en', 'fr'].forEach((lang) => {
      const palabras = seleccion.idiomas[lang].palabras;
      assert.equal(palabras.some((item) => item.objetivo && item.entidadDeMarca), false);
      assert.equal(palabras.some((item) => item.volume !== undefined || item.difficulty !== undefined), false);
      assert.equal(palabras.every((item) => item.observada === true), true);
    });
  });
  const marca = registry.pages.home.seleccion.idiomas.es.palabras.find((item) => item.termino === 'monad');
  assert.equal(marca.objetivo, false);
  assert.equal(marca.entidadDeMarca, true);
  assert.equal(registry.keywords.length, 0);
  const bing = registry.research.filter((row) => String(row.source).startsWith('Bing '));
  const previas = registry.research.filter((row) => !String(row.source).startsWith('Bing '));
  assert.equal(previas.length, 351);
  assert.equal(bing.length, 4989);
});
