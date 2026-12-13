#!/usr/bin/env node
'use strict';
/* Classifies the external SEO delivery and writes an import file for
   import-keywords.js. It does not replace that importer, does not publish
   the site and does not turn metrics that were not observed into numbers.
   Usage: node scripts/seo/incorporar-investigacion.js
          node scripts/seo/incorporar-investigacion.js --aplicar-integraciones */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const importer = require('./import-keywords');

const WEB = path.resolve(__dirname, '..', '..');
const ENTREGA = path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13');
const ROOT = path.join(ENTREGA, 'entrega', 'monad-seo');
const REGISTRY = path.join(__dirname, 'registry.json');
const IMPORTABLE = path.join(ENTREGA, 'importable', 'observaciones-compatibles.json');
const OUT = path.join(ENTREGA, 'incorporacion.json');
const PAGE = {
  home: 'home',
  vision: 'vision',
  wellness: 'wellness',
  soporte: 'support'
};

function read(name) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, name), 'utf8'));
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function seriesValues(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const arr = Array.isArray(raw) ? raw : Object.values(raw);
  if (!arr.length || !arr[0] || typeof arr[0] !== 'object' || !('v' in arr[0])) return null;
  const values = arr.map((item) => Number(item.v));
  if (values.some((value) => !Number.isFinite(value))) return null;
  return values;
}

function lectura(values) {
  if (!values || !values.length) return 'sin serie';
  if (values.every((value) => value === 0)) {
    return 'serie entera en cero dentro de este lote; no significa que nadie busque el término';
  }
  return 'índice relativo ' + Math.max.apply(null, values) + ', solo dentro de este lote';
}

function claseCompetidor(segment) {
  const text = String(segment || '');
  if (/adyacente/i.test(text)) return 'indirecto';
  if (/open source|AI\/AR|\bAR\b/i.test(text)) return 'referencia tecnológica';
  if (/vision|wellness|ring|band/i.test(text)) return 'directo';
  return 'sin clasificar';
}

function corto(value, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return text.slice(0, max - 1) + '…';
}

function filaPagina(page) {
  const h1 = Array.isArray(page.h1) ? page.h1.filter(Boolean) : [];
  const faltan = [];
  if (typeof page.status !== 'number') faltan.push('HTTP');
  if (!page.title) faltan.push('title');
  if (!h1.length) faltan.push('h1');
  return {
    url: page.finalUrl || page.url || null,
    status: typeof page.status === 'number' ? page.status : null,
    title: page.title ? corto(page.title, 180) : null,
    h1: h1.length ? corto(h1[0], 180) : null,
    camposDesconocidos: faltan
  };
}

function acceso(pages, webFetch) {
  const blocked = pages.filter((page) => page.status !== 200);
  if (webFetch) {
    return 'curl bloqueado (' + pages.map((page) => page.status).join(', ') + '); observación parcial por WebFetch. No es una auditoría completa.';
  }
  if (!pages.length) return 'sin páginas consultadas';
  if (blocked.length) {
    return 'hay páginas inaccesibles (' + blocked.map((page) => page.status + ' ' + (page.url || '')).join('; ') + '). Esas páginas no están auditadas.';
  }
  return 'las páginas solicitadas respondieron HTTP 200. No es una auditoría de todo el sitio.';
}

function competidores(data) {
  return Object.keys(data.competitors).map((nombre) => {
    const item = data.competitors[nombre];
    const pages = (item.pages || []).map(filaPagina);
    const sitemaps = item.site && Array.isArray(item.site.sitemaps) ? item.site.sitemaps.length : null;
    return {
      nombre: nombre,
      dominio: item.domain || null,
      segmento: item.segment || null,
      clase: claseCompetidor(item.segment),
      consultado: item.consulted || null,
      robotsStatus: item.site ? item.site.robotsStatus : null,
      sitemapsObservados: sitemaps,
      paginas: pages,
      acceso: acceso(pages, item.webFetchObservation),
      metricasComerciales: null,
      nota: item.webFetchObservation ? corto(item.webFetchObservation.note || 'WebFetch parcial', 240) : null
    };
  });
}

