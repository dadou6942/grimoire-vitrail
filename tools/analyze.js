#!/usr/bin/env node
/* Analyse d'équilibrage : le bot de tools/balance.js joue des parties complètes et l'on mesure
 *   node tools/analyze.js overview [parties]          victoires par héros, morts, coût de chaque ennemi
 *   node tools/analyze.js cards <héros> [parties]     valeur de chaque carte (ajoutée au paquet de départ)
 *   node tools/analyze.js relics [parties] [héros]    valeur de chaque relique (donnée au départ)
 *   node tools/analyze.js paliers <héros> [parties]   victoires à chaque palier
 *   node tools/analyze.js pacts <héros> [parties]     victoires avec chaque pacte
 * La « valeur » est l'écart de victoires par rapport au paquet de départ seul (en points de %). */
'use strict';
const { load, playTurn } = require('./balance.js');
const G = load();
const R = G.Run;
const HEROES = Object.keys(G.HEROES);

function fight(spec, rec) {
  const hp0 = R.run.hp;
  const c = new G.Combat(spec);
  c.start();
  let turns = 0;
  while (!c.over && turns++ < 60) {
    playTurn(G, c);
    if (c.over) break;
    c.endTurn();
    c.enemyTurn();
    if (c.over) break;
    c.startTurn();
  }
  c.finish();
  if (rec) rec(c, hp0 - Math.max(0, R.run.hp), c.turn);
  return c.won;
}

function reward(boost) {
  const ch = R.cardChoices(3, boost || 0);
  const rank = (id) => ({ r: 3, u: 2, c: 1 }[G.CARDS[id].rarity] || 0);
  ch.sort((a, b) => rank(b) - rank(a));
  if (Math.random() < 0.85) R.addCard(ch[0]);
}

/** Une partie complète ; opts : palier, pacts, card, relic ; rec(c, pvPerdus, tours, clé). */
function runOnce(hero, opts, rec) {
  opts = opts || {};
  R.newRun(hero, opts.palier || 0, opts.pacts || []);
  if (opts.card) R.addCard(opts.card);
  if (opts.relic) R.gainRelic(opts.relic);
  for (let act = 1; act <= 3; act++) {
    R.run.act = act;
    const pool = G.ACT_POOLS[act];
    const loners = pool.normal.filter((x) => !G.ENEMIES[x].pack);
    const plan = ['combat', 'combat', Math.random() < 0.5 ? 'event' : 'combat', 'elite', 'altar', 'boss'];
    for (const step of plan) {
      if (step === 'combat' || step === 'elite' || step === 'boss') {
        let id = step === 'boss' ? R.bossOf(act) : step === 'elite' ? G.pick(pool.elite) : G.pick(pool.normal);
        let key = id;
        let spec = id;
        if (step === 'combat' && G.ENEMIES[id].pack) spec = [0, 1, 2].map(() => ({ id, minion: 'pack3' }));
        else if (step === 'combat' && Math.random() < 0.3) {
          const n = Math.random() < 0.5 ? 2 : 3;
          spec = Array.from({ length: n }, () => ({ id: G.pick(loners), minion: 'pack' + n }));
          key = 'meute (acte ' + act + ')';
        } else if (step === 'elite' && Math.random() < 0.45) {
          spec = [{ id }].concat(Array.from({ length: Math.random() < 0.8 ? 1 : 2 }, () => ({ id: G.pick(loners), minion: 'escort' })));
        }
        const won = fight(spec, rec && ((c, lost, turns) => rec(key, lost, turns, c.won)));
        if (!won) return { won: false, act, step, killer: key };
        R.gainGold(step === 'elite' ? 30 : step === 'boss' ? 60 : 15);
        for (const fx of R.effects()) if (fx.combatEnd) fx.combatEnd(R.run);
        reward(step === 'elite' ? 0.1 : step === 'boss' ? 1 : 0);
        if (step === 'elite') R.gainRandomRelic();
        if (step === 'boss') {
          const bp = R.relicPool(['boss']);
          if (bp.length) R.gainRelic(G.pick(bp));
          R.heal(R.run.maxHp);
        }
      } else if (step === 'altar') {
        const h = R.altarHeal();
        if (R.run.hp < R.run.maxHp * 0.7 && h > 0) R.heal(h);
        else R.upgradeRandom(1);
      } else if (step === 'event') R.heal(10);
      if (Math.random() < 0.15) R.upgradeRandom(1);
    }
  }
  return { won: true };
}

const pct = (a, n) => ((a / n) * 100).toFixed(1).padStart(5) + ' %';
const winRate = (hero, opts, n) => {
  let w = 0;
  for (let i = 0; i < n; i++) if (runOnce(hero, opts).won) w++;
  return (w / n) * 100;
};

