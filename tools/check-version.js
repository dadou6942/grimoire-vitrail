#!/usr/bin/env node
/* Vérifie que le numéro de version est le même partout (index.html, adresses des scripts, sw.js). */
'use strict';
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html');
const sw = read('sw.js');
const found = new Set();
(html.match(/\?v=\d+\.\d+\.\d+/g) || []).forEach((m) => found.add(m.slice(3)));
const g = html.match(/GRIMOIRE_VERSION = '([^']*)'/);
const w = sw.match(/const VERSION = '([^']*)'/);
if (g) found.add(g[1]);
if (w) found.add(w[1]);
if (found.size !== 1) {
  console.error('Versions différentes :', [...found].join(', '));
  process.exit(1);
}
// chaque script chargé doit être précaché par le service worker
const scripts = (html.match(/src="js\/[^"?]+/g) || []).map((s) => s.slice(5));
const missing = scripts.filter((s) => !sw.includes("'" + s + "'"));
if (missing.length) {
  console.error('Scripts absents du service worker :', missing.join(', '));
  process.exit(1);
}
console.log('Version', [...found][0], 'cohérente,', scripts.length, 'scripts précachés.');
