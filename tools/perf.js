#!/usr/bin/env node
/* Fluidité en combat sur un téléphone modeste simulé : Chromium, écran d'iPhone 14 en densité 3, processeur
 * ralenti ×4 (CDP). On joue trois tours de cartes au doigt (glisser vers le haut) et on compte les images :
 * durée moyenne, part des images lentes (> 34 ms, soit moins de 30 images/s) et pire image.
 * Usage : node tools/perf.js                          → mesure ce dépôt (servi ici)
 *         node tools/perf.js http://localhost:8767/   → mesure aussi une autre version déjà servie (comparaison)
 *         PERF_CPU=6 node tools/perf.js               → autre ralentissement
 *         PERF_MAX_SLOW=35 node tools/perf.js         → code de sortie 1 si plus de 35 % d'images lentes
 *         PERF_GPU=1 node tools/perf.js               → avec le GPU (par défaut : sans, tout au processeur)
 * Les chiffres dépendent de la machine : ils servent à comparer deux versions sur la même machine, et la CI ne
 * vérifie qu'un seuil large, pour attraper une régression grossière. Rien ne remplace un vrai Android d'entrée de gamme. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');

const ROOT = path.join(__dirname, '..');
const CPU = Number(process.env.PERF_CPU) || 4;
const MAX_SLOW = process.env.PERF_MAX_SLOW !== undefined ? Number(process.env.PERF_MAX_SLOW) : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

async function measure(browser, base, label) {
  const d = playwright.devices['iPhone 14'];
  const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: d.userAgent, locale: 'fr-FR' });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(base + 'index.html');
  await p.waitForTimeout(800);
  // ni introduction, ni nouveautés, ni conseils : on mesure le combat seul
  await p.evaluate(() =>
    localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, seen: window.GRIMOIRE_VERSION, tuto: { doors: true, map: true, combat: true, groups: true, guided: true } }))
  );
  await p.reload();
  await p.waitForSelector('#b-start', { timeout: 15000 });
  await p.evaluate(() => {
    G.Run.newRun('chevalier', 0, []);
    G.UI.shared.go('combat', () => G.UI.shared.startCombat('gargouille', 'combat'));
  });
  await p.waitForSelector('#combat .hand .card', { timeout: 15000 });
  await p.waitForTimeout(2500); // préchauffage : illustrations dessinées, polices chargées
  await p.evaluate(() => {
    const c = G.UI.C.combat;
    G.Run.run.hp = 999;
    c.p.hp = 999;
    c.p.maxHp = 999;
  });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const f = (t) => {
      window.__frames.push(t - last);
      last = t;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  for (let turn = 0; turn < 3; turn++) {
    for (let k = 0; k < 4; k++) {
      const c = await p.$('#combat .hand .card:not(.unplayable)');
      if (!c) break;
      const r = await c.boundingBox();
      if (!r) break;
      await p.mouse.move(r.x + r.width / 2, r.y + 20);
      await p.mouse.down();
      for (let i = 1; i <= 6; i++) await p.mouse.move(r.x + r.width / 2, r.y + 20 - i * 35);
      await p.mouse.up();
      await p.waitForTimeout(900);
    }
    if (await p.evaluate(() => G.UI.C.combat.over)) break;
    await p.click('#combat .end-turn', { force: true });
    await p.waitForTimeout(2200);
  }
  const fr = await p.evaluate(() => window.__frames.slice(2));
  await ctx.close();
  const avg = fr.reduce((a, b) => a + b, 0) / fr.length;
  const slow = fr.filter((x) => x > 34).length;
  const res = { label, frames: fr.length, avg, slowPct: (slow / fr.length) * 100, worst: Math.max(...fr), errors };
  console.log(
    `${label.padEnd(12)} ${res.frames} images · moyenne ${avg.toFixed(1)} ms (${(1000 / avg).toFixed(0)} i/s) · lentes (> 34 ms) ${slow} soit ${res.slowPct.toFixed(1)} % · pire ${res.worst.toFixed(0)} ms` +
      (errors.length ? ` · erreurs : ${errors.join(' | ')}` : '')
  );
  return res;
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  // sans GPU (comme un téléphone modeste où tout repose sur le processeur) : PERF_GPU=1 pour garder le GPU
  const browser = await playwright.chromium.launch(process.env.PERF_GPU === '1' ? {} : { args: ['--disable-gpu', '--disable-gpu-compositing', '--disable-gpu-rasterization'] });
  const mine = await measure(browser, `http://localhost:${server.address().port}/`, 'ce dépôt');
  for (const other of process.argv.slice(2)) await measure(browser, other.endsWith('/') ? other : other + '/', other);
  await browser.close();
  server.close();
  console.log(`(processeur ralenti ×${CPU}, ${process.env.PERF_GPU === '1' ? 'avec' : 'sans'} GPU, iPhone 14 simulé en densité 3, trois tours de combat)`);
  let fail = mine.errors.length > 0;
  if (MAX_SLOW !== null && mine.slowPct > MAX_SLOW) {
    console.log(`ÉCHEC : ${mine.slowPct.toFixed(1)} % d'images lentes, au-delà du seuil de ${MAX_SLOW} %.`);
    fail = true;
  }
  process.exit(fail ? 1 : 0);
})();
