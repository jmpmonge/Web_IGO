'use strict';
/* Regresión: la entrada neutra (/) debe conservar la consulta y el fragmento al redirigir al idioma. */
const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const { fuente } = require('./lang-redirect');

const codigo = fuente(['en', 'es', 'fr'], 'en');

function ejecutar({ search = '', hash = '', saved = null, languages = ['es-ES'], storageFalla = false }) {
  let destino = null;
  const contexto = {
    location: { search, hash, replace: (url) => { destino = url; } },
    navigator: { languages, language: languages[0] },
    localStorage: { getItem: () => { if (storageFalla) throw new Error('bloqueado'); return saved; } },
    String
  };
  vm.runInNewContext(codigo, contexto);
  return destino;
}

// UTM y otros parámetros se conservan, en orden y codificados tal cual.
assert.strictEqual(
  ejecutar({ search: '?utm_source=ig&utm_medium=social&utm_campaign=lanzamiento%20ES&x=1', hash: '#lista' }),
  'es/index.html?utm_source=ig&utm_medium=social&utm_campaign=lanzamiento%20ES&x=1#lista');

// Solo consulta, solo fragmento y ninguno.
assert.strictEqual(ejecutar({ search: '?gclid=abc123' }), 'es/index.html?gclid=abc123');
assert.strictEqual(ejecutar({ hash: '#frag' }), 'es/index.html#frag');
assert.strictEqual(ejecutar({}), 'es/index.html');

// Idioma guardado tiene prioridad y conserva igualmente la consulta.
assert.strictEqual(ejecutar({ search: '?a=1&b=dos', hash: '#x', saved: 'fr' }), 'fr/index.html?a=1&b=dos#x');

// Idioma no soportado: inglés por defecto, con la consulta intacta.
assert.strictEqual(ejecutar({ search: '?utm_source=x', languages: ['de-DE'] }), 'en/index.html?utm_source=x');

// localStorage bloqueado (modo privado): no rompe la redirección.
assert.strictEqual(ejecutar({ search: '?q=1', storageFalla: true, languages: ['fr-CA'] }), 'fr/index.html?q=1');

// El generador nunca vuelve a emitir la versión que perdía la consulta.
assert.ok(codigo.includes('location.search + location.hash'));
assert.ok(!/"\/index\.html" \+ location\.hash\)/.test(codigo));

const raiz = path.join(__dirname, '..');
const entrada = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const selector = fs.readFileSync(path.join(raiz, 'assets/lang.js'), 'utf8');
assert.ok(entrada.includes('location.search + location.hash'));
assert.ok(!entrada.includes('dist/index.html" + location.hash)'));
assert.ok(selector.includes('href + consulta + anchor'));

console.log('lang-redirect: 12 comprobaciones correctas');
