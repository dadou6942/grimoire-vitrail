#!/usr/bin/env node
/**
 * Langues, en vrai : ouvre le jeu dans une autre langue (anglais par défaut), parcourt les écrans
 * (titre, héros, profil, carte, combat, récompense, marchand, autel, événements, fin de partie, menus)
 * et signale tout texte resté en français, ainsi que les clés demandées au dictionnaire sans traduction.
 * Usage : node tools/i18n-play.js [langue] [dossier-captures]      (nécessite « playwright »)
 * Code 1 s'il reste du français visible, des clés manquantes ou une erreur de script.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');

const LANG = process.argv[2] || 'en';
const SHOTS = process.argv[3] || null;
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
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

// français : accents, guillemets, ou petits mots très courants (le titre du jeu est gardé tel quel)
const FR = /[àâçéèêëîïôûùüœ«»]|\b(le|la|les|des|du|une|et|ou|ton|ta|tes|pour|avec|dans|sur|carte|cartes|PV|Encre|Armure|étage|Acte|Palier|Pioche|Défausse|Touche|est|pas|plus)\b/;
const KEEP = /Grimoire de Vitrail|de Vitrail|Français/g;

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/index.html`;
  // lettres non calées au pixel, comme dans la plupart des navigateurs des joueurs (macOS, Android, Windows, Linux en
  // « hintslight ») : sans ce réglage, la machine Ubuntu de la CI arrondit la largeur de chaque lettre, et un nom de
  // carte mesuré ici à 95 px y prend 102 px ; le verdict changeait d'une machine à l'autre
  const browser = await playwright.chromium.launch({ args: ['--font-render-hinting=none'] });
  const ctx = await browser.newContext({ ...playwright.devices['iPhone 14'], locale: LANG === 'en' ? 'en-US' : LANG });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.G = { I18N_DEBUG: true };
  });
  const found = new Map(); // texte → écrans
  let n = 0;
  const snap = async (label) => {
    await page.waitForTimeout(350);
    const texts = await page.evaluate(() => {
      const roots = [...document.querySelectorAll('.screen.show, .overlay.show, #toast.show, #guide.show, #coach.show, #tip.show, #ach-pop')];
      const out = [];
      for (const r of roots) {
        out.push(...(r.innerText || '').split('\n'));
        // chaque nœud de texte visible à part : « Pactes : » + « aucun » échappent à l'expression ci-dessus, pas au dictionnaire
        const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
        while (tw.nextNode()) {
          const el = tw.currentNode.parentElement;
          if (el && el.getClientRects().length) out.push(tw.currentNode.nodeValue);
        }
        r.querySelectorAll('[aria-label],[title],[data-title],[data-text],[placeholder],[data-label]').forEach((e) =>
          ['aria-label', 'title', 'data-title', 'data-text', 'placeholder', 'data-label'].forEach((a) => e.getAttribute(a) && out.push(e.getAttribute(a)))
        );
      }
      return out.map((s) => s.trim()).filter(Boolean);
    });
    for (const t of texts) {
      if (LANG !== 'fr' && (FR.test(t.replace(KEEP, '')) || frKeys.has(t))) {
        if (!found.has(t)) found.set(t, new Set());
        found.get(t).add(label);
      }
    }
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${String(++n).padStart(2, '0')}-${label}.png`) });
    else n++;
  };
  const step = async (label, fn) => {
    try {
      await fn();
      await snap(label);
    } catch (e) {
      errors.push(`${label} : ${e.message.split('\n')[0]}`);
    }
  };
  const closeOverlays = () => page.evaluate(() => document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')));
  const closeCoach = () => page.evaluate(() => (document.querySelector('#coach').className = ''));

  await page.goto(base);
  await page.waitForTimeout(1500);
  // textes source (français) qui ont une traduction différente : les voir tels quels à l'écran trahit un oubli
  const frKeys = new Set(
    await page.evaluate((lang) => {
      const d = G.I18N.packs[lang] || {};
      return Object.keys(d)
        .filter((k) => d[k] !== k && !/\{\d+\}/.test(k) && k.trim().length >= 3)
        .map((k) => k.trim());
    }, LANG)
  );
  await snap('intro');
  await page.evaluate(() => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: window.GRIMOIRE_VERSION, tuto: {} })));
  await page.reload();
  await page.waitForSelector('#b-start', { timeout: 10000 });
  await snap('titre');
  for (const tab of ['heroes', 'profile', 'skills', 'collection', 'ach', 'stats']) await step('accueil-' + tab, () => page.evaluate((t) => G.UI.shared.openHome(t), tab));
  await step('journal', () =>
    page.evaluate(() => {
      G.UI.shared.openHome('collection');
      const b = document.querySelector('.hub-heroes button[data-c="journal"]');
      if (b) b.click();
    })
  );
  await step('pactes', () =>
    page.evaluate(() => {
      G.Run.meta.ach = Object.assign({}, G.Run.meta.ach, { victoire: 1 });
      G.UI.shared.openPacts();
    })
  );
  await closeOverlays();
  for (const [label, fn] of [['menu', 'openMenu'], ['glossaire', 'openGlossary'], ['apparence', 'openLook'], ['son', 'openSound'], ['bilans', 'openData'], ['compte', 'openAccount']]) {
    await step(label, () => page.evaluate((f) => G.UI.shared[f](), fn));
    await closeOverlays();
  }
  await page.evaluate(() => G.UI.shared.openHome('play'));
  await page.waitForTimeout(500);
  await step('carte', async () => {
    await page.click('#b-start');
    await page.waitForTimeout(1500);
  });
  await closeCoach();
  await step('porte', async () => {
    const idx = await page.evaluate(() => Math.max(0, G.Run.run.doors.findIndex((d) => d.type === 'combat')));
    await (await page.$$('.mn.reach'))[idx].click({ force: true });
  });
  await step('combat', async () => {
    await page.click('#b-door', { force: true });
    await page.waitForSelector('#combat .hand .card', { timeout: 15000 });
    await page.waitForTimeout(2500);
  });
  await closeCoach();
  await step('combat-sans-guide', () => page.evaluate(() => document.querySelector('#guide .guide-skip') && document.querySelector('#guide .guide-skip').click()));
  await step('carte-en-grand', () => page.evaluate(() => G.UI.shared.openCardView(G.UI.C.combat.hand[0])));
  await closeOverlays();
  for (const [label, fn] of [['paquet', 'openDeck'], ['rosace', 'openGlass'], ['journal-combat', 'openLog']]) {
    await step(label, () => page.evaluate((f) => G.UI.shared[f](), fn));
    await closeOverlays();
  }
  await step('tour-ennemi', async () => {
    await page.evaluate(() => G.UI.shared.endTurn());
    await page.waitForTimeout(3000);
  });
  await step('recompense', async () => {
    await page.evaluate(() => {
      const c = G.UI.C.combat;
      c.enemies.forEach((e) => (e.hp = 1));
      c.enemies.forEach((e) => c.hit(e, 99999, true));
      c.won = true;
      G.UI.shared.onCombatWon();
    });
    await page.waitForTimeout(2500);
  });
  await step('marchand', () => page.evaluate(() => G.UI.shared.go('shop', () => G.UI.shared.renderShop(true))));
  await step('autel', () => page.evaluate(() => G.UI.shared.go('altar', () => G.UI.shared.renderAltar())));
  for (let i = 0; i < 8; i++) {
    await step('evenement-' + i, () =>
      page.evaluate((k) => {
        const ev = G.EVENTS[(k * 5) % G.EVENTS.length];
        G.UI.shared.go('event', () => G.UI.shared.renderEvent(ev));
      }, i)
    );
  }
  await step('gardien', async () => {
    await page.evaluate(() => G.UI.shared.go('combat', () => G.UI.shared.startCombat('veuveCire', 'boss')));
    await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
    await page.waitForTimeout(1500);
  });
  await step('defaite', async () => {
    await page.evaluate(() => G.UI.shared.endRun(false, 'veuveCire'));
    await page.waitForTimeout(2500);
  });
  // édition d'essai (audit 10.2) : écran de fin d'essai, puis fin de l'ascension
  await step('fin-essai', async () => {
    await page.goto(base + '?edition=essai');
    await page.waitForFunction(() => window.G && G.UI && G.UI.shared && G.UI.shared.openTrialEnd && document.querySelector('#title.show'), null, { timeout: 10000 });
    await page.evaluate(() => {
      G.Run.newRun('chevalier', 0, []);
      G.UI.shared.openTrialEnd();
    });
    await page.waitForTimeout(1500);
  });
  await step('fin-essai-terminee', async () => {
    await page.click('#b-trial-end');
    await page.waitForTimeout(2000);
  });
  // chaque carte, normale et améliorée, dans les deux thèmes, à la taille de la collection (la plus petite) :
  // le texte doit tenir dans son cadre et le nom sur sa ligne
  const overflow = await page.evaluate(async () => {
    const bad = [];
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;display:flex;flex-wrap:wrap;gap:4px;width:100%;';
    document.body.appendChild(box);
    const root = document.documentElement;
    const before = root.getAttribute('data-theme');
    for (const theme of ['jour', 'nuit']) {
      root.setAttribute('data-theme', theme);
      // les polices du thème doivent être chargées avant la mesure (la Nef de nuit est le thème par défaut)
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
      await document.fonts.ready;
      box.innerHTML = '';
      const els = [];
      for (const id of Object.keys(G.CARDS))
        for (const [up, ub] of [[false, false], [true, false], [true, true]]) {
          if (up && !G.CARDS[id].up) continue;
          if (ub && !G.CARDS[id].upB) continue;
          const el = G.UI.cardEl({ id, up, ub, uid: 'fit-' + id + up + ub });
          el.style.setProperty('--cw', '104px');
          box.appendChild(el);
          els.push([id, ub ? 'B' : up, el]);
        }
      for (const [id, up, el] of els) {
        const t = el.querySelector('.c-text');
        const nm = el.querySelector('.c-name');
        const why = [];
        if (t.firstElementChild.getBoundingClientRect().height > t.getBoundingClientRect().height + 1) why.push('texte');
        if (nm.scrollWidth > nm.clientWidth + 1 || nm.getBoundingClientRect().height > parseFloat(getComputedStyle(nm).fontSize) * 1.6) why.push('nom');
        if (why.length) bad.push(`${theme} · ${G.cardName({ id, up: !!up, ub: up === 'B' })} (${el.className.replace(/card |lit |t-\w+ ?/g, '').trim() || '—'}) : ${why.join(', ')}`);
      }
    }
    box.remove();
    root.setAttribute('data-theme', before);
    return bad;
  });
  const missing = await page.evaluate(() => [...(G.I18N.missing || [])]);
  await browser.close();
  server.close();

  console.log(`Langue ${LANG} : ${n} écrans parcourus.`);
  if (found.size) console.log(`\n${found.size} textes encore en français :\n` + [...found].map(([t, w]) => `  [${[...w].join(', ')}] ${t.slice(0, 160)}`).join('\n'));
  if (missing.length) console.log(`\n${missing.length} clés sans traduction demandées en jeu :\n` + missing.map((k) => '  ' + k).join('\n'));
  if (overflow.length) console.log(`\n${overflow.length} cartes dont le texte déborde :\n` + overflow.map((e) => '  ' + e).join('\n'));
  if (errors.length) console.log(`\nErreurs :\n` + errors.map((e) => '  ' + e).join('\n'));
  if (!found.size && !missing.length && !errors.length && !overflow.length)
    console.log(LANG === 'fr' ? 'Aucun débordement, aucune erreur.' : 'Aucun texte français visible, aucune clé manquante, aucun texte de carte qui déborde.');
  process.exit(found.size || missing.length || errors.length || overflow.length ? 1 : 0);
})();
