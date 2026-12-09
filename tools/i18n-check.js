#!/usr/bin/env node
/* Langues : vérifie qu'un fichier de langue (js/lang/xx.js) couvre tous les textes du jeu.
 *   node tools/i18n-check.js [langue]          manques, textes en trop, {…} différents ; code 1 s'il y a un problème
 *   node tools/i18n-check.js en --todo         les textes à traduire, au format du fichier de langue
 * Les textes viennent de deux sources : T('…') et L`…` dans le code, et les champs des données
 * (cartes, ennemis, reliques, événements…) que js/i18n.js traduit au chargement. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const JS = path.join(__dirname, '..', 'js');
const lang = process.argv.find((a, i) => i > 1 && !a.startsWith('--')) || 'en';
const todo = process.argv.includes('--todo');

// ------------------------------------------------------------ textes du code
const cook = (raw) => vm.runInNewContext('`' + raw.replace(/\$\{/g, '\\${') + '`');
function readString(src, i) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== q) j += src[j] === '\\' ? 2 : 1;
  return { raw: src.slice(i + 1, j), end: j + 1 };
}
function readTemplate(src, i) {
  let raw = '';
  let n = 0;
  i++;
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      raw += src.slice(i, i + 2);
      i += 2;
    } else if (c === '`') return { raw, end: i + 1 };
    else if (c === '$' && src[i + 1] === '{') {
      i = skipExpr(src, i + 2);
      raw += '{' + n++ + '}';
    } else raw += src[i++];
  }
  return { raw, end: i };
}
function skipExpr(src, i) {
  let depth = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === "'" || c === '"') i = readString(src, i).end;
    else if (c === '`') i = readTemplate(src, i).end;
    else {
      if (c === '{') depth++;
      else if (c === '}' && --depth === 0) return i + 1;
      i++;
    }
  }
  return i;
}
function codeKeys() {
  const keys = new Map(); // clé → fichier
  for (const f of fs.readdirSync(JS).filter((f) => f.endsWith('.js') && f !== 'i18n.js')) {
    const src = fs.readFileSync(path.join(JS, f), 'utf8');
    const re = /(?<![\w$.])(?:G\.)?(T\(\s*['"]|L`)/g;
    let m;
    while ((m = re.exec(src))) {
      const at = m.index + m[0].length - 1;
      try {
        if (src[at] === '`') keys.set(cook(readTemplate(src, at).raw), f);
        else {
          const s = readString(src, at);
          if (/^\s*[,)]/.test(src.slice(s.end))) keys.set(vm.runInNewContext(src[at] + s.raw + src[at]), f);
        }
      } catch (e) {
        console.error(`${f} : texte illisible près de ${src.slice(m.index, m.index + 60)}`);
      }
    }
  }
  return keys;
}

// ------------------------------------------------------------ textes des données
function load(withLang) {
  const window = {};
  const store = withLang ? { 'grimoire-vitrail.settings': JSON.stringify({ lang: withLang }) } : {};
  const ctx = { window, Math, JSON, console, Date, Object, localStorage: { getItem: (k) => store[k] || null, setItem() {}, removeItem() {} } };
  vm.createContext(ctx);
  const files = ['i18n.js', ...(withLang ? [`lang/${withLang}.js`] : []), 'data.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'data-events.js'];
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  return window.G;
}
const isText = (s) => /[a-zà-ÿ]/.test(s) && (/\s/.test(s) || /^[A-ZÀ-ÝŒ]/.test(s) || /[à-ÿœ’]/.test(s));
function dataKeys() {
  const G = load(null);
  const keys = new Map();
  const roots = G.I18N.roots();
  for (const k in roots) G.I18N.walk(roots[k], (s) => (isText(s) && keys.set(s, 'données : ' + k), s));
  const news = new Map();
  for (const n of G.NEWS || []) G.I18N.walk(n, (s) => (isText(s) && news.set(s, 'nouveautés ' + n.v), s));
  return { keys, news };
}

// ------------------------------------------------------------ comparaison
function dictOf(l) {
  const file = path.join(JS, 'lang', l + '.js');
  if (!fs.existsSync(file)) return {};
  let dict = {};
  const ctx = { window: { G: { I18N: { add: (x, d) => (dict = Object.assign(dict, d)) } } } };
  ctx.G = ctx.window.G;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
  return dict;
}
const marks = (s) => String(s).match(/\{\w+\}/g) || [];
// une traduction garde toutes les valeurs des cartes ({d}, {n}…) ; elle peut se passer d'un {0}, {1}… (pluriels, accords du français)
const badMarks = (src, tr) => marks(tr).some((m) => !marks(src).includes(m)) || marks(src).some((m) => /\{[a-zA-Z]\w*\}/.test(m) && !marks(tr).includes(m));

const code = codeKeys();
const { keys: data, news } = dataKeys();
const all = new Map([...data, ...code]);
const dict = dictOf(lang);
const missing = [...all.keys()].filter((k) => !(k in dict));
const extra = Object.keys(dict).filter((k) => !all.has(k) && !news.has(k));
const bad = Object.keys(dict).filter((k) => all.has(k) || news.has(k)).filter((k) => badMarks(k, dict[k]));
const newsDone = [...news.keys()].filter((k) => k in dict).length;

if (process.argv.includes('--keys')) {
  process.stdout.write(JSON.stringify([...all.keys(), ...news.keys()]), () => process.exit(0));
  return;
}
if (todo) {
  const by = {};
  for (const k of missing) (by[all.get(k)] = by[all.get(k)] || []).push(k);
  for (const src in by) {
    console.log(`  // ${src}`);
    for (const k of by[src]) console.log(`  ${JSON.stringify(k)}: ${JSON.stringify(k)},`);
  }
  process.exit(0);
}
console.log(`Langue ${lang} : ${all.size} textes (${code.size} dans le code, ${data.size} dans les données), ${all.size - missing.length} traduits.`);
console.log(`Nouveautés : ${newsDone} lignes traduites sur ${news.size} (les versions non traduites ne s'affichent pas).`);
if (missing.length) console.log(`\n${missing.length} textes sans traduction :\n` + missing.slice(0, 40).map((k) => `  [${all.get(k)}] ${k}`).join('\n') + (missing.length > 40 ? '\n  …' : ''));
if (bad.length) console.log(`\n${bad.length} traductions dont les {…} diffèrent :\n` + bad.map((k) => `  ${k}\n    → ${dict[k]}`).join('\n'));
if (extra.length) console.log(`\n${extra.length} traductions sans texte source (à retirer) :\n` + extra.slice(0, 30).map((k) => '  ' + k).join('\n'));
process.exit(missing.length || bad.length ? 1 : 0);
