#!/usr/bin/env node
/* Pente des paliers : taux de victoire du bot, sans compétence, à chaque palier et pour chaque héros.
 * Un palier ne doit pas diviser par plus de deux le taux du palier précédent : la difficulté monte par marches
 * régulières, pas par une falaise. Pour ne pas échouer sur le seul hasard, une chute n'est retenue que si elle est
 * aussi statistiquement nette (test de deux proportions, z > 3 : aux taux de quelques pour cent des hauts paliers,
 * le hasard seul donne souvent z > 2 ; l'ancienne falaise du palier 5 donnait z = 4,5 à 7,5 sur 1 000 parties).
 * Usage : node tools/paliers.js [parties par case] [héros…]   (par défaut : 400 parties, les trois héros)
 *         PALIERS_CHECK=1 node tools/paliers.js 300           → code de sortie 1 si un palier divise le taux par plus de deux */
'use strict';
const N = Number(process.argv[2]) || 400;
const heroes = process.argv.slice(3).length ? process.argv.slice(3) : ['chevalier', 'sorciere', 'saigneur'];
const CHECK = process.env.PALIERS_CHECK === '1';
// hasard reproductible (SEED=… pour un autre tirage) : la CI donne le même verdict à chaque passage d'un même code
let seed = Number(process.env.SEED) || 20261209;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let failed = 0;
const rows = [];
for (const hero of heroes) {
  process.argv[3] = hero;
  delete require.cache[require.resolve('./balance.js')];
  const B = require('./balance.js');
  const G = B.load();
  const top = G.Run.PALIERS.length - 1;
  const wins = [];
  for (let p = 0; p <= top; p++) {
    process.env.PALIER = String(p);
    let w = 0;
    for (let i = 0; i < N; i++) {
      G.Run.meta.ach = {};
      G.Meta.hero(hero).alloc = [];
      if (B.runOnce(G).won) w++;
    }
    wins.push(w);
  }
  const pct = wins.map((w) => (w / N) * 100);
  rows.push([hero, pct]);
  console.log(`${hero.padEnd(10)} ${pct.map((x) => x.toFixed(1).padStart(5)).join(' ')}`);
  for (let p = 1; p <= top; p++) {
    const a = wins[p - 1];
    const b = wins[p];
    if (b * 2 >= a) continue;
    // test de deux proportions (mêmes effectifs) : la chute est-elle plus grande que le hasard ?
    const pool = (a + b) / (2 * N);
    const se = Math.sqrt(pool * (1 - pool) * (2 / N));
    const z = se > 0 ? (a - b) / N / se : 0;
    if (z > 3) {
      console.log(`  ÉCHEC : du palier ${p - 1} au palier ${p}, ${hero} passe de ${pct[p - 1].toFixed(1)} % à ${pct[p].toFixed(1)} % (÷${b ? (a / b).toFixed(1) : '∞'}, z = ${z.toFixed(1)})`);
      failed++;
    }
  }
}
console.log(`(${N} parties par case, palier 0 à ${rows.length ? rows[0][1].length - 1 : 0}, sans compétence)`);
process.exit(CHECK && failed ? 1 : 0);