function evidenciaDe(term, rows) {
  const key = String(term || '').toLowerCase();
  const trends = rows.filter((row) => row.source === 'Google Trends' && row.term.toLowerCase() === key);
  const web = rows.filter((row) => row.source === 'WebSearch SERP cloud' && row.term.toLowerCase() === key);
  const parts = ['Propuesta editorial del 2026-12-13. No es una orden de cambio.'];
  if (trends.length) {
    parts.push('Serie relativa de Google Trends en ' + trends.map((row) => row.market).join(', ') + '. No es un volumen y no se compara entre mercados.');
  } else {
    parts.push('Sin serie de Google Trends importada para este término.');
  }
  if (web.length) {
    parts.push('Observación WebSearch sin mercado controlado' + (web[0].intent ? ', intención clasificada del top-5: ' + web[0].intent : ', sin mayoría de intención') + '.');
  } else {
    parts.push('Sin observación WebSearch de este término.');
  }
  parts.push('Volumen mensual, dificultad orgánica y competencia publicitaria: no observados.');
  return parts.join(' ');
}

function estrategia(strategy, registry, rows, blocked) {
  const out = [];
  Object.keys(strategy.pages).forEach((id) => {
    const pageId = PAGE[id] || null;
    const page = pageId && registry.pages[pageId];
    ['es', 'en', 'fr'].forEach((lang) => {
      const proposed = strategy.pages[id][lang];
      if (!proposed) return;
      const current = page && page.locales && page.locales[lang] ? page.locales[lang] : null;
      const features = Array.isArray(proposed.featuresRequiringConfirmation) ? proposed.featuresRequiringConfirmation : [];
      const blockedHit = blocked.has(lang + '|' + String(proposed.primaryKeyword || '').toLowerCase());
      const prestaciones = features.join('; ') || 'ninguna marcada en la propuesta';
      out.push({
        pagina: id,
        lang: lang,
        tituloActual: current ? current.title : 'sin página propia',
        tituloPropuesto: proposed.seoTitle || '',
        h1Actual: current ? current.h1 : 'sin página propia',
        h1Propuesto: proposed.h1 || '',
        palabra: proposed.primaryKeyword || '',
        evidencia: evidenciaDe(proposed.primaryKeyword, rows),
        justificacion: corto(proposed.differentiation || proposed.informationalContent || strategy.basis, 360),
        prestaciones: prestaciones + (blockedHit ? ' La candidata sigue bloqueada para un texto comercial.' : ''),
        urlReal: page ? String(page.url).replace('{lang}', lang) : 'no existe; no se crea',
        urlPropuesta: proposed.urlPattern || '',
        aplicada: false
      });
    });
  });
  return out;
}

function tally(rows, keyFn) {
  const out = {};
  rows.forEach((row) => {
    const key = keyFn(row);
    out[key] = (out[key] || 0) + 1;
  });
  return out;
}

