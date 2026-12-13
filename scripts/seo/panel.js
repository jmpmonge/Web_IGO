'use strict';
/* Builds the operational SEO panel and applies locale edits to the registry.
   It cannot turn indexing, analytics or ads on. site.json keeps those switches. */
const fs = require('fs');
const path = require('path');
const adaptadores = require('./adaptadores');
const lanzamiento = require('./lanzamiento');

const WEB = path.resolve(__dirname, '..', '..');
const RAIZ = path.resolve(WEB, '..', '..');
const REGISTRY = path.join(__dirname, 'registry.json');
const PANEL_JSON = path.join(RAIZ, 'modulos', 'seo', 'analisis', 'datos', 'monad', 'panel.json');
const PANEL_JS = path.join(RAIZ, 'modulos', 'seo', 'analisis', 'monad-panel.js');
const IDIOMAS = ['es', 'en', 'fr'];
const CAMPOS = ['title', 'description', 'h1', 'primaryKeyword', 'secondaryKeywords', 'intent'];
const PROHIBIDOS = ['publish', 'index', 'follow', 'exclude', 'enabled', 'adsEnabled', 'connected', 'verified', 'installed', 'published', 'seo'];
const INTENCIONES = new Set(['', 'informational', 'navigational', 'commercial', 'transactional']);

function leer(rel) {
  return JSON.parse(fs.readFileSync(path.join(WEB, rel), 'utf8'));
}

function vacio(value) {
  return value === undefined || value === null || value === '' ? null : value;
}

