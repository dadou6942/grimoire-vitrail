/* Grimoire de Vitrail — données : les reliques, les fioles et les vitraux sertis */
(function (G) {
  'use strict';

  const CARDS = G.CARDS;
  const SO = 'sorciere';
  const SA = 'saigneur';

  // ------------------------------------------------------------------ reliques
  // hooks : combatStart(c), turnStart(c), combatEnd(run), cardPlayed(c, card), hpLow(c)
  const RELICS = {
    cendrier: { name: 'Cendrier ardent', rarity: 'start', art: 'flame', pal: 'amethyste', desc: 'Au début de chaque combat, applique 3 Brûlure à tous les ennemis.', combatStart: (c) => c.enemies.forEach((e) => c.apply('brulure', 3, e)) },
    calice: { name: 'Calice de sang', rarity: 'start', art: 'chalice', pal: 'rubis', desc: 'Après chaque combat, soigne 7 PV.', combatEnd: () => G.Run.heal(7) },
    vitrailSaint: { name: 'Vitrail saint', rarity: 'c', lock: 'gardien', art: 'sun', pal: 'saphir', desc: 'Au début de chaque combat, soigne 3 PV.', combatStart: (c) => c.heal(3) },
    aureole: { name: 'Auréole ternie', rarity: 'u', lock: 'intouchable', art: 'crown', pal: 'or', desc: 'Élites et gardiens commencent chaque combat avec 2 Faiblesse.', combatStart: (c) => c.enemies.forEach((e) => (e.def.elite || e.def.boss) && c.apply('faib', 2, e)) },
    cannePremiere: { name: 'Canne du verrier', rarity: 'r', lock: 'vraiefin', art: 'sun', pal: 'ambre', desc: 'Au début de chaque combat, ta rosace s’éveille. Ensuite, un tour sur deux, elle reçoit 1 Encre dormante.', combatStart: (c) => { c.dormant = Math.max(c.dormant || 0, c.needOf()); }, turnStart: (c) => c.turn % 2 === 0 && c.dormantAdd(1) },
    trinite: { name: 'Trinité', rarity: 'r', lock: 'trio', art: 'rose', pal: 'amethyste', desc: 'Un tour sur trois (le 3e, le 6e…), gagne 1 Encre et pioche 1 carte.', turnStart: (c) => { if (c.turn % 3 === 0) { c.gainInk(1); c.draw(1); } } },
    ecuSaphir: { name: 'Écu de saphir', rarity: 'start', art: 'shield', pal: 'saphir', desc: 'Au début de chaque combat, gagne 4 Armure.', combatStart: (c) => c.block(4) },
    chapelet: { name: 'Chapelet d’ambre', rarity: 'c', art: 'rose', pal: 'ambre', desc: 'Après chaque combat, soigne 6 PV.', combatEnd: (run) => G.Run.heal(6) },
    encrier: { name: 'Encrier sans fond', rarity: 'c', art: 'chalice', pal: 'nuit', desc: '+1 Encre au premier tour de chaque combat.', turnStart: (c) => c.turn === 1 && c.gainInk(1) },
    plume: { name: 'Plume de corbeau', rarity: 'c', art: 'feather', pal: 'nuit', desc: 'Pioche 2 cartes de plus au premier tour.', turnStart: (c) => c.turn === 1 && c.draw(2) },
    cierge: { name: 'Cierge éternel', rarity: 'c', art: 'candle', pal: 'or', desc: 'Au début de chaque combat, gagne 1 Force.', combatStart: (c) => c.self('force', 1) },
    sablier: { name: 'Sablier fêlé', rarity: 'c', art: 'hourglass', pal: 'ambre', desc: 'Les ennemis commencent chaque combat avec 2 Fêlure.', combatStart: (c) => c.enemies.forEach((e) => c.apply('fel', 2, e)) },
    cendre: { name: 'Cendre bénite', rarity: 'c', art: 'flame', pal: 'os', desc: 'Les ennemis commencent chaque combat avec 1 Faiblesse.', combatStart: (c) => c.enemies.forEach((e) => c.apply('faib', 1, e)) },
    couronne: { name: 'Couronne d’épines', rarity: 'c', art: 'crown', pal: 'rubis', desc: 'Au début de chaque combat, gagne 3 Épines permanentes.', combatStart: (c) => c.self('epinesP', 3) },
    bourse: { name: 'Bourse du passeur', rarity: 'c', art: 'coin', pal: 'or', desc: 'Gagne 50 % d’or en plus.' },
    lanterne: { name: 'Lanterne sourde', rarity: 'u', art: 'candle', pal: 'ambre', desc: 'Au début de ton tour, si tu n’as pas d’Armure, gagne 1 Armure.', turnStart: (c) => c.p.block === 0 && c.block(1) },
    ampoule: { name: 'Ampoule sacrée', rarity: 'u', art: 'drop', pal: 'rubis', desc: 'La première fois par combat que tes PV passent sous la moitié, gagne 12 Armure.', hpLow: (c) => c.block(12) },
    reliquaire: { name: 'Reliquaire', rarity: 'u', art: 'book', pal: 'or', desc: 'Les récompenses proposent 4 cartes au lieu de 3. Une fois par acte, tu peux relancer les cartes proposées.', rerolls: 1, onGain: () => (G.Run.run.rerolls = (G.Run.run.rerolls || 0) + 1) },
    cle: { name: 'Clé de la crypte', rarity: 'u', art: 'key', pal: 'os', desc: 'Le marchand fait 25 % de remise.' },
    sceau: { name: 'Sceau de l’abbé', rarity: 'u', art: 'sun', pal: 'or', desc: 'Les autels soignent 15 PV de plus.' },
    clocheBronze: { name: 'Cloche de bronze', rarity: 'u', art: 'bell', pal: 'ambre', desc: 'Toutes les 6 cartes jouées, pioche 1 carte.', cardPlayed: (c) => c.stats.played % 6 === 0 && c.draw(1) },
    gantFer: { name: 'Gantelet de fer', rarity: 'r', art: 'fist', pal: 'nuit', desc: 'Les cartes à 0 Encre infligent 3 dégâts à l’ennemi.', cardPlayed: (c, card) => G.cardCost(card) === 0 && c.pierce(3) },
    eclatRosace: { name: 'Éclat de rosace', rarity: 'r', art: 'rose', pal: 'saphir', desc: 'Tous les 3 tours, gagne 1 Encre.', turnStart: (c) => c.turn % 3 === 0 && c.gainInk(1) },
    coeurVerre: { name: 'Cœur de verre', rarity: 'r', art: 'heart', pal: 'rubis', desc: '+10 PV maximum.', onGain: () => G.Run.addMaxHp(10) },
    // reliques ajoutées en 2.9
    mortier: { name: 'Mortier de plomb', rarity: 'c', art: 'fist', pal: 'os', desc: 'Ta première Attaque de chaque tour te donne 1 Armure.', cardPlayed: (c, card) => G.CARDS[card.id].type === 'atk' && c.stats.atkTurn === 1 && c.block(1) },
    encensoir: { name: 'Encensoir de la nef', rarity: 'c', art: 'flame', pal: 'ambre', desc: 'Quand tu joues ta 3e carte du tour, applique 1 Brûlure.', cardPlayed: (c) => c.stats.playedTurn === 3 && c.apply('brulure', 1) },
    ecuelle: { name: 'Écuelle de pèlerin', rarity: 'c', art: 'chalice', pal: 'os', desc: 'Après chaque combat, soigne 3 PV et gagne 6 or.', combatEnd: () => { G.Run.heal(3); G.Run.gainGold(6); } },
    medaillon: { name: 'Médaillon fêlé', rarity: 'c', art: 'heart', pal: 'ambre', desc: '+8 PV maximum.', onGain: () => G.Run.addMaxHp(8) },
    clepsydre: { name: 'Clepsydre', rarity: 'c', art: 'hourglass', pal: 'ciel', desc: 'Au début de ton tour, gagne 1 Armure pour 3 cartes en main.', turnStart: (c) => c.block(Math.floor(c.hand.length / 3)) },
    achoppement: { name: 'Pierre d’achoppement', rarity: 'c', art: 'shard', pal: 'nuit', desc: 'Au début de chaque combat, inflige 6 dégâts à tous les ennemis.', combatStart: (c) => c.enemies.forEach((e) => c.hit(e, 6, false, 'relic')) },
    trophee: { name: 'Trophée de chasse', rarity: 'u', art: 'skull', pal: 'ambre', desc: 'Chaque fois qu’un ennemi tombe, gagne 1 Encre et pioche 1 carte.', enemyKilled: (c) => { c.gainInk(1); c.draw(1); } },
    exVoto: { name: 'Ex-voto', rarity: 'u', art: 'heart', pal: 'or', desc: 'La première fois par combat que tes PV passent sous la moitié, soigne 8 PV.', hpLow: (c) => c.heal(8) },
    fioleVide: { name: 'Gourde du verrier', rarity: 'u', art: 'flask', pal: 'emeraude', desc: 'Au début de chaque combat, gagne 6 Armure par fiole que tu portes.', combatStart: (c) => c.block(6 * G.Run.run.potions.length) },
    balance: { name: 'Balance du juge', rarity: 'u', art: 'sword', pal: 'or', desc: 'Au début de ton tour, si tu as plus de PV que l’ennemi visé, gagne 1 Force.', turnStart: (c) => c.p.hp > c.e.hp && c.self('force', 1) },
    phare: { name: 'Phare du chœur', rarity: 'r', art: 'candle', pal: 'rubis', desc: 'Au début de ton tour, si un ennemi a 4 Brûlure ou plus, gagne 1 Encre.', turnStart: (c) => c.enemies.some((e) => e.hp > 0 && e.st.brulure >= 4) && c.gainInk(1) },
    // reliques de boss ajoutées en 2.9
    lanterneMorts: { name: 'Lanterne des morts', rarity: 'boss', art: 'candle', pal: 'emeraude', desc: '+1 Encre par tour. Tu perds 5 PV au début de chaque combat.', energy: 1, combatStart: (c) => c.p.hp > 5 && c.payHp(5) },
    bastion: { name: 'Bastion de verre', rarity: 'boss', art: 'tower', pal: 'saphir', desc: 'Commence chaque combat avec 4 Armure et la garde d’un tour à l’autre (jusqu’à 4). Les autels ne soignent plus.', noAltarHeal: true, combatStart: (c) => { c.self('remparts', 4); c.block(4); } },
    sablierOr: { name: 'Sablier d’or', rarity: 'boss', art: 'hourglass', pal: 'or', desc: '+2 Encre au premier tour. Chaque carte à 0 Encre pioche 1 carte. −8 PV maximum.', onGain: () => { G.Run.addMaxHp(-8); G.Run.run.hp = Math.max(1, G.Run.run.hp); }, turnStart: (c) => c.turn === 1 && c.gainInk(2), cardPlayed: (c, card) => G.cardCost(card) === 0 && c.draw(1) },
    // reliques de boss
    ostensoir: { name: 'Ostensoir', rarity: 'boss', art: 'sun', pal: 'or', desc: '+1 Encre par tour. Perds 12 PV maximum. Les autels ne soignent plus.', energy: 1, onGain: () => { const r = G.Run.run; r.maxHp = Math.max(10, r.maxHp - 12); r.hp = Math.min(r.hp, r.maxHp); } },
    rosaceOr: { name: 'Rosace d’or', rarity: 'boss', art: 'rose', pal: 'or', desc: '+1 Encre par tour. Pioche 1 carte de moins.', energy: 1, drawMod: -1 },
    sceptrePlomb: { name: 'Sceptre de plomb', rarity: 'boss', art: 'crown', pal: 'nuit', desc: '+1 Encre par tour. Tu commences chaque combat avec 3 Fêlure, et ta rosace ne garde plus l’Encre que tu ne dépenses pas.', energy: 1, noDormant: 1, combatStart: (c) => c.self('fel', 3) },
    armureVerre: { name: 'Armure de verre', rarity: 'boss', art: 'shield', pal: 'saphir', desc: 'Gagne 4 Armure au début de chaque tour. Pioche 1 carte de moins.', drawMod: -1, turnStart: (c) => c.block(4) },
    reliquaireCendre: { name: 'Reliquaire de cendre', rarity: 'boss', art: 'hourglass', pal: 'os', desc: 'Pioche 1 carte de plus à chaque tour. Les récompenses proposent 1 carte de moins.', drawMod: 1, rewardChoices: -1 },
    coeurCathedrale: { name: 'Cœur de cathédrale', rarity: 'boss', art: 'heart', pal: 'rubis', desc: '+15 PV maximum. Tu gagnes moitié moins d’or.', goldMul: -0.5, onGain: () => G.Run.addMaxHp(15) },
    grimoireScelle: { name: 'Grimoire scellé', rarity: 'boss', art: 'book', pal: 'rubis', desc: '+1 Encre par tour. Ajoute 4 Doutes à ton paquet.', energy: 1, onGain: () => G.Run.addCard('doute', false, 4) },
    // reliques des héros (audit 7.2) : chacune ne sort que pour son héros et se gagne sur sa piste de déblocage (audit 6.3) ;
    // la moitié jouent avec les vitraux sertis, la rosace et l'Éclat. Points d'accroche en plus : eclat, awake, paid.
    gorgerin: { hero: 'chevalier', name: 'Gorgerin serti', rarity: 'c', art: 'shield', pal: 'saphir', desc: 'Au début de chaque combat, gagne 3 Armure par vitrail serti dans ta rosace.', combatStart: (c) => c.vitraux() && c.block(3 * c.vitraux()) },
    fourreau: { hero: 'chevalier', name: 'Fourreau d’or', rarity: 'c', art: 'sword', pal: 'or', desc: 'Ta première Attaque de chaque combat inflige 8 dégâts directs de plus.', cardPlayed: (c, card) => { if (G.CARDS[card.id].type === 'atk' && !c.stats.fourreau && !c.over) { c.stats.fourreau = 1; c.pierce(8); } } },
    etrier: { hero: 'chevalier', name: 'Étrier d’argent', rarity: 'c', art: 'lance', pal: 'ciel', desc: 'Au premier tour de chaque combat, la pastille Technique de ta rosace est déjà allumée.', turnStart: (c) => c.turn === 1 && c.lightPrism('skl') },
    heaume: { hero: 'chevalier', name: 'Heaume fendu', rarity: 'u', art: 'crown', pal: 'nuit', desc: 'La première fois par combat que tes PV passent sous la moitié, gagne 3 Force.', hpLow: (c) => c.self('force', 3) },
    clouVerre: { hero: 'chevalier', name: 'Clou de verrier', rarity: 'u', art: 'shard', pal: 'saphir', desc: 'Chaque Éclat te donne autant d’Armure que tu en as déjà (au plus 10).', eclat: (c) => c.p.block > 0 && c.block(Math.min(10, c.p.block)) },
    fanal: { hero: 'chevalier', name: 'Fanal du guet', rarity: 'u', art: 'candle', pal: 'ambre', desc: 'Quand ta rosace s’éveille, gagne 5 Armure.', awake: (c) => c.block(5) },
    sceauGuet: { hero: 'chevalier', name: 'Sceau du guet', rarity: 'r', art: 'sun', pal: 'or', desc: 'Au premier tour de chaque combat, gagne 1 Encre par vitrail ravivé dans ta rosace (au plus 2).', turnStart: (c) => { const n = Math.min(2, G.Run.equippedVitraux().filter((v) => v.lvl).length); if (c.turn === 1 && n) c.gainInk(n); } },
    soufflet: { hero: SO, name: 'Soufflet de forge', rarity: 'c', art: 'flame', pal: 'rubis', desc: 'Ta première Attaque de chaque tour applique 1 Brûlure.', cardPlayed: (c, card) => G.CARDS[card.id].type === 'atk' && c.stats.atkTurn === 1 && !c.over && c.apply('brulure', 1) },
    chandelle: { hero: SO, name: 'Chandelle d’ambre', rarity: 'c', art: 'candle', pal: 'or', desc: 'Au début de chaque combat, ta rosace reçoit 1 Encre dormante.', combatStart: (c) => c.dormantAdd(1) },
    mecheSoufre: { hero: SO, name: 'Mèche de soufre', rarity: 'u', art: 'flame', pal: 'ambre', desc: 'Au début de chaque combat, applique 1 Brûlure à tous les ennemis par vitrail serti dans ta rosace.', combatStart: (c) => c.vitraux() && c.enemies.forEach((e) => c.apply('brulure', c.vitraux(), e)) },
    prismeCendre: { hero: SO, name: 'Prisme de cendre', rarity: 'u', art: 'shard', pal: 'amethyste', desc: 'Chaque Éclat double la Brûlure de l’ennemi visé (au plus +10).', eclat: (c) => c.e && c.e.hp > 0 && c.e.st.brulure > 0 && c.apply('brulure', Math.min(10, c.e.st.brulure), c.e) },
    encrierBraise: { hero: SO, name: 'Encrier de braise', rarity: 'u', art: 'flask', pal: 'ambre', desc: 'Quand ta rosace s’éveille, applique 2 Brûlure à tous les ennemis.', awake: (c) => c.alive().forEach((e) => c.apply('brulure', 2, e)) },
    lutrin: { hero: SO, name: 'Lutrin calciné', rarity: 'r', art: 'book', pal: 'nuit', desc: 'Toutes les 4 Techniques jouées dans un combat, gagne 1 Encre.', cardPlayed: (c, card) => { if (G.CARDS[card.id].type !== 'skl') return; c.stats.lutrin = (c.stats.lutrin || 0) + 1; if (c.stats.lutrin % 4 === 0) c.gainInk(1); } },
    oeilBraise: { hero: SO, name: 'Œil de braise', rarity: 'r', art: 'eye', pal: 'rubis', desc: 'Au début de chaque combat, chaque vitrail ravivé de ta rosace applique 3 Brûlure à tous les ennemis.', combatStart: (c) => { const n = G.Run.equippedVitraux().filter((v) => v.lvl).length; if (n) c.enemies.forEach((e) => c.apply('brulure', 3 * n, e)); } },
    garrot: { hero: SA, name: 'Garrot', rarity: 'c', art: 'hand', pal: 'os', desc: 'Après chaque combat, si tes PV sont sous la moitié, soigne 7 PV.', combatEnd: (run) => run.hp * 2 < run.maxHp && G.Run.heal(7) },
    lancette: { hero: SA, name: 'Lancette d’argent', rarity: 'c', art: 'drop', pal: 'ciel', desc: 'La première fois par combat que tu paies des PV, gagne 1 Encre.', paid: (c) => { if (!c.stats.lancette) { c.stats.lancette = 1; c.gainInk(1); } } },
    veinePlomb: { hero: SA, name: 'Veine de plomb', rarity: 'c', art: 'heart', pal: 'nuit', desc: 'Au début de chaque combat, si au moins deux vitraux sont sertis dans ta rosace, gagne 1 Force.', combatStart: (c) => c.vitraux() >= 2 && c.self('force', 1) },
    cilice: { hero: SA, name: 'Cilice', rarity: 'u', art: 'hand', pal: 'rubis', desc: 'Quand tu paies des PV, gagne 2 Armure.', paid: (c) => c.block(2) },
    coupeVeilles: { hero: SA, name: 'Coupe des veilles', rarity: 'u', art: 'chalice', pal: 'nuit', desc: 'Quand ta rosace s’éveille, soigne 4 PV.', awake: (c) => c.heal(4) },
    osselet: { hero: SA, name: 'Osselet du martyr', rarity: 'u', art: 'skull', pal: 'os', desc: 'Chaque Éclat te soigne de 2 PV et te fait piocher 1 carte.', eclat: (c) => { c.heal(2); c.draw(1); } },
    rosaceSang: { hero: SA, name: 'Rosace sanglante', rarity: 'r', art: 'rose', pal: 'rubis', desc: 'Ton premier Éclat de chaque combat te rend les PV payés pendant ce combat (au plus 10).', eclat: (c) => { if (!c.stats.rosaceSang && c.stats.paid > 0) { c.stats.rosaceSang = 1; c.heal(Math.min(10, c.stats.paid)); } } },
  };


  // ------------------------------------------------------------------ fioles (usage unique)
  const POTIONS = {
    larme: { name: 'Larme de sainte', pal: 'ciel', desc: 'Soigne 18 PV. Utilisable partout.', anywhere: true, use: (c) => (c ? c.heal(18) : G.Run.heal(18)) },
    feu: { name: 'Feu grégeois', pal: 'ambre', desc: 'Inflige 20 dégâts à l’ennemi.', use: (c) => c.pierce(20) },
    verre: { name: 'Verre fondu', pal: 'saphir', desc: 'Gagne 14 Armure.', use: (c) => c.block(14) },
    encre: { name: 'Encre de seiche', pal: 'nuit', desc: 'Gagne 2 Encre.', use: (c) => c.gainInk(2) },
    acide: { name: 'Acide de verrier', pal: 'emeraude', desc: 'Applique 5 Fêlure.', use: (c) => c.apply('fel', 5) },
    elixir: { name: 'Élixir du templier', pal: 'rubis', desc: 'Gagne 3 Force pour ce combat.', use: (c) => c.self('force', 3) },
    corbeau: { name: 'Encre de corbeau', pal: 'amethyste', desc: 'Pioche 3 cartes.', use: (c) => c.draw(3) },
    cendre: { name: 'Cendre grise', pal: 'os', desc: 'Applique 3 Faiblesse.', use: (c) => c.apply('faib', 3) },
    brume: { name: 'Brume d’argent', pal: 'ciel', desc: 'Gagne 8 Armure et pioche 1 carte.', use: (c) => { c.block(8); c.draw(1); } },
    soufre: { name: 'Soufre pur', pal: 'ambre', desc: 'Applique 6 Brûlure à l’ennemi.', use: (c) => c.apply('brulure', 6) },
    martyr: { name: 'Sang de martyr', pal: 'rubis', desc: 'Gagne 2 Force pour ce combat et 4 Épines ce tour.', use: (c) => { c.self('force', 2); c.self('epines', 4); } },
    sablier: { name: 'Sablier fêlé', pal: 'or', desc: 'Gagne 1 Encre et pioche 2 cartes.', use: (c) => { c.gainInk(1); c.draw(2); } },
  };

  G.POTIONS = POTIONS;

  // ------------------------------------------------------------------ vitraux sertis
  // Les pouvoirs ne sont plus des cartes : ce sont des vitraux que l'on sertit dans la rosace.
  // Chaque vitrail posé agit gratuitement au début de chaque combat. Deux niveaux : l'autel peut raviver le premier.
  // `st` : états gagnés au début du combat ; `fx` : effet additionnel du niveau (facultatif).
  const VIT = {};
  const addV = (id, o) => {
    if (VIT[id]) throw new Error('Vitrail déclaré deux fois : ' + id);
    o.id = id;
    VIT[id] = o;
  };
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
  // vitraux ajoutés en 2.9
  addV('etendard', { hero: 'chevalier', name: 'Étendard fendu', rarity: 'u', art: 'lance', pal: 'rubis', quote: 'Déchiré, il flotte encore.',
    lv: [{ desc: 'Ta première Attaque de chaque tour inflige 2 dégâts directs de plus.', st: { etendard: 2 } }, { desc: 'Ta première Attaque de chaque tour inflige 3 dégâts directs de plus.', st: { etendard: 3 } }] });
  addV('croisade', { hero: 'chevalier', name: 'Croisade', rarity: 'r', art: 'sun', pal: 'or', quote: 'Marcher en armure, c’est déjà frapper.',
    lv: [{ desc: 'À la fin du tour, inflige 1 dégât direct par tranche de 5 Armure.', st: { croisade: 5 } }, { desc: 'À la fin du tour, inflige 1 dégât direct par tranche de 3 Armure.', st: { croisade: 3 } }] });
  addV('cendres', { hero: SO, name: 'Cendres vives', rarity: 'u', art: 'skull', pal: 'ambre', quote: 'Ce qui tombe attise ce qui reste.',
    lv: [{ desc: 'Quand un ennemi tombe, applique 4 Brûlure aux autres.', st: { cendres: 4 } }, { desc: 'Quand un ennemi tombe, applique 7 Brûlure aux autres.', st: { cendres: 7 } }] });
  addV('lentille', { hero: SO, name: 'Lentille d’ambre', rarity: 'r', art: 'eye', pal: 'ambre', quote: 'Le soleil, rassemblé, devient incendie.',
    lv: [{ desc: 'Chaque tour, la première Brûlure que tu appliques en applique 1 de plus.', st: { lentille: 1, lentilleCap: 1 } }, { desc: 'Chaque tour, les deux premières Brûlures que tu appliques en appliquent 1 de plus.', st: { lentille: 1, lentilleCap: 2 } }] });
  addV('transfusion', { hero: SA, name: 'Transfusion', rarity: 'u', art: 'drop', pal: 'ciel', quote: 'Ce que la plaie rend, la peau le garde.',
    lv: [{ desc: 'Quand tu te soignes, gagne autant d’Armure que de PV rendus.', st: { transfusion: 1 } }, { desc: 'Quand tu te soignes, gagne le double de ces PV en Armure.', st: { transfusion: 2 } }] });
  addV('hemorragie', { hero: SA, name: 'Hémorragie', rarity: 'r', art: 'flask', pal: 'rubis', quote: 'Une plaie qui s’ouvre en ouvre une autre.',
    lv: [{ desc: 'Quand tu paies des PV, inflige 1 dégât direct par tranche de 3 PV payés.', st: { hemorragie: 3 } }, { desc: 'Quand tu paies des PV, inflige 1 dégât direct par tranche de 2 PV payés.', st: { hemorragie: 2 } }] });
  G.VITRAUX = VIT;
  // les anciennes cartes-pouvoirs restent connues (anciennes sauvegardes) mais ne sont plus proposées
  for (const id in VIT) if (CARDS[id]) CARDS[id].legacy = true;

  G.RELICS = RELICS;
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
