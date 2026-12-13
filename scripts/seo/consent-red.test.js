'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const navegador = require('../../assets/analytics');
const hosting = require('./hosting-local');

const WEB = path.resolve(__dirname, '..', '..');
const DIST = path.join(WEB, 'dist');
const redirects = JSON.parse(fs.readFileSync(path.join(WEB, 'firebase.json'), 'utf8')).hosting.redirects;
const ANALITICA = /googletagmanager\.com|google-analytics\.com|region1\.google-analytics\.com/;

function escuchar(listo) {
  const vistas = [];
  const server = http.createServer((req, res) => {
    vistas.push(req.url);
    res.writeHead(204);
    res.end();
  });
  server.listen(0, '127.0.0.1', () => listo(server, vistas));
}

test('antes del consentimiento no se transmite analítica ni publicidad', async () => {
  const activo = { enabled: true, gtmId: 'GTM-W5DJVRVL', domain: 'https://wearmonad.com', adsEnabled: false };
  const vistas = await new Promise((resolve) => {
    escuchar((server, hits) => {
      const antes = navegador.urlDeCarga(activo, 'wearmonad.com', null);
      const rechazado = navegador.urlDeCarga(activo, 'wearmonad.com', { analytics: false, advertising: true });
      const antiguo = navegador.urlDeCarga(Object.assign({}, activo, { gtmId: 'GTM-N656B4XV' }), 'wearmonad.com', { analytics: true });
      const apagado = navegador.urlDeCarga(Object.assign({}, activo, { enabled: false }), 'wearmonad.com', { analytics: true });
      assert.equal(antes, '');
      assert.equal(rechazado, '');
      assert.equal(antiguo, '');
      assert.equal(apagado, '');
      assert.equal(navegador.estadoConsentimiento(activo, { analytics: false, advertising: true }).ad_storage, 'denied');
      const despues = navegador.urlDeCarga(activo, 'wearmonad.com', { analytics: true });
      assert.equal(despues, 'https://www.googletagmanager.com/gtm.js?id=GTM-W5DJVRVL');
      assert.equal(hits.length, 0);
      server.close(() => resolve(hits));
    });
  });
  assert.equal(vistas.length, 0);
});

test('la página servida en local no referencia los recolectores', async () => {
  const server = http.createServer((req, res) => {
    const result = hosting.resolve(req.url, { root: DIST, redirects: redirects });
    if (result.status === 301) {
      res.writeHead(301, { Location: result.location });
      res.end();
      return;
    }
    const body = fs.readFileSync(result.file);
    res.writeHead(result.status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  function get(urlPath) {
    return new Promise((resolve, reject) => {
      http.get({ hostname: '127.0.0.1', port: port, path: urlPath }, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      }).on('error', reject);
    });
  }
  try {
    const home = await get('/en/');
    assert.equal(home.status, 200);
    assert.equal(ANALITICA.test(home.body), false);
    assert.match(home.body, /"enabled":false/);
    assert.match(home.body, /GTM-W5DJVRVL/);
    assert.equal(home.body.includes('566159681'), false);
    const config = JSON.parse(home.body.match(/id="monad-analytics-config">([^<]+)/)[1]);
    assert.equal(navegador.urlDeCarga(config, 'wearmonad.com', { analytics: true }), '');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
