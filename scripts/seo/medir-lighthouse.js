'use strict';
/* Laboratory Lighthouse for Home, Vision and Wellness in es, en and fr.
   Field metrics are never invented. TBT is stored as TBT, not as INP.
   Usage: node scripts/seo/medir-lighthouse.js antes|despues */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const hosting = require('./hosting-local');

const WEB = path.resolve(__dirname, '..', '..');
const DIST = path.join(WEB, 'dist');
const OUT_DIR = path.join(__dirname, 'mediciones');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FASES = new Set(['antes', 'despues']);
const PAGINAS = [
  ['home', 'es', '/es/'], ['home', 'en', '/en/'], ['home', 'fr', '/fr/'],
  ['vision', 'es', '/es/vision/'], ['vision', 'en', '/en/vision/'], ['vision', 'fr', '/fr/vision/'],
  ['wellness', 'es', '/es/wellness/'], ['wellness', 'en', '/en/wellness/'], ['wellness', 'fr', '/fr/wellness/']
];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.json': 'application/json'
};

function faseDe(argv) {
  const fase = argv.find((item) => FASES.has(item));
  if (!fase) throw new Error('usage: node scripts/seo/medir-lighthouse.js antes|despues');
  return fase;
}

function cabeceras(file) {
  const hostingConfig = JSON.parse(fs.readFileSync(path.join(WEB, 'firebase.json'), 'utf8')).hosting;
  const headers = {};
  (hostingConfig.headers || []).forEach((rule) => {
    const html = file.endsWith('.html');
    const all = rule.source === '**';
    const htmlRule = rule.source === '**/*.html';
    if (!all && !(html && htmlRule)) return;
    (rule.headers || []).forEach((header) => { headers[header.key] = header.value; });
  });
  return headers;
}