function construir() {
  const research = read('monad-keywords-research.json');
  const evidence = read('monad-keywords-evidence.json');
  const competitors = read('monad-competitors-research.json');
  const strategy = read('monad-seo-page-strategy.json');
  const candidates = read('input/candidatas.json');
  const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  const csvLines = fs.readFileSync(path.join(ROOT, 'monad-keywords-research.csv'), 'utf8').split(/\r?\n/).filter((line) => line.trim()).length - 1;
  if (!Array.isArray(research) || research.length !== 779) throw new Error('el JSON exportado no tiene 779 observaciones');
  if (csvLines !== research.length) throw new Error('el CSV no coincide con el JSON');
  if (candidates.length !== 144) throw new Error('las candidatas de la entrega no son 144');
  research.forEach((row) => {
    ['volume', 'difficulty', 'adsCompetition'].forEach((key) => {
      if (row[key] !== null && row[key] !== undefined && row[key] !== '') {
        throw new Error('había una métrica que la revisión daba por ausente: ' + key);
      }
    });
  });

  const seed = new Set(candidates.map((item) => item.lang + '|' + item.term.toLowerCase()));
  const blocked = new Set(candidates.filter((item) => item.prestacion).map((item) => item.lang + '|' + item.term.toLowerCase()));
  const accepted = [];
  const rejected = [];
  const corroborated = [];

  research.forEach((row) => {
    const identity = row.lang + '|' + String(row.term || '').toLowerCase();
    if (row.source === 'Google Trends') {
      if (!seed.has(identity)) {
        rejected.push({ grupo: 'trends', term: row.term, lang: row.lang, market: row.market, motivo: 'el idioma no coincide con una candidata original' });
        return;
      }
      accepted.push({ term: row.term, lang: row.lang, market: row.market, source: row.source, consulted: row.consulted });
      return;
    }
    if (row.source === 'WebSearch SERP cloud') {
      if (row.market) {
        rejected.push({ grupo: 'websearch', term: row.term, lang: row.lang, market: row.market, motivo: 'un mercado informado se trataría como asignación artificial' });
        return;
      }
      if (!seed.has(identity)) {
        rejected.push({ grupo: 'websearch', term: row.term, lang: row.lang, market: '', motivo: 'el idioma no está en las candidatas originales' });
        return;
      }
      const next = { term: row.term, lang: row.lang, market: '', source: row.source, consulted: row.consulted };
      if (row.intent) next.intent = row.intent;
      accepted.push(next);
      return;
    }
    if (row.source === 'Google Trends related') {
      if (seed.has(identity)) {
        accepted.push({ term: row.term, lang: row.lang, market: row.market, source: row.source, consulted: row.consulted });
        corroborated.push({ term: row.term, lang: row.lang, market: row.market, nota: 'Coincide con una candidata. El idioma de la entrega venía del mercado y aquí se conserva solo porque es el de la candidata. No es una palabra objetivo nueva.' });
        return;
      }
      rejected.push({ grupo: 'relacionada', term: row.term, lang: row.lang, market: row.market, motivo: 'idioma asignado por el mercado de la consulta; no es palabra objetivo' });
      return;
    }
    rejected.push({ grupo: 'fuente', term: row.term, lang: row.lang, market: row.market || '', motivo: 'fuente no clasificada: ' + row.source });
  });

  const seriesByKey = new Map();
  evidence.trends.forEach((item) => {
    const values = seriesValues(item.raw);
    if (!item.period || !values) {
      rejected.push({
        grupo: 'trends-sin-serie',
        term: item.term,
        lang: item.lang,
        market: item.market,
        motivo: item.status || 'respuesta sin serie temporal. No se interpreta como ausencia de búsquedas.'
      });
      return;
    }
    seriesByKey.set(item.market + '|' + item.lang + '|' + item.term, {
      values: values,
      period: item.period,
      consulted: item.consulted,
      batch: item.comparisonBatch
    });
  });

  const batches = new Map();
  accepted.filter((row) => row.source === 'Google Trends').forEach((row) => {
    const series = seriesByKey.get(row.market + '|' + row.lang + '|' + row.term);
    if (!series) throw new Error('serie ausente para ' + row.market + ' ' + row.term);
    const id = row.market + '|' + series.batch;
    if (!batches.has(id)) {
      batches.set(id, { mercado: row.market, periodo: series.period, consulted: series.consulted, terminosComparados: series.batch, filas: [] });
    }
    batches.get(id).filas.push({ term: row.term, lang: row.lang, lectura: lectura(series.values) });
  });

  const discoveredKeys = new Set();
  let discoveredExtra = 0;
  evidence.trendsDiscovered.forEach((item) => {
    const key = item.market + '|' + item.term;
    if (discoveredKeys.has(key)) discoveredExtra += 1;
    discoveredKeys.add(key);
  });

  const websearch = accepted.filter((row) => row.source === 'WebSearch SERP cloud').map((row) => ({
    term: row.term,
    lang: row.lang,
    market: 'sin mercado controlado',
    intent: row.intent || '',
    consulted: row.consulted
  }));

  const rows = importer.parse(JSON.stringify({ keywords: accepted }), 'observaciones-compatibles.json');
  const once = importer.merge(registry, rows);
  const twice = importer.merge(once, rows);
  if (twice.research.length !== once.research.length) throw new Error('la fusión no es idempotente');
  if (rows.some((row) => row.validation !== 'importada' || row.volume != null || row.difficulty != null || row.adsCompetition != null)) {
    throw new Error('el importador ha marcado una fila como validada o le ha puesto una métrica');
  }

  const relatedRejected = rejected.filter((item) => item.grupo === 'relacionada');
  const emptySeries = rejected.filter((item) => item.grupo === 'trends-sin-serie');
  const incorporacion = {
    fecha: '2026-12-13',
    zona: 'Europe/Madrid',
    validada: false,
    seleccion: 'pendiente',
    huella: sha256(path.join(ENTREGA, 'monad-seo-entrega.zip')),
    candidatas: candidates.length,
    prestacionesBloqueadas: blocked.size,
    observacionesExportadas: research.length,
    observacionesImportadas: rows.length,
    porFuente: tally(rows, (row) => row.source),
    porMercado: tally(rows, (row) => row.market || 'sin mercado controlado'),
    porIdioma: tally(rows, (row) => row.lang),
    porIntencion: tally(rows, (row) => row.intent || 'sin intención observada'),
    intencionNota: 'La intención solo entra cuando el top-5 de WebSearch tenía una mayoría clara. Es una clasificación de resultados observados, no un campo del buscador. Las series de Trends no traen intención.',
    metricasPendientes: ['volumen mensual', 'dificultad orgánica', 'competencia publicitaria'],
    diferenciasEvidencia: [
      'El JSON y el CSV exportan 779 observaciones: 188 de Google Trends, 447 consultas relacionadas únicas y 144 de WebSearch. Eso coincide con la revisión inicial.',
      'monad-keywords-evidence.json trae 189 registros de Trends. El de más es una respuesta sin serie temporal (HTTP 200 y cuerpo vacío). Los recuentos internos de la evidencia suman 188 series con datos. No se interpreta la respuesta vacía como ausencia de búsquedas.',
      'La evidencia guarda 660 filas de consultas relacionadas y sus recuentos por mercado suman 660. Son 447 términos únicos de mercado: 213 filas repiten el mismo término (top y rising, o dos términos padre). El exportable ya dejó una fila por término y mercado.',
      'importableRows de la evidencia dice 779, igual que el exportable, no igual que la suma de filas brutas.'
    ],
    metodo: [
      'Los índices de Trends se muestran dentro de su lote. No hay una tabla ni un gráfico que los compare entre lotes o mercados.',
      'Una serie entera en cero se conserva como serie relativa del lote. No se traduce a “nadie busca esto” ni a un volumen 0.',
      'Ningún índice relativo se ha convertido en volumen mensual.',
      'Las consultas relacionadas no heredan el idioma del país. Solo entran al registro las que ya eran candidatas en ese idioma.',
      'WebSearch queda como investigación general, con mercado vacío.',
      'Los textos “al alza” o “sin interés” de la entrega no se importan. La serie observada sí.',
      'Las 144 candidatas del módulo no se han sustituido ni ampliado.',
      'Las consultas nuevas quedan clasificadas y fuera de keywords.',
      'Las prestaciones no confirmadas siguen bloqueadas.',
      'Ninguna fila queda marcada como validada.'
    ],
    tendencias: {
      aviso: 'Los índices son relativos a cada lote y a cada mercado. No se comparan entre sí. Una serie en cero no es ausencia de búsquedas. No hay gráfico.',
      lotes: Array.from(batches.values())
    },
    websearch: {
      aviso: 'Resultados de la herramienta WebSearch del agente, desde una IP de nube, sin mercado controlado. No se asignan a España, Estados Unidos, Reino Unido ni Francia.',
      filas: websearch
    },
    descubiertas: {
      aviso: 'No son palabras objetivo. El autocompletado y las relacionadas sin idioma corroborado no entran en el registro.',
      relacionadasRechazadas: relatedRejected.length,
      filasRelacionadas: relatedRejected.map((item) => ({ term: item.term, market: item.market, langAsignado: item.lang, motivo: item.motivo })),
      duplicadasEnEvidencia: discoveredExtra,
      terminosUnicosEnEvidencia: discoveredKeys.size,
      corroboradas: corroborated,
      autocompletado: {
        unicas: evidence.discoveredCandidatesAutocomplete.uniqueSuggestions,
        consultas: evidence.discoveredCandidatesAutocomplete.requests,
        nota: evidence.discoveredCandidatesAutocomplete.note
      }
    },
    textosEditorialesNoImportados: accepted.filter((row) => row.source === 'Google Trends').length,
    seriesSinDatos: emptySeries,
    competidores: competidores(competitors),
    estrategiaReglas: strategy.rules,
    estrategia: estrategia(strategy, registry, rows, blocked),
    integracionesResumen: {
      searchConsole: {
        local: 'propiedad sc-domain:wearmonad.com en el registro; la API del módulo no está conectada',
        externo: 'el conector del agente vio siteOwner el 2026-12-13; 0 sitemaps enviados; sin filas de rendimiento; Google rastreó la home y encontró noindex',
        produccion: 'no conectada',
        nota: 'La canonical que vio Google es https://wearmonad.com/ y la declarada es https://wearmonad.com/en/. No se ha cambiado la web. La posición 0 de una consulta sin filas no es un ranking.'
      },
      analytics: {
        local: 'medición apagada en site.json',
        externo: 'propiedad 566159681, flujo 16435696764, G-RR0S2QTXYE; sin datos recientes; retención 14 meses; opciones de compartición pendientes de revisión; vínculo con Search Console pendiente',
        produccion: 'el conector del agente no es la API del módulo',
        nota: 'La propiedad se llama monad-8d217 y los cambios de la cuenta los hizo jmpmonge@gmail.com. No se ha modificado la compartición ni se ha creado el vínculo.'
      },
      bing: {
        local: 'adaptador de lectura preparado',
        externo: 'esta entrega no aporta evidencia de verificación',
        produccion: 'no verificado',
        nota: 'No se declara Bing verificado.'
      },
      tagManager: {
        local: 'GTM-W5DJVRVL preparado y sin cargar mientras analytics.enabled es false',
        externo: 'esta entrega no aporta evidencia de instalación ni de publicación',
        produccion: 'sin publicar',
        nota: 'No se declara el contenedor configurado ni publicado.'
      },
      merchant: {
        local: 'no hay feed',
        externo: 'el documento de Merchant es una lista futura',
        produccion: 'no configurado',
        nota: 'No se ha creado una propiedad ni un feed.'
      }
    },
    incidencias: [
      'Search Console: la home está excluida por noindex. Encaja con seo.publish en false.',
      'Search Console: canonical de Google https://wearmonad.com/ y canonical declarada https://wearmonad.com/en/. No se ha modificado.',
      'GA4 no tiene filas recientes. La compartición de datos queda pendiente de revisión.',
      'La lectura del 2026-12-13 salió del conector del agente, no de una API operativa del módulo SEO local.'
    ],
    evidencias: {
      zip: 'modulos/web/investigacion/seo-externa/2026-12-13/monad-seo-entrega.zip',
      json: 'modulos/web/investigacion/seo-externa/2026-12-13/entrega/monad-seo/monad-keywords-evidence.json',
      nota: 'La copia del zip conserva la entrega original. Los scripts de la entrega no sustituyen a scripts/seo.'
    },
    prueba: {
      filas: rows.length,
      registroAntes: Array.isArray(registry.research) ? registry.research.length : 0,
      registroDespues: once.research.length,
      segundaFusion: twice.research.length,
      idempotente: twice.research.length === once.research.length
    }
  };

  return { rows: rows, incorporacion: incorporacion, registry: registry };
}

