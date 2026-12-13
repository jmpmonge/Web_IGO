'use strict';
/* Read-only adapters. No secrets are stored here. A query runs only when an
   OAuth access token lives outside this repository. A service-account key is
   refused. Missing data stays null. Manual import remains available. */
const fs = require('fs');
const path = require('path');

const FUENTES = {
  searchConsole: {
    propiedad: 'sc-domain:wearmonad.com',
    lectura: ['clicks', 'impressions', 'ctr', 'position', 'queries', 'pages', 'countries', 'devices', 'period', 'sitemaps', 'urlInspection'],
    credencial: 'MONAD_GSC_CREDENTIALS',
    alcance: 'https://www.googleapis.com/auth/webmasters.readonly',
    cuota: 'La API de Search Console limita las consultas por proyecto. Este modulo no consulta si no hay credencial.',
    bloqueo: 'Sin token OAuth de solo lectura fuera del repositorio. La cuenta de servicio queda aplazada. La propiedad ya esta verificada por DNS y no se vuelve a verificar.',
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
    alcance: 'https://www.googleapis.com/auth/analytics.readonly',
    cuota: 'La Data API tiene cuota diaria por propiedad. Leerla no enciende analytics.enabled.',
    bloqueo: 'Sin token OAuth de solo lectura fuera del repositorio. La cuenta de servicio queda aplazada. La medicion sigue apagada.',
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
    cuota: 'La API de Bing Webmaster exige una clave del propietario. No se crea una cuenta desde aqui.',
    bloqueo: 'El sitio esta verificado. La clave no esta en este equipo. Las impresiones ya importadas no se vuelven a descargar.'
  }
};

const RAIZ_WEB = path.resolve(__dirname, '..', '..');
const RAIZ_REPO = path.resolve(RAIZ_WEB, '..', '..');

function fueraDelRepositorio(abs) {
  const normal = path.resolve(abs);
  return [RAIZ_WEB, RAIZ_REPO].every((raiz) => normal !== raiz && !normal.startsWith(raiz + path.sep));
}

function credencial(nombre) {
  const ruta = process.env[nombre];
  if (!ruta) return null;
  const abs = path.resolve(ruta);
  if (!fueraDelRepositorio(abs)) return null;
  if (!fs.existsSync(abs)) return null;
  return { presente: true, ruta: abs };
}

function estado(clave) {
  const fuente = FUENTES[clave];
  const tiene = credencial(fuente.credencial);
  return {
    clave: clave,
    configuracionLocal: 'preparada',
    conexionExterna: tiene ? 'credencial presente, sin consulta realizada' : 'no autorizada',
    produccion: 'no activa',
    connected: false,
    lastQuery: null,
    caducidad: null,
    source: null,
    rows: null,
    bloqueo: tiene ? 'La credencial existe fuera del repositorio. Hay que ejecutar la consulta de solo lectura; este estado no la lanza.' : fuente.bloqueo,
    cuota: fuente.cuota,
    lectura: fuente.lectura
  };
}

function estadoTodo() {
  return {
    searchConsole: Object.assign({ propiedad: FUENTES.searchConsole.propiedad, verified: true, verification: 'dns' }, estado('searchConsole')),
    analytics: Object.assign({ propiedad: FUENTES.analytics.propiedad, enabled: false }, estado('analytics')),
    bing: Object.assign({ verified: true, apiEnModulo: false }, estado('bing')),
    merchant: { fase: 'futura', connected: false, lastQuery: null, caducidad: null, source: null, bloqueo: 'Sin precio ni disponibilidad. No hay feed.' }
  };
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

function sinConexion(motivo) {
  return { connected: false, lastQuery: null, caducidad: null, rows: null, source: null, bloqueo: motivo };
}

function leerToken(nombre) {
  const archivo = credencial(nombre);
  if (!archivo) return { error: sinConexion('No hay token OAuth fuera del repositorio. La importacion manual sigue disponible.') };
  let data;
  try {
    data = JSON.parse(fs.readFileSync(archivo.ruta, 'utf8'));
  } catch (error) {
    return { error: sinConexion('El fichero de autorización no es JSON utilizable.') };
  }
  if (!data || typeof data !== 'object' || data.type === 'service_account' || data.private_key) {
    return { error: sinConexion('Cuenta de servicio aplazada. Este módulo no usa claves JSON de cuenta de servicio.') };
  }
  const access = typeof data.access_token === 'string' ? data.access_token : (typeof data.token === 'string' ? data.token : '');
  if (!access) return { error: sinConexion('El fichero no trae un access_token de usuario. No se renueva ni se publica la aplicación OAuth desde aquí.') };
  const caducidad = typeof data.expiry === 'string' ? data.expiry : (typeof data.expires_at === 'string' ? data.expires_at : null);
  const scope = typeof data.scope === 'string' ? data.scope : '';
  return { access: access, caducidad: caducidad, scope: scope };
}

function filasDe(kind, body) {
  if (!body || typeof body !== 'object') return null;
  if (kind === 'searchConsole' && Array.isArray(body.rows)) return body.rows.length;
  if (kind === 'analytics' && Array.isArray(body.rows)) return body.rows.length;
  if (kind === 'analytics' && body.rowCount !== undefined) return Number(body.rowCount);
  return null;
}

async function consultar(kind) {
  const fuente = FUENTES[kind];
  if (!fuente) throw new Error('adaptador desconocido');
  if (kind === 'bing' || !fuente.consulta) {
    return sinConexion(fuente.bloqueo);
  }
  const token = leerToken(fuente.credencial);
  if (token.error) return token.error;
  if (token.scope && token.scope.indexOf(fuente.alcance) < 0) {
    return sinConexion('El token no incluye el alcance de solo lectura ' + fuente.alcance + '.');
  }
  if (token.caducidad && Date.parse(token.caducidad) <= Date.now()) {
    return Object.assign(sinConexion('La autorización ha caducado. Hay que renovarla fuera del repositorio.'), { caducidad: token.caducidad });
  }
  let response;
  try {
    response = await fetch(fuente.consulta.url, {
      method: fuente.consulta.metodo,
      headers: { Authorization: 'Bearer ' + token.access, 'Content-Type': 'application/json' },
      body: JSON.stringify(fuente.consulta.cuerpo)
    });
  } catch (error) {
    return sinConexion('La consulta de solo lectura no llegó a la API.');
  }
  const hoy = new Date().toISOString().slice(0, 10);
  if (!response.ok) {
    return Object.assign(sinConexion('La API respondió ' + response.status + '. No se guarda el cuerpo ni el token.'), { caducidad: token.caducidad });
  }
  let body = null;
  try { body = await response.json(); } catch (error) { body = null; }
  return {
    connected: true,
    lastQuery: hoy,
    caducidad: token.caducidad,
    rows: filasDe(kind, body),
    source: kind === 'searchConsole' ? 'Search Console API' : 'GA4 Data API',
    bloqueo: null
  };
}

module.exports = { estadoTodo, importarManual, consultar, FUENTES };

if (require.main === module && process.argv.includes('--consultar')) {
  Promise.all(['searchConsole', 'analytics', 'bing'].map(async (kind) => {
    const resultado = await consultar(kind);
    return { clave: kind, connected: resultado.connected, lastQuery: resultado.lastQuery, caducidad: resultado.caducidad, rows: resultado.rows, bloqueo: resultado.bloqueo };
  })).then((informe) => {
    process.stdout.write(JSON.stringify(informe, null, 2) + '\n');
  }).catch((error) => {
    process.stderr.write(String(error.message || error) + '\n');
    process.exit(1);
  });
}
