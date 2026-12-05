/* Grimoire de Vitrail — données : cartes, ennemis, reliques, événements */
(function (G) {
  'use strict';

  // ------------------------------------------------------------------ cartes
  // type : atk (attaque), skl (technique), pow (pouvoir), curse (malédiction)
  // rareté : start, c (commune), u (peu commune), r (rare), curse
  // v / up : valeurs de base et améliorées ; {D} = dégâts modifiés par les états
  const CARDS = {};
  function card(id, o) {
    o.id = id;
    CARDS[id] = o;
  }

  // ---------- Chevalier (saphir)
  card('taille', {
    upB: { name: 'Taille vive', v: { d: 8, Q: 1 }, text: 'Inflige {D} dégâts. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Taille', type: 'atk', rarity: 'start', cost: 1,
    v: { d: 7 }, up: { d: 10 }, text: 'Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'sword', quote: 'Le fer se souvient de chaque prière.',
  });
  card('egide', {
    upB: { name: 'Égide piquante', v: { b: 6, E: 2 }, text: 'Gagne {b} Armure et {E} Épines ce tour.' },
    hero: 'chevalier', name: 'Égide', type: 'skl', rarity: 'start', cost: 1,
    v: { b: 5 }, up: { b: 8 }, text: 'Gagne {b} Armure.',
    play: (c, v) => c.block(v.b),
    art: 'shield', quote: 'Derrière le verre, la lumière ; derrière l’écu, le cœur.',
  });
  card('heurt', {
    upB: { name: 'Heurt léger', v: { d: 8, f: 2 }, cost: 1 },
    hero: 'chevalier', name: 'Heurt du pavois', type: 'atk', rarity: 'start', cost: 2,
    v: { d: 8, f: 2 }, up: { d: 10, f: 3 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', v.f);
    },
    art: 'shieldSword', quote: 'Un bouclier est aussi un marteau.',
  });
  card('riposte', {
    upB: { name: 'Riposte vive', v: { b: 5, t: 3, Q: 1 }, text: 'Gagne {b} Armure et {t} Épines ce tour. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Riposte', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 4, t: 3 }, up: { b: 6, t: 5 }, text: 'Gagne {b} Armure et {t} Épines ce tour.',
    play: (c, v) => {
      c.block(v.b);
      c.self('epines', v.t);
    },
    art: 'swords', quote: 'Frappe-moi, et tu frapperas l’acier.',
  });
  card('doubleTaille', {
    upB: { name: 'Taille aiguë', v: { d: 5, W: 1 }, text: 'Inflige {D} dégâts deux fois. Applique {W} Faiblesse.' },
    hero: 'chevalier', name: 'Double taille', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts deux fois.',
    play: (c, v) => c.attack(v.d, 2),
    art: 'swords', quote: 'L’aller, puis le retour.',
  });
  card('lameVitrail', {
    upB: { name: 'Lame fine', v: { d: 4, W: 1 }, text: 'Inflige {D} dégâts. Pioche 1 carte. Applique {W} Faiblesse.' },
    hero: 'chevalier', name: 'Lame de vitrail', type: 'atk', rarity: 'c', cost: 0,
    v: { d: 3 }, up: { d: 5 }, text: 'Inflige {D} dégâts. Pioche 1 carte.',
    play: (c, v) => {
      c.attack(v.d);
      c.draw(1);
    },
    art: 'shard', quote: 'Un éclat de saint, aiguisé.',
  });
  card('bastion', {
    upB: { name: 'Bastion hérissé', v: { b: 8, E: 2 }, text: 'Gagne {b} Armure et {E} Épines ce tour. Pioche 1 carte.' },
    hero: 'chevalier', name: 'Bastion', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 7 }, up: { b: 10 }, text: 'Gagne {b} Armure. Pioche 1 carte.',
    play: (c, v) => {
      c.block(v.b);
      c.draw(1);
    },
    art: 'tower', quote: 'Les murs aussi savent attendre.',
  });
  card('pommeau', {
    upB: { name: 'Pommeau lourd', v: { d: 4, f: 2, F: 1 }, text: 'Inflige {D} dégâts. Applique {f} Faiblesse et {F} Fêlure.' },
    hero: 'chevalier', name: 'Coup de pommeau', type: 'atk', rarity: 'c', cost: 0,
    v: { d: 4, f: 1 }, up: { d: 6, f: 2 }, text: 'Inflige {D} dégâts. Applique {f} Faiblesse.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('faib', v.f);
    },
    art: 'fist', quote: 'La garde est une arme que l’on oublie.',
  });
  card('ordalie', {
    upB: { name: 'Ordalie vive', v: { d: 9, f: 1, Q: 1 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Ordalie', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 8, f: 1 }, up: { d: 10, f: 2 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', v.f);
    },
    art: 'flame', quote: 'Le feu dira qui ment.',
  });
  card('murLances', {
    upB: { name: 'Mur de lances léger', v: { d: 7, b: 7 }, cost: 1 },
    hero: 'chevalier', name: 'Mur de lances', type: 'atk', rarity: 'c', cost: 2,
    v: { d: 8, b: 8 }, up: { d: 11, b: 11 }, text: 'Inflige {D} dégâts. Gagne {b} Armure.',
    play: (c, v) => {
      c.attack(v.d);
      c.block(v.b);
    },
    art: 'lance', quote: 'Cent pointes, un seul serment.',
  });
  card('contreCoup', {
    upB: { name: 'Contre-coup vif', v: { d: 7, b: 6, Q: 1 }, text: 'Inflige {D} dégâts. Si l’ennemi prépare une attaque, gagne {b} Armure. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Contre-coup', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 6, b: 6 }, up: { d: 8, b: 9 }, text: 'Inflige {D} dégâts. Si l’ennemi prépare une attaque, gagne {b} Armure.',
    play: (c, v) => {
      c.attack(v.d);
      if (c.enemyAttacks()) c.block(v.b);
    },
    art: 'shieldSword', quote: 'Lire le geste avant le geste.',
  });
  card('veille', {
    upB: { name: 'Veille sobre', v: { b: 6 }, cost: 0 },
    hero: 'chevalier', name: 'Veille', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 6 }, up: { b: 9 }, text: 'Gagne {b} Armure. Au prochain tour, gagne 1 Encre.',
    play: (c, v) => {
      c.block(v.b);
      c.self('veille', 1);
    },
    art: 'candle', quote: 'Une flamme pour la nuit, une autre pour l’aube.',
  });
  card('chargeSainte', {
    upB: { name: 'Charge fendue', v: { d: 16, F: 2 }, text: 'Inflige {D} dégâts. Applique {F} Fêlure.' },
    hero: 'chevalier', name: 'Charge sainte', type: 'atk', rarity: 'c', cost: 2,
    v: { d: 14 }, up: { d: 19 }, text: 'Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'lance', quote: 'La nef tremble sous les sabots.',
  });
  card('ferContreFer', {
    upB: { name: 'Fer contre fer léger', v: { x: 0 }, cost: 0, text: 'Inflige des dégâts égaux à ton Armure.' },
    hero: 'chevalier', name: 'Fer contre fer', type: 'atk', rarity: 'u', cost: 1,
    v: { x: 0 }, up: { x: 5 }, text: 'Inflige des dégâts égaux à ton Armure.', textUp: 'Inflige des dégâts égaux à ton Armure +{x}.',
    play: (c, v) => c.attack(c.p.block + v.x),
    preview: (c, v) => c.p.block + v.x,
    art: 'shield', quote: 'Mon rempart est ma colère.',
  });
  card('voeuPierre', {
    upB: { name: 'Vœu léger', v: { b: 13 }, cost: 1 },
    hero: 'chevalier', name: 'Vœu de pierre', type: 'skl', rarity: 'u', cost: 2,
    v: { b: 13 }, up: { b: 18 }, text: 'Gagne {b} Armure.',
    play: (c, v) => c.block(v.b),
    art: 'tower', quote: 'Je serai la colonne.',
  });
  card('serment', {
    upB: { name: 'Serment hâtif', v: { s: 2 }, cost: 0 },
    hero: 'chevalier', name: 'Serment de fer', type: 'pow', rarity: 'u', cost: 1,
    v: { s: 2 }, up: { s: 3 }, text: 'Gagne {s} Force.',
    play: (c, v) => c.self('force', v.s),
    art: 'hand', quote: 'Les mots gravés ne s’effacent pas.',
  });
  card('couronneFer', {
    upB: { name: 'Couronne bardée', v: { t: 3, A: 6 }, text: 'Gagne {t} Épines permanentes et {A} Armure.' },
    hero: 'chevalier', name: 'Couronne de fer', type: 'pow', rarity: 'u', cost: 1,
    v: { t: 3 }, up: { t: 5 }, text: 'Gagne {t} Épines permanentes.',
    play: (c, v) => c.self('epinesP', v.t),
    art: 'crown', quote: 'Qui me touche se blesse.',
  });
  card('defi', {
    upB: { name: 'Défi pressant', v: { f: 2, Q: 1 }, text: 'Applique {f} Faiblesse. Pioche {Q} carte. Épuise.' },
    hero: 'chevalier', name: 'Défi', type: 'skl', rarity: 'u', cost: 0, exhaust: true,
    v: { f: 2 }, up: { f: 3 }, text: 'Applique {f} Faiblesse. Épuise.',
    play: (c, v) => c.apply('faib', v.f),
    art: 'fist', quote: 'Viens. Je t’attends.',
  });
  card('bouclierArdent', {
    upB: { name: 'Bouclier léger', v: { b: 8, t: 4 }, cost: 1 },
    hero: 'chevalier', name: 'Bouclier ardent', type: 'skl', rarity: 'u', cost: 2,
    v: { b: 11, t: 5 }, up: { b: 14, t: 7 }, text: 'Gagne {b} Armure et {t} Épines ce tour.',
    play: (c, v) => {
      c.block(v.b);
      c.self('epines', v.t);
    },
    art: 'shieldFlame', quote: 'L’écu rougeoie comme une forge.',
  });
  card('lumiereChoeur', {
    upB: { name: 'Lumière claire', v: { h: 7, Q: 1 }, text: 'Soigne {h} PV. Pioche {Q} carte. Épuise.' },
    hero: 'chevalier', name: 'Lumière du chœur', type: 'skl', rarity: 'u', cost: 1, exhaust: true,
    v: { h: 6 }, up: { h: 10 }, text: 'Soigne {h} PV. Épuise.',
    play: (c, v) => c.heal(v.h),
    art: 'sun', quote: 'Le soleil traverse les saints et se pose sur toi.',
  });
  card('execution', {
    upB: { name: 'Exécution preste', v: { d: 9 }, cost: 1 },
    hero: 'chevalier', name: 'Exécution', type: 'atk', rarity: 'u', cost: 2,
    v: { d: 10 }, up: { d: 13 }, text: 'Inflige {D} dégâts. Double si l’ennemi a moins de la moitié de ses PV.',
    play: (c, v) => c.attack(c.e.hp * 2 < c.e.maxHp ? v.d * 2 : v.d),
    art: 'axe', quote: 'Le dernier coup est toujours le plus juste.',
  });
  card('benediction', {
    upB: { name: 'Grâce vive', v: { n: 2 }, cost: 0 },
    hero: 'chevalier', name: 'Grâce du verrier', type: 'skl', rarity: 'u', cost: 1,
    v: { n: 2 }, up: { n: 3 }, text: 'Pioche {n} cartes.',
    play: (c, v) => c.draw(v.n),
    art: 'chalice', quote: 'Le verre se souffle, la grâce aussi.',
  });
  card('frappeVerre', {
    upB: { name: 'Frappe tranchante', v: { d: 6, F: 1 }, text: 'Inflige {D} dégâts. Applique 2 Fêlure et 1 Faiblesse.' },
    hero: 'chevalier', name: 'Frappe de verre', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 5 }, up: { d: 8 }, text: 'Inflige {D} dégâts. Applique 1 Fêlure et 1 Faiblesse.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', 1);
      c.apply('faib', 1);
    },
    art: 'shard', quote: 'Le vitrail coupe ceux qui le brisent.',
  });
  card('rempart', {
    upB: { name: 'Rempart massif', v: { A: 8 }, cost: 2, text: 'Ton Armure ne disparaît plus à la fin du tour. Gagne {A} Armure.' },
    hero: 'chevalier', name: 'Rempart', type: 'pow', rarity: 'r', cost: 2, upCost: 1,
    v: {}, up: {}, text: 'Ton Armure ne disparaît plus à la fin du tour.',
    play: (c) => c.self('rempart', 1),
    art: 'tower', quote: 'Pierre sur pierre, jusqu’au ciel.',
  });
  card('martyre', {
    upB: { name: 'Martyre hâtif', v: { b: 3 }, cost: 1 },
    hero: 'chevalier', name: 'Martyre', type: 'pow', rarity: 'r', cost: 2,
    v: { b: 4 }, up: { b: 6 }, text: 'Au début de chaque tour, gagne {b} Armure.',
    play: (c, v) => c.self('martyre', v.b),
    art: 'heart', quote: 'Chaque blessure devient un vitrail.',
  });
  card('echoCloche', {
    upB: { name: 'Écho sourd', v: { Q: 1 }, cost: 2, text: 'Double ton Armure. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Écho de cloche', type: 'skl', rarity: 'r', cost: 2, upCost: 1,
    v: {}, up: {}, text: 'Double ton Armure.',
    play: (c) => c.block(c.p.block, true),
    art: 'bell', quote: 'Un seul coup, et la tour entière répond.',
  });
  card('jugement', {
    upB: { name: 'Jugement hâtif', v: { d: 20 }, cost: 2 },
    hero: 'chevalier', name: 'Jugement', type: 'atk', rarity: 'r', cost: 3,
    v: { d: 22 }, up: { d: 30 }, text: 'Inflige {D} dégâts. Applique 3 Fêlure.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', 3);
    },
    art: 'eye', quote: 'Rien n’échappe au regard de la rosace.',
  });
  card('derniereCathedrale', {
    upB: { name: 'Dernière nef vive', v: { b: 3, Q: 1 }, text: 'Gagne {b} Armure pour chaque carte dans ta main. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Dernière nef', type: 'skl', rarity: 'r', cost: 1,
    v: { b: 3 }, up: { b: 4 }, text: 'Gagne {b} Armure pour chaque carte dans ta main.',
    play: (c, v) => c.block(v.b * c.hand.length),
    art: 'rose', quote: 'Chaque carte, une pierre ; chaque pierre, une prière.',
  });

  card('coupEcu', {
    upB: { name: 'Coup d’écu hérissé', v: { d: 6, x: 5, E: 2 }, text: 'Inflige {D} dégâts. Si tu as de l’Armure, {x} dégâts de plus. Gagne {E} Épines ce tour.' },
    hero: 'chevalier', name: 'Coup d’écu', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 5, x: 5 }, up: { d: 7, x: 6 }, text: 'Inflige {D} dégâts. Si tu as de l’Armure, {x} dégâts de plus.',
    play: (c, v) => c.attack(v.d + (c.p.block > 0 ? v.x : 0)),
    art: 'shield', quote: 'Le rebord de l’écu est une lame qui s’ignore.',
  });
  card('priereGuet', {
    upB: { name: 'Prière profonde', v: { b: 5, Q: 1 }, text: 'Gagne {b} Armure. Pioche 2 cartes. Épuise.' },
    hero: 'chevalier', name: 'Prière du guet', type: 'skl', rarity: 'c', cost: 0, exhaust: true,
    v: { b: 4 }, up: { b: 7 }, text: 'Gagne {b} Armure. Pioche 1 carte. Épuise.',
    play: (c, v) => {
      c.block(v.b);
      c.draw(1);
    },
    art: 'candle', quote: 'Que la nuit passe sans moi.',
  });
  card('assaut', {
    upB: { name: 'Assaut hâtif', v: { d: 4 }, cost: 0 },
    hero: 'chevalier', name: 'Assaut furieux', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts, une fois de plus par Attaque déjà jouée ce tour.',
    play: (c, v) => c.attack(v.d, Math.max(1, c.stats.atkTurn)),
    art: 'axe', quote: 'Chaque coup appelle le suivant.',
  });
  card('paradeParfaite', {
    upB: { name: 'Parade vive', v: { m: 20 }, cost: 0 },
    hero: 'chevalier', name: 'Parade parfaite', type: 'skl', rarity: 'u', cost: 1,
    v: { m: 20 }, up: { m: 32 }, text: 'Gagne autant d’Armure que les dégâts annoncés par l’ennemi (au plus {m}).',
    play: (c, v) => {
      const m = c.e.intent;
      const d = m && m.dmg ? c.calcDamage(c.e, c.p, m.dmg, true) * (m.hits || 1) : 0;
      c.block(Math.min(v.m, d));
    },
    art: 'shieldSword', quote: 'Je savais où tu frapperais.',
  });
  card('banniere', {
    upB: { name: 'Bannière hâtive', v: { n: 2 }, cost: 1 },
    hero: 'chevalier', name: 'Bannière de la nef', type: 'pow', rarity: 'r', cost: 2,
    v: { n: 2 }, up: { n: 3 }, text: 'Chaque fois que tu gagnes de l’Armure, inflige {n} dégâts.',
    play: (c, v) => c.self('banniere', v.n),
    art: 'lance', quote: 'Tant que flotte la bannière, la nef tient.',
  });
  card('vigilance', {
    upB: { name: 'Vigilance vive', v: { Q: 1 }, cost: 1, text: 'Pioche 1 carte de plus au début de chaque tour. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Vigilance', type: 'pow', rarity: 'r', cost: 1, upCost: 0,
    v: {}, up: {}, text: 'Pioche 1 carte de plus au début de chaque tour.',
    play: (c) => c.self('vigilance', 1),
    art: 'eye', quote: 'Le sommeil est pour les gisants.',
  });

  // ---------- Sorcière (améthyste) : brûlure et sorts enchaînés
  const SO = 'sorciere';
  card('trait', {
    upB: { name: 'Trait vif', v: { d: 7, B: 1 }, text: 'Inflige {D} dégâts. Applique {B} Brûlure.' },
    hero: SO, name: 'Trait de cendre', type: 'atk', rarity: 'start', cost: 1,
    v: { d: 6 }, up: { d: 9 }, text: 'Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'feather', quote: 'La plume trempée dans la braise écrit en lettres de feu.',
  });
  card('voile', {
    upB: { name: 'Voile vif', v: { b: 6, Q: 1 }, text: 'Gagne {b} Armure. Pioche {Q} carte.' },
    hero: SO, name: 'Voile d’ombre', type: 'skl', rarity: 'start', cost: 1,
    v: { b: 5 }, up: { b: 8 }, text: 'Gagne {b} Armure.',
    play: (c, v) => c.block(v.b),
    art: 'moon', quote: 'La nuit m’habille.',
  });
  card('embrasement', {
    upB: { name: 'Flamme lente', v: { u: 4, A: 4 }, text: 'Applique {u} Brûlure. Gagne {A} Armure.' },
    hero: SO, name: 'Embrasement', type: 'skl', rarity: 'start', cost: 1,
    v: { u: 3 }, up: { u: 5 }, text: 'Applique {u} Brûlure.',
    play: (c, v) => c.apply('brulure', v.u),
    art: 'flame', quote: 'Tout ce qui brûle finit par parler.',
  });
  card('etincelle', {
    upB: { name: 'Étincelle vive', v: { d: 3, u: 1, Q: 1 }, text: 'Inflige {D} dégâts. Applique {u} Brûlure. Pioche {Q} carte.' },
    hero: SO, name: 'Étincelle', type: 'atk', rarity: 'c', cost: 0,
    v: { d: 3, u: 1 }, up: { d: 4, u: 2 }, text: 'Inflige {D} dégâts. Applique {u} Brûlure.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('brulure', v.u);
    },
    art: 'star', quote: 'Il suffit d’une seule.',
  });
  card('litanie', {
    upB: { name: 'Litanie vive', v: { d: 3, x: 2 }, cost: 0 },
    hero: SO, name: 'Litanie', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 4, x: 2 }, up: { d: 5, x: 3 }, text: 'Inflige {D} dégâts, +{x} par carte déjà jouée ce tour.',
    play: (c, v) => c.attack(v.d + v.x * (c.stats.playedTurn || 0)),
    art: 'book', quote: 'Chaque verset appelle le suivant.',
  });
  card('cendresVives', {
    upB: { name: 'Cendres couvantes', v: { u: 3, A: 4 }, text: 'Applique {u} Brûlure. Pioche 1 carte. Gagne {A} Armure.' },
    hero: SO, name: 'Cendres vives', type: 'skl', rarity: 'c', cost: 1,
    v: { u: 2 }, up: { u: 4 }, text: 'Applique {u} Brûlure. Pioche 1 carte.',
    play: (c, v) => {
      c.apply('brulure', v.u);
      c.draw(1);
    },
    art: 'flame', quote: 'Souffle doucement, et la braise répond.',
  });
  card('murCendres', {
    upB: { name: 'Mur ardent', v: { b: 7, x: 4, B: 1 }, text: 'Gagne {b} Armure, et {x} de plus si l’ennemi brûle. Applique {B} Brûlure.' },
    hero: SO, name: 'Mur de cendres', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 7, x: 4 }, up: { b: 9, x: 5 }, text: 'Gagne {b} Armure, et {x} de plus si l’ennemi brûle.',
    play: (c, v) => c.block(v.b + (c.burn() > 0 ? v.x : 0)),
    art: 'tower', quote: 'Un rempart de suie entre moi et toi.',
  });
  card('murmure', {
    upB: { name: 'Murmure protecteur', v: { n: 2, A: 4 }, text: 'Pioche {n} cartes. Gagne {A} Armure. Épuise.' },
    hero: SO, name: 'Murmure', type: 'skl', rarity: 'c', cost: 0, exhaust: true,
    v: { n: 2 }, up: { n: 3 }, text: 'Pioche {n} cartes. Épuise.',
    play: (c, v) => c.draw(v.n),
    art: 'eye', quote: 'Les pages tournent toutes seules.',
  });
  card('flecheSoufre', {
    upB: { name: 'Flèche fêlante', v: { d: 9, F: 1 }, text: 'Inflige {D} dégâts. Applique 1 Faiblesse et {F} Fêlure.' },
    hero: SO, name: 'Flèche de soufre', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 8 }, up: { d: 11 }, text: 'Inflige {D} dégâts. Applique 1 Faiblesse.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('faib', 1);
    },
    art: 'lance', quote: 'Elle sent l’œuf pourri et l’enfer.',
  });
  card('braiseNoire', {
    upB: { name: 'Braise noire légère', v: { d: 6 }, cost: 1 },
    hero: SO, name: 'Braise noire', type: 'atk', rarity: 'c', cost: 2,
    v: { d: 7 }, up: { d: 10 }, text: 'Inflige {D} dégâts. Augmente de moitié la Brûlure de l’ennemi.',
    play: (c, v) => {
      c.attack(v.d);
      if (c.burn() > 1) c.apply('brulure', Math.floor(c.burn() / 2));
    },
    art: 'flame', quote: 'Le feu noir ne s’éteint jamais tout à fait.',
  });
  card('sceauLunaire', {
    upB: { name: 'Sceau vif', v: { b: 5 }, cost: 0 },
    hero: SO, name: 'Sceau lunaire', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 6 }, up: { b: 9 }, text: 'Gagne {b} Armure. Au prochain tour, gagne 1 Encre.',
    play: (c, v) => {
      c.block(v.b);
      c.self('veille', 1);
    },
    art: 'moon', quote: 'La lune garde ce que je lui confie.',
  });
  card('combustion', {
    upB: { name: 'Combustion vive', v: { d: 5, B: 1 }, text: 'Inflige {D} dégâts, plus la Brûlure de l’ennemi. Applique {B} Brûlure.' },
    hero: SO, name: 'Combustion', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 4 }, up: { d: 7 }, text: 'Inflige {D} dégâts, plus la Brûlure de l’ennemi.',
    play: (c, v) => c.attack(v.d + c.burn()),
    preview: (c, v) => v.d + c.burn(),
    art: 'sun', quote: 'Ce qui couvait éclate.',
  });
  card('pageArdente', {
    upB: { name: 'Page vive', v: { u: 1 }, cost: 0 },
    hero: SO, name: 'Page ardente', type: 'pow', rarity: 'u', cost: 1,
    v: { u: 1 }, up: { u: 2 }, text: 'Chaque fois que tu joues une Technique, applique {u} Brûlure.',
    play: (c, v) => c.self('braise', v.u),
    art: 'book', quote: 'Le grimoire s’enflamme sans se consumer.',
  });
  card('cercleCendre', {
    upB: { name: 'Cercle léger', v: { b: 8, u: 2 }, cost: 1 },
    hero: SO, name: 'Cercle de cendre', type: 'skl', rarity: 'u', cost: 2,
    v: { b: 11, u: 2 }, up: { b: 14, u: 3 }, text: 'Gagne {b} Armure. Applique {u} Brûlure.',
    play: (c, v) => {
      c.block(v.b);
      c.apply('brulure', v.u);
    },
    art: 'rose', quote: 'Nul ne franchit le cercle.',
  });
  card('incantation', {
    upB: { name: 'Incantation vive', v: { Q: 1 }, cost: 1, text: 'Gagne 2 Encre. Pioche {Q} carte. Épuise.' },
    hero: SO, name: 'Incantation', type: 'skl', rarity: 'u', cost: 1, upCost: 0, exhaust: true,
    v: {}, up: {}, text: 'Gagne 2 Encre. Épuise.',
    play: (c) => c.gainInk(2),
    art: 'chalice', quote: 'Les mots anciens ont un goût de fer.',
  });
  card('tisonnier', {
    upB: { name: 'Tisonnier couvrant', v: { d: 6, A: 4 }, text: 'Inflige {D} dégâts deux fois. Applique 1 Brûlure par coup. Gagne {A} Armure.' },
    hero: SO, name: 'Tisonnier', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 5 }, up: { d: 7 }, text: 'Inflige {D} dégâts deux fois. Applique 1 Brûlure par coup.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('brulure', 1);
      c.attack(v.d);
      c.apply('brulure', 1);
    },
    art: 'sword', quote: 'Remue les braises, et elles mordent.',
  });
  card('evocation', {
    upB: { name: 'Évocation vive', v: { n: 2 }, cost: 0 },
    hero: SO, name: 'Évocation', type: 'skl', rarity: 'u', cost: 1,
    v: { n: 2 }, up: { n: 3 }, text: 'Ajoute {n} Étincelles à ta main (elles s’épuisent).',
    play: (c, v) => c.addToHand('etincelle', v.n),
    art: 'star', quote: 'Viens, petite flamme. Et tes sœurs aussi.',
  });
  card('maledictionCendres', {
    upB: { name: 'Anathème pressant', v: { f: 2, Q: 1 }, text: 'Applique {f} Fêlure et {f} Faiblesse. Pioche {Q} carte. Épuise.' },
    hero: SO, name: 'Anathème', type: 'skl', rarity: 'u', cost: 1, exhaust: true,
    v: { f: 2 }, up: { f: 3 }, text: 'Applique {f} Fêlure et {f} Faiblesse. Épuise.',
    play: (c, v) => {
      c.apply('fel', v.f);
      c.apply('faib', v.f);
    },
    art: 'skull', quote: 'Que ton verre se fende et ton bras se lasse.',
  });
  card('brasier', {
    upB: { name: 'Brasier couvant', v: { u: 1 }, cost: 1 },
    hero: SO, name: 'Brasier', type: 'pow', rarity: 'r', cost: 2,
    v: { u: 2 }, up: { u: 3 }, text: 'Au début de chaque tour, applique {u} Brûlure.',
    play: (c, v) => c.self('brasier', v.u),
    art: 'flame', quote: 'La nef entière devient fournaise.',
  });
  card('pluieFeu', {
    upB: { name: 'Pluie de feu hâtive', v: { d: 3 }, cost: 2 },
    hero: SO, name: 'Pluie de feu', type: 'atk', rarity: 'r', cost: 3,
    v: { d: 4 }, up: { d: 5 }, text: 'Inflige {D} dégâts 5 fois. Applique 1 Brûlure par coup.',
    play: (c, v) => {
      for (let i = 0; i < 5; i++) {
        c.attack(v.d);
        c.apply('brulure', 1);
      }
    },
    art: 'sun', quote: 'Le ciel de la rosace se met à pleuvoir.',
  });
  card('echoInterdit', {
    upB: { name: 'Écho interdit hâtif', v: {}, cost: 2 },
    hero: SO, name: 'Écho interdit', type: 'pow', rarity: 'r', cost: 3, upCost: 2,
    v: {}, up: {}, text: 'La première carte jouée à chaque tour est jouée deux fois.',
    play: (c) => c.self('echo', 1),
    art: 'bell', quote: 'Ce que je dis, la voûte le redit.',
  });
  card('phenix', {
    upB: { name: 'Phénix léger', v: { h: 8, u: 4 }, cost: 1 },
    hero: SO, name: 'Cendres du phénix', type: 'skl', rarity: 'r', cost: 2, exhaust: true,
    v: { h: 10, u: 5 }, up: { h: 15, u: 7 }, text: 'Soigne {h} PV. Applique {u} Brûlure. Épuise.',
    play: (c, v) => {
      c.heal(v.h);
      c.apply('brulure', v.u);
    },
    art: 'feather', quote: 'Je renais de ce qui te consume.',
  });

  // ---------- Saigneur (rubis) : payer en PV, vol de vie, frénésie
  const SA = 'saigneur';
  card('entaille', {
    upB: { name: 'Entaille vive', v: { d: 7, Q: 1 }, text: 'Inflige {D} dégâts. Pioche {Q} carte.' },
    hero: SA, name: 'Entaille', type: 'atk', rarity: 'start', cost: 1,
    v: { d: 6 }, up: { d: 9 }, text: 'Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'axe', quote: 'Une ligne rouge, nette comme une prière.',
  });
  card('gardeFer', {
    upB: { name: 'Garde vitale', v: { b: 6, H: 2 }, text: 'Gagne {b} Armure. Soigne {H} PV.' },
    hero: SA, name: 'Garde de fer', type: 'skl', rarity: 'start', cost: 1,
    v: { b: 5 }, up: { b: 8 }, text: 'Gagne {b} Armure.',
    play: (c, v) => c.block(v.b),
    art: 'shield', quote: 'Même le sang a besoin d’un rempart.',
  });
  card('saignee', {
    upB: { name: 'Saignée sobre', v: { d: 10 }, hp: 2, text: 'Paie 2 PV. Inflige {D} dégâts.' },
    hero: SA, name: 'Saignée', type: 'atk', rarity: 'start', cost: 0, hp: 3,
    v: { d: 10 }, up: { d: 14 }, text: 'Paie 3 PV. Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'drop', quote: 'Je te donne mon sang ; tu me donnes le tien.',
  });
  card('morsureSang', {
    upB: { name: 'Morsure avide', v: { d: 8, H: 2 }, text: 'Inflige {D} dégâts. Rends-toi la moitié des dégâts infligés en PV. Soigne {H} PV.' },
    hero: SA, name: 'Morsure', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 7 }, up: { d: 10 }, text: 'Inflige {D} dégâts. Rends-toi la moitié des dégâts infligés en PV.',
    play: (c, v) => c.attack(v.d, 1, 0.5),
    art: 'skull', quote: 'Le goût du fer, puis la chaleur.',
  });
  card('petitPacte', {
    upB: { name: 'Petit pacte profond', v: { Q: 1 }, hp: 2, text: 'Paie 2 PV. Gagne 1 Encre. Pioche 2 cartes.' },
    hero: SA, name: 'Petit pacte', type: 'skl', rarity: 'c', cost: 0, hp: 2, upHp: 1,
    v: {}, up: {}, text: 'Paie 2 PV. Gagne 1 Encre. Pioche 1 carte.', textUp: 'Paie 1 PV. Gagne 1 Encre. Pioche 1 carte.',
    play: (c) => {
      c.gainInk(1);
      c.draw(1);
    },
    art: 'hand', quote: 'Un doigt, pas la main entière.',
  });
  card('lameEcarlate', {
    upB: { name: 'Lame écarlate vive', v: { d: 8, x: 7, Q: 1 }, text: 'Inflige {D} dégâts, et {x} de plus si tes PV sont sous la moitié. Pioche {Q} carte.' },
    hero: SA, name: 'Lame écarlate', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 7, x: 7 }, up: { d: 9, x: 9 }, text: 'Inflige {D} dégâts, et {x} de plus si tes PV sont sous la moitié.',
    play: (c, v) => c.attack(v.d + (c.p.hp * 2 < c.p.maxHp ? v.x : 0)),
    art: 'sword', quote: 'Plus je saigne, plus je frappe.',
  });
  card('carapaceSang', {
    upB: { name: 'Carapace économe', v: { b: 9 }, hp: 1, text: 'Paie 1 PV. Gagne {b} Armure.' },
    hero: SA, name: 'Carapace de sang', type: 'skl', rarity: 'c', cost: 1, hp: 2,
    v: { b: 9 }, up: { b: 12 }, text: 'Paie 2 PV. Gagne {b} Armure.',
    play: (c, v) => c.block(v.b),
    art: 'shield', quote: 'Le sang séché fait une armure étonnante.',
  });
  card('frappeAveugle', {
    upB: { name: 'Frappe sobre', v: { d: 20 }, hp: 2, text: 'Paie 2 PV. Inflige {D} dégâts.' },
    hero: SA, name: 'Frappe aveugle', type: 'atk', rarity: 'c', cost: 2, hp: 4,
    v: { d: 20 }, up: { d: 26 }, text: 'Paie 4 PV. Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'fist', quote: 'Je ne vois plus rien. Je n’en ai pas besoin.',
  });
  card('transfusion', {
    upB: { name: 'Transfusion couvrante', v: { h: 5, A: 5 }, text: 'Soigne {h} PV. Pioche 1 carte. Gagne {A} Armure.' },
    hero: SA, name: 'Transfusion', type: 'skl', rarity: 'c', cost: 1,
    v: { h: 4 }, up: { h: 7 }, text: 'Soigne {h} PV. Pioche 1 carte.',
    play: (c, v) => {
      c.heal(v.h);
      c.draw(1);
    },
    art: 'chalice', quote: 'Ce qui coule peut aussi remonter.',
  });
  card('griffes', {
    upB: { name: 'Griffes lacérantes', v: { d: 3, W: 1 }, text: 'Inflige {D} dégâts trois fois. Applique {W} Faiblesse.' },
    hero: SA, name: 'Griffes', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 3 }, up: { d: 4 }, text: 'Inflige {D} dégâts trois fois.',
    play: (c, v) => c.attack(v.d, 3),
    art: 'axe', quote: 'Trois sillons, trois souvenirs.',
  });
  card('hemorragie', {
    upB: { name: 'Hémorragie vive', v: { d: 6, f: 2, Q: 1 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure. Pioche {Q} carte.' },
    hero: SA, name: 'Hémorragie', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 5, f: 2 }, up: { d: 7, f: 3 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', v.f);
    },
    art: 'drop', quote: 'La plaie s’ouvre et ne se referme plus.',
  });
  card('soif', {
    upB: { name: 'Soif vive', v: { Q: 1 }, cost: 1, text: 'Chaque fois que tu paies des PV, gagne 1 Force. Pioche {Q} carte.' },
    hero: SA, name: 'Soif', type: 'pow', rarity: 'u', cost: 1, upCost: 0,
    v: {}, up: {}, text: 'Chaque fois que tu paies des PV, gagne 1 Force.',
    play: (c) => c.self('soif', 1),
    art: 'chalice', quote: 'Chaque goutte versée m’en réclame une autre.',
  });
  card('sacrifice', {
    upB: { name: 'Sacrifice blindé', v: { A: 6 }, text: 'Paie 6 PV. Gagne 2 Encre et pioche 2 cartes. Gagne {A} Armure.' },
    hero: SA, name: 'Sacrifice', type: 'skl', rarity: 'u', cost: 1, hp: 6, upHp: 4,
    v: {}, up: {}, text: 'Paie 6 PV. Gagne 2 Encre et pioche 2 cartes.', textUp: 'Paie 4 PV. Gagne 2 Encre et pioche 2 cartes.',
    play: (c) => {
      c.gainInk(2);
      c.draw(2);
    },
    art: 'heart', quote: 'On n’ouvre pas la porte sans s’ouvrir la main.',
  });
  card('etreinte', {
    upB: { name: 'Étreinte légère', v: { d: 10 }, cost: 1 },
    hero: SA, name: 'Étreinte vampirique', type: 'atk', rarity: 'u', cost: 2, exhaust: true,
    v: { d: 12 }, up: { d: 17 }, text: 'Inflige {D} dégâts. Rends-toi tous les dégâts infligés en PV. Épuise.',
    play: (c, v) => c.attack(v.d, 1, 1),
    art: 'heart', quote: 'Viens plus près.',
  });
  card('rage', {
    upB: { name: 'Rage cuirassée', v: { s: 2, A: 5 }, text: 'Paie 3 PV. Gagne {s} Force et {A} Armure.' },
    hero: SA, name: 'Rage écarlate', type: 'skl', rarity: 'u', cost: 1, hp: 3,
    v: { s: 2 }, up: { s: 3 }, text: 'Paie 3 PV. Gagne {s} Force.',
    play: (c, v) => c.self('force', v.s),
    art: 'flame', quote: 'La douleur est un tambour de guerre.',
  });
  card('cicatrices', {
    upB: { name: 'Cicatrices vives', v: { m: 20 }, cost: 0 },
    hero: SA, name: 'Cicatrices', type: 'skl', rarity: 'u', cost: 1,
    v: { m: 20 }, up: { m: 30 }, text: 'Gagne 1 Armure pour 2 PV manquants (au plus {m}).',
    play: (c, v) => c.block(Math.min(v.m, Math.floor((c.p.maxHp - c.p.hp) / 2))),
    art: 'shield', quote: 'Chaque marque est un bouclier.',
  });
  card('communion', {
    upB: { name: 'Communion vive', v: { d: 5, Q: 1 }, text: 'Inflige {D} dégâts, plus les PV que tu as payés ce combat (au plus 30). Pioche {Q} carte.' },
    hero: SA, name: 'Communion', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 4 }, up: { d: 8 }, text: 'Inflige {D} dégâts, plus les PV que tu as payés ce combat (au plus 30).',
    play: (c, v) => c.attack(v.d + Math.min(30, c.stats.paid || 0)),
    art: 'chalice', quote: 'Bois, c’est mon sang offert.',
  });
  card('pacteSang', {
    upB: { name: 'Pacte hâtif', v: { n: 2 }, cost: 0 },
    hero: SA, name: 'Pacte de sang', type: 'pow', rarity: 'r', cost: 1,
    v: { n: 2 }, up: { n: 1 }, text: 'Au début de chaque tour, paie {n} PV et gagne 1 Encre.',
    play: (c, v) => c.self('pacte', v.n),
    art: 'book', quote: 'Signé, scellé, saigné.',
  });
  card('grandCalice', {
    upB: { name: 'Grand calice hâtif', v: {}, cost: 2, text: 'Chaque coup qui te fait infliger des dégâts te soigne de 1 PV. Gagne 6 Armure.' },
    hero: SA, name: 'Grand calice', type: 'pow', rarity: 'r', cost: 2, upCost: 1,
    v: {}, up: {}, text: 'Chaque coup qui te fait infliger des dégâts te soigne de 1 PV.',
    play: (c) => c.self('calice', 1),
    art: 'chalice', quote: 'La coupe ne désemplit jamais.',
  });
  card('massacre', {
    upB: { name: 'Massacre hâtif', v: { d: 28 }, cost: 2 },
    hero: SA, name: 'Massacre', type: 'atk', rarity: 'r', cost: 3, hp: 5,
    v: { d: 32 }, up: { d: 42 }, text: 'Paie 5 PV. Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'axe', quote: 'Il ne restera que le silence et le rouge.',
  });
  card('dernierSouffle', {
    upB: { name: 'Souffle léger', v: { b: 10, x: 25 }, cost: 1 },
    hero: SA, name: 'Dernier souffle', type: 'skl', rarity: 'r', cost: 2, exhaust: true,
    v: { b: 12, x: 30 }, up: { b: 16, x: 40 }, text: 'Gagne {b} Armure, ou {x} si tes PV sont sous le quart. Épuise.',
    play: (c, v) => c.block(c.p.hp * 4 < c.p.maxHp ? v.x : v.b),
    art: 'heart', quote: 'Pas encore.',
  });

  // ---------- Sorcière : nouvelles cartes (lot 3)
  card('souffleBraise', {
    upB: { name: 'Souffle ardent', v: { d: 4, B: 1 }, text: 'Inflige {D} dégâts à tous les ennemis. Applique {B} Brûlure à la cible.' },
    hero: SO, name: 'Souffle de braise', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts à tous les ennemis.',
    play: (c, v) => c.attackAll(v.d),
    art: 'flame', quote: 'Elle souffle, et toute la nef s’éclaire.',
  });
  card('mecheLente', {
    upB: { name: 'Mèche vive', v: { u: 3, b: 2 }, cost: 0 },
    hero: SO, name: 'Mèche lente', type: 'skl', rarity: 'c', cost: 1,
    v: { u: 3, b: 4 }, up: { u: 4, b: 6 }, text: 'Applique {u} Brûlure. Gagne {b} Armure.',
    play: (c, v) => {
      c.apply('brulure', v.u);
      c.block(v.b);
    },
    art: 'candle', quote: 'Le temps de la regarder, il est déjà trop tard.',
  });
  card('plumeFeu', {
    upB: { name: 'Plume ardente', v: { d: 3, B: 1 }, text: 'Inflige {D} dégâts. Si l’ennemi brûle, pioche 1 carte. Applique {B} Brûlure.' },
    hero: SO, name: 'Plume de feu', type: 'atk', rarity: 'c', cost: 0,
    v: { d: 3 }, up: { d: 5 }, text: 'Inflige {D} dégâts. Si l’ennemi brûle, pioche 1 carte.',
    play: (c, v) => {
      c.attack(v.d);
      if (c.burn() > 0) c.draw(1);
    },
    art: 'feather', quote: 'Chaque rature laisse une cendre.',
  });
  card('ombrePortee', {
    upB: { name: 'Ombre aiguë', v: { f: 1, b: 5, Q: 1 }, text: 'Applique {f} Faiblesse. Gagne {b} Armure. Pioche {Q} carte.' },
    hero: SO, name: 'Ombre portée', type: 'skl', rarity: 'u', cost: 1,
    v: { f: 1, b: 5 }, up: { f: 2, b: 8 }, text: 'Applique {f} Faiblesse. Gagne {b} Armure.',
    play: (c, v) => {
      c.apply('faib', v.f);
      c.block(v.b);
    },
    art: 'moon', quote: 'Ce qui me suit est plus grand que moi.',
  });
  card('attiser', {
    upB: { name: 'Attiser vif', v: { Q: 1 }, cost: 1, text: 'Double la Brûlure de la cible. Pioche {Q} carte. Épuise.' },
    hero: SO, name: 'Attiser', type: 'skl', rarity: 'u', cost: 1, upCost: 0, exhaust: true,
    v: {}, up: {}, text: 'Double la Brûlure de la cible. Épuise.',
    play: (c) => {
      if (c.burn() > 0) c.apply('brulure', c.burn());
    },
    art: 'flame', quote: 'Il suffit d’un souffle pour que la braise devienne bête.',
  });
  card('bucher', {
    upB: { name: 'Bûcher léger', v: { d: 5, x: 3 }, cost: 1 },
    hero: SO, name: 'Bûcher', type: 'atk', rarity: 'r', cost: 2,
    v: { d: 6, x: 3 }, up: { d: 8, x: 4 }, text: 'Inflige {D} dégâts, plus {x} par Brûlure de la cible. Consume sa Brûlure.',
    play: (c, v) => {
      const t = c.e;
      c.attack(v.d + v.x * c.burn());
      t.st.brulure = 0;
    },
    art: 'sun', quote: 'Tout ce qui brûlait en lui me revient.',
  });
  card('eclipse', {
    upB: { name: 'Éclipse couverte', v: { A: 6 }, cost: 1, text: 'La Brûlure des ennemis ne baisse plus qu’un tour sur deux. Gagne {A} Armure.' },
    hero: SO, name: 'Éclipse', type: 'pow', rarity: 'r', cost: 1, upCost: 0,
    v: {}, up: {}, text: 'La Brûlure des ennemis ne baisse plus qu’un tour sur deux.',
    play: (c) => c.self('eclipse', 1),
    art: 'moon', quote: 'Quand la lune cache le soleil, les braises s’attardent.',
  });

  // ---------- Saigneur : nouvelles cartes (lot 3)
  card('sangChaud', {
    upB: { name: 'Sang vif', v: { b: 6, Q: 1 }, text: 'Paie 2 PV. Gagne {b} Armure. Pioche {Q} carte.' },
    hero: SA, name: 'Sang chaud', type: 'skl', rarity: 'c', cost: 0, hp: 2,
    v: { b: 6 }, up: { b: 9 }, text: 'Paie 2 PV. Gagne {b} Armure.',
    play: (c, v) => c.block(v.b),
    art: 'drop', quote: 'Il fume encore. Il protège encore.',
  });
  card('revenant', {
    upB: { name: 'Revenant vif', v: { d: 6, h: 2, Q: 1 }, text: 'Inflige {D} dégâts. Soigne {h} PV. Pioche {Q} carte.' },
    hero: SA, name: 'Revenant', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 6, h: 2 }, up: { d: 8, h: 3 }, text: 'Inflige {D} dégâts. Soigne {h} PV.',
    play: (c, v) => {
      c.attack(v.d);
      c.heal(v.h);
    },
    art: 'skull', quote: 'On ne meurt pas : on s’absente.',
  });
  card('fouetSang', {
    upB: { name: 'Fouet cinglant', v: { d: 5, W: 1 }, text: 'Paie 2 PV. Inflige {D} dégâts deux fois. Applique {W} Faiblesse.' },
    hero: SA, name: 'Fouet de sang', type: 'atk', rarity: 'c', cost: 1, hp: 2,
    v: { d: 5 }, up: { d: 7 }, text: 'Paie 2 PV. Inflige {D} dégâts deux fois.',
    play: (c, v) => c.attack(v.d, 2),
    art: 'axe', quote: 'La corde claque, et la plaie répond.',
  });
  card('faucheuse', {
    upB: { name: 'Faucheuse légère', v: { d: 8 }, cost: 1 },
    hero: SA, name: 'Faucheuse', type: 'atk', rarity: 'u', cost: 2,
    v: { d: 10 }, up: { d: 14 }, text: 'Inflige {D} dégâts à tous les ennemis. Soigne 2 PV par ennemi vivant.',
    play: (c, v) => {
      const n = c.alive().length;
      c.attackAll(v.d);
      c.heal(2 * n);
    },
    art: 'axe', quote: 'La moisson est abondante.',
  });
  card('marqueSang', {
    upB: { name: 'Marque protectrice', v: { f: 2, A: 4 }, text: 'Paie 2 PV. Applique {f} Fêlure. Pioche 1 carte. Gagne {A} Armure.' },
    hero: SA, name: 'Marque de sang', type: 'skl', rarity: 'u', cost: 0, hp: 2,
    v: { f: 2 }, up: { f: 3 }, text: 'Paie 2 PV. Applique {f} Fêlure. Pioche 1 carte.',
    play: (c, v) => {
      c.apply('fel', v.f);
      c.draw(1);
    },
    art: 'eye', quote: 'Là. C’est là qu’il faudra frapper.',
  });
  card('furie', {
    upB: { name: 'Furie couverte', v: { A: 6 }, cost: 2, text: 'Au début de ton tour, si tes PV sont sous la moitié, gagne 1 Force. Gagne {A} Armure.' },
    hero: SA, name: 'Furie', type: 'pow', rarity: 'u', cost: 2, upCost: 1,
    v: {}, up: {}, text: 'Au début de ton tour, si tes PV sont sous la moitié, gagne 1 Force.',
    play: (c) => c.self('furie', 1),
    art: 'flame', quote: 'La douleur n’est plus un prix : c’est un carburant.',
  });
  card('transe', {
    upB: { name: 'Transe cuirassée', v: { A: 5 }, text: 'Chaque fois que tu paies des PV, pioche 1 carte. Gagne {A} Armure.' },
    hero: SA, name: 'Transe', type: 'pow', rarity: 'r', cost: 1,
    v: {}, up: {}, text: 'Chaque fois que tu paies des PV, pioche 1 carte.',
    play: (c) => c.self('transe', 1),
    art: 'eye', quote: 'Le sang tourne, et les pages avec lui.',
  });
  card('offrande', {
    upB: { name: 'Offrande cuirassée', v: { A: 8 }, text: 'Paie 8 PV. Gagne 3 Encre et pioche 3 cartes. Gagne {A} Armure. Épuise.' },
    hero: SA, name: 'Offrande', type: 'skl', rarity: 'r', cost: 0, hp: 8, upHp: 6, exhaust: true,
    v: {}, up: {}, text: 'Paie 8 PV. Gagne 3 Encre et pioche 3 cartes. Épuise.', textUp: 'Paie 6 PV. Gagne 3 Encre et pioche 3 cartes. Épuise.',
    play: (c) => {
      c.gainInk(3);
      c.draw(3);
    },
    art: 'chalice', quote: 'Prends tout. Rends-moi plus.',
  });
  card('hecatombe', {
    upB: { name: 'Hécatombe hâtive', v: { d: 18 }, cost: 2 },
    hero: SA, name: 'Hécatombe', type: 'atk', rarity: 'r', cost: 3, hp: 6,
    v: { d: 22 }, up: { d: 28 }, text: 'Paie 6 PV. Inflige {D} dégâts à tous les ennemis.',
    play: (c, v) => c.attackAll(v.d),
    art: 'skull', quote: 'Que la nef se taise enfin.',
  });

  // ---------- cartes débloquées par les succès (champ lock)
  card('tourbillon', {
    upB: { name: 'Tourbillon léger', v: { d: 6 }, cost: 1 },
    hero: 'chevalier', name: 'Tourbillon', type: 'atk', rarity: 'u', cost: 2, lock: 'meute',
    v: { d: 8 }, up: { d: 11 }, text: 'Inflige {D} dégâts à tous les ennemis.',
    play: (c, v) => c.attackAll(v.d),
    art: 'swords', quote: 'La lame trace un cercle ; personne n’en sort.',
  });
  card('forteresse', {
    upB: { name: 'Forteresse massive', v: { b: 40 }, cost: 3 },
    hero: 'chevalier', name: 'Forteresse', type: 'skl', rarity: 'r', cost: 3, upCost: 2, exhaust: true, lock: 'rempart50',
    v: { b: 30 }, up: { b: 30 }, text: 'Gagne {b} Armure. Épuise.',
    play: (c, v) => c.block(v.b),
    art: 'tower', quote: 'Je suis devenu les murs.',
  });
  card('nova', {
    upB: { name: 'Nova légère', v: { d: 4, u: 1 }, cost: 1 },
    hero: 'sorciere', name: 'Nova de cendre', type: 'atk', rarity: 'u', cost: 2, lock: 'escorte',
    v: { d: 5, u: 2 }, up: { d: 7, u: 3 }, text: 'Inflige {D} dégâts à tous les ennemis et leur applique {u} Brûlure.',
    play: (c, v) => {
      c.attackAll(v.d);
      c.alive().forEach((e) => c.apply('brulure', v.u, e));
    },
    art: 'sun', quote: 'Une seule étincelle, et la nef s’embrase.',
  });
  card('immolation', {
    upB: { name: 'Immolation hâtive', v: { x: 2 }, cost: 1 },
    hero: 'sorciere', name: 'Immolation', type: 'atk', rarity: 'r', cost: 2, lock: 'pyromane',
    v: { x: 2 }, up: { x: 3 }, text: 'Inflige {x} fois la Brûlure de la cible en dégâts.',
    play: (c, v) => c.attack(c.burn() * v.x),
    art: 'flame', quote: 'Ce qui couvait devient brasier.',
  });
  card('pluieSang', {
    upB: { name: 'Pluie de sang sobre', v: { d: 8 }, hp: 2, text: 'Paie 2 PV. Inflige {D} dégâts à tous les ennemis.' },
    hero: 'saigneur', name: 'Pluie de sang', type: 'atk', rarity: 'u', cost: 1, hp: 4, lock: 'hemophile',
    v: { d: 9 }, up: { d: 13 }, text: 'Paie 4 PV. Inflige {D} dégâts à tous les ennemis.',
    play: (c, v) => c.attackAll(v.d),
    art: 'drop', quote: 'Le ciel de la nef saigne avec moi.',
  });
  card('festin', {
    upB: { name: 'Festin léger', v: { d: 11 }, cost: 1 },
    hero: 'saigneur', name: 'Festin', type: 'atk', rarity: 'r', cost: 2, lock: 'cent',
    v: { d: 14 }, up: { d: 18 }, text: 'Inflige {D} dégâts. Si la cible tombe, gagne 4 PV maximum.',
    play: (c, v) => {
      const t = c.e;
      c.attack(v.d);
      if (t.hp <= 0) {
        c.p.maxHp += 4;
        c.p.hp += 4;
      }
    },
    art: 'chalice', quote: 'Rien ne se perd.',
  });

  // ---------- malédictions
  card('doute', {
    name: 'Doute', type: 'curse', rarity: 'curse', cost: -1, unplayable: true,
    v: {}, up: {}, text: 'Injouable.',
    art: 'eye', quote: 'Et si la lumière mentait ?',
  });
  card('glasEcho', {
    name: 'Écho du glas', type: 'curse', rarity: 'curse', cost: -1, unplayable: true,
    v: {}, up: {}, text: 'Injouable. Disparaît à la fin du combat.',
    art: 'bell', quote: 'Le son revient toujours, un peu plus faible.',
  });
  card('blessure', {
    name: 'Plaie', type: 'curse', rarity: 'curse', cost: -1, unplayable: true,
    v: {}, up: {}, text: 'Injouable. Si elle est en main à la fin du tour, perds 2 PV.',
    art: 'drop', quote: 'Elle ne se referme jamais tout à fait.',
  });

  // ------------------------------------------------------------------ héros
  const HEROES = {
    chevalier: {
      id: 'chevalier', name: 'Le Chevalier', title: 'Gardien de la nef', hp: 96, color: 'saphir',
      deck: ['taille', 'taille', 'taille', 'taille', 'taille', 'egide', 'egide', 'egide', 'egide', 'heurt'],
      relic: 'ecuSaphir', art: 'knight',
      desc: 'Armure, contre-attaques et endurance. Il tient la ligne jusqu’à ce que l’ennemi se brise.',
    },
    sorciere: {
      id: 'sorciere', name: 'La Sorcière', title: 'Lectrice des cendres', hp: 66, color: 'amethyste',
      deck: ['trait', 'trait', 'trait', 'trait', 'trait', 'voile', 'voile', 'voile', 'voile', 'embrasement'],
      relic: 'cendrier', art: 'witch', unlock: 1,
      desc: 'Elle enflamme l’ennemi et enchaîne les sorts. La Brûlure ronge sa cible à chaque tour, à travers l’Armure.',
    },
    saigneur: {
      id: 'saigneur', name: 'Le Saigneur', title: 'Prêtre du sang', hp: 90, color: 'rubis',
      deck: ['entaille', 'entaille', 'entaille', 'entaille', 'entaille', 'gardeFer', 'gardeFer', 'gardeFer', 'gardeFer', 'saignee'],
      relic: 'calice', art: 'bleeder', unlock: 3,
      desc: 'Il paie en PV des coups dévastateurs et se soigne en volant la vie. Plus il saigne, plus il frappe fort.',
    },
  };

  // ------------------------------------------------------------------ états
  const STATUS = {
    force: { name: 'Force', icon: 'force', good: true, desc: 'Chaque coup inflige {n} dégâts de plus.' },
    faib: { name: 'Faiblesse', icon: 'faib', good: false, desc: 'Inflige 25 % de dégâts en moins. {n} tour(s).' },
    fel: { name: 'Fêlure', icon: 'fel', good: false, desc: 'Subit 50 % de dégâts en plus. {n} tour(s).' },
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
    echoSecond: { name: 'Écho', icon: 'bell', good: true, desc: 'La première carte du deuxième tour est jouée deux fois.' },
    echoEven: { name: 'Écho', icon: 'bell', good: true, desc: 'À chaque tour pair, la première carte est jouée deux fois.' },
  };

  // ------------------------------------------------------------------ ennemis
  // moves : { name, dmg, hits, block, buff:{}, debuff:{}, curse, n }
  const ENEMIES = {
    // Acte I — les cryptes
    goule: {
      name: 'Goule affamée', act: 1, hp: [40, 44], art: 'ghoul', pal: 'emeraude',
      moves: { morsure: { name: 'Morsure', dmg: 11 }, griffes: { name: 'Griffes', dmg: 6, debuff: { faib: 1 } } },
      ai: (e, t, r) => (t === 0 ? 'griffes' : r() < 0.55 ? 'morsure' : 'griffes'),
    },
    acolyte: {
      name: 'Acolyte creux', act: 1, hp: [36, 40], art: 'hooded', pal: 'ambre',
      moves: { chant: { name: 'Chant creux', block: 6, buff: { force: 2 } }, fouet: { name: 'Fouet de corde', dmg: 5, hits: 2 } },
      ai: (e, t) => (t % 3 === 0 ? 'chant' : 'fouet'),
    },
    essaim: {
      name: 'Essaim de cendres', act: 1, hp: [28, 32], art: 'swarm', pal: 'rubis',
      moves: { nuee: { name: 'Nuée', dmg: 3, hits: 3 }, tourbillon: { name: 'Tourbillon', buff: { force: 2 }, block: 4 } },
      ai: (e, t) => (t % 3 === 2 ? 'tourbillon' : 'nuee'),
    },
    gargouille: {
      name: 'Gargouille du porche', act: 1, hp: [46, 50], art: 'gargoyle', pal: 'amethyste',
      moves: { petrifier: { name: 'Se pétrifier', block: 12 }, ecraser: { name: 'Écrasement', dmg: 15 } },
      ai: (e, t) => (t % 2 === 0 ? 'petrifier' : 'ecraser'),
    },
    ratMoine: {
      name: 'Rat-moine', act: 1, hp: [32, 36], art: 'rat', pal: 'ambre',
      moves: { larcin: { name: 'Larcin', dmg: 6, steal: 12 }, morsure: { name: 'Morsure', dmg: 8 } },
      ai: (e, t) => (t % 2 === 0 ? 'larcin' : 'morsure'),
    },
    lecteur: {
      name: 'Le Lecteur sans yeux', act: 1, hp: [42, 46], art: 'reader', pal: 'amethyste',
      quote: 'Il n’a plus d’yeux, mais il n’oublie aucune page.',
      moves: {
        reliure: { name: 'Coup de reliure', dmg: 8 },
        recopie: { name: 'Recopie', copy: 0.5, min: 6, dmg: 6 },
        lecture: { name: 'Lecture à voix basse', block: 8, buff: { force: 2 } },
      },
      ai: (e, t) => ['reliure', 'recopie', 'lecture', 'recopie'][t % 4],
    },
    cierges: {
      name: 'Essaim de cierges', act: 1, pack: true, hp: [34, 38], art: 'candles', pal: 'os', palB: 'ambre', start: { veillee: 1 },
      quote: 'Une veillée qui ne veut pas finir.',
      moves: {
        cire: { name: 'Cire brûlante', dmg: 5, debuff: { brulure: 1 } },
        flamme: { name: 'Flamme vive', dmg: 9 },
      },
      ai: (e, t) => (t % 2 ? 'flamme' : 'cire'),
    },
    sentinelle: {
      name: 'Sentinelle d’ossements', act: 1, elite: true, hp: [68, 72], art: 'skeleton', pal: 'os',
      moves: {
        garde: { name: 'Garde', block: 12 },
        pique: { name: 'Double pique', dmg: 7, hits: 2 },
        hurle: { name: 'Hurlement d’os', debuff: { faib: 2 }, buff: { force: 1 } },
      },
      ai: (e, t) => ['pique', 'garde', 'hurle', 'pique'][t % 4],
    },
    chevalierCreux: {
      name: 'Chevalier creux', act: 1, elite: true, hp: [64, 68], art: 'knightFoe', pal: 'nuit',
      moves: {
        charge: { name: 'Charge', dmg: 9, debuff: { fel: 2 } },
        lance: { name: 'Lance rouillée', dmg: 12 },
        parade: { name: 'Parade', block: 10, buff: { force: 1 } },
      },
      ai: (e, t) => ['charge', 'lance', 'parade'][t % 3],
    },
    mereOs: {
      name: 'La Mère des Os', act: 1, boss: true, hp: [100, 100], art: 'boneMother', pal: 'os',
      moves: {
        pluie: { name: 'Pluie d’os', dmg: 4, hits: 3 },
        lamentation: { name: 'Lamentation', debuff: { faib: 2 }, curse: 'doute', n: 1 },
        ossature: { name: 'Ossature', block: 12, buff: { force: 1 } },
        etreinte: { name: 'Étreinte', dmg: 16 },
      },
      ai: (e, t) => ['pluie', 'lamentation', 'ossature', 'etreinte'][t % 4],
      // à mi-vie : elle se reconstruit autrement
      phase2: {
        cry: 'Les os se rassemblent',
        buff: {},
        moves: {
          cage: { name: 'Cage d’os', dmg: 5, hits: 2, debuff: { fel: 1 } },
          charnier: { name: 'Charnier', dmg: 17 },
        },
        ai: (e, t) => ['cage', 'lamentation', 'ossature', 'charnier'][t % 4],
      },
    },

    fossoyeur: {
      name: 'Le Fossoyeur', act: 1, boss: true, hp: [92, 92], art: 'gravedigger', pal: 'ambre', palB: 'os',
      quote: 'Il creuse depuis toujours. La fosse était prête avant ta naissance.',
      moves: {
        pelle: { name: 'Coup de pelle', dmg: 10 },
        ensevelir: { name: 'Ensevelir', dmg: 6, curse: 'glasEcho', n: 2, curseTo: 'pile' },
        fosse: { name: 'Fosse ouverte', block: 10, buff: { force: 1 } },
        creuser: { name: 'Creuser', dmg: 4, hits: 3, debuff: { faib: 1 } },
      },
      ai: (e, t) => ['pelle', 'ensevelir', 'fosse', 'creuser'][t % 4],
      phase2: {
        cry: 'La fosse est assez profonde',
        buff: {},
        moves: {
          linceul: { name: 'Linceul', dmg: 4, hits: 2, curse: 'glasEcho', n: 1, curseTo: 'pile' },
          fosseCommune: { name: 'Fosse commune', dmg: 12, debuff: { faib: 1 } },
        },
        ai: (e, t) => ['fosseCommune', 'linceul', 'fosse', 'pelle'][t % 4],
      },
    },

    // Acte II — la nef
    penitent: {
      name: 'Pénitent flagellant', act: 2, hp: [56, 60], art: 'penitent', pal: 'rubis',
      moves: { flagellation: { name: 'Flagellation', buff: { force: 2 }, selfDmg: 4 }, discipline: { name: 'Discipline', dmg: 9 } },
      ai: (e, t) => (t % 3 === 0 ? 'flagellation' : 'discipline'),
    },
    vitrailPossede: {
      name: 'Vitrail possédé', act: 2, hp: [58, 62], art: 'mask', pal: 'saphir', start: { epinesP: 2 },
      moves: { eclats: { name: 'Éclats', dmg: 6, hits: 2 }, reflet: { name: 'Reflet', block: 13 } },
      ai: (e, t, r) => (t === 0 || r() < 0.6 ? 'eclats' : 'reflet'),
    },
    soeur: {
      name: 'Sœur sans visage', act: 2, hp: [50, 54], art: 'nun', pal: 'amethyste',
      moves: {
        regard: { name: 'Regard vide', debuff: { fel: 2, faib: 1 } },
        ongles: { name: 'Ongles', dmg: 13 },
        murmure: { name: 'Murmure', dmg: 7, curse: 'blessure', n: 1 },
      },
      ai: (e, t) => ['regard', 'ongles', 'murmure', 'ongles'][t % 4],
    },
    chien: {
      name: 'Chien du chapitre', act: 2, hp: [48, 52], art: 'hound', pal: 'ambre',
      moves: { curee: { name: 'Curée', dmg: 4, hits: 3 }, hurlement: { name: 'Hurlement', dmg: 5, buff: { force: 1 } } },
      ai: (e, t) => (t % 3 === 1 ? 'hurlement' : 'curee'),
    },
    cierge: {
      name: 'Cierge vivant', act: 2, hp: [42, 46], art: 'candleFoe', pal: 'or', start: { rituel: 1 },
      moves: { flamme: { name: 'Flamme', dmg: 7 }, cire: { name: 'Cire brûlante', dmg: 4, hits: 2 } },
      ai: (e, t) => (t % 2 ? 'cire' : 'flamme'),
    },
    clochePleure: {
      name: 'La Cloche-qui-pleure', act: 2, hp: [58, 62], art: 'weepingBell', pal: 'or',
      quote: 'Elle sonne pour chacun de ceux qui sont tombés ici.',
      moves: {
        sanglot: { name: 'Sanglot de bronze', dmg: 8, debuff: { faib: 1 } },
        battant: { name: 'Battant', dmg: 12 },
        glas: { name: 'Glas funèbre', block: 8, curse: 'glasEcho', n: 2, curseTo: 'pile' },
      },
      ai: (e, t) => ['sanglot', 'battant', 'glas'][t % 3],
    },
    reliquaireAmb: {
      name: 'Le Reliquaire ambulant', act: 2, elite: true, hp: [100, 106], art: 'reliquary', pal: 'ambre', start: { scelle: 4 }, quickRelic: true,
      quote: 'Les saints y dorment. Lui ne dort jamais.',
      moves: {
        avaler: { name: 'Avaler ton or', dmg: 7, hits: 2, steal: 20 },
        couvercle: { name: 'Couvercle clos', block: 14, buff: { force: 1 } },
        charniere: { name: 'Charnière', dmg: 16 },
      },
      ai: (e, t) => ['avaler', 'couvercle', 'charniere', 'avaler'][t % 4],
    },
    bourreau: {
      name: 'Le Bourreau', act: 2, elite: true, hp: [96, 100], art: 'executioner', pal: 'rubis',
      moves: {
        chaine: { name: 'Chaîne', dmg: 6, debuff: { fel: 2 } },
        hache: { name: 'Hache', dmg: 17 },
        aiguiser: { name: 'Aiguiser', block: 10, buff: { force: 2 } },
      },
      ai: (e, t) => ['chaine', 'hache', 'aiguiser'][t % 3],
    },
    inquisiteur: {
      name: 'L’Inquisiteur', act: 2, elite: true, hp: [96, 102], art: 'inquisitor', pal: 'rubis',
      moves: {
        question: { name: 'La Question', dmg: 6, debuff: { fel: 1 } },
        sentence: { name: 'Sentence', dmg: 16 },
        aveu: { name: 'Aveu', block: 12, buff: { force: 2 } },
      },
      ai: (e, t) => ['question', 'sentence', 'aveu', 'sentence'][t % 4],
    },
    choeur: {
      name: 'Le Chœur Brisé', act: 2, boss: true, hp: [170, 170], art: 'choir', pal: 'or',
      moves: {
        cantique: { name: 'Cantique', dmg: 7, hits: 2 },
        dissonance: { name: 'Dissonance', debuff: { fel: 1, faib: 2 } },
        crescendo: { name: 'Crescendo', block: 16, buff: { force: 2 } },
        unisson: { name: 'Unisson', dmg: 22 },
      },
      ai: (e, t) => ['cantique', 'dissonance', 'crescendo', 'unisson', 'cantique'][t % 5],
      phase2: {
        cry: 'Le Chœur se fracture',
        buff: {},
        moves: {
          requiem: { name: 'Requiem', dmg: 6, hits: 3 },
          silence: { name: 'Silence', debuff: { faib: 2 }, curse: 'doute', n: 1 },
        },
        ai: (e, t) => ['requiem', 'silence', 'crescendo', 'unisson'][t % 4],
      },
    },

    mereVerriere: {
      name: 'La Mère-Verrière', act: 2, boss: true, hp: [166, 166], art: 'glassMother', pal: 'saphir', palB: 'ciel',
      quote: 'Chaque vitrail de la cathédrale est sorti de ses mains.',
      split: { into: ['eclat', 'eclat'], turns: 3 },
      moves: {
        verriere: { name: 'Pluie de verre', dmg: 5, hits: 3 },
        souffle: { name: 'Souffle du four', dmg: 8, debuff: { brulure: 2 } },
        sertir: { name: 'Sertir', block: 14, buff: { force: 1 } },
        cathedrale: { name: 'Cathédrale de lumière', dmg: 22 },
      },
      ai: (e, t) => ['verriere', 'souffle', 'sertir', 'cathedrale'][t % 4],
    },
    eclat: {
      name: 'Éclat de la Mère', act: 2, spawnOnly: true, hp: [40, 40], art: 'shard', pal: 'saphir', palB: 'ciel',
      quote: 'Il cherche l’autre moitié de lui-même.',
      moves: {
        tranchant: { name: 'Tranchant', dmg: 7 },
        reflet: { name: 'Reflet', block: 8, debuff: { fel: 1 } },
      },
      ai: (e, t) => (t % 2 ? 'reflet' : 'tranchant'),
    },

    // Acte III — le sanctuaire
    angeDechu: {
      name: 'Ange déchu', act: 3, hp: [68, 72], art: 'angel', pal: 'or',
      moves: { plumes: { name: 'Plumes de plomb', dmg: 3, hits: 4 }, aureole: { name: 'Auréole', block: 12, buff: { force: 1 } } },
      ai: (e, t) => (t % 3 === 2 ? 'aureole' : 'plumes'),
    },
    cloche: {
      name: 'Cloche maudite', act: 3, hp: [74, 78], art: 'bellFoe', pal: 'ambre',
      moves: {
        glas: { name: 'Glas', dmg: 18 },
        resonance: { name: 'Résonance', dmg: 8, debuff: { faib: 2 } },
        silence: { name: 'Silence', block: 18 },
      },
      ai: (e, t) => ['resonance', 'silence', 'glas'][t % 3],
    },
    scribe: {
      name: 'Scribe de l’Évêque', act: 3, hp: [62, 66], art: 'scribe', pal: 'amethyste',
      moves: {
        rature: { name: 'Rature', dmg: 6, curse: 'doute', n: 2 },
        plume: { name: 'Plume acérée', dmg: 14 },
        annotation: { name: 'Annotation', buff: { force: 2 }, block: 8 },
      },
      ai: (e, t) => ['plume', 'rature', 'annotation', 'plume'][t % 4],
    },
    gisant: {
      name: 'Gisant éveillé', act: 3, hp: [82, 86], art: 'effigy', pal: 'os',
      moves: { sommeil: { name: 'Sommeil de pierre', block: 20 }, reveil: { name: 'Réveil', dmg: 22 }, poids: { name: 'Poids des siècles', dmg: 10, debuff: { fel: 2 } } },
      ai: (e, t) => ['sommeil', 'reveil', 'poids'][t % 3],
    },
    heraut: {
      name: 'Héraut du glas', act: 3, hp: [70, 74], art: 'herald', pal: 'nuit',
      moves: { appel: { name: 'Appel', block: 12, buff: { force: 1 } }, echo: { name: 'Écho', dmg: 10 }, glas: { name: 'Grand Glas', dmg: 22 } },
      ai: (e, t) => ['appel', 'echo', 'glas'][t % 3],
    },
    cantor: {
      name: 'Chantre sans voix', act: 3, hp: [58, 62], art: 'cantor', pal: 'amethyste', palB: 'or',
      quote: 'Il ouvre la bouche. Le silence devient un cri.',
      moves: {
        plain: { name: 'Plain-chant', dmg: 6, hits: 2 },
        silence: { name: 'Silence forcé', debuff: { faib: 1 }, curse: 'doute', n: 1 },
        cri: { name: 'Cri muet', dmg: 14 },
      },
      ai: (e, t) => ['plain', 'silence', 'cri'][t % 3],
    },
    ostensoir: {
      name: 'Ostensoir vivant', act: 3, hp: [62, 68], art: 'monstrance', pal: 'or', palB: 'rubis',
      quote: 'On l’adorait. Il a appris à regarder en retour.',
      moves: {
        rayons: { name: 'Rayons', dmg: 4, hits: 3 },
        eblouir: { name: 'Éblouir', debuff: { fel: 2, faib: 1 } },
        adoration: { name: 'Adoration', block: 14, buff: { force: 1 } },
      },
      ai: (e, t) => ['rayons', 'eblouir', 'adoration', 'rayons'][t % 4],
    },
    confessionnal: {
      name: 'Confessionnal hanté', act: 3, hp: [70, 76], art: 'booth', pal: 'ambre', palB: 'os',
      quote: 'Dis-lui tes péchés. Il les garde tous.',
      moves: {
        aveu: { name: 'Aveu forcé', dmg: 8, curse: 'doute', n: 1, curseTo: 'pile' },
        grille: { name: 'Grille close', block: 16 },
        penitence: { name: 'Pénitence', dmg: 12, debuff: { faib: 1 } },
      },
      ai: (e, t) => ['aveu', 'grille', 'penitence'][t % 3],
    },
    orgue: {
      name: 'Orgue des damnés', act: 3, elite: true, hp: [110, 116], art: 'organ', pal: 'nuit', palB: 'or',
      quote: 'Chaque tuyau garde le cri de quelqu’un.',
      moves: {
        tuyaux: { name: 'Grandes orgues', dmg: 4, hits: 4 },
        fugue: { name: 'Fugue', dmg: 12, debuff: { fel: 2 } },
        tutti: { name: 'Tutti', block: 14, buff: { force: 2 } },
        toccata: { name: 'Toccata', dmg: 22 },
      },
      ai: (e, t) => ['tuyaux', 'fugue', 'tutti', 'toccata'][t % 4],
    },
    reflet: {
      name: 'Reflet du Chevalier', act: 3, elite: true, hp: [118, 124], art: 'knightFoe', pal: 'saphir',
      moves: {
        taille: { name: 'Taille', dmg: 11 },
        egide: { name: 'Égide', block: 16, buff: { force: 1 } },
        heurt: { name: 'Heurt du pavois', dmg: 12, debuff: { fel: 2 } },
      },
      ai: (e, t) => ['heurt', 'taille', 'egide', 'taille'][t % 4],
    },
    angePlomb: {
      name: 'L’Ange de plomb', act: 3, elite: true, hp: [118, 124], art: 'leadAngel', pal: 'os', start: { plomb: 2 },
      quote: 'On l’a coulé dans le métal des vitraux brisés.',
      moves: {
        glaive: { name: 'Glaive', dmg: 10 },
        ailes: { name: 'Ailes pesantes', dmg: 5, hits: 2, debuff: { faib: 1 } },
        jugement: { name: 'Jugement', dmg: 30 },
      },
      ai: (e, t) => ['glaive', 'ailes', 'glaive', 'jugement'][t % 4],
    },
    seraphin: {
      name: 'Séraphin noir', act: 3, elite: true, hp: [124, 130], art: 'seraph', pal: 'nuit',
      moves: {
        ailes: { name: 'Six ailes', dmg: 4, hits: 4 },
        jugement: { name: 'Jugement', dmg: 18 },
        gloire: { name: 'Gloire', block: 16, buff: { force: 2 } },
      },
      ai: (e, t) => ['ailes', 'gloire', 'jugement'][t % 3],
    },
    rosaceNoire: {
      name: 'La Rosace noire', act: 3, boss: true, hp: [195, 195], art: 'blackRose', pal: 'amethyste', palB: 'rubis',
      quote: 'Elle regarde la nef depuis l’envers du jour.',
      moves: {
        rayon: { name: 'Rayon noir', dmg: 8, hits: 3 },
        tenebres: { name: 'Vitrail de ténèbres', debuff: { fel: 1, faib: 2 }, curse: 'doute', n: 1 },
        eclipse: { name: 'Éclipse', block: 18, buff: { force: 2 } },
        inverse: { name: 'Lumière inversée', dmg: 22, debuff: { brulure: 2 } },
      },
      ai: (e, t) => ['rayon', 'tenebres', 'eclipse', 'inverse', 'rayon'][t % 5],
      phase2: {
        cry: 'L’envers du jour',
        buff: {},
        moves: {
          croises: { name: 'Rayons croisés', dmg: 6, hits: 4 },
          eclipseTotale: { name: 'Éclipse totale', block: 14, debuff: { fel: 2 } },
        },
        ai: (e, t) => ['croises', 'eclipseTotale', 'inverse', 'tenebres'][t % 4],
      },
    },
    eveque: {
      name: 'Aldric, l’Évêque de verre', act: 3, boss: true, hp: [220, 220], art: 'bishop', pal: 'saphir',
      moves: {
        rosace: { name: 'Rosace', dmg: 7, hits: 3 },
        hostie: { name: 'Hostie noire', debuff: { faib: 2, fel: 1 }, curse: 'doute', n: 1 },
        ostensoir: { name: 'Ostensoir', block: 20, buff: { force: 2 } },
        lumiereMorte: { name: 'Lumière morte', dmg: 26 },
      },
      ai: (e, t) => ['rosace', 'hostie', 'ostensoir', 'lumiereMorte', 'rosace'][t % 5],
      phase2: {
        cry: 'Le verre se brise sur sa mitre',
        buff: {},
        moves: {
          brise: { name: 'Vitrail brisé', dmg: 8, hits: 3, debuff: { fel: 1 } },
          jugement: { name: 'Jugement dernier', dmg: 28 },
        },
        ai: (e, t) => ['brise', 'hostie', 'jugement', 'ostensoir'][t % 4],
      },
    },
  };

  const ACT_POOLS = {
    1: { normal: ['goule', 'acolyte', 'essaim', 'gargouille', 'ratMoine', 'lecteur', 'cierges'], elite: ['chevalierCreux', 'sentinelle'], boss: 'mereOs', bosses: ['mereOs', 'fossoyeur'], name: 'Les Cryptes', pal: 'emeraude' },
    2: { normal: ['penitent', 'vitrailPossede', 'soeur', 'chien', 'cierge', 'clochePleure'], elite: ['inquisiteur', 'bourreau', 'reliquaireAmb'], boss: 'choeur', bosses: ['choeur', 'mereVerriere'], name: 'La Nef', pal: 'rubis' },
    3: { normal: ['angeDechu', 'cloche', 'scribe', 'gisant', 'heraut', 'cantor', 'ostensoir', 'confessionnal'], elite: ['seraphin', 'reflet', 'angePlomb', 'orgue'], boss: 'eveque', bosses: ['eveque', 'rosaceNoire'], name: 'Le Sanctuaire', pal: 'saphir' },
  };

  // ------------------------------------------------------------------ reliques
  // hooks : combatStart(c), turnStart(c), combatEnd(run), cardPlayed(c, card), hpLow(c)
  const RELICS = {
    cendrier: { name: 'Cendrier ardent', rarity: 'start', art: 'flame', pal: 'amethyste', desc: 'Au début de chaque combat, applique 3 Brûlure à tous les ennemis.', combatStart: (c) => c.enemies.forEach((e) => c.apply('brulure', 3, e)) },
    calice: { name: 'Calice de sang', rarity: 'start', art: 'chalice', pal: 'rubis', desc: 'Après chaque combat, soigne 9 PV.', combatEnd: () => G.Run.heal(9) },
    vitrailSaint: { name: 'Vitrail saint', rarity: 'c', lock: 'gardien', art: 'sun', pal: 'saphir', desc: 'Au début de chaque combat, soigne 3 PV.', combatStart: (c) => c.heal(3) },
    aureole: { name: 'Auréole ternie', rarity: 'u', lock: 'intouchable', art: 'crown', pal: 'or', desc: 'Élites et gardiens commencent chaque combat avec 1 Faiblesse.', combatStart: (c) => c.enemies.forEach((e) => (e.def.elite || e.def.boss) && c.apply('faib', 1, e)) },
    trinite: { name: 'Trinité', rarity: 'r', lock: 'trio', art: 'rose', pal: 'amethyste', desc: '+1 Encre par tour.', energy: 1 },
    ecuSaphir: { name: 'Écu de saphir', rarity: 'start', art: 'shield', pal: 'saphir', desc: 'Au début de chaque combat, gagne 6 Armure.', combatStart: (c) => c.block(6) },
    chapelet: { name: 'Chapelet d’ambre', rarity: 'c', art: 'rose', pal: 'ambre', desc: 'Après chaque combat, soigne 6 PV.', combatEnd: (run) => G.Run.heal(6) },
    encrier: { name: 'Encrier sans fond', rarity: 'c', art: 'chalice', pal: 'nuit', desc: '+1 Encre au premier tour de chaque combat.', turnStart: (c) => c.turn === 1 && c.gainInk(1) },
    plume: { name: 'Plume de corbeau', rarity: 'c', art: 'feather', pal: 'nuit', desc: 'Pioche 2 cartes de plus au premier tour.', turnStart: (c) => c.turn === 1 && c.draw(2) },
    cierge: { name: 'Cierge éternel', rarity: 'c', art: 'candle', pal: 'or', desc: 'Au début de chaque combat, gagne 1 Force.', combatStart: (c) => c.self('force', 1) },
    sablier: { name: 'Sablier fêlé', rarity: 'c', art: 'hourglass', pal: 'ambre', desc: 'Les ennemis commencent chaque combat avec 2 Fêlure.', combatStart: (c) => c.enemies.forEach((e) => c.apply('fel', 2, e)) },
    cendre: { name: 'Cendre bénite', rarity: 'c', art: 'flame', pal: 'os', desc: 'Les ennemis commencent chaque combat avec 1 Faiblesse.', combatStart: (c) => c.enemies.forEach((e) => c.apply('faib', 1, e)) },
    couronne: { name: 'Couronne d’épines', rarity: 'c', art: 'crown', pal: 'rubis', desc: 'Au début de chaque combat, gagne 3 Épines permanentes.', combatStart: (c) => c.self('epinesP', 3) },
    bourse: { name: 'Bourse du passeur', rarity: 'c', art: 'coin', pal: 'or', desc: 'Gagne 50 % d’or en plus.' },
    lanterne: { name: 'Lanterne sourde', rarity: 'u', art: 'candle', pal: 'ambre', desc: 'Au début de ton tour, si tu n’as pas d’Armure, gagne 4 Armure.', turnStart: (c) => c.p.block === 0 && c.block(4) },
    ampoule: { name: 'Ampoule sacrée', rarity: 'u', art: 'drop', pal: 'rubis', desc: 'La première fois par combat que tes PV passent sous la moitié, gagne 12 Armure.', hpLow: (c) => c.block(12) },
    reliquaire: { name: 'Reliquaire', rarity: 'u', art: 'book', pal: 'or', desc: 'Les récompenses proposent 4 cartes au lieu de 3.' },
    cle: { name: 'Clé de la crypte', rarity: 'u', art: 'key', pal: 'os', desc: 'Le marchand fait 25 % de remise.' },
    sceau: { name: 'Sceau de l’abbé', rarity: 'u', art: 'sun', pal: 'or', desc: 'Les autels soignent 15 PV de plus.' },
    clocheBronze: { name: 'Cloche de bronze', rarity: 'u', art: 'bell', pal: 'ambre', desc: 'Toutes les 6 cartes jouées, pioche 1 carte.', cardPlayed: (c) => c.stats.played % 6 === 0 && c.draw(1) },
    gantFer: { name: 'Gantelet de fer', rarity: 'r', art: 'fist', pal: 'nuit', desc: 'Les cartes à 0 Encre infligent 3 dégâts à l’ennemi.', cardPlayed: (c, card) => G.cardCost(card) === 0 && c.pierce(3) },
    eclatRosace: { name: 'Éclat de rosace', rarity: 'r', art: 'rose', pal: 'saphir', desc: 'Tous les 3 tours, gagne 1 Encre.', turnStart: (c) => c.turn % 3 === 0 && c.gainInk(1) },
    coeurVerre: { name: 'Cœur de verre', rarity: 'r', art: 'heart', pal: 'rubis', desc: '+10 PV maximum.', onGain: () => G.Run.addMaxHp(10) },
    // reliques de boss
    ostensoir: { name: 'Ostensoir', rarity: 'boss', art: 'sun', pal: 'or', desc: '+1 Encre par tour. Les autels ne soignent plus.', energy: 1 },
    rosaceOr: { name: 'Rosace d’or', rarity: 'boss', art: 'rose', pal: 'or', desc: '+1 Encre par tour. Pioche 1 carte de moins.', energy: 1, drawMod: -1 },
    sceptrePlomb: { name: 'Sceptre de plomb', rarity: 'boss', art: 'crown', pal: 'nuit', desc: '+1 Encre par tour. Les ennemis commencent chaque combat avec 1 Force.', energy: 1, combatStart: (c) => c.enemies.forEach((e) => c.apply('force', 1, e)) },
    armureVerre: { name: 'Armure de verre', rarity: 'boss', art: 'shield', pal: 'saphir', desc: 'Gagne 4 Armure au début de chaque tour. Pioche 1 carte de moins.', drawMod: -1, turnStart: (c) => c.block(4) },
    reliquaireCendre: { name: 'Reliquaire de cendre', rarity: 'boss', art: 'hourglass', pal: 'os', desc: 'Pioche 1 carte de plus à chaque tour. Les récompenses proposent 1 carte de moins.', drawMod: 1, rewardChoices: -1 },
    coeurCathedrale: { name: 'Cœur de cathédrale', rarity: 'boss', art: 'heart', pal: 'rubis', desc: '+15 PV maximum. Tu gagnes moitié moins d’or.', goldMul: -0.5, onGain: () => G.Run.addMaxHp(15) },
    grimoireScelle: { name: 'Grimoire scellé', rarity: 'boss', art: 'book', pal: 'rubis', desc: '+1 Encre par tour. Ajoute 2 Doutes à ton paquet.', energy: 1, onGain: () => G.Run.addCard('doute', false, 2) },
  };

  // ------------------------------------------------------------------ événements
  // Chaque choix coûte quelque chose et rapporte quelque chose : plus aucune sortie « il ne se passe rien ».
  // rep : +1 = geste de Lumière, -1 = geste d'Ombre (la réputation change ce que le monde t'offre).
  // Les suites (requires) répondent à un choix passé, quelques étages plus tard.
  const EVENTS = [
    {
      id: 'reliquaireVerre', title: 'Le Reliquaire de verre', art: 'chalice', pal: 'saphir',
      text: 'Sous une cloche de cristal, un coussin de velours attend une offrande. La lumière y tombe en colonne, comme sur un saint.',
      choices: [
        { label: 'Y déposer une carte', detail: 'Bénis une carte de ton choix.', rep: 1, act: (R) => R.chooseEnchant('bless') },
        { label: 'Briser la cloche', detail: 'Gagne 45 or. Perds 6 PV.', rep: -1, act: (R) => (R.gainGold(45), R.hurt(6), 'Le cristal chante en éclatant. Les éclats te mordent la main.') },
      ],
    },
    {
      id: 'forgeNoire', title: 'La Forge noire', art: 'flame', pal: 'nuit',
      text: 'Un four où brûle un feu sans couleur. Ce qu’on y trempe en ressort plus fort, et plus avide.',
      choices: [
        { label: 'Tremper une carte', detail: 'Maudis une carte : plus puissante, mais avec un prix.', rep: -1, act: (R) => R.chooseEnchant('curse') },
        { label: 'Remplir une fiole de feu noir', detail: 'Perds 5 PV. Gagne un Feu grégeois (ou 25 or si ta ceinture est pleine).', act: (R) => (R.hurt(5), R.addPotion('feu') ? 'Le feu sans couleur se laisse enfermer, à regret.' : (R.gainGold(25), 'Ta ceinture est pleine : le forgeron rachète le feu pour 25 or.')) },
      ],
    },
    {
      id: 'confessionnal', title: 'Le Confessionnal', art: 'hand', pal: 'nuit',
      text: 'Derrière la grille de bois, quelqu’un respire. Une voix sans âge murmure : « Dis-moi ce que tu portes, et je t’en délivrerai. »',
      choices: [
        { label: 'Avouer', detail: 'Perds 6 PV. Retire une carte de ton paquet.', rep: 1, act: (R) => R.hurt(6) || R.chooseRemove() },
        { label: 'Mentir', detail: 'Gagne 30 or (la voix paie les beaux mensonges). Ajoute un Doute à ton paquet.', rep: -1, act: (R) => (R.gainGold(30), R.addCard('doute'), 'La voix rit, longtemps, et glisse une bourse sous la grille.') },
      ],
    },
    {
      id: 'fontaine', title: 'La Fontaine de cire', art: 'chalice', pal: 'ambre',
      text: 'Une vasque déborde de cire tiède. Elle a la couleur du miel et l’odeur des cierges éteints.',
      choices: [
        { label: 'S’y baigner les mains', detail: 'Soigne 20 PV.', act: (R) => R.heal(20) && 'La chaleur remonte jusqu’au cœur.' },
        { label: 'Fouiller le fond', detail: 'Gagne une relique. Ajoute un Doute à ton paquet.', act: (R) => (R.gainRandomRelic(), R.addCard('doute'), 'Tes doigts se referment sur quelque chose de froid.') },
      ],
    },
    {
      id: 'orgue', title: 'L’Orgue silencieux', art: 'tower', pal: 'or',
      text: 'Les tuyaux montent dans l’ombre comme une forêt d’argent. Les touches sont tachées de sang séché.',
      choices: [
        { label: 'Jouer', detail: 'Perds 7 PV. Améliore 2 cartes au hasard.', act: (R) => (R.hurt(7), R.upgradeRandom(2)) },
        { label: 'Écouter le silence', detail: 'Soigne 8 PV.', rep: 1, act: (R) => R.heal(8) && 'Le silence, parfois, guérit.' },
      ],
    },
    {
      id: 'gisant', title: 'Le Gisant', art: 'sword', pal: 'os',
      text: 'Un chevalier de pierre dort sur son tombeau, les mains jointes sur une épée qui, elle, n’est pas de pierre.',
      choices: [
        { label: 'Prendre l’épée', detail: 'Perds 10 PV. Gagne une carte rare.', rep: -1, act: (R) => (R.hurt(10), R.gainRandomCard('r')) },
        { label: 'Prier à ses côtés', detail: 'Soigne 12 PV.', rep: 1, act: (R) => R.heal(12) && 'Il te semble l’entendre respirer.' },
      ],
    },
    {
      id: 'vitrailPleure', title: 'Le Vitrail qui pleure', art: 'eye', pal: 'saphir',
      text: 'Le visage d’une sainte, sur le vitrail, verse des larmes de verre bleu qui s’amassent au sol.',
      choices: [
        { label: 'Recueillir les larmes', detail: '+6 PV maximum.', rep: 1, act: (R) => (R.addMaxHp(6), 'Elles ont le goût du sel et de la pluie.') },
        { label: 'Briser le vitrail', detail: 'Gagne 75 or. Ajoute une Plaie à ton paquet.', rep: -1, act: (R) => (R.gainGold(75), R.addCard('blessure'), 'Le verre te mord en tombant.') },
      ],
    },
    {
      id: 'pelerin', title: 'Le Pèlerin', art: 'feather', pal: 'nuit',
      text: 'Un vieil homme sans yeux tend une main ouverte. « Une pièce, voyageur, et je te dirai ce que j’ai vu avant de perdre la vue. »',
      choices: [
        { label: 'Donner 40 or', detail: 'Gagne une relique.', cond: (R) => R.run.gold >= 40, rep: 1, act: (R) => (R.gainGold(-40), R.gainRandomRelic(), R.setFlag('pelerin', 'aide'), 'Il te glisse un objet dans la paume. « Je me souviendrai de toi. »') },
        { label: 'Lui prendre sa bourse', detail: 'Gagne 35 or. Perds 7 PV : il n’est pas si faible.', rep: -1, act: (R) => (R.gainGold(35), R.hurt(7), R.setFlag('pelerin', 'vol'), 'Sa canne te frappe aux côtes. Tu t’enfuis, la bourse en main. Il crie un nom, le tien.') },
      ],
    },
    {
      id: 'cloches', title: 'La Chambre des cloches', art: 'bell', pal: 'ambre',
      text: 'Des cordes pendent du plafond, chacune reliée à une cloche invisible. L’une d’elles est tressée d’or.',
      choices: [
        { label: 'Tirer la corde d’or', detail: '50 % : une relique. 50 % : perds 12 PV.', act: (R) => (Math.random() < 0.5 ? (R.gainRandomRelic(), 'Un tintement clair. Quelque chose tombe à tes pieds.') : (R.hurt(12), 'Le bourdon s’abat. Tes oreilles saignent.')) },
        { label: 'Tirer une corde ordinaire', detail: 'Gagne 20 or, sans risque.', act: (R) => (R.gainGold(20), 'Une cloche sourde, et quelques pièces dans le creux de la corde.') },
      ],
    },
    {
      id: 'bibliotheque', title: 'La Bibliothèque engloutie', art: 'book', pal: 'emeraude',
      text: 'L’eau monte jusqu’aux genoux. Sur les étagères, des grimoires gonflés d’humidité murmurent leurs pages.',
      choices: [
        { label: 'Lire', detail: 'Choisis 1 carte parmi 5.', act: (R) => R.chooseCard(5) },
        { label: 'Dormir', detail: 'Soigne 15 PV.', act: (R) => R.heal(15) && 'Tu rêves de lettres enluminées.' },
      ],
    },
    {
      id: 'pacte', title: 'Le Pacte', art: 'skull', pal: 'rubis',
      text: 'Sur un lutrin, un parchemin et une plume trempée dans quelque chose de trop rouge pour être de l’encre.',
      choices: [
        { label: 'Signer', detail: 'Gagne 120 or. Ajoute 2 Doutes à ton paquet.', rep: -1, act: (R) => (R.gainGold(120), R.addCard('doute', false, 2), R.setFlag('pacte', 'signe'), 'Ton nom brûle un instant, puis disparaît. Quelqu’un, quelque part, vient de le lire.') },
        { label: 'Brûler le parchemin', detail: 'Perds 6 PV (la flamme est rouge aussi). Améliore une carte de ton choix.', rep: 1, act: (R) => (R.hurt(6), R.chooseUpgrade()) },
      ],
    },
    {
      id: 'forge', title: 'La Forge des verriers', art: 'flame', pal: 'ambre',
      text: 'Le four ronfle encore. Des cannes de souffleur attendent, et des moules en forme de saints.',
      choices: [
        { label: 'Retremper une carte', detail: 'Améliore une carte de ton choix.', act: (R) => R.chooseUpgrade() },
        { label: 'Se réchauffer', detail: 'Soigne 10 PV.', act: (R) => R.heal(10) && 'Le feu chasse le froid des cryptes.' },
      ],
    },
    {
      id: 'miroir', title: 'Le Miroir sans tain', art: 'eye', pal: 'saphir',
      text: 'Un miroir de plomb et de verre noir. Ton reflet te regarde une seconde trop tard, et il tient entre ses doigts une carte que tu connais déjà.',
      choices: [
        { label: 'Se regarder', detail: 'Perds 8 PV. Duplique une carte de ton choix.', cond: (R) => R.run.hp > 8, act: (R) => (R.hurt(8), R.chooseCopy()) },
        { label: 'Briser le miroir', detail: 'Gagne 45 or. Ajoute une Plaie à ton paquet.', rep: -1, act: (R) => (R.gainGold(45), R.addCard('blessure'), 'Sept ans de malchance, peut-être. Tu empoches les éclats d’argent.') },
      ],
    },
    {
      id: 'apothicaire', title: 'L’Apothicaire', art: 'flask', pal: 'emeraude',
      text: 'Dans une niche, un apothicaire sans âge aligne des fioles de verre soufflé. « Ce qui guérit, ce qui brûle, ce qui rend lucide. Tout se vend. »',
      choices: [
        { label: 'Acheter une fiole', detail: 'Paie 35 or. Gagne une fiole au hasard.', cond: (R) => R.run.gold >= 35 && R.run.potions.length < 3, act: (R) => (R.gainGold(-35), R.addPotion(), 'Il glisse la fiole dans ta ceinture sans te regarder.') },
        { label: 'Boire un remède sur place', detail: 'Paie 20 or. Soigne 16 PV.', cond: (R) => R.run.gold >= 20, act: (R) => (R.gainGold(-20), R.heal(16), 'C’est amer, et ça marche.') },
        { label: 'Voler une fiole', detail: 'Gagne une fiole au hasard. Perds 8 PV.', cond: (R) => R.run.potions.length < 3, rep: -1, act: (R) => (R.hurt(8), R.addPotion(), 'Une fiole se casse sur ton épaule en guise d’avertissement. Tu pars avec l’autre.') },
      ],
    },
    {
      id: 'scriptorium', title: 'Le Scriptorium', art: 'book', pal: 'amethyste',
      text: 'Des pupitres alignés, des plumes encore humides. Un moine mort copie toujours le même manuscrit, et t’invite d’un geste à en prendre une page.',
      choices: [
        { label: 'Copier un manuscrit', detail: 'Paie 50 or. Choisis 1 carte peu commune parmi 3.', cond: (R) => R.run.gold >= 50, act: (R) => (R.gainGold(-50), R.chooseScribe()) },
        { label: 'Lire par-dessus son épaule', detail: 'Améliore 1 carte au hasard.', act: (R) => R.upgradeRandom(1) },
      ],
    },
    {
      id: 'puits', title: 'Le Puits aux vœux', art: 'drop', pal: 'ciel',
      text: 'Au fond d’un puits sec brillent des centaines de pièces. On dit que l’eau est revenue, un jour, pour qui savait demander.',
      choices: [
        { label: 'Jeter 25 or', detail: '4 chances sur 10 : une relique. Sinon, rien.', cond: (R) => R.run.gold >= 25, act: (R) => (R.gainGold(-25), Math.random() < 0.4 ? (R.gainRandomRelic(), 'Le puits rend ce qu’on lui donne, parfois.') : 'Un écho lointain. Rien d’autre.') },
        { label: 'Descendre boire', detail: 'Une chance sur deux : +6 PV maximum. Sinon, perds 8 PV.', act: (R) => (Math.random() < 0.5 ? (R.addMaxHp(6), 'Une eau claire, venue de très loin.') : (R.hurt(8), 'L’eau est noire. Tu remontes en crachant.')) },
        { label: 'Repêcher des pièces', detail: 'Gagne 30 or. Perds 4 PV.', rep: -1, act: (R) => (R.gainGold(30), R.hurt(4), 'Les pierres du fond sont glissantes. Les pièces, elles, sont à toi.') },
      ],
    },
    {
      id: 'reclus', title: 'La Cellule du reclus', art: 'hand', pal: 'os',
      text: 'Un ermite emmuré ne montre que ses mains par la fente. Il murmure une bénédiction, mais tu sens qu’elle laisse un goût de doute.',
      choices: [
        { label: 'Recevoir sa bénédiction', detail: 'Bénis une carte. Ajoute un Doute à ton paquet.', act: (R) => (R.addCard('doute'), R.chooseEnchant('bless')) },
        { label: 'Lui laisser 30 or', detail: 'Améliore 1 carte au hasard.', cond: (R) => R.run.gold >= 30, rep: 1, act: (R) => (R.gainGold(-30), R.setFlag('reclus', 'don'), R.upgradeRandom(1)) },
      ],
    },
    {
      id: 'banquet', title: 'Le Banquet funèbre', art: 'skull', pal: 'ambre',
      text: 'Une longue table dressée pour des convives absents. Le pain est encore chaud. Sur les chaises, des ossements en habits de fête attendent le premier toast.',
      choices: [
        { label: 'S’attabler', detail: 'Perds 25 or. Soigne 22 PV.', cond: (R) => R.run.gold >= 25, act: (R) => (R.gainGold(-25), R.heal(22), 'Le festin est excellent. Les convives ne disent rien.') },
        { label: 'Piller la table', detail: 'Gagne 50 or. Perds 8 PV.', rep: -1, act: (R) => (R.gainGold(50), R.hurt(8), 'Une main d’os se referme sur ton poignet, puis te lâche.') },
        { label: 'Boire seulement', detail: 'Soigne 8 PV.', act: (R) => R.heal(8) && 'Un seul toast, aux absents.' },
      ],
    },
    // ---- nouveaux : vitraux et réputation
    {
      id: 'atelier', title: 'L’Atelier du maître verrier', art: 'flask', pal: 'or',
      text: 'Sous la verrière, un vieux maître trie des éclats de couleur sur une table de plomb. « Chaque pièce attend sa rosace. Dis-moi ce qui te manque. »',
      cond: (R) => R.vitrailPool().length > 0 || R.run.vitraux.some((v) => !v.lvl),
      choices: [
        { label: 'Commander un vitrail', detail: 'Paie 70 or. Choisis 1 vitrail parmi 2.', cond: (R) => R.run.gold >= 70 && R.vitrailPool().length > 0, act: (R) => (R.gainGold(-70), R.chooseVitrail(2, 'Commander un vitrail')) },
        { label: 'Raviver un vitrail', detail: 'Perds 8 PV (le feu est vif). Améliore un vitrail au niveau supérieur.', cond: (R) => R.run.vitraux.some((v) => !v.lvl), act: (R) => (R.hurt(8), R.chooseRevive()) },
        { label: 'Ramasser des éclats', detail: 'Gagne 25 or, sans risque.', act: (R) => (R.gainGold(25), 'Le maître hausse les épaules : « Ce ne sont que des chutes. »') },
      ],
    },
    {
      id: 'rosaceBrisee', title: 'La Rosace brisée', art: 'rose', pal: 'amethyste',
      text: 'Une rosace gît au sol en mille morceaux. Au centre, un éclat vibre encore, comme s’il attendait une main. Il est tranchant.',
      cond: (R) => R.vitrailPool().length > 0,
      choices: [
        { label: 'Prendre l’éclat vibrant', detail: 'Gagne un vitrail au hasard. Perds 8 PV.', rep: -1, act: (R) => (R.hurt(8), R.gainRandomVitrail()) },
        { label: 'Réparer la rosace', detail: 'Paie 40 or. Soigne 12 PV, et +1 Lumière.', cond: (R) => R.run.gold >= 40, rep: 1, act: (R) => (R.gainGold(-40), R.heal(12), 'Le verre se ressoude sous tes doigts. Une chaleur douce te traverse.') },
      ],
    },
    {
      id: 'mendiant', title: 'Le Mendiant des marches', art: 'hand', pal: 'os',
      text: 'Un mendiant s’est assis sur les marches du chœur. Il ne demande rien. Il regarde ta bourse, puis tes mains.',
      choices: [
        { label: 'Lui donner 20 or', detail: 'Soigne 10 PV (sa gratitude te réchauffe).', cond: (R) => R.run.gold >= 20, rep: 1, act: (R) => (R.gainGold(-20), R.heal(10), 'Il murmure une prière que tu ne connais pas. Elle te fait du bien.') },
        { label: 'Le fouiller', detail: 'Gagne 25 or. Perds 4 PV.', rep: -1, act: (R) => (R.gainGold(25), R.hurt(4), 'Il ne se défend pas. Ses yeux, eux, te suivent longtemps.') },
      ],
    },
    // ---- suites : elles répondent à un choix passé
    {
      id: 'pelerinGratitude', title: 'Le Pèlerin revient', art: 'feather', pal: 'or',
      text: 'Une silhouette t’attend au carrefour, une canne à la main, les yeux toujours fermés. « Je t’avais dit que je me souviendrais. »',
      requires: (R) => R.flag('pelerin') === 'aide',
      choices: [
        { label: 'Accepter son présent', detail: 'Choisis 1 vitrail parmi 2 (ou une relique, s’il n’en reste plus).', rep: 1, act: (R) => (R.clearFlag('pelerin'), R.vitrailPool().length ? R.chooseVitrail(2, 'Le présent du Pèlerin') : (R.gainRandomRelic(), 'Il te tend une relique, sans un mot.')) },
        { label: 'Lui demander la route', detail: 'Soigne 15 PV. Gagne 30 or.', act: (R) => (R.clearFlag('pelerin'), R.heal(15), R.gainGold(30), 'Il te dit où dormir, où payer, où ne pas aller.') },
      ],
    },
    {
      id: 'pelerinTraque', title: 'Les Frères du Pèlerin', art: 'skull', pal: 'nuit',
      text: 'Trois capuches te barrent la route. « Le vieux a dit ton nom. Il n’a pas dit que tu paierais. Mais tu vas payer. »',
      requires: (R) => R.flag('pelerin') === 'vol',
      choices: [
        { label: 'Les affronter', detail: 'Perds 14 PV. Gagne 60 or sur leurs corps.', rep: -1, act: (R) => (R.clearFlag('pelerin'), R.hurt(14), R.gainGold(60), 'Ce fut sale et bref. Leurs bourses sont lourdes.') },
        { label: 'Rendre la bourse et s’excuser', detail: 'Paie 40 or. Soigne 10 PV (ils partagent leur pain).', cond: (R) => R.run.gold >= 40, rep: 1, act: (R) => (R.clearFlag('pelerin'), R.gainGold(-40), R.heal(10), 'Ils comptent les pièces, soupirent, et te laissent passer.') },
      ],
    },
    {
      id: 'creancier', title: 'Le Créancier', art: 'skull', pal: 'rubis',
      text: 'Un homme tout en noir tient ton parchemin à bout de bras. Ta signature y brille encore. « L’échéance est venue. Comment comptes-tu régler ? »',
      requires: (R) => R.flag('pacte') === 'signe',
      choices: [
        { label: 'Payer 60 or', detail: 'La dette est soldée.', cond: (R) => R.run.gold >= 60, rep: 1, act: (R) => (R.clearFlag('pacte'), R.gainGold(-60), 'Il déchire le parchemin avec un soin presque tendre.') },
        { label: 'Payer en sang', detail: 'Perds 12 PV. Retire une carte de ton paquet.', act: (R) => (R.clearFlag('pacte'), R.hurt(12), R.chooseRemove()) },
        { label: 'Refuser de payer', detail: 'Ajoute un Doute à ton paquet. Gagne 40 or (il n’emporte rien de ta bourse).', rep: -1, act: (R) => (R.clearFlag('pacte'), R.addCard('doute'), R.gainGold(40), 'Il sourit. « Alors la dette te suivra. » Il te laisse pourtant une bourse, pour la route.') },
      ],
    },
    {
      id: 'reclusLibere', title: 'Le Reclus libéré', art: 'hand', pal: 'or',
      text: 'La cellule est ouverte. Un vieil homme t’attend sur le seuil, enfin visible. « Ton or a brisé le mur. Je ne l’oublierai pas. »',
      requires: (R) => R.flag('reclus') === 'don',
      choices: [
        { label: 'Prendre son livre', detail: 'Choisis 1 carte parmi 4.', act: (R) => (R.clearFlag('reclus'), R.chooseCard(4)) },
        { label: 'Recevoir sa bénédiction', detail: 'Bénis une carte, sans contrepartie.', rep: 1, act: (R) => (R.clearFlag('reclus'), R.chooseEnchant('bless')) },
      ],
    },
  ];

  // ------------------------------------------------------------------ fioles (usage unique)
  const POTIONS = {
    larme: { name: 'Larme de sainte', pal: 'ciel', desc: 'Soigne 18 PV. Utilisable partout.', anywhere: true, use: (c) => (c ? c.heal(18) : G.Run.heal(18)) },
    feu: { name: 'Feu grégeois', pal: 'ambre', desc: 'Inflige 20 dégâts à l’ennemi.', use: (c) => c.pierce(20) },
    verre: { name: 'Verre fondu', pal: 'saphir', desc: 'Gagne 14 Armure.', use: (c) => c.block(14) },
    encre: { name: 'Encre de seiche', pal: 'nuit', desc: 'Gagne 2 Encre.', use: (c) => c.gainInk(2) },
    acide: { name: 'Acide de verrier', pal: 'emeraude', desc: 'Applique 3 Fêlure.', use: (c) => c.apply('fel', 3) },
    elixir: { name: 'Élixir du templier', pal: 'rubis', desc: 'Gagne 3 Force pour ce combat.', use: (c) => c.self('force', 3) },
    corbeau: { name: 'Encre de corbeau', pal: 'amethyste', desc: 'Pioche 3 cartes.', use: (c) => c.draw(3) },
    cendre: { name: 'Cendre grise', pal: 'os', desc: 'Applique 2 Faiblesse.', use: (c) => c.apply('faib', 2) },
    brume: { name: 'Brume d’argent', pal: 'ciel', desc: 'Gagne 8 Armure et pioche 1 carte.', use: (c) => { c.block(8); c.draw(1); } },
    soufre: { name: 'Soufre pur', pal: 'ambre', desc: 'Applique 6 Brûlure à l’ennemi.', use: (c) => c.apply('brulure', 6) },
    martyr: { name: 'Sang de martyr', pal: 'rubis', desc: 'Gagne 2 Force pour ce combat et 4 Épines ce tour.', use: (c) => { c.self('force', 2); c.self('epines', 4); } },
    sablier: { name: 'Sablier fêlé', pal: 'or', desc: 'Gagne 1 Encre et pioche 2 cartes.', use: (c) => { c.gainInk(1); c.draw(2); } },
  };

  G.POTIONS = POTIONS;
  /** Fenêtre « Nouveautés » : la plus récente en premier. */
  G.NEWS = [
    {
      v: '2.7.2',
      title: 'Une carte plus lisible',
      items: ['Sur la carte, les salles où tu peux aller sont plus grandes, plus vives et entourées d’un halo qui pulse ; les autres s’estompent.'],
    },
    {
      v: '2.7.1',
      title: 'L’éventail revient',
      items: ['La main se dispose de nouveau en éventail : toutes les cartes tiennent sur un seul écran, sans défilement.'],
    },
    {
      v: '2.7.0',
      title: 'Plus de lumière',
      items: [
        'Un vitrail serti dans la rosace s’allume : éclat, halo et petite vibration.',
        'Les cartes deviennent holographiques : un reflet irisé et une légère inclinaison suivent ton doigt ou ta souris.',
        'Chacun des 25 événements a maintenant sa propre verrière illustrée (orgue, confessionnal, fontaine, banquet…).',
        'Une courte introduction au premier lancement, à revoir depuis le menu.',
      ],
    },
    {
      v: '2.6.0',
      title: 'Plus de profondeur',
      items: [
        'Paliers 6 à 10 avec cinq nouveaux fléaux (Cœurs de plomb, Marchands avides, Plaies mal fermées, Gardiens furieux, Dernier verre).',
        'Les gardiens changent de manière de se battre à mi-vie : cinq d’entre eux ont un nouveau jeu de coups.',
        'L’Éclat se choisit : +1 Encre ou +4 Armure.',
        'Chaque carte a maintenant deux voies d’amélioration à la forge : renforcée ou variante.',
        'Le Sanctuaire accueille quatre nouveaux ennemis (dont une élite) et quatre nouvelles fioles.',
      ],
    },
    {
      v: '2.5.0',
      title: 'Plus fluide, plus lisible',
      items: [
        'Les vitraux ne sont plus redessinés à chaque lancement : le jeu s’ouvre plus vite.',
        'La main se lit en pleine taille : fais-la glisser du doigt (ou à la molette) pour voir toutes tes cartes.',
        'L’annulation n’est plus proposée quand la pioche vient d’être mélangée : le hasard ne se rejoue pas.',
        'Textes plus grands, contrastes corrigés, écran de lancement clair comme le jeu.',
        'Sur ordinateur : cartes plus grandes, et elles se redressent au survol.',
        'Cette fenêtre « Nouveautés » apparaît après chaque mise à jour.',
      ],
    },
    {
      v: '2.4.0',
      title: 'Profondeur et partage',
      items: [
        'Fléaux de palier, améliorations de cartes à choix, rosace du tour et Éclat.',
        'La Verrière du jour : une partie identique pour tous, une tentative par jour.',
        'Bilan de partie à partager.',
      ],
    },
  ];
  G.CARDS = CARDS;
  G.HEROES = HEROES;
  G.STATUS = STATUS;
  G.ENEMIES = ENEMIES;
  G.ACT_POOLS = ACT_POOLS;
  G.RELICS = RELICS;
  G.EVENTS = EVENTS;

  // ------------------------------------------------------------------ vitraux sertis
  // Les pouvoirs ne sont plus des cartes : ce sont des vitraux que l'on sertit dans la rosace.
  // Chaque vitrail posé agit gratuitement au début de chaque combat. Deux niveaux : l'autel peut raviver le premier.
  // `st` : états gagnés au début du combat ; `fx` : effet additionnel du niveau (facultatif).
  const VIT = {};
  const addV = (id, o) => { o.id = id; VIT[id] = o; };
  addV('serment', { hero: 'chevalier', name: 'Serment de fer', rarity: 'u', art: 'hand', pal: 'saphir', quote: 'Les mots gravés ne s’effacent pas.',
    lv: [{ desc: 'Au début du combat, gagne 1 Force.', st: { force: 1 } }, { desc: 'Au début du combat, gagne 2 Force.', st: { force: 2 } }] });
  addV('couronneFer', { hero: 'chevalier', name: 'Couronne de fer', rarity: 'u', art: 'crown', pal: 'nuit', quote: 'Qui te touche se blesse.',
    lv: [{ desc: 'Au début du combat, gagne 1 Épine permanente.', st: { epinesP: 1 } }, { desc: 'Au début du combat, gagne 3 Épines permanentes.', st: { epinesP: 3 } }] });
  addV('rempart', { hero: 'chevalier', name: 'Rempart', rarity: 'r', art: 'tower', pal: 'saphir', quote: 'Pierre sur pierre, jusqu’au ciel.',
    lv: [{ desc: 'À la fin du tour, garde jusqu’à 3 Armure.', st: { remparts: 3 } }, { desc: 'À la fin du tour, garde jusqu’à 6 Armure. Commence le combat avec 4 Armure.', st: { remparts: 6 }, fx: (c) => c.block(4) }] });
  addV('martyre', { hero: 'chevalier', name: 'Martyre', rarity: 'r', art: 'heart', pal: 'rubis', quote: 'Chaque blessure devient un vitrail.',
    lv: [{ desc: 'Au début de chaque tour, gagne 1 Armure.', st: { martyre: 1 } }, { desc: 'Au début de chaque tour, gagne 2 Armure.', st: { martyre: 2 } }] });
  addV('banniere', { hero: 'chevalier', name: 'Bannière de la nef', rarity: 'r', art: 'lance', pal: 'or', quote: 'Tant que flotte la bannière, la nef tient.',
    lv: [{ desc: 'Chaque fois que tu gagnes de l’Armure, inflige 1 dégât.', st: { banniere: 1 } }, { desc: 'Chaque fois que tu gagnes de l’Armure, inflige 2 dégâts.', st: { banniere: 2 } }] });
  addV('vigilance', { hero: 'chevalier', name: 'Vigilance', rarity: 'r', art: 'eye', pal: 'ciel', quote: 'Le sommeil est pour les gisants.',
    lv: [{ desc: 'Au début du combat, pioche 2 cartes de plus.', st: {}, fx: (c) => c.draw(2) }, { desc: 'Pioche 1 carte de plus au début de chaque tour.', st: { vigilance: 1 } }] });
  addV('pageArdente', { hero: SO, name: 'Page ardente', rarity: 'u', art: 'book', pal: 'amethyste', quote: 'Le grimoire s’enflamme sans se consumer.',
    lv: [{ desc: 'La première Technique de chaque tour applique 1 Brûlure.', st: { braise: 1, braiseCap: 1 } }, { desc: 'Les deux premières Techniques de chaque tour appliquent 1 Brûlure.', st: { braise: 1, braiseCap: 2 } }] });
  addV('brasier', { hero: SO, name: 'Brasier', rarity: 'r', art: 'flame', pal: 'rubis', quote: 'La nef entière devient fournaise.',
    lv: [{ desc: 'Tous les deux tours, applique 1 Brûlure à l’ennemi visé.', st: { brasier: 1, brasierEvery: 2 } }, { desc: 'Au début de chaque tour, applique 1 Brûlure.', st: { brasier: 1 } }] });
  addV('echoInterdit', { hero: SO, name: 'Écho interdit', rarity: 'r', art: 'bell', pal: 'amethyste', quote: 'Ce que je dis, la voûte le redit.',
    lv: [{ desc: 'La première carte du deuxième tour est jouée deux fois.', st: { echoSecond: 1 } }, { desc: 'À chaque tour pair, la première carte jouée l’est deux fois.', st: { echoEven: 1 } }] });
  addV('eclipse', { hero: SO, name: 'Éclipse', rarity: 'r', art: 'moon', pal: 'nuit', quote: 'Quand la lune cache le soleil, les braises s’attardent.',
    lv: [{ desc: 'La Brûlure des ennemis ne baisse plus qu’un tour sur deux.', st: { eclipse: 1 } }, { desc: 'La Brûlure des ennemis ne baisse plus qu’un tour sur trois.', st: { eclipse: 2 } }] });
  addV('soif', { hero: SA, name: 'Soif', rarity: 'u', art: 'chalice', pal: 'rubis', quote: 'Chaque goutte versée m’en réclame une autre.',
    lv: [{ desc: 'Une fois par combat, quand tu paies des PV, gagne 1 Force.', st: { soif: 1, soifOnce: 1 } }, { desc: 'Une fois par tour, quand tu paies des PV, gagne 1 Force.', st: { soif: 1, soifCap: 1 } }] });
  addV('pacteSang', { hero: SA, name: 'Pacte de sang', rarity: 'r', art: 'book', pal: 'rubis', quote: 'Signé, scellé, saigné.',
    lv: [{ desc: 'Au début de chaque tour, paie 2 PV et gagne 1 Encre.', st: { pacte: 2 } }, { desc: 'Au début de chaque tour, paie 1 PV et gagne 1 Encre.', st: { pacte: 1 } }] });
  addV('grandCalice', { hero: SA, name: 'Grand calice', rarity: 'r', art: 'chalice', pal: 'or', quote: 'La coupe ne désemplit jamais.',
    lv: [{ desc: 'Ton premier coup de chaque tour te soigne de 1 PV.', st: { calice: 1, caliceCap: 1 } }, { desc: 'Tes deux premiers coups de chaque tour te soignent de 1 PV.', st: { calice: 1, caliceCap: 2 } }] });
  addV('furie', { hero: SA, name: 'Furie', rarity: 'u', art: 'flame', pal: 'rubis', quote: 'La douleur n’est plus un prix : c’est un carburant.',
    lv: [{ desc: 'Au début de ton tour, si tes PV sont sous la moitié, gagne 1 Force.', st: { furie: 1 } }, { desc: 'Au début de ton tour, si tes PV sont sous la moitié, gagne 2 Force.', st: { furie: 2 } }] });
  addV('transe', { hero: SA, name: 'Transe', rarity: 'r', art: 'eye', pal: 'amethyste', quote: 'Le sang tourne, et les pages avec lui.',
    lv: [{ desc: 'Une fois par tour, quand tu paies des PV, pioche 1 carte.', st: { transe: 1, transeCap: 1 } }, { desc: 'Deux fois par tour, quand tu paies des PV, pioche 1 carte.', st: { transe: 1, transeCap: 2 } }] });
  G.VITRAUX = VIT;
  // les anciennes cartes-pouvoirs restent connues (anciennes sauvegardes) mais ne sont plus proposées
  for (const id in VIT) if (CARDS[id]) CARDS[id].legacy = true;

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
    const def = CARDS[cardInst.id];
    if (def.type === 'curse' || cardInst.ench) return [];
    return Object.keys(ENCH).filter((k) => ENCH[k].kind === kind && (!ENCH[k].ok || ENCH[k].ok(def)));
  };

  G.cardCost = function (cardInst) {
    const def = CARDS[cardInst.id];
    if (def.unplayable) return -1;
    const vr = G.cardVariant(cardInst);
    let cost = vr && vr.cost !== undefined ? vr.cost : cardInst.up && def.upCost !== undefined ? def.upCost : def.cost;
    if (cardInst.ench === 'eco') cost = Math.max(0, cost - 1);
    return cost;
  };
  /** PV à payer pour jouer la carte (Saigneur, cartes sanglantes). */
  G.cardHp = function (cardInst) {
    const def = CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    let hp = def.hp ? (vr && vr.hp !== undefined ? vr.hp : cardInst.up && def.upHp !== undefined ? def.upHp : def.hp) : 0;
    if (cardInst.ench && ENCH[cardInst.ench] && ENCH[cardInst.ench].hp) hp += ENCH[cardInst.ench].hp;
    return hp;
  };
  /** Variante B de l'amélioration (si la carte a été améliorée dans ce sens), sinon null. */
  G.cardVariant = (cardInst) => {
    const def = CARDS[cardInst.id];
    return cardInst.up && cardInst.ub && def.upB ? def.upB : null;
  };
  /** Nom affiché : « Taille+ » ou le nom propre de la variante. */
  G.cardName = (cardInst) => {
    const def = CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    return vr ? vr.name : def.name + (cardInst.up ? '+' : '');
  };
  G.cardTextOf = (cardInst) => {
    const def = CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    if (vr && vr.text) return vr.text;
    return cardInst.up && def.textUp ? def.textUp : def.text;
  };
  G.cardVals = (cardInst) => {
    const def = CARDS[cardInst.id];
    const vr = G.cardVariant(cardInst);
    const v = vr ? Object.assign({}, def.v, vr.v) : cardInst.up ? Object.assign({}, def.v, def.up) : Object.assign({}, def.v);
    const en = cardInst.ench && ENCH[cardInst.ench];
    if (en && en.mul) for (const k in v) if (typeof v[k] === 'number' && v[k] > 0) v[k] = Math.ceil(v[k] * en.mul);
    return v;
  };
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
