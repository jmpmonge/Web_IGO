'use strict';
/* Read-only adapters. Secrets stay in ~/.config/monad, outside this repository.
   A service-account key is refused. A connection is verified only after a real
   read query. Manual import remains available and does not count as a query. */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ESTADOS = {
  pendiente: 'Pendiente de autorización',
  autorizado: 'Autorizado',
  verificado: 'Conectado y verificado',
  reautorizar: 'Necesita reautorización',
  permisos: 'Error de permisos',
  temporal: 'Error temporal de conexión'
};
const ALCANCES = [
  'https://www.googleapis.com/auth/webmasters.readonly',
  'https://www.googleapis.com/auth/analytics.readonly'
];
const REDIRECT = 'http://localhost:8765/';
const CUENTA = 'social@wearmonad.com';
const BING_PERMITIDOS = new Set(['GetKeyword', 'GetKeywordStats', 'GetRelatedKeywords']);
const BING_BASE = 'https://ssl.bing.com/webmaster/api.svc/json/';
const ESPERA_BASE_MS = 1500;
const INTENTOS = 4;

const FUENTES = {
  searchConsole: {
    propiedad: 'sc-domain:wearmonad.com',
    lectura: ['clicks', 'impressions', 'ctr', 'position', 'queries', 'pages', 'countries', 'devices', 'period', 'sitemaps', 'urlInspection'],
    credencial: 'MONAD_GSC_CREDENTIALS',
    alcance: ALCANCES[0],
    cuota: 'La API de Search Console limita las consultas por proyecto. Este modulo no consulta si no hay credencial.',
    bloqueo: 'Pendiente de autorización. Descarga el cliente OAuth en el Mac y pulsa Autorizar Google en Integraciones. La cuenta de servicio sigue bloqueada.',
    consulta: {
      metodo: 'POST',
      url: 'https://searchconsole.googleapis.com/webmasters/v3/sites/' + encodeURIComponent('sc-domain:wearmonad.com') + '/searchAnalytics/query',
      cuerpo: { startDate: '2026-11-15', endDate: '2026-12-12', dimensions: ['query'], rowLimit: 5, dataState: 'final' }
    }
  },
  analytics: {
    propiedad: '566159681',
    flujo: '16435696764',
    medicion: 'G-RR0S2QTXYE',
    lectura: ['users', 'sessions', 'pages', 'events', 'sources', 'channels', 'conversions'],
    credencial: 'MONAD_GA4_CREDENTIALS',
    alcance: ALCANCES[1],
    cuota: 'La Data API tiene cuota diaria por propiedad. Leerla no enciende analytics.enabled.',
    bloqueo: 'Pendiente de autorización. La misma autorización de solo lectura sirve para GA4. La medición sigue apagada.',
    consulta: {
      metodo: 'POST',
      url: 'https://analyticsdata.googleapis.com/v1beta/properties/566159681:runReport',
      cuerpo: { dateRanges: [{ startDate: '28daysAgo', endDate: 'yesterday' }], metrics: [{ name: 'sessions' }], limit: 1 }
    }
  },
  bing: {
    lectura: ['performance', 'queries', 'pages', 'indexStatus'],
    credencial: 'MONAD_BING_API_KEY',
    alcance: 'lectura',
    cuota: 'La comprobación hace una sola llamada GetKeyword. No vuelve a descargar las 4989 filas.',
    bloqueo: 'Pendiente de autorización. Guarda la clave de Bing en ~/.config/monad/bing-webmaster-api-key. Las impresiones ya importadas no se vuelven a descargar.',
    consulta: {
      metodo: 'GET',
      metodoBing: 'GetKeyword',
      params: { q: 'monad', country: 'es', language: 'es-ES', startDate: '2024-12-12', endDate: '2026-12-11' }
    }
  }
};

const MANUAL = [
  'Crea la carpeta con: mkdir -p ~/.config/monad && chmod 700 ~/.config/monad',
  'En Google Cloud, entra como social@wearmonad.com, proyecto monad-seo-api, cliente monad-seo-desktop, y descarga el JSON.',
  'Guárdalo como ~/.config/monad/google-oauth-client-monad-seo-desktop.json y haz chmod 600. No lo pegues en el chat.',
  'Arranca la consola (python3 modulos/seo/analisis/pipeline/servidor.py) y, en Integraciones, pulsa Autorizar Google.',
  'Acepta solo los dos permisos de lectura con social@wearmonad.com. La vuelta llega a http://localhost:8765/ y la consola guarda el token fuera del repositorio.',
  'La clave de Bing se guarda en ~/.config/monad/bing-webmaster-api-key (chmod 600). Después pulsa Comprobar conexiones.',
  'El módulo lee ~/.config/monad/google-api.env y no copia sus valores al repositorio. La aplicación OAuth está en producción, sin verificación de Google. El token de renovación no tiene una caducidad fija de siete días. El de acceso se renueva solo al consultar. Si Google responde invalid_grant, el estado pasa a Necesita reautorización y no se reintenta en bucle. No actives facturación ni los interruptores de lanzamiento.'
];

