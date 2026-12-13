'use strict';
/* Title, description, internal links, routes and the future-SEO registry.
   Length issues warn. Empty metadata and broken local links fail the build.
   Claims of kind confirmed or supplier require an https source. */
const fs = require('fs');
const path = require('path');

const CLAIM_KINDS = new Set(['confirmed', 'supplier', 'hypothesis']);
const LANGS = new Set(['es', 'en', 'fr']);
const ARRAYS = ['keywords', 'clusters', 'categories', 'schemaTypes', 'images', 'editorial', 'claims'];

function posix(p) { return p.split(path.sep).join('/'); }

function decode(value) {
  return String(value)
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function inspectMeta(html) {
  const title = decode((html.match(/<title>([^<]*)<\/title>/) || ['', ''])[1]);
  const description = decode((html.match(/<meta name="description" content="([^"]*)"/) || ['', ''])[1]);
  return { title, description };
}

function metaFindings(files, dist, seo) {
  const warnings = [];
  const byLang = new Map();
  const titleOff = [];
  const descriptionOff = [];
  files.forEach((file) => {
    const rel = posix(path.relative(dist, file));
    const match = rel.match(/^(en|es|fr)\/(.+)$/);
    if (!match) return;
    const meta = inspectMeta(fs.readFileSync(file, 'utf8'));
    if (!meta.title.trim()) throw new Error(rel + ': empty title');
    if (!meta.description.trim()) throw new Error(rel + ': empty description');
    if (!byLang.has(match[1])) byLang.set(match[1], new Map());
    const langTitles = byLang.get(match[1]);
    if (!langTitles.has(meta.title)) langTitles.set(meta.title, []);
    langTitles.get(meta.title).push(match[2]);
    if (match[1] !== 'en') return;
    const id = match[2];
    const titleLen = Array.from(meta.title).length;
    const descriptionLen = Array.from(meta.description).length;
    if (titleLen < seo.title.warnMin || titleLen > seo.title.warnMax) titleOff.push(id + ' (' + titleLen + ')');
    if (descriptionLen < seo.description.warnMin || descriptionLen > seo.description.warnMax) descriptionOff.push(id + ' (' + descriptionLen + ')');
  });
  if (titleOff.length) warnings.push('SEO titles outside ' + seo.title.warnMin + '–' + seo.title.warnMax + ' characters, left unchanged: ' + titleOff.join(', '));
  if (descriptionOff.length) warnings.push('SEO descriptions outside ' + seo.description.warnMin + '–' + seo.description.warnMax + ' characters, left unchanged: ' + descriptionOff.join(', '));
  const dupes = [];
  byLang.forEach((langTitles, lang) => {
    langTitles.forEach((ids, title) => { if (ids.length > 1) dupes.push(lang + ' ' + ids.join(' = ') + ' "' + title + '"'); });
  });
  if (dupes.length) warnings.push('SEO duplicate titles, left unchanged: ' + dupes.join('; '));
  return warnings;
}

function checkLinks(files, dist) {
  const errors = [];
  const ids = new Map();
  function idsOf(file) {
    if (!ids.has(file)) {
      const found = new Set();
      const html = fs.readFileSync(file, 'utf8');
      const re = /\sid=["']([^"']+)["']/g;
      let mark;
      while ((mark = re.exec(html))) found.add(mark[1]);
      ids.set(file, found);
    }
    return ids.get(file);
  }
  function inside(target) {
    const rel = path.relative(dist, target);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  }
  files.forEach((file) => {
    const html = fs.readFileSync(file, 'utf8');
    const refs = [];
    const attr = /(?:href|src|poster)=["']([^"']+)["']/g;
    let mark;
    while ((mark = attr.exec(html))) refs.push(mark[1]);
    const srcset = /srcset=["']([^"']+)["']/g;
    while ((mark = srcset.exec(html))) {
      mark[1].split(',').forEach((part) => {
        const url = part.trim().split(/\s+/)[0];
        if (url) refs.push(url);
      });
    }
    refs.forEach((ref) => {
      const clean = ref.replace(/&amp;/g, '&');
      if (/^(https?:|\/\/|mailto:|tel:|data:|javascript:)/i.test(clean)) return;
      let pathPart = clean;
      let fragment = '';
      const hash = pathPart.indexOf('#');
      if (hash >= 0) {
        fragment = pathPart.slice(hash + 1);
        pathPart = pathPart.slice(0, hash);
      }
      const query = pathPart.indexOf('?');
      if (query >= 0) pathPart = pathPart.slice(0, query);
      if (pathPart.startsWith('/')) {
        errors.push(posix(path.relative(dist, file)) + ': root-relative URL ' + ref);
        return;
      }
      let decoded = pathPart;
      try { decoded = decodeURIComponent(pathPart); }
      catch (e) { errors.push(posix(path.relative(dist, file)) + ': bad encoding ' + ref); return; }
      let target = decoded ? path.resolve(path.dirname(file), decoded) : file;
      if (decoded && fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
      const where = posix(path.relative(dist, file));
      if (!inside(target)) { errors.push(where + ': link leaves dist ' + ref); return; }
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) { errors.push(where + ': missing ' + ref); return; }
      if (!fragment || !target.endsWith('.html')) return;
      let decodedFragment = fragment;
      try { decodedFragment = decodeURIComponent(fragment); }
      catch (e) { errors.push(where + ': bad fragment ' + ref); return; }
      if (!idsOf(target).has(decodedFragment)) errors.push(where + ': missing fragment ' + ref);
    });
  });
  return errors;
}

function loadRegistry(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function assertRegistry(data, knownIds, fileExists) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('SEO registry must be an object');
  if (data.version !== 1) throw new Error('SEO registry version must be 1');
  ARRAYS.forEach((key) => {
    if (!Array.isArray(data[key])) throw new Error('SEO registry.' + key + ' must be an array');
  });
  if (!Array.isArray(data.languages) || data.languages.length !== LANGS.size || data.languages.some((lang) => !LANGS.has(lang))) {
    throw new Error('SEO registry languages must be es, en and fr');
  }
  function pageOk(item, label) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(label + ' must be an object');
    if (item.route !== undefined || item.url !== undefined || item.path !== undefined) {
      throw new Error(label + ' must not invent a URL; use pageId of a page the build already emits');
    }
    if (item.pageId !== undefined && (!knownIds || !knownIds.has(item.pageId))) {
      throw new Error(label + ' pageId is not a real page: ' + item.pageId);
    }
  }
  data.keywords.forEach((item, i) => pageOk(item, 'keywords[' + i + ']'));
  data.clusters.forEach((item, i) => pageOk(item, 'clusters[' + i + ']'));
  data.categories.forEach((item, i) => pageOk(item, 'categories[' + i + ']'));
  data.editorial.forEach((item, i) => pageOk(item, 'editorial[' + i + ']'));
  data.schemaTypes.forEach((item, i) => {
    pageOk(item, 'schemaTypes[' + i + ']');
    if (item.type !== undefined && typeof item.type !== 'string') throw new Error('schemaTypes[' + i + '].type must be a string');
  });
  data.images.forEach((item, i) => {
    pageOk(item, 'images[' + i + ']');
    if (item.src === undefined) return;
    if (!/^assets\/[A-Za-z0-9_./-]+$/.test(item.src)) throw new Error('images[' + i + '].src must be a relative assets/ path');
    if (fileExists && !fileExists(item.src)) throw new Error('images[' + i + '].src does not exist: ' + item.src);
  });
  data.claims.forEach((claim, i) => {
    const label = 'claims[' + i + ']';
    pageOk(claim, label);
    if (!CLAIM_KINDS.has(claim.kind)) throw new Error(label + ' kind must be confirmed, supplier or hypothesis');
    if (typeof claim.statement !== 'string' || !claim.statement.trim()) throw new Error(label + ' needs a statement');
    const source = claim.source || '';
    if (source && !/^https:\/\/\S+$/.test(source)) throw new Error(label + ' source must be an https URL');
    if ((claim.kind === 'confirmed' || claim.kind === 'supplier') && !/^https:\/\/\S+$/.test(source)) {
      throw new Error(label + ' needs a verified https source');
    }
    if (claim.kind === 'hypothesis' && claim.publishable === true) throw new Error(label + ' hypothesis cannot be publishable');
  });
  if (data.publish === true) throw new Error('the registry cannot turn publication on; scripts/site.json owns seo.publish');
  if (data.research) assertResearch(data.research);
  if (data.pages) assertPages(data, knownIds, fileExists);
  if (data.entities) assertEntities(data, knownIds);
  if (data.structuredData) assertStructured(data.structuredData);
  if (data.integrations) assertIntegrations(data.integrations);
}

const DECISIONS = new Set(['arquitectura', 'pendiente', 'fuera']);
const VALIDATION = new Set(['borrador', 'pendiente', 'importada']);
const INTENTS = new Set(['', 'informational', 'navigational', 'commercial', 'transactional']);
const SELECCION_PAGES = new Set(['home', 'vision', 'wellness']);
const PENDIENTES_METRICA = ['volumen mensual', 'dificultad orgánica', 'competencia publicitaria'];
const SCHEMA = new Set(['Organization', 'WebSite', 'WebPage', 'BreadcrumbList', 'Product', 'Offer', 'VideoObject', 'Article']);

function expectedFile(id) {
  return id === 'home' ? 'index.html' : id + '/index.html';
}

function canonicalPattern(file) {
  return '/{lang}/' + String(file).replace(/index\.html$/, '');
}

function assertPages(data, knownIds, fileExists) {
  const pages = data.pages;
  if (!pages || typeof pages !== 'object' || Array.isArray(pages)) throw new Error('registry.pages must be an object');
  Object.keys(pages).forEach((id) => {
    const page = pages[id];
    const label = 'pages.' + id;
    if (!knownIds || !knownIds.has(id)) throw new Error(label + ' is not a page this build emits');
    if (!page || typeof page !== 'object' || Array.isArray(page)) throw new Error(label + ' must be an object');
    if (page.route !== undefined || page.path !== undefined) throw new Error(label + ' must not invent a route');
    if (page.index === true || page.publish === true) throw new Error(label + ' cannot turn indexing on');
    if (page.file !== expectedFile(id)) throw new Error(label + ' file must be ' + expectedFile(id));
    if (page.url !== canonicalPattern(page.file)) throw new Error(label + ' url must be the canonical pattern of its file');
    if (!DECISIONS.has(page.indexDecision)) throw new Error(label + ' indexDecision must be arquitectura, pendiente or fuera');
    if (!page.socialImage || typeof page.socialImage.src !== 'string') throw new Error(label + ' needs a social image that already exists');
    if (!/^assets\/[A-Za-z0-9_./-]+$/.test(page.socialImage.src)) throw new Error(label + ' social image must be a relative assets/ path');
    if (fileExists && !fileExists(page.socialImage.src)) throw new Error(label + ' social image does not exist: ' + page.socialImage.src);
    ['width', 'height'].forEach((key) => {
      if (page.socialImage[key] !== undefined && !(Number.isInteger(page.socialImage[key]) && page.socialImage[key] > 0)) {
        throw new Error(label + ' social image ' + key + ' must be a positive integer');
      }
    });
    if (!page.locales || typeof page.locales !== 'object') throw new Error(label + ' needs locales');
    LANGS.forEach((lang) => assertLocale(page.locales[lang], label + '.' + lang));
    assertSeleccion(page, id, data.research);
    (page.structuredData || []).forEach((type) => {
      if (!SCHEMA.has(type)) throw new Error(label + ' structured data type is not prepared: ' + type);
    });
  });
}

function assertLocale(locale, label) {
  if (!locale || typeof locale !== 'object') throw new Error(label + ' must be an object');
  if (typeof locale.title !== 'string' || !locale.title.trim()) throw new Error(label + ' needs a title');
  if (typeof locale.description !== 'string' || !locale.description.trim()) throw new Error(label + ' needs a description');
  if (typeof locale.h1 !== 'string' || !locale.h1.trim()) throw new Error(label + ' needs the expected h1');
  if (!Array.isArray(locale.secondaryKeywords)) throw new Error(label + ' secondaryKeywords must be an array');
  if (typeof locale.primaryKeyword !== 'string') throw new Error(label + ' primaryKeyword must be a string');
  if (locale.primaryKeyword.trim() && !/^https:\/\/\S+$/.test(locale.source || '')) {
    throw new Error(label + ' primary keyword needs an https research source and is not validated');
  }
  locale.secondaryKeywords.forEach((term) => {
    if (typeof term !== 'string' || !term.trim()) throw new Error(label + ' secondary keyword must be text');
  });
  if (locale.secondaryKeywords.length && !/^https:\/\/\S+$/.test(locale.source || '')) {
    throw new Error(label + ' secondary keywords need an https research source');
  }
  if (!INTENTS.has(locale.intent || '')) throw new Error(label + ' intent is not a known search intent');
  if (!VALIDATION.has(locale.validation)) throw new Error(label + ' validation must stay borrador, pendiente or importada');
  if (locale.validation === 'validado') throw new Error(label + ' cannot be marked validated in this phase');
  if (typeof locale.updated !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(locale.updated)) throw new Error(label + ' updated must be YYYY-MM-DD');
}

function assertSeleccion(page, id, research) {
  const label = 'pages.' + id + '.seleccion';
  if (!SELECCION_PAGES.has(id)) {
    if (page.seleccion !== undefined) throw new Error(label + ' belongs only on home, vision and wellness');
    return;
  }
  const seleccion = page.seleccion;
  if (!seleccion || typeof seleccion !== 'object' || Array.isArray(seleccion)) throw new Error(label + ' is required');
  if (seleccion.validadaPorVolumen !== false) throw new Error(label + ' is an initial strategic objective, not a volume-validated keyword');
  const entidad = seleccion.entidadDeMarca;
  if (!entidad || entidad.nombre !== 'MONAD' || entidad.demandaDemostrada !== false) {
    throw new Error(label + ' records MONAD as the brand entity without demonstrated demand');
  }
  if (seleccion.volume !== undefined || seleccion.difficulty !== undefined || seleccion.adsCompetition !== undefined) {
    throw new Error(label + ' must not invent a metric');
  }
  LANGS.forEach((lang) => {
    const bloque = seleccion.idiomas && seleccion.idiomas[lang];
    if (!bloque || !Array.isArray(bloque.palabras) || !bloque.palabras.length) throw new Error(label + '.' + lang + ' needs palabras');
    const gruposObjetivo = new Set();
    bloque.palabras.forEach((palabra, index) => {
      const where = label + '.' + lang + '.palabras[' + index + ']';
      if (!palabra || typeof palabra.termino !== 'string' || !palabra.termino.trim()) throw new Error(where + ' needs a term');
      if (palabra.observada !== true) throw new Error(where + ' can only list an imported observation');
      if (typeof palabra.objetivo !== 'boolean' || typeof palabra.entidadDeMarca !== 'boolean') throw new Error(where + ' needs objetivo and entidadDeMarca');
      if (typeof palabra.grupo !== 'string' || !palabra.grupo.trim()) throw new Error(where + ' needs a group');
      if (palabra.objetivo && palabra.entidadDeMarca) throw new Error(where + ' cannot be both a target query and the brand entity');
      ['volume', 'difficulty', 'adsCompetition'].forEach((key) => {
        if (palabra[key] !== undefined) throw new Error(where + ' must not invent ' + key);
      });
      if (palabra.intencionEstimada === '') throw new Error(where + ' uses null when the observed top-5 had no majority');
      if (palabra.intencionEstimada !== null && !INTENTS.has(palabra.intencionEstimada)) throw new Error(where + ' estimated intent is unknown');
      if (typeof palabra.metricaReal !== 'string' || !palabra.metricaReal.trim()) throw new Error(where + ' needs the real available metric');
      if (/\d/.test(palabra.metricaReal)) throw new Error(where + ' must not turn a relative index into a number');
      if (!Array.isArray(palabra.metricaPendiente) || palabra.metricaPendiente.join('|') !== PENDIENTES_METRICA.join('|')) {
        throw new Error(where + ' pending metrics stay volume, difficulty and advertising competition');
      }
      const seen = Array.isArray(research) && research.some((row) => row.lang === lang && String(row.term).toLowerCase() === palabra.termino.toLowerCase());
      if (!seen) throw new Error(where + ' is not an imported observation: ' + palabra.termino);
      if (palabra.objetivo) gruposObjetivo.add(palabra.grupo);
    });
    if (!gruposObjetivo.size) throw new Error(label + '.' + lang + ' needs a selected objective');
    if (id === 'home') {
      const marca = bloque.palabras.find((item) => item.termino === 'monad');
      if (!marca || marca.objetivo !== false || marca.entidadDeMarca !== true || marca.observada !== true) {
        throw new Error(label + '.' + lang + ' keeps the observed query monad as the brand entity, not as a target');
      }
    }
    if (id === 'wellness' && (!gruposObjetivo.has('anillo') || !gruposObjetivo.has('pulsera'))) {
      throw new Error(label + '.' + lang + ' keeps ring and band as two target groups');
    }
  });
}

function assertEntities(data, knownIds) {
  if (!Array.isArray(data.entities)) throw new Error('registry.entities must be an array');
  const ids = new Set();
  data.entities.forEach((entity, index) => {
    const label = 'entities[' + index + ']';
    if (!entity || typeof entity !== 'object') throw new Error(label + ' must be an object');
    if (entity.route !== undefined || entity.url !== undefined || entity.path !== undefined) {
      throw new Error(label + ' must not invent a URL');
    }
    if (typeof entity.id !== 'string' || !entity.id) throw new Error(label + ' needs an id');
    if (ids.has(entity.id)) throw new Error(label + ' duplicates ' + entity.id);
    ids.add(entity.id);
    if (entity.coveredBy !== null && entity.coveredBy !== undefined && (!knownIds || !knownIds.has(entity.coveredBy))) {
      throw new Error(label + ' coveredBy is not a real page');
    }
  });
}

function assertResearch(rows) {
  if (!Array.isArray(rows)) throw new Error('registry.research must be an array');
  rows.forEach((row, index) => {
    const label = 'research[' + index + ']';
    if (!row || typeof row !== 'object') throw new Error(label + ' must be an object');
    if (row.route !== undefined || row.url !== undefined || row.path !== undefined) throw new Error(label + ' must not invent a URL');
    if (typeof row.term !== 'string' || !row.term.trim()) throw new Error(label + ' needs a term');
    if (!LANGS.has(row.lang)) throw new Error(label + ' lang must be es, en or fr');
    if (!row.source) throw new Error(label + ' needs a source; metrics are not invented');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.consulted || '')) throw new Error(label + ' consulted must be YYYY-MM-DD');
    ['volume', 'difficulty', 'adsCompetition'].forEach((key) => {
      if (row[key] !== undefined && !Number.isFinite(Number(row[key]))) throw new Error(label + ' ' + key + ' must be a number from the source');
    });
    if (row.validation === 'validado' || row.validation === 'definitiva') throw new Error(label + ' is research, not a validated keyword');
  });
}

