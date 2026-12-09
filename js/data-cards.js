/* Grimoire de Vitrail — données : les cartes des trois héros et les malédictions */
(function (G) {
  'use strict';

  // ------------------------------------------------------------------ cartes
  // type : atk (attaque), skl (technique), pow (pouvoir), curse (malédiction)
  // rareté : start, c (commune), u (peu commune), r (rare), curse
  // v / up : valeurs de base et améliorées ; {D} = dégâts modifiés par les états
  const CARDS = {};
  function card(id, o) {
    // un identifiant déjà pris remplacerait une carte existante sans prévenir (vérifié par les tests)
    if (CARDS[id]) throw new Error('Carte déclarée deux fois : ' + id);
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
    upB: { name: 'Heurt léger', v: { d: 8, f: 3 }, cost: 1 },
    hero: 'chevalier', name: 'Heurt du pavois', masc: true, type: 'atk', rarity: 'start', cost: 2,
    v: { d: 8, f: 3 }, up: { d: 10, f: 5 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure.',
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
    upB: { name: 'Taille aiguë', v: { d: 5, W: 2 }, text: 'Inflige {D} dégâts deux fois. Applique {W} Faiblesse.' },
    hero: 'chevalier', name: 'Double taille', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts deux fois.',
    play: (c, v) => c.attack(v.d, 2),
    art: 'swords', quote: 'L’aller, puis le retour.',
  });
  card('lameVitrail', {
    upB: { name: 'Lame fine', v: { d: 4, W: 2 }, text: 'Inflige {D} dégâts. Pioche 1 carte. Applique {W} Faiblesse.' },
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
    upB: { name: 'Pommeau lourd', v: { d: 4, f: 2, F: 2 }, text: 'Inflige {D} dégâts. Applique {f} Faiblesse et {F} Fêlure.' },
    hero: 'chevalier', name: 'Coup de pommeau', type: 'atk', rarity: 'c', cost: 0,
    v: { d: 4, f: 1 }, up: { d: 6, f: 2 }, text: 'Inflige {D} dégâts. Applique {f} Faiblesse.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('faib', v.f);
    },
    art: 'fist', quote: 'La garde est une arme que l’on oublie.',
  });
  card('ordalie', {
    upB: { name: 'Ordalie vive', v: { d: 9, f: 2, Q: 1 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Ordalie', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 8, f: 2 }, up: { d: 10, f: 3 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure.',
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
    upB: { name: 'Charge fendue', v: { d: 16, F: 3 }, text: 'Inflige {D} dégâts. Applique {F} Fêlure.' },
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
    upB: { name: 'Défi pressant', v: { f: 3, Q: 1 }, text: 'Applique {f} Faiblesse. Pioche {Q} carte. Épuise.' },
    hero: 'chevalier', name: 'Défi', type: 'skl', rarity: 'u', cost: 0, exhaust: true,
    v: { f: 3 }, up: { f: 5 }, text: 'Applique {f} Faiblesse. Épuise.',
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
    upB: { name: 'Frappe tranchante', v: { d: 6, F: 1 }, text: 'Inflige {D} dégâts. Applique 3 Fêlure et 2 Faiblesse.' },
    hero: 'chevalier', name: 'Frappe de verre', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 5 }, up: { d: 8 }, text: 'Inflige {D} dégâts. Applique 2 Fêlure et 2 Faiblesse.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', 2);
      c.apply('faib', 2);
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
    v: { d: 22 }, up: { d: 30 }, text: 'Inflige {D} dégâts. Applique 5 Fêlure.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', 5);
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
    hero: SO, name: 'Trait de cendre', masc: true, type: 'atk', rarity: 'start', cost: 1,
    v: { d: 6 }, up: { d: 9 }, text: 'Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'feather', quote: 'La plume trempée dans la braise écrit en lettres de feu.',
  });
  card('voile', {
    upB: { name: 'Voile vif', v: { b: 6, Q: 1 }, text: 'Gagne {b} Armure. Pioche {Q} carte.' },
    hero: SO, name: 'Voile d’ombre', masc: true, type: 'skl', rarity: 'start', cost: 1,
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
    upB: { name: 'Flèche fêlante', v: { d: 9, F: 2 }, text: 'Inflige {D} dégâts. Applique 2 Faiblesse et {F} Fêlure.' },
    hero: SO, name: 'Flèche de soufre', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 8 }, up: { d: 11 }, text: 'Inflige {D} dégâts. Applique 2 Faiblesse.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('faib', 2);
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
    upB: { name: 'Anathème pressant', v: { f: 3, Q: 1 }, text: 'Applique {f} Fêlure et {f} Faiblesse. Pioche {Q} carte. Épuise.' },
    hero: SO, name: 'Anathème', type: 'skl', rarity: 'u', cost: 1, exhaust: true,
    v: { f: 3 }, up: { f: 5 }, text: 'Applique {f} Fêlure et {f} Faiblesse. Épuise.',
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
    upB: { name: 'Pluie de feu hâtive', v: { d: 2 }, cost: 1 },
    hero: SO, name: 'Pluie de feu', type: 'atk', rarity: 'r', cost: 2,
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
    upB: { name: 'Phénix léger', v: { h: 6, u: 4 }, cost: 1 },
    hero: SO, name: 'Cendres du phénix', type: 'skl', rarity: 'r', cost: 2, exhaust: true,
    v: { h: 8, u: 5 }, up: { h: 12, u: 7 }, text: 'Soigne {h} PV. Applique {u} Brûlure. Épuise.',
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
    upB: { name: 'Morsure avide', v: { d: 8, H: 2 }, text: 'Inflige {D} dégâts. Rends-toi le tiers des dégâts infligés en PV. Soigne {H} PV.' },
    hero: SA, name: 'Morsure', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 7 }, up: { d: 10 }, text: 'Inflige {D} dégâts. Rends-toi le tiers des dégâts infligés en PV.',
    play: (c, v) => c.attack(v.d, 1, 1 / 3),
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
    upB: { name: 'Frappe sobre', v: { d: 20 }, hp: 1, text: 'Paie 1 PV. Inflige {D} dégâts.' },
    hero: SA, name: 'Frappe aveugle', type: 'atk', rarity: 'c', cost: 2, hp: 2,
    v: { d: 20 }, up: { d: 26 }, text: 'Paie 2 PV. Inflige {D} dégâts.',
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
    upB: { name: 'Griffes lacérantes', v: { d: 3, W: 2 }, text: 'Inflige {D} dégâts trois fois. Applique {W} Faiblesse.' },
    hero: SA, name: 'Griffes', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 3 }, up: { d: 4 }, text: 'Inflige {D} dégâts trois fois.',
    play: (c, v) => c.attack(v.d, 3),
    art: 'axe', quote: 'Trois sillons, trois souvenirs.',
  });
  card('hemorragie', {
    upB: { name: 'Hémorragie vive', v: { d: 6, f: 3, Q: 1 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure. Pioche {Q} carte.' },
    hero: SA, name: 'Hémorragie', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 5, f: 3 }, up: { d: 7, f: 5 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure.',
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
    upB: { name: 'Sacrifice blindé', v: { A: 6 }, hp: 4, text: 'Paie 4 PV. Gagne 2 Encre et pioche 2 cartes. Gagne {A} Armure.' },
    hero: SA, name: 'Sacrifice', type: 'skl', rarity: 'u', cost: 1, hp: 4, upHp: 2,
    v: {}, up: {}, text: 'Paie 4 PV. Gagne 2 Encre et pioche 2 cartes.', textUp: 'Paie 2 PV. Gagne 2 Encre et pioche 2 cartes.',
    play: (c) => {
      c.gainInk(2);
      c.draw(2);
    },
    art: 'heart', quote: 'On n’ouvre pas la porte sans s’ouvrir la main.',
  });
  card('etreinte', {
    upB: { name: 'Étreinte légère', v: { d: 7 }, cost: 1 },
    hero: SA, name: 'Étreinte vampirique', type: 'atk', rarity: 'u', cost: 2, exhaust: true,
    v: { d: 9 }, up: { d: 13 }, text: 'Inflige {D} dégâts. Rends-toi tous les dégâts infligés en PV. Épuise.',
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
    hero: SA, name: 'Massacre', type: 'atk', rarity: 'r', cost: 3, hp: 3,
    v: { d: 32 }, up: { d: 42 }, text: 'Paie 3 PV. Inflige {D} dégâts.',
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
    upB: { name: 'Souffle ardent', v: { d: 4, u: 2 } },
    hero: SO, name: 'Souffle de braise', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 4, u: 1 }, up: { d: 6, u: 1 }, text: 'Inflige {D} dégâts à tous les ennemis et leur applique {u} Brûlure.',
    play: (c, v) => {
      c.attackAll(v.d);
      c.alive().forEach((e) => c.apply('brulure', v.u, e));
    },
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
    upB: { name: 'Ombre aiguë', v: { f: 2, b: 5, Q: 1 }, text: 'Applique {f} Faiblesse. Gagne {b} Armure. Pioche {Q} carte.' },
    hero: SO, name: 'Ombre portée', type: 'skl', rarity: 'u', cost: 1,
    v: { f: 2, b: 5 }, up: { f: 3, b: 8 }, text: 'Applique {f} Faiblesse. Gagne {b} Armure.',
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
    upB: { name: 'Bûcher léger', v: { d: 5, x: 2 }, cost: 1 },
    hero: SO, name: 'Bûcher', type: 'atk', rarity: 'r', cost: 2,
    v: { d: 6, x: 2 }, up: { d: 8, x: 3 }, text: 'Inflige {D} dégâts, plus {x} par Brûlure de la cible.',
    play: (c, v) => c.attack(v.d + v.x * c.burn()),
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
    upB: { name: 'Fouet cinglant', v: { d: 5, W: 2 }, text: 'Paie 2 PV. Inflige {D} dégâts deux fois. Applique {W} Faiblesse.' },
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
    upB: { name: 'Marque protectrice', v: { f: 3, A: 4 }, text: 'Paie 2 PV. Applique {f} Fêlure. Pioche 1 carte. Gagne {A} Armure.' },
    hero: SA, name: 'Marque de sang', type: 'skl', rarity: 'u', cost: 0, hp: 2,
    v: { f: 3 }, up: { f: 5 }, text: 'Paie 2 PV. Applique {f} Fêlure. Pioche 1 carte.',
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
    hero: SA, name: 'Hécatombe', type: 'atk', rarity: 'r', cost: 3, hp: 4,
    v: { d: 22 }, up: { d: 28 }, text: 'Paie 4 PV. Inflige {D} dégâts à tous les ennemis.',
    play: (c, v) => c.attackAll(v.d),
    art: 'skull', quote: 'Que la nef se taise enfin.',
  });

  // ---------- Pouvoirs de la rosace : jouer un Pouvoir allume la pastille dorée, et ceux-ci répondent à l’Éclat
  card('voeuVerre', {
    upB: { name: 'Vœu hâtif', v: { b: 4 }, cost: 0 },
    hero: 'chevalier', name: 'Vœu de verre', type: 'pow', rarity: 'u', cost: 1,
    v: { b: 6 }, up: { b: 9 }, text: 'Chaque Éclat te donne {b} Armure.',
    play: (c, v) => c.self('voeu', v.b),
    art: 'shield', quote: 'Quand la rosace s’allume, l’écu s’épaissit.',
  });
  card('lameLumiere', {
    upB: { name: 'Lame d’aube', v: { n: 1, A: 5 }, text: 'Au début de chaque tour, ta rosace reçoit {n} Encre dormante. Gagne {A} Armure.' },
    hero: 'chevalier', name: 'Lame de lumière', type: 'pow', rarity: 'c', cost: 1, upCost: 0,
    v: { n: 1 }, up: { n: 1 }, text: 'Au début de chaque tour, ta rosace reçoit {n} Encre dormante.',
    play: (c, v) => c.self('lumiere', v.n),
    art: 'sun', quote: 'Chaque aube dépose une goutte de lumière dans la rosace.',
  });
  card('rosaceGuerre', {
    upB: { name: 'Rosace d’assaut', v: { d: 6, A: 6 }, text: 'Chaque Éclat inflige {d} dégâts à tous les ennemis. Gagne {A} Armure.' },
    hero: 'chevalier', name: 'Rosace de guerre', type: 'pow', rarity: 'r', cost: 1,
    v: { d: 8 }, up: { d: 12 }, text: 'Chaque Éclat inflige {d} dégâts à tous les ennemis.',
    play: (c, v) => c.self('rosaceGuerre', v.d),
    art: 'rose', quote: 'Chaque couleur réunie est une lame de plus.',
  });
  card('encreFeu', {
    upB: { name: 'Encre vive', v: { u: 3 }, cost: 0 },
    hero: SO, name: 'Encre de feu', type: 'pow', rarity: 'u', cost: 1,
    v: { u: 4 }, up: { u: 6 }, text: 'Chaque Éclat applique {u} Brûlure à tous les ennemis.',
    play: (c, v) => c.self('encreFeu', v.u),
    art: 'flame', quote: 'L’encre qui brûle écrit plus vite.',
  });
  card('versetVif', {
    upB: { name: 'Verset cuirassé', v: { q: 1, A: 5 }, text: 'Ta première Technique de chaque tour pioche {q} carte. Gagne {A} Armure.' },
    hero: SO, name: 'Verset vif', type: 'pow', rarity: 'u', cost: 1, upCost: 0,
    v: { q: 1 }, up: { q: 1 }, text: 'Ta première Technique de chaque tour pioche {q} carte.',
    play: (c, v) => c.self('verset', v.q),
    art: 'book', quote: 'Un verset en appelle un autre.',
  });
  card('grimoireOuvert', {
    upB: { name: 'Grimoire entrouvert', v: { q: 1 }, cost: 0, text: 'Chaque Éclat te fait piocher {q} carte.' },
    hero: SO, name: 'Grimoire ouvert', type: 'pow', rarity: 'r', cost: 1,
    v: { q: 2 }, up: { q: 3 }, text: 'Chaque Éclat te fait piocher {q} cartes.',
    play: (c, v) => c.self('grimoire', v.q),
    art: 'book', quote: 'Les pages tournent seules quand la rosace chante.',
  });
  card('coeurVerre', {
    upB: { name: 'Cœur hâtif', v: { h: 3 }, cost: 0 },
    hero: SA, name: 'Cœur de verre', type: 'pow', rarity: 'u', cost: 1,
    v: { h: 4 }, up: { h: 6 }, text: 'Chaque Éclat te soigne de {h} PV.',
    play: (c, v) => c.self('coeurVerre', v.h),
    art: 'heart', quote: 'Il bat plus fort quand la lumière le traverse.',
  });
  card('veineOuverte', {
    upB: { name: 'Veine cuirassée', v: { n: 1, A: 6 }, text: 'Au début de chaque tour, paie {n} PV, pioche 1 carte et verse 1 Encre dormante dans ta rosace. Gagne {A} Armure.' },
    hero: SA, name: 'Veine ouverte', type: 'pow', rarity: 'u', cost: 1, upCost: 0,
    v: { n: 1 }, up: { n: 1 }, text: 'Au début de chaque tour, paie {n} PV, pioche 1 carte et verse 1 Encre dormante dans ta rosace.',
    play: (c, v) => c.self('veine', v.n),
    art: 'drop', quote: 'Une goutte pour une page.',
  });
  card('riteEcarlate', {
    upB: { name: 'Rite hâtif', v: { s: 1 }, cost: 0 },
    hero: SA, name: 'Rite écarlate', type: 'pow', rarity: 'r', cost: 1,
    v: { s: 1 }, up: { s: 2 }, text: 'Chaque Éclat te donne {s} Force.',
    play: (c, v) => c.self('riteEcarlate', v.s),
    art: 'chalice', quote: 'Trois couleurs, une seule offrande.',
  });

  // ---------- Cartes de la rosace et des vitraux (audit 7.1). Elles reprennent, sous une forme jouable, les idées des cartes
  // devenues vitraux (Serment, Bannière, Vigilance, Brasier, Écho interdit, Pacte de sang, Soif, Furie…), autour de quatre leviers :
  // les cartes doubles (prism : elles allument deux pastilles ou plus), l'Encre dormante versée à la main (c.dormantAdd),
  // les effets qui changent après un Éclat (c.eclat) et ceux qui grandissent avec les vitraux sertis (c.vitraux()).
  card('estocVerre', {
    upB: { name: 'Estoc serti', v: { d: 6, A: 4 }, text: 'Inflige {D} dégâts. Gagne {A} Armure. Compte aussi comme Technique pour la rosace.' },
    hero: 'chevalier', name: 'Estoc de verre', masc: true, type: 'atk', rarity: 'c', cost: 1, prism: ['atk', 'skl'],
    v: { d: 6 }, up: { d: 9 }, text: 'Inflige {D} dégâts. Compte aussi comme Technique pour la rosace.',
    play: (c, v) => c.attack(v.d),
    art: 'sword', quote: 'Une seule pointe, deux couleurs dans la rosace.',
  });
  card('aubeArmee', {
    upB: { name: 'Aube hâtive', v: { b: 4, n: 1 }, cost: 0 },
    hero: 'chevalier', name: 'Aube armée', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 6, n: 1 }, up: { b: 9, n: 1 }, text: 'Gagne {b} Armure. Verse {n} Encre dormante dans ta rosace.',
    play: (c, v) => {
      c.block(v.b);
      c.dormantAdd(v.n);
    },
    art: 'sun', quote: 'Le veilleur laisse une goutte d’encre pour l’aurore.',
  });
  card('sermentLumiere', {
    upB: { name: 'Serment bref', v: { s: 1, b: 5 }, cost: 0 },
    hero: 'chevalier', name: 'Serment de lumière', masc: true, type: 'skl', rarity: 'u', cost: 1,
    v: { s: 2, b: 6 }, up: { s: 3, b: 9 }, text: 'Si ta rosace a déjà fait Éclat ce tour, gagne {s} Force. Sinon, gagne {b} Armure.',
    play: (c, v) => (c.eclat ? c.self('force', v.s) : c.block(v.b)),
    art: 'hand', quote: 'Je jure sur les trois couleurs.',
  });
  card('ecuSerti', {
    upB: { name: 'Écu doré', v: { x: 1, A: 6 }, cost: 0, text: 'Au début de chaque tour, gagne {x} Armure par vitrail serti dans ta rosace. Gagne {A} Armure.' },
    hero: 'chevalier', name: 'Écu serti', masc: true, type: 'pow', rarity: 'u', cost: 1,
    v: { x: 1 }, up: { x: 2 }, text: 'Au début de chaque tour, gagne {x} Armure par vitrail serti dans ta rosace.',
    play: (c, v) => c.self('ecuSerti', v.x),
    art: 'shield', quote: 'Chaque vitrail posé est une plaque de plus.',
  });
  card('lancePrisme', {
    upB: { name: 'Lance légère', v: { d: 6, x: 4 }, cost: 1 },
    hero: 'chevalier', name: 'Lance du prisme', type: 'atk', rarity: 'u', cost: 2,
    v: { d: 9, x: 4 }, up: { d: 12, x: 5 }, text: 'Inflige {D} dégâts, plus {x} par pastille déjà allumée de ta rosace.',
    play: (c, v) => c.attack(v.d + v.x * c.prism.length),
    art: 'lance', quote: 'La lumière se plie, puis elle perce.',
  });
  card('lumiereTranchante', {
    upB: { name: 'Lumière vive', v: { d: 9, Q: 1 }, text: 'Inflige {D} dégâts. Si ta rosace a déjà fait Éclat ce tour, frappe tous les ennemis. Pioche {Q} carte.' },
    hero: 'chevalier', name: 'Lumière tranchante', type: 'atk', rarity: 'r', cost: 1,
    v: { d: 11 }, up: { d: 15 }, text: 'Inflige {D} dégâts. Si ta rosace a déjà fait Éclat ce tour, frappe tous les ennemis.',
    play: (c, v) => (c.eclat ? c.attackAll(v.d) : c.attack(v.d)),
    art: 'star', quote: 'Quand la rosace s’ouvre, la lame n’a plus de côté.',
  });
  card('flammeJumelle', {
    upB: { name: 'Flamme vive', v: { d: 4, u: 2, Q: 1 }, text: 'Inflige {D} dégâts. Applique {u} Brûlure. Pioche {Q} carte. Compte aussi comme Technique pour la rosace.' },
    hero: SO, name: 'Flamme jumelle', type: 'atk', rarity: 'c', cost: 1, prism: ['atk', 'skl'],
    v: { d: 4, u: 2 }, up: { d: 6, u: 3 }, text: 'Inflige {D} dégâts. Applique {u} Brûlure. Compte aussi comme Technique pour la rosace.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('brulure', v.u);
    },
    art: 'flame', quote: 'Deux flammes sur une seule mèche.',
  });
  card('encreCendre', {
    upB: { name: 'Cendre dormante', v: { u: 2, n: 2 } },
    hero: SO, name: 'Encre de cendre', type: 'skl', rarity: 'c', cost: 1,
    v: { u: 3, n: 1 }, up: { u: 5, n: 1 }, text: 'Applique {u} Brûlure. Verse {n} Encre dormante dans ta rosace.',
    play: (c, v) => {
      c.apply('brulure', v.u);
      c.dormantAdd(v.n);
    },
    art: 'flask', quote: 'L’encre refroidie garde sa chaleur pour demain.',
  });
  card('goutteCire', {
    upB: { name: 'Cire épaisse', v: { u: 2, A: 4 }, text: 'Applique {u} Brûlure. Gagne {A} Armure. Si ta rosace a déjà fait Éclat ce tour, pioche 1 carte.' },
    hero: SO, name: 'Goutte de cire', type: 'skl', rarity: 'c', cost: 0,
    v: { u: 2 }, up: { u: 4 }, text: 'Applique {u} Brûlure. Si ta rosace a déjà fait Éclat ce tour, pioche 1 carte.',
    play: (c, v) => {
      c.apply('brulure', v.u);
      if (c.eclat) c.draw(1);
    },
    art: 'candle', quote: 'Une larme de cire, et la page s’embrase.',
  });
  card('pageEnluminee', {
    upB: { name: 'Page dorée', v: { n: 2, A: 4 }, text: 'Pioche {n} cartes. Gagne {A} Armure. Compte aussi comme Pouvoir pour la rosace. Épuise.' },
    hero: SO, name: 'Page enluminée', type: 'skl', rarity: 'u', cost: 0, exhaust: true, prism: ['skl', 'pow'],
    v: { n: 2 }, up: { n: 3 }, text: 'Pioche {n} cartes. Compte aussi comme Pouvoir pour la rosace. Épuise.',
    play: (c, v) => c.draw(v.n),
    art: 'book', quote: 'Les marges dorées comptent autant que le texte.',
  });
  card('cendreSertie', {
    upB: { name: 'Cendre fine', v: { d: 4, u: 1, x: 1 }, cost: 0 },
    hero: SO, name: 'Cendre sertie', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 5, u: 2, x: 1 }, up: { d: 7, u: 3, x: 2 }, text: 'Inflige {D} dégâts. Applique {u} Brûlure, plus {x} par vitrail serti dans ta rosace.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('brulure', v.u + v.x * c.vitraux());
    },
    art: 'shard', quote: 'Chaque éclat de verre retient un peu de feu.',
  });
  card('prismeArdent', {
    upB: { name: 'Prisme vif', v: { u: 2, x: 2, Q: 1 }, text: 'Applique {u} Brûlure, plus {x} par pastille déjà allumée de ta rosace. Pioche {Q} carte.' },
    hero: SO, name: 'Prisme ardent', masc: true, type: 'skl', rarity: 'u', cost: 1,
    v: { u: 2, x: 2 }, up: { u: 3, x: 3 }, text: 'Applique {u} Brûlure, plus {x} par pastille déjà allumée de ta rosace.',
    play: (c, v) => c.apply('brulure', v.u + v.x * c.prism.length),
    art: 'eye', quote: 'Trois couleurs, un seul foyer.',
  });
  card('braiseVeille', {
    upB: { name: 'Braise en éveil', v: { u: 2 }, cost: 0 },
    hero: SO, name: 'Braise en veille', type: 'pow', rarity: 'c', cost: 1,
    v: { u: 2 }, up: { u: 3 }, text: 'À la fin de ton tour, s’il te reste de l’Encre, applique {u} Brûlure à tous les ennemis.',
    play: (c, v) => c.self('braiseVeille', v.u),
    art: 'moon', quote: 'Ce que tu gardes pour demain chauffe déjà la nuit.',
  });
  card('echoVerre', {
    upB: { name: 'Écho bref', v: {}, cost: 0, text: 'La prochaine Attaque ou Technique que tu joues ce tour est jouée deux fois. Épuise.' },
    hero: SO, name: 'Écho de verre', masc: true, type: 'skl', rarity: 'r', cost: 1, exhaust: true,
    v: { n: 1 }, up: { n: 2 }, text: 'La prochaine Attaque ou Technique que tu joues ce tour est jouée deux fois. Épuise.', textUp: 'Les deux prochaines Attaques ou Techniques que tu joues ce tour sont jouées deux fois. Épuise.',
    play: (c, v) => c.self('echoNext', v.n),
    art: 'bell', quote: 'Le verre répète ce qu’on lui confie.',
  });
  card('constellation', {
    upB: { name: 'Constellation vive', v: { d: 4, Q: 1 }, text: 'Inflige {D} dégâts à tous les ennemis, une fois de plus par pastille déjà allumée de ta rosace. Pioche {Q} carte.' },
    hero: SO, name: 'Constellation', type: 'atk', rarity: 'r', cost: 1,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts à tous les ennemis, une fois de plus par pastille déjà allumée de ta rosace.',
    play: (c, v) => c.attackAll(v.d, 1 + c.prism.length),
    art: 'star', quote: 'Chaque pastille allumée est une étoile de plus.',
  });
  card('coupeRituelle', {
    upB: { name: 'Coupe sobre', v: { d: 9 }, hp: 0, text: 'Inflige {D} dégâts. Compte aussi comme Technique pour la rosace.' },
    hero: SA, name: 'Coupe rituelle', type: 'atk', rarity: 'c', cost: 1, hp: 1, prism: ['atk', 'skl'],
    v: { d: 10 }, up: { d: 13 }, text: 'Paie 1 PV. Inflige {D} dégâts. Compte aussi comme Technique pour la rosace.',
    play: (c, v) => c.attack(v.d),
    art: 'sword', quote: 'Le geste du prêtre et celui du bourreau.',
  });
  card('pacteAube', {
    upB: { name: 'Pacte d’aurore', v: { n: 1 }, hp: 1, text: 'Paie 1 PV. Verse {n} Encre dormante dans ta rosace. Pioche 1 carte.' },
    hero: SA, name: 'Pacte d’aube', masc: true, type: 'skl', rarity: 'c', cost: 0, hp: 2,
    v: { n: 1 }, up: { n: 2 }, text: 'Paie 2 PV. Verse {n} Encre dormante dans ta rosace. Pioche 1 carte.',
    play: (c, v) => {
      c.dormantAdd(v.n);
      c.draw(1);
    },
    art: 'hand', quote: 'Une goutte ce soir, une couleur demain.',
  });
  card('plaieVerre', {
    upB: { name: 'Plaie profonde', v: { d: 6, f: 2, H: 2 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure. Verse 1 Encre dormante dans ta rosace. Soigne {H} PV.' },
    hero: SA, name: 'Plaie de verre', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 5, f: 2 }, up: { d: 7, f: 3 }, text: 'Inflige {D} dégâts. Applique {f} Fêlure. Verse 1 Encre dormante dans ta rosace.',
    play: (c, v) => {
      c.attack(v.d);
      c.apply('fel', v.f);
      c.dormantAdd(1);
    },
    art: 'drop', quote: 'La blessure s’ouvre comme un vitrail.',
  });
  card('crocVitrail', {
    upB: { name: 'Croc avide', v: { d: 3, Q: 1 }, text: 'Inflige {D} dégâts. Pioche {Q} carte. Si ta rosace a déjà fait Éclat ce tour, gagne 1 Encre.' },
    hero: SA, name: 'Croc de vitrail', masc: true, type: 'atk', rarity: 'c', cost: 0,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts. Si ta rosace a déjà fait Éclat ce tour, gagne 1 Encre.',
    play: (c, v) => {
      c.attack(v.d);
      if (c.eclat && !c.over) c.gainInk(1);
    },
    art: 'skull', quote: 'Après la lumière, la faim revient plus vive.',
  });
  card('calicePrisme', {
    upB: { name: 'Calice clair', v: { h: 2, A: 4 }, text: 'Soigne {h} PV par pastille déjà allumée de ta rosace. Pioche 1 carte. Gagne {A} Armure.' },
    hero: SA, name: 'Calice prismatique', masc: true, type: 'skl', rarity: 'u', cost: 1,
    v: { h: 2 }, up: { h: 3 }, text: 'Soigne {h} PV par pastille déjà allumée de ta rosace. Pioche 1 carte.',
    play: (c, v) => {
      c.heal(v.h * c.prism.length);
      c.draw(1);
    },
    art: 'chalice', quote: 'Chaque couleur bue referme une plaie.',
  });
  card('suturePlomb', {
    upB: { name: 'Suture vive', v: { b: 4, h: 1, Q: 1 }, text: 'Gagne {b} Armure. Soigne {h} PV par vitrail serti dans ta rosace. Pioche {Q} carte.' },
    hero: SA, name: 'Suture de plomb', type: 'skl', rarity: 'u', cost: 1,
    v: { b: 5, h: 1 }, up: { b: 7, h: 2 }, text: 'Gagne {b} Armure. Soigne {h} PV par vitrail serti dans ta rosace.',
    play: (c, v) => {
      c.block(v.b);
      c.heal(v.h * c.vitraux());
    },
    art: 'heart', quote: 'Le plomb tient le verre ; il peut tenir la chair.',
  });
  card('sacreEcarlate', {
    upB: { name: 'Sacre avide', v: { d: 7, H: 3 }, text: 'Inflige {D} dégâts. Si ta rosace a déjà fait Éclat ce tour, rends-toi tous les dégâts infligés en PV. Soigne {H} PV.' },
    hero: SA, name: 'Sacre écarlate', masc: true, type: 'atk', rarity: 'u', cost: 1,
    v: { d: 8 }, up: { d: 11 }, text: 'Inflige {D} dégâts. Si ta rosace a déjà fait Éclat ce tour, rends-toi tous les dégâts infligés en PV.',
    play: (c, v) => c.attack(v.d, 1, c.eclat ? 1 : 0),
    art: 'crown', quote: 'La couronne se boit dans la lumière.',
  });
  card('sangDormant', {
    upB: { name: 'Sang qui veille', v: { n: 1, A: 5 }, text: 'La première fois que tu paies des PV à chaque tour, verse {n} Encre dormante dans ta rosace. Gagne {A} Armure.' },
    hero: SA, name: 'Sang dormant', masc: true, type: 'pow', rarity: 'u', cost: 1, upCost: 0,
    v: { n: 1 }, up: { n: 1 }, text: 'La première fois que tu paies des PV à chaque tour, verse {n} Encre dormante dans ta rosace.',
    play: (c, v) => {
      c.self('sangDormant', v.n);
      c.p.st.sangDormantCap = 1;
    },
    art: 'moon', quote: 'Le sang versé dort au fond de la rosace.',
  });
  card('veineSertie', {
    upB: { name: 'Veine pâle', v: { n: 1 }, hp: 1, text: 'Paie 1 PV. Pioche {n} carte, plus 1 par vitrail serti dans ta rosace.' },
    hero: SA, name: 'Veine sertie', type: 'skl', rarity: 'u', cost: 0, hp: 2,
    v: { n: 1 }, up: { n: 2 }, text: 'Paie 2 PV. Pioche {n} carte, plus 1 par vitrail serti dans ta rosace.', textUp: 'Paie 2 PV. Pioche {n} cartes, plus 1 par vitrail serti dans ta rosace.',
    play: (c, v) => c.draw(v.n + c.vitraux()),
    art: 'eye', quote: 'Chaque vitrail ouvre un peu plus les yeux.',
  });
  card('furieVerre', {
    upB: { name: 'Furie claire', v: { d: 7, A: 4 }, text: 'Inflige {D} dégâts. Gagne {A} Armure. Sous la moitié de tes PV, compte aussi comme Technique et Pouvoir pour la rosace.' },
    hero: SA, name: 'Furie de verre', type: 'atk', rarity: 'r', cost: 1,
    prism: (c) => (c.p.hp * 2 < c.p.maxHp ? ['atk', 'skl', 'pow'] : ['atk']),
    v: { d: 8 }, up: { d: 11 }, text: 'Inflige {D} dégâts. Sous la moitié de tes PV, compte aussi comme Technique et Pouvoir pour la rosace.',
    play: (c, v) => c.attack(v.d),
    art: 'flame', quote: 'La colère allume toutes les couleurs à la fois.',
  });
  card('vitrailSang', {
    upB: { name: 'Vitrail ardent', v: { A: 6 }, hp: 3, text: 'Paie 3 PV. Pioche 2 cartes. Gagne {A} Armure. Si deux pastilles de ta rosace sont allumées, compte comme la troisième. Épuise.' },
    hero: SA, name: 'Vitrail de sang', masc: true, type: 'skl', rarity: 'r', cost: 0, hp: 3, upHp: 2, exhaust: true,
    // la pastille qui manque : Attaque, Technique ou Pouvoir, quand les deux autres sont déjà allumées
    prism: (c) => (c.prism.length >= 2 ? ['atk', 'skl', 'pow'] : ['skl']),
    v: {}, up: {}, text: 'Paie 3 PV. Pioche 2 cartes. Si deux pastilles de ta rosace sont allumées, compte comme la troisième. Épuise.', textUp: 'Paie 2 PV. Pioche 2 cartes. Si deux pastilles de ta rosace sont allumées, compte comme la troisième. Épuise.',
    play: (c) => c.draw(2),
    art: 'rose', quote: 'Il suffit d’une goutte pour que tout s’allume.',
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
    upB: { name: 'Pluie de sang sobre', v: { d: 9 }, hp: 1, text: 'Paie 1 PV. Inflige {D} dégâts à tous les ennemis.' },
    hero: 'saigneur', name: 'Pluie de sang', type: 'atk', rarity: 'u', cost: 1, hp: 2, lock: 'hemophile',
    v: { d: 10 }, up: { d: 14 }, text: 'Paie 2 PV. Inflige {D} dégâts à tous les ennemis.',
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

  // ---------- cartes incolores (proposées aux trois héros)
  card('sonde', {
    upB: { name: 'Sonde fêlante', v: { d: 6, q: 1, F: 2 }, text: 'Inflige {D} dégâts. Pioche {q} carte. Applique {F} Fêlure.' },
    hero: 'neutre', name: 'Coup de sonde', type: 'atk', rarity: 'c', cost: 1,
    v: { d: 6, q: 1 }, up: { d: 8, q: 1 }, text: 'Inflige {D} dégâts. Pioche {q} carte.',
    play: (c, v) => {
      c.attack(v.d);
      c.draw(v.q);
    },
    art: 'sword', quote: 'Frapper pour voir comment ça répond.',
  });
  card('eclatVerre', {
    upB: { name: 'Éclat ardent', v: { d: 4, B: 2 }, text: 'Inflige {D} dégâts. Applique {B} Brûlure.' },
    hero: 'neutre', name: 'Éclat de verre', type: 'atk', rarity: 'c', cost: 0,
    v: { d: 4 }, up: { d: 6 }, text: 'Inflige {D} dégâts.',
    play: (c, v) => c.attack(v.d),
    art: 'shard', quote: 'Un éclat suffit à ouvrir une main.',
  });
  card('secondSouffle', {
    upB: { name: 'Souffle large', v: { q: 2, h: 2 }, text: 'Pioche {q} cartes. Soigne {h} PV.' },
    hero: 'neutre', name: 'Second souffle', type: 'skl', rarity: 'c', cost: 0,
    v: { q: 1, h: 2 }, up: { q: 1, h: 4 }, text: 'Pioche {q} carte. Soigne {h} PV.',
    play: (c, v) => {
      c.draw(v.q);
      c.heal(v.h);
    },
    art: 'feather', quote: 'Respirer, c’est déjà résister.',
  });
  card('priereMuette', {
    upB: { name: 'Prière ferme', v: { h: 4, b: 3, E: 2 }, text: 'Soigne {h} PV. Gagne {b} Armure et {E} Épines ce tour.' },
    hero: 'neutre', name: 'Prière muette', type: 'skl', rarity: 'c', cost: 1,
    v: { h: 4, b: 3 }, up: { h: 6, b: 4 }, text: 'Soigne {h} PV. Gagne {b} Armure.',
    play: (c, v) => {
      c.heal(v.h);
      c.block(v.b);
    },
    art: 'hand', quote: 'Aucun mot, et pourtant la nef t’entend.',
  });
  card('pasDeCote', {
    upB: { name: 'Pas vif', v: { b: 4, q: 1, W: 2 }, text: 'Gagne {b} Armure. Pioche {q} carte. Applique {W} Faiblesse.' },
    hero: 'neutre', name: 'Pas de côté', type: 'skl', rarity: 'c', cost: 1,
    v: { b: 4, q: 1 }, up: { b: 6, q: 1 }, text: 'Gagne {b} Armure. Pioche {q} carte.',
    play: (c, v) => {
      c.block(v.b);
      c.draw(v.q);
    },
    art: 'door', quote: 'Le coup passe, la porte reste.',
  });
  card('balayage', {
    upB: { name: 'Balayage brûlant', v: { d: 4, B: 2 }, text: 'Inflige {D} dégâts à tous. Applique {B} Brûlure à la cible. Pioche 1 carte.' },
    hero: 'neutre', name: 'Balayage', type: 'atk', rarity: 'u', cost: 1,
    v: { d: 4 }, up: { d: 7 }, text: 'Inflige {D} dégâts à tous les ennemis. Pioche 1 carte.',
    play: (c, v) => {
      c.attackAll(v.d);
      c.draw(1);
    },
    art: 'axe', quote: 'On ne choisit pas qui se trouve sur le passage.',
  });
  card('encreNoire', {
    upB: { name: 'Encre épaisse', v: { i: 2 }, cost: 1, text: 'Gagne {i} Encre. Épuise.' },
    hero: 'neutre', name: 'Encre noire', type: 'skl', rarity: 'u', cost: 0, exhaust: true,
    v: { i: 1, q: 0 }, up: { i: 1, q: 2 }, text: 'Gagne {i} Encre. Épuise.', textUp: 'Gagne {i} Encre. Pioche {q} cartes. Épuise.',
    play: (c, v) => {
      c.gainInk(v.i);
      if (v.q) c.draw(v.q);
    },
    art: 'flask', quote: 'Elle tache ce qu’elle touche, et le rend lisible.',
  });
  card('miroirBrise', {
    upB: { name: 'Miroir ardent', v: { f: 3, w: 2, B: 3 }, text: 'Applique {f} Fêlure, {w} Faiblesse et {B} Brûlure.' },
    hero: 'neutre', name: 'Miroir brisé', type: 'skl', rarity: 'u', cost: 1,
    v: { f: 3, w: 2 }, up: { f: 5, w: 3 }, text: 'Applique {f} Fêlure et {w} Faiblesse.',
    play: (c, v) => {
      c.apply('fel', v.f);
      c.apply('faib', v.w);
    },
    art: 'moon', quote: 'Chaque morceau montre un défaut différent.',
  });
  card('veilleeMuette', {
    upB: { name: 'Veillée armée', v: { s: 1, A: 5 }, text: 'Gagne {s} Armure au début de chaque tour. Gagne {A} Armure.' },
    hero: 'neutre', name: 'Veillée muette', type: 'pow', rarity: 'u', cost: 1,
    v: { s: 1 }, up: { s: 2 }, text: 'Gagne {s} Armure au début de chaque tour.',
    play: (c, v) => c.self('martyre', v.s),
    art: 'candle', quote: 'Une flamme petite, mais qui ne s’éteint pas.',
  });
  card('sentinelleMuette', {
    upB: { name: 'Sentinelle éveillée', v: { t: 2, Q: 1 }, text: 'Gagne {t} Épines permanentes. Pioche {Q} carte.' },
    hero: 'neutre', name: 'Sentinelle muette', type: 'pow', rarity: 'u', cost: 1,
    v: { t: 2 }, up: { t: 3 }, text: 'Gagne {t} Épines permanentes.',
    play: (c, v) => c.self('epinesP', v.t),
    art: 'tower', quote: 'Elle ne dit rien, elle voit tout.',
  });
  card('eclatTriple', {
    upB: { name: 'Gerbe d’éclats', v: { d: 5, x: 4 }, cost: 3, text: 'Inflige {D} dégâts {x} fois.' },
    hero: 'neutre', name: 'Triple éclat', type: 'atk', rarity: 'r', cost: 2,
    v: { d: 5, x: 3 }, up: { d: 6, x: 3 }, text: 'Inflige {D} dégâts {x} fois.',
    play: (c, v) => c.attack(v.d, v.x),
    art: 'swords', quote: 'Trois reflets, un seul tranchant.',
  });
  card('rosaceSecrete', {
    upB: { name: 'Rosace généreuse', v: { v: 1, H: 6 }, text: 'Pioche 1 carte de plus à chaque tour. Soigne {H} PV.' },
    hero: 'neutre', name: 'Rosace secrète', type: 'pow', rarity: 'r', cost: 1, upCost: 0,
    v: { v: 1 }, up: { v: 1 }, text: 'Pioche 1 carte de plus à chaque tour.',
    play: (c, v) => c.self('vigilance', v.v),
    art: 'rose', quote: 'Il y a toujours une pièce de plus derrière la rosace.',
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

  G.CARDS = CARDS;
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