function aplicarIntegraciones(registry) {
  const note = ' Las filas de research importadas el 2026-12-13 son observaciones con fuente y fecha, no palabras validadas.';
  if (!String(registry.notes || '').includes('no palabras validadas')) registry.notes = String(registry.notes || '') + note;
  registry.updated = '2026-12-13';
  registry.integrations.searchConsole.audit = {
    consulted: '2026-12-13',
    reader: 'conector del agente',
    localModuleApi: false,
    property: 'sc-domain:wearmonad.com',
    permission: 'siteOwner',
    sitemapsSubmitted: 0,
    organicPerformance: 'sin filas observadas',
    organicPeriod: '2025-08-01..2026-12-13',
    organicNote: 'La consulta no devolvió filas. clicks 0, impresiones 0 y posición 0 no son un ranking.',
    homepage: {
      coverage: 'Excluded by noindex tag',
      indexingState: 'BLOCKED_BY_META_TAG',
      lastCrawl: '2026-12-12T22:30:17Z',
      googleCanonical: 'https://wearmonad.com/',
      declaredCanonical: 'https://wearmonad.com/en/',
      robotsTxt: 'ALLOWED',
      fetch: 'SUCCESSFUL'
    },
    dnsTokenSeen: false
  };
  registry.integrations.analytics.audit = {
    consulted: '2026-12-13',
    reader: 'conector del agente',
    localModuleApi: false,
    propertyId: '566159681',
    propertyName: 'monad-8d217',
    streamId: '16435696764',
    measurementId: 'G-RR0S2QTXYE',
    recentData: 'sin filas en los últimos 28 días ni en tiempo real',
    retention: '14 meses',
    dataSharing: {
      observedEnabled: ['sharingWithGoogleSupportEnabled', 'sharingWithGoogleAssignedSalesEnabled', 'sharingWithOthersEnabled'],
      review: 'pendiente',
      changed: false
    },
    searchConsoleLink: 'pendiente',
    accountActor: 'jmpmonge@gmail.com'
  };
  registry.integrations.bing.audit = {
    evidenciaExterna: false,
    nota: 'La entrega no verifica Bing.'
  };
  registry.integrations.tagManager.audit = {
    evidenciaDeInstalacion: false,
    evidenciaDePublicacion: false,
    nota: 'La entrega no demuestra que el contenedor esté instalado o publicado.'
  };
  registry.integrations.merchant.audit = {
    nota: 'Sigue en fase futura. No hay feed ni propiedad de Merchant.'
  };
  ['searchConsole', 'bing', 'analytics', 'merchant'].forEach((key) => {
    if (registry.integrations[key].connected !== false) throw new Error(key + ' no puede quedar conectado');
  });
  if (registry.integrations.searchConsole.apiConnected !== false) throw new Error('la API local de Search Console sigue desconectada');
  if (registry.integrations.analytics.enabled === true) throw new Error('la analítica sigue apagada');
  if (registry.integrations.tagManager.published === true || registry.integrations.tagManager.installed === true) {
    throw new Error('Tag Manager sigue sin publicar');
  }
  if (registry.integrations.bing.verified === true) throw new Error('Bing no queda verificado');
  return registry;
}

