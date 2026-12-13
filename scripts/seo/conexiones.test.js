'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const adaptadores = require('./adaptadores');

const WEB = path.resolve(__dirname, '..', '..');
const SECRETO = 'secreto-no-sale-en-la-respuesta';
const TOKEN = 'ya29.token-de-prueba-que-no-puede-salir';
const CLAVE_BING = 'bing-clave-de-prueba-que-no-puede-salir';

function aislar() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monad-seo-'));
  const nombres = {
    config: 'MONAD_CONFIG_DIR',
    gsc: 'MONAD_GSC_CREDENTIALS',
    ga4: 'MONAD_GA4_CREDENTIALS',
    bing: 'BING_WEBMASTER_API_KEY',
    bing2: 'MONAD_BING_API_KEY',
    bingArchivo: 'BING_WEBMASTER_API_KEY_FILE',
    cliente: 'GOOGLE_OAUTH_CLIENT_FILE',
    token: 'GOOGLE_OAUTH_TOKEN_FILE',
    propiedad: 'GA4_PROPERTY_ID',
    sitio: 'GSC_SITE_URL',
    bingSitio: 'MONAD_BING_SITE'
  };
  const previo = {};
  Object.entries(nombres).forEach(([clave, nombre]) => { previo[clave] = process.env[nombre]; });
  process.env.MONAD_CONFIG_DIR = dir;
  Object.entries(nombres).forEach(([clave, nombre]) => { if (clave !== 'config') delete process.env[nombre]; });
  return {
    dir: dir,
    soltar() {
      Object.entries(nombres).forEach(([clave, nombre]) => {
        if (previo[clave] === undefined) delete process.env[nombre];
        else process.env[nombre] = previo[clave];
      });
    }
  };
}

function respuesta(status, body) {
  return { ok: status >= 200 && status < 300, status: status, json: async () => body };
}

function escribirToken(dir, extra) {
  fs.writeFileSync(path.join(dir, 'google-oauth-token-social.json'), JSON.stringify(Object.assign({
    type: 'authorized_user',
    client_id: 'cliente.apps.googleusercontent.com',
    client_secret: SECRETO,
    refresh_token: '1//refresh-de-prueba',
    access_token: TOKEN,
    token: TOKEN,
    scope: adaptadores.FUENTES.searchConsole.alcance + ' ' + adaptadores.FUENTES.analytics.alcance,
    expiry: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    obtenido: new Date().toISOString()
  }, extra || {})));
}

function escribirCliente(dir) {
  fs.writeFileSync(path.join(dir, 'google-oauth-client-monad-seo-desktop.json'), JSON.stringify({
    installed: { client_id: 'cliente.apps.googleusercontent.com', client_secret: SECRETO }
  }));
}

test('sin credenciales el estado es pendiente y no hay consulta', async () => {
  const caja = aislar();
  try {
    const estado = adaptadores.estadoTodo();
    assert.equal(estado.searchConsole.estado, 'Pendiente de autorización');
    assert.equal(estado.searchConsole.connected, false);
    assert.equal(estado.analytics.estado, 'Pendiente de autorización');
    assert.equal(estado.bing.estado, 'Pendiente de autorización');
    assert.equal(estado.analytics.enabled, false);
    const gsc = await adaptadores.consultar('searchConsole');
    assert.equal(gsc.connected, false);
    assert.equal(gsc.lastQuery, null);
    assert.equal(gsc.rows, null);
  } finally { caja.soltar(); }
});

test('una respuesta vacía de GA4 cuenta como conexión verificada', async () => {
  const caja = aislar();
  try {
    escribirToken(caja.dir);
    const informe = await adaptadores.consultar('analytics', {
      fetch: async () => respuesta(200, { rowCount: 0, rows: [] }),
      esperar: async () => {}
    });
    assert.equal(informe.estado, 'Conectado y verificado');
    assert.equal(informe.connected, true);
    assert.equal(informe.rows, 0);
    assert.ok(informe.lastQuery);
    const vacio = await adaptadores.consultar('searchConsole', {
      fetch: async () => respuesta(200, {}),
      esperar: async () => {}
    });
    assert.equal(vacio.estado, 'Conectado y verificado');
    assert.equal(vacio.rows, 0);
    assert.equal(JSON.stringify(informe).includes(TOKEN), false);
    assert.equal(JSON.stringify(informe).includes(SECRETO), false);
  } finally { caja.soltar(); }
});

test('invalid_grant pide reautorización y no reintenta', async () => {
  const caja = aislar();
  try {
    escribirToken(caja.dir, { access_token: '', token: '', expiry: '2020-01-01T00:00:00.000Z' });
    let llamadas = 0;
    const informe = await adaptadores.consultar('searchConsole', {
      fetch: async (url) => {
        llamadas += 1;
        assert.match(String(url), /oauth2\.googleapis\.com\/token/);
        return respuesta(400, { error: 'invalid_grant' });
      },
      esperar: async () => {}
    });
    assert.equal(llamadas, 1);
    assert.equal(informe.estado, 'Necesita reautorización');
    assert.equal(informe.connected, false);
    assert.equal(JSON.stringify(informe).includes(SECRETO), false);
    assert.equal(adaptadores.estadoTodo().searchConsole.estado, 'Necesita reautorización');
  } finally { caja.soltar(); }
});

