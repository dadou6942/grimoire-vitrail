#!/usr/bin/env node
/* Génère godot/tests/golden.json à partir du moteur JS (la référence).
 *   - rng    : les premiers tirages du générateur mulberry32 ;
 *   - cards  : chaque carte (normale et améliorée) jouée dans plusieurs situations fixes ;
 *   - fights : des combats complets à graine fixe, joués par un bot déterministe, tour par tour.
 * Le moteur Godot (tests/run_tests.gd) doit retrouver exactement les mêmes états.
 * Usage : node godot/tools/make-golden.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { loadWeb, mulberry32 } = require('./load-web.js');

const G = loadWeb();
const R = G.Run;
G.setSeed(1);

// ---------------------------------------------------------------- état comparable
const sortObj = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== 0).sort(([a], [b]) => (a < b ? -1 : 1)));
const ids = (cards) => cards.map((c) => c.id + (c.up ? '+' : ''));
function digest(c) {
  return {
    p: { hp: c.p.hp, maxHp: c.p.maxHp, block: c.p.block, st: sortObj(c.p.st) },
    e: c.enemies.map((e) => ({ hp: e.hp, block: e.block, st: sortObj(e.st), move: e.moveKey, away: !!e.away })),
    ink: c.ink,
    hand: ids(c.hand),
    pile: ids(c.pile),
    discard: ids(c.discard),
    exhausted: ids(c.exhausted),
    over: c.over,
    won: c.won,
  };
}

function baseRun(hero, relics, deck) {
  const h = G.HEROES[hero];
  R.run = {
    hero, hp: h.hp, maxHp: h.hp, gold: 100, palier: 0, pacts: [], skills: [],
    deck: (deck || h.deck).map((id) => G.newCard(id.replace('+', ''), id.endsWith('+'))),
    relics: relics || [], potions: [], act: 1, step: 0, history: [], actSeen: {}, seenEvents: [],
    stats: { kills: 0, elites: 0, bosses: 0, cards: 0, time: 0 }, removeCost: 75,
  };
}

// ---------------------------------------------------------------- 1. générateur
const gen = mulberry32(12345);
const rng = { seed: 12345, values: Array.from({ length: 20 }, () => gen()) };

// ---------------------------------------------------------------- 2. cartes une à une
// situation : état de départ du combat (tout est fixé, aucun hasard)
const SITUATIONS = [
  { name: 'calme', p: { hp: 60, maxHp: 80, block: 0, st: {} }, e: [{ id: 'gargouille', hp: 50, block: 0, st: {}, move: 'petrifier' }], stats: { atkTurn: 0, playedTurn: 0, paid: 0, played: 0 } },
  {
    name: 'tendu', p: { hp: 15, maxHp: 80, block: 7, st: { force: 2, faib: 1 } },
    e: [{ id: 'goule', hp: 20, block: 3, st: { brulure: 4, fel: 1 }, move: 'morsure' }, { id: 'acolyte', hp: 30, block: 0, st: {}, move: 'fouet' }],
    stats: { atkTurn: 2, playedTurn: 3, paid: 12, played: 5 },
  },
  {
    name: 'meute', p: { hp: 40, maxHp: 66, block: 2, st: { epinesP: 1 } },
    e: [{ id: 'essaim', hp: 9, block: 0, st: { brulure: 1 }, move: 'nuee', minion: 'pack3' }, { id: 'essaim', hp: 12, block: 4, st: {}, move: 'tourbillon', minion: 'pack3' }, { id: 'essaim', hp: 3, block: 0, st: { fel: 2 }, move: 'nuee', minion: 'pack3' }],
    stats: { atkTurn: 1, playedTurn: 1, paid: 40, played: 11 },
  },
];
const PILE = ['taille', 'egide', 'trait', 'voile', 'entaille', 'gardeFer'];
const HAND = ['egide', 'trait', 'doute'];

function setupSituation(s, cardId, up, relics) {
  baseRun('chevalier', relics || []);
  const spec = s.e.map((x) => (x.minion ? { id: x.id, minion: x.minion } : { id: x.id }));
  const c = new G.Combat(spec);
  c.p = Object.assign({ uid: 'p' }, JSON.parse(JSON.stringify(s.p)));
  s.e.forEach((x, i) => {
    const e = c.enemies[i];
    Object.assign(e, { hp: x.hp, maxHp: 60, block: x.block, st: Object.assign({}, x.st), moveKey: x.move, turn: 1 });
    e.intent = e.def.moves[x.move];
  });
  c.pile = PILE.map((id) => G.newCard(id));
  c.hand = HAND.map((id) => G.newCard(id));
  c.discard = [G.newCard('taille')];
  c.ink = 3;
  c.turn = 2;
  Object.assign(c.stats, s.stats);
  const card = G.newCard(cardId, up);
  c.hand.push(card);
  c.refreshCopy();
  return { c, card };
}

const cards = [];
for (const id of Object.keys(G.CARDS)) {
  if (G.CARDS[id].unplayable) continue;
  for (const up of [false, true]) {
    for (const s of SITUATIONS) {
      const { c, card } = setupSituation(s, id, up, ['gantFer', 'clocheBronze']);
      c.ink = 5;
      const played = c.play(card);
      cards.push({ card: id, up, situation: s.name, played, after: digest(c), stats: { atkTurn: c.stats.atkTurn, playedTurn: c.stats.playedTurn, paid: c.stats.paid, played: c.stats.played, dealt: c.stats.dealt } });
    }
  }
}

// ---------------------------------------------------------------- 3. combats complets
/** Bot déterministe très simple (aussi codé dans tests/run_tests.gd) : vise l'ennemi le plus fragile,
 * joue la première carte jouable de la main, recommence ; fin du tour quand plus rien n'est jouable. */
