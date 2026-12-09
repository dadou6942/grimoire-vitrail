#!/usr/bin/env node
/* Fréquence de l'Éclat de la rosace (Attaque + Technique + Pouvoir dans le même tour),
 * mesurée avec le bot d'équilibrage sur des parties complètes.
 * Usage : node tools/eclat.js [parties] [héros…]   (par défaut : 200 parties, les trois héros)
 *         ECLAT_MIN=40 ECLAT_MAX=60 node tools/eclat.js 120   → échoue hors de la fourchette (pour 100 combats)
 *         ECLAT_SHARE_MIN=30 ECLAT_SHARE_MAX=65 …               → idem pour la part des combats qui ont au moins un Éclat
 *         ECLAT_HIDE=id,id node tools/eclat.js 300 saigneur    → sans ces cartes dans le tirage */
'use strict';
const N = Number(process.argv[2]) || 200;
const heroes = process.argv.slice(3).length ? process.argv.slice(3) : ['chevalier', 'sorciere', 'saigneur'];
const MIN = process.env.ECLAT_MIN !== undefined ? Number(process.env.ECLAT_MIN) : null;
const MAX = process.env.ECLAT_MAX !== undefined ? Number(process.env.ECLAT_MAX) : null;
const SHARE_MIN = process.env.ECLAT_SHARE_MIN !== undefined ? Number(process.env.ECLAT_SHARE_MIN) : null;
const SHARE_MAX = process.env.ECLAT_SHARE_MAX !== undefined ? Number(process.env.ECLAT_SHARE_MAX) : null;
// hasard reproductible (SEED=… pour un autre tirage) : la vérification de la CI ne dépend pas de la chance
let seed = Number(process.env.SEED) || 20261209;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let failed = 0;
for (const hero of heroes) {
  process.argv[3] = hero;
  delete require.cache[require.resolve('./balance.js')];
  const B = require('./balance.js');
  const G = B.load();
  // variantes à comparer : ROS_NEED=3 ROS_CAP=3 (ROS_NEED=0 : sans Encre dormante)
  if (process.env.ROS_NEED !== undefined) G.ROSACE.need = Number(process.env.ROS_NEED);
  if (process.env.ROS_CAP !== undefined) G.ROSACE.cap = Number(process.env.ROS_CAP);
  // ECLAT_HIDE=id,id : retire ces cartes du tirage (pour voir lesquelles rendent l'Éclat trop facile)
  if (process.env.ECLAT_HIDE) for (const id of process.env.ECLAT_HIDE.split(',')) if (G.CARDS[id]) G.CARDS[id].legacy = true;
  const stat = { combats: 0, turns: 0, eclats: 0, withEclat: 0, pow: 0, wins: 0, long: 0 };
  const P = G.Combat.prototype;
  const { start, startTurn, play, finish } = P;
  P.start = function () {
    stat.combats++;
    this.__eclats = 0;
    return start.apply(this, arguments);
  };
  P.startTurn = function () {
    stat.turns++;
    return startTurn.apply(this, arguments);
  };
  P.play = function (card) {
    const was = this.eclat;
    if (G.CARDS[card.id].type === 'pow') stat.pow++;
    const r = play.apply(this, arguments);
    if (!was && this.eclat) {
      stat.eclats++;
      this.__eclats++;
    }
    return r;
  };
  P.finish = function () {
    if (this.__eclats) stat.withEclat++;
    if (this.turn >= 3) stat.long++;
    return finish.apply(this, arguments);
  };
  for (let i = 0; i < N; i++) if (B.runOnce(G).won) stat.wins++;
  Object.assign(P, { start, startTurn, play, finish });
  const per100 = (stat.eclats / stat.combats) * 100;
  const share = (stat.withEclat / stat.combats) * 100;
  console.log(
    `${hero.padEnd(10)} ${String(stat.combats).padStart(5)} combats · ${(stat.turns / stat.combats).toFixed(1)} tours en moyenne · ${((stat.long / stat.combats) * 100).toFixed(0)} % atteignent le 3e tour · ` +
      `Éclats : ${per100.toFixed(1)} pour 100 combats (${share.toFixed(0)} % des combats en ont au moins un) · Pouvoirs joués : ${(stat.pow / stat.combats).toFixed(2)} par combat · victoires ${((stat.wins / N) * 100).toFixed(1)} %`
  );
  if ((MIN !== null && per100 < MIN) || (MAX !== null && per100 > MAX)) {
    console.log(`  ÉCHEC : ${per100.toFixed(1)} Éclats pour 100 combats, hors de la fourchette ${MIN} à ${MAX}.`);
    failed++;
  }
  // la cible de l'audit (4.1) : un Éclat dans 40 à 60 % des combats ; le bot ne le vise pas, d'où une marge
  if ((SHARE_MIN !== null && share < SHARE_MIN) || (SHARE_MAX !== null && share > SHARE_MAX)) {
    console.log(`  ÉCHEC : un Éclat dans ${share.toFixed(0)} % des combats, hors de la fourchette ${SHARE_MIN} à ${SHARE_MAX} %.`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
