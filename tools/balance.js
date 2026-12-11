#!/usr/bin/env node
/* Équilibrage : un bot simple joue des parties complètes (3 actes) et mesure
 * le taux de victoire, l'acte où il meurt et les PV perdus par salle (courbe de tension, audit 4.3).
 * Usage : node tools/balance.js [parties] [héros]
 * ONLY=id force cet ennemi, cette élite ou ce gardien (« gardien imposé ») quand il appartient à l'acte.
 * NEWBIE=1 joue avec un profil neuf : la piste de déblocage des héros reste scellée (sinon : profil vétéran).
 * HORS_GARDIENS_MIN=25 : échoue si moins de 25 % des défaites ont lieu hors des gardiens (second audit 4.2).
 * Essais : PRESSURE="2:1.1:1.1,3:1.2:1.2" (acte:PV:dégâts des élites et meutes rudes), LAST_BOSS_HP=0.9. */
'use strict';
const HERO = process.argv[3] || 'chevalier';
const GROUPS = process.env.NOGROUPS ? 0 : 1;
const path = require('path');
const vm = require('vm');
const fs = require('fs');

function load() {
  const window = {};
  const store = {};
  const ctx = {
    window, Math, JSON, console, Date, Object,
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
  };
  vm.createContext(ctx);
  for (const f of ['data.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'data-events.js', 'engine.js', 'meta.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
  const G = window.G;
  G.UI = { toast() {} };
  // profil vétéran par défaut : toute la piste de déblocage est ouverte (audit 6.3) ; NEWBIE=1 : profil neuf, piste scellée
  if (G.Meta && !process.env.NEWBIE) G.Meta.noTrack = true;
  if (process.env.HPMUL) G.HP_MUL = Number(process.env.HPMUL);
  if (process.env.CYCHP) G.CYCLE_HP = Number(process.env.CYCHP);
  if (process.env.CYCFORCE) G.CYCLE_FORCE = Number(process.env.CYCFORCE);
  // essais de pente des paliers : BOSS_STEPS="5:1.07,7:1.07" BOSS_RAGE=1 ALTAR_DIM=0.2
  if (process.env.BOSS_STEPS) G.BOSS_HP_STEPS = process.env.BOSS_STEPS.split(',').map((s) => s.split(':').map(Number));
  if (process.env.BOSS_RAGE) G.BOSS_RAGE = Number(process.env.BOSS_RAGE);
  if (process.env.ALTAR_DIM) G.ALTAR_DIM = Number(process.env.ALTAR_DIM);
  if (process.env.PRESSURE) {
    G.PRESSURE = {};
    for (const s of process.env.PRESSURE.split(',')) {
      const [act, hp, dmg] = s.split(':').map(Number);
      G.PRESSURE[act] = { hp, dmg };
    }
  }
  if (process.env.LAST_BOSS_HP) G.LAST_BOSS_HP = Number(process.env.LAST_BOSS_HP);
  return G;
}

/** Joue un tour : couvre l'attaque annoncée, puis frappe. */
function playTurn(G, c) {
  let guard = 0;
  while (!c.over && guard++ < 30) {
    // comme un joueur : on abat d'abord l'ennemi le plus fragile
    const weakest = c.alive().reduce((a, b) => (b.hp + b.block < a.hp + a.block ? b : a), c.alive()[0]);
    if (weakest) c.setTarget(weakest.uid);
    const playable = c.hand.filter((k) => c.canPlay(k));
    if (!playable.length) break;
    const incoming = c.incomingRaw();
    const need = Math.max(0, incoming - c.p.block);
    const score = (k) => {
      const d = G.CARDS[k.id];
      const v = G.cardVals(k);
      const cost = Math.max(0.5, G.cardCost(k));
      let s = 0;
      if (d.type === 'pow') s += 30;
      if (v.d) s += (c.previewDamage(v.d) * (k.id === 'doubleTaille' ? 2 : 1)) / cost;
      if (v.b) s += (need > 0 ? Math.min(v.b, need) * 1.4 : v.b * 0.2) / cost;
      if (v.n || k.id === 'lameVitrail' || k.id === 'bastion') s += 4;
      if (k.id === 'ferContreFer') s += c.previewDamage(c.p.block) / cost;
      if (k.id === 'echoCloche') s += need > 0 ? c.p.block : 0;
      if (k.id === 'lumiereChoeur') s += c.p.hp < c.p.maxHp * 0.6 ? 8 : 0;
      // Écho de verre : à jouer avant une autre Attaque ou Technique, pas en dernier
      if (k.id === 'echoVerre') s += c.hand.some((o) => o !== k && G.CARDS[o.id].type !== 'pow' && G.cardCost(o) >= 0 && G.cardCost(o) <= c.ink - G.cardCost(k)) ? 20 : -20;
      if (v.u) s += (v.u * 1.6) / cost;
      if (v.h) s += c.p.hp < c.p.maxHp * 0.7 ? v.h / cost : 0;
      const hpCost = G.cardHp(k);
      if (hpCost) s -= c.p.hp < c.p.maxHp * 0.35 ? 50 : hpCost * 0.6;
      // achever l'ennemi
      if (v.d && c.previewDamage(v.d) >= c.e.hp + c.e.block) s += 100;
      return s;
    };
    playable.sort((a, b) => score(b) - score(a));
    c.play(playable[0]);
  }
}

function fight(G, enemyId) {
  const c = new G.Combat(enemyId);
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
  return c.won;
}

// préférence simple : rares, puis peu communes, puis attaques fortes
// à rareté égale, une carte du héros vaut mieux qu'une carte incolore (synergie)
const rankOf = (G) => (id) => ({ r: 3, u: 2, c: 1 }[G.CARDS[id].rarity] || 0) - (G.CARDS[id].hero === 'neutre' ? 0.5 : 0);

function reward(G, boost) {
  const R = G.Run;
  const ch = R.cardChoices(3, boost || 0);
  const rank = rankOf(G);
  ch.sort((a, b) => rank(b) - rank(a));
  if (Math.random() < 0.85) R.addCard(ch[0]);
}

/** Offre de vitrail : on choisit parmi deux, de préférence un rare. */
function vitrailOffer(G, ch) {
  if (process.env.NOVIT) return;
  const R = G.Run;
  ch = ch.slice();
  ch.sort((a, b) => (G.VITRAUX[b].rarity === 'r' ? 1 : 0) - (G.VITRAUX[a].rarity === 'r' ? 1 : 0));
  R.gainVitrail(ch[0]);
}

function runOnce(G) {
  const R = G.Run;
  R.newRun(HERO, Number(process.env.PALIER) || 0, [], { mut: process.env.MUT, build: process.env.BUILD }); // MUT=id : mutateur, BUILD=id : voie de départ
  if (process.env.FORCER) process.env.FORCER.split(',').forEach((id) => R.gainRelic(id)); // FORCER=id,id : relique(s) dès le départ
  // choix de départ des compétences : comme pour les récompenses
  while (R.run.prep && R.run.prep.length) R.takePrep(R.run.prep[0].cards.slice().sort((a, b) => rankOf(G)(b) - rankOf(G)(a))[0]);
  if (process.env.FORCEV) {
    R.gainVitrail(process.env.FORCEV);
    if (process.env.LVL) R.run.vitraux[0].lvl = 1;
  }
  const cycles = Number(process.env.CYCLES) || 0; // CYCLES=n : poursuit n boucles de l'ascension sans fin
  const rooms = []; // PV perdus dans chaque salle de combat : { act, step, lost, max }
  for (let act = 1; act <= 3 + cycles * 3; act++) {
    R.run.cycle = Math.floor((act - 1) / 3);
    const realAct = ((act - 1) % 3) + 1;
    R.run.act = realAct;
    R.autoEquip();
    const pool = G.ACT_POOLS[realAct];
    // une meute rude par acte (audit 4.3 : 2 ou 3 sur chaque carte, à partir du 3e étage ; un chemin en croise une en moyenne)
    const plan = ['combat', process.env.NORUDE ? 'combat' : 'rude', Math.random() < 0.5 ? 'event' : 'combat', 'elite', 'altar', 'boss'];
    for (let step of plan) {
      const rude = step === 'rude';
      if (rude) step = 'combat';
      if (step === 'combat' || step === 'elite' || step === 'boss') {
        const only = process.env.ONLY; // ONLY=id : force cet ennemi (ou ce gardien) quand il appartient à l'acte
        const loners = pool.normal.filter((x) => !G.ENEMIES[x].pack);
        let id = step === 'boss' ? R.bossOf(realAct) : step === 'elite' ? G.pick(pool.elite) : G.pick(pool.normal);
        if (only && G.ENEMIES[only] && G.ENEMIES[only].act === realAct) {
          const d = G.ENEMIES[only];
          if ((step === 'boss' && d.boss) || (step === 'elite' && d.elite) || (step === 'combat' && !d.boss && !d.elite)) id = only;
        }
        // meutes et escortes, comme dans le jeu
        if (rude) {
          const ids = G.ENEMIES[id].pack ? [id, id, id] : [id, G.pick(loners), G.pick(loners)];
          id = ids.map((x) => ({ id: x, minion: 'rude3' }));
        } else if (step === 'combat' && G.ENEMIES[id].pack) {
          id = [0, 1, 2].map(() => ({ id, minion: 'pack3' }));
        } else if (step === 'combat' && Math.random() < GROUPS * 0.3) {
          const n = Math.random() < 0.5 ? 2 : 3;
          id = Array.from({ length: n }, () => ({ id: G.pick(loners), minion: 'pack' + n }));
        } else if (step === 'elite' && Math.random() < GROUPS * 0.45) {
          id = [{ id }].concat(Array.from({ length: Math.random() < 0.8 ? 1 : 2 }, () => ({ id: G.pick(loners), minion: 'escort' })));
        }
        const hp0 = R.run.hp;
        const won = fight(G, id);
        const room = rude ? 'rude' : step;
        rooms.push({ act: realAct, cycle: R.run.cycle, step: room, lost: won ? Math.max(0, hp0 - R.run.hp) : hp0, max: R.run.maxHp, won });
        if (!won) return { won: false, act: realAct, step: room, cycle: R.run.cycle, rooms };
        R.gainGold(step === 'elite' ? 30 : step === 'boss' ? 60 : rude ? 23 : 15);
        for (const fx of R.effects()) if (fx.combatEnd) fx.combatEnd(R.run);
        reward(G, step === 'elite' ? 0.1 : step === 'boss' ? 1 : rude ? 0.15 : 0);
        const offer = step === 'boss' && realAct === 3 && !cycles ? null : R.vitrailOffer(step);
        if (offer) vitrailOffer(G, offer);
        if (step === 'elite') R.gainRandomRelic();
        if (step === 'boss') {
          const bossRelics = R.relicPool(['boss']);
          if (bossRelics.length) R.gainRelic(G.pick(bossRelics));
          R.heal(R.run.maxHp);
        }
      } else if (step === 'altar') {
        if (R.run.hp < R.run.maxHp * 0.7 && R.altarHeal() > 0) R.heal(R.altarHeal());
        else if (R.run.vitraux.some((v) => !v.lvl)) R.reviveVitrail(R.run.vitraux.findIndex((v) => !v.lvl));
        else R.upgradeRandom(1);
      } else if (step === 'event') {
        R.heal(10);
      }
      // marchand implicite : une amélioration de temps en temps
      if (Math.random() < 0.15) R.upgradeRandom(1);
    }
  }
  return { won: true, hp: R.run.hp, rooms };
}

module.exports = { load, playTurn, fight, runOnce };
if (require.main === module) main();

function main() {
const N = Number(process.argv[2]) || 400;
console.log('Héros :', HERO);
const G = load();
let wins = 0;
let lost = 0;
let lostBoss = 0;
const deaths = {};
const tension = {};
for (let i = 0; i < N; i++) {
  const r = runOnce(G);
  if (r.won) wins++;
  else {
    const k = `${r.cycle ? 'boucle ' + r.cycle + ' ' : ''}acte ${r.act} (${r.step})`;
    deaths[k] = (deaths[k] || 0) + 1;
    lost++;
    if (r.step === 'boss') lostBoss++;
  }
  for (const m of r.rooms) {
    const k = `${m.cycle ? 'boucle ' + m.cycle + ' ' : ''}acte ${m.act} ${{ combat: 'combat ordinaire', rude: 'meute rude', elite: 'élite', boss: 'gardien' }[m.step]}`;
    const t = (tension[k] = tension[k] || { n: 0, lost: 0, share: 0, rude: 0, deaths: 0 });
    t.n++;
    t.lost += m.lost;
    t.share += m.lost / m.max;
    if (m.lost >= m.max * 0.25) t.rude++;
    if (!m.won) t.deaths++;
  }
}
console.log(`Victoires : ${wins}/${N} (${((wins / N) * 100).toFixed(1)} %)`);
Object.keys(deaths)
  .sort()
  .forEach((k) => console.log(`  morts en ${k} : ${deaths[k]}`));
// second audit 4.2 : le chemin compte si l'on peut aussi tomber ailleurs que devant un gardien
const away = lost ? ((lost - lostBoss) / lost) * 100 : 0;
console.log(`Défaites hors gardiens : ${lost - lostBoss}/${lost} (${away.toFixed(1)} %)`);
// courbe de tension : ce que coûte chaque salle, et la part des salles qui coûtent plus d'un quart des PV max
console.log('PV perdus par salle (moyenne, part des PV max, salles à plus de 25 % des PV max, défaites) :');
Object.keys(tension)
  .sort()
  .forEach((k) => {
    const t = tension[k];
    const pct = (x) => ((x / t.n) * 100).toFixed(0).padStart(3) + ' %';
    console.log(`  ${k.padEnd(26)} ${(t.lost / t.n).toFixed(1).padStart(5)} PV  ${pct(t.share)}   rudes ${pct(t.rude)}   défaites ${t.deaths}  (${t.n} salles)`);
  });
const min = Number(process.env.HORS_GARDIENS_MIN);
if (min && away < min) {
  console.log(`ÉCHEC : moins de ${min} % des défaites hors gardiens.`);
  process.exitCode = 1;
}
}