function botTurn(c) {
  let guard = 0;
  while (!c.over && guard++ < 30) {
    let best = null;
    for (const e of c.alive()) if (!best || e.hp + e.block < best.hp + best.block) best = e;
    if (best) c.setTarget(best.uid);
    const k = c.hand.find((x) => c.canPlay(x));
    if (!k) break;
    c.play(k);
  }
}

const FIGHTS = [
  { seed: 101, hero: 'chevalier', relics: ['ecuSaphir'], deck: null, spec: 'goule' },
  { seed: 202, hero: 'sorciere', relics: ['cendrier', 'plume'], deck: null, spec: 'lecteur' },
  { seed: 303, hero: 'saigneur', relics: ['calice', 'lanterne', 'ampoule'], deck: null, spec: [{ id: 'cierges', minion: 'pack3' }, { id: 'cierges', minion: 'pack3' }, { id: 'cierges', minion: 'pack3' }] },
  { seed: 404, hero: 'chevalier', relics: ['ecuSaphir', 'encrier', 'sablier', 'cierge'], deck: ['taille', 'taille', 'egide', 'egide', 'heurt', 'riposte+', 'execution', 'paradeParfaite', 'banniere', 'rempart', 'echoCloche', 'derniereCathedrale'], spec: 'chevalierCreux' },
  { seed: 505, hero: 'sorciere', relics: ['cendrier', 'eclatRosace', 'gantFer'], deck: ['trait', 'trait', 'voile', 'voile', 'embrasement', 'litanie', 'braiseNoire', 'combustion+', 'pageArdente', 'evocation', 'echoInterdit', 'pluieFeu', 'murmure'], spec: [{ id: 'reliquaireAmb' }, { id: 'goule', minion: 'escort' }] },
  { seed: 606, hero: 'saigneur', relics: ['calice', 'clocheBronze', 'couronne'], deck: ['entaille', 'entaille', 'gardeFer', 'saignee', 'morsureSang', 'soif', 'sacrifice', 'etreinte', 'communion', 'pacteSang', 'grandCalice', 'cicatrices', 'dernierSouffle+'], spec: 'mereVerriere' },
  { seed: 707, hero: 'chevalier', relics: ['ecuSaphir', 'aureole'], deck: ['taille', 'taille', 'taille', 'egide', 'egide', 'egide', 'heurt', 'contreCoup', 'assaut', 'vigilance', 'martyre', 'couronneFer'], spec: 'eveque' },
  { seed: 808, hero: 'sorciere', relics: ['cendrier', 'trinite'], deck: null, spec: 'choeur' },
  { seed: 909, hero: 'saigneur', relics: ['calice'], deck: null, spec: [{ id: 'penitent', minion: 'pack2' }, { id: 'soeur', minion: 'pack2' }] },
  { seed: 1001, hero: 'chevalier', relics: ['ecuSaphir', 'rosaceOr'], deck: null, spec: [{ id: 'clochePleure' }, { id: 'ratMoine', minion: 'escort' }, { id: 'vitrailPossede', minion: 'escort' }] },
];