function candidatas() {
  const file = path.join(RAIZ, 'modulos', 'seo', 'analisis', 'investigacion.js');
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  return (text.match(/\["[^"]+",\s*"(?:es|en|fr)"/g) || []).length;
}

function incorporacion() {
  const file = path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13', 'incorporacion.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function cierre() {
  const file = path.join(WEB, 'investigacion', 'seo-externa', '2026-12-13', 'cierre.json');
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function esBing(row) {
  return String(row && row.source || '').startsWith('Bing ');
}

function mediciones() {
  const dir = path.join(__dirname, 'mediciones');
  const fases = {};
  ['antes', 'despues'].forEach((fase) => {
    const file = path.join(dir, fase + '.json');
    fases[fase] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).mediciones : null;
  });
  const accesibilidad = path.join(dir, 'accesibilidad.json');
  fases.accesibilidad = fs.existsSync(accesibilidad) ? JSON.parse(fs.readFileSync(accesibilidad, 'utf8')) : null;
  return fases;
}

function comparar(fases) {
  if (!fases.antes || !fases.despues) return null;
  const clave = (item) => item.pagina + '|' + item.idioma + '|' + item.dispositivo;
  const posterior = new Map(fases.despues.filter((item) => item.laboratorio).map((item) => [clave(item), item]));
  return fases.antes.filter((item) => item.laboratorio && posterior.has(clave(item))).map((antes) => {
    const despues = posterior.get(clave(antes));
    const delta = {};
    ['performance', 'accessibility', 'bestPractices', 'seo', 'lcp_ms', 'cls', 'tbt_ms', 'fcp_ms', 'ttfb_ms', 'speedIndex_ms', 'transferencia_bytes', 'peticiones'].forEach((key) => {
      const a = antes.laboratorio[key];
      const b = despues.laboratorio[key];
      delta[key] = typeof a === 'number' && typeof b === 'number' ? Math.round((b - a) * 1000) / 1000 : null;
    });
    return { pagina: antes.pagina, idioma: antes.idioma, dispositivo: antes.dispositivo, delta: delta };
  });
}

function paginas(site, registry) {
  const siteUrl = String(site.siteUrl || '').replace(/\/+$/, '');
  return Object.keys(registry.pages).map((id) => {
    const page = registry.pages[id];
    const politica = site.seo.pages[id] || {};
    return {
      id: id,
      archivo: page.file,
      imagenSocial: page.socialImage || null,
      datosEstructurados: page.structuredData || [],
      indexacion: {
        decision: page.indexDecision || null,
        index: politica.index === true,
        follow: politica.follow !== false,
        provisional: politica.provisional === true,
        exclude: politica.exclude === true,
        publicada: false,
        nota: 'seo.publish es false. La consola no puede activar la indexacion.'
      },
      seleccion: page.seleccion || null,
      idiomas: IDIOMAS.map((lang) => {
        const loc = page.locales && page.locales[lang] ? page.locales[lang] : {};
        const ruta = siteUrl + '/' + lang + '/' + String(page.file).replace(/index\.html$/, '');
        return {
          lang: lang,
          titulo: vacio(loc.title),
          descripcion: vacio(loc.description),
          h1: vacio(loc.h1),
          palabraPrincipal: vacio(loc.primaryKeyword),
          secundarias: Array.isArray(loc.secondaryKeywords) ? loc.secondaryKeywords : [],
          intencion: vacio(loc.intent),
          canonical: siteUrl ? ruta : null,
          hreflang: siteUrl ? IDIOMAS.map((code) => ({ lang: code, href: siteUrl + '/' + code + '/' + String(page.file).replace(/index\.html$/, '') })) : null,
          xDefault: siteUrl ? siteUrl + '/en/' + String(page.file).replace(/index\.html$/, '') : null,
          validacion: loc.validation || null,
          fuente: loc.source || null,
          actualizado: loc.updated || null
        };
      })
    };
  });
}

function construir() {
  const site = leer('scripts/site.json');
  const registry = leer('scripts/seo/registry.json');
  const tandas = leer('scripts/seo/tandas.json');
  const fases = mediciones();
  const research = Array.isArray(registry.research) ? registry.research : [];
  const fechas = research.map((row) => row.consulted).filter(Boolean).sort();
  const inc = incorporacion();
  const entregaCierre = cierre();
  const incidencias = inc && Array.isArray(inc.incidencias) ? inc.incidencias.slice() : [];
  const previas = research.filter((row) => !esBing(row));
  const bing = research.filter(esBing);
  if (inc && previas.length !== inc.observacionesImportadas) {
    incidencias.push('El registro tiene ' + previas.length + ' observaciones de la primera entrega y esa incorporación esperaba ' + inc.observacionesImportadas + '.');
  }
  if (entregaCierre && bing.length !== entregaCierre.filasBing) {
    incidencias.push('El registro tiene ' + bing.length + ' filas de Bing y el cierre esperaba ' + entregaCierre.filasBing + '.');
  }
  const integraciones = {
    searchConsole: { local: 'propiedad registrada', externo: 'verificada por DNS', produccion: 'API pendiente', propiedad: 'sc-domain:wearmonad.com' },
    bing: { local: 'adaptador de lectura preparado', externo: 'sin evidencia', produccion: 'no configurado' },
    tagManager: { local: 'GTM-W5DJVRVL preparado', externo: 'contenedor identificado', produccion: 'publicacion pendiente' },
    analytics: { local: 'eventos y parametros definidos', externo: 'propiedad 566159681 identificada', produccion: 'medicion desactivada' },
    merchant: { local: 'no hay feed', externo: 'fase futura', produccion: 'no configurado' },
    adaptadores: adaptadores.estadoTodo()
  };
  if (inc && inc.integracionesResumen) {
    ['searchConsole', 'analytics', 'bing', 'tagManager', 'merchant'].forEach((key) => {
      if (inc.integracionesResumen[key]) Object.assign(integraciones[key], inc.integracionesResumen[key]);
    });
  }
  if (entregaCierre && entregaCierre.integraciones) {
    ['searchConsole', 'analytics', 'bing', 'tagManager', 'merchant'].forEach((key) => {
      if (entregaCierre.integraciones[key]) Object.assign(integraciones[key], entregaCierre.integraciones[key]);
    });
  }
  return {
    generado: new Date().toISOString(),
    fuentes: ['scripts/site.json', 'scripts/seo/registry.json', 'scripts/seo/tandas.json', 'modulos/seo/analisis/investigacion.js', 'modulos/web/investigacion/seo-externa/2026-12-13/incorporacion.json', 'modulos/web/investigacion/seo-externa/2026-12-13/cierre.json'],
    precedencia: registry.precedence,
    resumen: {
      seo: site.seo.publish === true ? 'publicable' : 'noindex intencionado',
      indexacion: 'desactivada',
      analitica: site.analytics.enabled === true ? 'activada' : 'desactivada',
      publicidad: site.analytics.adsEnabled === true ? 'activada' : 'desactivada',
      despliegue: registry.integrations.hosting && registry.integrations.hosting.deployed === true ? 'desplegado' : 'no desplegado',
      tandas: tandas.tandas,
      incidencias: incidencias,
      dependenciasExternas: [
        'Volumen mensual, dificultad orgánica y competencia publicitaria pendientes',
        'Objetivos estratégicos iniciales registrados en home, vision y wellness. No están validados por volumen.',
        'Search Console y GA4 quedan pendientes de autorización en este Mac. La cuenta de servicio sigue bloqueada',
        'Contenedor GTM-W5DJVRVL sin publicar. La exportación oficial es el formato de Google y el contrato local ya la lee',
        'Bing verificado por DNS. Las impresiones de 24 meses están importadas y no son volumen mensual',
        'Compartición de datos de GA4 pendiente de revisión',
        'Keyword Planner bloqueado: exige facturación',
        'Propiedad GA4 duplicada 569465310 en la papelera; borrado definitivo el 2027-01-17'
      ],
      validaciones: tandas.tandas.filter((item) => item.estado === 'validado_local').map((item) => item.id + ' ' + item.nombre)
    },
    paginas: paginas(site, registry),
    palabras: {
      candidatas: candidatas(),
      observaciones: research.length,
      ultimaConsulta: fechas.length ? fechas[fechas.length - 1] : null,
      nota: 'Las 144 candidatas siguen siendo hipótesis. research guarda observaciones importadas, no palabras validadas. Las filas de Bing aportan impresiones acumuladas de 24 meses en bingImpressions y no rellenan volume. home, vision y wellness tienen objetivos estratégicos iniciales en pages.seleccion. No hay volumen mensual, dificultad ni competencia publicitaria.'
    },
    investigacion: inc,
    competidores: {
      historicoIgo: 'modulos/seo/analisis/datos',
      investigacionMonad: inc ? 'modulos/web/investigacion/seo-externa/2026-12-13/incorporacion.json' : null,
      observaciones: inc ? inc.competidores.length : null,
      hipotesis: 'La entrega distingue directos, indirectos y referencias tecnológicas. No aporta tráfico, autoridad ni posiciones.',
      trafico: null,
      autoridad: null,
      posiciones: null
    },
    rendimiento: {
      antes: fases.antes,
      despues: fases.despues,
      comparacion: comparar(fases),
      accesibilidad: fases.accesibilidad,
      campo: { inp_ms: null, nota: 'No hay datos de usuarios reales. TBT no es INP.' }
    },
    integraciones: integraciones,
    auditoria: {
      sitemap: 'Sitemap publico vacio mientras seo.publish es false. La previsualizacion local no se anuncia.',
      robots: 'Allow y sin linea Sitemap. Comprobado por scripts/seo/check.js.',
      canonical: 'Canonica absoluta con siteUrl. Comprobado en local.',
      hreflang: 'es, en, fr y x-default en ingles. Comprobado en local.',
      redirecciones: '301 de index.html y barra final en el emulador local.',
      enlacesInternos: 'Comprobado por el build.',
      huerfanas: 'products y sale quedan fuera a proposito.',
      datosEstructurados: 'Organization, WebSite y WebPage activos. Product, Offer, VideoObject, BreadcrumbList y Article inactivos.',
      rendimiento: fases.despues ? 'Medicion de laboratorio posterior disponible. Vision y Wellness bajan de peso. El LCP del heroe apenas se mueve.' : 'Pendiente de la medicion posterior.',
      accesibilidad: fases.accesibilidad ? fases.accesibilidad.resuelto + ' ' + fases.accesibilidad.pendiente : 'no disponible',
      consentimiento: 'Consent Mode v2 validado en local. La recogida sigue apagada.',
      eventos: 'Contrato local con receptor simulado. No es recepcion real de GA4.'
    },
    busquedaIa: {
      entidades: 'Organization y WebSite comparten @id en todos los idiomas. WebPage apunta a esos identificadores.',
      contenidoFactual: 'No se añaden precios, disponibilidad, valoraciones ni prestaciones no confirmadas.',
      html: 'Titulos, un H1 por pagina, alt y dimensiones en las imagenes de Vision y Wellness.',
      rastreo: 'noindex intencionado. No es una instruccion de entrenamiento ni una promesa de posicion.',
      posicionamiento: null,
      propuestaExterna: inc ? 'Documento del 2026-12-13 leído como propuesta. No se ha creado llms.txt, ni feed, ni sameAs.' : null
    },
    lanzamiento: lanzamiento.procedimiento()
  };
}

function texto(value, max, etiqueta) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(etiqueta + ' no es valido');
  return value.trim();
}

function aplicar(body, registry) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('se espera un objeto');
  PROHIBIDOS.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(body, key)) throw new Error('la consola no puede cambiar ' + key);
  });
  const page = registry.pages && registry.pages[body.pageId];
  if (!page || !page.locales || !page.locales[body.lang]) throw new Error('pagina o idioma desconocido');
  const patch = body.fields;
  if (!patch || typeof patch !== 'object') throw new Error('faltan los campos');
  Object.keys(patch).forEach((key) => {
    if (CAMPOS.indexOf(key) < 0) throw new Error('campo no editable: ' + key);
  });
  const locale = page.locales[body.lang];
  if (patch.title !== undefined) locale.title = texto(patch.title, 120, 'titulo');
  if (patch.description !== undefined) locale.description = texto(patch.description, 300, 'descripcion');
  if (patch.h1 !== undefined) locale.h1 = texto(patch.h1, 160, 'h1');
  if (patch.primaryKeyword !== undefined) locale.primaryKeyword = String(patch.primaryKeyword || '').trim().slice(0, 80);
  if (patch.secondaryKeywords !== undefined) {
    if (!Array.isArray(patch.secondaryKeywords) || patch.secondaryKeywords.some((item) => typeof item !== 'string')) throw new Error('las secundarias son una lista de textos');
    locale.secondaryKeywords = patch.secondaryKeywords.map((item) => item.trim()).filter(Boolean).slice(0, 8);
  }
  if (patch.intent !== undefined) {
    const intent = String(patch.intent || '').trim();
    if (!INTENCIONES.has(intent)) throw new Error('intencion desconocida');
    locale.intent = intent;
  }
  locale.validation = 'borrador';
  locale.source = 'consola';
  locale.updated = new Date().toISOString().slice(0, 10);
  return { pageId: body.pageId, lang: body.lang, locale: locale, indexacion: 'sin cambios' };
}

function publicar() {
  const panel = construir();
  fs.mkdirSync(path.dirname(PANEL_JSON), { recursive: true });
  fs.writeFileSync(PANEL_JSON, JSON.stringify(panel, null, 2));
  fs.writeFileSync(PANEL_JS, 'window.MONAD_PANEL = ' + JSON.stringify(panel) + ';\n');
  return panel;
}

module.exports = { construir, aplicar, publicar };

if (require.main === module) {
  if (process.argv.includes('--aplicar')) {
    const chunks = [];
    process.stdin.on('data', (chunk) => chunks.push(chunk));
    process.stdin.on('end', () => {
      try {
        const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
        const resultado = aplicar(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'), registry);
        fs.writeFileSync(REGISTRY, JSON.stringify(registry, null, 2) + '\n');
        publicar();
        process.stdout.write(JSON.stringify({ ok: true, resultado: resultado }));
      } catch (error) {
        process.stderr.write(String(error.message || error));
        process.exit(1);
      }
    });
  } else {
    publicar();
    process.stdout.write('panel actualizado\n');
  }
}
