#!/usr/bin/env node
/* Vérifie que les sauvegardes survivent aux mises à jour : migration des anciennes versions,
 * copie de secours, contenu disparu, code de transfert et fusion de progressions.
 * Usage : node tools/test-saves.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function boot(store) {
  const window = {};
  const ctx = {
    window, Math, JSON, console, Date, Object, btoa, atob, escape, unescape, navigator: {},
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => (store[k] = String(v)),
      removeItem: (k) => delete store[k],
    },
  };
  vm.createContext(ctx);
  for (const f of ['data.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'data-events.js', 'engine.js', 'meta.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
  window.G.UI = { toast() {} };
  return window.G;
}

let fails = 0;
const ok = (name, cond, info) => {
  if (!cond) fails++;
  console.log(`${cond ? '✓' : '✗'} ${name}${info ? '  — ' + info : ''}`);
};
const RUN = 'grimoire-vitrail.run.v1';
const META = 'grimoire-vitrail.meta.v1';

// 1. sauvegarde de la version 1.0 (carte à embranchements, sans fioles ni palier)
{
  const old = {
    hero: 'chevalier', hp: 52, maxHp: 80, gold: 120, act: 2,
    deck: [{ id: 'taille', up: false, uid: 'a1' }, { id: 'egide', up: true, uid: 'a2' }, { id: 'carteDisparue', uid: 'a3' }],
    relics: ['ecuSaphir', 'reliqueDisparue'], map: { act: 2, rows: [] }, pos: { row: 2, lane: 1 }, floor: 7,
    stats: { kills: 6 }, seenEvents: ['pacte'],
  };
  const store = { [RUN]: JSON.stringify(old), [META]: JSON.stringify({ wins: 1, runs: 4 }) };
  const G = boot(store);
  G.Run.loadMeta();
  const okLoad = G.Run.load();
  const r = G.Run.run;
  ok('une sauvegarde 1.0 se charge', okLoad && r.hero === 'chevalier' && r.hp === 52 && r.gold === 120);
  ok('… au bon étage, avec des portes neuves', r.step === 3 && Array.isArray(r.doors) && r.doors.length > 0, `étage ${r.step}`);
  ok('… sans la carte ni la relique disparues', r.deck.length === 2 && !r.relics.includes('reliqueDisparue'));
  ok('… et gagne les nouveaux champs', Array.isArray(r.potions) && r.palier === 0);
  ok('les acquis : une victoire ancienne éveille les héros', G.Run.meta.guardians >= 3 && G.Run.heroUnlocked('saigneur'));
}

// 2. sauvegarde abîmée : on se rabat sur la copie de secours, rien n'est effacé
{
  const store = {};
  const G = boot(store);
  G.Run.loadMeta();
  G.Run.newRun('chevalier');
  const gold = G.Run.run.gold;
  store[RUN] = '{"hero":"chev'; // écriture interrompue
  const G2 = boot(store);
  G2.Run.loadMeta();
  ok('sauvegarde abîmée : la copie de secours prend le relais', G2.Run.load() && G2.Run.run.gold === gold);
  ok('la sauvegarde abîmée n’a pas été effacée', store[RUN] === '{"hero":"chev');
}

// 3. reprise de combat dont l'ennemi n'existe plus : on garde la partie, on oublie le combat
{
  const store = {};
  const G = boot(store);
  G.Run.loadMeta();
  G.Run.newRun('chevalier');
  G.Run.run.resume = { screen: 'combat', snap: { enemyId: 'ennemiDisparu', hand: [], pile: [], discard: [] } };
  G.Run.save();
  const G2 = boot(store);
  G2.Run.loadMeta();
  ok('un combat impossible à reprendre est oublié, la partie reste', G2.Run.load() && G2.Run.run.resume === null);
}

// 4. code de transfert : aller-retour vers un autre appareil
{
  const a = {};
  const G = boot(a);
  G.Run.loadMeta();
  G.Run.meta.guardians = 2;
  G.Run.meta.palier = { chevalier: 2 };
  G.Run.saveMeta();
  G.Run.newRun('sorciere');
  G.Run.run.gold = 333;
  G.Run.save();
  const code = G.Run.exportCode();
  const b = {};
  const H = boot(b);
  H.Run.loadMeta();
  const err = H.Run.importCode(code);
  H.Run.loadMeta();
  ok('code de transfert : importé sans erreur', err === null, err || `${code.length} caractères`);
  ok('… la progression suit', H.Run.meta.guardians === 2 && H.Run.meta.palier.chevalier === 2);
  ok('… et la partie en cours aussi', H.Run.load() && H.Run.run.hero === 'sorciere' && H.Run.run.gold === 333);
  ok('un code tronqué est refusé proprement', typeof H.Run.importCode(code.slice(0, code.length - 20)) === 'string');
}

// 5. fusion : on garde le meilleur des deux côtés
{
  const G = boot({});
  G.Run.loadMeta();
  G.Run.meta.palier = { chevalier: 1, sorciere: 3 };
  G.Run.meta.wins = 4;
  G.Run.applyRemote({ wins: 2, guardians: 9, palier: { chevalier: 4 } }, null);
  const m = G.Run.meta;
  ok('fusion des acquis : le meilleur de chaque côté', m.wins === 4 && m.guardians === 12 && m.palier.chevalier === 4 && m.palier.sorciere === 3, JSON.stringify(m.palier));
}

// 6. un code piégé ne peut rien injecter dans ce qui s'affiche
{
  const evil = '<img src=x onerror=alert(1)>';
  const G = boot({});
  G.Run.loadMeta();
  const data = {
    v: 2,
    meta: {
      wins: evil, ach: { premier: 1700000000000, [evil]: 1 },
      seen: { c: { [evil]: 1, taille: 1 } },
      heroes: { chevalier: { xp: evil, alloc: [evil, 'ch_a1', 'ch_a1'] }, [evil]: { xp: 5 } },
      stats: {
        runs: 3, cards: { [evil]: 4, taille: 2 }, killers: { [evil]: 1 },
        history: [{ date: 5, hero: evil, palier: 0 }, { date: 7, hero: 'chevalier', palier: evil, act: evil, floor: evil, won: 1, killer: evil, pacts: [evil, 'fer'], xp: evil }],
      },
    },
    run: { hero: 'chevalier', hp: evil, maxHp: 80, gold: evil, act: 1, step: 0, floor: evil, deck: [{ id: 'taille', uid: 'u1' }], history: [evil, 'combat'], unlocks: [evil], stats: { kills: evil }, resume: { screen: 'event', id: 'pacte', result: { x: 1 } } },
  };
  const json = JSON.stringify(data);
  let sum = 0;
  for (let i = 0; i < json.length; i++) sum = (sum * 31 + json.charCodeAt(i)) >>> 0;
  const err = G.Run.importCode('GV2-' + sum.toString(36) + '-' + Buffer.from(json, 'utf8').toString('base64'));
  const dump = JSON.stringify([G.Run.meta, G.Run.snapshotAll().run]);
  ok('import piégé : accepté sans erreur', err === null, err || '');
  ok('… aucun texte étranger ne subsiste', !dump.includes('<img'), dump.includes('<img') ? 'HTML présent !' : '');
  ok('… mais les valeurs légitimes sont gardées', G.Run.meta.ach.premier === 1700000000000 && G.Run.meta.seen.c.taille === 1 && G.Run.meta.stats.cards.taille === 2);
  const clean = G.Meta.sanitize({ heroes: data.meta.heroes });
  ok('… compétences : seules les vraies, une fois chacune', JSON.stringify(clean.heroes) === '{"chevalier":{"xp":0,"alloc":["ch_a1"]}}', JSON.stringify(clean.heroes));
  const run = G.Run.snapshotAll().run;
  ok('… la partie importée est numérique et valide', typeof run.gold === 'number' && typeof run.hp === 'number' && run.history.join() === 'combat' && !run.resume, JSON.stringify([run.hp, run.gold, run.history]));
}

// 7. version 2 : les pouvoirs du paquet deviennent des vitraux, la carte est tracée, rien d'invalide ne passe
{
  const old = {
    hero: 'sorciere', hp: 40, maxHp: 70, gold: 90, act: 2, step: 2, floor: 8,
    deck: [{ id: 'taille', uid: 'a1' }, { id: 'brasier', up: true, uid: 'a2' }, { id: 'pageArdente', uid: 'a3' }, { id: 'eclipse', uid: 'a4' }, { id: 'echoInterdit', uid: 'a5' }],
    relics: ['cendrier'], doors: [{ type: 'combat', enemy: 'goule' }],
  };
  const store = { [RUN]: JSON.stringify(old) };
  const G = boot(store);
  G.Run.loadMeta();
  ok('v1.10 : la sauvegarde se charge', G.Run.load());
  const r = G.Run.run;
  ok('… les pouvoirs quittent le paquet', r.deck.length === 1 && r.deck.every((c) => G.CARDS[c.id].type !== 'pow'), `${r.deck.length} cartes`);
  ok('… et deviennent des vitraux (niveau gardé)', r.vitraux.length === 4 && r.vitraux.find((v) => v.id === 'brasier').lvl === 1);
  ok('… sertis dans les alvéoles de l’acte', r.vitraux.filter((v) => v.on).length === G.Run.slotCount() && G.Run.slotCount() === 2, JSON.stringify(r.vitraux.map((v) => v.on)));
  ok('… avec une carte tracée à l’étage où l’on en était', r.route.rows.length === G.Run.FLOORS && r.step === 2 && r.doors.length >= 1 && r.rep === 0);
  // une carte abîmée est retracée, jamais crue sur parole
  const bad = JSON.parse(JSON.stringify(G.Run.run));
  bad.route.rows[1][0].next = [99];
  bad.vitraux.push({ id: 'inconnu', lvl: 1, on: true }, { id: 'brasier', lvl: 0, on: true });
  bad.rep = 99; bad.flags = { '<img>': { v: 'x', at: 1 }, pelerin: { v: 'aide', at: 'zz' } };
  const fixed = G.Run.migrateRun(bad);
  ok('carte invalide : retracée', fixed.route === null && fixed.doors === null);
  ok('vitraux : inconnus et doublons retirés, réputation bornée', fixed.vitraux.length === 4 && fixed.rep === 6 && !fixed.flags['<img>'] && fixed.flags.pelerin.at === 0, JSON.stringify([fixed.vitraux.length, fixed.rep]));
  G.Run.run = fixed;
  G.Run.load = () => true;
  fixed.route = G.Run.makeRoute();
  fixed.doors = G.Run.makeDoors();
  ok('… et une nouvelle carte est cohérente', fixed.doors.length >= 1 && fixed.route.rows.every((row) => row.every((n) => n.next.length >= 1)));
}

// ---- v2.4 : variantes d'amélioration, Verrière du jour, fléaux
{
  const store = {};
  const G = boot(store);
  G.Run.loadMeta();
  G.Run.newRun('chevalier', 0, []);
  const r = G.Run.run;
  r.deck[0].up = true;
  r.deck[0].ub = true; // Taille : variante valide
  r.deck[1].ub = true; // non améliorée : la variante n'a pas de sens
  r.deck[2].up = true;
  r.deck[2].ub = true; // Égide... ou autre carte sans variante
  r.daily = '../<img>';
  const fixed = G.Run.migrateRun(JSON.parse(JSON.stringify(r)));
  ok('variantes : gardées si valides, retirées sinon', fixed.deck[0].ub === true && !fixed.deck[1].ub, JSON.stringify([fixed.deck[0].ub, fixed.deck[1].ub]));
  ok('partie du jour : clé invalide ignorée', fixed.daily === undefined);
  const a = G.Run.dailyInfo('2026-12-04');
  const b = G.Run.dailyInfo('2026-12-04');
  ok('Verrière du jour : même jour, même défi', a.hero === b.hero && a.palier === b.palier && G.HEROES[a.hero] && a.palier >= 0 && a.palier <= 2);
  const m = G.Meta.sanitize({ daily: { streak: -5, best: 'x', last: { key: '<script>', hero: 'chevalier', status: 'won' } } });
  ok('Verrière du jour : sauvegarde piégée nettoyée', m.daily.last === null && m.daily.streak === 0);
  const m2 = G.Meta.sanitize({ daily: { streak: 3, best: 5, lastDone: '2026-12-03', last: { key: '2026-12-03', hero: 'saigneur', palier: 9, status: 'hack' } } });
  ok('… et une valide est bornée', m2.daily.last.palier === 2 && m2.daily.last.status === 'lost' && m2.daily.streak === 3);
  ok('fléaux : un nom par palier', G.Run.FLEAUX.length === G.Run.PALIERS.length && G.Run.FLEAUX.every((f) => f.name && f.desc));
}

// ---- v2.5 : hasard et annulation, fenêtre « Nouveautés »
{
  const G = boot({});
  G.Run.loadMeta();
  G.Run.newRun('chevalier', 0, []);
  const c = new G.Combat('goule');
  c.startTurn ? c.startTurn() : null;
  // pioche vide, défausse pleine : piocher force un mélange (du hasard) -> `rolled`
  c.pile = [];
  c.discard = c.hand.splice(0).concat(c.discard);
  c.rolled = false;
  c.draw(1);
  ok('annulation : un mélange de la pioche est signalé', c.rolled === true);
  c.rolled = false;
  c.draw(1);
  ok('annulation : piocher sans mélange ne l’est pas', c.rolled === false);
  const nums = (v) => v.split('.').map(Number).reduce((t, x) => t * 1000 + x, 0);
  ok('nouveautés : versions bien formées, la plus récente en premier', G.NEWS.length >= 2 && G.NEWS.every((n) => /^\d+\.\d+\.\d+$/.test(n.v) && n.items.length) && nums(G.NEWS[0].v) >= nums(G.NEWS[1].v));
}

// ---- v2.6 : variantes pour toutes les cartes, phases des gardiens, paliers 6 à 10
{
  const G = boot({});
  const bad = [];
  let total = 0;
  for (const [id, c] of Object.entries(G.CARDS)) {
    if (c.type === 'curse' || c.token || c.spawnOnly) continue;
    total++;
    if (!c.upB) { bad.push(id + ' sans variante'); continue; }
    const inst = { id, up: true, ub: true, uid: 't' };
    const v = G.cardVals(inst);
    const txt = G.cardTextOf(inst);
    for (const m of txt.matchAll(/\{(\w)\}/g)) if (m[1] === 'D' ? v.d === undefined : v[m[1]] === undefined) bad.push(id + ' {' + m[1] + '}');
    if (G.cardCost(inst) < 0) bad.push(id + ' coût');
  }
  ok('variantes : toutes les cartes en ont une, textes complets (' + total + ')', bad.length === 0, bad.join(', '));
  const bosses = Object.entries(G.ENEMIES).filter(([, e]) => e.boss);
  const noPhase = bosses.filter(([id, e]) => !e.phase2 && !e.split).map(([id]) => id);
  ok('gardiens : une seconde phase (ou un éclatement) chacun', noPhase.length === 0, noPhase.join(', '));
  const brokenAi = bosses.filter(([, e]) => e.phase2).filter(([, e]) => [0, 1, 2, 3, 4, 5].some((t) => !{ ...e.moves, ...e.phase2.moves }[e.phase2.ai({}, t)])).map(([id]) => id);
  ok('gardiens : la seconde phase ne désigne que des coups connus', brokenAi.length === 0, brokenAi.join(', '));
  G.Run.loadMeta();
  G.Run.newRun('chevalier', 10, []);
  const r = G.Run.run;
  ok('palier 10 : deux Doutes, PV à 90 %', r.deck.filter((c) => c.id === 'doute').length === 2 && r.hp === Math.round(r.maxHp * 0.9), r.hp + '/' + r.maxHp);
  // la phase 2 se déclenche à mi-vie et se retrouve après sauvegarde
  const c = new G.Combat('mereOs');
  c.start();
  const boss = c.enemies[0];
  c.hit(boss, Math.ceil(boss.maxHp / 2), true);
  ok('phase 2 : déclenchée à mi-vie', boss.phase2 === true);
  const r2 = G.Combat.restore(c.snapshot(), () => {});
  ok('phase 2 : conservée par la sauvegarde', r2.enemies[0].phase2 === true && !!r2.enemies[0].intent);
}

// 2.10 : ascension sans fin, mutateurs, gardien caché
{
  const G = boot({});
  G.Run.loadMeta();
  G.Run.newRun('chevalier', 0, [], { mut: 'verreFin' });
  const R = G.Run;
  ok('mutateur : choisi au départ, effet appliqué (PV −25 %)', R.run.mut === 'verreFin' && R.run.maxHp === Math.round(G.HEROES.chevalier.hp * 0.75), R.run.maxHp + '');
  G.Run.newRun('chevalier', 0, [], { mut: 'inconnu' });
  ok('mutateur inconnu : ignoré', R.run.mut === undefined);
  G.Run.newRun('chevalier', 0, [], { mut: 'epure' });
  ok('Paquet épuré : 4 cartes de moins', R.run.deck.length === 6, R.run.deck.length + '');
  G.Run.newRun('chevalier', 0, [], { mut: 'collectionneur' });
  ok('Collectionneur : 2 reliques de plus, sans fiole', R.run.relics.length >= 3 && R.run.potions.length === 0, R.run.relics.length + '');
  // boucle : l'acte I recommence, plus dur
  G.Run.newRun('chevalier', 0, []);
  R.run.act = 3;
  const base = new G.Combat('goule');
  R.startNextCycle();
  ok('boucle : cycle 1, acte I, PV rendus', R.run.cycle === 1 && R.run.act === 1 && R.run.step === 0 && R.run.hp === R.run.maxHp);
  ok('boucle : trois alvéoles dès l’acte I', R.slotCount() === 3);
  R.run.act = 1;
  const hard = new G.Combat('goule');
  ok('boucle : ennemis plus gros et plus forts', hard.enemies[0].maxHp > base.enemies[0].maxHp * 1.2 && hard.enemies[0].st.force === 1, hard.enemies[0].maxHp + ' vs ' + base.enemies[0].maxHp);
  R.save();
  ok('boucle : conservée par la sauvegarde', R.load() && R.run.cycle === 1);
  // une sauvegarde abîmée ne peut rien injecter
  const evil = JSON.parse(JSON.stringify(R.run));
  evil.cycle = '<img>'; evil.mut = '<img>'; evil.secret = '<img>'; evil.trueEnd = '<img>';
  const fixed = R.migrateRun(evil);
  ok('sauvegarde piégée : cycle borné, mutateur retiré', fixed.cycle === 0 && fixed.mut === undefined && fixed.secret === true && fixed.trueEnd === true);
  const big = JSON.parse(JSON.stringify(R.run));
  big.cycle = 99999;
  ok('cycle excessif : borné à 99', R.migrateRun(big).cycle === 99);
  // la verrière du jour ignore tout cela
  const day = JSON.parse(JSON.stringify(R.run));
  day.daily = '2026-01-02'; day.cycle = 4; day.mut = 'verreFin'; day.secret = true;
  const d = R.migrateRun(day);
  ok('verrière du jour : ni boucle, ni mutateur, ni gardien caché', d.cycle === 0 && d.mut === undefined && d.secret === false);
  // gardien caché : rosace complète
  G.Run.newRun('chevalier', 0, []);
  const ids = Object.keys(G.VITRAUX).slice(0, 3);
  R.run.vitraux = ids.map((id, i) => ({ id, lvl: i < 1 ? 1 : 0, on: true }));
  ok('gardien caché : un seul vitrail éveillé ne suffit pas', !R.secretOpen());
  R.run.vitraux[1].lvl = 1;
  ok('gardien caché : trois sertis dont deux éveillés', R.secretOpen());
  R.run.cycle = 1;
  ok('gardien caché : pas en boucle', !R.secretOpen());
  // statistiques importées : les nouveaux compteurs sont assainis
  const evilMeta = G.Meta.sanitize({ stats: { bestCycle: '<img>', mutWins: { '<img>': 3, verreFin: 2 }, history: [{ date: 1, hero: 'chevalier', cycle: '<img>', mut: '<img>' }] } });
  ok('import : meilleure boucle et défis assainis', evilMeta.stats.bestCycle === 0 && JSON.stringify(evilMeta.stats.mutWins) === '{"verreFin":2}' && evilMeta.stats.history[0].mut === null, JSON.stringify([evilMeta.stats.bestCycle, evilMeta.stats.mutWins]));
}

// 2.11 : voies de départ, journal
{
  const G = boot({});
  G.Run.loadMeta();
  const R = G.Run;
  R.newRun('chevalier', 0, [], { build: 'ch_lame' });
  ok('voie : paquet à dix cartes, PV de départ ajustés', R.run.build === 'ch_lame' && R.run.deck.length === 10 && R.run.maxHp === G.HEROES.chevalier.hp - 4 && R.run.deck.some((c) => c.id === 'doubleTaille') && R.run.deck.filter((c) => c.id === 'egide').length === 2);
  R.newRun('chevalier', 0, [], { build: 'so_braise' });
  ok('voie d’un autre héros : ignorée', R.run.build === undefined && R.run.deck.length === 10);
  R.newRun('sorciere', 0, [], { build: 'so_verbe' });
  R.save();
  ok('voie : conservée par la sauvegarde', R.load() && R.run.build === 'so_verbe');
  const evil = JSON.parse(JSON.stringify(R.run));
  evil.build = '<img>';
  ok('sauvegarde piégée : voie retirée', R.migrateRun(evil).build === undefined);
  const day = JSON.parse(JSON.stringify(R.run));
  day.daily = '2026-01-02';
  ok('verrière du jour : pas de voie', R.migrateRun(day).build === undefined);
  ok('voie alternative : débloquée par une victoire avec le héros', !G.Meta.buildAvailable('sorciere') && (R.meta.winsBy.sorciere = 1, G.Meta.buildAvailable('sorciere')));
  const open = (id) => G.Meta.journalOpen(G.JOURNAL.find((e) => e.id === id));
  ok('journal : la première page est toujours ouverte', open('prologue'));
  ok('journal : les pages de gardiens s’ouvrent à la rencontre', !open('g_eveque') && (R.meta.seen.e.eveque = 1, open('g_eveque')));
}

// audit 6.1 : un arbre de compétences fait de choix (Préparatifs, relances, reliques d'élite), sans effet dans la Verrière du jour
{
  const G = boot({});
  G.Run.loadMeta();
  const R = G.Run;
  const M = G.Meta;
  M.hero('sorciere').alloc = ['so_b1', 'so_b2', 'so_a3'];
  R.newRun('sorciere', 0, []);
  const o = R.run.prep && R.run.prep[0];
  ok('Préparatifs : 3 Techniques communes du héros, à échanger contre un Voile', !!o && o.type === 'skl' && o.swap === 'voile' && o.cards.length === 3 && o.cards.every((id) => G.CARDS[id].hero === 'sorciere' && G.CARDS[id].type === 'skl' && G.CARDS[id].rarity === 'c'), JSON.stringify(o));
  R.save();
  ok('Préparatifs : l’offre survit à la sauvegarde', R.load() && !!R.run.prep && R.run.prep[0].cards.join() === o.cards.join() && R.run.prep[0].swap === 'voile');
  const pick = o.cards[0];
  R.takePrep(pick);
  ok('Préparatifs : l’échange garde un paquet de dix cartes', R.run.deck.length === 10 && R.run.deck.filter((c) => c.id === 'voile').length === 3 && R.run.deck.some((c) => c.id === pick) && !R.run.prep);
  ok('relance : une par acte', R.run.rerolls === 1 && ((R.run.rerolls = 0), R.startNextAct(), R.run.rerolls === 1));
  const evil = JSON.parse(JSON.stringify(R.run));
  evil.prep = [{ type: 'skl', cards: ['<img>', 'egide', 'egide'], swap: '<b>' }, { type: 'x', cards: ['taille'] }, 'nope'];
  evil.rerolls = 1e9;
  const fixed = R.migrateRun(evil);
  ok('sauvegarde piégée : offres de départ et relances nettoyées', fixed.prep.length === 1 && fixed.prep[0].cards.join() === 'egide' && !fixed.prep[0].swap && fixed.rerolls === 9, JSON.stringify([fixed.prep, fixed.rerolls]));
  R.newRun('chevalier', 0, [], { daily: '2026-01-02' });
  ok('Verrière du jour : sans compétences', R.run.skills.length === 0 && !R.run.prep && R.run.rerolls === 0);
  M.hero('chevalier').alloc = ['ch_a1', 'ch_a2', 'ch_c1', 'ch_c2', 'ch_c3', 'ch_c4'];
  R.newRun('chevalier', 0, []);
  ok('Armurerie (second audit 6.1) : la relique de gardien se choisit parmi 4', R.fxSum('bossChoices') === 1 && !R.run.prep);
  const two = R.relicChoices(2);
  ok('Reliquaire de voyage : deux reliques différentes au choix', R.fxSum('eliteChoice') === 1 && two.length === 2 && two[0] !== two[1]);
  const big = Object.values(G.SKILL_NODES).filter((n) => /Force|Encre|PV maximum/.test(n.desc) && !/^\+[1-3] PV/.test(n.desc));
  ok('arbre : plus de Force, d’Encre ni de gros bonus de PV permanents', big.length === 0, big.map((n) => n.name).join(', '));
}

// audit 6.4 : sauvegardes recopiées dans des fichiers pour le nuage automatique de Steam
function bootNative(store, files, native = true) {
  const window = {};
  if (native) {
    window.GrimoireNative = {
      platform: 'steam',
      saveFile: (name, text) => Promise.resolve((files[name] = text), true),
      loadFile: (name) => Promise.resolve(name in files ? files[name] : null),
    };
  }
  const ctx = {
    window, Math, JSON, console, Date, Object, Promise, btoa, atob, escape, unescape, navigator: {}, setTimeout, clearTimeout,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => (store[k] = String(v)),
      removeItem: (k) => delete store[k],
    },
  };
  vm.createContext(ctx);
  for (const f of ['data.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'data-events.js', 'engine.js', 'platform.js', 'meta.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
  window.G.UI = { toast() {}, inGame: () => false, onCloudPulled() { this.pulled = (this.pulled || 0) + 1; } };
  window.G.Run.loadMeta();
  return window.G;
}
const tick = () => new Promise((r) => setTimeout(r, 0));

(async () => {
  const files = {};
  // ordinateur A : premier lancement, rien dans le nuage
  const storeA = {};
  let G = bootNative(storeA, files);
  let P = G.Platform;
  ok('Steam : sauvegardes en fichiers reconnues', P.fileSaves() && P.storage() === 'files');
  ok('Steam : rien à reprendre au premier lancement', (await P.initSaves()) === false);
  await tick();
  ok('Steam : les deux fichiers sont écrits dès le lancement', !!files.meta && JSON.parse(files.run).none === true);
  G.Run.newRun('chevalier');
  G.Run.run.gold = 321;
  G.Run.save();
  G.Run.meta.wins = 2;
  G.Run.saveMeta();
  ok('Steam : rien n’est écrit avant une seconde (sauvegardes groupées)', JSON.parse(files.run).none === true);
  P.flushSaves();
  await tick();
  ok('Steam : la partie et les acquis sont recopiés', JSON.parse(files.run).gold === 321 && JSON.parse(files.meta).wins === 2);
  const runA = JSON.parse(storeA[RUN]);

  // ordinateur B : le nuage a apporté les fichiers, le navigateur est vide
  const storeB = {};
  G = bootNative(storeB, files);
  P = G.Platform;
  ok('Steam : un autre ordinateur reprend tout', (await P.initSaves()) === true && G.Run.load() && G.Run.run.gold === 321 && G.Run.meta.wins === 2 && G.UI.pulled === 1);
  // la partie se termine sur B
  G.Run.clear();
  P.flushSaves();
  await tick();
  const tomb = JSON.parse(files.run);
  ok('Steam : une partie finie laisse la date de sa fin', tomb.none === true && tomb.at >= runA.updatedAt);

  // retour sur A : la partie finie sur B ne revient pas
  G = bootNative(storeA, files);
  P = G.Platform;
  await P.initSaves();
  ok('Steam : une partie finie ailleurs ne ressuscite pas', !G.Run.hasSave() && G.Run.meta.wins === 2);

  // une partie plus récente sur cet ordinateur l'emporte sur celle du fichier, et le fichier suit
  const old = JSON.parse(JSON.stringify(runA));
  old.gold = 5;
  old.updatedAt = runA.updatedAt - 1000;
  files.run = JSON.stringify(old);
  const storeC = { [RUN]: JSON.stringify(Object.assign({}, runA, { gold: 77, updatedAt: runA.updatedAt + 1000 })) };
  G = bootNative(storeC, files);
  await G.Platform.initSaves();
  await tick();
  ok('Steam : la partie la plus récente l’emporte, puis le fichier est mis à jour', G.Run.load() && G.Run.run.gold === 77 && JSON.parse(files.run).gold === 77);

  // fichier abîmé : on garde la sauvegarde du navigateur, qui le remplace
  files.meta = '{abîmé';
  G = bootNative({ [META]: JSON.stringify({ wins: 4, runs: 9 }) }, files);
  let threw = false;
  try {
    await G.Platform.initSaves();
  } catch {
    threw = true;
  }
  await tick();
  ok('Steam : un fichier abîmé ne casse rien et il est réécrit', !threw && G.Run.meta.wins === 4 && JSON.parse(files.meta).wins === 4);

  // en pleine partie, seuls les acquis sont fusionnés
  files.run = JSON.stringify(Object.assign({}, runA, { gold: 999, updatedAt: Date.now() + 5000 }));
  const storeD = { [RUN]: JSON.stringify(Object.assign({}, runA, { gold: 1 })) };
  G = bootNative(storeD, files);
  G.UI.inGame = () => true;
  await G.Platform.initSaves();
  ok('Steam : en pleine partie, la partie affichée n’est jamais remplacée', JSON.parse(storeD[RUN]).gold === 1);

  // navigateur : aucune écriture de fichier, la progression est dite locale
  G = bootNative({}, {}, false);
  ok('navigateur : pas de fichiers, progression locale', !G.Platform.fileSaves() && G.Platform.storage() === 'browser' && (await G.Platform.initSaves()) === false);

  console.log(fails ? `\n${fails} échec(s)` : '\nToutes les sauvegardes sont préservées.');
  process.exit(fails ? 1 : 0);
})();