const RAIZ_WEB = path.resolve(__dirname, '..', '..');
const RAIZ_REPO = path.resolve(RAIZ_WEB, '..', '..');
let entornoCargadoDesde = '';

function cargarEntorno() {
  const dir = process.env.MONAD_CONFIG_DIR
    ? path.resolve(process.env.MONAD_CONFIG_DIR)
    : path.join(os.homedir(), '.config', 'monad');
  if (!fueraDelRepositorio(dir) || entornoCargadoDesde === dir) return;
  entornoCargadoDesde = dir;
  const archivo = path.join(dir, 'google-api.env');
  if (!fs.existsSync(archivo)) return;
  let texto = '';
  try { texto = fs.readFileSync(archivo, 'utf8'); } catch (error) { return; }
  texto.split(/\r?\n/).forEach((linea) => {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) return;
    const eq = limpia.indexOf('=');
    if (eq < 1) return;
    const clave = limpia.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(clave) || process.env[clave]) return;
    let valor = limpia.slice(eq + 1).trim().replace(/\s+#.*$/, '');
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) valor = valor.slice(1, -1);
    valor = valor.replace(/\$\{HOME\}|\$HOME/g, os.homedir());
    if (!valor || valor.startsWith('<')) return;
    process.env[clave] = valor;
  });
}

function fueraDelRepositorio(abs) {
  const normal = path.resolve(abs);
  return [RAIZ_WEB, RAIZ_REPO].every((raiz) => normal !== raiz && !normal.startsWith(raiz + path.sep));
}

function configDir() {
  cargarEntorno();
  const dir = process.env.MONAD_CONFIG_DIR
    ? path.resolve(process.env.MONAD_CONFIG_DIR)
    : path.join(os.homedir(), '.config', 'monad');
  if (!fueraDelRepositorio(dir)) return null;
  return dir;
}

function asegurarDir() {
  const dir = configDir();
  if (!dir) throw new Error('la carpeta de credenciales no puede estar dentro del repositorio');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
  return dir;
}

function escribirSecreto(ruta, texto) {
  if (!fueraDelRepositorio(ruta)) throw new Error('no se escribe un secreto dentro del repositorio');
  asegurarDir();
  const fd = fs.openSync(ruta, 'w', 0o600);
  try { fs.writeFileSync(fd, texto); } finally { fs.closeSync(fd); }
  fs.chmodSync(ruta, 0o600);
}

function rutaToken() {
  cargarEntorno();
  if (process.env.GOOGLE_OAUTH_TOKEN_FILE) return path.resolve(process.env.GOOGLE_OAUTH_TOKEN_FILE);
  return path.join(configDir() || path.join(os.homedir(), '.config', 'monad'), 'google-oauth-token-social.json');
}

function rutaCliente() {
  cargarEntorno();
  if (process.env.GOOGLE_OAUTH_CLIENT_FILE) return path.resolve(process.env.GOOGLE_OAUTH_CLIENT_FILE);
  const dir = configDir();
  return dir ? path.join(dir, 'google-oauth-client-monad-seo-desktop.json') : '';
}

function rutaBing() {
  const dir = configDir();
  return dir ? path.join(dir, 'bing-webmaster-api-key') : '';
}

function rutaPendiente() {
  const dir = configDir();
  return dir ? path.join(dir, 'oauth-pending.json') : '';
}

function rutaConsultas() {
  const dir = configDir();
  return dir ? path.join(dir, 'consultas.json') : '';
}

function credencial(nombre) {
  const especifica = process.env[nombre];
  const ruta = especifica ? path.resolve(especifica) : (nombre === 'MONAD_BING_API_KEY' ? rutaBing() : rutaToken());
  if (!ruta) return null;
  const abs = path.resolve(ruta);
  if (!fueraDelRepositorio(abs) || !fs.existsSync(abs)) return null;
  return { presente: true, ruta: abs };
}

