/* Grimoire de Vitrail — données : héros, états, transformations et aides de carte (les cartes, ennemis, reliques et événements sont dans data-*.js) */
(function (G) {
  'use strict';
  // langues (js/i18n.js) : sans elles (outils Node), les textes restent en français
  if (!G.T) G.T = (s, ...v) => (v.length ? s.replace(/\{(\d+)\}/g, (m, i) => (v[i] !== undefined ? v[i] : m)) : s);
  if (!G.L) G.L = (str, ...v) => str.reduce((a, x, i) => a + x + (i < v.length ? v[i] : ''), '');

  // ------------------------------------------------------------------ héros
  const HEROES = {
    chevalier: {
      id: 'chevalier', name: 'Le Chevalier', short: 'Chevalier', of: 'du Chevalier', play: 'Jouer avec le Chevalier', title: 'Gardien de la nef', hp: 96, color: 'saphir',
      deck: ['taille', 'taille', 'taille', 'taille', 'taille', 'egide', 'egide', 'egide', 'egide', 'heurt'],
      relic: 'ecuSaphir', art: 'knight',
      desc: 'Armure, contre-attaques et endurance. Il tient la ligne jusqu’à ce que l’ennemi se brise.',
    },
    sorciere: {
      id: 'sorciere', name: 'La Sorcière', short: 'Sorcière', of: 'de la Sorcière', play: 'Jouer avec la Sorcière', title: 'Lectrice des cendres', hp: 66, color: 'amethyste',
      deck: ['trait', 'trait', 'trait', 'trait', 'trait', 'voile', 'voile', 'voile', 'voile', 'embrasement'],
      relic: 'cendrier', art: 'witch', unlock: 1,
      desc: 'Elle enflamme l’ennemi et enchaîne les sorts. La Brûlure ronge sa cible à chaque tour, à travers l’Armure.',
    },
    saigneur: {
      id: 'saigneur', name: 'Le Saigneur', short: 'Saigneur', of: 'du Saigneur', play: 'Jouer avec le Saigneur', title: 'Prêtre du sang', hp: 90, color: 'rubis',
      deck: ['entaille', 'entaille', 'entaille', 'entaille', 'entaille', 'gardeFer', 'gardeFer', 'gardeFer', 'gardeFer', 'saignee'],
      relic: 'calice', art: 'bleeder', unlock: 3,
      desc: 'Il paie en PV des coups dévastateurs et se soigne en volant la vie. Plus il saigne, plus il frappe fort.',
    },
  };


  // ------------------------------------------------------------------ états
  const STATUS = {
    force: { name: 'Force', icon: 'force', good: true, desc: 'Chaque coup inflige {n} dégâts de plus.' },
    faib: { name: 'Faiblesse', icon: 'faib', good: false, desc: 'Faiblesses restantes : {n}. Chaque coup porté inflige 3 dégâts de moins et en efface une.' },
    fel: { name: 'Fêlure', icon: 'fel', good: false, desc: 'Fêlures restantes : {n}. Chaque coup reçu inflige 3 dégâts de plus et en efface une.' },
    epines: { name: 'Épines', icon: 'epines', good: true, desc: 'Renvoie {n} dégâts à chaque coup reçu ce tour.' },
    epinesP: { name: 'Couronne d’épines', icon: 'epines', good: true, desc: 'Renvoie {n} dégâts à chaque coup reçu.' },
    rempart: { name: 'Rempart', icon: 'rempart', good: true, desc: 'L’Armure ne disparaît plus à la fin du tour.' },
    martyre: { name: 'Martyre', icon: 'martyre', good: true, desc: 'Gagne {n} Armure au début de chaque tour.' },
    veille: { name: 'Veille', icon: 'veille', good: true, desc: 'Gagne {n} Encre au prochain tour.' },
    rituel: { name: 'Rituel', icon: 'force', good: true, desc: 'Gagne {n} Force à la fin de chaque tour.' },
    banniere: { name: 'Bannière', icon: 'banniere', good: true, desc: 'Inflige {n} dégâts chaque fois que tu gagnes de l’Armure.' },
    brulure: { name: 'Brûlure', icon: 'flame', good: false, desc: 'Subit {n} dégâts au début de son tour (à travers l’Armure), puis la Brûlure baisse de 1.' },
    braise: { name: 'Page ardente', icon: 'flame', good: true, desc: 'Chaque Technique jouée applique {n} Brûlure.' },
    brasier: { name: 'Brasier', icon: 'flame', good: true, desc: 'Applique {n} Brûlure au début de chaque tour.' },
    echo: { name: 'Écho', icon: 'bell', good: true, desc: 'La première carte de chaque tour est jouée deux fois.' },
    soif: { name: 'Soif', icon: 'drop', good: true, desc: 'Gagne {n} Force chaque fois que tu paies des PV.' },
    pacte: { name: 'Pacte de sang', icon: 'drop', good: true, desc: 'Paie {n} PV et gagne 1 Encre au début de chaque tour.' },
    calice: { name: 'Grand calice', icon: 'heart', good: true, desc: 'Chaque coup qui inflige des dégâts te soigne de {n} PV.' },
    veillee: { name: 'Veillée', icon: 'flame', good: true, desc: 'Quand un allié tombe, gagne {n} Force.' },
    plomb: { name: 'Corps de plomb', icon: 'rempart', good: true, desc: 'Gagne {n} Armure à chaque coup reçu.' },
    scelle: { name: 'Scellé', icon: 'key', good: true, desc: 'Abats-le avant {n} tour(s) : il s’ouvre et rend une relique en plus.' },
    vigilance: { name: 'Vigilance', icon: 'veille', good: true, desc: 'Pioche {n} carte(s) de plus à chaque tour.' },
    eclipse: { name: 'Éclipse', icon: 'flame', good: true, desc: 'La Brûlure des ennemis ne baisse plus qu’un tour sur deux.' },
    furie: { name: 'Furie', icon: 'drop', good: true, desc: 'Au début de ton tour, sous la moitié de tes PV, gagne {n} Force.' },
    transe: { name: 'Transe', icon: 'eye', good: true, desc: 'Pioche {n} carte(s) chaque fois que tu paies des PV.' },
    remparts: { name: 'Rempart', icon: 'rempart', good: true, desc: 'Garde jusqu’à {n} Armure à la fin de chaque tour.' },
    etendard: { name: 'Étendard fendu', icon: 'banniere', good: true, desc: 'Ta première Attaque de chaque tour inflige {n} dégâts directs de plus.' },
    croisade: { name: 'Croisade', icon: 'rempart', good: true, desc: 'À la fin du tour, inflige 1 dégât direct par tranche de {n} Armure.' },
    cendres: { name: 'Cendres vives', icon: 'flame', good: true, desc: 'Quand un ennemi tombe, applique {n} Brûlure aux autres.' },
    lentille: { name: 'Lentille d’ambre', icon: 'flame', good: true, desc: 'Chaque tour, la première Brûlure que tu appliques en applique {n} de plus.' },
    transfusion: { name: 'Transfusion', icon: 'heart', good: true, desc: 'Quand tu te soignes, gagne {n} fois ces PV en Armure.' },
    voeu: { name: 'Vœu de verre', icon: 'shield', good: true, desc: 'Chaque Éclat te donne {n} Armure.' },
    lumiere: { name: 'Lame de lumière', icon: 'sun', good: true, desc: 'Au début de chaque tour, ta rosace reçoit {n} Encre dormante.' },
    rosaceGuerre: { name: 'Rosace de guerre', icon: 'rose', good: true, desc: 'Chaque Éclat inflige {n} dégâts à tous les ennemis.' },
    encreFeu: { name: 'Encre de feu', icon: 'flame', good: true, desc: 'Chaque Éclat applique {n} Brûlure à tous les ennemis.' },
    verset: { name: 'Verset vif', icon: 'book', good: true, desc: 'Ta première Technique de chaque tour pioche {n} carte.' },
    grimoire: { name: 'Grimoire ouvert', icon: 'book', good: true, desc: 'Chaque Éclat te fait piocher {n} carte(s).' },
    coeurVerre: { name: 'Cœur de verre', icon: 'heart', good: true, desc: 'Chaque Éclat te soigne de {n} PV.' },
    veine: { name: 'Veine ouverte', icon: 'drop', good: true, desc: 'Au début de chaque tour, paie {n} PV, pioche 1 carte et verse 1 Encre dormante dans ta rosace.' },
    riteEcarlate: { name: 'Rite écarlate', icon: 'drop', good: true, desc: 'Chaque Éclat te donne {n} Force.' },
    hemorragie: { name: 'Hémorragie', icon: 'drop', good: true, desc: 'Quand tu paies des PV, inflige 1 dégât direct par tranche de {n} PV payés.' },
    echoSecond: { name: 'Écho', icon: 'bell', good: true, desc: 'La première carte du deuxième tour est jouée deux fois.' },
    echoEven: { name: 'Écho', icon: 'bell', good: true, desc: 'À chaque tour pair, la première carte est jouée deux fois.' },
    echoNext: { name: 'Écho de verre', icon: 'bell', good: true, desc: 'Attaques ou Techniques encore jouées deux fois ce tour : {n}.' },
    braiseVeille: { name: 'Braise en veille', icon: 'flame', good: true, desc: 'À la fin de ton tour, s’il te reste de l’Encre, applique {n} Brûlure à tous les ennemis.' },
    ecuSerti: { name: 'Écu serti', icon: 'rempart', good: true, desc: 'Au début de chaque tour, gagne {n} Armure par vitrail serti dans ta rosace.' },
    sangDormant: { name: 'Sang dormant', icon: 'drop', good: true, desc: 'La première fois que tu paies des PV à chaque tour, verse {n} Encre dormante dans ta rosace.' },
  };


  // ------------------------------------------------------------------ cartes transformées
  // Une carte peut porter une transformation : bénédiction (avantage pur) ou malédiction
  // (plus puissante, mais avec un prix). Elle est notée dans l'instance de la carte : card.ench.
  const ENCH = {
    eco: { name: 'Économe', kind: 'bless', desc: 'Coûte 1 Encre de moins.', ok: (def) => def.cost >= 1 },
    vive: { name: 'Vive', kind: 'bless', desc: 'Pioche 1 carte quand tu la joues.', onPlay: (c) => c.draw(1) },
    tenace: { name: 'Tenace', kind: 'bless', desc: 'Reste dans ta main à la fin du tour.', ok: (def) => def.type !== 'pow' },
    ardente: { name: 'Ardente', kind: 'bless', desc: 'Inflige 3 dégâts à la cible quand tu la joues.', onPlay: (c) => c.pierce(3) },
    sainte: { name: 'Sainte', kind: 'bless', desc: 'Soigne 2 PV quand tu la joues.', onPlay: (c) => c.heal(2) },
    sanglante: { name: 'Sanglante', kind: 'curse', desc: 'Ses valeurs augmentent de moitié, mais elle coûte 2 PV.', mul: 1.5, hp: 2, ok: (def) => Object.keys(def.v || {}).length > 0 },
    fragile: { name: 'Fragile', kind: 'curse', desc: 'Ses valeurs doublent, mais elle s’épuise.', mul: 2, exhaust: true, ok: (def) => Object.keys(def.v || {}).length > 0 && def.type !== 'pow' },
  };
  G.ENCH = ENCH;
  /** Transformations possibles pour une carte (kind : 'bless' ou 'curse'). */
  G.enchOptions = function (cardInst, kind) {
    const def = G.CARDS[cardInst.id];
    if (def.type === 'curse' || cardInst.ench) return [];
    return Object.keys(ENCH).filter((k) => ENCH[k].kind === kind && (!ENCH[k].ok || ENCH[k].ok(def)));
  };

  G.cardCost = function (cardInst) {
    const def = G.CARDS[cardInst.id];
    if (def.unplayable) return -1;
    const vr = G.cardVariant(cardInst);
    let cost = vr && vr.cost !== undefined ? vr.cost : cardInst.up && def.upCost !== undefined ? def.upCost : def.cost;
    if (cardInst.ench === 'eco') cost = Math.max(0, cost - 1);
    return cost;
  };
  /** PV à payer pour jouer la carte (Saigneur, cartes sanglantes). */
  G.cardHp = function (cardInst) {
    const def = G.CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    let hp = def.hp ? (vr && vr.hp !== undefined ? vr.hp : cardInst.up && def.upHp !== undefined ? def.upHp : def.hp) : 0;
    if (cardInst.ench && ENCH[cardInst.ench] && ENCH[cardInst.ench].hp) hp += ENCH[cardInst.ench].hp;
    return hp;
  };
  /** Variante B de l'amélioration (si la carte a été améliorée dans ce sens), sinon null. */
  G.cardVariant = (cardInst) => {
    const def = G.CARDS[cardInst.id];
    return cardInst.up && cardInst.ub && def.upB ? def.upB : null;
  };
  /** Nom affiché : « Taille+ » ou le nom propre de la variante. */
  G.cardName = (cardInst) => {
    const def = G.CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    return vr ? vr.name : def.name + (cardInst.up ? '+' : '');
  };
  G.cardTextOf = (cardInst) => {
    const def = G.CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    if (vr && vr.text) return vr.text;
    return cardInst.up && def.textUp ? def.textUp : def.text;
  };
  G.cardVals = (cardInst) => {
    const def = G.CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    const v = vr ? Object.assign({}, def.v, vr.v) : cardInst.up ? Object.assign({}, def.v, def.up) : Object.assign({}, def.v);
    const en = cardInst.ench && ENCH[cardInst.ench];
    if (en && en.mul) for (const k in v) if (typeof v[k] === 'number' && v[k] > 0) v[k] = Math.ceil(v[k] * en.mul);
    return v;
  };

  G.HEROES = HEROES;

  // ------------------------------------------------------------------ voies : une autre façon de commencer
  // Chaque voie remplace deux ou trois cartes du paquet de départ par d'autres (le paquet reste à dix cartes), parfois contre des PV.
  // Elles se débloquent par une victoire avec le héros.
  const BUILDS = {
    chevalier: [
      { id: 'ch_rempart', name: 'Voie du rempart', desc: 'Bastion et Riposte remplacent une Taille et une Égide : plus de pioche et d’Épines, un peu moins de coups. PV de départ −10.', remove: ['taille', 'egide'], add: ['bastion', 'riposte'], hp: -10 },
      { id: 'ch_lame', name: 'Voie de la lame', desc: 'Double taille et Lame de vitrail remplacent deux Égides : tu frappes bien plus, mais tu es moins protégé. PV de départ −4.', remove: ['egide', 'egide'], add: ['doubleTaille', 'lameVitrail'], hp: -4 },
    ],
    sorciere: [
      { id: 'so_braise', name: 'Voie de la braise', desc: 'Étincelle et Cendres vives remplacent un Trait et un Voile : la Brûlure s’allume plus vite. PV de départ −6.', remove: ['trait', 'voile'], add: ['etincelle', 'cendresVives'], hp: -6 },
      { id: 'so_verbe', name: 'Voie du verbe', desc: 'Litanie, Plume de feu et Murmure remplacent un Trait et deux Voiles : un paquet vif, à enchaîner.', remove: ['trait', 'voile', 'voile'], add: ['litanie', 'plumeFeu', 'murmure'] },
    ],
    saigneur: [
      { id: 'sa_vif', name: 'Voie du sang vif', desc: 'Morsure et Lame écarlate remplacent une Entaille et une Garde : tu voles la vie et frappes plus fort à bas PV. PV de départ −18.', remove: ['entaille', 'gardeFer'], add: ['morsureSang', 'lameEcarlate'], hp: -18 },
      { id: 'sa_sacrifice', name: 'Voie du sacrifice', desc: 'Petit pacte, Fouet de sang et Sang chaud remplacent deux Gardes et une Entaille : tu paies plus de PV pour jouer plus vite.', remove: ['gardeFer', 'gardeFer', 'entaille'], add: ['petitPacte', 'fouetSang', 'sangChaud'] },
    ],
  };
  G.BUILDS = BUILDS;
  /** Cherche une voie par identifiant parmi celles d'un héros. */
  G.buildOf = (hero, id) => (BUILDS[hero] || []).find((b) => b.id === id) || null;
  /** La carte avec son article : form 'un' (« une Égide », « un Trait de cendre »), 'mon' (« mon Égide », « ma Taille »)
   *  ou 'dun' (« d’une Égide ») — champ masc des cartes. Dans une autre langue : « an Aegis », « my Aegis ». */
  G.cardRef = (id, form) => {
    const d = (G.CARDS && G.CARDS[id]) || {};
    const name = d.name || '';
    if (G.I18N && G.I18N.lang !== 'fr') return (form === 'mon' ? 'my' : /^[AEIOU]/i.test(name) ? 'an' : 'a') + ' ' + name;
    const vowel = /^[AEIOUYÉÈÊÂÎÔÛ]/i.test(name);
    if (form === 'mon') return (d.masc || vowel ? 'mon ' : 'ma ') + name;
    return (form === 'dun' ? 'd’' : '') + (d.masc ? 'un ' : 'une ') + name;
  };
  /** Nom court d'un héros : « Chevalier ». */
  G.heroShort = (id) => (G.HEROES[id] ? G.HEROES[id].short || G.HEROES[id].name : String(id || ''));
  G.STATUS = STATUS;
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