test('403 es un error de permisos y 503 es temporal', async () => {
  const caja = aislar();
  try {
    escribirToken(caja.dir);
    let permisos = 0;
    const denegado = await adaptadores.consultar('searchConsole', {
      fetch: async () => { permisos += 1; return respuesta(403, { error: { status: 'PERMISSION_DENIED' } }); },
      esperar: async () => {}
    });
    assert.equal(permisos, 1);
    assert.equal(denegado.estado, 'Error de permisos');
    let temporales = 0;
    const caido = await adaptadores.consultar('analytics', {
      fetch: async () => { temporales += 1; return respuesta(503, {}); },
      esperar: async () => {}
    });
    assert.equal(temporales, 4);
    assert.equal(caido.estado, 'Error temporal de conexión');
    assert.equal(caido.connected, false);
  } finally { caja.soltar(); }
});

test('un 401 renueva el token una vez y luego consulta', async () => {
  const caja = aislar();
  try {
    escribirToken(caja.dir);
    const vistas = [];
    const informe = await adaptadores.consultar('searchConsole', {
      fetch: async (url) => {
        vistas.push(String(url));
        if (String(url).includes('oauth2.googleapis.com')) return respuesta(200, { access_token: 'ya29.renovado', expires_in: 3600 });
        if (vistas.filter((item) => item.includes('searchAnalytics')).length === 1) return respuesta(401, {});
        return respuesta(200, { rows: [] });
      },
      esperar: async () => {}
    });
    assert.equal(informe.estado, 'Conectado y verificado');
    assert.equal(informe.rows, 0);
    assert.equal(vistas.filter((item) => item.includes('oauth2.googleapis.com')).length, 1);
    assert.equal(JSON.stringify(informe).includes('ya29.renovado'), false);
  } finally { caja.soltar(); }
});

test('Bing solo admite lectura y una comprobación no reimporta', async () => {
  const caja = aislar();
  const registro = path.join(__dirname, 'registry.json');
  const antes = fs.statSync(registro);
  try {
    assert.throws(() => adaptadores.solicitudBing('SubmitUrl', {}), /no permitido/);
    assert.throws(() => adaptadores.solicitudBing('SubmitFeed', {}), /no permitido/);
    assert.throws(() => adaptadores.solicitudBing('SubmitUrlBatch', {}), /no permitido/);
    fs.writeFileSync(path.join(caja.dir, 'bing-webmaster-api-key'), CLAVE_BING + '\n', { mode: 0o600 });
    let url = '';
    const informe = await adaptadores.consultar('bing', {
      fetch: async (pedida) => { url = String(pedida); return respuesta(200, { d: { Impressions: 0 } }); },
      esperar: async () => {}
    });
    assert.match(url, /\/GetKeyword\?/);
    assert.equal(url.includes('Submit'), false);
    assert.equal(informe.estado, 'Conectado y verificado');
    assert.equal(informe.rows, 1);
    assert.equal(JSON.stringify(informe).includes(CLAVE_BING), false);
    assert.equal(url.includes('apikey=REDACTED'), false);
    const despues = fs.statSync(registro);
    assert.equal(despues.size, antes.size);
    assert.equal(despues.mtimeMs, antes.mtimeMs);
  } finally { caja.soltar(); }
});

