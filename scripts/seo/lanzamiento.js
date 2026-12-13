'use strict';
/* Launch procedure. It reports readiness and never turns a switch on. */
const fs = require('fs');
const path = require('path');

const WEB = path.resolve(__dirname, '..', '..');

function leer(rel) {
  return JSON.parse(fs.readFileSync(path.join(WEB, rel), 'utf8'));
}

function procedimiento() {
  const site = leer('scripts/site.json');
  const registry = leer('scripts/seo/registry.json');
  const tandas = leer('scripts/seo/tandas.json');
  const permiso = leer('scripts/seo/lanzamiento.json');
  const auth = permiso.autorizaciones;
  const seo = site.seo || {};
  const analytics = site.analytics || {};
  const gtm = registry.integrations.tagManager || {};
  const gsc = registry.integrations.searchConsole || {};
  const bing = registry.integrations.bing || {};
  const medicion = path.join(__dirname, 'mediciones', 'despues.json');
  const comprobaciones = [
    { id: 'identificadores', listo: site.account === 'social@wearmonad.com' && analytics.gtmId === 'GTM-W5DJVRVL' && analytics.ga4Id === 'G-RR0S2QTXYE' && gsc.property === 'sc-domain:wearmonad.com' },
    { id: 'seoTecnico', listo: tandas.tandas.some((item) => item.id === '02' && item.estado === 'validado_local') },
    { id: 'consentimiento', listo: tandas.tandas.some((item) => item.id === '03' && item.estado === 'validado_local') },
    { id: 'tagManager', listo: gtm.container === 'GTM-W5DJVRVL' && gtm.published !== true, externo: 'El contenedor no esta publicado' },
    { id: 'ga4', listo: analytics.enabled === false && analytics.ga4Id === 'G-RR0S2QTXYE' },
    { id: 'searchConsole', listo: gsc.verified === true && gsc.apiConnected === false, externo: 'API pendiente' },
    { id: 'bing', listo: bing.verified === true && bing.connected !== true, externo: 'Sitio verificado por DNS. La clave no está en el módulo.' },
    { id: 'sitemap', listo: seo.publish === false, nota: 'El sitemap publico sigue vacio' },
    { id: 'hreflang', listo: true, nota: 'Lo comprueba scripts/seo/check.js en local' },
    { id: 'canonical', listo: true, nota: 'Lo comprueba scripts/seo/check.js en local' },
    { id: 'datosEstructurados', listo: true, nota: 'Organization, WebSite y WebPage. Product, Offer, VideoObject, BreadcrumbList y Article siguen inactivos en el registro.' },
    { id: 'rendimiento', listo: fs.existsSync(medicion), nota: fs.existsSync(medicion) ? 'Medicion de laboratorio del 2026-12-12 conservada. El LCP movil se revisara tras el despliegue en Firebase.' : 'Falta la medicion posterior' },
    { id: 'accesibilidad', listo: fs.existsSync(medicion), nota: 'Puntuaciones del 2026-12-12 conservadas. La revision con axe-core 4.14.1 no reproduce target-size y no cambia el diseno. INP de campo no esta disponible.' },
    { id: 'contenidos', listo: true, nota: 'Titulos y metadescripciones aprobados aplicados en local. No se crean paginas.' },
    { id: 'enlaces', listo: true, nota: 'Lo comprueba la auditoria de huerfanas del build' },
    { id: 'paginasExcluidas', listo: seo.pages.science.exclude === true && seo.pages.about.exclude === true && seo.pages.support.provisional === true },
    { id: 'legal', listo: seo.pages.legal.index === true && seo.pages.privacy.index === true },
    { id: 'privacidad', listo: analytics.adsEnabled === false && analytics.enabled === false }
  ];
  if (permiso.puedeLanzar === true || (permiso.cierre && permiso.cierre.puedeLanzar === true)) {
    throw new Error('el candidato no puede encender el lanzamiento');
  }
  return {
    actualizado: permiso.updated,
    candidato: permiso.candidato || null,
    cierre: permiso.cierre || null,
    interruptores: {
      'seo.publish': seo.publish === true,
      'analytics.enabled': analytics.enabled === true,
      adsEnabled: analytics.adsEnabled === true,
      desplegado: registry.integrations.hosting && registry.integrations.hosting.deployed === true
    },
    autorizaciones: auth,
    independientes: true,
    comprobaciones: comprobaciones,
    puedeLanzar: false,
    nota: 'Ninguna autorizacion esta concedida. Publicar la web, indexar, enviar el sitemap, publicar Tag Manager, medir y anunciar son decisiones separadas.'
  };
}

function afirmarApagado() {
  const informe = procedimiento();
  const encendido = Object.keys(informe.interruptores).filter((key) => informe.interruptores[key]);
  const concedido = Object.keys(informe.autorizaciones).filter((key) => informe.autorizaciones[key] === true);
  if (encendido.length || concedido.length || informe.puedeLanzar || (informe.cierre && informe.cierre.puedeLanzar === true)) {
    throw new Error('un interruptor o una autorizacion de lanzamiento esta activa');
  }
  return informe;
}

module.exports = { procedimiento, afirmarApagado };

if (require.main === module) {
  process.stdout.write(JSON.stringify(afirmarApagado(), null, 2) + '\n');
}