const fights = FIGHTS.map((f) => {
  baseRun(f.hero, f.relics, f.deck);
  G.setSeed(f.seed);
  const c = new G.Combat(f.spec);
  c.start();
  const trace = [digest(c)];
  let turns = 0;
  while (!c.over && turns++ < 40) {
    botTurn(c);
    trace.push(digest(c));
    if (c.over) break;
    c.endTurn();
    c.enemyTurn();
    if (c.over) {
      trace.push(digest(c));
      break;
    }
    c.startTurn();
    trace.push(digest(c));
  }
  return Object.assign({}, f, { gold: R.run.gold, trace });
});

// ---------------------------------------------------------------- 4. méta-progression et transfert
const M = G.Meta;
const meta = {
  levels: [0, 59, 60, 100, 160, 1000, 5000, 99999].map((xp) => ({ xp, lv: M.levelOf(xp) })),
  runXp: [
    { run: { floor: 7, stats: { kills: 9, elites: 1, bosses: 1 }, pacts: [], palier: 0 }, won: false },
    { run: { floor: 17, stats: { kills: 30, elites: 3, bosses: 3 }, pacts: ['fer', 'hate'], palier: 2 }, won: true },
  ].map((x) => Object.assign(x, { xp: M.runXp(x.run, x.won) })),
};
// une progression et une partie en plein combat, exportées par le jeu web
G.setSeed(4242);
R.meta = R.migrateMeta({ wins: 1, guardians: 4, palier: { chevalier: 1 }, winsBy: { chevalier: 1 }, ach: { premier: 1, victoire: 2 }, heroes: { chevalier: { xp: 700, alloc: ['ch_a1', 'ch_b1'] } } });
M.stats().kills = 57;
R.newRun('sorciere', 0, []);
R.run.relics.push('plume');
const tc = new G.Combat([{ id: 'goule', minion: 'pack2' }, { id: 'acolyte', minion: 'pack2' }], null, 'fervent');
tc.start();
botTurn(tc);
tc.endTurn();
tc.enemyTurn();
tc.startTurn();
R.run.hp = tc.p.hp;
R.run.pending = { type: 'combat', enemy: 'goule', group: ['goule', 'acolyte'], minion: 'pack2', mod: 'fervent' };
R.saveResume({ screen: 'combat', type: 'combat', mod: 'fervent', phase: 'player', snap: tc.snapshot() });
meta.transfer = { code: R.exportCode(), combat: digest(tc), deck: R.run.deck.length, hero: R.run.hero, gold: R.run.gold, xp: 700, guardians: 4, kills: 57 };

const out = path.join(__dirname, '..', 'tests', 'golden.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ rng, situations: SITUATIONS, pile: PILE, hand: HAND, cards, fights, meta }) + '\n');
console.log(`Tests dorés : ${cards.length} cartes jouées, ${fights.length} combats (${fights.map((f) => f.trace.length).join(', ')} états) → ${path.relative(process.cwd(), out)}`);
console.log('Issues :', fights.map((f) => `${f.hero}/${typeof f.spec === 'string' ? f.spec : f.spec[0].id}:${f.trace[f.trace.length - 1].won ? 'V' : 'D'}`).join(' '));
