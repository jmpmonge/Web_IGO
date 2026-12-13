'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const policy = require('./policy');
const emit = require('./emit');
const validate = require('./validate');
const importer = require('./import-keywords');

const WEB = path.resolve(__dirname, '..', '..');
const site = JSON.parse(fs.readFileSync(path.join(WEB, 'scripts', 'site.json'), 'utf8'));
const seo = policy.normalize(site.seo);
const pages = [{ id: 'home', file: 'index.html' }, { id: 'sale', file: 'sale/index.html' }];
const draft = policy.normalize({ publish: false, pages: { home: { provisional: false, index: true, follow: true } } });

test('S1 robots deja leer el noindex', () => {
  assert.equal(site.seo.publish, false);
  const robots = emit.robotsTxt(seo, site.siteUrl);
  assert.match(robots, /Allow: \/\n/);
  assert.equal(robots.includes('Disallow:'), false);
  assert.equal(robots.includes('Sitemap:'), false);
  assert.equal(policy.robotsDirective(seo, { id: 'home' }), 'noindex, follow');
});

test('S2 el sitemap público solo lista lo indexable', () => {
  const doc = emit.sitemapDocument({ siteUrl: site.siteUrl, seo, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert.equal(doc.count, 0);
  assert.equal(doc.xml.includes('<loc>'), false);
  const launch = emit.launchDocument({ siteUrl: site.siteUrl, seo, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert.equal(launch.count, 3);
  assert.match(launch.xml, /<loc>https:\/\/wearmonad.com\/es\/<\/loc>/);
  assert.equal(launch.xml.includes('/sale/'), false);
  assert.equal(launch.xml.includes('/blog/'), false);
  assert.match(launch.xml, /hreflang="x-default" href="https:\/\/wearmonad.com\/en\/"/);
  assert.equal(policy.robotsDirective(seo, { id: 'home' }), 'noindex, follow');
});

test('S3 la canónica usa el dominio y sigue siendo relativa si falta', () => {
  assert.equal(site.siteUrl, 'https://wearmonad.com');
  assert.equal(emit.hubHref('index.html', site.siteUrl), 'https://wearmonad.com/');
  assert.equal(emit.hubHref('index.html', ''), '../index.html');
});

test('S4 hreflang cubre en, es, fr y x-default es la versión inglesa', () => {
  assert.equal(emit.langHref('index.html', 'es'), '../es/index.html');
  assert.equal(emit.langHref('index.html', 'fr'), '../fr/index.html');
  assert.equal(emit.hubHref('sale/index.html', ''), '../../index.html');
  assert.equal(emit.xDefaultHref('vision/index.html', site.siteUrl), 'https://wearmonad.com/en/vision/');
  assert.equal(emit.xDefaultHref('index.html', ''), '../en/index.html');
});

test('S5 Open Graph no finge una URL absoluta', () => {
  const build = fs.readFileSync(path.join(WEB, 'scripts', 'build.js'), 'utf8');
  assert.match(build, /property="og:title"/);
  assert.match(build, /property="og:description"/);
  assert.match(build, /property="og:image"/);
  assert.match(build, /if \(siteUrl\) out.push\('<meta property="og:url"/);
  const dist = path.join(WEB, 'dist', 'en', 'index.html');
  if (fs.existsSync(dist)) {
    const html = fs.readFileSync(dist, 'utf8');
    assert.match(html, /property="og:title"/);
    assert.match(html, /property="og:url" content="https:\/\/wearmonad.com\//);
  }
});

test('S6 la tarjeta social está en la plantilla', () => {
  const build = fs.readFileSync(path.join(WEB, 'scripts', 'build.js'), 'utf8');
  assert.match(build, /name="twitter:card"/);
  assert.match(build, /name="twitter:image"/);
  const dist = path.join(WEB, 'dist', 'en', 'index.html');
  if (fs.existsSync(dist)) {
    const html = fs.readFileSync(dist, 'utf8');
    assert.match(html, /name="twitter:card"/);
    assert.match(html, /name="twitter:image"/);
  }
});

test('S7 la portada tiene un solo h1', () => {
  const home = fs.readFileSync(path.join(WEB, 'src', 'index.html'), 'utf8');
  assert.equal((home.match(/<h1[\s>]/g) || []).length, 1);
});

test('S8 no hay JSON-LD de producto', () => {
  const home = fs.readFileSync(path.join(WEB, 'src', 'index.html'), 'utf8');
  assert.equal(home.includes('"@type"'), false);
  const registry = validate.loadRegistry(path.join(__dirname, 'registry.json'));
  assert.equal(registry.schemaTypes.length, 0);
  assert.equal(registry.structuredData.types.find((item) => item.type === 'Product').active, false);
  assert.equal(registry.structuredData.types.find((item) => item.type === 'Offer').active, false);
  assert.equal(registry.structuredData.types.find((item) => item.type === 'VideoObject').active, false);
});

test('S9 una afirmación confirmada sin fuente no entra', () => {
  assert.throws(() => validate.assertRegistry({
    version: 1, languages: ['es', 'en', 'fr'], keywords: [], clusters: [], categories: [],
    schemaTypes: [], images: [], editorial: [],
    claims: [{ kind: 'confirmed', statement: 'Sin fuente' }]
  }, new Set(['home'])), /https source/);
});

test('S10 el registro de palabras sigue vacío', () => {
  const registry = validate.loadRegistry(path.join(__dirname, 'registry.json'));
  const inc = JSON.parse(fs.readFileSync(path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13', 'incorporacion.json'), 'utf8'));
  assert.equal(registry.keywords.length, 0);
  assert.equal(registry.clusters.length, 0);
  assert.equal(registry.claims.length, 0);
  const cierre = JSON.parse(fs.readFileSync(path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13', 'cierre.json'), 'utf8'));
  const previas = registry.research.filter((row) => !String(row.source || '').startsWith('Bing '));
  assert.equal(previas.length, inc.observacionesImportadas);
  assert.equal(registry.research.length - previas.length, cierre.filasBing);
  assert.equal(registry.research.every((row) => row.validation === 'importada'), true);
  assert.throws(() => importer.rowFrom({ term: 'anillo', lang: 'es', volume: 100 }, 1), /source/);
  const row = importer.rowFrom({ term: 'anillo inteligente', lang: 'es', source: 'https://example.com/research', consulted: '2026-12-12' }, 1);
  assert.equal(row.validation, 'importada');
  assert.equal(row.volume, undefined);
  assert.throws(() => validate.assertRegistry(Object.assign({}, registry, {
    research: [{ term: 'anillo', lang: 'es', source: 'https://example.com/research', consulted: '2026-12-12', validation: 'validado' }]
  }), new Set(Object.keys(registry.pages))), /not a validated keyword/);
});

test('S11 no se admite una ruta que el build no emite', () => {
  assert.throws(() => policy.assertConfig(
    policy.normalize({ pages: { tienda: { provisional: true, index: false, follow: true } } }),
    [{ id: 'home', file: 'index.html' }]
  ), /tienda/);
});

test('S12 un título vacío no es válido y la longitud solo avisa', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'seo-s12-'));
  const vacio = path.join(dir, 'en', 'index.html');
  const largo = path.join(dir, 'en', 'vision', 'index.html');
  fs.mkdirSync(path.dirname(vacio), { recursive: true });
  fs.mkdirSync(path.dirname(largo), { recursive: true });
  fs.writeFileSync(vacio, '<title> </title><meta name="description" content="texto">');
  fs.writeFileSync(largo, '<title>' + 'a'.repeat(80) + '</title><meta name="description" content="' + 'b'.repeat(40) + '">');
  assert.throws(() => validate.metaFindings([vacio], dir, seo), /empty title/);
  const avisos = validate.metaFindings([largo], dir, seo);
  assert.equal(avisos.length, 2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('S13 una página provisional no se indexa aunque publish sea true', () => {
  const live = policy.normalize({
    publish: true,
    pages: { home: { provisional: true, index: true, follow: true } }
  });
  assert.equal(policy.robotsDirective(live, { id: 'home' }), 'noindex, follow');
  assert.equal(policy.robotsDirective(draft, { id: 'home' }), 'noindex, follow');
});

test('S14 el probador se puede rastrear para leer su noindex', () => {
  const live = policy.normalize({ publish: true, pages: {} });
  const publicado = emit.robotsTxt(live, 'https://wearmonad.com', 0);
  assert.match(publicado, /Allow: \/\n/);
  assert.equal(publicado.includes('Disallow:'), false);
  assert.equal(publicado.includes('Sitemap:'), false);
  assert.match(emit.robotsTxt(live, 'https://wearmonad.com', 3), /Sitemap: https:\/\/wearmonad.com\/sitemap.xml/);
  const apagado = emit.robotsTxt(seo, 'https://wearmonad.com', 0);
  assert.match(apagado, /Allow: \/\n/);
  assert.equal(apagado.includes('Disallow:'), false);
  assert.equal(apagado.includes('Sitemap:'), false);
  assert.equal(policy.robotsDirective(seo, { id: 'home' }), 'noindex, follow');
});