function limpiar(texto, secretos) {
  let salida = String(texto || '');
  (secretos || []).forEach((secreto) => {
    if (secreto && String(secreto).length > 4) salida = salida.split(String(secreto)).join('REDACTED');
  });
  return salida
    .replace(/apikey=[^&\s"']+/gi, 'apikey=REDACTED')
    .replace(/Bearer\s+\S+/gi, 'Bearer REDACTED')
    .replace(/(client_secret|refresh_token|access_token|code|code_verifier)=[^&\s"']+/gi, '$1=REDACTED');
}

function publico(valor, secretos) {
  return JSON.parse(JSON.stringify(valor, (clave, item) => {
    if (/token|secret|apikey|private_key|verifier|authorization|code/i.test(clave) && clave !== 'codigo') return undefined;
    if (typeof item === 'string') return limpiar(item, secretos);
    return item;
  }));
}

function sinConexion(estado, motivo, extra) {
  return Object.assign({
    estado: estado,
    connected: false,
    lastQuery: null,
    caducidad: null,
    rows: null,
    source: null,
    bloqueo: motivo
  }, extra || {});
}

function leerJson(ruta) {
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (error) { return null; }
}

function leerCliente() {
  const ruta = rutaCliente();
  if (!ruta || !fueraDelRepositorio(ruta) || !fs.existsSync(ruta)) return null;
  const data = leerJson(ruta);
  const installed = data && (data.installed || data.web);
  if (!installed || !installed.client_id || !installed.client_secret) return null;
  return { client_id: installed.client_id, client_secret: installed.client_secret, ruta: ruta };
}

function leerClaveBing() {
  cargarEntorno();
  const archivoClave = process.env.BING_WEBMASTER_API_KEY_FILE;
  if (archivoClave) {
    const abs = path.resolve(archivoClave);
    if (fueraDelRepositorio(abs) && fs.existsSync(abs)) return fs.readFileSync(abs, 'utf8').trim();
  }
  const env = process.env.BING_WEBMASTER_API_KEY || process.env.MONAD_BING_API_KEY || '';
  if (env && fs.existsSync(env) && fueraDelRepositorio(path.resolve(env))) {
    return fs.readFileSync(path.resolve(env), 'utf8').trim();
  }
  if (env && !env.includes('/') && !env.includes('\\')) return env.trim();
  const archivo = credencial('MONAD_BING_API_KEY');
  if (!archivo) return '';
  return fs.readFileSync(archivo.ruta, 'utf8').trim();
}

function leerToken(nombre) {
  const archivo = credencial(nombre);
  if (!archivo) return { error: sinConexion(ESTADOS.pendiente, FUENTES[nombre === 'MONAD_BING_API_KEY' ? 'bing' : 'searchConsole'].bloqueo) };
  const data = leerJson(archivo.ruta);
  if (!data || typeof data !== 'object' || data.type === 'service_account' || data.private_key) {
    return { error: sinConexion(ESTADOS.pendiente, 'Cuenta de servicio aplazada. Este módulo no usa claves JSON de cuenta de servicio.') };
  }
  const access = typeof data.access_token === 'string' ? data.access_token : (typeof data.token === 'string' ? data.token : '');
  const refresh = typeof data.refresh_token === 'string' ? data.refresh_token : '';
  if (!access && !refresh) return { error: sinConexion(ESTADOS.pendiente, 'El fichero no trae un token de usuario. Autoriza Google desde Integraciones.') };
  const caducidad = typeof data.expiry === 'string' ? data.expiry : (typeof data.expiry_date === 'number' ? new Date(data.expiry_date).toISOString() : null);
  const scope = Array.isArray(data.scopes) ? data.scopes.join(' ') : (typeof data.scope === 'string' ? data.scope : '');
  const obtenido = typeof data.obtenido === 'string' ? data.obtenido : null;
  return { access: access, refresh: refresh, caducidad: caducidad, scope: scope, obtenido: obtenido, data: data, ruta: archivo.ruta };
}

function consultasGuardadas() {
  const ruta = rutaConsultas();
  if (!ruta || !fs.existsSync(ruta)) return {};
  const data = leerJson(ruta);
  return data && typeof data === 'object' ? data : {};
}

function guardarConsulta(kind, informe) {
  const ruta = rutaConsultas();
  if (!ruta) return;
  const previo = consultasGuardadas();
  previo[kind] = {
    estado: informe.estado,
    connected: informe.connected === true,
    lastQuery: informe.lastQuery,
    caducidad: informe.caducidad,
    rows: informe.rows,
    source: informe.source,
    bloqueo: informe.bloqueo
  };
  escribirSecreto(ruta, JSON.stringify(previo, null, 2));
}

function estado(clave) {
  const fuente = FUENTES[clave];
  if (clave === 'bing') {
    const claveBing = leerClaveBing();
    const guardado = consultasGuardadas().bing;
    if (!claveBing) return baseEstado(clave, sinConexion(ESTADOS.pendiente, fuente.bloqueo));
    if (guardado && guardado.connected === true) {
      return baseEstado(clave, Object.assign(sinConexion(ESTADOS.verificado, null), guardado, { connected: true, bloqueo: null }));
    }
    if (guardado && guardado.estado && guardado.estado !== ESTADOS.autorizado) return baseEstado(clave, Object.assign(sinConexion(guardado.estado, guardado.bloqueo), { caducidad: null }));
    return baseEstado(clave, sinConexion(ESTADOS.autorizado, 'La clave está en el Mac. Falta la comprobación GetKeyword. No se repite la importación.'));
  }
  const token = leerToken(fuente.credencial);
  if (token.error) {
    if (token.error.estado === ESTADOS.pendiente && !/Cuenta de servicio/.test(token.error.bloqueo || '')) token.error.bloqueo = fuente.bloqueo;
    return baseEstado(clave, token.error);
  }
  const guardado = consultasGuardadas()[clave];
  if (guardado && guardado.estado === ESTADOS.verificado && guardado.connected === true) {
    return baseEstado(clave, Object.assign(sinConexion(ESTADOS.verificado, null), guardado, { connected: true, caducidad: guardado.caducidad || token.caducidad, bloqueo: null }));
  }
  if (guardado && (guardado.estado === ESTADOS.reautorizar || guardado.estado === ESTADOS.permisos || guardado.estado === ESTADOS.temporal)) {
    return baseEstado(clave, sinConexion(guardado.estado, guardado.bloqueo, { caducidad: token.caducidad }));
  }
  return baseEstado(clave, sinConexion(ESTADOS.autorizado, 'Hay un token de solo lectura fuera del repositorio. Falta una consulta real desde el módulo.', { caducidad: token.caducidad }));
}

function baseEstado(clave, informe) {
  const fuente = FUENTES[clave];
  return {
    clave: clave,
    estado: informe.estado,
    configuracionLocal: 'preparada',
    conexionExterna: informe.estado,
    produccion: 'no activa',
    connected: informe.connected === true,
    lastQuery: informe.lastQuery || null,
    caducidad: informe.caducidad || null,
    source: informe.source || null,
    rows: informe.rows === undefined ? null : informe.rows,
    bloqueo: informe.bloqueo || null,
    cuota: fuente.cuota,
    lectura: fuente.lectura
  };
}

function estadoTodo() {
  return {
    searchConsole: Object.assign({ propiedad: sitioGsc(), verified: true, verification: 'dns' }, estado('searchConsole')),
    analytics: Object.assign({ propiedad: idGa4(), enabled: false }, estado('analytics')),
    bing: Object.assign({ verified: true, apiEnModulo: false, filasImportadas: 4989 }, estado('bing')),
    merchant: { fase: 'futura', estado: ESTADOS.pendiente, connected: false, lastQuery: null, caducidad: null, source: null, bloqueo: 'Sin precio ni disponibilidad. No hay feed.' },
    manual: MANUAL,
    cuentaServicio: 'bloqueada',
    oauthPublicada: true,
    verificacionGoogle: false
  };
}

function idGa4() {
  cargarEntorno();
  const id = process.env.GA4_PROPERTY_ID || FUENTES.analytics.propiedad;
  return /^\d+$/.test(String(id)) ? String(id) : FUENTES.analytics.propiedad;
}

function sitioGsc() {
  cargarEntorno();
  const sitio = process.env.GSC_SITE_URL || FUENTES.searchConsole.propiedad;
  return /^sc-domain:[a-z0-9.-]+$/.test(String(sitio)) ? String(sitio) : FUENTES.searchConsole.propiedad;
}

function consultaEfectiva(kind) {
  const fuente = FUENTES[kind];
  if (kind === 'searchConsole') {
    return {
      metodo: 'POST',
      url: 'https://searchconsole.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(sitioGsc()) + '/searchAnalytics/query',
      cuerpo: fuente.consulta.cuerpo
    };
  }
  if (kind === 'analytics') {
    return {
      metodo: 'POST',
      url: 'https://analyticsdata.googleapis.com/v1beta/properties/' + idGa4() + ':runReport',
      cuerpo: fuente.consulta.cuerpo
    };
  }
  return fuente.consulta;
}

function fecha(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function fila(raw, index, kind) {
  if (!raw || typeof raw !== 'object') throw new Error(kind + ' fila ' + index + ' no es un objeto');
  if (!raw.source) throw new Error(kind + ' fila ' + index + ' no tiene fuente');
  if (!fecha(raw.consulted || raw.date)) throw new Error(kind + ' fila ' + index + ' no tiene fecha YYYY-MM-DD');
  const out = { source: String(raw.source), consulted: String(raw.consulted || raw.date), kind: kind };
  ['clicks', 'impressions', 'ctr', 'position', 'users', 'sessions', 'query', 'page', 'country', 'device', 'period', 'event'].forEach((key) => {
    if (raw[key] === undefined || raw[key] === null || raw[key] === '') return;
    if (typeof raw[key] === 'number') {
      if (!Number.isFinite(raw[key])) throw new Error(kind + ' fila ' + index + ' ' + key + ' no es un numero de la fuente');
      out[key] = raw[key];
      return;
    }
    if (typeof raw[key] === 'string') out[key] = raw[key];
  });
  return out;
}

function importarManual(kind, data) {
  if (!FUENTES[kind]) throw new Error('adaptador desconocido');
  const list = Array.isArray(data) ? data : (data && (data.rows || data.queries || data.pages));
  if (!Array.isArray(list)) throw new Error('el archivo debe traer rows');
  return {
    kind: kind,
    imported: list.map((item, index) => fila(item, index + 1, kind)),
    connected: false,
    lastQuery: null,
    caducidad: null,
    nota: 'Importacion manual. No es una consulta a la API.'
  };
}

function urlPermitida(kind, url, metodo) {
  let parsed;
  try { parsed = new URL(url); } catch (error) { return false; }
  if (parsed.protocol !== 'https:') return false;
  if (kind === 'searchConsole') {
    const origen = parsed.origin === 'https://searchconsole.googleapis.com' || parsed.origin === 'https://www.googleapis.com';
    if (!origen) return false;
    const ruta = parsed.pathname;
    if (metodo === 'GET' && (ruta === '/webmasters/v3/sites' || ruta === '/v3/sites')) return true;
    if (metodo === 'POST' && /\/searchAnalytics\/query$/.test(ruta)) return true;
    if (metodo === 'POST' && ruta === '/v1/urlInspection/index:inspect') return true;
    if (metodo === 'GET' && /\/sitemaps$/.test(ruta)) return true;
    return false;
  }
  if (kind === 'analytics') {
    const id = idGa4();
    if (parsed.origin === 'https://analyticsadmin.googleapis.com' && metodo === 'GET') {
      return parsed.pathname === '/v1beta/accountSummaries' || parsed.pathname === '/v1beta/properties/' + id;
    }
    if (parsed.origin === 'https://analyticsdata.googleapis.com' && metodo === 'POST' && parsed.pathname === '/v1beta/properties/' + id + ':runReport') return true;
    if (parsed.origin === 'https://analyticsdata.googleapis.com' && metodo === 'GET' && parsed.pathname === '/v1beta/properties/' + id + '/metadata') return true;
    return false;
  }
  if (kind === 'bing') {
    const nombre = parsed.pathname.split('/').filter(Boolean).pop();
    return metodo === 'GET' && parsed.origin === 'https://ssl.bing.com' && BING_PERMITIDOS.has(nombre);
  }
  return false;
}

function solicitudBing(method, params) {
  if (!BING_PERMITIDOS.has(method)) {
    const error = new Error('metodo de Bing no permitido');
    error.codigo = 'metodo';
    throw error;
  }
  const clave = leerClaveBing();
  if (!clave) return { error: sinConexion(ESTADOS.pendiente, FUENTES.bing.bloqueo) };
  const query = new URLSearchParams(params || {});
  query.set('apikey', clave);
  return { url: BING_BASE + method + '?' + query.toString(), clave: clave };
}

function filasDe(kind, body) {
  if (!body || typeof body !== 'object') return null;
  if (kind === 'searchConsole') return Array.isArray(body.rows) ? body.rows.length : 0;
  if (kind === 'analytics') {
    if (Array.isArray(body.rows)) return body.rows.length;
    if (body.rowCount !== undefined) return Number(body.rowCount);
    return 0;
  }
  if (kind === 'bing' && body.d && typeof body.d === 'object') return 1;
  return null;
}

function clasificarHttp(status, body) {
  const texto = JSON.stringify(body || {});
  if (status === 401 || /invalid_grant|expired or revoked/i.test(texto)) return ESTADOS.reautorizar;
  if (status === 403 || /PERMISSION_DENIED/.test(texto)) return ESTADOS.permisos;
  if (status === 429 || status >= 500) return ESTADOS.temporal;
  return ESTADOS.temporal;
}

async function refrescar(token, deps) {
  const cliente = leerCliente();
  const clientId = (token.data && token.data.client_id) || (cliente && cliente.client_id);
  const clientSecret = (token.data && token.data.client_secret) || (cliente && cliente.client_secret);
  if (!token.refresh || !clientId || !clientSecret) return { error: sinConexion(ESTADOS.reautorizar, 'No hay token de renovación. Pulsa Autorizar Google.', { caducidad: token.caducidad }) };
  const transporte = (deps && deps.fetch) || fetch;
  let response;
  try {
    response = await transporte('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: token.refresh, grant_type: 'refresh_token' }).toString()
    });
  } catch (error) {
    return { error: sinConexion(ESTADOS.temporal, 'No se pudo renovar el token por un fallo de red. Se reintentará al comprobar otra vez.') };
  }
  const cuerpo = await response.json().catch(() => ({}));
  if (!response.ok || cuerpo.error) {
    const estadoError = cuerpo.error === 'invalid_grant' ? ESTADOS.reautorizar : clasificarHttp(response.status, cuerpo);
    const motivo = estadoError === ESTADOS.reautorizar
      ? 'Google ha retirado el token de renovación. Pulsa Autorizar Google. No se reintenta en bucle.'
      : 'La renovación respondió ' + response.status + '.';
    return { error: sinConexion(estadoError, motivo, { caducidad: token.caducidad }) };
  }
  const caducidad = new Date(Date.now() + (Number(cuerpo.expires_in) || 3600) * 1000).toISOString();
  const siguiente = Object.assign({}, token.data, {
    token: cuerpo.access_token,
    access_token: cuerpo.access_token,
    expiry: caducidad,
    scope: cuerpo.scope || token.scope,
    refresh_token: token.refresh
  });
  escribirSecreto(token.ruta, JSON.stringify(siguiente));
  return { access: cuerpo.access_token, caducidad: caducidad, scope: siguiente.scope || token.scope, secretos: [cuerpo.access_token, token.refresh, clientSecret] };
}

async function tokenUtil(nombre, deps) {
  const token = leerToken(nombre);
  if (token.error) return token;
  const caducado = !token.access || (token.caducidad && Date.parse(token.caducidad) <= Date.now() + 60 * 1000);
  if (!caducado) return { access: token.access, caducidad: token.caducidad, scope: token.scope, secretos: [token.access, token.refresh], token: token };
  const renovado = await refrescar(token, deps);
  if (renovado.error) return renovado;
  renovado.token = token;
  return renovado;
}

async function consultar(kind, deps) {
  const fuente = FUENTES[kind];
  if (!fuente) throw new Error('adaptador desconocido');
  const transporte = (deps && deps.fetch) || fetch;
  const esperar = (deps && deps.esperar) || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  if (kind === 'bing') {
    let pedido;
    try { pedido = solicitudBing(fuente.consulta.metodoBing, fuente.consulta.params); }
    catch (error) { return sinConexion(ESTADOS.permisos, 'La lista blanca solo admite GetKeyword, GetKeywordStats y GetRelatedKeywords.'); }
    if (pedido.error) return pedido.error;
    if (!urlPermitida('bing', pedido.url, 'GET')) return sinConexion(ESTADOS.permisos, 'La URL de Bing queda fuera de la lista blanca.');
    const informe = await conReintentos(async () => transporte(pedido.url, { method: 'GET' }), esperar);
    const salida = await leerRespuesta('bing', informe, [pedido.clave], 'Bing Webmaster API');
    guardarConsulta('bing', salida);
    return publico(salida, [pedido.clave]);
  }
  const pedido = consultaEfectiva(kind);
  const token = await tokenUtil(fuente.credencial, deps);
  if (token.error) {
    if (token.error.estado === ESTADOS.pendiente && !/Cuenta de servicio/.test(token.error.bloqueo || '')) token.error.bloqueo = fuente.bloqueo;
    if (token.error.estado !== ESTADOS.pendiente) guardarConsulta(kind, token.error);
    return publico(token.error, token.secretos);
  }
  if (token.scope && token.scope.indexOf(fuente.alcance) < 0) {
    return publico(sinConexion(ESTADOS.permisos, 'El token no incluye el alcance de solo lectura ' + fuente.alcance + '.', { caducidad: token.caducidad }), token.secretos);
  }
  if (!urlPermitida(kind, pedido.url, pedido.metodo)) return sinConexion(ESTADOS.permisos, 'La consulta queda fuera de la lista blanca de solo lectura.');
  let renovado = false;
  const informe = await conReintentos(async () => {
    let response = await transporte(pedido.url, {
      method: pedido.metodo,
      headers: { Authorization: 'Bearer ' + token.access, 'Content-Type': 'application/json' },
      body: JSON.stringify(pedido.cuerpo)
    });
    if (response.status === 401 && !renovado) {
      renovado = true;
      const otro = await refrescar(token.token || leerToken(fuente.credencial), deps);
      if (otro.error) return { clasificado: otro.error };
      token.access = otro.access;
      token.caducidad = otro.caducidad;
      token.secretos = (token.secretos || []).concat(otro.secretos || []);
      response = await transporte(pedido.url, {
        method: pedido.metodo,
        headers: { Authorization: 'Bearer ' + token.access, 'Content-Type': 'application/json' },
        body: JSON.stringify(pedido.cuerpo)
      });
    }
    return response;
  }, esperar);
  if (informe && informe.clasificado) return publico(informe.clasificado, token.secretos);
  const fuenteNombre = kind === 'searchConsole' ? 'Search Console API' : 'GA4 Data API';
  const salida = await leerRespuesta(kind, informe, token.secretos, fuenteNombre, token.caducidad);
  guardarConsulta(kind, salida);
  return publico(salida, token.secretos);
}

async function conReintentos(llamada, esperar) {
  let ultimo = null;
  for (let intento = 1; intento <= INTENTOS; intento += 1) {
    try {
      ultimo = await llamada();
      if (ultimo && ultimo.clasificado) return ultimo;
      if (ultimo && (ultimo.status === 429 || ultimo.status >= 500) && intento < INTENTOS) {
        await esperar(ESPERA_BASE_MS * intento);
        continue;
      }
      return ultimo;
    } catch (error) {
      if (intento >= INTENTOS) return { red: true };
      await esperar(ESPERA_BASE_MS * intento);
    }
  }
  return ultimo || { red: true };
}

async function leerRespuesta(kind, informe, secretos, source, caducidad) {
  if (!informe || informe.red) return sinConexion(ESTADOS.temporal, 'La consulta de solo lectura no llegó a la API. Es un fallo temporal de red.');
  const hoy = new Date().toISOString();
  if (!informe.ok) {
    let body = null;
    try { body = await informe.json(); } catch (error) { body = null; }
    const estadoError = clasificarHttp(informe.status, body);
    const motivo = estadoError === ESTADOS.reautorizar
      ? 'La API pidió una autorización nueva. Pulsa Autorizar Google.'
      : (estadoError === ESTADOS.permisos
        ? 'La API rechazó el permiso. No se amplían los alcances desde aquí.'
        : 'La API respondió ' + informe.status + '. Se reintenta al volver a comprobar.');
    return sinConexion(estadoError, limpiar(motivo, secretos), { caducidad: caducidad || null });
  }
  let body = null;
  try { body = await informe.json(); } catch (error) { body = null; }
  return {
    estado: ESTADOS.verificado,
    connected: true,
    lastQuery: hoy,
    caducidad: caducidad || null,
    rows: filasDe(kind, body),
    source: source,
    bloqueo: null
  };
}

function autorizar() {
  const cliente = leerCliente();
  if (!cliente) {
    return publico({
      ok: false,
      estado: ESTADOS.pendiente,
      url: null,
      manual: MANUAL,
      bloqueo: 'Falta el JSON del cliente OAuth en ' + (rutaCliente() || '~/.config/monad') + '. No lo pegues en el chat.'
    });
  }
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');
  escribirSecreto(rutaPendiente(), JSON.stringify({ state: state, verifier: verifier, created: Date.now() }));
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', cliente.client_id);
  url.searchParams.set('redirect_uri', REDIRECT);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', ALCANCES.join(' '));
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('login_hint', CUENTA);
  url.searchParams.set('include_granted_scopes', 'false');
  if (url.toString().includes('client_secret')) throw new Error('la URL de autorización no puede llevar el secreto');
  return publico({ ok: true, estado: ESTADOS.pendiente, url: url.toString(), login: CUENTA, manual: MANUAL }, [cliente.client_secret, verifier]);
}

async function canjear(entrada, deps) {
  const cliente = leerCliente();
  const pendiente = rutaPendiente() && fs.existsSync(rutaPendiente()) ? leerJson(rutaPendiente()) : null;
  if (!pendiente || !pendiente.state || !pendiente.verifier) {
    return publico({ ok: false, estado: ESTADOS.pendiente, bloqueo: 'No hay una autorización en curso. Pulsa Autorizar Google en Integraciones.' });
  }
  if (Date.now() - Number(pendiente.created || 0) > 20 * 60 * 1000) {
    fs.rmSync(rutaPendiente(), { force: true });
    return publico({ ok: false, estado: ESTADOS.reautorizar, bloqueo: 'La autorización tardó más de 20 minutos. Vuelve a pulsar Autorizar Google.' });
  }
  const recibido = Buffer.from(String((entrada && entrada.state) || ''));
  const esperado = Buffer.from(String(pendiente.state));
  if (recibido.length !== esperado.length || !crypto.timingSafeEqual(recibido, esperado)) {
    return publico({ ok: false, estado: ESTADOS.reautorizar, bloqueo: 'La vuelta de Google no coincide con la autorización iniciada.' });
  }
  if (entrada && entrada.error) {
    fs.rmSync(rutaPendiente(), { force: true });
    return publico({ ok: false, estado: ESTADOS.reautorizar, bloqueo: 'Google no concedió el acceso (' + limpiar(entrada.error) + '). Entra como ' + CUENTA + ' y acepta los dos permisos de lectura.' });
  }
  if (!cliente || !(entrada && entrada.code)) {
    return publico({ ok: false, estado: ESTADOS.pendiente, bloqueo: 'Falta el cliente OAuth o el código de vuelta.' });
  }
  const transporte = (deps && deps.fetch) || fetch;
  let response;
  try {
    response = await transporte('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: entrada.code,
        client_id: cliente.client_id,
        client_secret: cliente.client_secret,
        redirect_uri: REDIRECT,
        grant_type: 'authorization_code',
        code_verifier: pendiente.verifier
      }).toString()
    });
  } catch (error) {
    return publico({ ok: false, estado: ESTADOS.temporal, bloqueo: 'No se pudo canjear el código por un fallo de red. Pulsa Autorizar Google otra vez.' }, [entrada.code, cliente.client_secret, pendiente.verifier]);
  }
  const cuerpo = await response.json().catch(() => ({}));
  fs.rmSync(rutaPendiente(), { force: true });
  if (!response.ok || !cuerpo.refresh_token) {
    const estadoError = cuerpo.error === 'invalid_grant' ? ESTADOS.reautorizar : (response.status === 403 ? ESTADOS.permisos : ESTADOS.temporal);
    const motivo = cuerpo.error === 'redirect_uri_mismatch'
      ? 'La redirección registrada en Google Cloud tiene que ser http://localhost:8765/. No publiques la aplicación.'
      : 'Google no entregó un token de renovación. Pulsa Autorizar Google y acepta los dos permisos.';
    return publico({ ok: false, estado: estadoError, bloqueo: motivo }, [entrada.code, cliente.client_secret, pendiente.verifier, cuerpo.access_token, cuerpo.refresh_token]);
  }
  const concedidos = String(cuerpo.scope || '').split(/\s+/).filter(Boolean);
  const faltan = ALCANCES.filter((alcance) => concedidos.indexOf(alcance) < 0);
  if (faltan.length) {
    return publico({ ok: false, estado: ESTADOS.permisos, bloqueo: 'La cuenta no concedió todos los permisos de solo lectura. No se añaden otros alcances.' }, [cuerpo.access_token, cuerpo.refresh_token, cliente.client_secret]);
  }
  const caducidad = new Date(Date.now() + (Number(cuerpo.expires_in) || 3600) * 1000).toISOString();
  escribirSecreto(rutaToken(), JSON.stringify({
    type: 'authorized_user',
    client_id: cliente.client_id,
    client_secret: cliente.client_secret,
    refresh_token: cuerpo.refresh_token,
    token: cuerpo.access_token,
    access_token: cuerpo.access_token,
    scopes: concedidos,
    scope: concedidos.join(' '),
    expiry: caducidad,
    obtenido: new Date().toISOString(),
    token_uri: 'https://oauth2.googleapis.com/token'
  }));
  const searchConsole = await consultar('searchConsole', deps);
  const analytics = await consultar('analytics', deps);
  return publico({
    ok: searchConsole.connected === true && analytics.connected === true,
    estado: searchConsole.connected && analytics.connected ? ESTADOS.verificado : (searchConsole.estado || analytics.estado),
    searchConsole: searchConsole,
    analytics: analytics,
    manual: MANUAL
  }, [entrada.code, cliente.client_secret, pendiente.verifier, cuerpo.access_token, cuerpo.refresh_token]);
}

module.exports = {
  estadoTodo, importarManual, consultar, autorizar, canjear, solicitudBing, urlPermitida,
  FUENTES, ESTADOS, MANUAL, configDir
};

function escribirSalida(valor) {
  process.stdout.write(JSON.stringify(publico(valor), null, 2) + '\n');
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--estado')) {
    escribirSalida(estadoTodo());
  } else if (args.includes('--autorizar')) {
    try { escribirSalida(autorizar()); }
    catch (error) {
      escribirSalida({ ok: false, estado: ESTADOS.temporal, bloqueo: 'No se pudo preparar la autorización.' });
      process.exitCode = 1;
    }
  } else if (args.includes('--canjear')) {
    const trozos = [];
    process.stdin.on('data', (trozo) => trozos.push(trozo));
    process.stdin.on('end', () => {
      let entrada = {};
      try { entrada = JSON.parse(Buffer.concat(trozos).toString('utf8') || '{}'); } catch (error) { entrada = {}; }
      canjear(entrada).then((informe) => escribirSalida(informe)).catch(() => {
        escribirSalida({ ok: false, estado: ESTADOS.temporal, bloqueo: 'No se pudo completar la autorización.' });
        process.exitCode = 1;
      });
    });
  } else if (args.includes('--consultar')) {
    Promise.all(['searchConsole', 'analytics', 'bing'].map(async (kind) => {
      const resultado = await consultar(kind);
      return { clave: kind, estado: resultado.estado, connected: resultado.connected, lastQuery: resultado.lastQuery, caducidad: resultado.caducidad, rows: resultado.rows, bloqueo: resultado.bloqueo };
    })).then((informe) => escribirSalida(informe)).catch(() => {
      escribirSalida({ ok: false, estado: ESTADOS.temporal, bloqueo: 'No se pudo consultar.' });
      process.exitCode = 1;
    });
  }
}
