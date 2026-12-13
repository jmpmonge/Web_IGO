'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const importer = require('./import-keywords');
const panel = require('./panel');

const WEB = path.resolve(__dirname, '..', '..');
const ENTREGA = path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13');
const inc = JSON.parse(fs.readFileSync(path.join(ENTREGA, 'incorporacion.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, 'registry.json'), 'utf8'));
const site = JSON.parse(fs.readFileSync(path.join(WEB, 'scripts', 'site.json'), 'utf8'));

test('la entrega original sigue intacta y las candidatas no cambian', () => {
  const zip = fs.readFileSync(path.join(ENTREGA, 'monad-seo-entrega.zip'));
  const hash = require('crypto').createHash('sha256').update(zip).digest('hex');
  assert.equal(hash, 'f3541e7d8796d43884f55dbc3827a3b027b07c27e295f17c8da53796efb39acc');
  assert.equal(hash, inc.huella);
  const candidatas = fs.readFileSync(path.join(WEB, '..', 'seo', 'analisis', 'investigacion.js'), 'utf8');
  assert.equal((candidatas.match(/\["[^"]+",\s*"(?:es|en|fr)"/g) || []).length, 144);
  const pipeline = JSON.parse(fs.readFileSync(path.join(WEB, '..', 'seo', 'analisis', 'pipeline', 'competidores.json'), 'utf8'));
  assert.equal(pipeline.competidores.length, 5);
});

test('el importador conserva la procedencia y no duplica', () => {
  const file = path.join(ENTREGA, 'importable', 'observaciones-compatibles.json');
  const rows = importer.parse(fs.readFileSync(file, 'utf8'), file);
  assert.equal(rows.length, 351);
  assert.equal(inc.observacionesImportadas, 351);
  assert.deepEqual(inc.porFuente, { 'Google Trends': 188, 'Google Trends related': 19, 'WebSearch SERP cloud': 144 });
  const once = importer.merge(registry, rows);
  const twice = importer.merge(once, rows);
  assert.equal(once.research.length, registry.research.length);
  assert.equal(twice.research.length, once.research.length);
  assert.equal(registry.keywords.length, 0);
  assert.equal(registry.research.every((row) => row.validation === 'importada' && row.volume == null && row.difficulty == null && row.adsCompetition == null), true);
  const previas = registry.research.filter((row) => !String(row.source).startsWith('Bing '));
  assert.equal(previas.length, 351);
  assert.equal(previas.every((row) => !row.trend && row.bingImpressions === undefined), true);
  const web = registry.research.filter((row) => row.source === 'WebSearch SERP cloud');
  assert.equal(web.length, 144);
  assert.equal(web.every((row) => row.market === ''), true);
  assert.equal(registry.pages.home.locales.es.title, 'MONAD — Gafas inteligentes, pulsera y anillo');
  assert.equal(registry.pages.home.locales.es.h1, 'Tecnología para llevar');
});

test('los interruptores siguen apagados y la auditoría no simula una API', () => {
  assert.equal(site.seo.publish, false);
  assert.equal(site.analytics.enabled, false);
  assert.equal(site.analytics.adsEnabled, false);
  assert.equal(registry.integrations.searchConsole.connected, false);
  assert.equal(registry.integrations.searchConsole.apiConnected, false);
  assert.equal(registry.integrations.searchConsole.audit.sitemapsSubmitted, 0);
  assert.equal(registry.integrations.searchConsole.audit.organicPerformance, 'sin filas observadas');
  assert.equal(registry.integrations.searchConsole.audit.localModuleApi, false);
  assert.equal(registry.integrations.analytics.enabled, false);
  assert.equal(registry.integrations.analytics.connected, false);
  assert.equal(registry.integrations.analytics.audit.propertyId, '566159681');
  assert.equal(registry.integrations.analytics.audit.streamId, '16435696764');
  assert.equal(registry.integrations.analytics.audit.measurementId, 'G-RR0S2QTXYE');
  assert.equal(registry.integrations.analytics.audit.dataSharing.review, 'pendiente');
  assert.equal(registry.integrations.analytics.audit.searchConsoleLink, 'existente desde 2026-11-28');
  assert.equal(registry.integrations.analytics.audit.localModuleApi, false);
  assert.equal(registry.integrations.bing.verified, true);
  assert.equal(registry.integrations.bing.connected, false);
  assert.equal(registry.integrations.tagManager.published, false);
  assert.equal(registry.integrations.tagManager.installed, false);
  assert.equal(registry.integrations.hosting.deployed, false);
});

test('competidores, tendencias y estrategia no inventan métricas ni cambian la web', () => {
  assert.equal(inc.competidores.length, 18);
  const clase = Object.fromEntries(inc.competidores.map((item) => [item.nombre, item.clase]));
  assert.equal(clase.Xreal, 'indirecto');
  assert.equal(clase.Rokid, 'referencia tecnológica');
  assert.equal(clase['Brilliant Labs'], 'referencia tecnológica');
  assert.equal(clase.Oura, 'directo');
  assert.equal(inc.competidores.every((item) => item.metricasComerciales == null), true);
  assert.equal(inc.competidores.every((item) => !/completamente auditad|auditoría completa del sitio/.test(item.acceso)), true);
  assert.match(inc.competidores.find((item) => item.nombre === 'Ray-Ban Meta').acceso, /No es una auditoría completa/);
  assert.match(inc.competidores.find((item) => item.nombre === 'Bose Frames').acceso, /no están auditadas/);
  assert.equal(inc.seriesSinDatos.length, 1);
  assert.equal(inc.descubiertas.relacionadasRechazadas, 428);
  assert.equal(inc.estrategia.every((item) => item.aplicada === false), true);
  assert.notEqual(inc.estrategia.find((item) => item.pagina === 'home' && item.lang === 'es').tituloPropuesto, registry.pages.home.locales.es.title);
  const soporte = inc.estrategia.find((item) => item.pagina === 'soporte' && item.lang === 'es');
  assert.equal(soporte.urlReal, '/es/support/');
  assert.equal(soporte.aplicada, false);
  const nombres = ['MONAD_CONFIG_DIR', 'MONAD_GSC_CREDENTIALS', 'MONAD_GA4_CREDENTIALS', 'BING_WEBMASTER_API_KEY', 'MONAD_BING_API_KEY', 'BING_WEBMASTER_API_KEY_FILE', 'GOOGLE_OAUTH_CLIENT_FILE', 'GOOGLE_OAUTH_TOKEN_FILE'];
  const previo = {};
  nombres.forEach((nombre) => { previo[nombre] = process.env[nombre]; });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monad-seo-vacio-'));
  process.env.MONAD_CONFIG_DIR = dir;
  nombres.forEach((nombre) => { if (nombre !== 'MONAD_CONFIG_DIR') delete process.env[nombre]; });
  try {
    const panelData = panel.construir();
    const previas = registry.research.filter((row) => !String(row.source).startsWith('Bing '));
    assert.equal(panelData.investigacion.observacionesImportadas, previas.length);
    assert.equal(panelData.competidores.trafico, null);
    assert.equal(panelData.busquedaIa.posicionamiento, null);
    assert.equal(panelData.integraciones.adaptadores.searchConsole.connected, false);
    assert.equal(panelData.resumen.analitica, 'desactivada');
  } finally {
    nombres.forEach((nombre) => {
      if (previo[nombre] === undefined) delete process.env[nombre];
      else process.env[nombre] = previo[nombre];
    });
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
