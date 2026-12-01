'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const policy = require('./policy');
const emit = require('./emit');
const validate = require('./validate');

const WEB = path.resolve(__dirname, '..', '..');
const site = JSON.parse(fs.readFileSync(path.join(WEB, 'scripts', 'site.json'), 'utf8'));
const seo = policy.normalize(site.seo);
const pages = [{ id: 'home', file: 'index.html' }, { id: 'sale', file: 'sale/index.html' }];
const draft = policy.normalize({ publish: false, pages: { home: { provisional: false, index: true, follow: true } } });

test('S1 robots deja leer el noindex', () => {
  assert.equal(site.seo.publish, false);
  const robots = emit.robotsTxt(seo, site.siteUrl);
  assert.match(robots, /Allow: \/\n/);
  assert.equal(/^Disallow: \/$/m.test(robots), false);
  assert.equal(robots.includes('Sitemap:'), false);
  assert.equal(policy.robotsDirective(seo, { id: 'home' }), 'noindex, follow');
});

test('S2 el sitemap no publica direcciones', () => {
  const doc = emit.sitemapDocument({ siteUrl: site.siteUrl, seo, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert.equal(doc.count, 0);
  assert.equal(doc.xml.includes('<loc>'), false);
});

test('S3 la canónica usa el dominio y sigue siendo relativa si falta', () => {
  assert.equal(site.siteUrl, 'https://wearmonad.com');
  assert.equal(emit.hubHref('index.html', site.siteUrl), 'https://wearmonad.com/');
  assert.equal(emit.hubHref('index.html', ''), '../index.html');
});

test('S4 hreflang cubre en, es, fr y el selector', () => {
  assert.equal(emit.langHref('index.html', 'es'), '../es/index.html');
  assert.equal(emit.langHref('index.html', 'fr'), '../fr/index.html');
  assert.equal(emit.hubHref('sale/index.html', ''), '../../index.html');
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
  assert.equal(validate.loadRegistry(path.join(__dirname, 'registry.json')).schemaTypes.length, 0);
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
  assert.equal(registry.keywords.length, 0);
  assert.equal(registry.clusters.length, 0);
  assert.equal(registry.claims.length, 0);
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

test('S14 el probador queda fuera del rastreo el día que se publique', () => {
  const live = policy.normalize({ publish: true, pages: {} });
  assert.match(emit.robotsTxt(live, 'https://example.com'), /Allow: \/\nDisallow: \/probador\//);
  assert.match(emit.robotsTxt(live, 'https://wearmonad.com'), /Sitemap: https:\/\/wearmonad.com\/sitemap.xml/);
  const apagado = emit.robotsTxt(seo, 'https://wearmonad.com');
  assert.match(apagado, /Allow: \/\n/);
  assert.equal(/^Disallow: \/$/m.test(apagado), false);
  assert.equal(apagado.includes('Sitemap:'), false);
});