function assertStructured(data) {
  if (!data || !Array.isArray(data.types)) throw new Error('structuredData.types must be an array');
  data.types.forEach((item, index) => {
    if (!SCHEMA.has(item.type)) throw new Error('structuredData.types[' + index + '] is not a prepared type');
    if (typeof item.active !== 'boolean') throw new Error(item.type + ' needs an active flag');
    if ((item.type === 'Product' || item.type === 'Offer' || item.type === 'VideoObject' || item.type === 'BreadcrumbList' || item.type === 'Article') && item.active) {
      throw new Error(item.type + ' stays inactive until the page shows the data it requires');
    }
  });
}

function assertIntegrations(data) {
  ['searchConsole', 'bing', 'analytics', 'merchant'].forEach((key) => {
    const item = data[key];
    if (!item || typeof item !== 'object') throw new Error('integrations.' + key + ' must be an object');
    if (item.connected === true) throw new Error('integrations.' + key + ' is not connected');
    if (key !== 'searchConsole' && key !== 'bing' && item.verified === true) throw new Error('integrations.' + key + ' is not verified');
  });
  if (data.searchConsole && data.searchConsole.verified !== true) {
    throw new Error('search console domain verification is recorded separately from API access');
  }
  if (data.searchConsole && (data.searchConsole.apiConnected !== false || data.searchConsole.verificationSource !== 'owner')) {
    throw new Error('search console DNS verification is the owner confirmation; the API is not connected');
  }
  if (data.hosting && data.hosting.deployed === true) throw new Error('hosting is not deployed from this registry');
  if (data.tagManager) {
    const gtm = data.tagManager;
    if (gtm.container !== 'GTM-W5DJVRVL') throw new Error('tag manager container must be GTM-W5DJVRVL');
    if (gtm.installed === true || gtm.published === true || gtm.connected === true) {
      throw new Error('tag manager is identified only; it is not installed or published');
    }
  }
  if (data.analytics && data.analytics.enabled === true && data.analytics.environment !== 'development') {
    throw new Error('analytics stays off until consent is resolved');
  }
  if (!data.searchConsole || data.searchConsole.property !== 'sc-domain:wearmonad.com') {
    throw new Error('search console property must be sc-domain:wearmonad.com');
  }
}

