/* Grimoire de Vitrail — traduction déclarative des effets (cartes, reliques, pactes, compétences, fioles,
 * événements, IA ennemie) pour la version Godot.
 *
 * Le jeu web décrit ces effets par des fonctions JavaScript ; Godot ne peut pas les lire. Chaque fonction
 * est donc réécrite ici sous forme de données, interprétées par godot/scripts/core/effects.gd.
 * tools/export-data.js vérifie que chaque entrée existe, et tests/golden (généré depuis le moteur JS)
 * vérifie que l'interprétation Godot donne exactement le même résultat que le jeu web.
 *
 * Expressions (valeurs) :
 *   nombre | "$cle" (valeur de la carte : $d, $b…) | ["var", nom] | [op, a, b, …]
 *   op : + - * div (division entière) % min max ? (si-alors-sinon) < <= > >= == != and or not
 *   variables : pBlock pHp pMaxHp eHp eMaxHp eBlock burn hand atkTurn playedTurn played paid turn
 *               intentDmg cardCost (carte jouée) missingHp ; conditions : enemyAttacks anyEliteBoss
 *               isEliteBoss (ennemi courant d'une boucle)
 * Opérations : { op, … } — voir effects.gd pour la liste complète.
 */
'use strict';

// ---------------------------------------------------------------- raccourcis
const V = (name) => ['var', name];
const atk = (d, extra) => Object.assign({ op: 'attack', d }, extra || {});
const atkAll = (d) => ({ op: 'attackAll', d });
const blk = (n) => ({ op: 'block', n });
const ap = (st, n, to) => (to ? { op: 'apply', st, n, to } : { op: 'apply', st, n });
const self = (st, n) => ({ op: 'self', st, n });
const draw = (n) => ({ op: 'draw', n });
const heal = (n) => ({ op: 'heal', n });
const ink = (n) => ({ op: 'ink', n });
const pierce = (n) => ({ op: 'pierce', n });
const IF = (cond, then, els) => (els ? { op: 'if', cond, then, else: els } : { op: 'if', cond, then });

