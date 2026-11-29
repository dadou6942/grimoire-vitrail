#!/usr/bin/env node
/* Pré-rend tous les vitraux de la version web (js/art.js) en PNG haute résolution pour Godot.
 * Le générateur est déterministe (graine = identifiant) : les images sont identiques à celles du jeu web,
 * seulement plus grandes. Utilise Chrome (ou Edge) déjà installé, via playwright-core.
 * Usage : node godot/tools/render-art.js [échelle=3]      → godot/assets/art/<catégorie>/<id>.png */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const SCALE = Number(process.argv[2]) || 3;
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(__dirname, '..', 'assets', 'art');

async function launch() {
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (e) {
      if (!channel) throw e;
    }
  }
  return null;
}

(async () => {
  const browser = await launch();
  const page = await browser.newPage();
  await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
  const src = (f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
  // la résolution du jeu web est plafonnée à ×2 (écrans de téléphone) : on lève ce plafond
  const art = src('art.js').replace('const DPR = Math.min(2, (typeof window !== \'undefined\' && window.devicePixelRatio) || 1);', `const DPR = ${SCALE};`);
  if (!art.includes(`const DPR = ${SCALE};`)) throw new Error('art.js a changé : impossible de régler la résolution');
  for (const code of [src('data.js'), src('engine.js'), art]) await page.addScriptTag({ content: code });

  // liste des images à produire : [catégorie, id, expression JS qui renvoie une dataURL]
  const jobs = await page.evaluate(() => {
    const G = window.G;
    const out = [];
    for (const id of Object.keys(G.CARDS)) out.push(['cards', id, `G.Art.cardArt(${JSON.stringify(id)})`]);
    for (const id of Object.keys(G.ENEMIES)) out.push(['enemies', id, `G.Art.enemy(${JSON.stringify(id)})`]);
    for (const id of Object.keys(G.HEROES)) out.push(['heroes', id, `G.Art.hero(${JSON.stringify(id)})`]);
    for (const id of Object.keys(G.RELICS)) out.push(['relics', id, `G.Art.relic(${JSON.stringify(id)})`]);
    for (const id of Object.keys(G.POTIONS)) out.push(['potions', id, `G.Art.potion(${JSON.stringify(id)})`]);
    for (const t of ['combat', 'elite', 'merchant', 'altar', 'event', 'boss', 'treasure']) {
      out.push(['nodes', t, `G.Art.node(${JSON.stringify(t)})`]);
      out.push(['nodes', t + '_done', `G.Art.node(${JSON.stringify(t)}, true)`]);
    }
    for (const ev of G.EVENTS) out.push(['events', ev.id, `G.Art.event(${JSON.stringify({ id: ev.id, art: ev.art, pal: ev.pal })})`]);
    out.push(['events', 'altar', `G.Art.event({ id: 'altar', art: 'candle', pal: 'ambre' })`]);
    out.push(['misc', 'title', `G.Art.rosace('title', 'rubis', 220)`]);
    out.push(['misc', 'win', `G.Art.rosace('win', 'or', 220)`]);
    out.push(['misc', 'lose', `G.Art.rosace('lose', 'nuit', 220)`]);
    out.push(['misc', 'backdrop', `G.Art.rosace('backdrop', 'rubis', 300)`]);
    out.push(['misc', 'iris', `G.Art.rosace('iris', 'saphir', 360)`]);
    return out;
  });

  let bytes = 0;
  const t0 = Date.now();
  for (const [cat, id, expr] of jobs) {
    const url = await page.evaluate(expr);
    const png = Buffer.from(url.split(',')[1], 'base64');
    fs.mkdirSync(path.join(OUT, cat), { recursive: true });
    fs.writeFileSync(path.join(OUT, cat, id + '.png'), png);
    bytes += png.length;
  }
  await browser.close();
  console.log(`${jobs.length} vitraux rendus à l'échelle ×${SCALE} en ${((Date.now() - t0) / 1000).toFixed(1)} s (${(bytes / 1e6).toFixed(1)} Mo) → ${path.relative(process.cwd(), OUT)}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