function assertAgreement(registry, seo) {
  if (!registry.pages) return;
  if (seo.publish === true && registry.status === 'prepared') {
    throw new Error('seo.publish cannot turn on while the registry is still prepared');
  }
  Object.keys(registry.pages).forEach((id) => {
    const page = registry.pages[id];
    const entry = seo.pages && seo.pages[id] ? seo.pages[id] : {};
    const architecture = entry.index === true && entry.provisional !== true && entry.exclude !== true;
    if (page.indexDecision === 'arquitectura' && !architecture) {
      throw new Error(id + ' is marked architecture in the registry but site.json does not index it');
    }
    if (page.indexDecision !== 'arquitectura' && architecture) {
      throw new Error(id + ' would be indexed by site.json while the registry still holds that decision');
    }
  });
}

function visibleH1(html) {
  const match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/);
  if (!match) return '';
  return match[1].replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}

function contentFindings(files, dist, registry) {
  const warnings = [];
  if (!registry || !registry.pages) return warnings;
  files.forEach((file) => {
    const rel = posix(path.relative(dist, file));
    const match = rel.match(/^(en|es|fr)\/(.+)$/);
    if (!match) return;
    const pageId = match[2] === 'index.html' ? 'home' : match[2].replace(/\/index\.html$/, '');
    const page = registry.pages[pageId];
    if (!page || !page.locales || !page.locales[match[1]]) return;
    const expected = page.locales[match[1]].h1;
    const actual = visibleH1(fs.readFileSync(file, 'utf8'));
    if (expected && actual && expected !== actual) warnings.push(rel + ' h1 is "' + actual + '" and the registry expects "' + expected + '"');
  });
  return warnings;
}

