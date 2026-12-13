'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('la redirección de idioma conserva la consulta en el código fuente', () => {
  const redirect = fs.readFileSync(path.join(root, 'scripts/lang-redirect.js'), 'utf8');
  const selector = fs.readFileSync(path.join(root, 'assets/lang.js'), 'utf8');
  const entrada = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(redirect, /location\.replace\(pick \+ "\/index\.html" \+ location\.search \+ location\.hash\)/);
  assert.match(selector, /location\.search/);
  assert.match(entrada, /location\.search \+ location\.hash/);
  const dist = fs.readFileSync(path.join(root, 'dist/lang-redirect.js'), 'utf8');
  assert.match(dist, /location\.search \+ location\.hash/);
});