const [mode, a1, a2, a3] = process.argv.slice(2);
if (mode === 'overview') {
  const n = Number(a1) || 300;
  const foes = {};
  for (const hero of HEROES) {
    let wins = 0;
    const deaths = {};
    for (let i = 0; i < n; i++) {
      const r = runOnce(hero, {}, (key, lost, turns, won) => {
        const f = (foes[key] = foes[key] || { n: 0, lost: 0, turns: 0, kills: 0 });
        f.n++;
        f.lost += lost;
        f.turns += turns;
        if (!won) f.kills++;
      });
      if (r.won) wins++;
      else deaths['acte ' + r.act + ' ' + r.step] = (deaths['acte ' + r.act + ' ' + r.step] || 0) + 1;
    }
    console.log(`${hero.padEnd(10)} victoires ${pct(wins, n)}   morts : ${Object.keys(deaths).sort().map((k) => `${k} ${deaths[k]}`).join(' · ')}`);
  }
  console.log('\nennemi                     acte  rang   rencontres  PV perdus  tours  % mortel');
  const rank = (id) => (!G.ENEMIES[id] ? 'meute' : G.ENEMIES[id].boss ? 'boss' : G.ENEMIES[id].elite ? 'élite' : 'normal');
  const act = (id) => (G.ENEMIES[id] ? G.ENEMIES[id].act : +id.match(/\d/)[0]);
  Object.keys(foes)
    .sort((x, y) => act(x) - act(y) || rank(x).localeCompare(rank(y)) || foes[y].lost / foes[y].n - foes[x].lost / foes[x].n)
    .forEach((k) => {
      const f = foes[k];
      console.log(`${k.padEnd(26)} ${String(act(k)).padStart(4)}  ${rank(k).padEnd(6)} ${String(f.n).padStart(10)} ${(f.lost / f.n).toFixed(1).padStart(10)} ${(f.turns / f.n).toFixed(1).padStart(6)} ${pct(f.kills, f.n)}`);
    });
} else if (mode === 'cards') {
  const hero = a1 || 'chevalier';
  const n = Number(a2) || 150;
  const base = winRate(hero, {}, n * 2);
  console.log(`${hero} : référence ${base.toFixed(1)} % (${n * 2} parties) ; ${n} parties par carte`);
  const ids = Object.keys(G.CARDS).filter((id) => G.CARDS[id].hero === hero && ['c', 'u', 'r'].includes(G.CARDS[id].rarity));
  const rows = ids.map((id) => ({ id, d: winRate(hero, { card: id }, n) - base }));
  rows.sort((x, y) => y.d - x.d).forEach((r) => {
    const c = G.CARDS[r.id];
    console.log(`${(r.d >= 0 ? '+' : '') + r.d.toFixed(1).padStart(5)}  ${c.rarity}  coût ${G.cardCost({ id: r.id })}  ${c.type.padEnd(4)} ${c.name}`);
  });
} else if (mode === 'relics') {
  const n = Number(a1) || 150;
  const hero = a2 || 'chevalier';
  const base = winRate(hero, {}, n * 2);
  console.log(`${hero} : référence ${base.toFixed(1)} % ; ${n} parties par relique`);
  const ids = Object.keys(G.RELICS).filter((id) => G.RELICS[id].rarity !== 'start');
  const rows = ids.map((id) => ({ id, d: winRate(hero, { relic: id }, n) - base }));
  rows.sort((x, y) => y.d - x.d).forEach((r) => console.log(`${(r.d >= 0 ? '+' : '') + r.d.toFixed(1).padStart(5)}  ${G.RELICS[r.id].rarity.padEnd(4)} ${G.RELICS[r.id].name}`));
} else if (mode === 'paliers') {
  const hero = a1 || 'chevalier';
  const n = Number(a2) || 300;
  for (let p = 0; p < R.PALIERS.length; p++) console.log(`palier ${p} : ${winRate(hero, { palier: p }, n).toFixed(1)} %`);
} else if (mode === 'pacts') {
  const hero = a1 || 'chevalier';
  const n = Number(a2) || 300;
  const base = winRate(hero, {}, n);
  console.log(`sans pacte : ${base.toFixed(1)} %`);
  for (const id of Object.keys(G.PACTS)) {
    const w = winRate(hero, { pacts: [id] }, n);
    console.log(`${G.PACTS[id].name.padEnd(26)} ${w.toFixed(1).padStart(5)} %  (${(w - base >= 0 ? '+' : '') + (w - base).toFixed(1)})  exp. +${Math.round(G.PACTS[id].xp * 100)} %`);
  }
} else {
  console.log('Usage : node tools/analyze.js overview|cards|relics|paliers|pacts …');
}
void a3;
