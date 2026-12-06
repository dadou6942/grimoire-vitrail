#!/usr/bin/env node
/**
 * Test d'interface de bout en bout : lance un petit serveur statique, ouvre le jeu dans
 * Chromium (format téléphone) et vérifie le parcours essentiel :
 *   titre → héros → carte → combat → jouer, annuler, journal, fin de tour → profil.
 * Usage : node tools/e2e.js        (nécessite le paquet « playwright » et son Chromium)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

let playwright;
try {
  playwright = require('playwright');
} catch (e) {
  console.error('Le paquet « playwright » est introuvable : npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

let failed = 0;
const check = (ok, label, extra) => {
  console.log(`${ok ? '  ok' : 'ÉCHEC'}  ${label}${!ok && extra !== undefined ? ' → ' + JSON.stringify(extra) : ''}`);
  if (!ok) failed++;
};

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/index.html`;
  const version = (fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/VERSION\s*=\s*'([^']+)'/) || [])[1] || '';
  const browser = await playwright.chromium.launch();
  const ctx = await browser.newContext({ ...playwright.devices['iPhone 14'], permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((v) => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: v, tuto: { doors: true, combat: true, groups: true, glass: true, map: true } })), version);

  try {
    await page.goto(base);
    await page.waitForSelector('#b-start', { timeout: 10000 });
    check(true, 'le titre s’affiche');

    await page.click('#b-start');
    await page.waitForTimeout(1200);
    const idx = await page.evaluate(() => Math.max(0, G.Run.run.doors.findIndex((d) => d.type === 'combat')));
    await (await page.$$('.mn.reach'))[idx].click({ force: true });
    await page.click('#b-door', { force: true });
    await page.waitForSelector('#combat .hand .card', { timeout: 15000 });
    await page.waitForTimeout(2200);
    check(true, 'un combat démarre');

    const measure = () => page.evaluate(() => {
      const w = window.innerWidth;
      const cs = [...document.querySelectorAll('#combat .hand .card')].map((c) => c.getBoundingClientRect());
      return { n: cs.length, inside: cs.every((r) => r.left >= -1 && r.right <= w + 1), rects: cs.map((r) => [Math.round(r.left), Math.round(r.right)]) };
    });
    let handInfo = await measure();
    for (let k = 0; k < 8 && !handInfo.inside; k++) {
      await page.waitForTimeout(500); // la donne finit de se poser
      handInfo = await measure();
    }
    check(handInfo.n >= 5 && handInfo.inside, 'la main tient entière à l’écran', handInfo);

    const hp = await page.evaluate(() => G.UI.shared.C.combat.enemies[0].hp);
    let cards = await page.$$('#combat .hand .card');
    await cards[0].click();
    await page.waitForTimeout(400);
    await cards[0].click();
    await page.waitForTimeout(1300);
    const played = await page.evaluate(() => G.UI.shared.C.log.some((r) => r.kind === 'play'));
    check(played, 'jouer une carte écrit dans le journal');

    await page.click('.b-undo');
    await page.waitForTimeout(2200);
    const afterUndo = await page.evaluate(() => G.UI.shared.C.log.some((r) => r.kind === 'play'));
    check(!afterUndo, 'annuler retire la ligne du journal');
    check((await page.evaluate(() => G.UI.shared.C.combat.enemies[0].hp)) === hp, 'annuler rend les PV de l’ennemi');

    await page.keyboard.press('j');
    await page.waitForSelector('#lg-ok', { timeout: 3000 });
    check(true, 'la touche J ouvre le journal');
    await page.click('#lg-ok');

    await page.click('#combat .end-turn', { force: true });
    await page.waitForTimeout(4000);
    const turn = await page.evaluate(() => G.UI.shared.C.combat.turn);
    check(turn >= 2 || (await page.evaluate(() => G.UI.shared.C.combat.over)), 'la fin de tour passe au tour suivant', turn);

    const sizes = await page.evaluate(() => [...document.querySelectorAll('#combat .hand .card .c-type')].map((e) => parseFloat(getComputedStyle(e).fontSize)));
    check(sizes.length && sizes.every((s) => s >= 11), 'le type des cartes reste lisible', sizes);

    // les gardiens ajoutés en 2.9 : combat, seconde phase, un tour
    for (const [id, act] of [['veuveCire', 1], ['verrierFou', 2], ['jugePlomb', 3]]) {
      await page.evaluate(([bid, a]) => {
        G.Run.run.act = a;
        G.UI.shared.startCombat(bid, 'boss');
      }, [id, act]);
      await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
      await page.waitForTimeout(1800);
      const name = await page.evaluate(() => G.UI.C.combat.enemies[0].name);
      await page.evaluate(() => {
        const c = G.UI.C.combat;
        c.hit(c.enemies[0], Math.ceil(c.enemies[0].maxHp / 2), true);
      });
      await page.waitForTimeout(1200);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(3500);
      const st = await page.evaluate(() => ({ p2: G.UI.C.combat.enemies[0].phase2, hp: G.Run.run.hp }));
      check(st.p2 === true && st.hp > 0, `gardien ${name} : seconde phase et tour ennemi`, st);
    }

    await page.evaluate(() => G.UI.shared.openHome && G.UI.shared.openHome('stats'));
    await page.waitForSelector('#st-copy', { timeout: 5000 });
    await page.click('#st-copy');
    await page.waitForTimeout(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    check(/Grimoire de Vitrail/.test(clip), 'copier les statistiques remplit le presse-papiers', clip);
  } catch (e) {
    check(false, 'parcours interrompu : ' + e.message);
  }
  check(errors.length === 0, 'aucune erreur de script', errors);

  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} vérification(s) en échec` : '\nParcours d’interface : tout est bon.');
  process.exit(failed ? 1 : 0);
})();
