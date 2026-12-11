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
  const ctx = await browser.newContext({ ...playwright.devices['iPhone 14'], locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((v) => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: v, tuto: { doors: true, combat: true, groups: true, glass: true, map: true, vitrail: true } })), version);

  try {
    await page.goto(base);
    await page.waitForSelector('#b-start', { timeout: 10000 });
    check(true, 'le titre s’affiche');
    check(await page.evaluate(() => !document.querySelector('#b-palier') && !document.querySelector('#b-daily') && /Commencer/.test(document.querySelector('#b-start').textContent)), 'premier lancement : écran d’accueil sans jargon (ni Palier, ni Pactes, ni Verrière du jour)');

    check(await page.evaluate(() => document.querySelectorAll('#text-ask button').length === 2), 'premier lancement sur téléphone : la taille des textes est proposée (second audit 2.2)');
    await page.click('#b-start');
    await page.waitForTimeout(1200);
    check(await page.evaluate(() => G.UI.settings.askedText === true && !G.UI.settings.bigText), 'la taille des textes n’est proposée qu’une fois, et rien ne change sans choix');
    check(await page.evaluate(() => document.querySelectorAll('.mn-lab').length === document.querySelectorAll('.mn.reach').length && document.querySelectorAll('.mn.reach').length > 0), 'chaque salle accessible porte son nom');
    const pict = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('.map-board .mn')];
      const far = nodes.filter((n) => n.classList.contains('far'));
      const visible = (n) => {
        const i = n.querySelector('.mn-ico');
        return !!i && i.querySelector('svg path').getAttribute('d').length > 10 && parseFloat(getComputedStyle(i).opacity) > 0.8 && parseFloat(getComputedStyle(n).opacity) > 0.8;
      };
      const types = new Set(nodes.map((n) => [...n.classList].find((c) => c.startsWith('t-'))));
      const legend = [...document.querySelectorAll('.map-legend .ml-list span')].map((s) => s.className);
      return { all: nodes.every((n) => n.querySelector('.mn-ico')), far: far.length > 0 && far.every(visible), legend: [...types].every((t) => legend.includes(t)) };
    });
    check(pict.all && pict.far && pict.legend, 'chaque salle, même lointaine, porte un pictogramme net, et la légende les explique', pict);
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
    const keys = await page.evaluate(() => [...document.querySelectorAll('#combat .hand .card')].map((c) => ({ t: c.className.includes('t-atk') ? 'atk' : c.className.includes('t-skl') ? 'skl' : 'x', k: (c.querySelector('.c-key') || {}).textContent || '' })));
    check(keys.every((k) => k.t === 'x' || /\d/.test(k.k)) && keys.some((k) => k.k), 'chaque carte de la main affiche sa valeur clé', keys);
    check(await page.evaluate(() => getComputedStyle(document.querySelector('#combat .ink'), '::before').content.includes('Encre') || document.querySelector('#combat .ink').dataset.label === 'Encre' && !!document.querySelector('#combat .b-draw small')), 'l’Encre et les piles sont nommées');

    // la carte levée ne recouvre pas la zone du joueur, et l'invite est dans un cadre lisible
    await (await page.$$('#combat .hand .card'))[0].click();
    await page.waitForTimeout(600);
    const lift = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const hs = getComputedStyle(document.querySelector('#combat .drop-hint'));
      return {
        gap: r(document.querySelector('#combat .hand .card.selected')).top - r(document.querySelector('#combat .player-zone')).bottom,
        framed: hs.borderTopWidth !== '0px' && hs.backgroundColor !== 'rgba(0, 0, 0, 0)',
        shown: hs.opacity === '1',
      };
    });
    check(lift.gap >= -2, 'la carte levée ne recouvre pas la zone du joueur', lift);
    check(lift.framed && lift.shown, 'l’invite « Touche encore pour jouer » est dans un cadre', lift);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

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
    // audit 9.2 : libellés pour lecteur d'écran, éléments atteignables au clavier
    const a11y = await page.evaluate(() => ({
      card: document.querySelector('#combat .hand .card').getAttribute('aria-label') || '',
      role: document.querySelector('#combat .hand .card').getAttribute('role'),
      tab: document.querySelector('#combat .hand .card').tabIndex,
      foe: document.querySelector('#combat .foe .window').getAttribute('aria-label') || '',
    }));
    check(/Encre/.test(a11y.card) && a11y.role === 'button' && a11y.tab === 0 && /PV sur/.test(a11y.foe), 'lecteur d’écran : cartes et ennemis ont un libellé, les cartes sont atteignables au clavier', a11y);

    await page.click('#combat .end-turn', { force: true });
    await page.waitForTimeout(4000);
    const turn = await page.evaluate(() => G.UI.shared.C.combat.turn);
    check(turn >= 2 || (await page.evaluate(() => G.UI.shared.C.combat.over)), 'la fin de tour passe au tour suivant', turn);
    // tour 1 fini sans rien dépenser : 2 gouttes d'Encre dormante, la rosace s'éveille au tour 2
    const ros = await page.evaluate(() => {
      const c = G.UI.shared.C.combat;
      const log = G.UI.shared.C.log.map((r) => r.text || '');
      return { over: c.over, awake: c.awake, prism: c.prism.slice(), dep: log.some((t) => /Encre dormante/.test(t)), wake: log.some((t) => /rosace s’éveille/.test(t)), pip: !!document.querySelector('#combat .prism.awake') };
    });
    check(ros.over || (ros.dep && ros.wake && ros.awake === 'ink' && ros.prism.includes('pow') && ros.pip), 'l’Encre non dépensée éveille la rosace au tour suivant', ros);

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
      // fin du tour au clavier (audit 2.4) : E, et un second appui s'il reste une carte jouable
      const t0 = await page.evaluate(() => G.UI.C.combat.turn);
      await page.keyboard.press('e');
      await page.waitForTimeout(300);
      const armed = await page.evaluate(() => ({ turn: G.UI.C.combat.turn, busy: G.UI.C.busy, arm: !!document.querySelector('#combat .end-turn.arm') }));
      if (id === 'veuveCire') check(armed.turn === t0 && !armed.busy && armed.arm, 'E avec une carte jouable : un second appui est demandé', armed);
      await page.keyboard.press('e');
      await page.waitForTimeout(3500);
      const st = await page.evaluate(() => ({ p2: G.UI.C.combat.enemies[0].phase2, hp: G.Run.run.hp }));
      check(st.p2 === true && st.hp > 0, `gardien ${name} : seconde phase et tour ennemi`, st);
    }

    // mutateurs : la liste s'ouvre, un seul se choisit, et le résumé du départ le reflète
    await page.evaluate(() => {
      G.Run.meta.ach = Object.assign({}, G.Run.meta.ach, { victoire: 1 });
      G.UI.shared.openPacts();
    });
    await page.waitForSelector('#pick .mut', { timeout: 5000 });
    const muts = await page.evaluate(() => document.querySelectorAll('#pick .mut').length);
    await page.click('#pick .mut:not([disabled])');
    const picked = await page.evaluate(() => ({ mut: G.UI.shared.selMut, label: G.UI.shared.pactLabel() }));
    check(muts === Object.keys(await page.evaluate(() => G.MUTATORS)).length && !!picked.mut && /%/.test(picked.label), 'le choix d’un mutateur s’affiche et se retient', picked);
    await page.evaluate(() => { G.UI.shared.selMut = null; document.querySelector('#pick').classList.remove('show'); });

    // dernier gardien : on peut poursuivre (boucle) ou, rosace complète, entrer dans la fissure
    const killBoss = () => page.evaluate(() => {
      const c = G.UI.C.combat;
      c.enemies.forEach((e) => (e.hp = 1));
      c.hit(c.enemies[0], 99999, true);
      c.hit(c.enemies[0], 99999, true);
      c.won = true;
      G.UI.shared.onCombatWon();
    });
    await page.evaluate(() => {
      G.Run.run.cycle = 0;
      G.Run.run.act = 3;
      G.Run.run.vitraux = [];
      G.UI.shared.startCombat('eveque', 'boss');
    });
    await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
    await killBoss();
    await page.waitForSelector('#en-go', { timeout: 8000 });
    check((await page.$('#en-secret')) === null, 'le gardien caché reste invisible tant que la rosace est incomplète');
    await page.click('#en-go');
    await page.waitForSelector('#b-noboss', { timeout: 8000 });
    await page.click('#b-noboss');
    await page.waitForTimeout(600);
    await page.evaluate(() => document.querySelector('#b-skip').click());
    await page.waitForTimeout(1500);
    const loop = await page.evaluate(() => ({ cycle: G.Run.run.cycle, act: G.Run.run.act, where: G.UI.shared.whereText() }));
    check(loop.cycle === 1 && loop.act === 1 && /Boucle 2/.test(loop.where), 'après le dernier gardien, la boucle recommence à l’acte I', loop);
    await page.evaluate(() => {
      G.Run.run.cycle = 0;
      G.Run.run.act = 3;
      G.Run.run.vitraux = Object.keys(G.VITRAUX).slice(0, 3).map((id) => ({ id, lvl: 1, on: true }));
      G.UI.shared.go('combat', () => G.UI.shared.startCombat('eveque', 'boss'));
    });
    await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
    await killBoss();
    await page.waitForSelector('#en-secret', { timeout: 8000 });
    await page.click('#en-secret');
    await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
    await page.waitForTimeout(1500);
    check((await page.evaluate(() => G.UI.C.combat.enemies[0].id)) === 'verrierPremier', 'la fissure mène au Verrier premier');
    await killBoss();
    await page.waitForSelector('#end h2', { timeout: 10000 });
    check(/première rosace/.test(await page.textContent('#end h2')), 'le Verrier premier vaincu : la vraie fin');

    // premier combat guidé : l'aide apparaît, attend le geste, et se retire
    await page.evaluate(() => {
      G.UI.settings.tuto = { doors: true, map: true };
      G.Run.newRun('chevalier', 0, []);
      G.UI.shared.go('combat', () => G.UI.shared.startCombat('goule', 'combat'));
    });
    await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
    await page.waitForSelector('#guide.show', { timeout: 6000 });
    const g1 = await page.evaluate(() => ({ ring: !!document.querySelector('#guide .guide-ring'), hand: G.UI.C.combat.hand.map((k) => G.CARDS[k.id].type) }));
    check(g1.ring && g1.hand.includes('atk') && g1.hand.includes('skl'), 'premier combat : main utile et consigne sur une carte', g1);
    await page.click('#guide .guide-skip');
    check(!(await page.evaluate(() => document.querySelector('#guide').classList.contains('show'))), 'le guide se ferme sur « Passer »');
    // la consigne d'Armure ne contredit jamais l'écran : la Gargouille ouvre d'ordinaire sur « Se pétrifier »,
    // le combat guidé lui fait annoncer une attaque ; et sans Encre, l'étape d'Armure disparaît
    await page.evaluate(() => {
      G.UI.settings.tuto = { doors: true, map: true };
      G.Run.newRun('chevalier', 0, []);
      G.UI.shared.go('combat', () => G.UI.shared.startCombat('gargouille', 'combat'));
    });
    await page.waitForSelector('#guide.show .guide-bubble[data-step="attack"]', { timeout: 8000 });
    await page.evaluate(() => {
      const c = G.UI.C.combat;
      const k = c.hand.find((x) => G.CARDS[x.id].type === 'atk' && c.canPlay(x));
      G.UI.shared.tryPlay(k, G.UI.shared.handEls.get(k.uid));
    });
    await page.waitForSelector('#guide.show .guide-bubble[data-step="block"]', { timeout: 8000 }).catch(() => null);
    const g2 = await page.evaluate(() => {
      const c = G.UI.C.combat;
      const b = document.querySelector('#guide.show .guide-bubble');
      return { step: b && b.dataset.step, atk: c.alive().some((e) => (c.intentInfo(e) || { kinds: [] }).kinds.includes('atk')), ink: c.ink };
    });
    check(g2.step === 'block' && g2.atk && g2.ink > 0, 'combat guidé : la consigne d’Armure arrive face à une attaque annoncée', g2);
    await page.evaluate(() => {
      G.UI.C.combat.ink = 0;
      G.UI.refresh();
    });
    await page.waitForTimeout(1000);
    const g3 = await page.evaluate(() => {
      const b = document.querySelector('#guide.show .guide-bubble');
      return b ? b.dataset.step : null;
    });
    check(g3 !== 'block', 'combat guidé : plus d’Encre, plus de consigne d’Armure', g3);
    await page.evaluate(() => document.querySelector('#guide .guide-skip') && document.querySelector('#guide .guide-skip').click());
    // fin de tour automatique : plus de carte jouable → le tour se termine seul ; réglage coupé → il reste ouvert
    for (const auto of [true, false]) {
      await page.evaluate((a) => {
        G.UI.settings.autoEnd = a;
        G.Run.newRun('chevalier', 0, []);
        G.UI.shared.go('combat', () => G.UI.shared.startCombat('goule', 'combat'));
      }, auto);
      await page.waitForSelector('#combat .hand .card', { timeout: 10000 });
      await page.waitForTimeout(1200);
      const t0 = await page.evaluate(() => G.UI.C.combat.turn);
      for (let i = 0; i < 12; i++) {
        const more = await page.evaluate(() => {
          const c = G.UI.C.combat;
          const k = c.hand.find((x) => c.canPlay(x));
          if (!k || G.UI.C.busy) return !!k;
          G.UI.shared.tryPlay(k, G.UI.shared.handEls.get(k.uid));
          return true;
        });
        if (!more) break;
        await page.waitForTimeout(600);
      }
      await page.waitForTimeout(3500);
      const t1 = await page.evaluate(() => G.UI.C.combat.turn);
      check(auto ? t1 > t0 : t1 === t0, auto ? 'plus de carte jouable : le tour se termine seul' : 'fin de tour automatique coupée : le tour reste ouvert', { t0, t1 });
    }
    await page.evaluate(() => (G.UI.settings.autoEnd = true));
    // grands textes (audit 2.2) : cartes plus grandes, et la main tient toujours à l'écran
    const big = await page.evaluate(async () => {
      const cw = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw'));
      const before = cw();
      G.UI.settings.bigText = true;
      G.UI.shared.applyLook();
      await new Promise((r) => setTimeout(r, 700));
      const after = cw();
      const inside = [...document.querySelectorAll('#combat .hand .card')].every((c) => {
        const r = c.getBoundingClientRect();
        return r.left >= -1 && r.right <= innerWidth + 1;
      });
      G.UI.settings.bigText = false;
      G.UI.shared.applyLook();
      return { before, after, inside };
    });
    check(big.after > big.before && big.inside, 'grands textes : cartes plus grandes, la main tient à l’écran', big);
    // collection : verrière des gardiens et journal
    await page.evaluate(() => G.UI.shared.openHome('collection'));
    await page.waitForSelector('.hub-heroes button[data-c="journal"]', { timeout: 5000 });
    await page.evaluate(() => document.querySelector('.hub-heroes button[data-c="journal"]').click());
    await page.waitForSelector('.journal .jr', { timeout: 5000 });
    check((await page.evaluate(() => [document.querySelectorAll('.glass-wall .gw').length, document.querySelectorAll('.journal .jr').length])).join() === '10,' + (await page.evaluate(() => G.JOURNAL.length)), 'le journal et la Verrière des gardiens s’affichent');

    await page.evaluate(() => G.UI.shared.openHome && G.UI.shared.openHome('stats'));
    await page.waitForSelector('#st-copy', { timeout: 5000 });
    await page.click('#st-copy');
    await page.waitForTimeout(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    check(/Grimoire de Vitrail/.test(clip), 'copier les statistiques remplit le presse-papiers', clip);

    // son : le contexte s'est éveillé au premier geste, chaque écran a son thème, et « Coupé » s'enregistre
    const snd = await page.evaluate(() => {
      const r = { state: G.Audio.state(), title: G.Audio.playing() };
      G.Run.run = G.Run.run || G.Run.newRun('chevalier', 0, []);
      G.Run.run.act = 2;
      G.UI.shared.startCombat('mereVerriere', 'boss');
      r.boss = G.Audio.playing();
      G.UI.shared.startCombat('goule', 'elite');
      r.elite = G.Audio.playing();
      return r;
    });
    check(snd.state === 'running' && snd.title === 'title' && snd.boss === 'boss:mereVerriere' && snd.elite === 'act2e', 'le son s’éveille et chaque combat a son thème', snd);
    await page.evaluate(() => G.UI.shared.openSound());
    await page.waitForSelector('#snd-ok', { timeout: 3000 });
    await page.click('#menu .seg[data-key="music"] button[data-v="0"]');
    await page.waitForTimeout(200);
    const muted = await page.evaluate(() => ({ playing: G.Audio.playing(), saved: JSON.parse(localStorage.getItem('grimoire-vitrail.settings')).music }));
    check(muted.playing === null && muted.saved === 0, 'couper la musique l’arrête et s’enregistre', muted);
    await page.click('#snd-ok');

    // éditions (audit 10.2) : le jeu complet enchaîne l'acte II ; l'essai s'arrête après l'acte I sur son écran de fin,
    // « Terminer l'ascension » compte la partie, et le bilan anonyme n'est noté qu'avec l'accord du joueur (10.3)
    await page.evaluate(() => {
      G.Run.newRun('chevalier', 0, []);
      G.UI.shared.nextAct();
    });
    await page.waitForTimeout(1500); // la transition vers la carte de l'acte II se termine
    const full = await page.evaluate(() => G.Run.run.act);
    check(full === 2, 'jeu complet : après le gardien de l’acte I, l’acte II', full);
    const trial = await ctx.newPage();
    trial.on('pageerror', (e) => errors.push(e.message));
    await trial.goto(base + '?edition=essai');
    await trial.waitForFunction(() => window.G && G.UI && G.UI.shared && G.UI.shared.nextAct && document.querySelector('#title.show'), null, { timeout: 10000 });
    await trial.evaluate(() => G.UI.shared.openData());
    await trial.waitForSelector('#dt-seg', { timeout: 3000 });
    await trial.click('#dt-seg button[data-v="1"]');
    await trial.waitForTimeout(200);
    const consent = await trial.evaluate(() => JSON.parse(localStorage.getItem('grimoire-vitrail.settings')).telemetry);
    await trial.click('#dt-ok');
    check(consent === true, 'bilans anonymes : l’accord du joueur s’enregistre', consent);
    await trial.evaluate(() => {
      G.Platform.clearReports();
      G.Run.newRun('chevalier', 0, []);
      G.UI.shared.nextAct();
    });
    await trial.waitForSelector('#b-trial-end', { timeout: 5000 });
    await trial.waitForTimeout(400);
    const tr = await trial.evaluate(() => ({ title: document.querySelector('#end h2').textContent, act: G.Run.run.act, resume: G.Run.run.resume && G.Run.run.resume.screen, buy: !!document.querySelector('#b-buy') }));
    check(tr.title === 'Fin de l’essai' && tr.act === 1 && tr.resume === 'trial' && !tr.buy, 'essai : après l’acte I, l’écran de fin d’essai remplace l’acte II (sans boutique, pas de bouton d’achat)', tr);
    await trial.click('#b-trial-end');
    await trial.waitForSelector('#b-again', { timeout: 5000 });
    const te = await trial.evaluate(() => ({ title: document.querySelector('#end h2').textContent, run: !!G.Run.run, reports: G.Platform.reports().map((r) => r.outcome) }));
    check(te.title === 'Fin de l’essai' && !te.run && te.reports.join() === 'trial', 'essai : « Terminer l’ascension » compte la partie et note un bilan', te);
    await trial.evaluate(() => {
      G.UI.settings.telemetry = false;
      G.UI.shared.saveSettings();
      G.Platform.clearReports();
    });
    await trial.close();

    // accessibilité (second audit 9.3) : axe-core sur les écrans principaux et le paquet, aucune violation
    {
      let axePath = null;
      try {
        axePath = require.resolve('axe-core/axe.min.js');
      } catch (e) {
        check(!process.env.CI, 'axe-core est installé (npm i --no-save axe-core)');
      }
      if (axePath) {
        const ac = await browser.newContext({ ...playwright.devices['iPhone 14'], locale: 'fr-FR' });
        const ap = await ac.newPage();
        ap.on('pageerror', (e) => errors.push(e.message));
        await ap.addInitScript(() => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: '9.9.9', tuto: { doors: true, combat: true, groups: true, glass: true, map: true, vitrail: true } })));
        await ap.goto(base);
        await ap.waitForFunction(() => window.G && G.UI && G.UI.shared && document.querySelector('#title.show'), null, { timeout: 10000 });
        await ap.addScriptTag({ path: axePath });
        const steps = {
          titre: null,
          carte: () => {
            G.Run.newRun('chevalier', 0, []);
            G.UI.shared.go('map', G.UI.shared.renderMap);
          },
          combat: () => G.UI.shared.go('combat', () => G.UI.shared.startCombat([{ id: 'goule' }, { id: 'goule' }], 'combat')),
          récompense: () => {
            G.UI.shared.C.type = 'combat';
            G.UI.shared.go('reward', () => G.UI.shared.renderReward({ gold: 18, potion: Object.keys(G.POTIONS)[0], cards: G.Run.cardChoices(3, 0), upgraded: [false, false, false], vitraux: Object.keys(G.VITRAUX).slice(0, 2) }));
          },
          marchand: () => G.UI.shared.go('shop', () => G.UI.shared.renderShop(true)),
          événement: () => G.UI.shared.go('event', () => G.UI.shared.renderEvent(G.Run.nextEvent())),
        };
        const found = [];
        for (const [name, fn] of Object.entries(steps)) {
          if (fn) await ap.evaluate(fn);
          await ap.waitForTimeout(fn ? 1800 : 300);
          const v = await ap.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map((x) => `${x.id} (${x.nodes.length}) ${x.nodes[0].target.join(' ')}`));
          for (const x of v) found.push(`${name} : ${x}`);
        }
        check(found.length === 0, 'accessibilité : axe-core ne trouve aucune violation sur le titre, la carte, le combat, la récompense, le marchand et un événement', found);
        await ac.close();
      }
    }

    // combat guidé et rosace (second audit 1.1) : garder l'Encre au tour 1, l'Éclat au tour 2
    {
      const gc = await browser.newContext({ ...playwright.devices['iPhone 14'], locale: 'fr-FR' });
      const gp = await gc.newPage();
      gp.on('pageerror', (e) => errors.push(e.message));
      await gp.addInitScript(() => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: '9.9.9', tuto: { doors: true, map: true } })));
      await gp.goto(base);
      await gp.waitForFunction(() => window.G && G.UI && G.UI.shared && document.querySelector('#title.show'), null, { timeout: 10000 });
      await gp.evaluate(() => {
        G.Run.newRun('chevalier', 0, []);
        G.UI.shared.go('combat', () => G.UI.shared.startCombat('goule', 'combat'));
      });
      await gp.waitForSelector('#guide.show .guide-bubble', { timeout: 8000 });
      const step = async () => {
        await gp.waitForTimeout(900);
        return gp.evaluate(() => (document.querySelector('#guide.show .guide-bubble') || { dataset: {} }).dataset.step || '-');
      };
      const playType = async (type, armor) => {
        const uid = await gp.evaluate(([t, a]) => {
          const c = G.UI.C.combat;
          const k = c.hand.filter((x) => G.CARDS[x.id].type === t && (!a || G.cardVals(x).b > 0) && c.canPlay(x)).sort((x, y) => G.cardCost(x) - G.cardCost(y))[0];
          return k && k.uid;
        }, [type, armor]);
        if (!uid) return;
        for (let i = 0; i < 2; i++) {
          await gp.click(`#combat .hand .card[data-uid="${uid}"]`, { force: true });
          await gp.waitForTimeout(i ? 900 : 350);
        }
      };
      const seen = [await step()];
      await playType('atk');
      seen.push(await step());
      await playType('skl', true);
      seen.push(await step());
      await gp.click('#combat .end-turn', { force: true });
      await gp.waitForFunction(() => G.UI.C.combat.turn === 2 && !G.UI.C.busy, null, { timeout: 10000 });
      seen.push(await step());
      await playType('atk');
      await playType('skl');
      const pick = await gp.$('.eclat-pick button');
      if (pick) await pick.click();
      seen.push(await step());
      check(seen.join(' ') === 'attack block keep eclat doneEclat', 'combat guidé : attaquer, se protéger, garder l’Encre, puis l’Éclat au tour suivant', seen);
      await gc.close();
    }

    // récompense sur petit téléphone (second audit 2.1) : avec or, fiole, relique et vitraux à la fois,
    // les cartes à choisir restent entières au-dessus des boutons
    for (const [w, h] of [[390, 664], [320, 568]]) {
      const small = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
      const sp = await small.newPage();
      sp.on('pageerror', (e) => errors.push(e.message));
      await sp.addInitScript(() => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: '9.9.9', tuto: { doors: true, combat: true, groups: true, glass: true, map: true, vitrail: true } })));
      await sp.goto(base);
      await sp.waitForFunction(() => window.G && G.UI && G.UI.shared && document.querySelector('#title.show'), null, { timeout: 10000 });
      const rv = await sp.evaluate(async () => {
        const S = G.UI.shared;
        const R = G.Run;
        R.newRun('chevalier', 0, []);
        S.C.type = 'combat';
        const rw = { gold: 18, cards: R.cardChoices(3, 0), upgraded: [false, true, false], potion: Object.keys(G.POTIONS)[0], relic: R.randomRelic(), vitraux: Object.keys(G.VITRAUX).slice(0, 3) };
        S.go('reward', () => S.renderReward(rw));
        await new Promise((r) => setTimeout(r, 1500));
        const sc = document.querySelector('#reward .scroll').getBoundingClientRect();
        const floor = Math.min(sc.bottom, document.querySelector('#reward .actions').getBoundingClientRect().top);
        const cs = [...document.querySelectorAll('#reward .card-row .card')].map((c) => c.getBoundingClientRect());
        return { n: cs.length, whole: cs.every((c) => c.top >= sc.top - 1 && c.bottom <= floor + 1 && c.left >= -1 && c.right <= innerWidth + 1), pills: document.querySelectorAll('#reward .loot-pill').length };
      });
      check(rv.n === 3 && rv.whole && rv.pills === 3, `récompense en ${w}×${h} : les trois cartes sont entières au-dessus des boutons, le butin tient en pastilles`, rv);
      if (w === 390) {
        // second audit 1.2 : un succès obtenu sur un écran de choix attend la carte pour s'afficher
        const held = await sp.evaluate(async () => {
          const pause = (ms) => new Promise((r) => setTimeout(r, ms));
          G.UI.banner('<div class="ap-t">Essai</div>');
          await pause(7000); // au-delà des 6 s où un bandeau attend une place libre : seule la mise en attente le retient
          const onReward = document.querySelector('#ach-pop').classList.contains('show');
          G.UI.shared.go('map', G.UI.shared.renderMap);
          // sur la carte, le bandeau cherche une place libre (au plus 6 s après le succès, comme ailleurs)
          let onMap = false;
          for (let i = 0; i < 20 && !onMap; i++) {
            await pause(500);
            onMap = document.querySelector('#ach-pop').classList.contains('show');
          }
          return { onReward, onMap };
        });
        check(!held.onReward && held.onMap, 'un succès attend la fin de l’écran de choix et s’affiche sur la carte', held);
      }
      await small.close();
    }

    // récompense et marchand sur ordinateur (second audit 2.3) : cartes à gauche, reliques et vitraux à droite,
    // la récompense tient sans défiler, toute la marchandise du marchand se voit d'un coup (le service peut demander de défiler)
    {
      const wide = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR' });
      const wp = await wide.newPage();
      wp.on('pageerror', (e) => errors.push(e.message));
      await wp.addInitScript(() => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: '9.9.9', tuto: { doors: true, combat: true, groups: true, glass: true, map: true, vitrail: true } })));
      await wp.goto(base);
      await wp.waitForFunction(() => window.G && G.UI && G.UI.shared && document.querySelector('#title.show'), null, { timeout: 10000 });
      const lay = await wp.evaluate(async () => {
        const S = G.UI.shared;
        const R = G.Run;
        const pause = (ms) => new Promise((r) => setTimeout(r, ms));
        const box = (el) => el.getBoundingClientRect();
        const fits = (id) => {
          const sc = document.querySelector(`#${id} .scroll`);
          const floor = box(document.querySelector(`#${id} .actions`)).top;
          return sc.scrollHeight <= sc.clientHeight + 1 && box(sc).bottom <= floor + 1;
        };
        R.newRun('chevalier', 0, []);
        S.C.type = 'combat';
        const rw = { gold: 18, cards: R.cardChoices(3, 0), upgraded: [false, true, false], potion: Object.keys(G.POTIONS)[0], relic: R.randomRelic(), vitraux: Object.keys(G.VITRAUX).slice(0, 3) };
        S.go('reward', () => S.renderReward(rw));
        await pause(1500);
        const cs = [...document.querySelectorAll('#reward .card-row .card')].map(box);
        const ra = box(document.querySelector('#reward .col-a'));
        const rb = box(document.querySelector('#reward .col-b'));
        const reward = { oneRow: cs.length === 3 && cs.every((c) => Math.abs(c.top - cs[0].top) < 2), side: rb.left >= ra.right, fits: fits('reward') };
        S.go('shop', () => S.renderShop(true));
        await pause(1500);
        const sa = box(document.querySelector('#shop .col-a'));
        const sb = box(document.querySelector('#shop .col-b'));
        const view = box(document.querySelector('#shop .scroll')).bottom;
        const shop = { side: sb.left >= sa.right && sb.top < sa.bottom, wares: sa.bottom <= view + 1 && sb.bottom <= view + 1 };
        return { reward, shop };
      });
      check(lay.reward.oneRow && lay.reward.side && lay.reward.fits, 'récompense en 1280×800 : trois cartes sur une ligne, vitraux à droite, rien à faire défiler', lay.reward);
      check(lay.shop.side && lay.shop.wares, 'marchand en 1280×800 : cartes à gauche, reliques, vitraux et fioles à droite, toute la marchandise visible sans défiler', lay.shop);
      await wide.close();
    }

    // ordinateur (audit 2.3) : consignes « Clique », bulle du guide à côté de l'ennemi, main de 7 cartes côte à côte,
    // clic droit sur une carte = lecture en grand
    const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' });
    const dp = await desk.newPage();
    dp.on('pageerror', (e) => errors.push(e.message));
    await dp.addInitScript(() => localStorage.setItem('grimoire-vitrail.settings', JSON.stringify({ intro: true, fast: true, seen: '9.9.9', tuto: { doors: true, map: true, glass: true } })));
    await dp.goto(base);
    await dp.waitForFunction(() => window.G && G.UI && G.UI.shared && document.querySelector('#title.show'), null, { timeout: 10000 });
    await dp.evaluate(() => {
      G.Run.meta.guardians = 1;
      G.Run.newRun('chevalier', 0, []);
      G.UI.shared.go('combat', () => G.UI.shared.startCombat('goule', 'combat'));
    });
    await dp.waitForSelector('#guide.show .guide-bubble', { timeout: 8000 });
    await dp.waitForTimeout(400);
    const dg = await dp.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const b = box(document.querySelector('#guide .guide-bubble'));
      const hit = [...document.querySelectorAll('#combat .foe .window, #combat .foe .intent')].some((el) => {
        const q = box(el);
        return b.left < q.right && b.right > q.left && b.top < q.bottom && b.bottom > q.top;
      });
      return { text: document.querySelector('#guide .guide-txt').textContent, hit };
    });
    check(/^Clique sur une Attaque/.test(dg.text) && !dg.hit, 'ordinateur : le guide dit « Clique » et sa bulle ne cache pas l’ennemi', dg);
    await dp.evaluate(() => document.querySelector('#guide .guide-skip').click());
    const dh = await dp.evaluate(async () => {
      const S = G.UI.shared;
      const c = S.C.combat;
      while (c.hand.length < 7) c.hand.push(G.newCard(c.hand[c.hand.length % 3].id));
      S.renderCombat();
      await new Promise((r) => setTimeout(r, 800));
      const rs = c.hand.map((k) => S.handEls.get(k.uid).getBoundingClientRect()).sort((a, b) => a.left - b.left);
      // cartes à peine inclinées : on tolère quelques pixels de recouvrement dus à la rotation
      const overlap = Math.max(...rs.slice(1).map((q, i) => rs[i].right - q.left));
      return { n: rs.length, overlap: Math.round(overlap), inside: rs.every((q) => q.left >= 0 && q.right <= innerWidth) };
    });
    check(dh.n === 7 && dh.overlap <= 8 && dh.inside, 'ordinateur : une main de 7 cartes s’étale sans chevauchement', dh);
    const uid = await dp.evaluate(() => G.UI.C.combat.hand[0].uid);
    await dp.click(`#combat .hand .card[data-uid="${uid}"]`, { button: 'right' });
    await dp.waitForTimeout(500);
    check(await dp.evaluate(() => !!document.querySelector('#cardview.show')), 'ordinateur : le clic droit affiche la carte en grand');
    // retours calés sur l'importance du coup (audit 3.3) : un coup lourd fige le vitrail un instant, puis il tremble fort
    const heavy = await dp.evaluate(async () => {
      document.querySelector('#cardview').classList.remove('show');
      const c = G.UI.C.combat;
      const e = c.enemies[0];
      const w = document.querySelector(`#combat .foe[data-uid="${e.uid}"] .window`);
      const pause = (ms) => new Promise((r) => setTimeout(r, ms));
      G.UI.C.fxDelay = 0;
      e.block = 0;
      c.hit(e, 16, true);
      await pause(30);
      const stop = w.classList.contains('stop');
      await pause(160);
      const after = w.classList.contains('hit-2') && !w.classList.contains('stop');
      G.UI.C.fxDelay = 0;
      c.hit(e, 3, true);
      await pause(30);
      const light = w.classList.contains('hit-0') && !w.classList.contains('stop');
      return { stop, after, light };
    });
    check(heavy.stop && heavy.after && heavy.light, 'coup lourd : pause d’impact puis forte secousse ; coup léger : petite secousse sans pause', heavy);
    await desk.close();
  } catch (e) {
    check(false, 'parcours interrompu : ' + e.message);
  }
  check(errors.length === 0, 'aucune erreur de script', errors);

  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} vérification(s) en échec` : '\nParcours d’interface : tout est bon.');
  process.exit(failed ? 1 : 0);
})();
