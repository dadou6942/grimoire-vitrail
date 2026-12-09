#!/usr/bin/env node
/* Prépare une copie du jeu pour une enveloppe native (audit 10.2) :
 *   node tools/edition.js <complete|essai|demo> <dossier> [--wishlist=URL] [--telemetry=URL] [--last-act=1] [--native=fichier.js]
 * Copie le jeu (index.html, styles, js/, fonts/, icons/, manifeste, service worker) dans <dossier>,
 * puis règle l'édition dans la copie de js/config.js. --native ajoute un script de pont
 * (window.GrimoireNative) chargé avant js/platform.js : c'est ainsi que mobile/native.js branche
 * l'achat intégré. Le dépôt lui-même n'est jamais modifié.
 * Exemples :
 *   node tools/edition.js demo desktop/app --wishlist=https://store.steampowered.com/app/APPID/
 *   node tools/edition.js essai mobile/www --native=mobile/native.js */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const KINDS = ['complete', 'essai', 'demo'];
const FILES = ['index.html', 'style.css', 'theme.css', 'manifest.webmanifest', 'sw.js', 'js', 'fonts', 'icons'];
const [kind, outArg, ...rest] = process.argv.slice(2);
const usage = () => {
  console.error('Usage : node tools/edition.js <complete|essai|demo> <dossier> [--wishlist=URL] [--telemetry=URL] [--last-act=1] [--native=fichier.js]');
  process.exit(1);
};
if (!KINDS.includes(kind) || !outArg) usage();
const opt = (name) => {
  const a = rest.find((x) => x.startsWith('--' + name + '='));
  return a ? a.slice(name.length + 3) : '';
};
const out = path.resolve(outArg);
// garde-fou : jamais le dépôt lui-même, ni un dossier qui le contient
if (out === ROOT || ROOT.startsWith(out + path.sep)) {
  console.error('Choisis un dossier de sortie à part, par exemple desktop/app ou mobile/www.');
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });
for (const f of FILES) fs.cpSync(path.join(ROOT, f), path.join(out, f), { recursive: true });

// édition, page de la boutique, adresse des bilans anonymes
const q = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const cfgPath = path.join(out, 'js', 'config.js');
let cfg = fs.readFileSync(cfgPath, 'utf8');
const setField = (block, field, value) => {
  const re = new RegExp('(window\\.' + block + ' = window\\.' + block + ' \\|\\| \\{[^}]*?\\b' + field + ': )[^,\\n]*', 'm');
  if (!re.test(cfg)) throw new Error('Champ introuvable dans config.js : ' + block + '.' + field);
  cfg = cfg.replace(re, (m, head) => head + value);
};
setField('GRIMOIRE_EDITION', 'kind', q(kind));
if (opt('last-act')) setField('GRIMOIRE_EDITION', 'lastAct', String(Math.max(1, Number(opt('last-act')) || 1)));
if (opt('wishlist')) setField('GRIMOIRE_EDITION', 'wishlistUrl', q(opt('wishlist')));
if (opt('telemetry')) setField('GRIMOIRE_TELEMETRY', 'url', q(opt('telemetry')));
fs.writeFileSync(cfgPath, cfg);

// pont natif facultatif, chargé juste avant js/platform.js
if (opt('native')) {
  fs.copyFileSync(path.resolve(opt('native')), path.join(out, 'js', 'native.js'));
  const htmlPath = path.join(out, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const tag = html.match(/ *<script src="js\/platform\.js[^"]*"><\/script>\n/);
  if (!tag) throw new Error('js/platform.js introuvable dans index.html');
  fs.writeFileSync(htmlPath, html.replace(tag[0], tag[0].replace(/js\/platform\.js[^"]*/, 'js/native.js') + tag[0]));
}
console.log(`Édition « ${kind} » prête dans ${path.relative(process.cwd(), out) || '.'}`);
