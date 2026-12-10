#!/usr/bin/env node
/* Poids de l'arbre de compétences : taux de victoire du bot sans compétence, nœud par nœud et avec l'arbre complet.
 * Chaque partie part de la même méta (aucun succès), pour que les déblocages en cours de série ne faussent rien.
 * Usage : node tools/skills.js [parties] [héros…]          (par défaut : 600 parties, les trois héros, palier 0)
 *         PALIER=5 node tools/skills.js 600 chevalier      → à un autre palier
 *         NODES=0 node tools/skills.js 600                 → sans le détail nœud par nœud (plus rapide)
 *         SKILLS_MAX=25 node tools/skills.js 400           → échoue si l'arbre complet ajoute plus de 25 points */
'use strict';
const N = Number(process.argv[2]) || 600;
const heroes = process.argv.slice(3).length ? process.argv.slice(3) : ['chevalier', 'sorciere', 'saigneur'];
const MAX = process.env.SKILLS_MAX !== undefined ? Number(process.env.SKILLS_MAX) : null;
const detail = process.env.NODES !== '0';
// hasard reproductible (SEED=… pour un autre tirage), repris au début de chaque héros : la CI donne le même verdict
// à chaque passage d'un même code, et `node tools/skills.js 400 chevalier` redonne la ligne du Chevalier de la CI
const SEED = Number(process.env.SEED) || 20261209;
let seed = SEED;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
process.env.PALIER = process.env.PALIER || '0';
let failed = 0;
for (const hero of heroes) {
  seed = SEED;
  process.argv[3] = hero;
  delete require.cache[require.resolve('./balance.js')];
  const B = require('./balance.js');
  const G = B.load();
  const ids = G.TREES[hero].flatMap((br) => br.nodes.map((n) => n.id));
  const rate = (alloc) => {
    const h = G.Meta.hero(hero);
    let w = 0;
    for (let i = 0; i < N; i++) {
      G.Run.meta.ach = {};
      h.alloc = alloc.slice();
      if (B.runOnce(G).won) w++;
    }
    return (w / N) * 100;
  };
  const sign = (x) => (x >= 0 ? '+' : '') + x.toFixed(1);
  const base = rate([]);
  console.log(`${hero} · palier ${process.env.PALIER} · ${N} parties par cas · sans compétence : ${base.toFixed(1)} %`);
  if (detail) {
    for (const br of G.TREES[hero]) {
      for (const n of br.nodes) {
        const r = rate([n.id]);
        console.log(`  ${br.name.padEnd(9)} ${n.name.padEnd(22)} ${r.toFixed(1).padStart(5)} %  (${sign(r - base)})`);
      }
    }
  }
  const full = rate(ids);
  console.log(`  arbre complet (${ids.length} nœuds) : ${full.toFixed(1)} %  (${sign(full - base)} points)`);
  if (MAX !== null && full - base > MAX) {
    console.log(`  ÉCHEC : l'arbre complet ajoute ${(full - base).toFixed(1)} points, plus que ${MAX}.`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
