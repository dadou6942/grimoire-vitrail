/* Grimoire de Vitrail — plateformes (audit 10.2 et 10.3).
 * - Édition : « complete » (tout le jeu, la version web), « essai » (l'acte I offert, puis un achat
 *   unique débloque la suite : applications mobiles) ou « demo » (l'acte I, puis un lien vers la page
 *   Steam : démo de Next Fest). Réglée par config.js ; ?edition=essai ou ?edition=demo la fait
 *   essayer dans le navigateur (ce paramètre ne peut que restreindre le jeu).
 * - Pont natif : les enveloppes desktop/ (Steam) et mobile/ (Capacitor) exposent window.GrimoireNative
 *   { buy, owned, restore, achievement, openUrl, saveFile, loadFile } ; chaque fonction est facultative.
 *   Sans pont (le navigateur), ces fonctions ne font rien.
 * - Sauvegardes en fichiers (audit 6.4) : avec saveFile et loadFile (Steam), chaque sauvegarde est
 *   recopiée dans un fichier que le nuage automatique de Steam synchronise.
 * - Bilans de partie anonymes : seulement si le joueur les a acceptés (réglage « Bilans anonymes »,
 *   désactivé par défaut). Ils restent sur l'appareil, et ne sont envoyés que si une adresse est
 *   réglée dans config.js. Aucun identifiant : héros, palier, salle de la défaite, cartes prises. */