// ---------------------------------------------------------------- cartes
const CARDS = {
  // Chevalier
  taille: [atk('$d')],
  egide: [blk('$b')],
  heurt: [atk('$d'), ap('fel', '$f')],
  riposte: [blk('$b'), self('epines', '$t')],
  doubleTaille: [atk('$d', { hits: 2 })],
  lameVitrail: [atk('$d'), draw(1)],
  bastion: [blk('$b'), draw(1)],
  pommeau: [atk('$d'), ap('faib', '$f')],
  ordalie: [atk('$d'), ap('fel', '$f')],
  murLances: [atk('$d'), blk('$b')],
  contreCoup: [atk('$d'), IF(['enemyAttacks'], [blk('$b')])],
  veille: [blk('$b'), self('veille', 1)],
  chargeSainte: [atk('$d')],
  ferContreFer: [atk(['+', V('pBlock'), '$x'])],
  voeuPierre: [blk('$b')],
  serment: [self('force', '$s')],
  couronneFer: [self('epinesP', '$t')],
  defi: [ap('faib', '$f')],
  bouclierArdent: [blk('$b'), self('epines', '$t')],
  lumiereChoeur: [heal('$h')],
  execution: [atk(['?', ['<', ['*', V('eHp'), 2], V('eMaxHp')], ['*', '$d', 2], '$d'])],
  benediction: [draw('$n')],
  frappeVerre: [atk('$d'), ap('fel', 1), ap('faib', 1)],
  rempart: [self('rempart', 1)],
  martyre: [self('martyre', '$b')],
  echoCloche: [blk(V('pBlock'))],
  jugement: [atk('$d'), ap('fel', 3)],
  derniereCathedrale: [blk(['*', '$b', V('hand')])],
  coupEcu: [atk(['+', '$d', ['?', ['>', V('pBlock'), 0], '$x', 0]])],
  priereGuet: [blk('$b'), draw(1)],
  assaut: [atk('$d', { hits: ['max', 1, V('atkTurn')] })],
  paradeParfaite: [blk(['min', '$m', V('intentDmg')])],
  banniere: [self('banniere', '$n')],
  vigilance: [self('vigilance', 1)],
  // Sorcière
  trait: [atk('$d')],
  voile: [blk('$b')],
  embrasement: [ap('brulure', '$u')],
  etincelle: [atk('$d'), ap('brulure', '$u')],
  litanie: [atk(['+', '$d', ['*', '$x', V('playedTurn')]])],
  cendresVives: [ap('brulure', '$u'), draw(1)],
  murCendres: [blk(['+', '$b', ['?', ['>', V('burn'), 0], '$x', 0]])],
  murmure: [draw('$n')],
  flecheSoufre: [atk('$d'), ap('faib', 1)],
  braiseNoire: [atk('$d'), IF(['>', V('burn'), 1], [ap('brulure', ['div', V('burn'), 2])])],
  sceauLunaire: [blk('$b'), self('veille', 1)],
  combustion: [atk(['+', '$d', V('burn')])],
  pageArdente: [self('braise', '$u')],
  cercleCendre: [blk('$b'), ap('brulure', '$u')],
  incantation: [ink(2)],
  tisonnier: [atk('$d'), ap('brulure', 1), atk('$d'), ap('brulure', 1)],
  evocation: [{ op: 'addToHand', id: 'etincelle', n: '$n' }],
  maledictionCendres: [ap('fel', '$f'), ap('faib', '$f')],
  brasier: [self('brasier', '$u')],
  pluieFeu: [{ op: 'repeat', n: 5, do: [atk('$d'), ap('brulure', 1)] }],
  echoInterdit: [self('echo', 1)],
  phenix: [heal('$h'), ap('brulure', '$u')],
  // Saigneur
  entaille: [atk('$d')],
  gardeFer: [blk('$b')],
  saignee: [atk('$d')],
  morsureSang: [atk('$d', { drain: 0.5 })],
  petitPacte: [ink(1), draw(1)],
  lameEcarlate: [atk(['+', '$d', ['?', ['<', ['*', V('pHp'), 2], V('pMaxHp')], '$x', 0]])],
  carapaceSang: [blk('$b')],
  frappeAveugle: [atk('$d')],
  transfusion: [heal('$h'), draw(1)],
  griffes: [atk('$d', { hits: 3 })],
  hemorragie: [atk('$d'), ap('fel', '$f')],
  soif: [self('soif', 1)],
  sacrifice: [ink(2), draw(2)],
  etreinte: [atk('$d', { drain: 1 })],
  rage: [self('force', '$s')],
  cicatrices: [blk(['min', '$m', ['div', V('missingHp'), 2]])],
  communion: [atk(['+', '$d', ['min', 30, V('paid')]])],
  pacteSang: [self('pacte', '$n')],
  grandCalice: [self('calice', 1)],
  massacre: [atk('$d')],
  dernierSouffle: [blk(['?', ['<', ['*', V('pHp'), 4], V('pMaxHp')], '$x', '$b'])],
  // débloquées par les succès
  tourbillon: [atkAll('$d')],
  forteresse: [blk('$b')],
  nova: [atkAll('$d'), ap('brulure', '$u', 'all')],
  immolation: [atk(['*', V('burn'), '$x'])],
  pluieSang: [atkAll('$d')],
  festin: [atk('$d', { onKill: [{ op: 'maxHp', n: 4 }] })],
  // malédictions (injouables)
  doute: [],
  glasEcho: [],
  blessure: [],
};

// aperçu des dégâts affiché sur la carte quand la valeur n'est pas simplement {D}
const PREVIEW = {
  ferContreFer: ['+', V('pBlock'), '$x'],
  combustion: ['+', '$d', V('burn')],
};

// ---------------------------------------------------------------- reliques (crochets)
const RELICS = {
  cendrier: { combatStart: [ap('brulure', 3, 'all')] },
  calice: { combatEnd: [{ op: 'runHeal', n: 9 }] },
  vitrailSaint: { combatStart: [heal(3)] },
  aureole: { combatStart: [ap('faib', 1, 'allEliteBoss')] },
  trinite: {},
  ecuSaphir: { combatStart: [blk(6)] },
  chapelet: { combatEnd: [{ op: 'runHeal', n: 6 }] },
  encrier: { turnStart: [IF(['==', V('turn'), 1], [ink(1)])] },
  plume: { turnStart: [IF(['==', V('turn'), 1], [draw(2)])] },
  cierge: { combatStart: [self('force', 1)] },
  sablier: { combatStart: [ap('fel', 2, 'all')] },
  cendre: { combatStart: [ap('faib', 1, 'all')] },
  couronne: { combatStart: [self('epinesP', 3)] },
  bourse: {},
  lanterne: { turnStart: [IF(['==', V('pBlock'), 0], [blk(4)])] },
  ampoule: { hpLow: [blk(12)] },
  reliquaire: {},
  cle: {},
  sceau: {},
  clocheBronze: { cardPlayed: [IF(['==', ['%', V('played'), 6], 0], [draw(1)])] },
  gantFer: { cardPlayed: [IF(['==', V('cardCost'), 0], [pierce(3)])] },
  eclatRosace: { turnStart: [IF(['==', ['%', V('turn'), 3], 0], [ink(1)])] },
  coeurVerre: { onGain: [{ op: 'runMaxHp', n: 10 }] },
  ostensoir: {},
  rosaceOr: {},
  grimoireScelle: { onGain: [{ op: 'runAddCard', id: 'doute', n: 2 }] },
};

