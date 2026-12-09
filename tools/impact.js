#!/usr/bin/env node
/* Poids de chaque carte et de chaque relique : le bot part avec une copie de la carte en plus dans son paquet de
 * départ (ou avec la relique), et on compare son taux de victoire à la référence (même héros, sans rien de plus).
 * À relancer à chaque version : les objets hors norme (au-delà de +25 points, ou sous −5) sont à reprendre.
 * Usage : node tools/impact.js [cards|relics|all] [parties par ligne] [héros…]   (par défaut : all, 500, les trois)
 *         IMPACT_CHECK=1 node tools/impact.js all 500   → code de sortie 1 s'il reste un objet hors norme
 *         IMPACT_ONLY=trinite,morsure node tools/impact.js   → ne mesure que ces objets (après une retouche)
 *         IMPACT_ACT=2 node tools/impact.js cards   → l'objet n'arrive qu'au début de l'acte 2 (cartes qui demandent un paquet déjà construit)
 * Les reliques de gardien ne s'obtiennent qu'après le premier gardien : on les donne toujours au début de l'acte 2.
 * Marge : à 500 parties par ligne, environ ±4 points (à 95 %) ; la référence est jouée trois fois plus. Sur 80 objets par
 * héros, quelques-uns franchiraient les seuils par simple hasard : chaque objet signalé est donc remesuré sur 4 fois plus
 * de parties (nouvelle référence 12 fois plus longue), et seuls ceux que cette confirmation garde hors norme sont retenus.
 * Le hasard est reproductible (SEED=… pour un autre tirage). Le bot préfère les cartes rares, ne vise pas l'Éclat et
 * joue les cartes à effet de zone comme s'il n'y avait qu'un ennemi : ces écarts disent où regarder, pas le dernier mot. */
'use strict';
const WHAT = ['cards', 'relics', 'all'].includes(process.argv[2]) ? process.argv[2] : 'all';
const N = Number(process.argv[3]) || 500;
const heroes = process.argv.slice(4).length ? process.argv.slice(4) : ['chevalier', 'sorciere', 'saigneur'];
const CHECK = process.env.IMPACT_CHECK === '1';
const ONLY = process.env.IMPACT_ONLY ? process.env.IMPACT_ONLY.split(',') : null;
const LATE = Number(process.env.IMPACT_ACT) === 2;
const HI = 25;
const LO = -5;
let seed = Number(process.env.SEED) || 20261209;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const out = [];
for (const hero of heroes) {
  process.argv[3] = hero; // balance.js lit le héros ici
  delete require.cache[require.resolve('./balance.js')];
  const B = require('./balance.js');
  const G = B.load();
  const R = G.Run;
  const newRun = R.newRun;
  let extra = null;
  const late = () => LATE || (extra.relic && G.RELICS[extra.relic].rarity === 'boss');
  const give = () => {
    if (extra.card) R.addCard(extra.card);
    if (extra.relic) R.gainRelic(extra.relic);
  };
  R.newRun = function (...a) {
    const r = newRun.apply(this, a);
    if (extra && !late()) give();
    return r;
  };
  // au début de l'acte 2 (une relique de gardien s'ajoute à celle que le bot a tirée après le premier gardien)
  const autoEquip = R.autoEquip;
  R.autoEquip = function (...a) {
    if (extra && late() && R.run.act === 2) give();
    return autoEquip.apply(this, a);
  };
  const rate = (n) => {
    let w = 0;
    for (let i = 0; i < n; i++) {
      R.meta.ach = {};
      G.Meta.hero(hero).alloc = [];
      if (B.runOnce(G).won) w++;
    }
    return (w / n) * 100;
  };
  extra = null;
  const base = rate(N * 3);
  const rows = [];
  if (WHAT !== 'relics') {
    const ids = Object.keys(G.CARDS).filter((id) => {
      const c = G.CARDS[id];
      return (c.hero === hero || c.hero === 'neutre') && !c.legacy && c.type !== 'curse' && c.rarity !== 'start' && (!ONLY || ONLY.includes(id));
    });
    for (const id of ids) {
      extra = { card: id };
      rows.push({ kind: 'carte', id, extra, name: G.CARDS[id].name, rarity: G.CARDS[id].rarity, d: rate(N) - base });
    }
  }
  if (WHAT !== 'cards') {
    const ids = Object.keys(G.RELICS).filter((id) => G.RELICS[id].rarity !== 'start' && (!G.RELICS[id].hero || G.RELICS[id].hero === hero) && (!ONLY || ONLY.includes(id)));
    for (const id of ids) {
      extra = { relic: id };
      rows.push({ kind: 'relique', id, extra, name: G.RELICS[id].name, rarity: G.RELICS[id].rarity, d: rate(N) - base });
    }
  }
  // confirmation : les objets signalés sont remesurés sur plus de parties
  const off = (d) => d > HI || d < LO;
  const doubt = rows.filter((r) => off(r.d));
  if (doubt.length) {
    extra = null;
    const base2 = rate(N * 12);
    for (const r of doubt) {
      extra = r.extra;
      r.d2 = rate(N * 4) - base2;
    }
  }
  extra = null;
  rows.sort((a, b) => b.d - a.d);
  console.log(`\n${hero} : référence ${base.toFixed(1)} % (${N * 3} parties), ${N} parties par ligne${LATE ? ', objet donné au début de l’acte 2' : ''}`);
  const pts = (d) => (d >= 0 ? '+' : '') + d.toFixed(1);
  for (const r of rows) {
    const kept = r.d2 !== undefined && off(r.d2);
    const flag = r.d2 === undefined ? '' : kept ? (r.d2 > HI ? '  ▲ hors norme' : '  ▼ hors norme') + ` (confirmé : ${pts(r.d2)})` : `  (remesuré : ${pts(r.d2)}, dans la norme)`;
    console.log(`${pts(r.d).padStart(6)} pts  ${r.kind.padEnd(7)} ${String(r.rarity).padEnd(6)} ${r.name}${flag}`);
    if (kept) out.push(`${hero} · ${r.kind} ${r.name} : ${pts(r.d2)} points (${N * 4} parties)`);
  }
}
console.log(out.length ? `\n${out.length} objet(s) hors norme (au-delà de +${HI} ou sous ${LO} points) :\n  ` + out.join('\n  ') : `\nAucun objet hors norme (entre ${LO} et +${HI} points).`);
process.exit(CHECK && out.length ? 1 : 0);
