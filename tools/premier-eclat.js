#!/usr/bin/env node
/* À quel combat de la partie vient le premier Éclat de la rosace ? Profil neuf, bot d'équilibrage.
 * Le premier combat est joué comme le combat guidé (second audit 1.1) : la main et la rosace d'une goutte
 * du jeu (Combat#guided), contre un ennemi seul comme sur la carte, et un joueur qui suit les bulles : au tour 1,
 * une Attaque puis une Armure, et il garde l'Encre qui reste ; au tour 2, les couleurs qui manquent à la rosace.
 * Ensuite le bot joue à sa guise. GUIDE=0 : sans combat guidé (le bot seul, premier combat comme tools/balance.js).
 * Usage : node tools/premier-eclat.js [parties] [héros…]   (par défaut : 300 parties, les trois héros)
 *         PREMIER_MIN=50 node tools/premier-eclat.js 300  → échoue si moins de 50 % des parties ont leur
 *                                                           premier Éclat au plus tard au 2e combat */
'use strict';
process.env.NEWBIE = '1';
const N = Number(process.argv[2]) || 300;
const heroes = process.argv.slice(3).length ? process.argv.slice(3) : ['chevalier', 'sorciere', 'saigneur'];
const GUIDE = process.env.GUIDE !== '0';
const MIN = process.env.PREMIER_MIN !== undefined ? Number(process.env.PREMIER_MIN) : null;
// hasard reproductible (SEED=… pour un autre tirage)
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
  const P = G.Combat.prototype;
  const { start, play, canPlay } = P;
  let idx = 0;
  let first = 0;
  // comme la carte du jeu (Run : étage 0) : le premier combat oppose un ennemi seul, jamais une meute
  const Base = G.Combat;
  const loners = G.ACT_POOLS[1].normal.filter((x) => !G.ENEMIES[x].pack);
  G.Combat = class extends Base {
    constructor(spec, ...rest) {
      if (GUIDE && idx === 0 && (Array.isArray(spec) || G.ENEMIES[spec].pack)) spec = G.pick(loners);
      super(spec, ...rest);
    }
  };
  P.start = function () {
    idx++;
    // comme l'interface : seul un premier combat contre un ennemi unique est guidé
    if (GUIDE && idx === 1 && this.enemies.length === 1) {
      this.guided();
      this.followGuide = true;
    }
    return start.apply(this, arguments);
  };
  // tour 1 du combat guidé : une Attaque, puis une carte d'Armure, puis on garde l'Encre ;
  // tour 2, rosace éveillée : d'abord les couleurs qui manquent à la rosace, comme le dit la bulle
  P.canPlay = function (k) {
    if (!canPlay.apply(this, arguments)) return false;
    if (!this.followGuide || this.turn > 2) return true;
    const d = G.CARDS[k.id];
    if (this.turn === 2) {
      if (!this.awake || this.eclat || this.prism.includes(d.type)) {
        const missing = (o) => !this.prism.includes(G.CARDS[o.id].type) && canPlay.call(this, o);
        return !this.awake || this.eclat || !this.hand.some(missing);
      }
      return true;
    }
    if (this.stats.played === 0) return d.type === 'atk';
    if (this.stats.played === 1) return d.type === 'skl' && G.cardVals(k).b > 0;
    return false;
  };
  P.play = function () {
    const was = this.eclat;
    const r = play.apply(this, arguments);
    if (!was && this.eclat && !first) first = idx;
    return r;
  };
  const by = {};
  let never = 0;
  const firsts = [];
  for (let i = 0; i < N; i++) {
    idx = 0;
    first = 0;
    B.runOnce(G);
    if (first) {
      firsts.push(first);
      by[first] = (by[first] || 0) + 1;
    } else never++;
  }
  Object.assign(P, { start, play, canPlay });
  G.Combat = Base;
  firsts.sort((a, b) => a - b);
  const cum = (k) => {
    let s = 0;
    for (let j = 1; j <= k; j++) s += by[j] || 0;
    return (s / N) * 100;
  };
  const med = firsts.length > N / 2 ? firsts[Math.floor(N / 2)] : '—';
  console.log(`${hero.padEnd(10)} premier Éclat${GUIDE ? ' (combat guidé)' : ''} : au 1er combat ${cum(1).toFixed(0)} %, au plus tard au 2e ${cum(2).toFixed(0)} %, au 5e ${cum(5).toFixed(0)} % · médiane au combat n° ${med} · jamais ${((never / N) * 100).toFixed(0)} %`);
  if (MIN !== null && cum(2) < MIN) {
    console.log(`  ÉCHEC : ${cum(2).toFixed(0)} % des parties ont leur premier Éclat au plus tard au 2e combat (minimum ${MIN} %)`);
    failed++;
  }
}
if (failed) process.exit(1);