// ---------------------------------------------------------------- pactes
const PACTS = {
  fer: { enemySpawn: [ap('force', 1, 'ctx')] },
  misere: {},
  sang: { runStart: [{ op: 'runMaxHpMul', f: 0.8 }] },
  doute: { runStart: [{ op: 'runAddCard', id: 'doute', n: 2 }] },
  hate: {},
  cierges: {},
  brume: { combatStart: [IF(['anyEliteBoss'], [{ op: 'hide' }])] },
  nuee: {},
  verre: { runStart: [{ op: 'runClearRelics' }] },
};

// ---------------------------------------------------------------- arbres de compétences
const pilgrim = (h) => ({
  [h + '_c1']: { runStart: [{ op: 'runGold', n: 40 }] },
  [h + '_c2']: { runStart: [{ op: 'runPotion' }] },
  [h + '_c3']: {},
  [h + '_c4']: { runStart: [{ op: 'runRelic', rarity: 'c' }] },
});
const first = (ops) => [IF(['==', V('turn'), 1], ops)];
const SKILLS = Object.assign(
  {
    ch_a1: { combatStart: [blk(4)] },
    ch_a2: { runStart: [{ op: 'runMaxHp', n: 6 }] },
    ch_a3: { combatStart: [self('epinesP', 2)] },
    ch_a4: { turnStart: [IF(['==', V('pBlock'), 0], [blk(3)])] },
    ch_b1: { combatStart: [self('force', 1)] },
    ch_b2: { turnStart: first([ink(1)]) },
    ch_b3: { enemyKilled: [IF(['not', ['over']], [ink(1)])] },
    ch_b4: {},
    so_a1: { combatStart: [ap('brulure', 2, 'all')] },
    so_a2: { turnStart: [ap('brulure', 1)] },
    so_a3: { combatStart: [self('braise', 1)] },
    so_a4: { enemyKilled: [ap('brulure', 3, 'all')] },
    so_b1: { turnStart: first([draw(1)]) },
    so_b2: { turnStart: first([ink(1)]) },
    so_b3: {},
    so_b4: { cardPlayed: [IF(['==', V('playedTurn'), 4], [ink(1)])] },
    sa_a1: { runStart: [{ op: 'runMaxHp', n: 8 }] },
    sa_a2: { combatEnd: [{ op: 'runHeal', n: 3 }] },
    sa_a3: { combatStart: [self('soif', 1)] },
    sa_a4: { enemyKilled: [heal(5)] },
    sa_b1: { combatStart: [self('force', 1)] },
    sa_b2: { turnStart: first([ink(1)]) },
    sa_b3: { turnStart: [IF(['<', ['*', V('pHp'), 2], V('pMaxHp')], [ink(1)])] },
    sa_b4: {},
  },
  pilgrim('ch'),
  pilgrim('so'),
  pilgrim('sa'),
);

// ---------------------------------------------------------------- fioles
const POTIONS = {
  larme: [heal(18)], // hors combat : soin de la partie (géré par le moteur, fiole « anywhere »)
  feu: [pierce(20)],
  verre: [blk(14)],
  encre: [ink(2)],
  acide: [ap('fel', 3)],
  elixir: [self('force', 3)],
  corbeau: [draw(3)],
  cendre: [ap('faib', 2)],
};

