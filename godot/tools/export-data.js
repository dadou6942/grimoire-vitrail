#!/usr/bin/env node
/* Exporte les données du jeu web (js/data.js, js/engine.js, js/meta.js) vers godot/data/*.json.
 * Les fonctions JavaScript (effets, IA) sont remplacées par leur traduction déclarative (effects.js).
 * Le script échoue si une fonction n'a pas de traduction : rien ne peut être oublié en silence.
 * Usage : node godot/tools/export-data.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { loadWeb } = require('./load-web.js');
const FX = require('./effects.js');

const OUT = path.join(__dirname, '..', 'data');
const errors = [];
const fail = (msg) => errors.push(msg);

const G = loadWeb();

/** Copie un objet sans ses fonctions ; renvoie aussi la liste des clés-fonctions rencontrées. */
function plain(obj) {
  const out = {};
  const fns = [];
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'function') fns.push(k);
    else if (k !== 'def') out[k] = v;
  }
  return { out, fns };
}

/** Vérifie que chaque crochet-fonction a sa traduction, et l'ajoute sous `hooks`. */
function withHooks(kind, id, obj, table) {
  const { out, fns } = plain(obj);
  const tr = table[id];
  if (!tr) {
    fail(`${kind} « ${id} » : aucune traduction dans effects.js`);
    return out;
  }
  for (const k of fns) if (!tr[k]) fail(`${kind} « ${id} » : crochet ${k} non traduit`);
  for (const k of Object.keys(tr)) if (!fns.includes(k)) fail(`${kind} « ${id} » : crochet ${k} traduit mais absent du jeu web`);
  if (Object.keys(tr).length) out.hooks = tr;
  return out;
}

// ---------------------------------------------------------------- cartes
const cards = {};
for (const [id, def] of Object.entries(G.CARDS)) {
  const { out } = plain(def);
  if (!(id in FX.CARDS)) fail(`carte « ${id} » : aucun effet dans effects.js`);
  if (def.play && !FX.CARDS[id].length) fail(`carte « ${id} » : effet vide`);
  out.effects = FX.CARDS[id] || [];
  if (def.preview) {
    if (!FX.PREVIEW[id]) fail(`carte « ${id} » : aperçu non traduit`);
    out.preview = FX.PREVIEW[id];
  }
  cards[id] = out;
}
for (const id of Object.keys(FX.CARDS)) if (!G.CARDS[id]) fail(`effects.js : carte inconnue « ${id} »`);

// ---------------------------------------------------------------- IA ennemie
/** Décrit l'IA : cycle détecté automatiquement, ou tirage au sort (effects.js), vérifié dans les deux cas. */
function describeAi(id, def) {
  const e = { st: {}, hp: 1, maxHp: 1 };
  const lo = () => 0;
  const hi = () => 0.999;
  const seqLo = [];
  const seqHi = [];
  for (let t = 0; t < 120; t++) {
    seqLo.push(def.ai(e, t, lo));
    seqHi.push(def.ai(e, t, hi));
  }
  for (const k of seqLo.concat(seqHi)) if (!def.moves[k]) fail(`ennemi « ${id} » : coup inconnu ${k}`);
  const random = seqLo.some((k, t) => k !== seqHi[t]);
  if (!random) {
    let p = 1;
    while (p < 60 && !seqLo.every((k, t) => k === seqLo[t % p])) p++;
    if (p >= 60) fail(`ennemi « ${id} » : IA non périodique`);
    return { type: 'cycle', seq: seqLo.slice(0, p) };
  }
  const ai = FX.AI[id];
  if (!ai) {
    fail(`ennemi « ${id} » : IA aléatoire non traduite`);
    return null;
  }
  for (let t = 0; t < 120; t++) {
    const expLo = t === 0 && ai.first ? ai.first : ai.yes;
    const expHi = t === 0 && ai.first ? ai.first : ai.no;
    if (seqLo[t] !== expLo || seqHi[t] !== expHi) fail(`ennemi « ${id} » : traduction de l'IA incorrecte au tour ${t}`);
  }
  return ai;
}
const enemies = {};
for (const [id, def] of Object.entries(G.ENEMIES)) {
  const { out } = plain(def);
  out.ai = describeAi(id, def);
  enemies[id] = out;
}

// ---------------------------------------------------------------- reliques, pactes, compétences, fioles
const relics = {};
for (const [id, def] of Object.entries(G.RELICS)) relics[id] = withHooks('relique', id, def, FX.RELICS);
const pacts = {};
for (const [id, def] of Object.entries(G.PACTS)) pacts[id] = withHooks('pacte', id, def, FX.PACTS);
const skills = {};
for (const [id, def] of Object.entries(G.SKILL_NODES)) skills[id] = withHooks('compétence', id, def, FX.SKILLS);
const trees = {};
for (const [hero, branches] of Object.entries(G.TREES)) {
  trees[hero] = branches.map((b) => ({ name: b.name, nodes: b.nodes.map((n) => n.id) }));
}
const potions = {};
for (const [id, def] of Object.entries(G.POTIONS)) {
  const { out } = plain(def);
  if (!FX.POTIONS[id]) fail(`fiole « ${id} » : effet non traduit`);
  out.effects = FX.POTIONS[id] || [];
  potions[id] = out;
}

// ---------------------------------------------------------------- événements
const events = G.EVENTS.map((ev) => {
  const tr = FX.EVENTS[ev.id];
  if (!tr) fail(`événement « ${ev.id} » : non traduit`);
  if (tr && tr.length !== ev.choices.length) fail(`événement « ${ev.id} » : nombre de choix différent`);
  return {
    id: ev.id, title: ev.title, art: ev.art, pal: ev.pal, text: ev.text,
    choices: ev.choices.map((ch, i) => {
      const t = (tr && tr[i]) || [];
      const ops = Array.isArray(t) ? t : t.do;
      const cond = Array.isArray(t) ? null : t.cond;
      if (!!ch.cond !== !!cond) fail(`événement « ${ev.id} » choix ${i} : condition manquante ou en trop`);
      return Object.assign({ label: ch.label, detail: ch.detail, do: ops }, cond ? { cond } : {});
    }),
  };
});