function servir() {
  const redirects = JSON.parse(fs.readFileSync(path.join(WEB, 'firebase.json'), 'utf8')).hosting.redirects;
  const server = http.createServer((req, res) => {
    const result = hosting.resolve(req.url, { root: DIST, redirects: redirects });
    if (result.status === 301) {
      res.writeHead(301, { Location: result.location });
      res.end();
      return;
    }
    const file = result.file;
    const body = fs.readFileSync(file);
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(result.status, Object.assign({ 'Content-Type': type, 'Content-Length': body.length }, cabeceras(file)));
    res.end(body);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function lighthouseBin() {
  const dir = path.join(require('os').tmpdir(), 'monad-lighthouse');
  fs.mkdirSync(dir, { recursive: true });
  const bin = path.join(dir, 'node_modules', '.bin', 'lighthouse');
  if (!fs.existsSync(bin)) {
    const instalado = spawnSync('npm', ['install', '--prefix', dir, 'lighthouse@12.8.2', '--no-fund', '--no-audit'], { stdio: 'inherit' });
    if (instalado.status !== 0) throw new Error('lighthouse install failed');
  }
  return bin;
}

function numero(audit) {
  return audit && typeof audit.numericValue === 'number' ? audit.numericValue : null;
}

function puntuacion(lhr, id) {
  const category = lhr.categories && lhr.categories[id];
  return category && typeof category.score === 'number' ? Math.round(category.score * 100) : null;
}

function extraer(lhr, meta) {
  const audits = lhr.audits || {};
  const requests = audits['network-requests'] && audits['network-requests'].details && audits['network-requests'].details.items;
  const blocking = audits['render-blocking-resources'] && audits['render-blocking-resources'].details && audits['render-blocking-resources'].details.items;
  const refsSeo = (lhr.categories && lhr.categories.seo && lhr.categories.seo.auditRefs) || [];
  const seo = refsSeo.filter((ref) => {
    const audit = audits[ref.id];
    return audit && typeof audit.score === 'number' && audit.score < 1;
  }).map((ref) => {
    const id = ref.id;
    const audit = audits[id];
    const text = (audit.title || '') + ' ' + (audit.description || '');
    return {
      id: id,
      titulo: audit.title || id,
      puntuacion: audit.score,
      intencionado: /noindex|not crawlable|blocked from indexing/i.test(text) || id === 'is-crawlable'
    };
  });
  return {
    fecha: lhr.fetchTime || null,
    url: lhr.finalUrl || meta.url,
    lighthouse: lhr.lighthouseVersion || null,
    dispositivo: meta.dispositivo,
    pagina: meta.pagina,
    idioma: meta.idioma,
    condiciones: meta.condiciones,
    laboratorio: {
      performance: puntuacion(lhr, 'performance'),
      accessibility: puntuacion(lhr, 'accessibility'),
      bestPractices: puntuacion(lhr, 'best-practices'),
      seo: puntuacion(lhr, 'seo'),
      lcp_ms: numero(audits['largest-contentful-paint']),
      cls: numero(audits['cumulative-layout-shift']),
      tbt_ms: numero(audits['total-blocking-time']),
      fcp_ms: numero(audits['first-contentful-paint']),
      ttfb_ms: numero(audits['server-response-time']),
      speedIndex_ms: numero(audits['speed-index']),
      transferencia_bytes: numero(audits['total-byte-weight']),
      peticiones: Array.isArray(requests) ? requests.length : null,
      bloqueantes: Array.isArray(blocking) ? blocking.map((item) => ({
        url: item.url || '',
        bytes: typeof item.totalBytes === 'number' ? item.totalBytes : null,
        ms: typeof item.wastedMs === 'number' ? item.wastedMs : null
      })) : []
    },
    campo: {
      inp_ms: null,
      lcp_ms: null,
      cls: null,
      nota: 'No hay CrUX ni GA4 de usuarios reales. INP no está disponible. TBT es de laboratorio y no es INP.'
    },
    seo: seo,
    origen: 'laboratorio-local'
  };
}

async function main() {
  const fase = faseDe(process.argv.slice(2));
  if (!fs.existsSync(CHROME)) throw new Error('Chrome was not found');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  lighthouseBin();
  const dir = path.join(require('os').tmpdir(), 'monad-lighthouse');
  const lighthouseMod = require(path.join(dir, 'node_modules', 'lighthouse'));
  const chromeLauncher = require(path.join(dir, 'node_modules', 'chrome-launcher'));
  const version = require(path.join(dir, 'node_modules', 'lighthouse', 'package.json')).version;
  const server = await servir();
  const port = server.address().port;
  const origen = 'http://127.0.0.1:' + port;
  const chrome = await chromeLauncher.launch({ chromePath: CHROME, chromeFlags: ['--headless=new', '--disable-gpu'] });
  const condiciones = {
    entorno: 'laboratorio',
    servidor: 'hosting local equivalente a firebase.json, en 127.0.0.1',
    red: 'sin latencia de producción; el TTFB no representa el hosting',
    cpu: 'simulada por Lighthouse según el dispositivo',
    throttling: 'simulate',
    chrome: CHROME,
    lighthouse: version,
    fase: fase,
    noindex: 'intencionado mientras seo.publish es false; los avisos SEO de rastreo no son errores de desarrollo',
    inp: 'no medido; no existe muestra de usuarios reales'
  };
  const salida = path.join(OUT_DIR, fase + '.json');
  const previo = fs.existsSync(salida) ? JSON.parse(fs.readFileSync(salida, 'utf8')) : { fase: fase, mediciones: [] };
  const hechos = new Set(previo.mediciones.filter((item) => !item.error).map((item) => item.pagina + '|' + item.idioma + '|' + item.dispositivo));
  const flagsBase = { port: chrome.port, logLevel: 'error', output: 'json', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] };
  try {
    for (const dispositivo of ['mobile', 'desktop']) {
      for (const [pagina, idioma, ruta] of PAGINAS) {
        const clave = pagina + '|' + idioma + '|' + dispositivo;
        if (hechos.has(clave)) continue;
        const url = origen + ruta;
        process.stdout.write(clave + '\n');
        try {
          const config = dispositivo === 'desktop' ? lighthouseMod.desktopConfig : lighthouseMod.defaultConfig;
          const result = await lighthouseMod.default(url, flagsBase, config);
          previo.mediciones.push(extraer(result.lhr, { url: url, pagina: pagina, idioma: idioma, dispositivo: dispositivo, condiciones: condiciones }));
        } catch (error) {
          previo.mediciones.push({
            fecha: new Date().toISOString(), url: url, lighthouse: version || null, dispositivo: dispositivo,
            pagina: pagina, idioma: idioma, condiciones: condiciones, error: String(error.message || error).slice(0, 500),
            laboratorio: null, campo: { inp_ms: null, nota: 'Medición no completada. INP sigue no disponible.' }
          });
        }
        previo.actualizado = new Date().toISOString();
        fs.writeFileSync(salida, JSON.stringify(previo, null, 2));
      }
    }
  } finally {
    server.close();
    await chrome.kill();
  }
  const ok = previo.mediciones.filter((item) => !item.error).length;
  process.stdout.write('FASE COMPLETA ' + fase + ' ' + ok + '/' + previo.mediciones.length + '\n');
}

main().catch((error) => {
  process.stderr.write(String(error.stack || error.message) + '\n');
  process.exit(1);
});
