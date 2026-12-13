'use strict';
/* Shared rules for the commercial site. The browser file assets/analytics.js applies the same decisions.
   Analytics stays off unless site.json says enabled and the page is served on the official domain. */

function configuracion(site) {
  const a = site && site.analytics ? site.analytics : {};
  return {
    enabled: a.enabled === true,
    gtmId: typeof a.gtmId === 'string' ? a.gtmId : '',
    ga4Id: typeof a.ga4Id === 'string' ? a.ga4Id : '',
    domain: typeof a.domain === 'string' && a.domain ? a.domain : 'https://wearmonad.com',
    adsEnabled: a.adsEnabled === true,
    socialEnabled: a.socialEnabled === true,
    preferencesEnabled: a.preferencesEnabled === true
  };
}

function hostOficial(dominio, hostname) {
  let nombre = '';
  try { nombre = new URL(dominio).hostname.toLowerCase(); } catch (e) { return false; }
  if (nombre.indexOf('www.') === 0) nombre = nombre.slice(4);
  const host = String(hostname || '').toLowerCase();
  return host === nombre || host === 'www.' + nombre;
}

const GTM_OFICIAL = 'GTM-W5DJVRVL';

function idGtmOficial(id) {
  return id === GTM_OFICIAL;
}

function puedeCargar(config, hostname, consentimiento) {
  return !!(config && config.enabled === true && idGtmOficial(config.gtmId) && consentimiento && consentimiento.analytics === true && hostOficial(config.domain, hostname));
}

function urlDeCarga(config, hostname, consentimiento) {
  if (!puedeCargar(config, hostname, consentimiento)) return '';
  return 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(config.gtmId);
}

function estadoConsentimiento(config, guardado) {
  const analitica = !!(config && config.enabled && guardado && guardado.analytics);
  const anuncios = !!(config && config.adsEnabled && guardado && guardado.advertising);
  return {
    analytics_storage: analitica ? 'granted' : 'denied',
    ad_storage: anuncios ? 'granted' : 'denied',
    ad_user_data: anuncios ? 'granted' : 'denied',
    ad_personalization: anuncios ? 'granted' : 'denied',
    functionality_storage: 'denied',
    personalization_storage: 'denied',
    security_storage: 'granted'
  };
}

function fragmento(config, root, textos) {
  const carga = {
    enabled: config.enabled === true,
    gtmId: config.gtmId,
    ga4Id: config.ga4Id,
    domain: config.domain,
    adsEnabled: config.adsEnabled === true,
    socialEnabled: config.socialEnabled === true,
    preferencesEnabled: config.preferencesEnabled === true,
    ui: textos
  };
  return [
    '<script src="' + root + 'assets/consent-default.js"></script>',
    '<script type="application/json" id="monad-analytics-config">' + JSON.stringify(carga) + '</script>',
    '<script src="' + root + 'assets/analytics.js" defer></script>'
  ].join('\n');
}

module.exports = { configuracion, hostOficial, idGtmOficial, puedeCargar, urlDeCarga, estadoConsentimiento, fragmento };