// ---------------------------------------------------------------- transformations
const ench = {};
for (const [id, def] of Object.entries(G.ENCH)) {
  const { out, fns } = plain(def);
  const tr = FX.ENCH[id];
  if (!tr) fail(`transformation « ${id} » : non traduite`);
  for (const k of fns) if (!tr || !tr[k]) fail(`transformation « ${id} » : ${k} non traduit`);
  Object.assign(out, tr || {});
  ench[id] = out;
}

// ---------------------------------------------------------------- règles diverses
const rules = {
  floors: G.Run.FLOORS,
  paliers: G.Run.PALIERS,
  mods: G.MODS,
  minion: { pack2: { hp: 0.6, dmg: 0.6 }, pack3: { hp: 0.45, dmg: 0.45 }, escort: { hp: 0.3, dmg: 0.4 } },
  maxLevel: G.Meta.MAX_LEVEL,
  achievements: G.ACH.map((a) => {
    const { out } = plain(a);
    if (!FX.ACH[a.id]) fail(`succès « ${a.id} » : condition non traduite`);
    out.cond = FX.ACH[a.id];
    return out;
  }),
  pactOrder: Object.keys(G.PACTS),
};
verifyAchievements();

/** Petit évaluateur JS du langage d'expressions (le même que scripts/core/effects.gd), pour les succès. */
function evalExpr(x, vars) {
  if (typeof x === 'number' || typeof x === 'boolean') return x;
  if (typeof x === 'string') return x;
  const [op, a, b] = x;
  const v = (y) => evalExpr(y, vars);
  switch (op) {
    case 'var': return vars[a];
    case 'and': return x.slice(1).every((y) => !!v(y));
    case 'or': return x.slice(1).some((y) => !!v(y));
    case 'not': return !v(a);
    case '==': return v(a) === v(b);
    case '>=': return v(a) >= v(b);
    case '<': return v(a) < v(b);
    case '>': return v(a) > v(b);
  }
  throw new Error('opérateur ' + op);
}

/** Compare chaque condition de succès au jeu web sur des situations tirées au hasard. */
function verifyAchievements() {
  const R = G.Run;
  const M = G.Meta;
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const heroes = Object.keys(G.HEROES);
  for (let i = 0; i < 4000; i++) {
    const k = pick(['combat', 'run', 'tick']);
    const type = pick(['combat', 'elite', 'boss']);
    const won = rnd() < 0.5;
    const pacts = Object.keys(G.PACTS).slice(0, Math.floor(rnd() * 4));
    const palier = Math.floor(rnd() * 6);
    const n = 1 + Math.floor(rnd() * 3);
    const cs = { maxBlock: pick([0, 49, 50, 80]), burn: pick([0, 39, 40, 55]), paid: pick([0, 24, 25, 40]), hpLost: pick([0, 0, 3]), cards: {} };
    const cturn = pick([1, 1, 2, 5]);
    const stats = { kills: pick([0, 99, 100, 150]), potions: pick([0, 9, 10]), ench: pick([0, 4, 5]), heroes: {} };
    for (const h of heroes) if (rnd() < 0.7) stats.heroes[h] = { runs: 1, wins: rnd() < 0.6 ? 1 : 0, bestAct: 1 };
    const xps = {};
    for (const h of heroes) xps[h] = { xp: pick([0, 200, 600, 1000, 3000]), alloc: [] };
    const gold = pick([0, 299, 300, 500]);
    const hasRun = rnd() < 0.8;
    R.meta = R.migrateMeta({ stats, heroes: xps });
    M.stats();
    R.run = hasRun ? { gold, pacts, palier, stats: {} } : null;
    const ev = { k, type, won, run: { pacts, palier }, c: { enemies: new Array(n), stats: cs, turn: cturn } };
    const vars = {
      k, type, won, pacts: pacts.length, palier, enemies: n, maxBlock: cs.maxBlock, burn: cs.burn, paid: cs.paid, hpLost: cs.hpLost, cturn,
      kills: stats.kills, potions: stats.potions, ench: stats.ench, gold: hasRun ? gold : 0,
      maxLevel: Math.max(...heroes.map((h) => M.levelOf(xps[h].xp).level)),
      trio: heroes.every((h) => stats.heroes[h] && stats.heroes[h].wins > 0),
    };
    for (const a of G.ACH) {
      let exp;
      try { exp = !!a.check(ev); } catch { exp = false; }
      const got = !!evalExpr(FX.ACH[a.id], vars);
      if (exp !== got) {
        fail(`succès « ${a.id} » : traduction différente du jeu web (${JSON.stringify(vars)})`);
        return;
      }
    }
  }
}

if (errors.length) {
  console.error('Export interrompu :\n  - ' + errors.join('\n  - '));
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
const write = (name, data) => fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(data, null, 1) + '\n');
write('cards', cards);
write('heroes', G.HEROES);
write('status', G.STATUS);
write('enemies', enemies);
write('acts', G.ACT_POOLS);
write('relics', relics);
write('potions', potions);
write('events', events);
write('ench', ench);
write('pacts', pacts);
write('skills', { nodes: skills, trees });
write('rules', rules);
console.log(`Export terminé : ${Object.keys(cards).length} cartes, ${Object.keys(enemies).length} ennemis, ${Object.keys(relics).length} reliques, ${events.length} événements → ${path.relative(process.cwd(), OUT)}`);
