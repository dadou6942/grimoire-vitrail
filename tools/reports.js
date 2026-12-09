#!/usr/bin/env node
/* Résume des bilans de partie anonymes (audit 10.3) :
 *   node tools/reports.js bilans.json [autres.json…]
 * Accepte un tableau JSON (bouton « Copier » des réglages « Bilans anonymes », par exemple
 * après une session de test filmée) ou un bilan JSON par ligne (export d'un serveur).
 * Affiche, par héros, les victoires et la durée ; les salles, actes et ennemis des défaites ;
 * les cartes les plus prises et la part de victoires des parties qui les ont prises. */
'use strict';
const fs = require('fs');

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage : node tools/reports.js bilans.json [autres.json…]');
  process.exit(1);
}
const reps = [];
for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8').trim();
  if (!txt) continue;
  if (txt[0] === '[') reps.push(...JSON.parse(txt));
  else for (const line of txt.split(/\n+/)) if (line.trim()) reps.push(JSON.parse(line));
}
const ok = reps.filter((r) => r && r.format === 1 && r.hero);
const pct = (a, b) => (b ? Math.round((a / b) * 100) + ' %' : '—');
const count = (arr) => {
  const m = {};
  for (const x of arr) if (x !== null && x !== undefined) m[x] = (m[x] || 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};
const line = (pairs, max) => pairs.slice(0, max || 99).map(([k, n]) => `${k} ${n}`).join(', ') || '—';
const mean = (list, f) => list.reduce((s, r) => s + (f(r) || 0), 0) / (list.length || 1);

console.log(`${ok.length} bilan${ok.length > 1 ? 's' : ''}${reps.length > ok.length ? ` (${reps.length - ok.length} ignoré${reps.length - ok.length > 1 ? 's' : ''})` : ''}`);
if (!ok.length) process.exit(0);
console.log('Versions :', line(count(ok.map((r) => r.version))));
console.log('Éditions :', line(count(ok.map((r) => r.edition))), '· Langues :', line(count(ok.map((r) => r.lang))), '· Écrans :', line(count(ok.map((r) => (r.input === 'touch' ? 'tactile' : 'souris')))));
console.log('Paliers :', line(count(ok.map((r) => 'palier ' + r.palier))));

console.log('\nPar héros : parties · victoires · fins d’essai · acte atteint · durée moyenne');
const byHero = {};
for (const r of ok) (byHero[r.hero] = byHero[r.hero] || []).push(r);
for (const [h, list] of Object.entries(byHero)) {
  const wins = list.filter((r) => r.outcome === 'win').length;
  const trials = list.filter((r) => r.outcome === 'trial').length;
  console.log(`  ${h.padEnd(10)} ${String(list.length).padStart(4)} · ${pct(wins, list.length).padStart(5)} · ${String(trials).padStart(3)} · acte ${mean(list, (r) => r.act).toFixed(1)} · ${mean(list, (r) => r.minutes).toFixed(0)} min`);
}

const losses = ok.filter((r) => r.outcome === 'loss');
console.log(`\nDéfaites (${losses.length})`);
console.log('  par salle :', line(count(losses.map((r) => r.room))));
console.log('  par acte :', line(count(losses.map((r) => 'acte ' + r.act))));
console.log('  par ennemi :', line(count(losses.map((r) => r.killer)), 10));

// cartes prises : combien de parties les ont prises, et la part de victoires de ces parties
const ended = ok.filter((r) => r.outcome === 'win' || r.outcome === 'loss');
const cards = {};
for (const r of ended) {
  for (const id of new Set((r.taken || []).map((x) => String(x).replace(/\+$/, '')))) {
    const c = (cards[id] = cards[id] || { n: 0, w: 0 });
    c.n++;
    if (r.outcome === 'win') c.w++;
  }
}
const rows = Object.entries(cards).sort((a, b) => b[1].n - a[1].n);
console.log(`\nCartes les plus prises (${ended.length} parties terminées) : parties · victoires`);
for (const [id, c] of rows.slice(0, 15)) console.log(`  ${id.padEnd(22)} ${String(c.n).padStart(4)} · ${pct(c.w, c.n)}`);
console.log('\nReliques les plus fréquentes :', line(count(ended.flatMap((r) => r.relics || [])), 10));
