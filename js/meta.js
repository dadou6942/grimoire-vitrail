/* Grimoire de Vitrail — progression entre les parties :
 * pactes, expérience et arbres de compétences, succès (et leurs déblocages),
 * collection (découvertes), statistiques et historique des parties. */
(function (G) {
  'use strict';
  const { T, L } = G;

  const R = G.Run;
  const M = {};
  G.Meta = M;

  // ================================================================== pactes
  // Choisis avant la partie : un malus pour toute l'ascension, contre un bonus d'expérience.
  const PACTS = {
    fer: { name: T('Pacte de fer'), desc: T('Tous les ennemis commencent avec 1 Force.'), xp: 0.2, enemySpawn: (c, e) => (e.st.force = (e.st.force || 0) + 1) },
    misere: { name: T('Pacte de misère'), desc: T('Tu gagnes moitié moins d’or.'), xp: 0.15, goldMul: -0.5 },
    sang: { name: T('Pacte du sang'), desc: T('Tes PV maximum sont réduits d’un quart.'), xp: 0.2, runStart: (run) => { run.maxHp = Math.round(run.maxHp * 0.75); run.hp = run.maxHp; } },
    doute: { name: T('Pacte du doute'), desc: T('Ton paquet commence avec 2 Doutes.'), xp: 0.15, runStart: (run) => R.addCard('doute', false, 2) },
    hate: { name: T('Pacte de hâte'), desc: T('Tu pioches 4 cartes par tour au lieu de 5.'), xp: 0.25, drawMod: -1 },
    cierges: { name: T('Pacte des cierges éteints'), desc: T('Les autels ne soignent plus.'), xp: 0.2, noAltarHeal: true },
    brume: { name: T('Pacte de la brume'), desc: T('Les intentions des élites et des gardiens sont cachées.'), xp: 0.2, combatStart: (c) => { if (c.enemies.some((e) => e.def.elite || e.def.boss)) c.hidden = true; } },
    nuee: { name: T('Pacte de la nuée'), desc: T('Les combats ordinaires opposent toujours une meute.'), xp: 0.15, packAlways: true, lock: 'victoire' },
    verre: { name: T('Pacte de verre'), desc: T('Tu commences sans relique de départ.'), xp: 0.25, lock: 'pacte1', runStart: (run) => { run.relics = []; } },
  };
  G.PACTS = PACTS;
  M.pactAvailable = (id) => !PACTS[id].lock || !!(R.meta.ach && R.meta.ach[PACTS[id].lock]);
  M.pactXp = (ids) => (ids || []).reduce((s, id) => s + (PACTS[id] ? PACTS[id].xp : 0), 0);

  // ================================================================== mutateurs
  // Une seule règle étrange par ascension, choisie avant la partie : ni purement bonus ni purement malus.
  // Réussir une ascension avec un mutateur est un défi (coché dans la liste).
  const MUTATORS = {
    verreFin: { name: T('Verre fin'), desc: T('PV maximum −25 %, mais tu commences chaque combat avec 2 Force.'), xp: 0.25, lock: 'victoire', runStart: (run) => { run.maxHp = Math.round(run.maxHp * 0.75); run.hp = run.maxHp; }, combatStart: (c) => c.self('force', 2) },
    mainMaitre: { name: T('Main de maître'), desc: T('+1 Encre par tour, mais tu pioches 4 cartes au lieu de 5.'), xp: 0.2, lock: 'victoire', energy: 1, drawMod: -1 },
    banquier: { name: T('Banquier'), desc: T('+60 % d’or, mais une carte de moins à choisir après un combat.'), xp: 0.1, lock: 'victoire', goldMul: 0.6, rewardChoices: -1 },
    armeeVerre: { name: T('Armée de verre'), desc: T('Les ennemis ont 20 % de PV en moins, mais commencent avec 2 Force.'), xp: 0.2, lock: 'victoire', enemySpawn: (c, e) => { e.maxHp = Math.max(6, Math.round(e.maxHp * 0.8)); e.hp = e.maxHp; e.st.force = (e.st.force || 0) + 2; } },
    epure: { name: T('Paquet épuré'), desc: T('Tu commences avec 4 cartes de moins (2 attaques, 2 défenses) : un paquet plus vif, mais sans filet.'), xp: 0.15, lock: 'palier3', runStart: (run) => { for (const c of run.deck.slice(0, 2).concat(run.deck.slice(5, 7))) R.removeCard(c.uid); } },
    veillee: { name: T('Veillée sanglante'), desc: T('Au début de ton tour, tu perds 2 PV (si tu en as plus de 4) et gagnes 1 Encre.'), xp: 0.2, lock: 'palier3', turnStart: (c) => { if (c.p.hp > 4) { c.payHp(2); c.gainInk(1); } } },
    collectionneur: { name: T('Collectionneur'), desc: T('Tu commences avec 2 reliques de plus, mais sans fiole et avec 20 % de PV en moins.'), xp: 0.2, lock: 'sansfin', runStart: (run) => { run.maxHp = Math.round(run.maxHp * 0.8); run.hp = run.maxHp; run.potions = []; for (let i = 0; i < 2; i++) { const id = R.randomRelic(); if (id) R.gainRelic(id); } } },
    sablier: { name: T('Sablier pressé'), desc: T('À partir du 6e tour d’un combat, les ennemis gagnent 1 Force à chaque tour.'), xp: 0.25, lock: 'sansfin', turnStart: (c) => { if (c.turn >= 6) for (const e of c.alive()) e.st.force = (e.st.force || 0) + 1; } },
  };
  G.MUTATORS = MUTATORS;
  M.mutAvailable = (id) => !!MUTATORS[id] && (!MUTATORS[id].lock || !!(R.meta.ach && R.meta.ach[MUTATORS[id].lock]));
  /** Une page du journal du verrier est-elle remplie ? */
  M.journalOpen = function (e) {
    const w = e.when;
    const s = M.stats();
    const seen = R.meta.seen || {};
    switch (w.k) {
      case 'start': return true;
      case 'hero': return !!(s.heroes[w.id] && s.heroes[w.id].runs);
      case 'runs': return (s.runs || 0) >= w.n;
      case 'act': return (R.meta.best || 0) >= w.n;
      case 'foe': return !!(seen.e && seen.e[w.id]);
      case 'wins': return (R.meta.wins || 0) >= w.n;
      case 'cycle': return (s.bestCycle || 0) >= w.n;
      case 'ach': return M.hasAch(w.id);
      default: return false;
    }
  };
  /** Gardiens déjà vaincus (la Verrière des gardiens). */
  M.guardiansBeaten = () => Object.keys(G.ENEMIES).filter((id) => G.ENEMIES[id].boss && (M.stats().enemies[id] || 0) > 0);
  /** Une voie alternative se débloque par une victoire avec le héros. */
  M.buildAvailable = (hero) => !!(R.meta.winsBy && R.meta.winsBy[hero] > 0);
  M.mutXp = (id) => (MUTATORS[id] ? MUTATORS[id].xp : 0);

  // ================================================================== arbres de compétences
  // 3 branches de 4 nœuds par héros ; on débloque les nœuds dans l'ordre de la branche.
  // Depuis l'audit (6.1), l'arbre donne surtout des choix (prep : une carte au choix au départ,
  // reliques d'élite au choix, récompenses plus larges) et de petits bonus : l'arbre complet
  // ajoute de 8 à 13 points de victoire au bot (palier 0, second audit 6.1 ; la CI échoue au-delà de 18), contre plus de 60 auparavant.
  // Il est sans effet dans la Verrière du jour. Mesure : node tools/skills.js.
  const N = {};
  const node = (id, name, desc, fx) => (N[id] = Object.assign({ id, name, desc }, fx));
  // « Préparatifs » : au départ, remplacer une carte de base du paquet par une carte du héros au choix parmi 3
  const TYPE_NAME = { atk: T('une Attaque commune'), skl: T('une Technique commune'), pow: T('un Pouvoir commun') };
  const basic = (h, type) => G.HEROES[h].deck.find((id) => G.CARDS[id].type === type && G.CARDS[id].rarity === 'start');
  const prep = (h, type) => {
    const id = basic(h, type);
    return L`Au départ de chaque ascension, tu peux remplacer ${G.cardRef(id, 'un')} par ${TYPE_NAME[type]} ${G.HEROES[h].of} au choix parmi 3.`;
  };
  const prepFx = (type) => ({ prep: type, swap: true });
  // options sans puissance brute : plus de choix, pas plus de force
  const opt = {
    vitraux: (id, name) => node(id, name, T('Les vitraux qui te sont offerts se choisissent parmi 3 au lieu de 2.'), { vitrailChoices: 1 }),
    cartes: (id, name) => node(id, name, T('Les récompenses proposent 1 carte de plus.'), { rewardChoices: 1 }),
    retrait: (id, name) => node(id, name, T('Chez le marchand, effacer une carte coûte 25 or de moins.'), { runStart: (run) => (run.removeCost = Math.max(25, run.removeCost - 25)) }),
    etal: (id, name) => node(id, name, T('Le marchand vend 1 carte de plus (peu commune).'), { shopCards: 1 }),
    relance: (id, name) => node(id, name, T('Une fois par acte, tu peux relancer les cartes proposées après un combat.'), { rerolls: 1 }),
    gardien: (id, name) => node(id, name, T('Les gardiens te laissent choisir leur relique parmi 4 au lieu de 3.'), { bossChoices: 1 }),
  };
  // branche commune : le pèlerin (ressources et choix)
  const pilgrim = (h) => [
    node(h + '_c1', T('Bourse de pèlerin'), T('Commence chaque ascension avec 30 or de plus.'), { runStart: (run) => (run.gold += 30) }),
    node(h + '_c2', T('Herboriste'), T('Commence chaque ascension avec une fiole de plus.'), { runStart: () => R.addPotion() }),
    node(h + '_c3', T('Prière fervente'), T('Les autels soignent 5 PV de plus.'), { altarHeal: 5 }),
    node(h + '_c4', T('Reliquaire de voyage'), T('Les élites te laissent choisir leur relique parmi 2.'), { eliteChoice: 1 }),
  ];
  const TREES = {
    chevalier: [
      { name: T('Rempart'), nodes: [
        node('ch_a1', T('Écu renforcé'), T('Gagne 2 Armure au début des combats d’élite et de gardien.'), { combatStart: (c) => c.enemies.some((e) => G.ENEMIES[e.id] && (G.ENEMIES[e.id].elite || G.ENEMIES[e.id].boss)) && c.block(2) }),
        opt.gardien('ch_a2', T('Armurerie')), // second audit 6.1 : une Technique au choix au départ pesait +12 points
        node('ch_a3', T('Cuir épais'), T('+3 PV maximum.'), { runStart: (run) => { run.maxHp += 3; run.hp += 3; } }),
        opt.vitraux('ch_a4', T('Héraldique')),
      ] },
      { name: T('Lame'), nodes: [
        opt.relance('ch_b1', T('Œil du tacticien')),
        opt.etal('ch_b2', T('Armurier ami')),
        opt.cartes('ch_b3', T('Maître d’armes')),
        opt.retrait('ch_b4', T('Grattoir d’écuyer')),
      ] },
      { name: T('Pèlerin'), nodes: pilgrim('ch') },
    ],
    sorciere: [
      { name: T('Cendre'), nodes: [
        opt.gardien('so_a1', T('Butin des cendres')), // second audit 6.1 : 1 Brûlure à tous en début de combat pesait +9 points
        opt.etal('so_a2', T('Libraire')),
        opt.relance('so_a3', T('Seconde lecture')),
        opt.vitraux('so_a4', T('Vitraux de cendre')),
      ] },
      { name: T('Verbe'), nodes: [
        node('so_b1', T('Mémoire vive'), T('Pioche 1 carte de plus au premier tour.'), { turnStart: (c) => c.turn === 1 && c.draw(1) }),
        node('so_b2', T('Grimoire du verbe'), prep('sorciere', 'skl'), prepFx('skl')),
        opt.cartes('so_b3', T('Réminiscence')),
        opt.retrait('so_b4', T('Copiste')),
      ] },
      { name: T('Pèlerine'), nodes: pilgrim('so') },
    ],
    saigneur: [
      { name: T('Sang'), nodes: [
        node('sa_a1', T('Veines larges'), T('+3 PV maximum.'), { runStart: (run) => { run.maxHp += 3; run.hp += 3; } }),
        node('sa_a2', T('Rite du calice'), prep('saigneur', 'skl'), prepFx('skl')),
        node('sa_a3', T('Vampire'), T('Quand un ennemi tombe, soigne 1 PV.'), { enemyKilled: (c) => c.heal(1) }),
        opt.vitraux('sa_a4', T('Vitrail de sang')),
      ] },
      { name: T('Fureur'), nodes: [
        node('sa_b1', T('Cicatrisation'), T('Soigne 1 PV après chaque combat.'), { combatEnd: () => R.heal(1) }),
        opt.etal('sa_b2', T('Marché noir')),
        opt.cartes('sa_b3', T('Goût du sang')),
        opt.retrait('sa_b4', T('Prix du sang')),
      ] },
      { name: T('Pèlerin'), nodes: pilgrim('sa') },
    ],
  };
  G.TREES = TREES;
  G.SKILL_NODES = N;

  // ================================================================== expérience
  M.MAX_LEVEL = 15;
  M.need = (level) => 60 + level * 40; // expérience pour passer au niveau suivant
  M.hero = function (h) {
    const all = (R.meta.heroes = R.meta.heroes || {});
    all[h] = all[h] || { xp: 0, alloc: [] };
    return all[h];
  };
  M.levelOf = function (xp) {
    let lvl = 0;
    let rest = xp;
    while (lvl < M.MAX_LEVEL && rest >= M.need(lvl)) {
      rest -= M.need(lvl);
      lvl++;
    }
    return { level: lvl, into: rest, next: lvl < M.MAX_LEVEL ? M.need(lvl) : 0 };
  };
  M.points = (h) => M.levelOf(M.hero(h).xp).level - M.hero(h).alloc.length;
  /** Un point ET une compétence à apprendre (audit 6.2) : un arbre complet n'allume plus de pastille. */
  M.spendable = (h) => M.points(h) > 0 && TREES[h].some((br) => br.nodes.some((n) => M.canLearn(h, n.id)));
  M.canLearn = function (h, id) {
    const st = M.hero(h);
    if (st.alloc.includes(id) || M.points(h) <= 0) return false;
    for (const br of TREES[h]) {
      const i = br.nodes.findIndex((n) => n.id === id);
      if (i >= 0) return i === 0 || st.alloc.includes(br.nodes[i - 1].id);
    }
    return false;
  };
  M.learn = function (h, id) {
    if (!M.canLearn(h, id)) return false;
    M.hero(h).alloc.push(id);
    R.saveMeta();
    return true;
  };
  M.resetTree = function (h) {
    M.hero(h).alloc = [];
    R.saveMeta();
  };
  /** Expérience gagnée par une partie. */
  M.runXp = function (run, won) {
    const s = run.stats;
    const base = (run.floor || 0) * 8 + (s.kills || 0) * 4 + (s.elites || 0) * 12 + (s.bosses || 0) * 35 + (won ? 80 : 0);
    const mul = 1 + M.pactXp(run.pacts) + M.mutXp(run.mut) + (run.palier || 0) * 0.1 + (run.cycle || 0) * 0.1;
    return Math.round(base * mul);
  };

  // ================================================================== pistes de déblocage (audit 6.3)
  // Chaque niveau d'un héros ouvre des cartes, des reliques et des vitraux de sa réserve : la progression
  // apporte des options plutôt que de la puissance brute. Tout se lit dans l'expérience : rien à migrer,
  // et un héros déjà avancé trouve sa piste ouverte d'emblée.
  const TRACK_SPEC = {
    chevalier: [
      [1, 'card:ferContreFer', 'relic:gorgerin'], [2, 'card:paradeParfaite', 'vitrail:banniere'], [3, 'card:contreCoup', 'relic:fourreau'],
      [4, 'card:coupEcu', 'relic:etrier'], [5, 'card:execution', 'card:assaut'], [6, 'relic:heaume', 'card:ecuSerti'],
      [7, 'card:sermentLumiere'], [8, 'relic:clouVerre'], [9, 'card:lancePrisme'], [10, 'vitrail:croisade'], [11, 'card:voeuVerre'],
      [12, 'relic:fanal'], [13, 'card:lumiereTranchante'], [14, 'relic:sceauGuet'], [15, 'card:rosaceGuerre'],
    ],
    sorciere: [
      [1, 'card:plumeFeu', 'relic:soufflet'], [2, 'card:attiser', 'vitrail:lentille'], [3, 'card:litanie', 'relic:chandelle'],
      [4, 'card:evocation', 'relic:mecheSoufre'], [5, 'card:goutteCire', 'card:versetVif'], [6, 'relic:prismeCendre', 'card:cendreSertie'],
      [7, 'card:encreFeu'], [8, 'relic:encrierBraise'], [9, 'card:prismeArdent'], [10, 'vitrail:echoInterdit'], [11, 'card:echoVerre'],
      [12, 'relic:lutrin'], [13, 'card:constellation'], [14, 'relic:oeilBraise'], [15, 'card:grimoireOuvert'],
    ],
    saigneur: [
      [1, 'card:fouetSang', 'relic:garrot'], [2, 'card:communion', 'vitrail:hemorragie'], [3, 'card:lameEcarlate', 'relic:lancette'],
      [4, 'card:cicatrices', 'relic:cilice'], [5, 'card:crocVitrail', 'card:sacreEcarlate'], [6, 'relic:veinePlomb', 'card:suturePlomb'],
      [7, 'card:calicePrisme'], [8, 'relic:coupeVeilles'], [9, 'card:veineSertie'], [10, 'vitrail:transe'], [11, 'card:offrande'],
      [12, 'relic:osselet'], [13, 'card:furieVerre'], [14, 'relic:rosaceSang'], [15, 'card:vitrailSang'],
    ],
  };
  const TRACKS = {};
  const TRACK_OF = {};
  for (const h in TRACK_SPEC) {
    TRACKS[h] = [];
    for (const [lv, ...items] of TRACK_SPEC[h]) {
      for (const it of items) {
        const [kind, id] = it.split(':');
        TRACKS[h].push({ lv, kind, id });
        TRACK_OF[it] = { hero: h, lv };
      }
    }
  }
  G.TRACKS = TRACKS;
  M.defOf = (kind, id) => (kind === 'card' ? G.CARDS[id] : kind === 'relic' ? G.RELICS[id] : G.VITRAUX[id]);
  M.trackOf = (kind, id) => TRACK_OF[kind + ':' + id] || null;
  M.heroLevel = (h) => M.levelOf(M.hero(h).xp).level;
  /** Niveau atteint sur la piste ? (M.noTrack : les outils d'équilibrage jouent en vétéran, toute la réserve ouverte.) */
  M.trackOpen = (h, lv) => !!M.noTrack || M.heroLevel(h) >= lv;
  /** Contenu scellé : succès pas encore obtenu, ou niveau du héros pas encore atteint.
   * La Verrière du jour ouvre tout : même graine, même réserve pour tout le monde. */
  M.lockedItem = function (kind, id) {
    if (R.run && R.run.daily) return false;
    const def = M.defOf(kind, id);
    if (def && def.lock && !M.hasAch(def.lock)) return true;
    const t = TRACK_OF[kind + ':' + id];
    return !!t && !M.trackOpen(t.hero, t.lv);
  };
  /** Ce que la piste du héros ouvre entre deux niveaux (écran de fin). */
  M.trackBetween = (h, from, to) => (TRACKS[h] || []).filter((x) => x.lv > from && x.lv <= to);
  /** Prochain palier de la piste : { lv, items } ou null quand tout est ouvert. */
  M.trackNext = function (h) {
    const lv = M.heroLevel(h);
    const nx = (TRACKS[h] || []).find((x) => x.lv > lv);
    return nx ? { lv: nx.lv, items: TRACKS[h].filter((x) => x.lv === nx.lv) } : null;
  };
  M.trackCount = (h) => ({ open: (TRACKS[h] || []).filter((x) => M.trackOpen(h, x.lv)).length, total: (TRACKS[h] || []).length });
  M.kindName = (k) => ({ card: T('Carte'), relic: T('Relique'), vitrail: T('Vitrail') })[k];
  /** « une carte et une relique » : ce qu'un niveau ouvre, sans le dévoiler. */
  M.kindsText = function (items) {
    const n = (k) => items.filter((x) => x.kind === k).length;
    const parts = [];
    if (n('card')) parts.push(n('card') > 1 ? L`${n('card')} cartes` : T('une carte'));
    if (n('relic')) parts.push(n('relic') > 1 ? L`${n('relic')} reliques` : T('une relique'));
    if (n('vitrail')) parts.push(n('vitrail') > 1 ? L`${n('vitrail')} vitraux` : T('un vitrail'));
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + T(' et ') + parts[parts.length - 1] : parts[0] || '';
  };

  // ================================================================== succès
  // check(e) reçoit un événement { k: 'combat' | 'run' | 'tick', ... } ; unlock = contenu débloqué.
  const ACH = [
    { id: 'premier', name: T('Premier sang'), desc: T('Remporter un combat.'), check: (e) => e.k === 'combat' },
    { id: 'gardien', name: T('Briseur de gardien'), desc: T('Vaincre un gardien.'), check: (e) => e.k === 'combat' && e.type === 'boss', unlock: { relic: 'vitrailSaint' } },
    { id: 'victoire', name: T('La rosace est sauve'), desc: T('Remporter une ascension.'), check: (e) => e.k === 'run' && e.won, unlock: { pact: 'nuee' } },
    { id: 'pacte1', name: T('Signé à l’encre'), desc: T('Remporter une ascension avec au moins un pacte.'), check: (e) => e.k === 'run' && e.won && (e.run.pacts || []).length >= 1, unlock: { pact: 'verre' } },
    { id: 'pactes3', name: T('Trois fois parjure'), desc: T('Remporter une ascension avec trois pactes.'), check: (e) => e.k === 'run' && e.won && (e.run.pacts || []).length >= 3 },
    { id: 'meute', name: T('Dresseur de meutes'), desc: T('Vaincre une meute de trois ennemis.'), check: (e) => e.k === 'combat' && e.type === 'combat' && e.c.enemies.length >= 3, unlock: { card: 'tourbillon' } },
    { id: 'escorte', name: T('Sans témoin'), desc: T('Vaincre une élite et toute son escorte.'), check: (e) => e.k === 'combat' && e.type === 'elite' && e.c.enemies.length >= 2, unlock: { card: 'nova' } },
    { id: 'rempart50', name: T('Cathédrale vivante'), desc: T('Avoir 50 Armure en même temps.'), check: (e) => e.k === 'combat' && e.c.stats.maxBlock >= 50, unlock: { card: 'forteresse' } },
    { id: 'pyromane', name: T('Pyromane'), desc: T('Infliger 40 dégâts de Brûlure en un seul combat.'), check: (e) => e.k === 'combat' && e.c.stats.burn >= 40, unlock: { card: 'immolation' } },
    { id: 'hemophile', name: T('Hémophile'), desc: T('Payer 25 PV en un seul combat.'), check: (e) => e.k === 'combat' && e.c.stats.paid >= 25, unlock: { card: 'pluieSang' } },
    { id: 'intouchable', name: T('Intouchable'), desc: T('Vaincre un gardien sans perdre de PV pendant le combat.'), check: (e) => e.k === 'combat' && e.type === 'boss' && e.c.stats.hpLost === 0, unlock: { relic: 'aureole' } },
    { id: 'eclair', name: T('Éclair'), desc: T('Remporter un combat dès le premier tour.'), check: (e) => e.k === 'combat' && e.c.turn === 1 },
    { id: 'cent', name: T('Moissonneur'), desc: T('Vaincre 100 ennemis au total.'), check: () => (R.meta.stats.kills || 0) >= 100, unlock: { card: 'festin' } },
    { id: 'trio', name: T('Trinité'), desc: T('Remporter une ascension avec chacun des trois héros.'), check: () => ['chevalier', 'sorciere', 'saigneur'].every((h) => R.meta.stats.heroes[h] && R.meta.stats.heroes[h].wins > 0), unlock: { relic: 'trinite' } },
    { id: 'palier3', name: T('Ascension sévère'), desc: T('Remporter une ascension au palier 3 ou plus.'), check: (e) => e.k === 'run' && e.won && (e.run.palier || 0) >= 3 },
    { id: 'sansfin', name: T('La boucle est bouclée'), desc: T('Franchir le dernier gardien et poursuivre l’ascension sans fin.'), check: () => !!(R.run && R.run.cycle >= 1) },
    { id: 'sansfin3', name: T('Marée de verre'), desc: T('Atteindre la troisième boucle de l’ascension sans fin.'), check: () => !!(R.run && R.run.cycle >= 3) },
    { id: 'vraiefin', name: T('Le Verrier premier'), desc: T('Vaincre le gardien caché derrière la rosace complète.'), check: (e) => e.k === 'run' && !!e.run.trueEnd, unlock: { relic: 'cannePremiere' } },
    { id: 'verriere', name: T('La Verrière complète'), desc: T('Vaincre chacun des dix gardiens, le gardien caché compris.'), check: () => Object.keys(G.ENEMIES).filter((id) => G.ENEMIES[id].boss).every((id) => (R.meta.stats.enemies[id] || 0) > 0) },
    { id: 'mut3', name: T('Maître des règles'), desc: T('Remporter une ascension avec trois mutateurs différents.'), check: () => Object.keys(R.meta.stats.mutWins || {}).length >= 3 },
    { id: 'riche', name: T('Trésorier'), desc: T('Posséder 300 or en même temps.'), check: () => R.run && R.run.gold >= 300 },
    { id: 'alchimiste', name: T('Alchimiste'), desc: T('Boire 10 fioles au total.'), check: () => (R.meta.stats.potions || 0) >= 10 },
    { id: 'verrier', name: T('Maître verrier'), desc: T('Transformer 5 cartes au total.'), check: () => (R.meta.stats.ench || 0) >= 5 },
    { id: 'niveau5', name: T('Vétéran'), desc: T('Monter un héros au niveau 5.'), check: () => Object.values(R.meta.heroes || {}).some((h) => M.levelOf(h.xp).level >= 5) },
  ];
  G.ACH = ACH;
  M.hasAch = (id) => !!(R.meta.ach && R.meta.ach[id]);
  M.unlockText = function (u) {
    if (!u) return '';
    if (u.card) return L`Débloque la carte « ${G.CARDS[u.card].name} »`;
    if (u.relic) return L`Débloque la relique « ${G.RELICS[u.relic].name} »`;
    if (u.pact) return L`Débloque le « ${PACTS[u.pact].name} »`;
    return '';
  };
  /** Vérifie les succès après un événement ; renvoie ceux qui viennent d'être obtenus. */
  M.check = function (ev) {
    R.meta.ach = R.meta.ach || {};
    const got = [];
    for (const a of ACH) {
      if (R.meta.ach[a.id]) continue;
      let ok = false;
      try {
        ok = a.check(ev || { k: 'tick' });
      } catch {
        ok = false;
      }
      if (ok) {
        R.meta.ach[a.id] = Date.now();
        got.push(a);
      }
    }
    if (got.length) {
      R.saveMeta();
      if (G.Platform) for (const a of got) G.Platform.achievement(a.id); // succès Steam (audit 10.2)
      if (G.UI && G.UI.onAchievements) G.UI.onAchievements(got);
    }
    return got;
  };
  /** Contenu verrouillé par un succès non obtenu ? */
  M.locked = (lock) => !!lock && !M.hasAch(lock);

  // ================================================================== collection
  M.see = function (kind, id) {
    const seen = (R.meta.seen = R.meta.seen || { c: {}, r: {}, e: {}, p: {}, v: {} });
    seen[kind] = seen[kind] || {};
    if (!id || seen[kind][id]) return;
    seen[kind][id] = 1;
    M.dirty = true;
  };
  M.seeAll = (kind, ids) => (ids || []).forEach((id) => M.see(kind, id));
  M.flush = function () {
    if (M.dirty) {
      M.dirty = false;
      R.saveMeta();
    }
  };
  M.collection = function () {
    const seen = R.meta.seen || { c: {}, r: {}, e: {}, p: {}, v: {} };
    const cards = Object.keys(G.CARDS).filter((id) => G.CARDS[id].hero && !G.CARDS[id].legacy);
    const vitraux = Object.keys(G.VITRAUX);
    const relics = Object.keys(G.RELICS);
    const enemies = Object.keys(G.ENEMIES);
    const pots = Object.keys(G.POTIONS);
    const count = (ids, k) => ids.filter((id) => seen[k] && seen[k][id]).length;
    const total = cards.length + relics.length + enemies.length + pots.length + vitraux.length;
    const found = count(cards, 'c') + count(relics, 'r') + count(enemies, 'e') + count(pots, 'p') + count(vitraux, 'v');
    return { cards, relics, enemies, pots, vitraux, seen, total, found, pct: Math.round((found / total) * 100) };
  };

  // ================================================================== statistiques
  M.stats = function () {
    const s = (R.meta.stats = R.meta.stats || {});
    const d = { runs: 0, wins: 0, time: 0, streak: 0, bestStreak: 0, bestPalier: -1, bestCycle: 0, mutWins: {}, kills: 0, elites: 0, guardians: 0, potions: 0, ench: 0, cards: {}, enemies: {}, killers: {}, heroes: {}, history: [] };
    for (const k in d) if (s[k] === undefined) s[k] = d[k];
    return s;
  };
  /** Un combat gagné : ennemis vaincus, cartes jouées, succès. */
  M.recordCombat = function (c, type) {
    const s = M.stats();
    for (const e of c.enemies) {
      if (e.away && e.spawnedBy) continue; // éclats ressoudés : pas vaincus
      s.enemies[e.id] = (s.enemies[e.id] || 0) + 1;
      s.kills++;
    }
    if (type === 'elite') s.elites++;
    if (type === 'boss') s.guardians++;
    for (const id in c.stats.cards) s.cards[id] = (s.cards[id] || 0) + c.stats.cards[id];
    R.saveMeta();
    M.check({ k: 'combat', c, type });
  };
  /** Fin d'une ascension : historique, séries, expérience. Renvoie le détail de l'expérience. */
  M.recordRun = function (run, won, killer) {
    const s = M.stats();
    s.runs++;
    if (won) {
      s.wins++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.bestPalier = Math.max(s.bestPalier, run.palier || 0);
      s.bestCycle = Math.max(s.bestCycle || 0, run.cycle || 0);
      if (run.mut && MUTATORS[run.mut]) {
        s.mutWins = s.mutWins || {};
        s.mutWins[run.mut] = (s.mutWins[run.mut] || 0) + 1;
      }
    } else s.streak = 0;
    if (killer) s.killers[killer] = (s.killers[killer] || 0) + 1;
    s.time += run.stats.time || 0;
    const hs = (s.heroes[run.hero] = s.heroes[run.hero] || { runs: 0, wins: 0, bestAct: 0 });
    hs.runs++;
    if (won) hs.wins++;
    hs.bestAct = Math.max(hs.bestAct, won ? 4 : run.act);
    // expérience et niveaux
    const st = M.hero(run.hero);
    const before = M.levelOf(st.xp).level;
    const xp = M.runXp(run, won);
    st.xp += xp;
    const after = M.levelOf(st.xp).level;
    s.history.unshift({
      date: Date.now(), hero: run.hero, palier: run.palier || 0, pacts: run.pacts || [], mut: run.mut || null, act: run.act, cycle: run.cycle || 0, floor: run.floor,
      won, killer: killer || null, xp, kills: run.stats.kills || 0, time: run.stats.time || 0,
    });
    s.history = s.history.slice(0, 20);
    R.saveMeta();
    M.check({ k: 'run', run, won });
    return { xp, before, after };
  };

  /** Fusion des progressions (synchronisation entre appareils). */
  M.merge = function (a, b) {
    if (!b) return a;
    const out = a;
    out.ach = Object.assign({}, b.ach || {}, a.ach || {});
    const seenA = a.seen || {};
    const seenB = b.seen || {};
    out.seen = {};
    for (const k of ['c', 'r', 'e', 'p', 'v']) out.seen[k] = Object.assign({}, seenB[k] || {}, seenA[k] || {});
    // héros : on garde le plus d'expérience ; les compétences de la version la plus récente
    out.heroes = Object.assign({}, a.heroes || {});
    const newer = (b.updatedAt || 0) > (a.updatedAt || 0);
    for (const h in b.heroes || {}) {
      const x = out.heroes[h] || { xp: 0, alloc: [] };
      const y = b.heroes[h];
      out.heroes[h] = { xp: Math.max(x.xp || 0, y.xp || 0), alloc: newer ? (y.alloc || []).slice() : (x.alloc || []).slice() };
    }
    // statistiques : maximum de chaque compteur, historique fusionné
    const sa = a.stats || {};
    const sb = b.stats || {};
    const st = Object.assign({}, sa);
    for (const k of ['runs', 'wins', 'time', 'bestStreak', 'bestPalier', 'kills', 'elites', 'guardians', 'potions', 'ench', 'bestCycle']) st[k] = Math.max(sa[k] || 0, sb[k] || 0);
    st.streak = newer ? sb.streak || 0 : sa.streak || 0;
    for (const k of ['cards', 'enemies', 'killers', 'mutWins']) {
      st[k] = Object.assign({}, sa[k] || {});
      for (const id in sb[k] || {}) st[k][id] = Math.max(st[k][id] || 0, sb[k][id]);
    }
    st.heroes = Object.assign({}, sa.heroes || {});
    for (const h in sb.heroes || {}) {
      const x = st.heroes[h] || { runs: 0, wins: 0, bestAct: 0 };
      const y = sb.heroes[h];
      st.heroes[h] = { runs: Math.max(x.runs, y.runs), wins: Math.max(x.wins, y.wins), bestAct: Math.max(x.bestAct, y.bestAct) };
    }
    const hist = (sa.history || []).concat(sb.history || []);
    const uniq = {};
    st.history = hist.filter((r) => (uniq[r.date] ? false : (uniq[r.date] = true))).sort((x, y) => y.date - x.date).slice(0, 20);
    out.stats = st;
    // Verrière du jour : on garde le jour le plus récent
    const da = a.daily || null;
    const db = b.daily || null;
    if (db && (!da || ((db.last && db.last.key) || '') > ((da.last && da.last.key) || ''))) out.daily = db;
    return out;
  };
  // ================================================================== nettoyage des données venues d'ailleurs
  /**
   * Un code de transfert ou une sauvegarde en ligne vient de l'extérieur : on n'en garde que ce que le jeu
   * connaît (identifiants existants, nombres bornés). Rien de ce qui est affiché ne peut ainsi contenir de HTML.
   */
  M.sanitize = function (m) {
    const num = (v, hi) => {
      v = Math.floor(Number(v));
      return Number.isFinite(v) ? Math.min(hi || 1e9, Math.max(0, v)) : 0;
    };
    const known = { c: G.CARDS, r: G.RELICS, e: G.ENEMIES, p: G.POTIONS, v: G.VITRAUX };
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const counters = (src, table, hi) => {
      const out = {};
      const o = obj(src);
      for (const id of Object.keys(o)) if (Object.prototype.hasOwnProperty.call(table, id)) out[id] = num(o[id], hi);
      return out;
    };
    for (const k of ['wins', 'runs', 'best', 'guardians', 'updatedAt']) m[k] = num(m[k], 1e15);
    m.palier = counters(m.palier, G.HEROES);
    m.winsBy = counters(m.winsBy, G.HEROES);
    const ach = counters(m.ach, Object.fromEntries(ACH.map((a) => [a.id, 1])), 1e15);
    m.ach = ach;
    const seen = obj(m.seen);
    m.seen = {};
    for (const k in known) {
      m.seen[k] = {};
      const o = obj(seen[k]);
      for (const id of Object.keys(o)) if (Object.prototype.hasOwnProperty.call(known[k], id)) m.seen[k][id] = 1;
    }
    const heroes = obj(m.heroes);
    m.heroes = {};
    for (const h of Object.keys(G.HEROES)) {
      if (!heroes[h]) continue;
      const ids = new Set(G.TREES[h].flatMap((br) => br.nodes.map((n) => n.id)));
      const alloc = Array.isArray(heroes[h].alloc) ? heroes[h].alloc.filter((id, i, a) => typeof id === 'string' && ids.has(id) && a.indexOf(id) === i) : [];
      m.heroes[h] = { xp: num(heroes[h].xp, 1e9), alloc: alloc.slice(0, M.MAX_LEVEL) };
    }
    const st = obj(m.stats);
    const out = {};
    for (const k of ['runs', 'wins', 'time', 'streak', 'bestStreak', 'kills', 'elites', 'guardians', 'potions', 'ench']) out[k] = num(st[k]);
    out.bestCycle = num(st.bestCycle, 99);
    out.bestPalier = st.bestPalier === undefined ? -1 : Math.min(G.Run.PALIERS.length - 1, Math.max(-1, Math.floor(Number(st.bestPalier)) || 0));
    out.cards = counters(st.cards, G.CARDS);
    out.enemies = counters(st.enemies, G.ENEMIES);
    out.killers = counters(st.killers, G.ENEMIES);
    out.mutWins = counters(st.mutWins, MUTATORS);
    out.heroes = {};
    for (const h of Object.keys(G.HEROES)) {
      const x = obj(obj(st.heroes)[h]);
      if (obj(st.heroes)[h]) out.heroes[h] = { runs: num(x.runs), wins: num(x.wins), bestAct: num(x.bestAct, 4) };
    }
    out.history = (Array.isArray(st.history) ? st.history : [])
      .filter((r) => r && typeof r === 'object' && G.HEROES[r.hero])
      .slice(0, 20)
      .map((r) => ({
        date: num(r.date, 1e15), hero: r.hero, palier: num(r.palier, G.Run.PALIERS.length - 1), pacts: (Array.isArray(r.pacts) ? r.pacts : []).filter((p) => PACTS[p]), mut: MUTATORS[r.mut] ? r.mut : null,
        act: Math.max(1, num(r.act, 3)), cycle: num(r.cycle, 99), floor: num(r.floor, 999), won: !!r.won, killer: G.ENEMIES[r.killer] ? r.killer : null, xp: num(r.xp), kills: num(r.kills), time: num(r.time),
      }));
    m.stats = out;
    // Verrière du jour : dernier résultat et série de jours
    const dk = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : '');
    const dd = obj(m.daily);
    const last = obj(dd.last);
    m.daily = {
      streak: num(dd.streak, 4000),
      best: num(dd.best, 4000),
      lastDone: dk(dd.lastDone),
      last: dk(last.key) && G.HEROES[last.hero]
        ? {
            key: dk(last.key), hero: last.hero, palier: Math.min(2, num(last.palier, 2)), act: Math.max(1, num(last.act, 4)),
            floor: num(last.floor, 99), time: num(last.time, 1e7),
            status: ['playing', 'won', 'lost'].includes(last.status) ? last.status : 'lost',
          }
        : null,
    };
    return m;
  };
})(window.G = window.G || {});