function main() {
  const built = construir();
  fs.mkdirSync(path.dirname(IMPORTABLE), { recursive: true });
  fs.writeFileSync(IMPORTABLE, JSON.stringify({ keywords: built.rows.map((row) => {
    const copy = { term: row.term, lang: row.lang, market: row.market, source: row.source, consulted: row.consulted };
    if (row.intent) copy.intent = row.intent;
    return copy;
  }) }, null, 2) + '\n');
  fs.writeFileSync(OUT, JSON.stringify(built.incorporacion, null, 2) + '\n');
  if (process.argv.includes('--aplicar-integraciones')) {
    const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
    fs.writeFileSync(REGISTRY, JSON.stringify(aplicarIntegraciones(registry), null, 2) + '\n');
  }
  const inc = built.incorporacion;
  process.stdout.write([
    'exportadas ' + inc.observacionesExportadas,
    'importables ' + inc.observacionesImportadas,
    'fuentes ' + JSON.stringify(inc.porFuente),
    'relacionadas rechazadas ' + inc.descubiertas.relacionadasRechazadas,
    'series sin datos ' + inc.seriesSinDatos.length,
    'competidores ' + inc.competidores.length,
    'prueba idempotente ' + inc.prueba.idempotente + ' (' + inc.prueba.registroAntes + ' -> ' + inc.prueba.registroDespues + ')'
  ].join('\n') + '\n');
}

module.exports = { construir, aplicarIntegraciones, ENTREGA, IMPORTABLE, OUT };

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(String(error.stack || error.message) + '\n');
    process.exit(1);
  }
}
