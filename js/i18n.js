/* Grimoire de Vitrail — langues.
 * Le français est la langue source : il est écrit tel quel dans le code et dans les fichiers de données.
 * Une autre langue est un fichier js/lang/xx.js : G.I18N.add('xx', { 'texte français': 'traduction', … }).
 *  - dans le code : T('Fin du tour'), T('{0} or', n), ou L`Victoires : ${n}` (même clé que T('Victoires : {0}', n)) ;
 *  - les données (cartes, ennemis, reliques, événements…) sont traduites au chargement par le même dictionnaire :
 *    chaque texte qui y figure est remplacé, les {d}, {n}… des cartes restent tels quels.
 * Ce qui manque reste en français ; node tools/i18n-check.js liste les manques et vérifie les {…}. */
(function (G) {
  'use strict';
  const I = (G.I18N = { lang: 'fr', packs: {}, NAMES: { fr: 'Français', en: 'English' }, missing: G.I18N_DEBUG ? new Set() : null });
  I.add = function (lang, dict) {
    I.packs[lang] = Object.assign(I.packs[lang] || {}, dict);
  };
  /** Langue choisie dans les réglages, sinon celle de l'appareil : français, ou anglais pour toute autre langue. */
  I.detect = function () {
    let l = null;
    try {
      l = JSON.parse(localStorage.getItem('grimoire-vitrail.settings') || '{}').lang || null;
    } catch (e) {
      l = null;
    }
    if (!l) l = typeof navigator !== 'undefined' && navigator.language && !/^fr\b/i.test(navigator.language) ? 'en' : 'fr';
    return I.NAMES[l] ? l : 'fr';
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const fill = (s, vals) => (vals.length ? s.replace(/\{(\d+)\}/g, (m, i) => (vals[i] !== undefined ? vals[i] : m)) : s);
  // ---------------------------------------------------------------- souris (audit 2.3)
  // Sur ordinateur, à la souris, les consignes disent « Clique » au lieu de « Touche » (« Click » au lieu de « Tap »).
  I.mouse = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const up = (t, w) => (t === 'T' ? w.charAt(0).toUpperCase() + w.slice(1) : w);
  const CLICK = {
    fr: [
      [/\b([Tt])ouche-en une\b/g, (m, t) => up(t, 'clique sur l’une d’elles')],
      [/\b([Tt])ouche-en un\b/g, (m, t) => up(t, 'clique sur l’un d’eux')],
      [/\b([Tt])ouche-l[ae] encore\b/g, (m, t) => up(t, 'clique encore dessus')],
      [/\b([Tt])ouche-l[ae]\b/g, (m, t) => up(t, 'clique dessus')],
      [/\b([Tt])ouche (une?|la|le|les|l’)/g, (m, t, w) => up(t, 'clique sur ') + w],
      [/\b([Tt])ouchez\b/g, (m, t) => up(t, 'cliquez')],
      [/\b([Tt])oucher\b/g, (m, t) => up(t, 'cliquer')],
      [/\b([Tt])ouche(?=,| encore| puis)/g, (m, t) => up(t, 'clique')],
      [/\bUn appui long\b/g, () => 'Un clic droit'],
      [/\bAppui long\b/g, () => 'Clic droit'],
    ],
    en: [
      [/\b([Tt])ap\b/g, (m, t) => up(t, 'click')],
      [/\bA long press\b/g, () => 'A right-click'],
      [/\bLong press\b/g, () => 'Right-click'],
    ],
  };
  const TOUCH = { fr: /ouche|ppui long/, en: /\b[Tt]ap\b|[Ll]ong press/ };
  I.clickWords = (s) => {
    const lang = I.lang === 'en' ? 'en' : 'fr';
    if (!TOUCH[lang].test(s)) return s;
    for (const [re, fn] of CLICK[lang]) s = s.replace(re, fn);
    return s;
  };
  /** Texte traduit ; les valeurs remplacent {0}, {1}… */
  G.T = function (key, ...vals) {
    const d = I.dict;
    if (d && !has(d, key) && I.missing) I.missing.add(key);
    const s = d && has(d, key) ? d[key] : key;
    return fill(I.mouse ? I.clickWords(s) : s, vals);
  };
  /** Gabarit étiqueté : L`Victoires : ${n}` cherche la clé 'Victoires : {0}'. */
  G.L = function (strings, ...vals) {
    let key = strings[0];
    for (let i = 0; i < vals.length; i++) key += '{' + i + '}' + strings[i + 1];
    return G.T(key, ...vals);
  };
  /** Format des dates et des nombres. */
  I.locale = () => (I.lang === 'en' ? 'en-US' : 'fr-FR');
  /** Nom sans article : « La Sorcière » → « Sorcière », « The Witch » → « Witch ». */
  G.noArticle = (name) => String(name || '').replace(/^(L[ae] |L’|L'|The )/, '');

  // ---------------------------------------------------------------- données
  // champs techniques jamais traduits (identifiants, types, couleurs…)
  const SKIP = new Set(['id', 'type', 'rarity', 'hero', 'art', 'pal', 'palB', 'lock', 'icon', 'kind', 'key', 'k', 'fx', 'sfx', 'tint', 'color', 'hue', 'img', 'theme', 'tag', 'tags', 'pool', 'v', 'up']);
  I.walk = function (node, fn, depth) {
    if (!node || typeof node !== 'object' || (depth || 0) > 8) return;
    for (const k of Object.keys(node)) {
      if (SKIP.has(k)) continue;
      const v = node[k];
      if (typeof v === 'string') {
        const t = fn(v);
        if (t !== v) node[k] = t;
      } else if (v && typeof v === 'object') I.walk(v, fn, (depth || 0) + 1);
    }
  };
  /** Racines des données traduites au chargement (après les fichiers de données, avant le moteur). */
  I.roots = () => ({ CARDS: G.CARDS, ENEMIES: G.ENEMIES, ACT_POOLS: G.ACT_POOLS, JOURNAL: G.JOURNAL, EVENTS: G.EVENTS, ACT_RULES: G.ACT_RULES, POTIONS: G.POTIONS, VITRAUX: G.VITRAUX, RELICS: G.RELICS, ENCH: G.ENCH, HEROES: G.HEROES, BUILDS: G.BUILDS, STATUS: G.STATUS });
  I.applyData = function () {
    const d = I.dict;
    if (!d || I.applied) return;
    I.applied = true;
    const roots = I.roots();
    for (const k in roots) I.walk(roots[k], (s) => (has(d, s) ? d[s] : s));
    // nouveautés : seulement les versions entièrement traduites
    if (Array.isArray(G.NEWS)) {
      G.NEWS = G.NEWS.filter((n) => [n.title, ...(n.items || n.lines || [])].every((s) => typeof s !== 'string' || has(d, s))).map((n) => {
        const c = JSON.parse(JSON.stringify(n));
        I.walk(c, (s) => (has(d, s) ? d[s] : s));
        return c;
      });
    }
  };

  I.lang = I.detect();
  if (typeof document !== 'undefined') document.documentElement.lang = I.lang;
  // le dictionnaire est lu à chaque appel : un fichier de langue chargé après ce script compte aussi
  Object.defineProperty(I, 'dict', { get: () => (I.lang !== 'fr' ? I.packs[I.lang] || null : null) });
})(typeof window !== 'undefined' ? (window.G = window.G || {}) : module.exports);