// ---------------------------------------------------------------- événements (choix)
// cond : condition d'affichage ; do : opérations de partie ; text : phrase affichée ensuite
const say = (s) => ({ op: 'text', s });
const EVENTS = {
  reliquaireVerre: [[{ op: 'chooseEnchant', kind: 'bless' }], [say('La lumière se retire doucement.')]],
  forgeNoire: [[{ op: 'chooseEnchant', kind: 'curse' }], [say('Le feu sans couleur te regarde partir.')]],
  confessionnal: [[{ op: 'runHurt', n: 6 }, { op: 'chooseRemove' }], [say('Tu repars, plus lourd qu’avant.')]],
  fontaine: [
    [{ op: 'runHeal', n: 20 }, say('La chaleur remonte jusqu’au cœur.')],
    [{ op: 'runRandomRelic' }, { op: 'runAddCard', id: 'doute', n: 1 }, say('Tes doigts se referment sur quelque chose de froid.')],
  ],
  orgue: [
    [{ op: 'runHurt', n: 7 }, { op: 'runUpgradeRandom', n: 2 }],
    [{ op: 'runHeal', n: 8 }, say('Le silence, parfois, guérit.')],
  ],
  gisant: [
    [{ op: 'runHurt', n: 10 }, { op: 'runRandomCard', rarity: 'r' }],
    [{ op: 'runHeal', n: 12 }, say('Il te semble l’entendre respirer.')],
  ],
  vitrailPleure: [
    [{ op: 'runMaxHp', n: 6 }, say('Elles ont le goût du sel et de la pluie.')],
    [{ op: 'runGold', n: 75 }, { op: 'runAddCard', id: 'blessure', n: 1 }, say('Le verre te mord en tombant.')],
  ],
  pelerin: [
    { cond: ['>=', V('gold'), 40], do: [{ op: 'runGold', n: -40 }, { op: 'runRandomRelic' }, say('Il te glisse un objet dans la paume.')] },
    [say('Il rit doucement dans ton dos.')],
  ],
  cloches: [
    [{ op: 'chance', p: 0.5, then: [{ op: 'runRandomRelic' }, say('Un tintement clair. Quelque chose tombe à tes pieds.')], else: [{ op: 'runHurt', n: 12 }, say('Le bourdon s’abat. Tes oreilles saignent.')] }],
    [say('Les cordes oscillent encore quand tu t’éloignes.')],
  ],
  bibliotheque: [[{ op: 'chooseCard', n: 5 }], [{ op: 'runHeal', n: 15 }, say('Tu rêves de lettres enluminées.')]],
  pacte: [
    [{ op: 'runGold', n: 120 }, { op: 'runAddCard', id: 'doute', n: 2 }, say('Ton nom brûle un instant, puis disparaît.')],
    [say('La plume se brise d’elle-même.')],
  ],
  forge: [[{ op: 'chooseUpgrade' }], [{ op: 'runHeal', n: 10 }, say('Le feu chasse le froid des cryptes.')]],
};

// ---------------------------------------------------------------- transformations (ENCH)
const ENCH = {
  eco: { ok: ['>=', V('defCost'), 1] },
  vive: { onPlay: [draw(1)] },
  tenace: { ok: ['!=', V('defType'), 'pow'] },
  ardente: { onPlay: [pierce(3)] },
  sainte: { onPlay: [heal(2)] },
  sanglante: { ok: ['>', V('defVals'), 0] },
  fragile: { ok: ['and', ['>', V('defVals'), 0], ['!=', V('defType'), 'pow']] },
};

// ---------------------------------------------------------------- IA ennemie
// Les IA non aléatoires sont détectées automatiquement (cycle) par export-data.js ;
// seules les IA qui tirent au sort sont décrites ici.
const AI = {
  goule: { type: 'chance', first: 'griffes', p: 0.55, yes: 'morsure', no: 'griffes' },
  vitrailPossede: { type: 'chance', first: 'eclats', p: 0.6, yes: 'eclats', no: 'reflet' },
};

// ---------------------------------------------------------------- succès
// Conditions évaluées sur un événement : k ('combat' | 'run' | 'tick'), type (porte), won,
// pacts / palier (partie), enemies / maxBlock / burn / paid / hpLost / cturn (combat gagné),
// kills / potions / ench / maxLevel / trio (méta), gold (partie en cours, 0 sinon).
const combat = (cond) => ['and', ['==', V('k'), 'combat'], cond];
const runWon = (cond) => ['and', ['==', V('k'), 'run'], V('won'), cond];
const ACH = {
  premier: ['==', V('k'), 'combat'],
  gardien: combat(['==', V('type'), 'boss']),
  victoire: runWon(true),
  pacte1: runWon(['>=', V('pacts'), 1]),
  pactes3: runWon(['>=', V('pacts'), 3]),
  meute: combat(['and', ['==', V('type'), 'combat'], ['>=', V('enemies'), 3]]),
  escorte: combat(['and', ['==', V('type'), 'elite'], ['>=', V('enemies'), 2]]),
  rempart50: combat(['>=', V('maxBlock'), 50]),
  pyromane: combat(['>=', V('burn'), 40]),
  hemophile: combat(['>=', V('paid'), 25]),
  intouchable: combat(['and', ['==', V('type'), 'boss'], ['==', V('hpLost'), 0]]),
  eclair: combat(['==', V('cturn'), 1]),
  cent: ['>=', V('kills'), 100],
  trio: V('trio'),
  palier3: runWon(['>=', V('palier'), 3]),
  riche: ['>=', V('gold'), 300],
  alchimiste: ['>=', V('potions'), 10],
  verrier: ['>=', V('ench'), 5],
  niveau5: ['>=', V('maxLevel'), 5],
};

module.exports = { CARDS, PREVIEW, RELICS, PACTS, SKILLS, POTIONS, EVENTS, ENCH, AI, ACH };
