/* Grimoire de Vitrail — moteur : partie en cours et règles de combat */
(function (G) {
  'use strict';
  const { T, L } = G;
  if (G.I18N) G.I18N.applyData(); // données (cartes, ennemis…) dans la langue choisie, avant tout texte composé

  const SAVE_KEY = 'grimoire-vitrail.run.v1';
  const META_KEY = 'grimoire-vitrail.meta.v1';

  G.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  let rng = Math.random;
  const rand = () => rng();
  const hashStr = (str) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  /** Exécute fn avec un hasard déterministe (partie du jour) : la carte et les événements ne dépendent pas des actes du joueur. */
  const seeded = (label, fn) => {
    const run = G.Run && G.Run.run;
    if (!run || !run.daily) return fn();
    const prev = rng;
    rng = G.rng(hashStr(run.daily + ':' + label));
    try {
      return fn();
    } finally {
      rng = prev;
    }
  };
  const pick = (arr, r) => arr[Math.floor((r || rand)() * arr.length)];
  const shuffle = (arr, r) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor((r || rand)() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  G.shuffle = shuffle;
  G.pick = pick;

  let uidCounter = 1;
  const newCard = (id, up) => ({ id, up: !!up, uid: 'c' + Date.now().toString(36) + (uidCounter++) });
  G.newCard = newCard;

  // ================================================================== partie
  const R = {
    run: null,
    meta: { wins: 0, runs: 0, best: 0, guardians: 0, palier: {}, winsBy: {} },
  };
  G.Run = R;
  /** Les vitraux sertis rendent le héros plus fort d'emblée : tous les ennemis ont 20 % de PV en plus (réglé au robot d'équilibrage). */
  G.HP_MUL = 1.2;
  /** Rosace du combat (fréquence de l'Éclat mesurée par tools/eclat.js) :
   * need : gouttes d'Encre dormante qui éveillent la rosace (0 = règle coupée) ; cap : gouttes gardées au plus. */
  G.ROSACE = { need: 2, cap: 2 };
  /** Fêlure et Faiblesse se comptent en coups, pas en tours : chaque coup d'Attaque en consomme une.
   * Un coup reçu par une cible fêlée inflige FEL_HIT de plus ; un coup porté par un être affaibli, FAIB_HIT de moins. */
  G.FEL_HIT = 3;
  G.FAIB_HIT = 3;

  // ---------------------------------------------------------------- stockage durable
  // Les clés ne changent jamais d'une version à l'autre : les sauvegardes existantes restent valides.
  // Chaque écriture est doublée d'une copie de secours ; une sauvegarde illisible n'est jamais
  // effacée (on se rabat sur la copie). Les anciennes versions sont adaptées par migrateRun/migrateMeta.
  const SCHEMA = 2;
  const BAK = '.bak';
  R.listeners = [];
  const notify = (what) => R.listeners.forEach((fn) => {
    try {
      fn(what);
    } catch {
      /* un auditeur défaillant ne doit pas casser la sauvegarde */
    }
  });

  function readJSON(key) {
    for (const k of [key, key + BAK]) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const v = JSON.parse(raw);
        if (v && typeof v === 'object') return v;
      } catch {
        /* illisible : on essaie la copie de secours */
      }
    }
    return null;
  }
  function writeJSON(key, value) {
    try {
      const raw = JSON.stringify(value);
      localStorage.setItem(key, raw);
      localStorage.setItem(key + BAK, raw);
      return true;
    } catch {
      return false;
    }
  }
  function dropKey(key) {
    try {
      localStorage.removeItem(key);
      localStorage.removeItem(key + BAK);
    } catch {
      /* ignoré */
    }
  }

  /** Demande au navigateur de ne pas effacer nos données de lui-même. */
  R.askPersistence = function () {
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch {
      /* ignoré */
    }
  };

  R.migrateMeta = function (m) {
    const base = { wins: 0, runs: 0, best: 0, guardians: 0, palier: {}, winsBy: {}, updatedAt: 0, ach: {}, seen: { c: {}, r: {}, e: {}, p: {}, v: {} }, heroes: {}, stats: {}, daily: null };
    m = Object.assign(base, m || {});
    m.palier = m.palier || {};
    m.winsBy = m.winsBy || {};
    // un joueur qui a déjà gagné a forcément vaincu des gardiens (sauvegardes d'avant les déblocages)
    if (m.wins && m.guardians < m.wins * 3) m.guardians = m.wins * 3;
    if (G.Meta && G.Meta.sanitize) G.Meta.sanitize(m);
    m.v = SCHEMA;
    return m;
  };

  /** Adapte une partie sauvegardée par une version plus ancienne (ou plus récente) du jeu. */
  R.migrateRun = function (run) {
    if (!run || !run.hero || !G.HEROES[run.hero] || !Array.isArray(run.deck)) return null;
    run.deck = run.deck.filter((c) => c && G.CARDS[c.id]).map((c) => (c.uid ? c : newCard(c.id, c.up)));
    run.deck.forEach((c) => {
      if (c.ub && !(c.up && G.CARDS[c.id].upB)) delete c.ub;
      if (c.ench && !G.ENCH[c.ench]) delete c.ench;
    });
    run.pacts = (run.pacts || []).filter((id) => G.PACTS && G.PACTS[id]);
    if (run.daily || !(G.MUTATORS && G.MUTATORS[run.mut])) delete run.mut;
    if (run.daily || !G.buildOf(run.hero, run.build)) delete run.build;
    run.secret = !!run.secret && !run.daily;
    run.trueEnd = !!run.trueEnd;
    run.skills = (run.skills || []).filter((id) => G.SKILL_NODES && G.SKILL_NODES[id]);
    // choix de départ en attente (compétences « prep ») : 1 à 3 cartes connues par offre
    run.prep = Array.isArray(run.prep)
      ? run.prep
          .filter((o) => o && ['atk', 'skl', 'pow'].includes(o.type) && Array.isArray(o.cards))
          .map((o) => Object.assign({ type: o.type, cards: o.cards.filter((id, i, a) => G.CARDS[id] && a.indexOf(id) === i).slice(0, 3) }, G.CARDS[o.swap] ? { swap: o.swap } : {}))
          .filter((o) => o.cards.length)
          .slice(0, 6)
      : [];
    if (!run.prep.length) delete run.prep;
    if (!run.deck.length) return null;
    run.relics = (run.relics || []).filter((id) => G.RELICS[id]);
    run.potions = (run.potions || []).filter((id) => G.POTIONS[id]).slice(0, 3);
    run.stats = Object.assign({ kills: 0, elites: 0, bosses: 0, cards: 0, time: 0 }, run.stats || {});
    run.history = run.history || [];
    run.actSeen = run.actSeen || {};
    run.seenEvents = run.seenEvents || [];
    // tout ce qui s'affiche doit être un nombre : un code de transfert ne doit jamais pouvoir injecter autre chose
    const int = (v, lo, hi, dflt) => {
      v = Math.floor(Number(v));
      return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;
    };
    run.act = int(run.act, 1, 3, 1);
    run.cycle = run.daily ? 0 : int(run.cycle, 0, 99, 0);
    run.maxHp = int(run.maxHp, 1, 9999, G.HEROES[run.hero].hp);
    run.hp = int(run.hp, 1, run.maxHp, 1);
    run.gold = int(run.gold, 0, 99999, 0);
    run.floor = int(run.floor, 0, 999, 0);
    run.palier = int(run.palier, 0, R.PALIERS.length - 1, 0);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(run.daily || ''))) delete run.daily;
    run.removeCost = int(run.removeCost, 0, 9999, 75);
    run.rerolls = int(run.rerolls, 0, 9, 0);
    for (const k in run.stats) run.stats[k] = int(run.stats[k], 0, 1e9, 0);
    run.history = run.history.filter((t) => NODE_TYPES.includes(t)).slice(0, 8);
    run.unlocks = (run.unlocks || []).filter((id) => G.HEROES[id]);
    run.seenEvents = run.seenEvents.filter((id) => typeof id === 'string');
    run.actSeen = { merchant: !!run.actSeen.merchant, treasure: !!run.actSeen.treasure };
    // version 1 : carte à embranchements
    if (run.step === undefined) run.step = Math.min(R.FLOORS, run.pos ? run.pos.row + 1 : 0);
    run.step = int(run.step, 0, R.FLOORS, 0);
    const doorOk = (d) => d && NODE_TYPES.includes(d.type) && (!d.enemy || G.ENEMIES[d.enemy]) && (!d.mod || G.MODS[d.mod]) && (!d.group || (Array.isArray(d.group) && d.group.every((id) => G.ENEMIES[id])));
    // vitraux : les anciens pouvoirs du paquet deviennent des vitraux sertis
    run.vitraux = (Array.isArray(run.vitraux) ? run.vitraux : [])
      .filter((v) => v && G.VITRAUX[v.id])
      .map((v) => ({ id: v.id, lvl: v.lvl ? 1 : 0, on: !!v.on }))
      .filter((v, i, arr) => arr.findIndex((x) => x.id === v.id) === i);
    const legacy = run.deck.filter((c) => G.CARDS[c.id].legacy && G.VITRAUX[c.id]);
    if (legacy.length) {
      run.deck = run.deck.filter((c) => !legacy.includes(c));
      for (const c of legacy) {
        const have = run.vitraux.find((v) => v.id === c.id);
        if (have) have.lvl = have.lvl || (c.up ? 1 : 0);
        else run.vitraux.push({ id: c.id, lvl: c.up ? 1 : 0, on: false });
      }
      if (!run.deck.length) return null;
    }
    let free = run.cycle ? 3 : Math.min(3, run.act);
    for (const v of run.vitraux) {
      if (v.on && free > 0) free--;
      else v.on = false;
    }
    for (const v of run.vitraux) if (!v.on && free > 0) (v.on = true), free--;
    run.rep = int(run.rep, -R.REP_MAX, R.REP_MAX, 0);
    const flags = {};
    if (run.flags && typeof run.flags === 'object') {
      for (const k of Object.keys(run.flags).slice(0, 12)) {
        const f = run.flags[k];
        if (/^[a-zA-Z]{1,20}$/.test(k) && f && typeof f.v === 'string' && f.v.length <= 20) flags[k] = { v: f.v, at: int(f.at, 0, 99, 0) };
      }
    }
    run.flags = flags;
    // règles de l'acte posées par un événement (audit 4.4) : seulement les connues, au plus 6
    run.actRules = (Array.isArray(run.actRules) ? run.actRules : [])
      .filter((r) => r && G.ACT_RULES && G.ACT_RULES[r.id])
      .slice(0, 6)
      .map((r) => ({ id: r.id, act: int(r.act, 1, 3, 1), cycle: int(r.cycle, 0, 99, 0) }));
    run.at = run.at === null || run.at === undefined ? null : int(run.at, 0, 4, 0);
    run.path = (Array.isArray(run.path) ? run.path : []).slice(0, R.FLOORS).map((n) => int(n, -1, 4, -1));
    // la carte de l'acte (nouvelle en version 2) : si elle manque ou semble abîmée, on en trace une nouvelle
    const rowsOk =
      run.route &&
      Array.isArray(run.route.rows) &&
      run.route.rows.length === R.FLOORS &&
      run.route.rows.every(
        (row, r) =>
          Array.isArray(row) &&
          row.length >= 1 &&
          row.length <= R.COLS &&
          row.every((n, i) => doorOk(n) && n.idx === i && Number.isInteger(n.col) && n.col >= 0 && n.col < R.COLS && Array.isArray(n.next) && n.next.length >= 1 && n.next.every((k) => Number.isInteger(k) && k >= 0 && k < (r === R.FLOORS - 1 ? 1 : run.route.rows[r + 1].length)))
      );
    if (!rowsOk || (run.at !== null && run.step > 0 && !(run.route.rows[run.step - 1] || [])[run.at])) {
      run.route = null;
      run.doors = null;
      run.at = null;
    }
    if (!Array.isArray(run.doors) || !run.doors.length || !run.doors.every(doorOk)) {
      run.doors = null;
      if (run.pending && !doorOk(run.pending)) run.pending = null;
    }
    if (run.pending && !doorOk(run.pending)) run.pending = null;
    // une ancienne sauvegarde (sans carte) reprend à l'étage où elle en était, avec de nouvelles salles
    if (!run.route) run.doors = null;
    if (run.resume) {
      const st = run.resume;
      const relicOk = (id) => id === null || id === undefined || !!G.RELICS[id];
      const num = (v) => Number.isFinite(v);
      const rw = st.rw;
      const stock = st.stock;
      const bad =
        (st.screen === 'reward' && !(rw && num(rw.gold) && relicOk(rw.relic) && relicOk(rw.bonusRelic) && relicOk(rw.bossChoice) && (!rw.stolen || num(rw.stolen)) && (!rw.potion || G.POTIONS[rw.potion]) && Array.isArray(rw.cards) && rw.cards.every((id) => G.CARDS[id]) && (!rw.bossRelics || (Array.isArray(rw.bossRelics) && rw.bossRelics.every((id) => G.RELICS[id]))) && (!rw.vitraux || (Array.isArray(rw.vitraux) && rw.vitraux.every((id) => G.VITRAUX[id]))) && (!rw.vitrailPick || !!G.VITRAUX[rw.vitrailPick]))) ||
        (st.screen === 'shop' && !(stock && (!stock.vitraux || (Array.isArray(stock.vitraux) && stock.vitraux.every((x) => x && num(x.price) && G.VITRAUX[x.id]))) && ['cards', 'relics', 'potions'].every((k) => Array.isArray(stock[k]) && stock[k].every((x) => x && num(x.price) && (k === 'cards' ? G.CARDS[x.id] : k === 'relics' ? G.RELICS[x.id] : G.POTIONS[x.id]))) && num(stock.remove))) ||
        (st.screen === 'treasure' && !(Array.isArray(st.pool) && st.pool.every((id) => G.RELICS[id]))) ||
        (st.screen === 'event' && st.result !== undefined && typeof st.result !== 'string') ||
        (st.screen === 'combat' && (!st.snap || !G.ENEMIES[st.snap.enemyId] || (st.snap.spec || []).some((x) => !G.ENEMIES[x.id]) || [].concat(st.snap.hand, st.snap.pile, st.snap.discard).some((c) => !c || !G.CARDS[c.id]))) ||
        (st.screen === 'event' && !G.EVENTS.find((e) => e.id === st.id));
      if (!bad && st.screen === 'reward' && rw) rw.cards = rw.cards.filter((id) => !G.CARDS[id].legacy);
      if (!bad && st.screen === 'shop' && stock) stock.cards = stock.cards.filter((x) => !G.CARDS[x.id].legacy);
      if (bad) run.resume = null;
    }
    run.v = SCHEMA;
    return run;
  };

  R.loadMeta = function () {
    R.meta = R.migrateMeta(readJSON(META_KEY));
  };
  R.saveMeta = function () {
    R.meta.updatedAt = Date.now();
    writeJSON(META_KEY, R.meta);
    notify('meta');
  };
  R.save = function () {
    if (!R.run) return;
    R.run.updatedAt = Date.now();
    writeJSON(SAVE_KEY, R.run);
    notify('run');
  };
  R.hasSave = function () {
    return !!readJSON(SAVE_KEY);
  };
  R.load = function () {
    const run = R.migrateRun(readJSON(SAVE_KEY));
    if (!run) return false;
    R.run = run;
    if (!run.route) run.route = R.makeRoute();
    if (!run.doors) run.doors = R.makeDoors();
    return true;
  };
  R.clear = function () {
    R.run = null;
    dropKey(SAVE_KEY);
    notify('run');
  };

  // ---------------------------------------------------------------- code de transfert
  // Toute la progression (héros éveillés, paliers, partie en cours) dans un texte à recopier.
  R.exportCode = function () {
    const data = { v: SCHEMA, meta: R.meta, run: readJSON(SAVE_KEY) };
    const json = JSON.stringify(data);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    let sum = 0;
    for (let i = 0; i < json.length; i++) sum = (sum * 31 + json.charCodeAt(i)) >>> 0;
    return 'GV2-' + sum.toString(36) + '-' + b64;
  };
  /** Importe un code ; renvoie un message d'erreur, ou null si tout s'est bien passé. */
  R.importCode = function (code) {
    try {
      const m = /^GV2-([a-z0-9]+)-(.+)$/.exec((code || '').replace(/\s+/g, ''));
      if (!m) return T('Ce code n’est pas un code de transfert du Grimoire.');
      const json = decodeURIComponent(escape(atob(m[2])));
      let sum = 0;
      for (let i = 0; i < json.length; i++) sum = (sum * 31 + json.charCodeAt(i)) >>> 0;
      if (sum.toString(36) !== m[1]) return T('Le code est incomplet ou abîmé. Recopie-le en entier.');
      const data = JSON.parse(json);
      R.applyRemote(data.meta, data.run, true);
      return null;
    } catch {
      return T('Le code est incomplet ou abîmé. Recopie-le en entier.');
    }
  };

  /**
   * Fusionne une progression venue d'ailleurs (autre appareil, compte en ligne).
   * Les acquis se cumulent (on garde le meilleur de chaque côté) ; pour la partie en cours,
   * la plus récente l'emporte. force = remplacer la partie en cours quoi qu'il arrive.
   */
  R.applyRemote = function (meta, run, force) {
    if (meta) {
      const a = R.meta;
      const b = R.migrateMeta(meta);
      const merged = R.migrateMeta({
        wins: Math.max(a.wins, b.wins),
        runs: Math.max(a.runs, b.runs),
        best: Math.max(a.best, b.best),
        guardians: Math.max(a.guardians, b.guardians),
        palier: Object.assign({}, a.palier),
        winsBy: Object.assign({}, a.winsBy),
      });
      for (const k in b.palier) merged.palier[k] = Math.max(merged.palier[k] || 0, b.palier[k]);
      for (const k in b.winsBy) merged.winsBy[k] = Math.max(merged.winsBy[k] || 0, b.winsBy[k]);
      merged.updatedAt = a.updatedAt;
      if (G.Meta) G.Meta.merge(Object.assign(merged, { ach: a.ach, seen: a.seen, heroes: a.heroes, stats: a.stats }), b);
      R.meta = merged;
      writeJSON(META_KEY, R.meta);
    }
    const local = readJSON(SAVE_KEY);
    const remote = R.migrateRun(run);
    if (remote && (force || !local || (remote.updatedAt || 0) > (local.updatedAt || 0))) {
      writeJSON(SAVE_KEY, remote);
    }
  };
  R.snapshotAll = () => ({ v: SCHEMA, meta: R.meta, run: readJSON(SAVE_KEY) });

  // ---------------------------------------------------------------- progression entre les parties
  // chaque palier ajoute un « fléau » nommé, visible au départ et pendant la partie
  R.FLEAUX = [
    { name: T('Ascension ordinaire'), desc: T('Ascension ordinaire.') },
    { name: T('Chair épaisse'), desc: T('Les ennemis ont 5 % de PV en plus.') },
    { name: T('Élites enragées'), desc: T('Les élites commencent enragées (+1 Force).') },
    { name: T('Doute tenace'), desc: T('Tu commences avec un Doute dans ton paquet.') },
    { name: T('Autels éteints'), desc: T('Les autels soignent un tiers de moins, et tu pars sans fiole.') },
    { name: T('Gardiens cuirassés'), desc: T('Les gardiens ont 7 % de PV en plus.') },
    { name: T('Cœurs de plomb'), desc: T('Les ennemis ordinaires commencent avec 4 Armure.') },
    { name: T('Marchands avides'), desc: T('Tout coûte 20 % de plus chez le marchand, et les gardiens ont encore 7 % de PV en plus.') },
    { name: T('Plaies mal fermées'), desc: T('Tu commences la partie avec 90 % de tes PV.') },
    { name: T('Gardiens furieux'), desc: T('À mi-vie, les gardiens gagnent 1 Force de plus.') },
    { name: T('Dernier verre'), desc: T('Un second Doute dans ton paquet.') },
  ];
  R.PALIERS = R.FLEAUX.map((f) => f.desc);
  /** Fléaux en vigueur à ce palier (les paliers s'additionnent), du plus ancien au plus récent. */
  R.activeFleaux = (palier) => R.FLEAUX.slice(1, (palier || 0) + 1);
  // ---------------------------------------------------------------- Verrière du jour
  // Une partie par jour, la même pour tous (même héros, même palier, même carte et mêmes événements).
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  R.dayKey = (d) => {
    d = d || new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  };
  R.dailyInfo = (key) => {
    key = key || R.dayKey();
    const n = hashStr('verriere:' + key);
    const heroes = Object.keys(G.HEROES);
    return { key, hero: heroes[n % heroes.length], palier: (n >>> 8) % 3 };
  };
  /** Résultat enregistré pour ce jour, ou null s'il n'a pas encore été joué. */
  R.dailyToday = () => {
    const d = R.meta.daily;
    return d && d.last && d.last.key === R.dayKey() ? d.last : null;
  };
  const prevDay = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return R.dayKey(new Date(y, m - 1, d - 1));
  };
  /** Marque la partie du jour comme commencée (une seule tentative par jour). */
  R.dailyStart = (info) => {
    const d = (R.meta.daily = R.meta.daily || { streak: 0, best: 0, last: null });
    d.last = { key: info.key, hero: info.hero, palier: info.palier, status: 'playing', act: 1, floor: 0 };
    R.saveMeta();
  };
  /** Fin de la partie du jour : victoire ou défaite, série de jours consécutifs. */
  R.dailyEnd = (run, won) => {
    const d = R.meta.daily;
    if (!run || !run.daily || !d || !d.last || d.last.key !== run.daily) return;
    d.last.status = won ? 'won' : 'lost';
    d.last.act = run.act;
    d.last.floor = run.floor;
    d.last.time = run.stats.time || 0;
    if (d.lastDone === prevDay(run.daily)) d.streak = (d.streak || 0) + 1;
    else d.streak = 1;
    d.lastDone = run.daily;
    d.best = Math.max(d.best || 0, d.streak);
    R.saveMeta();
  };
  R.heroUnlocked = (id) => !G.HEROES[id].unlock || (R.meta.guardians || 0) >= G.HEROES[id].unlock;
  R.maxPalier = (id) => Math.min(R.PALIERS.length - 1, (R.meta.palier && R.meta.palier[id]) || 0);
  /** Enregistre un gardien vaincu ; renvoie les héros nouvellement débloqués. */
  R.recordGuardian = function () {
    const before = Object.keys(G.HEROES).filter(R.heroUnlocked);
    R.meta.guardians = (R.meta.guardians || 0) + 1;
    R.saveMeta();
    return Object.keys(G.HEROES).filter((id) => R.heroUnlocked(id) && !before.includes(id));
  };
  /** Victoire : débloque le palier suivant pour ce héros. Renvoie le nouveau palier ou null. */
  R.recordWin = function () {
    const run = R.run;
    R.meta.palier = R.meta.palier || {};
    R.meta.winsBy = R.meta.winsBy || {};
    R.meta.winsBy[run.hero] = (R.meta.winsBy[run.hero] || 0) + 1;
    let unlocked = null;
    if (!run.daily && (run.palier || 0) >= R.maxPalier(run.hero) && R.maxPalier(run.hero) < R.PALIERS.length - 1) {
      R.meta.palier[run.hero] = (run.palier || 0) + 1;
      unlocked = R.meta.palier[run.hero];
    }
    R.saveMeta();
    return unlocked;
  };

  R.newRun = function (heroId, palier, pacts, opts) {
    const h = G.HEROES[heroId];
    palier = palier || 0;
    const daily = opts && opts.daily ? String(opts.daily) : null;
    R.run = {
      palier,
      daily: daily || undefined,
      pacts: (pacts || []).filter((id) => G.PACTS && G.PACTS[id]),
      mut: !daily && opts && G.MUTATORS && G.MUTATORS[opts.mut] ? opts.mut : undefined,
      build: !daily && opts && G.buildOf(heroId, opts.build) ? opts.build : undefined,
      // la Verrière du jour se joue sans compétences : la même partie pour tous
      skills: G.Meta && !daily ? G.Meta.hero(heroId).alloc.slice() : [],
      hero: heroId,
      hp: h.hp,
      maxHp: h.hp,
      gold: 60,
      deck: h.deck.map((id) => newCard(id)),
      relics: [h.relic],
      act: 1,
      cycle: 0,
      step: 0,
      doors: null,
      route: null,
      at: null,
      path: [],
      vitraux: [],
      rep: 0,
      flags: {},
      history: [],
      actSeen: {},
      potions: ['larme'],
      floor: 0,
      stats: { kills: 0, elites: 0, bosses: 0, cards: 0, time: 0 },
      removeCost: 75,
      seenEvents: [],
      seed: daily ? hashStr(daily) : Math.floor(Math.random() * 1e9),
    };
    const bd = G.buildOf(heroId, R.run.build);
    if (bd) {
      for (const id of bd.remove) {
        const i = R.run.deck.findIndex((c) => c.id === id);
        if (i >= 0) R.run.deck.splice(i, 1);
      }
      for (const id of bd.add) R.run.deck.push(newCard(id));
      if (bd.hp) R.run.hp = R.run.maxHp = Math.max(20, R.run.maxHp + bd.hp);
    }
    if (palier >= 3) R.run.deck.push(newCard('doute'));
    if (palier >= 4) R.run.potions = [];
    if (palier >= 8) R.run.hp = Math.round(R.run.maxHp * 0.9);
    if (palier >= 10) R.run.deck.push(newCard('doute'));
    // pactes et compétences qui agissent au départ
    for (const fx of R.effects()) if (fx.runStart) fx.runStart(R.run);
    R.run.rerolls = R.fxSum('rerolls');
    const prep = R.prepOffers();
    if (prep.length) R.run.prep = prep;
    if (G.Meta) {
      G.Meta.seeAll('c', R.run.deck.map((c) => c.id));
      G.Meta.seeAll('r', R.run.relics);
      G.Meta.seeAll('p', R.run.potions);
    }
    R.run.route = R.makeRoute();
    R.run.doors = R.makeDoors();
    R.meta.runs++;
    R.saveMeta();
    R.save();
  };

  R.has = (relicId) => R.run && R.run.relics.includes(relicId);

  R.heal = function (n) {
    const run = R.run;
    const before = run.hp;
    run.hp = Math.min(run.maxHp, run.hp + n);
    return run.hp - before >= 0;
  };
  R.hurt = function (n) {
    R.run.hp = Math.max(1, R.run.hp - n);
  };
  R.addMaxHp = function (n) {
    R.run.maxHp += n;
    R.run.hp += n;
  };
  R.gainGold = function (n) {
    if (n > 0 && R.has('bourse')) n = Math.round(n * 1.5);
    if (n > 0) n = Math.max(1, Math.round(n * (1 + R.fxSum('goldMul'))));
    R.run.gold = Math.max(0, R.run.gold + n);
    return n;
  };
  R.addCard = function (id, up, count) {
    for (let i = 0; i < (count || 1); i++) R.run.deck.push(newCard(id, up));
  };
  R.removeCard = function (uid) {
    R.run.deck = R.run.deck.filter((c) => c.uid !== uid);
  };
  R.upgradeCard = function (uid, variantB) {
    const c = R.run.deck.find((x) => x.uid === uid);
    if (!c) return;
    c.up = true;
    if (variantB && G.CARDS[c.id].upB) c.ub = true;
  };
  R.upgradeRandom = function (n) {
    const pool = shuffle(R.run.deck.filter((c) => !c.up && G.CARDS[c.id].type !== 'curse'));
    const done = pool.slice(0, n);
    done.forEach((c) => (c.up = true));
    return done.length ? T('Améliorées : ') + done.map((c) => G.CARDS[c.id].name).join(', ') + '.' : T('Aucune carte à améliorer.');
  };
  R.gainRelic = function (id) {
    if (R.has(id)) return;
    R.run.relics.push(id);
    if (G.Meta) G.Meta.see('r', id);
    const r = G.RELICS[id];
    if (r.onGain) r.onGain();
  };
  R.relicPool = function (rarities) {
    // les reliques d'un héros ne sortent que pour lui ; le contenu scellé (succès, piste du héros) attend son déblocage
    return Object.keys(G.RELICS).filter((id) => rarities.includes(G.RELICS[id].rarity) && !R.has(id) && (!G.RELICS[id].hero || G.RELICS[id].hero === R.run.hero) && !(G.Meta && G.Meta.lockedItem('relic', id)));
  };
  R.randomRelic = function () {
    const roll = rand();
    const rar = roll < 0.5 ? ['c'] : roll < 0.85 ? ['u'] : ['r'];
    let pool = R.relicPool(rar);
    if (!pool.length) pool = R.relicPool(['c', 'u', 'r']);
    return pool.length ? pick(pool) : null;
  };
  /** n reliques différentes tirées comme R.randomRelic (choix d'élite). */
  R.relicChoices = function (n) {
    const out = [];
    for (let guard = 0; out.length < n && guard < 30; guard++) {
      const id = R.randomRelic();
      if (id && !out.includes(id)) out.push(id);
    }
    return out;
  };
  R.gainRandomRelic = function () {
    const id = R.randomRelic();
    if (id) {
      R.gainRelic(id);
      if (G.UI) G.UI.toast(L`Relique : ${G.RELICS[id].name}`);
    }
    return id;
  };

  // les cartes incolores entrent dans la réserve une fois sur deux : elles complètent les cartes du héros sans les noyer
  R.cardPool = function (rarity) {
    return Object.keys(G.CARDS).filter((id) => (G.CARDS[id].hero === R.run.hero || (G.CARDS[id].hero === 'neutre' && rand() < 0.5)) && G.CARDS[id].rarity === rarity && !G.CARDS[id].legacy && !(G.Meta && G.Meta.lockedItem('card', id)));
  };
  R.rollRarity = function (boost) {
    const r = rand();
    const rare = 0.06 + (boost || 0);
    if (r < rare) return 'r';
    if (r < rare + 0.34) return 'u';
    return 'c';
  };
  R.cardChoices = function (n, boost, forceRarity) {
    const out = [];
    let guard = 0;
    while (out.length < n && guard++ < 100) {
      const rar = forceRarity || R.rollRarity(boost);
      const id = pick(R.cardPool(rar));
      if (!out.includes(id)) out.push(id);
    }
    return out;
  };
  /** Compétences « choix de départ » : pour chacune, 3 cartes communes du héros d'un type. */
  R.prepOffers = function () {
    const out = [];
    for (const fx of R.effects()) {
      if (!fx.prep) continue;
      const pool = Object.keys(G.CARDS).filter((id) => {
        const d = G.CARDS[id];
        return d.hero === R.run.hero && d.type === fx.prep && d.rarity === 'c' && !d.legacy && !(G.Meta && G.Meta.lockedItem('card', id));
      });
      const cards = shuffle(pool).slice(0, 3);
      // échange : la carte de base de ce type quitte le paquet si l'on en prend une
      const base = fx.swap ? R.run.deck.find((c) => G.CARDS[c.id].type === fx.prep && G.CARDS[c.id].rarity === 'start') : null;
      if (fx.swap && !base) continue;
      if (cards.length) out.push(base ? { type: fx.prep, cards, swap: base.id } : { type: fx.prep, cards });
    }
    return out;
  };
  /** Prend une carte de la première offre de départ en attente (id null : aucune), puis passe à la suivante. */
  R.takePrep = function (id) {
    const o = R.run.prep && R.run.prep[0];
    if (!o) return false;
    if (id && o.cards.includes(id)) {
      const old = o.swap && R.run.deck.find((c) => c.id === o.swap);
      if (old) R.removeCard(old.uid);
      R.addCard(id);
    }
    R.run.prep.shift();
    if (!R.run.prep.length) delete R.run.prep;
    R.save();
    return true;
  };
  R.gainRandomCard = function (rarity) {
    const id = pick(R.cardPool(rarity));
    R.addCard(id);
    return T('Nouvelle carte : ') + G.CARDS[id].name + '.';
  };
  // choix délégués à l'interface : renvoient une promesse
  R.chooseRemove = () => G.UI.pickFromDeck(T('Retirer une carte'), (c) => true, (c) => R.removeCard(c.uid), T('Retirée'));
  R.chooseUpgrade = () => G.UI.pickFromDeck(T('Améliorer une carte'), (c) => !c.up && G.CARDS[c.id].type !== 'curse', (c, vb) => R.upgradeCard(c.uid, vb), T('Améliorée'));
  R.chooseCard = (n) => G.UI.cardReward(R.cardChoices(n, 0.08), T('Choisis une carte'));

  // ---------------------------------------------------------------- carrefours
  // Chaque acte : 5 étages où l'on choisit librement une porte parmi 3, puis le gardien.
  R.FLOORS = 5;
  const NODE_TYPES = ['combat', 'elite', 'merchant', 'altar', 'event', 'boss', 'treasure'];
  const MODS = {
    fervent: { name: T('Enragé'), desc: T('L’ennemi commence avec 2 Force.'), reward: T('+50 % d’or, cartes plus rares'), gold: 1.5, rare: 0.15 },
    cuirasse: { name: T('Cuirassé'), desc: T('L’ennemi a plus de PV et commence avec 10 Armure.'), reward: T('Or doublé'), gold: 2 },
    brume: { name: T('Dans la brume'), desc: T('Ses intentions sont cachées.'), reward: T('Une fiole garantie'), potion: true },
    // jamais tirée au hasard : 2 ou 3 salles de combat par acte, à partir du 3e étage (audit 4.3)
    rude: { name: T('Meute rude'), desc: T('Trois ennemis aguerris qui frappent ensemble : un vrai danger.'), reward: T('+50 % d’or, cartes plus rares'), gold: 1.5, rare: 0.15, rude: true },
  };
  G.MODS = MODS;

  function weighted(list, r) {
    const total = list.reduce((s, x) => s + x[1], 0);
    let v = (r || rand)() * total;
    for (const [k, w] of list) {
      v -= w;
      if (v <= 0) return k;
    }
    return list[list.length - 1][0];
  }

  /** Détails d'un nœud (ennemi, variante, meute) pour un type donné ; `used` : ennemis déjà pris sur l'étage. */
  function makeNode(type, step, used) {
    const run = R.run;
    const pool = G.ACT_POOLS[run.act];
    const d = { type };
    if (type === 'combat' || type === 'elite') {
      const list = type === 'elite' ? pool.elite : pool.normal;
      let id;
      let g = 0;
      do {
        id = pick(list);
      } while ((used.includes(id) || (!run.daily && id === run.lastEnemy) || (step === 0 && G.ENEMIES[id].pack)) && g++ < 12);
      used.push(id);
      d.enemy = id;
      if (type === 'combat' && step > 0 && rand() < 0.4) d.mod = pick(Object.keys(MODS).filter((k) => !MODS[k].rude));
      // meutes (2 ou 3 ennemis plus faibles) et élites escortées
      const packAlways = R.effects().some((fx) => fx.packAlways);
      const loners = pool.normal.filter((x) => !G.ENEMIES[x].pack);
      if (G.ENEMIES[id].pack) {
        d.group = [id, id, id];
        d.minion = 'pack3';
      } else if (type === 'combat' && step > 0 && (packAlways || rand() < 0.3)) {
        const n = rand() < 0.5 ? 2 : 3;
        d.group = [id];
        while (d.group.length < n) d.group.push(pick(loners));
        d.minion = 'pack' + n;
      }
      if (type === 'elite' && rand() < 0.45) {
        d.group = [id];
        const n = rand() < 0.8 ? 1 : 2;
        for (let k = 0; k < n; k++) d.group.push(pick(loners));
        d.minion = 'escort';
      }
    }
    return d;
  }

  R.COLS = 5;
  /**
   * La carte d'un acte : 5 étages de 3 ou 4 salles, reliées par des chemins, puis le gardien.
   * Chaque salle porte `col` (colonne sur la carte) et `next` (indices des salles de l'étage suivant qu'elle atteint).
   */
  const makeRouteRaw = function () {
    const run = R.run;
    const rows = [];
    let merchants = 0;
    let treasure = 0;
    let altars = 0;
    for (let step = 0; step < R.FLOORS; step++) {
      const w = step === 0 || step === R.FLOORS - 1 ? 3 : rand() < 0.5 ? 3 : 4;
      const cols = shuffle([0, 1, 2, 3, 4]).slice(0, w).sort((a, b) => a - b);
      let types = [];
      if (step === 0) types = ['combat', 'combat', rand() < 0.5 ? 'event' : 'combat'];
      else if (step === R.FLOORS - 1) types = ['altar', merchants >= 1 ? 'event' : 'merchant', rand() < 0.5 ? 'elite' : 'combat'];
      else {
        types = ['combat'];
        const opts = () => [
          ['combat', 3],
          ['elite', step >= 1 ? 1.2 : 0],
          ['event', 2.2],
          ['merchant', merchants >= 1 ? 0 : 1.2],
          ['altar', step >= 2 && altars < 2 ? 1 : 0.2],
          ['treasure', step >= 2 && !treasure ? 0.8 : 0],
        ];
        while (types.length < w) types.push(weighted(opts()));
        let elite = false;
        types = types.map((t) => (t === 'elite' ? (elite ? 'combat' : ((elite = true), 'elite')) : t));
      }
      types = shuffle(types);
      for (const t of types) {
        if (t === 'merchant') merchants++;
        if (t === 'treasure') treasure++;
        if (t === 'altar') altars++;
      }
      const used = [];
      rows.push(types.map((type, i) => Object.assign(makeNode(type, step, used), { col: cols[i], idx: i, next: [] })));
    }
    // meutes rudes (audit 4.3) : 2 ou 3 salles de combat ordinaires, à partir du 3e étage, deviennent un vrai danger,
    // signalé sur la carte et mieux payé ; le chemin compte, chaque salle peut coûter cher
    const pool = G.ACT_POOLS[run.act];
    const loners = pool.normal.filter((x) => !G.ENEMIES[x].pack);
    // une au plus par étage : il reste toujours une autre salle pour l'éviter
    const spots = shuffle(rows.slice(2).map((row) => shuffle(row.filter((n) => n.type === 'combat'))[0]).filter(Boolean));
    spots.slice(0, rand() < 0.5 ? 2 : 3).forEach((n) => {
      n.mod = 'rude';
      n.group = G.ENEMIES[n.enemy].pack ? [n.enemy, n.enemy, n.enemy] : [n.enemy, pick(loners), pick(loners)];
      n.minion = 'rude3';
    });
    // chemins : chaque salle mène à ses voisines de l'étage suivant, et toute salle est atteignable
    for (let r = 0; r < rows.length - 1; r++) {
      const A = rows[r];
      const B = rows[r + 1];
      A.forEach((n) => {
        n.next = B.filter((m) => Math.abs(m.col - n.col) <= 1).map((m) => m.idx);
        if (!n.next.length) {
          const best = B.reduce((x, m) => (Math.abs(m.col - n.col) < Math.abs(x.col - n.col) ? m : x));
          n.next = [best.idx];
        }
      });
      B.forEach((m) => {
        if (A.some((n) => n.next.includes(m.idx))) return;
        const best = A.reduce((x, n) => (Math.abs(n.col - m.col) < Math.abs(x.col - m.col) ? n : x));
        best.next.push(m.idx);
      });
      // si tous les chemins se resserrent (une seule sortie partout), on en ouvre un second
      A.forEach((n) => n.next.sort((x, y) => x - y));
    }
    rows[rows.length - 1].forEach((n) => (n.next = [0]));
    return { rows };
  };
  R.makeRoute = () => seeded('route' + R.run.act + (R.run.cycle ? 'c' + R.run.cycle : ''), makeRouteRaw);

  /** Les salles que l'on peut franchir maintenant (copies : la carte garde l'original). */
  R.makeDoors = function () {
    const run = R.run;
    if (run.step >= R.FLOORS) return [{ type: 'boss', enemy: R.bossOf(run.act), idx: 0, col: 2, next: [] }];
    if (!run.route) run.route = R.makeRoute();
    const row = run.route.rows[run.step];
    const prev = run.step > 0 && run.at !== null && run.at !== undefined ? run.route.rows[run.step - 1][run.at] : null;
    const list = prev ? prev.next.map((i) => row[i]).filter(Boolean) : row;
    return JSON.parse(JSON.stringify(list.length ? list : row));
  };

  R.chooseDoor = function (i) {
    const run = R.run;
    const d = run.doors[i];
    run.pending = d;
    if (d.enemy) run.lastEnemy = d.enemy;
    if (d.type === 'merchant' || d.type === 'treasure') run.actSeen[d.type] = true;
    R.save();
    return d;
  };

  /** Mémorise l'écran en cours (combat, récompense, marchand…) pour reprendre exactement là. */
  R.saveResume = function (state) {
    if (!R.run) return;
    R.run.resume = state;
    R.save();
  };

  R.finishStep = function () {
    const run = R.run;
    if (!run.pending) return false;
    run.history.push(run.pending.type);
    run.path = (run.path || []).concat(Number.isInteger(run.pending.idx) ? run.pending.idx : -1);
    run.at = run.pending.type === 'boss' || !Number.isInteger(run.pending.idx) ? null : run.pending.idx;
    run.pending = null;
    run.resume = null;
    run.step++;
    run.floor++;
    run.doors = R.makeDoors();
    R.save();
    return true;
  };

  R.startNextAct = function () {
    const run = R.run;
    run.act++;
    run.step = 0;
    run.at = null;
    run.path = [];
    run.history = [];
    run.actSeen = {};
    run.pending = null;
    run.resume = null;
    run.floor++;
    run.hp = run.maxHp;
    run.route = R.makeRoute();
    run.doors = R.makeDoors();
    run.rerolls = R.fxSum('rerolls'); // relances de récompense : une réserve par acte
    R.autoEquip();
    R.save();
  };

  /**
   * Ascension sans fin : après le dernier gardien, le vitrail se reforme et l'acte I recommence,
   * plus dur d'une boucle à l'autre. La partie ne s'arrête plus qu'à la défaite.
   */
  R.CYCLE_MAX = 99;
  R.startNextCycle = function () {
    const run = R.run;
    run.cycle = Math.min(R.CYCLE_MAX, (run.cycle || 0) + 1);
    run.act = 0;
    run.bosses = {};
    R.startNextAct();
  };
  /** Mise à l'échelle des ennemis à la boucle c : PV +25 % par boucle, Force +1 toutes les deux boucles. */
  R.cycleHp = (c) => Math.pow(G.CYCLE_HP || 1.4, c || 0);
  R.cycleForce = (c) => Math.floor((c || 0) * (G.CYCLE_FORCE || 1));

  // ---------------------------------------------------------------- fioles
  R.addPotion = function (id) {
    if (R.run.potions.length >= 3) return false;
    id = id || pick(Object.keys(G.POTIONS));
    R.run.potions.push(id);
    if (G.Meta) G.Meta.see('p', id);
    return true;
  };
  /** Soin des autels (compétences, reliques, pactes). */
  R.altarHeal = function () {
    if (R.has('ostensoir') || R.effects().some((fx) => fx.noAltarHeal)) return 0;
    const run = R.run;
    return Math.round(run.maxHp * ((run.palier || 0) >= 4 ? G.ALTAR_DIM : 0.3)) + (R.has('sceau') ? 15 : 0) + R.fxSum('altarHeal');
  };
  R.rewardCount = () => Math.max(2, 3 + (R.has('reliquaire') ? 1 : 0) + R.fxSum('rewardChoices'));
  /** Transforme une carte du paquet (bénédiction ou malédiction). */
  R.enchant = function (uid, ench) {
    const c = R.run.deck.find((x) => x.uid === uid);
    if (!c || !G.ENCH[ench]) return false;
    c.ench = ench;
    if (G.Meta) {
      const st = G.Meta.stats();
      st.ench = (st.ench || 0) + 1;
      R.saveMeta();
      G.Meta.check({ k: 'tick' });
    }
    return true;
  };
  R.removePotion = function (idx) {
    R.run.potions.splice(idx, 1);
  };

  /** Gardien de l'acte : choisi une fois pour la partie (certains actes en ont plusieurs). */
  R.bossOf = function (act) {
    const run = R.run;
    const pool = G.ACT_POOLS[act];
    const list = (pool.bosses || [pool.boss]).filter((id) => G.ENEMIES[id]);
    run.bosses = run.bosses || {};
    if (!list.includes(run.bosses[act])) run.bosses[act] = pick(list);
    return run.bosses[act];
  };

  R.enemyFor = function (type) {
    const pool = G.ACT_POOLS[R.run.act];
    if (type === 'boss') return R.bossOf(R.run.act);
    if (type === 'elite') return pick(pool.elite);
    const last = R.run.lastEnemy;
    let id;
    let guard = 0;
    do {
      id = pick(pool.normal);
    } while (id === last && guard++ < 10);
    R.run.lastEnemy = id;
    return id;
  };

  R.nextEvent = function () {
    const run = R.run;
    // une suite attendue (un souvenir assez vieux) passe en priorité
    const follow = G.EVENTS.filter((e) => e.requires && e.requires(R) && !run.seenEvents.includes(e.id));
    if (follow.length && rand() < 0.7) {
      const ev = pick(follow);
      run.seenEvents.push(ev.id);
      return ev;
    }
    const base = G.EVENTS.filter((e) => !e.requires && (!e.cond || e.cond(R)));
    let pool = base.filter((e) => !run.seenEvents.includes(e.id));
    if (!pool.length) {
      run.seenEvents = run.seenEvents.filter((id) => !base.some((e) => e.id === id));
      pool = base.slice();
    }
    const ev = pick(pool);
    run.seenEvents.push(ev.id);
    return ev;
  };

  /** Tous les effets actifs de la partie : reliques, pactes choisis, compétences apprises. */
  R.effects = function () {
    const run = R.run;
    const out = [];
    for (const id of run.relics) out.push(Object.assign({ relic: id }, G.RELICS[id]));
    for (const id of run.pacts || []) if (G.PACTS && G.PACTS[id]) out.push(G.PACTS[id]);
    if (run.mut && G.MUTATORS && G.MUTATORS[run.mut]) out.push(G.MUTATORS[run.mut]);
    for (const id of run.skills || []) if (G.SKILL_NODES && G.SKILL_NODES[id]) out.push(G.SKILL_NODES[id]);
    // vitraux sertis dans la rosace : agissent gratuitement au début de chaque combat
    for (const v of run.vitraux || []) {
      const def = v.on && G.VITRAUX[v.id];
      if (!def) continue;
      const lv = def.lv[v.lvl ? 1 : 0];
      out.push({
        relic: 'v:' + v.id,
        combatStart: (c) => {
          for (const k in lv.st) c.self(k, lv.st[k]);
          if (lv.fx) lv.fx(c);
        },
      });
    }
    for (const r of R.actRules()) out.push(Object.assign({ rule: r }, G.ACT_RULES[r]));
    // réputation : la Lumière apaise, l'Ombre rapporte
    const rep = run.rep || 0;
    if (rep >= 2) out.push({ altarHeal: 6 });
    if (rep <= -2) out.push({ goldMul: 0.2 });
    if (rep <= -4) out.push({ combatStart: (c) => c.self('force', 1) });
    return out;
  };

  // ---------------------------------------------------------------- vitraux
  /** Nombre d'alvéoles ouvertes dans la rosace : une par acte. */
  R.slotCount = () => (R.run.cycle ? 3 : Math.min(3, Math.max(1, R.run.act)));
  /** La rosace est complète (trois alvéoles serties, dont deux éveillées) : le gardien caché se montre au dernier gardien. */
  R.secretOpen = () => {
    const run = R.run;
    if (!run || run.daily || run.cycle) return false;
    const on = (run.vitraux || []).filter((v) => v.on);
    return on.length >= 3 && on.filter((v) => v.lvl).length >= 2;
  };
  R.equippedVitraux = () => (R.run.vitraux || []).filter((v) => v.on);
  R.hasVitrail = (id) => (R.run.vitraux || []).some((v) => v.id === id);
  R.vitrailLv = (v) => G.VITRAUX[v.id].lv[v.lvl ? 1 : 0];
  /** Ajoute un vitrail (serti tout de suite s'il reste une alvéole). Renvoie 'on', 'stored' ou null. */
  R.gainVitrail = function (id) {
    const run = R.run;
    if (!G.VITRAUX[id] || R.hasVitrail(id)) return null;
    run.vitraux = run.vitraux || [];
    const on = R.equippedVitraux().length < R.slotCount();
    run.vitraux.push({ id, lvl: 0, on });
    if (G.Meta) G.Meta.see('v', id);
    return on ? 'on' : 'stored';
  };
  R.toggleVitrail = function (i) {
    const v = R.run.vitraux[i];
    if (!v) return false;
    if (v.on) v.on = false;
    else if (R.equippedVitraux().length < R.slotCount()) v.on = true;
    else return false;
    R.save();
    return true;
  };
  R.autoEquip = function () {
    for (const v of R.run.vitraux || []) if (!v.on && R.equippedVitraux().length < R.slotCount()) v.on = true;
  };
  R.reviveVitrail = function (i) {
    const v = R.run.vitraux[i];
    if (v) v.lvl = 1;
  };
  /** Un vitrail à gagner après ce combat ? Toujours le premier, les élites et les gardiens ; parfois un combat ordinaire. */
  R.vitrailOffer = function (type) {
    if (!R.vitrailPool().length) return null;
    const first = !(R.run.vitraux || []).length;
    if (!(first || type === 'elite' || type === 'boss' || rand() < 0.13)) return null;
    const ch = R.vitrailChoices(2 + R.fxSum('vitrailChoices'));
    return ch.length ? ch : null;
  };
  R.vitrailPool = () => Object.keys(G.VITRAUX).filter((id) => G.VITRAUX[id].hero === R.run.hero && !R.hasVitrail(id) && !(G.Meta && G.Meta.lockedItem('vitrail', id)));
  /** Propose n vitraux différents (les peu communs sortent plus souvent). */
  R.vitrailChoices = function (n) {
    const pool = shuffle(R.vitrailPool());
    pool.sort((a, b) => (G.VITRAUX[a].rarity === 'r' ? 1 : 0) - (G.VITRAUX[b].rarity === 'r' ? 1 : 0) + (rand() - 0.5) * 1.2);
    return pool.slice(0, n);
  };

  // ---------------------------------------------------------------- réputation et suites d'événements
  R.REP_MAX = 6;
  /** Règles de l'acte en cours (audit 4.4) : posées par un événement, elles tombent à la fin de l'acte. */
  R.actRules = function () {
    const run = R.run;
    if (!run || !Array.isArray(run.actRules)) return [];
    return run.actRules.filter((r) => r.act === run.act && (r.cycle || 0) === (run.cycle || 0) && G.ACT_RULES[r.id]).map((r) => r.id);
  };
  R.addActRule = function (id) {
    const run = R.run;
    const def = G.ACT_RULES[id];
    if (!def) return '';
    const now = R.actRules();
    run.actRules = now.filter((x) => x !== id).map((x) => ({ id: x, act: run.act, cycle: run.cycle || 0 }));
    run.actRules.push({ id, act: run.act, cycle: run.cycle || 0 });
    R.save();
    return L`Règle de l’acte : ${def.name}. ${def.desc}`;
  };
  R.repName = (n) => (n >= 2 ? T('Lumière') : n <= -2 ? T('Ombre') : T('Équilibre'));
  R.addRep = function (n) {
    const run = R.run;
    const before = run.rep || 0;
    run.rep = Math.max(-R.REP_MAX, Math.min(R.REP_MAX, before + n));
    return run.rep - before;
  };
  R.setFlag = function (key, v) {
    R.run.flags = R.run.flags || {};
    R.run.flags[key] = { v, at: R.run.floor };
  };
  /** La valeur d'un souvenir, une fois au moins 3 étages écoulés (sinon rien). */
  R.flag = function (key) {
    const f = R.run.flags && R.run.flags[key];
    return f && R.run.floor - f.at >= 3 ? f.v : null;
  };
  R.clearFlag = function (key) {
    if (R.run.flags) delete R.run.flags[key];
  };
  const sumFx = (key) => R.effects().reduce((s, fx) => s + (fx[key] || 0), 0);
  R.fxSum = sumFx;
  R.energyPerTurn = () => 3 + sumFx('energy');
  R.drawPerTurn = () => Math.max(2, 5 + sumFx('drawMod'));

  // ================================================================== combat
  // Un combat oppose le héros à 1 à 3 ennemis. Les cartes visent la cible courante (this.e) ;
  // pactes, compétences et reliques passent tous par les mêmes « crochets » (R.effects()).
  // Pente des paliers, réglée avec tools/paliers.js pour qu'aucun palier ne divise par plus de deux le taux de
  // victoire du précédent (avant : les gardiens prenaient d'un coup 20 % de PV et 1 Force au palier 5, ÷4 à ÷6,5).
  G.BOSS_HP_STEPS = G.BOSS_HP_STEPS || [[5, 1.07], [7, 1.07]]; // [palier, PV des gardiens ×], cumulés
  G.BOSS_RAGE = G.BOSS_RAGE !== undefined ? G.BOSS_RAGE : 1; // palier 9 : Force gagnée en plus à mi-vie
  G.ALTAR_DIM = G.ALTAR_DIM || 0.2; // palier 4 : part des PV max soignée à l'autel (0,3 avant le palier 4)
  // second audit 4.2 : une part du danger du dernier gardien passe aux élites et aux meutes rudes des actes II et III,
  // pour que le chemin compte (réglé avec tools/balance.js : part des défaites hors gardiens)
  G.PRESSURE = G.PRESSURE || { 2: { hp: 1.05, dmg: 1.03 }, 3: { hp: 1.1, dmg: 1.06 } }; // [acte] : PV et dégâts ×
  G.LAST_BOSS_HP = G.LAST_BOSS_HP || 0.88; // PV des gardiens de l'acte III ×
  // rude3 : meute rude (audit 4.3), trois ennemis aguerris, nettement plus dangereux qu'une meute ordinaire
  const MINION = { pack2: { hp: 0.6, dmg: 0.6 }, pack3: { hp: 0.45, dmg: 0.45 }, escort: { hp: 0.3, dmg: 0.4 }, rude3: { hp: 0.5, dmg: 0.5 } };
  G.MINION = MINION;

  /**
   * PV d'un ennemi pour un tirage `roll` entre 0 et 1 (variante, meute, palier et boucle compris) :
   * la même règle sert à le créer et à l'annoncer sur la porte.
   */
  function enemyHp(def, roll, scale, mod, run) {
    let hp = Math.round(def.hp[0] + roll * (def.hp[1] - def.hp[0]));
    if (scale) hp = Math.max(6, Math.round(hp * scale.hp));
    if (mod === 'cuirasse') hp = Math.round(hp * 1.15);
    const press = G.PRESSURE[run.act];
    if (press && (def.elite || scale === MINION.rude3)) hp = Math.round(hp * press.hp);
    if (def.boss && run.act === 3) hp = Math.round(hp * G.LAST_BOSS_HP);
    hp = Math.round(hp * (G.HP_MUL || 1));
    const pal = run.palier || 0;
    if (pal >= 1) hp = Math.round(hp * 1.05);
    const cyc = run.cycle || 0;
    if (cyc) hp = Math.round(hp * R.cycleHp(cyc));
    // gardiens : le renfort monte par marches (paliers 5, 7 et 9) au lieu d'une falaise au palier 5
    if (def.boss) for (const [p, mul] of G.BOSS_HP_STEPS) if (pal >= p) hp = Math.round(hp * mul);
    return hp;
  }
  /** Fourchette [min, max] des PV qu'aura l'ennemi `id` derrière une porte (minion : 'pack2', 'pack3', 'escort'). */
  R.enemyHpRange = (id, minion, mod) => {
    const def = G.ENEMIES[id];
    const scale = minion ? MINION[minion] : null;
    return [enemyHp(def, 0, scale, mod, R.run), enemyHp(def, 1, scale, mod, R.run)];
  };

  function makeEnemy(id, idx, scale, mod, run) {
    const def = G.ENEMIES[id];
    const pal = run.palier || 0;
    const cyc = run.cycle || 0;
    const hp = enemyHp(def, rand(), scale, mod, run);
    const e = {
      uid: 'e' + idx, id, def, name: def.name, hp, maxHp: hp, block: 0,
      st: Object.assign({}, def.start || {}), intent: null, turn: idx, moveKey: null,
      minion: !!scale, dmgMul: scale ? scale.dmg : 1,
    };
    const press = G.PRESSURE[run.act];
    if (press && (def.elite || scale === MINION.rude3)) e.dmgMul *= press.dmg;
    if (mod === 'fervent') e.st.force = (e.st.force || 0) + (scale ? 1 : 2);
    if (pal >= 2 && def.elite) e.st.force = (e.st.force || 0) + 1;
    if (cyc) e.st.force = (e.st.force || 0) + R.cycleForce(cyc);
    if (mod === 'cuirasse') e.block = scale ? 5 : 10;
    if (pal >= 6 && !def.boss && !def.elite) e.block += scale ? 2 : 4;
    return e;
  }

  class Combat {
    /**
     * spec : identifiant d'ennemi, ou liste [{ id, minion: 'pack2' | 'pack3' | 'escort' }]
     * mod : variante de la porte (fervent, cuirasse, brume)
     */
    constructor(spec, emit, mod) {
      const run = R.run;
      const list = typeof spec === 'string' ? [{ id: spec }] : spec;
      this.emit = emit || (() => {});
      this.mod = mod || null;
      this.rng = rand;
      this.spec = list.map((s) => Object.assign({}, s));
      this.enemies = list.map((s, i) => {
        const e = makeEnemy(s.id, i, s.minion ? MINION[s.minion] : null, mod, run);
        if (s.spawned) e.spawnedBy = s.spawned;
        return e;
      });
      this.enemyId = this.enemies[0].id;
      this.target = 0;
      this.p = { hp: run.hp, maxHp: run.maxHp, block: 0, st: {} };
      this.pile = shuffle(run.deck.map((c) => Object.assign({}, c)));
      this.hand = [];
      this.discard = [];
      this.exhausted = [];
      this.ink = 0;
      this.turn = 0;
      this.prism = [];
      this.eclat = false;
      this.dormant = 0; // Encre dormante déposée dans la rosace
      this.awake = null; // la rosace s'est éveillée ce tour (pastille Pouvoir allumée d'avance) : 'ink'
      this.stats = { played: 0, dealt: 0, atkTurn: 0, playedTurn: 0, burn: 0, paid: 0, maxBlock: 0, hpLost: 0, cards: {} };
      this.killed = [];
      this.hidden = mod === 'brume';
      this.stolen = 0;
      this.over = false;
      this.won = false;
      this.hpLowUsed = false;
      this.lastAtk = null; // dernière attaque jouée (le Lecteur sans yeux la recopie)
      this.reform = null; // éclats d'une gardienne brisée : { uid, turns }
      this.bonusRelic = 0; // reliquaire ouvert à temps
      for (const e of this.enemies) this.effectHook('enemySpawn', e);
    }

    // ----- ennemis et cible
    get e() {
      const t = this.enemies[this.target];
      if (t && t.hp > 0 && !t.away) return t;
      const alive = this.enemies.find((x) => x.hp > 0 && !x.away);
      return alive || this.enemies[0];
    }
    alive() {
      return this.enemies.filter((x) => x.hp > 0 && !x.away);
    }
    setTarget(uid) {
      const i = this.enemies.findIndex((x) => x.uid === uid && x.hp > 0 && !x.away);
      if (i >= 0) this.target = i;
    }

    start() {
      this.effectHook('combatStart');
      this.startTurn();
    }

    /** Reliques, pactes et compétences réagissent aux moments du combat. */
    effectHook(name, ...args) {
      for (const fx of R.effects()) {
        if (!fx[name]) continue;
        const sig = () => JSON.stringify([this.p.block, this.p.hp, this.p.st, this.e.st, this.ink, this.hand.length, this.dormant, this.prism.length, this.alive().map((e) => e.st.brulure || 0)]);
        const before = fx.relic ? sig() : '';
        fx[name](this, ...args);
        if (fx.relic && sig() !== before) this.emit({ t: 'relic', id: fx.relic });
      }
    }
    relicHook(name, ...args) {
      this.effectHook(name, ...args);
    }

    // ----- API utilisée par les cartes, reliques, fioles
    attack(base, hits, drain) {
      // renvoie les dégâts réellement infligés (hors Armure) ; drain = part rendue en PV
      const before = this.stats.dealt;
      const tgt = this.e;
      for (let i = 0; i < (hits || 1); i++) {
        if (tgt.hp <= 0) break;
        this.damage(this.p, tgt, base, true, i);
      }
      const dealt = this.stats.dealt - before;
      if (drain && dealt > 0 && this.p.hp > 0) this.heal(Math.floor(dealt * drain));
      return dealt;
    }
    /** Frappe tous les ennemis vivants. */
    attackAll(base, hits) {
      for (const e of this.alive()) {
        for (let i = 0; i < (hits || 1); i++) if (e.hp > 0) this.damage(this.p, e, base, true, i);
      }
    }
    payHp(n) {
      if (n <= 0) return;
      this.p.hp = Math.max(0, this.p.hp - n);
      this.stats.paid += n;
      this.stats.hpLost += n;
      this.emit({ t: 'pay', n });
      if (this.p.st.soif && this.capOk('soif') && !(this.p.st.soifOnce && this.soifUsed)) {
        this.soifUsed = true;
        this.self('force', this.p.st.soif);
      }
      this.checkLow();
      this.checkEnd();
      if (this.p.st.transe && !this.over && this.capOk('transe')) this.draw(this.p.st.transe);
      if (this.p.st.hemorragie && !this.over) this.pierce(Math.floor(n / this.p.st.hemorragie));
      if (this.p.st.sangDormant && !this.over && this.capOk('sangDormant')) this.dormantAdd(this.p.st.sangDormant);
      if (!this.over) this.effectHook('paid', n);
    }
    /** Verse de l'Encre dormante dans la rosace (au plus G.ROSACE.cap gouttes) ; renvoie ce qui a été versé. */
    dormantAdd(n) {
      const RS = G.ROSACE || {};
      if (!RS.need || !(n > 0)) return 0;
      const before = this.dormant;
      this.dormant = Math.min(RS.cap || RS.need, this.dormant + n);
      if (this.dormant > before) this.emit({ t: 'dormant', n: this.dormant - before, total: this.dormant, by: 'card' });
      return this.dormant - before;
    }
    /** Nombre de vitraux sertis dans la rosace (les cartes « par vitrail serti »). */
    vitraux() {
      return R.equippedVitraux().length;
    }
    addToHand(id, n) {
      for (let i = 0; i < (n || 1); i++) {
        if (this.hand.length >= 8) break;
        const c = newCard(id);
        c.temp = true;
        this.hand.push(c);
        this.emit({ t: 'draw', card: c });
      }
    }
    burn() {
      return this.e.st.brulure || 0;
    }
    pierce(n) {
      this.hit(this.e, n, false, 'pierce');
    }
    block(n) {
      if (n <= 0) return;
      this.p.block += n;
      this.stats.maxBlock = Math.max(this.stats.maxBlock, this.p.block);
      this.emit({ t: 'block', who: 'p', n });
      if (this.p.st.banniere && this.e.hp > 0) this.hit(this.e, this.p.st.banniere, false, 'banner');
    }
    apply(st, n, tgt) {
      const e = tgt || this.e;
      if (e.hp <= 0) return;
      e.st[st] = (e.st[st] || 0) + n;
      this.emit({ t: 'status', who: 'e', uid: e.uid, st, n });
      // Lentille d'ambre : la première Brûlure de chaque tour (ou les deux premières) en applique davantage
      if (st === 'brulure' && n > 0 && this.p.st.lentille && !this.inLens && this.capOk('lentille')) {
        this.inLens = true;
        this.apply('brulure', this.p.st.lentille, e);
        this.inLens = false;
      }
    }
    self(st, n) {
      this.p.st[st] = (this.p.st[st] || 0) + n;
      this.emit({ t: 'status', who: 'p', st, n });
    }
    draw(n) {
      for (let i = 0; i < n; i++) {
        if (this.hand.length >= 8) break;
        if (!this.pile.length) {
          if (!this.discard.length) break;
          this.pile = shuffle(this.discard);
          this.discard = [];
          this.rolled = true; // du hasard a été tiré : revenir en arrière donnerait un autre résultat
          this.emit({ t: 'reshuffle' });
        }
        const c = this.pile.pop();
        this.hand.push(c);
        this.emit({ t: 'draw', card: c });
      }
    }
    gainInk(n) {
      this.ink += n;
      this.emit({ t: 'ink', n });
      return true;
    }
    heal(n) {
      const before = this.p.hp;
      this.p.hp = Math.min(this.p.maxHp, this.p.hp + n);
      const gained = this.p.hp - before;
      this.emit({ t: 'heal', who: 'p', n: gained });
      if (this.p.st.transfusion && gained > 0) this.block(gained * this.p.st.transfusion);
    }
    enemyAttacks() {
      return !!(this.e.intent && this.e.intent.dmg);
    }

    // ----- dégâts
    /** Dégâts d'un coup. Pour un aperçu de plusieurs coups, i = rang du coup pour la Faiblesse de la source,
     * j = rang pour la Fêlure de la cible (les charges partent une à une). */
    calcDamage(src, tgt, base, isAttack, i, j) {
      let d = Math.round(base * (src.dmgMul || 1)) + (isAttack ? src.st.force || 0 : 0);
      if (isAttack) {
        if ((src.st.faib || 0) > (i || 0)) d -= G.FAIB_HIT;
        if ((tgt.st.fel || 0) > (j === undefined ? i || 0 : j)) d += G.FEL_HIT;
      }
      return Math.max(0, d);
    }
    /** Dégâts de chacun des coups d'une attaque à venir ; off = charges de Fêlure de la cible déjà promises à d'autres. */
    hitsOf(src, tgt, base, hits, off) {
      const out = [];
      for (let i = 0; i < (hits || 1); i++) out.push(this.calcDamage(src, tgt, base, true, i, (off || 0) + i));
      return out;
    }
    damage(src, tgt, base, isAttack, idx) {
      const d = this.calcDamage(src, tgt, base, isAttack);
      if (isAttack) {
        // une charge par coup : le verre fêlé cède, le bras affaibli se reprend
        if (src.st.faib) {
          src.st.faib--;
          this.emit({ t: 'weakHit', who: src === this.p ? 'p' : 'e', uid: src.uid, idx: idx || 0 });
        }
        if (tgt.st.fel) {
          tgt.st.fel--;
          this.emit({ t: 'crack', who: tgt === this.p ? 'p' : 'e', uid: tgt.uid, idx: idx || 0 });
        }
      }
      this.hit(tgt, d, isAttack, null, idx);
      if (isAttack) {
        const th = (tgt.st.epines || 0) + (tgt.st.epinesP || 0);
        if (th > 0 && src.hp > 0) this.hit(src, th, false, 'thorns', idx);
      }
    }
    hit(tgt, d, isAttack, kind, idx) {
      if (tgt.hp <= 0) return;
      const blocked = Math.min(tgt.block, d);
      tgt.block -= blocked;
      const dmg = d - blocked;
      tgt.hp = Math.max(0, tgt.hp - dmg);
      const who = tgt === this.p ? 'p' : 'e';
      if (who === 'e') this.stats.dealt += dmg;
      else this.stats.hpLost += dmg;
      this.emit({ t: 'hit', who, uid: tgt.uid, dmg, blocked, kind, idx: idx || 0 });
      if (who === 'e' && dmg > 0 && this.p.st.calice && this.p.hp > 0 && kind !== 'burn' && this.capOk('calice')) {
        this.p.hp = Math.min(this.p.maxHp, this.p.hp + this.p.st.calice);
      }
      if (who === 'p') this.checkLow();
      if (who === 'e' && tgt.hp > 0 && tgt.st.plomb && d > 0 && kind !== 'burn' && kind !== 'self') {
        tgt.block += tgt.st.plomb;
        this.emit({ t: 'block', who: 'e', uid: tgt.uid, n: tgt.st.plomb });
      }
      if (who === 'e' && tgt.hp > 0 && tgt.def.split && !tgt.splitDone && tgt.hp * 2 <= tgt.maxHp) this.split(tgt);
      if (who === 'e' && tgt.hp > 0 && tgt.def.phase2 && !tgt.phase2 && tgt.hp * 2 <= tgt.maxHp) this.enterPhase2(tgt);
      if (who === 'e' && tgt.hp <= 0) this.enemyDown(tgt);
      this.checkEnd();
    }

    /** Les coups et les enchaînements d'un ennemi : ceux de sa seconde phase s'ajoutent à ceux du départ. */
    movesOf(e) {
      return e.phase2 && e.def.phase2 ? Object.assign({}, e.def.moves, e.def.phase2.moves) : e.def.moves;
    }
    moveKeyOf(e) {
      if (e.phase2 && e.def.phase2 && e.def.phase2.ai) return e.def.phase2.ai(e, e.turn - (e.p2from || 0), this.rng);
      return e.def.ai(e, e.turn, this.rng);
    }
    /** À mi-vie, un gardien change de manière de se battre (et s'enrage un peu). */
    enterPhase2(e) {
      const p = e.def.phase2;
      e.phase2 = true;
      e.p2from = e.turn + 1; // le premier coup de la nouvelle phase est annoncé au tour suivant
      const buff = Object.assign({}, p.buff || {});
      if ((R.run.palier || 0) >= 9) buff.force = (buff.force || 0) + G.BOSS_RAGE;
      for (const k of Object.keys(buff)) {
        e.st[k] = (e.st[k] || 0) + buff[k];
        this.emit({ t: 'status', who: 'e', uid: e.uid, st: k, n: buff[k] });
      }
      this.emit({ t: 'phase', uid: e.uid, text: p.cry || '' });
      // le coup déjà annoncé ce tour reste : le nouveau jeu de coups commence au tour suivant (aucune surprise)
    }

    /** La gardienne se brise : elle s'efface et laisse place à ses éclats. */
    split(e) {
      e.splitDone = true;
      e.away = true;
      e.block = 0;
      const sp = e.def.split;
      const made = [];
      for (const id of sp.into) {
        const idx = this.enemies.length;
        this.spec.push({ id, spawned: e.uid });
        const n = makeEnemy(id, idx, null, this.mod, R.run);
        n.spawnedBy = e.uid;
        n.hp = n.maxHp = Math.max(8, Math.ceil(e.hp / sp.into.length));
        this.enemies.push(n);
        made.push(n);
        this.effectHook('enemySpawn', n);
        n.st.force = Math.max(n.st.force || 0, e.st.force || 0);
        this.rolled = true;
        n.moveKey = n.def.ai(n, n.turn, this.rng);
        n.intent = n.def.moves[n.moveKey];
      }
      this.reform = { uid: e.uid, turns: sp.turns };
      if (this.enemies[this.target] === e) this.target = this.enemies.indexOf(made[0]);
      this.emit({ t: 'split', uid: e.uid, ids: made.map((n) => n.uid), turns: sp.turns });
    }
    /** Fin du tour ennemi : les éclats encore debout se ressoudent au bout de quelques tours. */
    tickReform() {
      const r = this.reform;
      if (!r || this.over) return;
      r.turns--;
      const shards = this.enemies.filter((x) => x.spawnedBy === r.uid && x.hp > 0 && !x.away);
      if (!shards.length) {
        this.reform = null;
        return;
      }
      if (r.turns > 0) return;
      const m = this.enemies.find((x) => x.uid === r.uid);
      const sum = shards.reduce((t, x) => t + x.hp, 0);
      shards.forEach((x) => {
        x.away = true;
      });
      m.away = false;
      m.hp = Math.min(m.maxHp, sum + 10);
      m.block = 0;
      this.reform = null;
      this.target = this.enemies.indexOf(m);
      this.emit({ t: 'reform', uid: m.uid, from: shards.map((x) => x.uid) });
    }
    /** Le Lecteur sans yeux annonce la copie de ta dernière attaque. */
    refreshCopy() {
      for (const e of this.alive()) {
        const m = this.movesOf(e)[e.moveKey];
        if (!m || !m.copy) continue;
        const la = this.lastAtk;
        const dmg = Math.max(m.min || 3, la ? Math.round(la.dmg * m.copy) : 0);
        e.intent = Object.assign({}, m, { dmg, name: la && G.CARDS[la.id] ? `${m.name} : ${G.CARDS[la.id].name}` : m.name });
      }
    }
    /** Première fois du combat que les PV du héros passent sous la moitié (coup, PV payés, Brûlure). */
    checkLow() {
      const p = this.p;
      if (this.hpLowUsed || p.hp <= 0 || p.hp * 2 >= p.maxHp) return;
      this.hpLowUsed = true;
      this.effectHook('hpLow');
    }
    enemyDown(e) {
      if (this.killed.includes(e)) return;
      this.killed.push(e);
      this.emit({ t: 'enemyDeath', uid: e.uid, id: e.id });
      if (e.def.quickRelic && (e.st.scelle || 0) > 0) {
        this.bonusRelic++;
        this.emit({ t: 'opened', uid: e.uid });
      }
      for (const o of this.alive()) {
        if (o.st.veillee) {
          o.st.force = (o.st.force || 0) + o.st.veillee;
          this.emit({ t: 'status', who: 'e', uid: o.uid, st: 'force', n: o.st.veillee });
        }
      }
      if (this.p.st.cendres) for (const o of this.alive()) this.apply('brulure', this.p.st.cendres, o);
      this.effectHook('enemyKilled', e);
    }
    checkEnd() {
      if (this.over) return;
      if (!this.alive().length) {
        this.over = true;
        this.won = true;
        this.emit({ t: 'victory' });
      } else if (this.p.hp <= 0) {
        this.over = true;
        this.won = false;
        this.emit({ t: 'playerDeath' });
      }
    }

    previewDamage(base) {
      return this.calcDamage(this.p, this.e, base, true);
    }

    /** Effets limités par tour : `<clé>Cap` dans les états donne le nombre de déclenchements permis (0 = illimité). */
    capOk(key) {
      const lim = this.p.st[key + 'Cap'];
      if (!lim) return true;
      this.tcount = this.tcount || {};
      this.tcount[key] = (this.tcount[key] || 0) + 1;
      return this.tcount[key] <= lim;
    }

    // ----- tours
    startTurn() {
      this.turn++;
      const p = this.p;
      // l'Armure gagnée au début du combat (Écu de saphir, Écu renforcé, Gorgerin…) tient jusqu'au premier coup ennemi
      if (this.turn > 1) {
        if (p.st.remparts) p.block = Math.min(p.block, p.st.remparts);
        else if (!p.st.rempart) p.block = 0;
      }
      this.tcount = {};
      p.st.epines = 0;
      this.ink = R.energyPerTurn();
      if (p.st.veille) {
        this.ink += p.st.veille;
        p.st.veille = 0;
      }
      this.stats.atkTurn = 0;
      this.stats.sklTurn = 0;
      this.stats.playedTurn = 0;
      delete p.st.echoNext;
      this.prism = [];
      this.eclat = false;
      this.wakeRosace();
      if (p.st.furie && p.hp * 2 < p.maxHp) this.self('force', p.st.furie);
      if (p.st.martyre) this.block(p.st.martyre);
      if (p.st.ecuSerti && this.vitraux()) this.block(p.st.ecuSerti * this.vitraux());
      if (p.st.brasier && (!p.st.brasierEvery || this.turn % p.st.brasierEvery === 0)) this.apply('brulure', p.st.brasier);
      if (p.st.pacte) {
        this.payHp(p.st.pacte);
        this.gainInk(1);
      }
      if (p.st.veine && !this.over) {
        this.payHp(p.st.veine);
        if (!this.over) this.draw(1);
      }
      if (p.st.brulure > 0 && !this.over) {
        const b = p.st.brulure;
        const dmg = Math.min(p.hp, b);
        p.hp -= dmg;
        this.stats.hpLost += dmg;
        p.st.brulure = b - 1;
        this.emit({ t: 'hit', who: 'p', dmg, blocked: 0, kind: 'burn', idx: 0 });
        this.checkLow();
        this.checkEnd();
      }
      if (this.over) return;
      this.draw(Math.max(1, R.drawPerTurn() + (p.st.vigilance || 0)));
      this.effectHook('turnStart');
      this.chooseIntents();
      this.emit({ t: 'turnStart', turn: this.turn });
    }

    /** Début du tour : assez d'Encre dormante éveille la rosace, dont la pastille Pouvoir s'allume d'avance. */
    wakeRosace() {
      const RS = G.ROSACE || {};
      this.awake = null;
      // Lame de lumière, Veine ouverte, Canne du verrier : de l'Encre dormante à chaque aube
      const dawn = (this.p.st.lumiere || 0) + (this.p.st.veine ? 1 : 0) + R.fxSum('dawn');
      if (RS.need && dawn) {
        const n = Math.min(dawn, Math.max(0, (RS.cap || RS.need) - this.dormant));
        if (n > 0) {
          this.dormant += n;
          this.emit({ t: 'dormant', n, total: this.dormant, by: 'lumiere' });
        }
      }
      const need = this.needOf();
      if (need && this.dormant >= need) {
        this.dormant -= need;
        this.awake = 'ink';
      }
      if (this.awake) {
        this.prism = ['pow'];
        this.emit({ t: 'awake', by: this.awake });
        this.effectHook('awake');
      }
    }
    chooseIntents() {
      for (const e of this.alive()) {
        const key = this.moveKeyOf(e);
        e.moveKey = key;
        e.intent = this.movesOf(e)[key];
      }
      this.refreshCopy();
    }
    chooseIntent() {
      this.chooseIntents();
    }

    /** Tout premier combat, guidé : deux Attaques et deux cartes d'Armure au bout de la pioche (tirées en premier),
     * et une seule goutte d'Encre gardée éveille la rosace. Avant start(). Rejoué par tools/premier-eclat.js. */
    guided() {
      const take = (f, n) => {
        const got = [];
        for (let i = this.pile.length - 1; i >= 0 && got.length < n; i--) if (f(this.pile[i])) got.push(this.pile.splice(i, 1)[0]);
        return got;
      };
      const atk = take((k) => G.CARDS[k.id].type === 'atk', 2);
      const blk = take((k) => G.CARDS[k.id].type === 'skl' && G.cardVals(k).b > 0, 2);
      this.pile.push(...atk, ...blk);
      this.rosaceNeed = 1;
    }
    /** Gouttes d'Encre dormante qui éveillent la rosace dans ce combat (le combat guidé n'en demande qu'une). */
    needOf() {
      const RS = G.ROSACE || {};
      return RS.need ? this.rosaceNeed || RS.need : 0;
    }
    /** Allume une pastille de la rosace (atk, skl, pow) ; la troisième du tour fait jaillir l'Éclat. */
    lightPrism(k) {
      if ((k !== 'atk' && k !== 'skl' && k !== 'pow') || this.prism.includes(k)) return;
      this.prism.push(k);
      if (this.prism.length === 3 && !this.eclat && !this.over) {
        this.eclat = true;
        this.stats.eclats = (this.stats.eclats || 0) + 1;
        // à l'écran : le joueur choisit (+1 Encre ou +4 Armure) ; sans interface (bot, tests) : +1 Encre
        if (R.fxSum('eclatBoth')) {
          this.gainInk(1);
          this.block(4);
        } else if (this.askEclat) this.eclatPending = true;
        else this.gainInk(1);
        this.emit({ t: 'eclat' });
        this.onEclat();
        if (!this.over) this.effectHook('eclat');
      }
    }
    /** Un Éclat vient de jaillir : les Pouvoirs de la rosace répondent. */
    onEclat() {
      const st = this.p.st;
      if (this.over) return;
      if (st.voeu) this.block(st.voeu);
      if (st.coeurVerre) this.heal(st.coeurVerre);
      if (st.grimoire) this.draw(st.grimoire);
      if (st.riteEcarlate) this.self('force', st.riteEcarlate);
      if (st.encreFeu) for (const e of this.alive()) this.apply('brulure', st.encreFeu, e);
      if (st.rosaceGuerre) {
        for (const e of this.alive()) if (!this.over) this.hit(e, st.rosaceGuerre, false, 'rosace');
        this.checkEnd();
      }
    }

    /** Choix de l'Éclat : 'ink' (+1 Encre) ou 'block' (+4 Armure). */
    resolveEclat(kind) {
      if (!this.eclatPending) return;
      this.eclatPending = false;
      if (kind === 'block') this.block(4);
      else this.gainInk(1);
    }

    canPlay(card) {
      const cost = G.cardCost(card);
      const hp = G.cardHp(card);
      return !this.over && !this.eclatPending && cost >= 0 && cost <= this.ink && (!hp || this.p.hp > hp);
    }

    play(card) {
      if (!this.canPlay(card)) return false;
      const def = G.CARDS[card.id];
      this.ink -= G.cardCost(card);
      this.hand = this.hand.filter((c) => c !== card);
      this.stats.played++;
      this.stats.cards[card.id] = (this.stats.cards[card.id] || 0) + 1;
      R.run.stats.cards++;
      if (def.type === 'atk') this.stats.atkTurn++;
      const hp = G.cardHp(card);
      if (hp) this.payHp(hp);
      const vals = G.cardVals(card);
      if (def.type === 'atk' && vals.d) this.lastAtk = { id: card.id, dmg: vals.d };
      // pastilles que la carte allume : son type, ou plusieurs pour les cartes doubles (prism), lues avant qu'elle agisse
      const kinds = typeof def.prism === 'function' ? def.prism(this) : def.prism || [def.type];
      // Écho de verre : la prochaine Attaque ou Technique de ce tour est jouée deux fois (pas la carte qui le donne)
      const echoBefore = this.p.st.echoNext || 0;
      const run = () => {
        def.play(this, vals);
        // effets ajoutés par une variante d'amélioration
        if (this.over) return;
        if (vals.Q) this.draw(vals.Q);
        if (vals.A) this.block(vals.A);
        if (vals.E) this.self('epines', vals.E);
        if (vals.F) this.apply('fel', vals.F);
        if (vals.W) this.apply('faib', vals.W);
        if (vals.B) this.apply('brulure', vals.B);
        if (vals.H) this.heal(vals.H);
      };
      run();
      const st = this.p.st;
      const once = echoBefore > 0 && def.type !== 'pow';
      if (once) st.echoNext = Math.max(0, (st.echoNext || 0) - 1);
      const dbl = once || (st.echo && this.stats.playedTurn < st.echo) || (this.stats.playedTurn === 0 && ((st.echoEven && this.turn % 2 === 0) || (st.echoSecond && this.turn === 2)));
      if (dbl && def.type !== 'pow' && !this.over) {
        this.emit({ t: 'echo', card });
        run();
      }
      if (def.type === 'atk' && this.stats.atkTurn === 1 && this.p.st.etendard && !this.over) this.pierce(this.p.st.etendard);
      if (def.type === 'skl') {
        this.stats.sklTurn = (this.stats.sklTurn || 0) + 1;
        if (this.stats.sklTurn === 1 && this.p.st.verset && !this.over) this.draw(this.p.st.verset);
      }
      this.stats.playedTurn++;
      // rosace du tour : une Attaque, une Technique et un Pouvoir joués dans le même tour = Éclat (+1 Encre)
      for (const k of kinds) this.lightPrism(k);
      // transformation de la carte (bénédiction)
      const ench = card.ench && G.ENCH[card.ench];
      if (ench && ench.onPlay && !this.over) ench.onPlay(this);
      if (def.type === 'skl' && this.p.st.braise && !this.over && this.capOk('braise')) this.apply('brulure', this.p.st.braise);
      if (def.type === 'pow') this.emit({ t: 'power', card });
      else if (def.exhaust || card.temp || (ench && ench.exhaust)) {
        this.exhausted.push(card);
        this.emit({ t: 'exhaust', card });
      } else this.discard.push(card);
      if (!this.over) this.effectHook('cardPlayed', card);
      this.refreshCopy();
      return true;
    }

    endTurn() {
      for (const c of this.hand) {
        if (c.id === 'blessure') this.hit(this.p, 2, false, 'curse');
      }
      // Braise en veille : garder de l'Encre pour demain brûle déjà les ennemis
      if (this.p.st.braiseVeille && this.ink > 0 && !this.over) for (const e of this.alive()) this.apply('brulure', this.p.st.braiseVeille, e);
      // l'Encre qu'on n'a pas dépensée n'est pas perdue : elle se dépose dans la rosace
      const RS = G.ROSACE || {};
      if (RS.need && this.ink > 0 && !this.over && !R.fxSum('noDormant')) {
        const before = this.dormant;
        this.dormant = Math.min(RS.cap || RS.need, this.dormant + this.ink);
        if (this.dormant > before) this.emit({ t: 'dormant', n: this.dormant - before, total: this.dormant });
      }
      if (this.p.st.croisade && this.p.block > 0 && !this.over) this.pierce(Math.floor(this.p.block / this.p.st.croisade));
      // les cartes « Tenaces » restent en main
      const keep = this.hand.filter((c) => c.ench === 'tenace');
      this.discard.push(...this.hand.filter((c) => c.ench !== 'tenace'));
      this.hand = keep;
      this.decay(this.p);
    }

    /** Fêlure et Faiblesse ne s'usent plus avec les tours : chaque coup en consomme une (voir damage). */
    decay() {}

    enemyTurn() {
      if (this.over) return;
      this.enemyActing = true;
      try {
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.away || this.over) continue;
          this.enemyAct(e);
        }
      } finally {
        this.enemyActing = false;
      }
      this.tickReform();
    }

    enemyAct(e) {
      e.block = 0;
      if (e.st.brulure > 0) {
        const b = e.st.brulure;
        const dmg = Math.min(e.hp, b);
        e.hp = Math.max(0, e.hp - b);
        this.stats.dealt += dmg;
        this.stats.burn += dmg;
        this.emit({ t: 'hit', who: 'e', uid: e.uid, dmg, blocked: 0, kind: 'burn', idx: 0 });
        // Éclipse : la Brûlure ne baisse qu'un tour sur deux
        e.st.brulure = this.p.st.eclipse && e.turn % (this.p.st.eclipse + 1) !== 0 ? b : b - 1;
        if (e.hp <= 0) this.enemyDown(e);
        this.checkEnd();
        if (this.over || e.hp <= 0) return;
      }
      const m = e.intent;
      if (!m) return;
      this.emit({ t: 'enemyMove', uid: e.uid, move: m });
      if (m.selfDmg) this.hit(e, m.selfDmg, false, 'self');
      if (this.over || e.hp <= 0) return;
      if (m.block) {
        e.block += m.block;
        this.emit({ t: 'block', who: 'e', uid: e.uid, n: m.block });
      }
      if (m.buff) for (const k in m.buff) {
        e.st[k] = (e.st[k] || 0) + m.buff[k];
        this.emit({ t: 'status', who: 'e', uid: e.uid, st: k, n: m.buff[k] });
      }
      if (m.dmg) {
        for (let i = 0; i < (m.hits || 1); i++) {
          if (this.over) break;
          this.damage(e, this.p, m.dmg, true, i);
        }
      }
      if (this.over) return;
      if (m.debuff) for (const k in m.debuff) {
        this.p.st[k] = (this.p.st[k] || 0) + m.debuff[k];
        this.emit({ t: 'status', who: 'p', st: k, n: m.debuff[k] });
      }
      if (m.steal && R.run.gold > 0) {
        const n = Math.min(R.run.gold, m.steal);
        R.run.gold -= n;
        this.stolen += n;
        this.emit({ t: 'steal', n });
      }
      if (m.curse) {
        for (let i = 0; i < (m.n || 1); i++) {
          const k = newCard(m.curse);
          if (m.curseTo === 'pile') this.pile.splice(Math.floor(this.rng() * (this.pile.length + 1)), 0, k);
          else this.discard.push(k);
        }
        this.emit({ t: 'curse', id: m.curse, n: m.n || 1, to: m.curseTo || 'discard' });
      }
      if (e.st.rituel) e.st.force = (e.st.force || 0) + e.st.rituel;
      if (e.st.scelle) e.st.scelle--;
      this.decay(e);
      e.turn++;
    }

    /** Joue la carte sur une copie du combat, sans effet réel : sert à l'aperçu. */
    simulate(card) {
      const s = Object.create(Combat.prototype);
      Object.assign(s, this);
      s.emit = () => {};
      s.p = Object.assign({}, this.p, { st: Object.assign({}, this.p.st) });
      s.enemies = this.enemies.map((e) => Object.assign({}, e, { st: Object.assign({}, e.st) }));
      s.killed = [];
      s.spec = this.spec.slice();
      s.reform = this.reform && Object.assign({}, this.reform);
      s.pile = this.pile.slice();
      s.prism = this.prism.slice();
      s.hand = this.hand.slice();
      s.discard = this.discard.slice();
      s.exhausted = this.exhausted.slice();
      s.stats = Object.assign({}, this.stats, { cards: {} });
      const run = R.run;
      const saved = { gold: run.gold, cards: run.stats.cards, hp: run.hp };
      const inst = s.hand.find((k) => k.uid === card.uid);
      if (inst) s.play(inst);
      run.gold = saved.gold;
      run.stats.cards = saved.cards;
      run.hp = saved.hp;
      return {
        enemies: s.enemies.map((e) => ({ uid: e.uid, hp: e.hp, block: e.block })),
        eHp: s.e.hp,
        eBlock: s.e.block,
        pBlock: s.p.block,
        pHp: s.p.hp,
      };
    }

    usePotion(idx) {
      const id = R.run.potions[idx];
      const pot = G.POTIONS[id];
      if (!pot || this.over) return false;
      R.removePotion(idx);
      this.emit({ t: 'potion', id });
      pot.use(this);
      R.meta.stats && (R.meta.stats.potions = (R.meta.stats.potions || 0) + 1);
      return true;
    }

    /** Dégâts que le héros va subir ce tour si l'Armure ne change pas. */
    incoming(extraBlock) {
      if (this.hidden) return 0;
      return Math.max(0, this.incomingRaw() - this.p.block - (extraBlock || 0));
    }
    incomingRaw() {
      let total = 0;
      let off = 0; // les premiers coups consomment la Fêlure du héros, ennemi après ennemi
      for (const e of this.alive()) {
        const m = e.intent;
        if (!m || !m.dmg) continue;
        for (const d of this.hitsOf(e, this.p, m.dmg, m.hits, off)) total += d;
        off += m.hits || 1;
      }
      return total;
    }

    intentInfo(e) {
      e = e || this.e;
      const m = e.intent;
      if (!m || e.hp <= 0) return null;
      if (this.hidden) return { name: T('Intention voilée'), kinds: ['hidden'] };
      const out = { name: m.name, kinds: [] };
      if (m.dmg) {
        out.kinds.push('atk');
        // les charges de Fêlure du héros promises aux ennemis qui frappent avant celui-ci
        let off = 0;
        for (const o of this.alive()) {
          if (o === e) break;
          if (o.intent && o.intent.dmg) off += o.intent.hits || 1;
        }
        out.dmgs = this.hitsOf(e, this.p, m.dmg, m.hits, off);
        out.dmg = out.dmgs[0];
        out.hits = m.hits || 1;
        out.total = out.dmgs.reduce((a, b) => a + b, 0);
        out.even = out.dmgs.every((d) => d === out.dmg);
      }
      if (m.block) out.kinds.push('def');
      if (m.buff) out.kinds.push('buff');
      if (m.debuff) out.kinds.push('debuff');
      if (m.curse) out.kinds.push('curse');
      if (m.steal) out.kinds.push('debuff');
      return out;
    }

    finish() {
      R.run.hp = Math.max(this.won ? 1 : 0, this.p.hp);
      R.run.maxHp = this.p.maxHp;
    }
  }

  // ----- photo du combat pour reprendre exactement où l'on en était
  Combat.prototype.snapshot = function () {
    const strip = (cards) => cards.map((c) => ({ id: c.id, up: c.up, ub: c.ub || undefined, uid: c.uid, temp: c.temp || undefined, ench: c.ench || undefined }));
    return {
      v: 2,
      spec: this.spec,
      enemyId: this.enemyId,
      mod: this.mod,
      target: this.target,
      p: { hp: this.p.hp, maxHp: this.p.maxHp, block: this.p.block, st: Object.assign({}, this.p.st) },
      enemies: this.enemies.map((e) => ({ hp: e.hp, maxHp: e.maxHp, block: e.block, st: Object.assign({}, e.st), turn: e.turn, moveKey: e.moveKey, away: e.away || undefined, splitDone: e.splitDone || undefined, phase2: e.phase2 || undefined, p2from: e.p2from || undefined })),
      killedIdx: this.killed.map((e) => this.enemies.indexOf(e)),
      pile: strip(this.pile),
      hand: strip(this.hand),
      discard: strip(this.discard),
      exhausted: strip(this.exhausted),
      ink: this.ink,
      prism: this.prism.slice(),
      dormant: this.dormant || undefined,
      rosaceNeed: this.rosaceNeed || undefined,
      awake: this.awake || undefined,
      eclat: this.eclat,
      eclatPending: this.eclatPending || undefined,
      turn: this.turn,
      stats: Object.assign({}, this.stats, { cards: Object.assign({}, this.stats.cards) }),
      hidden: this.hidden,
      stolen: this.stolen,
      hpLowUsed: this.hpLowUsed,
      lastAtk: this.lastAtk,
      reform: this.reform,
      bonusRelic: this.bonusRelic,
    };
  };
  Combat.restore = function (snap, emit) {
    // version 1 : un seul ennemi, sous snap.e
    const spec = snap.spec || [{ id: snap.enemyId }];
    const enemies = snap.enemies || [snap.e];
    const c = new Combat(spec, emit, snap.mod);
    Object.assign(c.p, snap.p);
    c.p.st = Object.assign({}, snap.p.st);
    c.enemies.forEach((e, i) => {
      const s = enemies[i];
      if (!s) return;
      Object.assign(e, { hp: s.hp, maxHp: s.maxHp, block: s.block, st: Object.assign({}, s.st), turn: s.turn, moveKey: s.moveKey, away: !!s.away, splitDone: !!s.splitDone, phase2: !!(s.phase2 && e.def.phase2), p2from: Math.max(0, Math.min(1e4, Number(s.p2from) || 0)) });
      e.intent = c.movesOf(e)[s.moveKey] || null;
    });
    c.killed = (snap.killedIdx || []).map((i) => c.enemies[i]).filter(Boolean);
    c.target = snap.target || 0;
    c.pile = snap.pile.slice();
    c.hand = snap.hand.slice();
    c.discard = snap.discard.slice();
    c.exhausted = snap.exhausted.slice();
    c.ink = snap.ink;
    c.prism = Array.isArray(snap.prism) ? snap.prism.filter((t) => t === 'atk' || t === 'skl' || t === 'pow') : [];
    c.dormant = Math.max(0, Math.min(9, Number(snap.dormant) || 0));
    if (snap.rosaceNeed === 1) c.rosaceNeed = 1;
    c.awake = snap.awake === 'ink' ? 'ink' : null;
    c.eclat = !!snap.eclat;
    c.eclatPending = !!snap.eclatPending;
    c.turn = snap.turn;
    c.stats = Object.assign(c.stats, snap.stats);
    c.stats.cards = Object.assign({}, (snap.stats && snap.stats.cards) || {});
    c.hidden = snap.hidden;
    c.stolen = snap.stolen || 0;
    c.hpLowUsed = snap.hpLowUsed;
    c.lastAtk = snap.lastAtk || null;
    c.reform = snap.reform ? Object.assign({}, snap.reform) : null;
    c.bonusRelic = snap.bonusRelic || 0;
    c.refreshCopy();
    return c;
  };

  G.Combat = Combat;
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