test('la autorización no devuelve el secreto y la lista blanca rechaza escrituras', () => {
  const caja = aislar();
  try {
    escribirCliente(caja.dir);
    const alta = adaptadores.autorizar();
    assert.equal(alta.ok, true);
    assert.match(alta.url, /redirect_uri=http%3A%2F%2Flocalhost%3A8765%2F/);
    assert.match(alta.url, /webmasters\.readonly/);
    assert.match(alta.url, /analytics\.readonly/);
    assert.equal(alta.url.includes('client_secret'), false);
    assert.equal(JSON.stringify(alta).includes(SECRETO), false);
    assert.equal(fs.statSync(path.join(caja.dir, 'oauth-pending.json')).mode & 0o777, 0o600);
    assert.equal(adaptadores.urlPermitida('searchConsole', 'https://searchconsole.googleapis.com/webmasters/v3/sites/x/sitemaps', 'POST'), false);
    assert.equal(adaptadores.urlPermitida('searchConsole', 'https://searchconsole.googleapis.com/webmasters/v3/sites/x/sitemaps', 'GET'), true);
    assert.equal(adaptadores.urlPermitida('searchConsole', 'https://www.googleapis.com/webmasters/v3/sites', 'GET'), true);
    assert.equal(adaptadores.urlPermitida('searchConsole', 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', 'POST'), true);
    assert.equal(adaptadores.urlPermitida('searchConsole', 'https://indexing.googleapis.com/v3/urlNotifications:publish', 'POST'), false);
    assert.equal(adaptadores.urlPermitida('analytics', 'https://analyticsadmin.googleapis.com/v1beta/accountSummaries', 'GET'), true);
    assert.equal(adaptadores.urlPermitida('analytics', 'https://analyticsadmin.googleapis.com/v1beta/properties/566159681', 'GET'), true);
    assert.equal(adaptadores.urlPermitida('analytics', 'https://analyticsdata.googleapis.com/v1beta/properties/566159681/metadata', 'GET'), true);
    assert.equal(adaptadores.urlPermitida('analytics', 'https://www.google-analytics.com/mp/collect', 'POST'), false);
    assert.equal(adaptadores.urlPermitida('searchConsole', adaptadores.FUENTES.searchConsole.consulta.url, 'POST'), true);
    assert.equal(adaptadores.urlPermitida('analytics', adaptadores.FUENTES.analytics.consulta.url, 'POST'), true);
    const site = fs.readFileSync(path.join(WEB, 'scripts', 'site.json'), 'utf8');
    const navegador = fs.readFileSync(path.join(WEB, 'assets', 'analytics.js'), 'utf8');
    assert.match(site, /"gtmId": "GTM-W5DJVRVL"/);
    assert.match(site, /"ga4Id": "G-RR0S2QTXYE"/);
    assert.match(site, /"enabled": false/);
    assert.match(site, /"adsEnabled": false/);
    assert.match(site, /"publish": false/);
    assert.equal(site.includes('GTM-N656B4XV'), false);
    assert.equal(site.includes('G-8H4ERGJMBP'), false);
    assert.match(navegador, /GTM-W5DJVRVL/);
    assert.equal(navegador.includes('G-8H4ERGJMBP'), false);
  } finally { caja.soltar(); }
});

test('google-api.env señala el token y no vuelca secretos', () => {
  const caja = aislar();
  try {
    const ruta = path.join(caja.dir, 'token-social.json');
    fs.writeFileSync(ruta, JSON.stringify({
      type: 'authorized_user',
      refresh_token: '1//refresh-de-prueba',
      token: TOKEN,
      scope: adaptadores.FUENTES.searchConsole.alcance + ' ' + adaptadores.FUENTES.analytics.alcance,
      expiry: new Date(Date.now() + 30 * 60 * 1000).toISOString()
    }));
    fs.writeFileSync(path.join(caja.dir, 'google-api.env'), [
      'GOOGLE_OAUTH_TOKEN_FILE=' + ruta,
      'GA4_PROPERTY_ID=566159681',
      'GSC_SITE_URL=sc-domain:wearmonad.com',
      'NO_DEBE_SALIR=secreto-del-env-que-no-puede-salir',
      'BING_WEBMASTER_API_KEY=   # vacio a proposito'
    ].join('\n'));
    const estado = adaptadores.estadoTodo();
    assert.equal(estado.searchConsole.estado, 'Autorizado');
    assert.equal(estado.analytics.propiedad, '566159681');
    assert.equal(estado.searchConsole.propiedad, 'sc-domain:wearmonad.com');
    assert.equal(estado.oauthPublicada, true);
    assert.equal(estado.verificacionGoogle, false);
    assert.equal(JSON.stringify(estado).includes('2026-12-21'), false);
    assert.equal(JSON.stringify(estado).includes('secreto-del-env-que-no-puede-salir'), false);
    assert.equal(JSON.stringify(estado).includes(TOKEN), false);
  } finally {
    delete process.env.NO_DEBE_SALIR;
    caja.soltar();
  }
});

test('un token de acceso caducado se renueva una vez antes de consultar', async () => {
  const caja = aislar();
  try {
    escribirToken(caja.dir, { access_token: TOKEN, token: TOKEN, expiry: '2020-01-01T00:00:00.000Z' });
    let oauth = 0;
    const informe = await adaptadores.consultar('searchConsole', {
      esperar: async () => {},
      fetch: async (url) => {
        if (String(url).includes('oauth2.googleapis.com')) {
          oauth += 1;
          return respuesta(200, { access_token: 'ya29.renovado-acceso', expires_in: 3600, scope: adaptadores.FUENTES.searchConsole.alcance + ' ' + adaptadores.FUENTES.analytics.alcance });
        }
        return respuesta(200, { rows: [{ keys: ['monad'], clicks: 0, impressions: 0 }] });
      }
    });
    assert.equal(oauth, 1);
    assert.equal(informe.estado, 'Conectado y verificado');
    assert.equal(informe.connected, true);
    assert.equal(JSON.stringify(informe).includes('ya29.renovado-acceso'), false);
    assert.equal(JSON.stringify(adaptadores.estadoTodo()).includes('2026-12-21'), false);
  } finally { caja.soltar(); }
});
