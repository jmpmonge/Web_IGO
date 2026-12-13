'use strict';
/* Local equivalent of the Firebase Hosting redirects in firebase.json.
   Redirects win over existing files. A missing path returns the MONAD 404. */
const fs = require('fs');
const path = require('path');

function compile(redirects) {
  return (redirects || []).map((rule) => {
    const names = [];
    const source = rule.source.replace(/:([A-Za-z]+)/g, (match, name) => {
      names.push(name);
      return '([^/]+)';
    });
    return { re: new RegExp('^' + source + '$'), names: names, destination: rule.destination, type: rule.type };
  });
}

function fileFor(root, urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const relative = clean.replace(/^\/+/, '');
  let file = path.join(root, relative);
  if (clean.endsWith('/') || relative === '') file = path.join(file, 'index.html');
  return file;
}

function resolve(urlPath, options) {
  const root = options.root;
  const rules = compile(options.redirects);
  const pathOnly = urlPath.split('?')[0].split('#')[0] || '/';
  for (let i = 0; i < rules.length; i++) {
    const match = pathOnly.match(rules[i].re);
    if (!match) continue;
    let destination = rules[i].destination;
    rules[i].names.forEach((name, index) => {
      destination = destination.replace(':' + name, match[index + 1]);
    });
    return { status: rules[i].type, location: destination };
  }
  const file = fileFor(root, pathOnly);
  if (fs.existsSync(file) && fs.statSync(file).isFile()) return { status: 200, file: file };
  return { status: 404, file: path.join(root, '404.html') };
}

module.exports = { resolve, fileFor };