(function (G) {
  'use strict';
  const P = (G.Platform = {});
  const cfg = window.GRIMOIRE_EDITION || {};
  const tele = window.GRIMOIRE_TELEMETRY || {};
  const KINDS = ['complete', 'essai', 'demo'];
  const UNLOCK_KEY = 'grimoire-vitrail.unlocked';
  const LOG_KEY = 'grimoire-vitrail.reports';
  const LOG_MAX = 40;
  const native = () => window.GrimoireNative || null;
  const get = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const set = (k, v) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* stockage plein ou interdit : tant pis */
    }
  };

  // ---------------------------------------------------------------- édition
  let kind = KINDS.includes(cfg.kind) ? cfg.kind : 'complete';
  try {
    const q = new URLSearchParams(location.search).get('edition');
    if (kind === 'complete' && KINDS.includes(q)) kind = q;
  } catch {
    /* pas d'adresse (outils en Node) */
  }
  P.edition = () => kind;
  /** Jeu complet : édition complète, ou essai débloqué par l'achat. */
  P.unlocked = () => kind === 'complete' || (kind === 'essai' && get(UNLOCK_KEY) === '1');
  /** Dernier acte jouable (l'acte I dans l'essai et la démo). */
  P.lastAct = () => (P.unlocked() ? Infinity : Math.max(1, Number(cfg.lastAct) || 1));
  P.actAllowed = (act) => act <= P.lastAct();
  P.wishlistUrl = () => String(cfg.wishlistUrl || '');
  /** L'achat est possible : édition d'essai dans une application qui sait vendre. */
  P.canBuy = () => kind === 'essai' && !P.unlocked() && !!(native() && native().buy);
  const grant = () => {
    set(UNLOCK_KEY, '1');
    if (G.UI && G.UI.onUnlocked) G.UI.onUnlocked();
    return true;
  };
  /** Achat unique du jeu complet ; renvoie true si le jeu est débloqué. */
  P.buy = async function () {
    if (P.unlocked()) return true;
    const n = native();
    if (!n || !n.buy) return false;
    try {
      return (await n.buy()) ? grant() : false;
    } catch {
      return false;
    }
  };
  /** Restaure un achat fait sur un autre appareil du même compte de la boutique.
   *  silent : simple vérification au lancement, sans fenêtre de la boutique. */
  P.restore = async function (silent) {
    if (P.unlocked()) return true;
    const n = native();
    const fn = n && (silent ? n.owned : n.restore || n.owned);
    if (!fn) return false;
    try {
      return (await fn.call(n)) ? grant() : false;
    } catch {
      return false;
    }
  };
  /** Ouvre un lien hors du jeu (la page Steam, par exemple). */
  P.openUrl = function (url) {
    if (!url) return;
    const n = native();
    if (n && n.openUrl) return n.openUrl(url);
    window.open(url, '_blank', 'noopener');
  };
  /** Succès obtenu : transmis à Steam quand le jeu tourne dans l'enveloppe Steam. */
  P.achievement = function (id) {
    const n = native();
    if (!n || !n.achievement) return;
    try {
      n.achievement(String(id));
    } catch {
      /* Steam absent : le succès reste dans le grimoire */
    }
  };
  // au lancement, l'application peut confirmer un achat déjà fait (réinstallation, autre appareil)
  if (kind === 'essai' && !P.unlocked()) setTimeout(() => P.restore(true), 0);

  // ---------------------------------------------------------------- bilans de partie anonymes
  P.telemetryUrl = () => String(tele.url || '');
  P.consent = () => !!(G.UI && G.UI.settings && G.UI.settings.telemetry);
  P.reports = function () {
    try {
      const list = JSON.parse(get(LOG_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };
  P.clearReports = () => set(LOG_KEY, null);
  /** Cartes prises pendant la partie : le paquet moins le paquet de départ (« + » : améliorée). */
  P.cardsTaken = function (run) {
    const start = {};
    const h = G.HEROES[run.hero];
    for (const id of (h && h.deck) || []) start[id] = (start[id] || 0) + 1;
    const bd = G.buildOf ? G.buildOf(run.hero, run.build) : null;
    if (bd) {
      for (const id of bd.remove) start[id] = (start[id] || 0) - 1;
      for (const id of bd.add) start[id] = (start[id] || 0) + 1;
    }
    const out = [];
    for (const c of run.deck || []) {
      if (start[c.id] > 0) start[c.id]--;
      else out.push(c.id + (c.up ? '+' : ''));
    }
    return out.sort();
  };
  /** Le bilan d'une partie : rien qui permette d'identifier le joueur ou son appareil. */
  P.summary = function (run, outcome, killer) {
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    return {
      format: 1,
      version: window.GRIMOIRE_VERSION || '',
      edition: kind,
      lang: (G.I18N && G.I18N.lang) || 'fr',
      input: coarse ? 'touch' : 'mouse',
      hero: run.hero,
      palier: run.palier || 0,
      mutator: run.mut || null,
      pacts: (run.pacts || []).length,
      daily: !!run.daily,
      outcome,
      act: run.act,
      cycle: run.cycle || 0,
      floor: run.floor,
      room: outcome === 'loss' && run.pending ? run.pending.type : null,
      killer: outcome === 'loss' ? killer || null : null,
      minutes: Math.round((run.stats && run.stats.time ? run.stats.time : 0) / 6) / 10,
      taken: P.cardsTaken(run),
      relics: (run.relics || []).slice(),
      vitraux: (run.vitraux || []).map((v) => v.id + (v.lvl ? '+' : '')),
    };
  };
  // ---------------------------------------------------------------- sauvegardes en fichiers (audit 6.4)
  // Dans l'enveloppe Steam, la progression et la partie en cours sont recopiées dans deux fichiers
  // (saves/meta.json et saves/run.json) que le nuage automatique de Steam synchronise d'un ordinateur à
  // l'autre. Au lancement, on relit ces fichiers et on fusionne ce qu'ils ont de plus récent, comme pour le
  // compte en ligne : les acquis se cumulent, la partie la plus récente l'emporte. Une partie finie
  // laisse dans run.json la date de sa fin, pour qu'un autre ordinateur ne la fasse pas revivre.
  P.fileSaves = function () {
    const n = native();
    return !!(n && typeof n.saveFile === 'function' && typeof n.loadFile === 'function');
  };
  /** Où vit la progression : 'files' (nuage Steam), 'cloud' (compte en ligne), 'app' (application) ou 'browser'. */
  P.storage = function () {
    if (P.fileSaves()) return 'files';
    if (G.Cloud && G.Cloud.enabled() && G.Cloud.loggedIn()) return 'cloud';
    return native() ? 'app' : 'browser';
  };
  const written = {};
  let saveTimer = null;
  let clearedAt = 0;
  const hidden = () => typeof document !== 'undefined' && document.hidden;
  function writeSaves() {
    clearTimeout(saveTimer);
    saveTimer = null;
    const R = G.Run;
    if (!P.fileSaves() || !R || !R.meta) return;
    const snap = R.snapshotAll();
    const files = { meta: JSON.stringify(snap.meta), run: JSON.stringify(snap.run || { none: true, at: clearedAt }) };
    for (const name in files) {
      if (written[name] === files[name]) continue;
      written[name] = files[name];
      const retry = () => {
        if (written[name] === files[name]) delete written[name];
      };
      try {
        Promise.resolve(native().saveFile(name, files[name])).then((ok) => ok === false && retry(), retry);
      } catch {
        retry();
      }
    }
  }
  /** Écrit tout de suite ce qui attendait (fermeture de la fenêtre, tests). */
  P.flushSaves = () => saveTimer && writeSaves();
  function onSave(what) {
    if (what === 'run' && !G.Run.hasSave()) clearedAt = Date.now();
    clearTimeout(saveTimer);
    // l'application passe en arrière-plan ou se ferme : on écrit tout de suite
    if (hidden()) writeSaves();
    else saveTimer = setTimeout(writeSaves, 1000);
  }
  const parse = (txt) => {
    try {
      const v = txt ? JSON.parse(txt) : null;
      return v && typeof v === 'object' ? v : null;
    } catch {
      return null;
    }
  };
  /** Au lancement, une fois les acquis du navigateur chargés : relit les fichiers, fusionne, puis
   *  recopie chaque sauvegarde. Renvoie true si les fichiers ont apporté quelque chose. */
  P.initSaves = async function () {
    if (!P.fileSaves()) return false;
    const R = G.Run;
    const n = native();
    let changed = false;
    try {
      const [metaTxt, runTxt] = await Promise.all([n.loadFile('meta'), n.loadFile('run')]);
      const meta = parse(metaTxt);
      const run = parse(runTxt);
      // en pleine partie, on ne remplace jamais la partie affichée : seuls les acquis sont fusionnés
      const inGame = !!(G.UI && G.UI.inGame && G.UI.inGame());
      const before = JSON.stringify(R.snapshotAll());
      if (run && run.none) {
        clearedAt = Number(run.at) || 0;
        const local = R.snapshotAll().run;
        // partie finie sur un autre ordinateur après la dernière sauvegarde d'ici : on la referme
        if (local && !inGame && (local.updatedAt || 0) < clearedAt) R.clear();
        R.applyRemote(meta, null);
      } else R.applyRemote(meta, inGame ? null : run);
      changed = JSON.stringify(R.snapshotAll()) !== before;
    } catch {
      /* fichiers absents ou illisibles : la sauvegarde du navigateur les remplacera */
    }
    R.listeners.push(onSave);
    writeSaves();
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', P.flushSaves);
    if (changed && G.UI && G.UI.onCloudPulled) G.UI.onCloudPulled();
    return changed;
  };

  /** Fin de partie : garde le bilan sur l'appareil et l'envoie si une adresse est réglée. */
  P.report = function (run, outcome, killer) {
    if (!run || !P.consent()) return null;
    const rep = P.summary(run, outcome, killer);
    set(LOG_KEY, JSON.stringify([rep].concat(P.reports()).slice(0, LOG_MAX)));
    const url = P.telemetryUrl();
    if (url) {
      const body = JSON.stringify(rep);
      try {
        // text/plain : pas de requête préalable, et l'envoi survit à la fermeture de la page
        if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }));
        else fetch(url, { method: 'POST', body, keepalive: true, mode: 'no-cors', headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
      } catch {
        /* hors ligne : le bilan reste sur l'appareil */
      }
    }
    return rep;
  };
})(window.G = window.G || {});
