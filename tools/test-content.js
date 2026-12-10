#!/usr/bin/env node
/**
 * Contrôle du contenu : cartes, reliques, vitraux, fioles, ennemis et événements sont complets
 * (motifs et palettes qui existent, états déclarés, coups référencés), et chaque choix de chaque
 * événement s'exécute sans erreur. Usage : node tools/test-content.js
 */
'use strict';
const path = require('path');
const vm = require('vm');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const window = {};
const store = {};
const ctx = {
  window, Math, JSON, console, Date, Object,
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
};
vm.createContext(ctx);
for (const f of ['data.js', 'data-cards.js', 'data-enemies.js', 'data-world.js', 'data-events.js', 'engine.js', 'meta.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx);
const G = window.G;

let failed = 0;
let checks = 0;
const ok = (cond, msg) => {
  checks++;
  if (!cond) {
    failed++;
    console.log('ÉCHEC  ' + msg);
  }
};

// motifs, figures et palettes déclarés dans art.js
const art = fs.readFileSync(path.join(ROOT, 'js', 'art.js'), 'utf8');
const MOTIFS = new Set([...art.matchAll(/^ {2}M\.(\w+) = /gm)].map((m) => m[1]));
const FIGURES = new Set([...art.matchAll(/^ {2}F\.(\w+) = /gm)].map((m) => m[1]));
const palBlock = art.slice(art.indexOf('const PAL = {'), art.indexOf('const PAL = {') + 3000);
const PALS = new Set([...palBlock.matchAll(/^ {4}(\w+): \[/gm)].map((m) => m[1]));
ok(MOTIFS.size > 20 && FIGURES.size > 30 && PALS.size >= 8, `art.js lu (${MOTIFS.size} motifs, ${FIGURES.size} figures, ${PALS.size} palettes)`);
const sceneBlock = art.slice(art.indexOf('const SCENES = {'), art.indexOf('/** Renvoie une URL'));
const SCENES = {};
for (const m of sceneBlock.matchAll(/^ {4}(\w+): (\[\[.*\]\]),$/gm)) SCENES[m[1]] = eval(m[2]); // eslint-disable-line no-eval

// ---- cartes
const rarities = { c: 0, u: 0, r: 0 };
for (const id in G.CARDS) {
  const d = G.CARDS[id];
  ok(d.name && d.type && d.rarity !== undefined && d.text !== undefined, `carte ${id} : champs de base`);
  ok(MOTIFS.has(d.art), `carte ${id} : motif « ${d.art} » inconnu`);
  if (d.type === 'curse') continue;
  if (d.rarity in rarities && !d.legacy && d.hero) rarities[d.rarity]++;
  ok(typeof d.play === 'function', `carte ${id} : play`);
  ok(d.up && d.v, `carte ${id} : valeurs de base et améliorées`);
  ok(d.upB && d.upB.name, `carte ${id} : variante B`);
  for (const t of [d.text, d.textUp, d.upB && d.upB.text]) {
    if (!t) continue;
    const vals = Object.assign({}, d.v, d.up, d.upB && d.upB.v);
    for (const m of t.matchAll(/\{(\w)\}/g)) ok(m[1] === 'D' || vals[m[1]] !== undefined, `carte ${id} : « {${m[1]}} » sans valeur dans « ${t} »`);
  }
}

// ---- reliques, fioles, vitraux
for (const id in G.RELICS) {
  const r = G.RELICS[id];
  ok(r.name && r.desc && r.rarity, `relique ${id} : champs de base`);
  ok(MOTIFS.has(r.art), `relique ${id} : motif « ${r.art} » inconnu`);
  ok(PALS.has(r.pal), `relique ${id} : palette « ${r.pal} » inconnue`);
}
for (const id in G.POTIONS) ok(PALS.has(G.POTIONS[id].pal) && typeof G.POTIONS[id].use === 'function', `fiole ${id}`);
for (const id in G.VITRAUX) {
  const v = G.VITRAUX[id];
  ok(MOTIFS.has(v.art) && PALS.has(v.pal) && v.lv.length === 2 && v.quote, `vitrail ${id} : champs de base`);
  for (const lv of v.lv) for (const k in lv.st) ok(G.STATUS[k] || k.endsWith('Cap') || k.endsWith('Every') || k.endsWith('Once') || k === 'remparts', `vitrail ${id} : état « ${k} » non déclaré`);
}

// ---- ennemis : chaque coup annoncé par l'IA existe
for (const id in G.ENEMIES) {
  const e = G.ENEMIES[id];
  ok(FIGURES.has(e.art), `ennemi ${id} : figure « ${e.art} » inconnue`);
  ok(PALS.has(e.pal), `ennemi ${id} : palette inconnue`);
  const moves = Object.assign({}, e.moves, e.phase2 && e.phase2.moves);
  for (const f of [e.ai, e.phase2 && e.phase2.ai]) {
    if (!f) continue;
    for (let t = 0; t < 12; t++) for (const r of [0.1, 0.5, 0.9]) ok(moves[f({ st: {}, hp: 10, maxHp: 20 }, t, () => r)], `ennemi ${id} : coup inconnu au tour ${t}`);
  }
}
for (const act in G.ACT_POOLS) {
  const p = G.ACT_POOLS[act];
  for (const id of [].concat(p.normal, p.elite, p.bosses || p.boss)) ok(G.ENEMIES[id] && G.ENEMIES[id].act === Number(act), `acte ${act} : ennemi « ${id} » absent ou d'un autre acte`);
}

// ---- voies de départ : chaque carte existe et le paquet reste à dix cartes
for (const h in G.BUILDS) {
  for (const b of G.BUILDS[h]) {
    const deck = G.HEROES[h].deck.slice();
    let missing = 0;
    for (const id of b.remove) {
      const i = deck.indexOf(id);
      if (i < 0) missing++;
      else deck.splice(i, 1);
    }
    for (const id of b.add) ok(G.CARDS[id] && (G.CARDS[id].hero === h || G.CARDS[id].hero === 'neutre'), `voie ${b.id} : carte « ${id} » inconnue ou d'un autre héros`);
    ok(missing === 0 && deck.length + b.add.length === 10 && b.name && b.desc, `voie ${b.id} : retire des cartes présentes et garde dix cartes`);
  }
}

// ---- journal du verrier : conditions valides, pages uniques
{
  const ids = new Set();
  const kinds = new Set(['start', 'hero', 'runs', 'act', 'foe', 'wins', 'cycle', 'ach']);
  for (const e of G.JOURNAL) {
    ok(!ids.has(e.id) && e.title && e.text && kinds.has(e.when.k), `journal ${e.id} : page complète et unique`);
    ids.add(e.id);
    if (e.when.k === 'foe') ok(G.ENEMIES[e.when.id], `journal ${e.id} : ennemi « ${e.when.id} » inconnu`);
    if (e.when.k === 'hero') ok(G.HEROES[e.when.id], `journal ${e.id} : héros inconnu`);
    if (e.when.k === 'ach') ok(G.ACH.some((a) => a.id === e.when.id), `journal ${e.id} : succès inconnu`);
    if (e.when.k !== 'start') ok(e.hint, `journal ${e.id} : indice`);
  }
  const bosses = Object.keys(G.ENEMIES).filter((id) => G.ENEMIES[id].boss);
  ok(bosses.every((id) => G.JOURNAL.some((e) => e.when.k === 'foe' && e.when.id === id)), 'journal : une page par gardien');
}

// ---- événements : motifs, scènes, et chaque choix s'exécute
G.UI = { toast() {}, pickFromDeck: () => Promise.resolve('ok'), cardReward: () => Promise.resolve('ok'), pickEnchant: () => Promise.resolve('ok') };
const R = G.Run;
// les choix qui ouvrent une fenêtre (interface) sont remplacés par des doublures
const wanted = new Set([...fs.readFileSync(path.join(ROOT, 'js', 'data-events.js'), 'utf8').matchAll(/R\.(choose\w+|gainRandomVitrail)/g)].map((m) => m[1]));
for (const k of wanted) if (!R[k]) R[k] = () => 'ok';
ok(G.EVENTS.length >= 37, `${G.EVENTS.length} événements`);
for (const ev of G.EVENTS) {
  ok(MOTIFS.has(ev.art) && PALS.has(ev.pal), `événement ${ev.id} : motif ou palette`);
  ok(SCENES[ev.id], `événement ${ev.id} : pas de scène de vitrail`);
  for (const [name] of SCENES[ev.id] || []) ok(name.startsWith('F:') ? FIGURES.has(name.slice(2)) : MOTIFS.has(name), `événement ${ev.id} : scène « ${name} » inconnue`);
  ok(ev.choices.length >= 2 && ev.text && ev.title, `événement ${ev.id} : texte et choix`);
  ev.choices.forEach((ch, i) => {
    for (const hero of ['chevalier', 'sorciere', 'saigneur']) {
      R.newRun(hero, 0);
      R.run.gold = 200;
      R.run.hp = Math.floor(R.run.maxHp * 0.6);
      R.run.flags = { pelerin: { v: 'aide', at: 0 }, pacte: { v: 'signe', at: 0 }, reclus: { v: 'don', at: 0 } };
      R.run.floor = 9;
      try {
        if (ch.cond) ch.cond(R);
        ch.act(R);
        ok(R.run.hp > 0 && R.run.gold >= 0 && Number.isFinite(R.run.maxHp), `événement ${ev.id}, choix ${i + 1} (${hero}) : état de partie incohérent`);
      } catch (e) {
        ok(false, `événement ${ev.id}, choix ${i + 1} (${hero}) : ${e.message}`);
      }
    }
  });
}

// PV annoncés sur la porte = PV à l'arrivée : chaque ennemi, seul, en meute ou en escorte, à chaque palier,
// en boucle sans fin et avec la variante « cuirassé », tombe dans la fourchette annoncée
{
  const MIN = { pack2: 1, pack3: 1, escort: 1 };
  let cases = 0;
  for (const id of Object.keys(G.ENEMIES)) {
    for (const palier of [0, 1, 5, 6, 10]) {
      for (const cycle of [0, 2]) {
        for (const mod of [null, 'cuirasse']) {
          for (const minion of [null, ...Object.keys(MIN)]) {
            R.newRun('chevalier', palier);
            R.run.cycle = cycle;
            const [a, b] = R.enemyHpRange(id, minion, mod);
            const seen = new Set();
            for (let k = 0; k < 40; k++) {
              const c = new G.Combat([minion ? { id, minion } : { id }], null, mod);
              seen.add(c.enemies[0].maxHp);
            }
            const lo = Math.min(...seen);
            const hi = Math.max(...seen);
            cases++;
            ok(lo >= a && hi <= b, `${id} (palier ${palier}, boucle ${cycle}, ${mod || 'normal'}, ${minion || 'seul'}) : PV ${lo}–${hi} hors de l'annonce ${a}–${b}`);
          }
        }
      }
    }
  }
  ok(cases > 1000, `${cases} cas de PV annoncés comparés`);
}

// Fêlure et Faiblesse se comptent en coups (audit 4.2) : chaque coup d'Attaque consomme une charge,
// et l'aperçu (intention, PV menacés) annonce exactement ce que les coups infligeront.
{
  const R = G.Run;
  R.newRun('chevalier', 0, []);
  const c = new G.Combat('gargouille');
  c.start();
  const e = c.e;
  e.block = 0;
  e.st.fel = 2;
  const hp0 = e.hp;
  c.attack(5, 3);
  ok(hp0 - e.hp === 5 + 3 + 5 + 3 + 5 && !e.st.fel, `Fêlure 2 : trois coups de 5 font ${hp0 - e.hp} au lieu de 21, ${e.st.fel || 0} Fêlure restante`);
  c.p.st.faib = 1;
  const hp1 = e.hp;
  c.attack(6, 2);
  ok(hp1 - e.hp === 3 + 6 && !c.p.st.faib, `Faiblesse 1 : deux coups de 6 font ${hp1 - e.hp} au lieu de 9`);
  // un ennemi affaibli qui frappe trois fois un héros fêlé : l'aperçu suit les charges coup par coup
  e.intent = { name: 'essai', dmg: 6, hits: 3 };
  e.st.faib = 1;
  c.p.st.fel = 2;
  c.p.block = 0;
  const info = c.intentInfo(e);
  ok(info.dmgs.join(',') === '6,9,6' && info.total === 21 && !info.even, `aperçu : ${info.dmgs.join('+')} au lieu de 6+9+6`);
  ok(c.incomingRaw() === 21, `PV menacés : ${c.incomingRaw()} au lieu de 21`);
  const php = c.p.hp;
  for (let i = 0; i < 3; i++) c.damage(e, c.p, 6, true, i);
  ok(php - c.p.hp === 21 && !c.p.st.fel && !e.st.faib, `coups réels : ${php - c.p.hp} au lieu des 21 annoncés`);
  // les charges ne s'usent plus avec les tours
  e.st.fel = 2;
  c.endTurn();
  ok(e.st.fel === 2, `la Fêlure ne doit plus baisser en fin de tour (${e.st.fel})`);
}

// Cartes de la rosace et des vitraux (audit 7.1) : cartes doubles, Encre dormante versée à la main,
// effets après l'Éclat, écho ponctuel et effets par vitrail serti.
{
  const R = G.Run;
  const mk = (id, up) => ({ uid: 'k' + Math.random(), id, up: !!up });
  const fresh = (hero) => {
    R.newRun(hero, 0, []);
    const c = new G.Combat('gargouille');
    c.start();
    c.hand = [];
    c.ink = 9;
    c.e.hp = c.e.maxHp = 999;
    return c;
  };
  // une carte double allume deux pastilles ; avec un Pouvoir, c'est l'Éclat
  let c = fresh('chevalier');
  let k = mk('estocVerre');
  c.hand.push(k);
  c.play(k);
  ok(c.prism.includes('atk') && c.prism.includes('skl') && !c.eclat, `Estoc de verre : pastilles ${c.prism.join(',')}`);
  k = mk('lameLumiere');
  c.hand.push(k);
  c.play(k);
  ok(c.eclat, 'Estoc de verre + un Pouvoir : Éclat');
  // après l'Éclat, Serment de lumière donne de la Force au lieu d'Armure
  k = mk('sermentLumiere');
  c.hand.push(k);
  c.play(k);
  ok(c.p.st.force === 2, `Serment de lumière après l'Éclat : Force ${c.p.st.force || 0}`);
  // Encre dormante versée à la main : 2 gouttes éveillent la rosace au tour suivant
  c = fresh('chevalier');
  c.dormant = 0;
  k = mk('aubeArmee', true);
  c.hand.push(k);
  c.play(k);
  ok(c.dormant === 1, `Aube armée : ${c.dormant} Encre dormante`);
  c.dormantAdd(5);
  ok(c.dormant === ((G.ROSACE && G.ROSACE.cap) || 2), `Encre dormante plafonnée : ${c.dormant}`);
  // Écho de verre : la carte suivante (pas Écho lui-même) est jouée deux fois, une seule fois
  c = fresh('sorciere');
  k = mk('echoVerre');
  c.hand.push(k);
  c.play(k);
  const hp0 = c.e.hp;
  c.e.block = 0;
  for (const id of ['trait', 'trait']) {
    const t = mk(id);
    c.hand.push(t);
    c.play(t);
  }
  ok(hp0 - c.e.hp === 6 * 3, `Écho de verre : ${hp0 - c.e.hp} dégâts au lieu de 18 (deux Traits, le premier doublé)`);
  ok(!c.p.st.echoNext, 'Écho de verre consommé');
  // effets par vitrail serti : rien sans vitrail, plus avec
  c = fresh('chevalier');
  R.run.vitraux = [];
  k = mk('ecuSerti');
  c.hand.push(k);
  c.play(k);
  c.endTurn();
  c.startTurn();
  ok(c.p.block === 0, `Écu serti sans vitrail : ${c.p.block} Armure`);
  const vid = Object.keys(G.VITRAUX).find((id) => G.VITRAUX[id].hero === 'chevalier' && !G.VITRAUX[id].lv[0].st);
  R.gainVitrail(vid || Object.keys(G.VITRAUX).find((id) => G.VITRAUX[id].hero === 'chevalier'));
  c.endTurn();
  c.startTurn();
  ok(c.vitraux() === 1 && c.p.block === 1, `Écu serti avec un vitrail : ${c.p.block} Armure au début du tour au lieu de 1`);
  // Vitrail de sang : un Éclat d'un coup ; Furie de verre seulement sous la moitié des PV
  c = fresh('saigneur');
  k = mk('vitrailSang');
  c.hand.push(k);
  c.play(k);
  ok(!c.eclat && c.prism.join() === 'skl', `Vitrail de sang seul : pastilles ${c.prism.join(',')}`);
  c = fresh('saigneur');
  c.prism = ['atk', 'skl'];
  k = mk('vitrailSang');
  c.hand.push(k);
  c.play(k);
  ok(c.eclat, 'Vitrail de sang avec deux pastilles allumées : Éclat');
  c = fresh('saigneur');
  c.p.hp = c.p.maxHp;
  k = mk('furieVerre');
  c.hand.push(k);
  c.play(k);
  ok(!c.eclat && c.prism.length === 1, 'Furie de verre à PV pleins : une seule pastille');
  c = fresh('saigneur');
  c.p.hp = Math.floor(c.p.maxHp / 3);
  k = mk('furieVerre');
  c.hand.push(k);
  c.play(k);
  ok(c.eclat, 'Furie de verre sous la moitié des PV : Éclat');
  // Sang dormant : payer des PV verse de l'Encre dormante
  c = fresh('saigneur');
  c.dormant = 0;
  c.p.st.sangDormant = 1;
  c.payHp(2);
  ok(c.dormant === 1, `Sang dormant : ${c.dormant} Encre dormante`);
  // Braise en veille : de l'Encre gardée en fin de tour brûle les ennemis
  c = fresh('sorciere');
  c.p.st.braiseVeille = 2;
  c.e.st.brulure = 0;
  c.ink = 1;
  c.endTurn();
  ok(c.e.st.brulure === 2, `Braise en veille : ${c.e.st.brulure || 0} Brûlure`);
}

// Chaque carte a sa composition de vitrail (audit 8.1) : aucune n'en partage une autre, et deux cartes au même motif
// n'ont jamais le même cadrage avec le même ornement. art.js se charge dans un bac à sable sans page.
{
  const vmod = require('vm');
  const ctx = { window: { G, devicePixelRatio: 1 }, G, console, Math, Map, Set, Object, Array, JSON, Promise, setTimeout };
  vmod.createContext(ctx);
  vmod.runInContext(require('fs').readFileSync(require('path').join(__dirname, '../js/art.js'), 'utf8'), ctx);
  const seen = new Map();
  const pairs = new Map();
  for (const id in G.CARDS) {
    const k = G.Art.cardComposition(id);
    const sig = [G.CARDS[id].art, k.acc, k.frame, k.orn, k.pal2].join('|');
    ok(!seen.has(sig), `carte ${id} : même composition que ${seen.get(sig)}`);
    seen.set(sig, id);
    const pair = [G.CARDS[id].art, k.frame, k.orn].join('|');
    ok(!pairs.has(pair), `carte ${id} : même motif, cadrage et ornement que ${pairs.get(pair)}`);
    pairs.set(pair, id);
    for (const layer of k.scene) ok(MOTIFS.has(layer[0]), `carte ${id} : motif de scène « ${layer[0]} » inconnu`);
  }
}

// Meutes rudes (audit 4.3) : 2 ou 3 salles de combat par carte, à partir du 3e étage, trois ennemis aguerris ;
// la variante « rude » n'est jamais tirée au hasard sur une autre salle.
{
  const R = G.Run;
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    R.newRun(['chevalier', 'sorciere', 'saigneur'][i % 3], 0, []);
    R.run.act = (i % 3) + 1;
    const rows = R.makeRoute().rows;
    const rude = rows.flatMap((row, step) => row.filter((n) => n.mod === 'rude').map((n) => ({ n, step })));
    const fine = rude.length >= 2 && rude.length <= 3 && rude.every(({ n, step }) => step >= 2 && n.type === 'combat' && n.minion === 'rude3' && n.group.length === 3 && n.group.every((id) => G.ENEMIES[id] && !G.ENEMIES[id].boss && !G.ENEMIES[id].elite));
    if (!fine) bad++;
  }
  ok(bad === 0, `meutes rudes : 2 ou 3 par carte, dès le 3e étage, trois ennemis (${bad} cartes fautives sur 300)`);
  ok(G.MINION.rude3.hp > G.MINION.pack3.hp && G.MODS.rude && G.MODS.rude.gold > 1, 'meute rude : plus solide qu’une meute ordinaire et mieux payée');
}

// Règles de l'acte (audit 4.4) : 9 événements en posent une ; chacune agit dans le combat, et tombe à l'acte suivant.
{
  const R = G.Run;
  const setters = G.EVENTS.filter((e) => e.choices.some((ch) => /addActRule/.test(String(ch.act))));
  ok(setters.length >= 8 && setters.length <= 10, `règles de l'acte : ${setters.length} événements en posent une (8 à 10 attendus)`);
  const fresh = (id, enemy) => {
    R.newRun('chevalier', 0, []);
    R.run.act = 1;
    if (id) R.addActRule(id);
    const c = new G.Combat(enemy || 'gargouille');
    c.start();
    return c;
  };
  const base = fresh(null);
  const seen = {};
  const probe = {
    carillon: (c) => c.hand.length === base.hand.length + 1 && c.pile.concat(c.hand).some((k) => k.id === 'doute'),
    trempe: (c) => c.p.st.force === 1 && c.p.st.fel === 2,
    reflets: (c) => c.enemies.every((e) => e.block >= 5) && R.fxSum('rewardChoices') === 1,
    cartographe: (c) => c.enemies.every((e) => (e.st.force || 0) >= 1) && R.fxSum('eliteChoice') === 1,
    veillee: (c) => c.enemies.every((e) => e.st.brulure >= 2) && c.p.hp === R.run.hp - 1, // ta Brûlure brûle dès ton premier tour
    habits: (c) => c.p.block >= 6 && R.fxSum('goldMul') < 0,
    rosaceFelee: () => R.fxSum('eclatBoth') === 1 && R.fxSum('noDormant') === 1,
    revenant: (c) => c.p.hp === R.run.hp - 3,
    silence: (c) => c.ink === base.ink + 1 && R.altarHeal() === 0,
  };
  for (const id in G.ACT_RULES) {
    const c = fresh(id, id === 'cartographe' ? 'chevalierCreux' : null);
    seen[id] = true;
    ok(probe[id] && probe[id](c), `règle de l'acte ${id} : sans effet visible en combat`);
    ok(R.actRules().join() === id, `règle de l'acte ${id} : active pendant l'acte`);
    R.run.act = 2;
    ok(R.actRules().length === 0, `règle de l'acte ${id} : tombe à l'acte suivant`);
  }
  ok(Object.keys(probe).every((k) => seen[k]), 'règles de l’acte : chaque règle testée existe');
  // l'Éclat de la Rosace fêlée : +1 Encre et +4 Armure d'un coup, sans question
  {
    const c = fresh('rosaceFelee');
    c.askEclat = true;
    c.ink = 9;
    const blk = c.p.block;
    for (const t of ['atk', 'skl', 'pow']) {
      const id = Object.keys(G.CARDS).find((x) => G.CARDS[x].type === t && G.CARDS[x].hero === 'chevalier' && G.cardCost(G.newCard(x)) >= 0 && !G.cardHp(G.newCard(x)));
      const card = G.newCard(id);
      c.hand.push(card);
      c.play(card);
    }
    ok(c.eclat && !c.eclatPending && c.p.block >= blk + 4, 'Rosace fêlée : l’Éclat donne +1 Encre et +4 Armure sans question', { eclat: c.eclat, pending: c.eclatPending });
  }
  // les suites : une issue réservée à la Lumière ou à l'Ombre
  const follow = ['pelerinGratitude', 'pelerinTraque', 'creancier', 'reclusLibere'].map((id) => G.EVENTS.find((e) => e.id === id));
  ok(follow.every((e) => e && e.choices.some((ch) => ch.cond && /rep/.test(String(ch.cond)))), 'suites : chacune a une issue liée à la réputation');
  R.newRun('chevalier', 0, []);
  R.run.rep = 2;
  const light = follow[0].choices.find((ch) => /rep/.test(String(ch.cond)));
  R.run.rep = 0;
  ok(!light.cond(R), 'suite de Lumière fermée sans Lumière');
  R.run.rep = 3;
  ok(light.cond(R), 'suite de Lumière ouverte avec 3 de Lumière');
}

// Pistes de déblocage (audit 6.3) et reliques des héros (audit 7.2).
{
  const R = G.Run;
  const M = G.Meta;
  const heroes = Object.keys(G.HEROES);
  for (const h of heroes) {
    const t = G.TRACKS[h] || [];
    ok(t.length >= 20 && t.length <= 30, `piste ${h} : ${t.length} déblocages (20 à 30 attendus)`);
    const keys = new Set();
    for (const x of t) {
      const d = M.defOf(x.kind, x.id);
      ok(d && d.hero === h && !d.lock && !d.legacy, `piste ${h} : ${x.kind} ${x.id} inconnu, d’un autre héros ou déjà scellé par un succès`);
      ok(x.lv >= 1 && x.lv <= M.MAX_LEVEL, `piste ${h} : niveau ${x.lv} hors de 1 à ${M.MAX_LEVEL}`);
      ok(!keys.has(x.kind + x.id), `piste ${h} : ${x.id} en double`);
      keys.add(x.kind + x.id);
    }
    ok(['card', 'relic', 'vitrail'].every((k) => t.some((x) => x.kind === k)), `piste ${h} : cartes, reliques et vitraux`);
  }
  const heroRelics = Object.keys(G.RELICS).filter((id) => G.RELICS[id].hero);
  ok(heroRelics.length >= 18 && heroRelics.every((id) => M.trackOf('relic', id)), `reliques des héros : ${heroRelics.length}, chacune sur la piste de son héros`);
  const glass = heroRelics.filter((id) => { const r = G.RELICS[id]; return r.eclat || r.awake || /vitra|rosace|Éclat/.test(r.desc); });
  ok(glass.length * 2 >= heroRelics.length, `reliques des héros : ${glass.length} sur ${heroRelics.length} jouent avec les vitraux, la rosace ou l’Éclat (la moitié attendue)`);

  // profil neuf : la piste est scellée ; chaque niveau en ouvre une part ; niveau 15 : tout ; la Verrière du jour ouvre tout
  const xpFor = (lv) => { let s = 0; for (let l = 0; l < lv; l++) s += M.need(l); return s; };
  const keep = JSON.stringify(R.meta.heroes || {});
  for (const h of heroes) {
    const t = G.TRACKS[h];
    M.hero(h).xp = 0;
    R.newRun(h, 0, []);
    const cards = () => ['c', 'u', 'r'].flatMap((r) => R.cardPool(r));
    const relics = () => R.relicPool(['c', 'u', 'r']);
    const sealed = (x) => (x.kind === 'card' ? !cards().includes(x.id) : x.kind === 'relic' ? !relics().includes(x.id) : !R.vitrailPool().includes(x.id));
    ok(t.every(sealed), `piste ${h} : tout est scellé pour un profil neuf`);
    ok(relics().every((id) => !G.RELICS[id].hero || G.RELICS[id].hero === h), `réserve ${h} : aucune relique d’un autre héros`);
    ok(['c', 'u', 'r'].every((r) => cards().some((id) => G.CARDS[id].hero === h && G.CARDS[id].rarity === r)) && R.vitrailPool().length >= 4, `réserve ${h} : chaque rareté et 4 vitraux au moins dès le départ`);
    ok(R.prepOffers().every((o) => o.cards.length === 3), `réserve ${h} : les offres de départ gardent trois cartes`);
    M.hero(h).xp = xpFor(3);
    ok(t.filter((x) => x.lv <= 3).every((x) => !sealed(x)) && t.filter((x) => x.lv > 3).every(sealed), `piste ${h} : le niveau 3 ouvre exactement les niveaux 1 à 3`);
    ok(M.trackBetween(h, 2, 3).length === t.filter((x) => x.lv === 3).length && M.trackNext(h).lv === 4, `piste ${h} : déblocages du niveau 3, puis prochain au niveau 4`);
    M.hero(h).xp = xpFor(M.MAX_LEVEL);
    ok(t.every((x) => !sealed(x)) && !M.trackNext(h) && M.trackCount(h).open === t.length, `piste ${h} : au niveau ${M.MAX_LEVEL}, tout est ouvert`);
    M.hero(h).xp = 0;
    R.run.daily = 'test';
    ok(t.every((x) => !sealed(x)), `piste ${h} : la Verrière du jour ouvre toute la réserve`);
    R.clear();
  }
  // arbre complet : plus de pastille, même avec des points en trop (audit 6.2)
  {
    const st = M.hero('chevalier');
    st.xp = xpFor(M.MAX_LEVEL);
    st.alloc = G.TREES.chevalier.flatMap((br) => br.nodes.map((n) => n.id));
    ok(M.points('chevalier') > 0 && !M.spendable('chevalier'), 'arbre complet : des points restent, mais aucune pastille');
    st.alloc.pop();
    ok(M.spendable('chevalier'), 'arbre presque complet : la pastille revient');
    st.alloc = [];
  }
  R.meta.heroes = JSON.parse(keep);

  // les reliques des héros agissent : Éclat, éveil de la rosace, PV payés, pastille allumée d'avance, vitraux sertis
  const fight = (h, relic, prep) => {
    R.newRun(h, 0, []);
    if (relic) R.gainRelic(relic);
    if (prep) prep();
    const c = new G.Combat('gargouille');
    c.start();
    return c;
  };
  const burst = (c) => ['atk', 'skl', 'pow'].forEach((k) => c.lightPrism(k));
  const wake = (c) => { c.dormant = G.ROSACE.need; c.wakeRosace(); };
  const burnAll = (c) => c.alive().map((e) => e.st.brulure || 0);
  const relicProbe = {
    gorgerin: () => { const a = fight('chevalier', null, () => R.gainVitrail('serment')).p.block; return fight('chevalier', 'gorgerin', () => R.gainVitrail('serment')).p.block === a + 3; },
    fourreau: () => { const c = fight('chevalier', 'fourreau'); const card = G.newCard('taille'); c.hand.push(card); c.ink = 9; const hp = c.e.hp + c.e.block; c.play(card); return c.stats.fourreau === 1 && hp - (c.e.hp + c.e.block) >= 9; },
    etrier: () => fight('chevalier', 'etrier').prism.includes('skl') && !fight('chevalier').prism.includes('skl'),
    heaume: () => { const c = fight('chevalier', 'heaume'); c.payHp(c.p.hp - Math.floor(c.p.maxHp / 2) + 1); return (c.p.st.force || 0) === 3; },
    clouVerre: () => { const c = fight('chevalier', 'clouVerre'); c.p.block = 6; burst(c); return c.eclat && c.p.block === 12; },
    fanal: () => { const c = fight('chevalier', 'fanal'); const b = c.p.block; wake(c); return c.awake && c.p.block === b + 5; },
    sceauGuet: () => { const prep = () => { R.gainVitrail('serment'); R.run.vitraux[0].lvl = 1; }; return fight('chevalier', 'sceauGuet', prep).ink === fight('chevalier', null, prep).ink + 1; },
    soufflet: () => { const c = fight('sorciere', 'soufflet'); const card = G.newCard('etincelle'); c.hand.push(card); const b = c.e.st.brulure || 0; c.play(card); return (c.e.st.brulure || 0) >= b + 2; },
    chandelle: () => fight('sorciere', 'chandelle').dormant === 1,
    mecheSoufre: () => { const a = burnAll(fight('sorciere', null, () => R.gainVitrail('pageArdente')))[0]; return burnAll(fight('sorciere', 'mecheSoufre', () => R.gainVitrail('pageArdente')))[0] === a + 2; },
    prismeCendre: () => { const c = fight('sorciere', 'prismeCendre'); c.e.st.brulure = 4; burst(c); return c.e.st.brulure === 8; },
    encrierBraise: () => { const c = fight('sorciere', 'encrierBraise'); const b = burnAll(c)[0]; wake(c); return burnAll(c)[0] === b + 2; },
    lutrin: () => { const c = fight('sorciere', 'lutrin'); c.ink = 9; for (let i = 0; i < 4; i++) { const k = G.newCard('mecheLente'); c.hand.push(k); c.play(k); } return c.stats.lutrin === 4 && c.ink === 9 - 4 + 1; },
    oeilBraise: () => { const prep = () => { R.gainVitrail('pageArdente'); R.run.vitraux[0].lvl = 1; }; return burnAll(fight('sorciere', 'oeilBraise', prep))[0] === burnAll(fight('sorciere', null, prep))[0] + 3; },
    garrot: () => { R.newRun('saigneur', 0, []); R.gainRelic('garrot'); R.run.hp = 10; for (const fx of R.effects()) if (fx.combatEnd) fx.combatEnd(R.run); return R.run.hp === 17 + (R.has('calice') ? 9 : 0); },
    lancette: () => { const c = fight('saigneur', 'lancette'); const ink = c.ink; c.payHp(1); c.payHp(1); return c.ink === ink + 1; },
    veinePlomb: () => (fight('saigneur', 'veinePlomb', () => { R.run.act = 2; R.gainVitrail('soif'); R.gainVitrail('furie'); }).p.st.force || 0) === 1,
    cilice: () => { const c = fight('saigneur', 'cilice'); const b = c.p.block; c.payHp(2); return c.p.block === b + 2; },
    coupeVeilles: () => { const c = fight('saigneur', 'coupeVeilles'); c.p.hp -= 10; const hp = c.p.hp; wake(c); return c.p.hp === hp + 4; },
    osselet: () => { const c = fight('saigneur', 'osselet'); c.p.hp -= 10; const hp = c.p.hp; const n = c.hand.length; burst(c); return c.p.hp === hp + 3 && c.hand.length === n + 1; },
    rosaceSang: () => { const c = fight('saigneur', 'rosaceSang'); c.payHp(6); const hp = c.p.hp; burst(c); return c.p.hp === hp + 6; },
  };
  ok(fight('chevalier').p.block === 4, 'Écu de saphir : les 4 Armure du début du combat tiennent au premier tour');
  for (const id of heroRelics) {
    let res = false;
    try {
      res = relicProbe[id] && relicProbe[id]();
    } catch (e) {
      res = false;
      console.log('  ', id, e.message);
    }
    ok(res, `relique ${id} : sans effet visible en combat`);
  }
  R.clear();
}

// Plateformes (audit 10.2 et 10.3) : l'essai et la démo s'arrêtent après l'acte I, l'achat unique passe
// par le pont natif, les bilans de partie n'existent qu'avec l'accord du joueur et ne portent aucun identifiant.
async function platformChecks() {
  const loadPlatform = (edition, native) => {
    const mem = {};
    const c = {
      window: { G, GRIMOIRE_EDITION: edition, GRIMOIRE_TELEMETRY: { url: '' }, GrimoireNative: native, GRIMOIRE_VERSION: 'test' },
      G, console, Math, JSON, Promise, Object, Array, String, Number, Set,
      setTimeout: (f) => f(),
      localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] },
    };
    vm.createContext(c);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'platform.js'), 'utf8'), c);
    return { P: G.Platform, mem };
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  let { P } = loadPlatform(undefined, undefined);
  ok(P.edition() === 'complete' && P.actAllowed(3) && P.unlocked() && !P.canBuy(), 'édition complète par défaut : tout le jeu, rien à acheter');
  ({ P } = loadPlatform({ kind: 'essai' }, undefined));
  ok(P.actAllowed(1) && !P.actAllowed(2) && !P.canBuy(), 'essai sans boutique : acte I seulement, pas d’achat');
  ok((await P.buy()) === false && !P.unlocked(), 'essai sans boutique : l’achat échoue proprement');
  const got = [];
  const shop = { owned: async () => false, buy: async () => true, restore: async () => false, achievement: (id) => got.push(id) };
  let mem;
  ({ P, mem } = loadPlatform({ kind: 'essai' }, shop));
  await tick();
  ok(P.canBuy() && !P.unlocked(), 'essai dans l’application : achat proposé');
  ok((await P.buy()) === true && P.unlocked() && P.actAllowed(2) && mem['grimoire-vitrail.unlocked'] === '1', 'achat unique : le jeu complet est débloqué et retenu');
  P.achievement('premier');
  ok(got.join() === 'premier', 'succès transmis au pont natif (Steam)');
  ({ P } = loadPlatform({ kind: 'essai' }, { owned: async () => true }));
  await tick();
  ok(P.unlocked(), 'essai : un achat déjà fait est retrouvé au lancement');
  ({ P } = loadPlatform({ kind: 'demo', wishlistUrl: 'https://example.invalid/app' }, shop));
  ok(!P.actAllowed(2) && !P.canBuy() && P.wishlistUrl() === 'https://example.invalid/app', 'démo : acte I, lien vers la page du jeu, pas d’achat');

  // bilans de partie
  ({ P, mem } = loadPlatform(undefined, undefined));
  const prevUI = G.UI;
  G.UI = Object.assign({}, prevUI, { settings: { telemetry: false } });
  R.newRun('chevalier', 0, []);
  R.addCard('estocVerre', true);
  R.addCard(G.HEROES.chevalier.deck[0]);
  const taken = P.cardsTaken(R.run);
  ok(taken.length === 2 && taken.includes('estocVerre+') && taken.includes(G.HEROES.chevalier.deck[0]), `cartes prises : ${taken.join(', ')}`);
  ok(P.report(R.run, 'loss', 'x') === null && !mem['grimoire-vitrail.reports'], 'bilans refusés par défaut : rien n’est noté');
  G.UI.settings.telemetry = true;
  R.run.pending = { type: 'elite' };
  const rep = P.report(R.run, 'loss', 'gargouille');
  const FIELDS = 'format version edition lang input hero palier mutator pacts daily outcome act cycle floor room killer minutes taken relics vitraux';
  ok(rep && Object.keys(rep).join(' ') === FIELDS, `bilan : seulement les champs prévus (${rep && Object.keys(rep).join(' ')})`);
  ok(rep.room === 'elite' && rep.killer === 'gargouille' && rep.hero === 'chevalier', 'bilan : salle et ennemi de la défaite');
  const win = P.report(R.run, 'win', 'gargouille');
  ok(win.room === null && win.killer === null, 'bilan d’une victoire : ni salle ni ennemi de défaite');
  for (let i = 0; i < 50; i++) P.report(R.run, 'win', null);
  ok(P.reports().length === 40, `bilans gardés sur l’appareil : 40 au plus (${P.reports().length})`);
  P.clearReports();
  ok(P.reports().length === 0, 'bilans effacés');
  G.UI = prevUI;
  R.clear();
}

platformChecks().then(() => {
  console.log(failed ? `\n${failed} problème(s) sur ${checks} vérifications` : `Contenu cohérent : ${checks} vérifications.`);
  process.exit(failed ? 1 : 0);
});