function namedControl(html, index) {
  const button = html.lastIndexOf('<button', index);
  const label = html.lastIndexOf('<label', index);
  const open = Math.max(button, label);
  if (open < 0 || index - open > 800) return false;
  const close = html.indexOf(button === open ? '</button>' : '</label>', index);
  if (close < 0) return false;
  return html.slice(open, close).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length > 0;
}

function mediaFindings(files, dist) {
  const warnings = [];
  files.forEach((file) => {
    const rel = posix(path.relative(dist, file));
    const html = fs.readFileSync(file, 'utf8');
    const images = [];
    const imageRe = /<img\b[^>]*>/g;
    let imageMark;
    while ((imageMark = imageRe.exec(html))) images.push({ tag: imageMark[0], index: imageMark.index });
    images.forEach((image) => {
      const tag = image.tag;
      if (!/\balt=/.test(tag)) warnings.push(rel + ' image has no alt');
      const src = (tag.match(/\bsrc="([^"]*)"/) || ['', ''])[1];
      const decorative = /\baria-hidden="true"/.test(tag) || /\.svg(?:[?#]|$)/.test(src) || namedControl(html, image.index);
      if (/\balt=""/.test(tag) && !decorative) warnings.push(rel + ' informative image has an empty alt: ' + src);
      if (!decorative && !/\bwidth=/.test(tag)) warnings.push(rel + ' image has no width: ' + src);
      if (!decorative && !/\bheight=/.test(tag)) warnings.push(rel + ' image has no height: ' + src);
    });
    const videos = html.match(/<video\b[^>]*>/g) || [];
    videos.forEach((tag) => {
      if (!/\bpreload="none"/.test(tag)) warnings.push(rel + ' video is missing preload="none"');
    });
  });
  return warnings;
}

function orphanPages(files, dist) {
  const htmlFiles = files.filter((file) => file.endsWith('.html'));
  const present = new Set(htmlFiles.map((file) => posix(path.relative(dist, file))));
  const orphans = [];
  ['en', 'es', 'fr'].forEach((lang) => {
    const start = lang + '/index.html';
    if (!present.has(start)) return;
    const seen = new Set();
    const queue = [start];
    while (queue.length) {
      const rel = queue.pop();
      if (seen.has(rel)) continue;
      seen.add(rel);
      const html = fs.readFileSync(path.join(dist, rel), 'utf8');
      const refs = html.match(/href="([^"]+)"/g) || [];
      refs.forEach((attr) => {
        let href = attr.slice(6, -1).replace(/&amp;/g, '&');
        if (/^(https?:|\/\/|mailto:|tel:|javascript:)/i.test(href)) return;
        href = href.split('#')[0].split('?')[0];
        if (!href) return;
        const target = posix(path.normalize(path.join(path.dirname(rel), href)));
        const page = target.endsWith('/') ? target + 'index.html' : target;
        if (present.has(page) && page.startsWith(lang + '/')) queue.push(page);
      });
    }
    present.forEach((rel) => {
      if (rel.startsWith(lang + '/') && !seen.has(rel)) orphans.push(rel);
    });
  });
  return orphans;
}

function duplicateFindings(files) {
  const errors = [];
  files.forEach((file) => {
    const html = fs.readFileSync(file, 'utf8');
    const rel = posix(path.relative(process.cwd(), file));
    [['title', /<title>/g], ['description', /name="description"/g], ['canonical', /rel="canonical"/g], ['json-ld', /application\/ld\+json/g]].forEach((pair) => {
      const count = (html.match(pair[1]) || []).length;
      const limit = pair[0] === 'json-ld' ? 1 : 1;
      if (pair[0] === 'json-ld' && count > limit) errors.push(rel + ' has ' + count + ' JSON-LD blocks');
      if (pair[0] !== 'json-ld' && count > 1) errors.push(rel + ' has ' + count + ' ' + pair[0] + ' tags');
    });
  });
  return errors;
}

function assertPublicSitemap(xml, publish) {
  const locs = xml.match(/<loc>/g) || [];
  if (!publish && locs.length) throw new Error('the public sitemap lists URLs while seo.publish is false');
}

function assertJsonLd(html, rel, requireHome) {
  const blocks = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || [];
  const home = /^(en|es|fr)\/index\.html$/.test(rel);
  blocks.forEach((block) => {
    const data = JSON.parse(block.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, ''));
    const types = JSON.stringify(data);
    if (/"Product"|"Offer"|"AggregateRating"|"Review"|"VideoObject"|"BreadcrumbList"/.test(types)) {
      throw new Error(rel + ' emits structured data the page does not support');
    }
    if (!home) {
      const article = /"@type":"Article"/.test(types);
      const webpage = /"@type":"WebPage"/.test(types);
      if (!article && !webpage) throw new Error(rel + ' is not the home and should not emit JSON-LD');
      if (webpage) {
        const pages = (data['@graph'] || []).filter((item) => item['@type'] === 'WebPage');
        pages.forEach((item) => {
          if (!item['@id'] || !item.name || !item.url || !item.description || !item.inLanguage) {
            throw new Error(rel + ' WebPage needs @id, name, url, description and inLanguage');
          }
        });
      }
      return;
    }
    const graph = data['@graph'] || [];
    const names = graph.map((item) => item['@type']);
    if (names.join(',') !== 'Organization,WebSite' && names.join(',') !== 'Organization,WebSite,WebPage') {
      throw new Error(rel + ' JSON-LD must be Organization and WebSite');
    }
    graph.forEach((item) => {
      if (!item['@id'] || !item.name || !item.url) throw new Error(rel + ' JSON-LD needs @id, name and url');
      if (item.address || item.telephone || item.email || item.aggregateRating) throw new Error(rel + ' JSON-LD invents organization data');
    });
  });
  if (home && requireHome && blocks.length !== 1) throw new Error(rel + ' home should emit one JSON-LD graph when the site URL is set');
  if (home && !requireHome && blocks.length) throw new Error(rel + ' JSON-LD waits for the site URL');
}

module.exports = {
  inspectMeta, metaFindings, checkLinks, loadRegistry, assertRegistry, assertAgreement,
  contentFindings, mediaFindings, orphanPages, duplicateFindings, assertPublicSitemap, assertJsonLd, visibleH1
};
