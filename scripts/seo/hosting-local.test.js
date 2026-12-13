'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const hosting = require('./hosting-local');

const WEB = path.resolve(__dirname, '..', '..');
const DIST = path.join(WEB, 'dist');
const redirects = JSON.parse(fs.readFileSync(path.join(WEB, 'firebase.json'), 'utf8')).hosting.redirects;

function answer(urlPath) {
  return hosting.resolve(urlPath, { root: DIST, redirects: redirects });
}

test('los index.html canónicos redirigen con 301', () => {
  assert.deepEqual(answer('/index.html'), { status: 301, location: '/' });
  assert.deepEqual(answer('/es/index.html'), { status: 301, location: '/es/' });
  assert.deepEqual(answer('/en/vision/index.html'), { status: 301, location: '/en/vision/' });
  assert.deepEqual(answer('/fr/science/library/index.html'), { status: 301, location: '/fr/science/library/' });
});

test('la versión con barra final sigue siendo la página', () => {
  const home = answer('/es/');
  assert.equal(home.status, 200);
  assert.equal(home.file.endsWith(path.join('es', 'index.html')), true);
});

test('una ruta ausente responde 404 con la página MONAD', async () => {
  const missing = answer('/no-existe-seo');
  assert.equal(missing.status, 404);
  const body = fs.readFileSync(missing.file, 'utf8');
  assert.equal(body.includes('alt="MONAD"'), true);
  assert.equal(body.includes('Page Not Found'), false);

  const server = http.createServer((req, res) => {
    const result = hosting.resolve(req.url, { root: DIST, redirects: redirects });
    if (result.status === 301) {
      res.writeHead(301, { Location: result.location });
      res.end();
      return;
    }
    const html = fs.readFileSync(result.file);
    res.writeHead(result.status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  async function get(urlPath) {
    return new Promise((resolve, reject) => {
      const req = http.get({ hostname: '127.0.0.1', port: port, path: urlPath }, (res) => {
        res.resume();
        res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location }));
      });
      req.on('error', reject);
    });
  }
  try {
    const gone = await get('/no-existe-seo');
    assert.equal(gone.status, 404);
    const moved = await get('/es/index.html');
    assert.equal(moved.status, 301);
    assert.equal(moved.location, '/es/');
    const page = await get('/en/vision/');
    assert.equal(page.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
