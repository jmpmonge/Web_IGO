#!/usr/bin/env node
'use strict';
/* Checks the SEO policy without publishing the site. Pass --dist after a build. */
const fs = require('fs');
const path = require('path');
const policy = require('./policy');
const emit = require('./emit');
const validate = require('./validate');

const WEB = path.resolve(__dirname, '..', '..');
const SCRIPTS = path.join(WEB, 'scripts');

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function pageIdsFromBuild() {
  const src = fs.readFileSync(path.join(SCRIPTS, 'build.js'), 'utf8');
  const start = src.indexOf('const PAGES = [');
  const end = src.indexOf('];', start);
  const block = src.slice(start, end);
  const ids = [...block.matchAll(/id:\s*'([^']+)'/g)].map((match) => match[1]);
  if (!ids.includes('home') || !ids.includes('about')) throw new Error('could not read PAGES from build.js');
  return ids;
}

function unit() {
  const draft = policy.normalize({
    publish: false,
    pages: { home: { provisional: false, index: true, follow: true } }
  });
  assert(policy.robotsDirective(draft, { id: 'home' }) === 'noindex, follow', 'publish false holds pages');
  assert(policy.robotsDirective(policy.normalize({
    publish: false,
    pages: { home: { provisional: true, index: false, follow: false } }
  }), { id: 'home' }) === 'noindex, nofollow', 'follow can be turned off');
  assert(policy.robotsDirective(policy.normalize(null), { id: 'home' }) === 'noindex, follow', 'missing config stays provisional');

  const live = policy.normalize({
    publish: true,
    pages: {
      home: { provisional: false, index: true, follow: true },
      sale: { provisional: true, index: true, follow: true },
      products: { provisional: false, index: false, follow: true },
      scienceArticle: { provisional: false, index: true, follow: true }
    }
  });
  assert(policy.isIndexable(live, { id: 'home', file: 'index.html' }), 'home can be indexed when publish is on');
  assert(!policy.isIndexable(live, { id: 'sale', file: 'sale/index.html' }), 'provisional stays out');
  assert(!policy.isIndexable(live, { id: 'products', file: 'products/index.html' }), 'noindex stays out');
  assert(!policy.isIndexable(live, { id: 'science-x', articleId: 'x', file: 'science/x/index.html' }, { preview: true }), 'preview articles stay out');
  assert(policy.isIndexable(live, { id: 'science-x', articleId: 'x', file: 'science/x/index.html' }, { preview: false }), 'published articles follow scienceArticle');

  let refused = false;
  try {
    policy.assertConfig(policy.normalize({ pages: { tienda: { provisional: true, index: false, follow: true } } }), [{ id: 'home', file: 'index.html' }]);
  } catch (e) { refused = /tienda/.test(e.message); }
  assert(refused, 'unknown routes are refused');

  assert(emit.pageUrl('https://example.com/', 'en', 'index.html') === 'https://example.com/en/', 'home URL');
  assert(emit.pageUrl('https://example.com', 'es', 'science/library/index.html') === 'https://example.com/es/science/library/', 'nested URL');
  assert(emit.langHref('science/library/index.html', 'fr') === '../../../fr/science/library/index.html', 'relative hreflang');
  assert(emit.hubHref('sale/index.html', '') === '../../index.html', 'relative hub');
  assert(emit.hubHref('sale/index.html', 'https://example.com') === 'https://example.com/', 'absolute hub');

  const pages = [
    { id: 'home', file: 'index.html' },
    { id: 'sale', file: 'sale/index.html' },
    { id: 'products', file: 'products/index.html' }
  ];
  const published = emit.sitemapDocument({ siteUrl: 'https://example.com', seo: live, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert(published.count === 3, 'only the indexable language versions, got ' + published.count);
  assert(published.xml.includes('https://example.com/en/'), 'home loc');
  assert(published.xml.includes('https://example.com/fr/'), 'french home');
  assert(!published.xml.includes('/sale/'), 'provisional excluded');
  assert(!published.xml.includes('/products/'), 'noindex excluded');
  assert(!published.xml.includes('tienda'), 'no invented route');
  const held = emit.sitemapDocument({ siteUrl: 'https://example.com', seo: draft, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert(held.count === 0, 'public sitemap is empty while publish is false, got ' + held.count);
  assert(!held.xml.includes('<loc>'), 'public sitemap names no URL while publish is false');
  const launch = emit.launchDocument({ siteUrl: 'https://example.com', seo: draft, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert(launch.count === 3, 'launch preview lists the architecture, got ' + launch.count);
  assert(launch.xml.includes('https://example.com/es/'), 'launch preview names the home');
  assert(launch.xml.includes('hreflang="x-default" href="https://example.com/en/"'), 'launch x-default is the English page');
  assert(!launch.xml.includes('/sale/'), 'unconfigured pages stay out of the launch preview');
  const noOrigin = emit.sitemapDocument({ siteUrl: '', seo: live, pages, langs: ['en', 'es', 'fr'], preview: false });
  assert(noOrigin.count === 0, 'no sitemap URLs without SITE_URL');

  const draftRobots = emit.robotsTxt(draft, 'https://example.com', 0);
  assert(draftRobots.includes('Allow: /') && !draftRobots.includes('Disallow:'), 'draft robots lets crawlers read noindex, including the try-on');
  assert(!draftRobots.includes('Sitemap:'), 'an empty sitemap is not advertised');
  const liveRobots = emit.robotsTxt(live, 'https://example.com', 3);
  assert(!liveRobots.includes('Disallow:'), 'try-on stays crawlable when published so noindex can be read');
  assert(liveRobots.includes('Sitemap: https://example.com/sitemap.xml'), 'sitemap URL when there are indexable URLs');
  assert(!emit.robotsTxt(live, 'https://example.com', 0).includes('Sitemap:'), 'sitemap stays unlisted while it has no URLs');

  const known = new Set(['home', 'scienceArticle']);
  validate.assertRegistry({
    version: 1,
    languages: ['es', 'en', 'fr'],
    keywords: [],
    clusters: [],
    categories: [],
    schemaTypes: [],
    images: [],
    editorial: [],
    claims: []
  }, known);
  let bare = false;
  try {
    validate.assertRegistry({
      version: 1,
      languages: ['es', 'en', 'fr'],
      keywords: [],
      clusters: [],
      categories: [],
      schemaTypes: [],
      images: [],
      editorial: [],
      claims: [{ kind: 'confirmed', statement: 'Unstated sensor range' }]
    }, known);
  } catch (e) { bare = /https source/.test(e.message); }
  assert(bare, 'confirmed claims need a source');
  let hypothesis = false;
  try {
    validate.assertRegistry({
      version: 1,
      languages: ['es', 'en', 'fr'],
      keywords: [],
      clusters: [],
      categories: [],
      schemaTypes: [],
      images: [],
      editorial: [],
      claims: [{ kind: 'hypothesis', statement: 'Maybe', publishable: true }]
    }, known);
  } catch (e) { hypothesis = /cannot be publishable/.test(e.message); }
  assert(hypothesis, 'hypothesis is not publishable');
  let invented = false;
  try {
    validate.assertRegistry({
      version: 1,
      languages: ['es', 'en', 'fr'],
      keywords: [{ pageId: 'tienda' }],
      clusters: [],
      categories: [],
      schemaTypes: [],
      images: [],
      editorial: [],
      claims: []
    }, known);
  } catch (e) { invented = /not a real page/.test(e.message); }
  assert(invented, 'registry cannot name a missing page');

  policy.assertConfig(policy.normalize({
    pages: { home: { provisional: true, index: false, follow: true, exclude: true } }
  }), [{ id: 'home', file: 'index.html' }]);
  let both = false;
  try {
    policy.assertConfig(policy.normalize({
      pages: { home: { provisional: false, index: true, follow: true, exclude: true } }
    }), [{ id: 'home', file: 'index.html' }]);
  } catch (e) { both = /excluded and indexable/.test(e.message); }
  assert(both, 'exclude and index conflict');

  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'igo-seo-'));
  fs.mkdirSync(path.join(dir, 'vision'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'science'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), '');
  fs.writeFileSync(path.join(dir, 'vision', 'index.html'), '');
  fs.writeFileSync(path.join(dir, 'science', 'article.html'), '');
  const found = policy.discoverPages(dir, ['index.html']);
  assert(found.length === 1 && found[0].file === 'vision/index.html' && found[0].id === 'vision', 'discover only real index.html routes');
  fs.rmSync(dir, { recursive: true, force: true });
}

function source() {
  const ids = pageIdsFromBuild();
  const site = JSON.parse(fs.readFileSync(path.join(SCRIPTS, 'site.json'), 'utf8'));
  const seo = policy.normalize(site.seo);
  const keys = Object.keys(seo.pages);
  ids.forEach((id) => assert(keys.includes(id), 'site.json missing seo.pages.' + id));
  ['scienceLibrary', 'scienceArticle'].forEach((id) => assert(keys.includes(id), 'site.json missing seo.pages.' + id));
  keys.forEach((key) => assert(ids.includes(key) || key === 'scienceLibrary' || key === 'scienceArticle', 'unknown seo page ' + key));
  const pages = ids.map((id) => ({ id, file: id + '/index.html' }));
  pages.push({ id: 'scienceLibrary', file: 'science/library/index.html' });
  policy.assertConfig(seo, pages);
  const registry = validate.loadRegistry(path.join(__dirname, 'registry.json'));
  validate.assertRegistry(registry, new Set(ids.concat(['scienceLibrary', 'scienceArticle'])));
  assert(registry.claims.length === 0, 'registry must not ship claims in this phase');
  const inc = JSON.parse(fs.readFileSync(path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13', 'incorporacion.json'), 'utf8'));
  assert(registry.keywords.length === 0 && registry.clusters.length === 0, 'keywords stay empty; research is not a selection');
  const cierre = JSON.parse(fs.readFileSync(path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13', 'cierre.json'), 'utf8'));
  const previas = registry.research.filter((row) => !String(row.source || '').startsWith('Bing '));
  const bingRows = registry.research.filter((row) => String(row.source || '').startsWith('Bing '));
  assert(previas.length === inc.observacionesImportadas, 'imported observations are present');
  assert(bingRows.length === cierre.filasBing, 'bing rows from the closing delivery are present');
  assert(registry.research.every((row) => row.validation === 'importada'), 'research is not validated');
  assert(registry.research.every((row) => row.volume == null && row.difficulty == null && row.adsCompetition == null), 'missing metrics stay absent');
  assert(registry.entities.length === 7, 'seven semantic families');
  assert(registry.pages.products.indexDecision === 'pendiente' && registry.pages.sale.indexDecision === 'pendiente', 'products and sale wait for a decision');
  assert(registry.integrations.searchConsole.property === 'sc-domain:wearmonad.com', 'search console property');
  assert(registry.integrations.searchConsole.verified === true && registry.integrations.searchConsole.verificationSource === 'owner', 'search console verification is the owner DNS confirmation');
  assert(registry.integrations.searchConsole.apiConnected === false && registry.integrations.searchConsole.connected === false, 'search console API is not connected');
  assert(registry.integrations.analytics.enabled === false && registry.integrations.analytics.environment !== 'development', 'analytics stays off');
  const produccion = JSON.parse(JSON.stringify(registry));
  produccion.integrations.analytics.enabled = true;
  let bloqueada = false;
  try { validate.assertRegistry(produccion, new Set(ids.concat(['scienceLibrary', 'scienceArticle']))); }
  catch (e) { bloqueada = /analytics stays off/.test(e.message); }
  assert(bloqueada, 'production registry cannot enable analytics');
  const desarrollo = JSON.parse(JSON.stringify(registry));
  desarrollo.integrations.analytics.enabled = true;
  desarrollo.integrations.analytics.environment = 'development';
  desarrollo.integrations.analytics.connected = false;
  validate.assertRegistry(desarrollo, new Set(ids.concat(['scienceLibrary', 'scienceArticle'])));
  assert(site.account === 'social@wearmonad.com' && registry.integrations.tagManager.account === site.account, 'main account');
  assert(site.analytics.gtmId === 'GTM-W5DJVRVL' && site.analytics.ga4Id === 'G-RR0S2QTXYE', 'official measurement ids');
  assert(site.analytics.ga4PropertyId === '566159681' && site.analytics.ga4StreamId === '16435696764', 'official GA4 property and stream');
  assert(site.analytics.enabled === false, 'analytics stays off in site.json');
  const firebaseRc = JSON.parse(fs.readFileSync(path.join(WEB, '.firebaserc'), 'utf8'));
  assert(firebaseRc.projects.default === 'monad-8d217' && registry.integrations.hosting.project === firebaseRc.projects.default, 'firebase hosting project');
  assert(registry.integrations.hosting.deployed === false, 'hosting is not deployed');
  ['GTM-N656B4XV', 'GTM-WG6XVGSR'].forEach((retired) => {
    assert(!JSON.stringify(site).includes(retired), 'site.json still names ' + retired);
    assert(!JSON.stringify(registry).includes(retired), 'registry still names ' + retired);
  });
  const probador = fs.readFileSync(path.join(WEB, 'probador', 'index.html'), 'utf8');
  assert(probador.includes('name="robots" content="noindex, nofollow"'), 'try-on page sends noindex');
  assert(registry.integrations.tagManager.container === 'GTM-W5DJVRVL' && registry.integrations.tagManager.installed === false && registry.integrations.tagManager.published === false, 'tag manager is identified only');
  validate.assertAgreement(registry, seo);
  JSON.parse(fs.readFileSync(path.join(__dirname, 'registry.schema.json'), 'utf8'));

  const templates = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'partials') walk(full); }
      else if (entry.name.endsWith('.html')) templates.push(full);
    });
  })(path.join(WEB, 'src'));
  assert(templates.length > 0, 'no templates');
  templates.forEach((file) => {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(WEB, file);
    assert(html.includes('content="{{robots}}"'), rel + ' must take robots from the build');
    assert(!html.includes('noindex, nofollow'), rel + ' still hardcodes robots');
  });
}

function dist() {
  const site = JSON.parse(fs.readFileSync(path.join(SCRIPTS, 'site.json'), 'utf8'));
  const seo = policy.normalize(site.seo);
  const robots = fs.readFileSync(path.join(WEB, 'dist', 'robots.txt'), 'utf8');
  const sitemap = fs.readFileSync(path.join(WEB, 'dist', 'sitemap.xml'), 'utf8');
  const home = fs.readFileSync(path.join(WEB, 'dist', 'en', 'index.html'), 'utf8');
  const hub = fs.readFileSync(path.join(WEB, 'dist', 'index.html'), 'utf8');
  ['en', 'es', 'fr', 'x-default'].forEach((code) => assert(home.includes('hreflang="' + code + '"'), 'missing hreflang ' + code));
  assert(home.includes('property="og:title"') && home.includes('property="og:description"') && home.includes('property="og:image"'), 'Open Graph');
  assert(home.includes('name="twitter:card"') && home.includes('name="twitter:image"'), 'Twitter card');
  assert((home.match(/<h1[\s>]/g) || []).length === 1, 'home keeps a single h1');
  assert(home.includes('"@type":"Organization"') && home.includes('"@type":"WebSite"'), 'home JSON-LD is Organization and WebSite');
  assert(!home.includes('"@type":"Product"'), 'home has no Product schema');
  assert(home.includes('property="og:site_name" content="MONAD"') && home.includes('property="og:locale"'), 'social site name and locale');
  assert(hub.includes('<title>MONAD</title>'), 'hub title');
  assert(hub.includes('name="robots" content="noindex, follow"'), 'hub robots');
  if (!site.siteUrl && !process.env.SITE_URL) {
    assert(home.includes('rel="canonical" href="index.html"'), 'draft canonical stays relative');
    assert(!/property="og:url"/.test(home), 'og:url waits for SITE_URL');
    assert(hub.includes('hreflang="x-default" href="index.html"'), 'hub x-default is the selector');
  } else if (site.siteUrl) {
    assert(home.includes('rel="canonical" href="' + site.siteUrl + '/'), 'canonical uses the configured domain');
    assert(home.includes('property="og:url" content="' + site.siteUrl + '/'), 'og:url uses the configured domain');
  }
  if (!seo.publish) {
    assert(robots.includes('Allow: /') && !robots.includes('Disallow:'), 'dist robots lets crawlers read noindex');
    assert(!robots.includes('Sitemap:'), 'dist robots does not advertise the empty sitemap');
    assert(!sitemap.includes('<loc>'), 'public sitemap stays empty until publish');
    const preview = fs.readFileSync(path.join(__dirname, 'preview', 'sitemap.xml'), 'utf8');
    assert(preview.includes('<loc>' + site.siteUrl + '/es/</loc>'), 'launch preview lists the home');
    assert(preview.includes('<loc>' + site.siteUrl + '/es/vision/</loc>'), 'launch preview lists vision');
    assert(preview.includes('<loc>' + site.siteUrl + '/es/wellness/</loc>'), 'launch preview lists wellness');
    assert(preview.includes('<loc>' + site.siteUrl + '/es/legal/</loc>'), 'launch preview lists the legal notice');
    assert(preview.includes('hreflang="x-default" href="' + site.siteUrl + '/en/"'), 'launch x-default is English');
    assert(!preview.includes('/support/'), 'provisional support stays out of the launch preview');
    assert(!preview.includes('/products/') && !preview.includes('/sale/'), 'products and sale stay out until a decision');
    assert(!/tienda|\/blog\/|opiniones|vision\/sport/.test(preview), 'launch preview invented a route');
    assert(home.includes('hreflang="x-default" href="' + site.siteUrl + '/en/"'), 'page x-default is the English URL');
    assert(home.includes('name="robots" content="noindex, follow"'), 'pages stay noindex until publish');
    assert((home.match(/application\/ld\+json/g) || []).length === 1, 'home has one JSON-LD block');
    assert(site.seo.pages.products.index === false && site.seo.pages.sale.index === false, 'products and sale stay out of the index');
    assert(site.seo.pages.science.exclude === true && site.seo.pages.about.exclude === true, 'science and about stay excluded');
    const duplicates = validate.duplicateFindings([
      path.join(WEB, 'dist', 'en', 'index.html'),
      path.join(WEB, 'dist', 'es', 'vision', 'index.html'),
      path.join(WEB, 'dist', 'fr', 'wellness', 'index.html')
    ]);
    assert(duplicates.length === 0, 'duplicate metadata: ' + duplicates.join('; '));
    const retired = ['GTM-N656B4XV', 'GTM-WG6XVGSR'];
    retired.forEach((id) => assert(!home.includes(id) && !robots.includes(id), 'dist still names ' + id));
    const missing = fs.readFileSync(path.join(WEB, 'dist', '404.html'), 'utf8');
    assert(missing.includes('name="robots" content="noindex, follow"') && missing.includes('alt="MONAD"'), '404 is a MONAD page and stays noindex');
    assert(!missing.includes('Page Not Found'), '404 is no longer the Firebase default');
    const frSupport = fs.readFileSync(path.join(WEB, 'dist', 'fr', 'support', 'index.html'), 'utf8');
    assert(frSupport.includes('le commercial ont chacun leur adresse'), 'french support description matches the other languages');
  }
}

function tareasSeo() {
  const site = JSON.parse(fs.readFileSync(path.join(SCRIPTS, 'site.json'), 'utf8'));
  const tareas = JSON.parse(fs.readFileSync(path.join(__dirname, 'tareas.json'), 'utf8'));
  assert(site.siteUrl === 'https://wearmonad.com', 'siteUrl is the commercial domain');
  assert(site.seo && site.seo.publish === false, 'seo.publish stays false');
  assert(tareas.publish === false && tareas.siteUrl === '', 'the task list does not publish');
  assert(Array.isArray(tareas.tareas) && tareas.tareas.length === 14, 'fourteen SEO tasks');
  const ids = new Set();
  tareas.tareas.forEach((tarea) => {
    assert(/^S(?:[1-9]|1[0-4])$/.test(tarea.id) && !ids.has(tarea.id), 'SEO task id ' + tarea.id);
    ids.add(tarea.id);
    assert(tarea.estado === 'preparada' || tarea.estado === 'aplicada', tarea.id);
    assert(tarea.publica === false, tarea.id + ' must not publish');
  });
}

try {
  unit();
  source();
  tareasSeo();
  if (process.argv.includes('--dist')) dist();
  console.log('PASS seo check' + (process.argv.includes('--dist') ? ' (dist)' : ''));
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
