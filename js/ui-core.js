/* Grimoire de Vitrail — interface : noyau : icônes, écrans, conseils, infobulles, cartes, barre du haut et réglages */
(function (G) {
  'use strict';

  const { T, L } = G;
  if (G.I18N) G.I18N.applyData(); // textes des cartes, reliques… dans la langue choisie
  const UI = {};
  G.UI = UI;
  const S = {}; // état et fonctions partagés entre les fichiers de l’interface
  UI.shared = S;
  const R = G.Run;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  /** Échappe un texte avant de le glisser dans du HTML (noms de compte, résultats, données importées). */
  const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // ------------------------------------------------------------------ icônes
  const ICON = {
    rose: 'M12 2l2.4 5.2 5.6-.8-3.4 4.6 3.4 4.6-5.6-.8L12 22l-2.4-5.2-5.6.8L7.4 12 4 7.4l5.6.8z',
    heart: 'M12 21s-7.5-4.6-9.6-9.2C.8 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.8 3.8 4.2 7.3C19.5 16.4 12 21 12 21z',
    coin: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 3.2l1.6 3.6 3.9.4-2.9 2.6.8 3.9-3.4-2-3.4 2 .8-3.9-2.9-2.6 3.9-.4z',
    deck: 'M7 3h11a2 2 0 012 2v13a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zm0 2v13h11V5zM3 7h1v12a1 1 0 001 1h11v1H5a2 2 0 01-2-2z',
    sword: 'M19.5 2.5L21.5 4.5 11 15l1.5 1.5-1.5 1.5-1.8-1.8-3.4 3.4.9.9-1.4 1.4-3.8-3.8 1.4-1.4.9.9 3.4-3.4L5.4 12.5 7 11l1.5 1.5z',
    shield: 'M12 2l8 3v6c0 5.5-3.5 9.5-8 11-4.5-1.5-8-5.5-8-11V5z',
    up: 'M12 3l7 8h-4.5v10h-5V11H5z',
    crack: 'M12 2l2 6-3 3 4 4-2 7-1-6-4-3 3-4z',
    eye: 'M12 5C6.5 5 2.5 9.5 1.5 12c1 2.5 5 7 10.5 7s9.5-4.5 10.5-7C21.5 9.5 17.5 5 12 5zm0 3.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7z',
    drop: 'M12 2c3 4.5 7 8.6 7 12.5A7 7 0 015 14.5C5 10.6 9 6.5 12 2z',
    discard: 'M6 4h12l-1 17H7zM4 4h16v2H4zm5-2h6v2H9z',
    flame: 'M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 1.5-4.5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z',
    tower: 'M5 22V8h2V5h2v3h2V5h2v3h2V5h2v3h2v14h-5v-5a2 2 0 00-4 0v5z',
    thorns: 'M12 2l1.5 5 4-3-1.5 5 5 .5-4.5 2.5 4 3.5-5-.5 1 5-4-3-1 5-1.5-5-4 3 1.5-5-5-.5 4.5-2.5-4-3.5 5 .5-1-5z',
    candle: 'M10 9h4v13h-4zM12 1c1.5 2 2.5 3.5 2.5 5a2.5 2.5 0 01-5 0C9.5 4.5 10.5 3 12 1z',
    broken: 'M4 20l7-7-2-2 4-4 2 2 5-5v4l-3 3 2 2-6 6-2-2-5 5z',
    menu: 'M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z',
    log: 'M5 3h14v18H5V3zm2 3v2h10V6H7zm0 4v2h10v-2H7zm0 4v2h6v-2H7z',
    bulb: 'M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2zM9 19h6v2H9z',
    speed: 'M3 5l8 7-8 7zm9 0l8 7-8 7z',
    user: 'M12 3a4.5 4.5 0 110 9 4.5 4.5 0 010-9zM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z',
    door: 'M6 2h12v20h-2V4H8v18H6zm7 9h2v2h-2z',
    flag: 'M5 2h2v20H5zm3 1h11l-3 4.5 3 4.5H8z',
    tree: 'M12 2a3 3 0 110 6 3 3 0 010-6zM5 16a3 3 0 110 6 3 3 0 010-6zm14 0a3 3 0 110 6 3 3 0 010-6zM11 8h2v4h5v4h-2v-2H8v2H6v-4h5z',
    grid: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
    trophy: 'M7 2h10v2h4c0 4-2 6-4.5 6.5A5 5 0 0113 14v4h4v3H7v-3h4v-4a5 5 0 01-3.5-3.5C5 10 3 8 3 4h4zm0 4H5c.3 1.6 1 2.6 2 3.2zm10 0v3.2c1-.6 1.7-1.6 2-3.2z',
    chart: 'M3 20h18v2H3zM5 12h3v7H5zm5.5-6h3v13h-3zM16 9h3v10h-3z',
    close: 'M6 4.6l6 6 6-6L19.4 6l-6 6 6 6-1.4 1.4-6-6-6 6L4.6 18l6-6-6-6z',
    hero: 'M12 2l7 3v6c0 5-3 9-7 11-4-2-7-6-7-11V5zm0 4a2.5 2.5 0 100 5 2.5 2.5 0 000-5zm-3.5 9h7c-.6-2-2-3-3.5-3s-2.9 1-3.5 3z',
    play: 'M8 4l12 8-12 8z',
    sound: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05A4.5 4.5 0 0016.5 12zM14 3.23v2.06a7 7 0 010 13.42v2.06A9 9 0 0014 3.23z',
    globe: 'M12 2a10 10 0 100 20 10 10 0 000-20zm6.9 6h-2.9a15.7 15.7 0 00-1.4-3.6A8 8 0 0118.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4zM4.3 14a8.2 8.2 0 010-4h3.4a16.5 16.5 0 000 4H4.3zm.8 2h2.9c.3 1.3.8 2.5 1.4 3.6A8 8 0 015.1 16zm2.9-8H5.1a8 8 0 014.3-3.6C8.8 5.5 8.3 6.7 8 8zm4 12c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4zm2.3-6H9.7a14.7 14.7 0 010-4h4.6a14.7 14.7 0 010 4zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.9a8 8 0 01-4.3 3.6zm1.8-5.6a16.5 16.5 0 000-4h3.4a8.2 8.2 0 010 4h-3.4z',
    skull: 'M12 2C7.1 2 4 5.4 4 9.6c0 2.5 1.1 4.3 3 5.5V19h2.2v-2h1.7v2h2.2v-2h1.7v2H17v-3.9c1.9-1.2 3-3 3-5.5C20 5.4 16.9 2 12 2zM8.6 8.6a2 2 0 110 4 2 2 0 010-4zm6.8 0a2 2 0 110 4 2 2 0 010-4zM12 12.6l1.3 2.4h-2.6z',
    altar: 'M12 1.5c1.7 2.1 2.7 3.5 2.7 5a2.7 2.7 0 01-5.4 0c0-1.5 1-2.9 2.7-5zM9.3 10h5.4v8H9.3zM4 18.5h16V22H4z',
    crown: 'M3 17h18v3H3zM3 6.5l4.6 4.2L12 3.5l4.4 7.2L21 6.5V15.5H3z',
    mystery: 'M12 2a6.2 6.2 0 00-6.2 6.2h3.1a3.1 3.1 0 116.2 0c0 1.4-.9 2-2.1 2.9-1.4 1-2.5 2.1-2.5 4.4v.6h3v-.4c0-1.2.6-1.8 1.8-2.6 1.4-1 2.9-2.2 2.9-4.9A6.2 6.2 0 0012 2zm-1.6 16.3h3.2v3.2h-3.2z',
    chest: 'M5 4h14a2 2 0 012 2v3.5H3V6a2 2 0 012-2zM3 11h18v9H3zm7 1.5v4h4v-4z',
    gear: 'M10.5 2h3l.5 2.6 2 .9 2.2-1.5 2.1 2.1-1.5 2.2.9 2 2.6.5v3l-2.6.5-.9 2 1.5 2.2-2.1 2.1-2.2-1.5-2 .9-.5 2.6h-3l-.5-2.6-2-.9-2.2 1.5-2.1-2.1 1.5-2.2-.9-2L2 13.5v-3l2.6-.5.9-2L4 5.8l2.1-2.1 2.2 1.5 2-.9zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
  };
  const icon = (n, cls) => `<svg viewBox="0 0 24 24" class="${cls || ''}" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
  const ST_ICON = { voeu: 'shield', lumiere: 'eye', rosaceGuerre: 'rose', encreFeu: 'flame', verset: 'log', grimoire: 'log', coeurVerre: 'heart', veine: 'drop', riteEcarlate: 'up', echoNext: 'eye', ecuSerti: 'shield', braiseVeille: 'flame', sangDormant: 'drop', force: 'up', faib: 'broken', fel: 'crack', epines: 'thorns', epinesP: 'thorns', rempart: 'tower', martyre: 'heart', veille: 'candle', rituel: 'flame', banniere: 'up', vigilance: 'eye', brulure: 'flame', braise: 'flame', brasier: 'flame', eclipse: 'flame', furie: 'drop', transe: 'eye', echo: 'eye', soif: 'drop', pacte: 'drop', calice: 'heart', veillee: 'candle', plomb: 'shield', scelle: 'coin' };
  const TYPE_NAME = { atk: T('Attaque'), skl: T('Technique'), pow: T('Pouvoir'), curse: T('Malédiction') };
  // mots-clés des cartes, dans la langue du jeu (le texte des cartes est traduit avec le même dictionnaire)
  const KEYWORDS = {
    [T('Armure')]: T('Absorbe les dégâts. Disparaît au début de ton tour.'),
    [T('Fêlure')]: T('Chaque coup reçu inflige 3 dégâts de plus et efface une Fêlure : le verre cède coup après coup.'),
    [T('Faiblesse')]: T('Chaque coup porté inflige 3 dégâts de moins et efface une Faiblesse.'),
    [T('Épines')]: T('Renvoie des dégâts à chaque coup reçu.'),
    [T('Force')]: T('Ajoute des dégâts à chaque coup.'),
    [T('Encre')]: T('Ressource pour jouer les cartes. 3 par tour.'),
    [T('Encre dormante')]: T('L’Encre que tu ne dépenses pas se dépose dans la rosace (2 gouttes au plus). Deux gouttes l’éveillent au tour suivant : sa pastille Pouvoir est déjà allumée.'),
    [T('Éclat')]: T('Une Attaque, une Technique et un Pouvoir joués dans le même tour allument les trois pastilles de la rosace : +1 Encre ou +4 Armure, au choix.'),
    [T('Épuise')]: T('La carte quitte le combat une fois jouée.'),
    [T('Injouable')]: T('Ne peut pas être jouée.'),
  };
  const KW_RE = new RegExp('(' + [T('Épines permanentes'), ...Object.keys(KEYWORDS)].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g');

  // ------------------------------------------------------------------ écrans
  S.current = null;
  /** Poussières de lumière : hors combat, et seulement si les animations ne sont pas réduites (réglage ou système). */
  const dustWanted = () =>
    S.current !== 'combat' && !UI.settings.reduce && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
    S.current = id;
    // un écran de choix s'ouvre : le bandeau de succès affiché se retire et attend son tour (second audit 1.2)
    if (HOLD_ACH.includes(id)) holdBanner();
    else setTimeout(pumpNotes, 400);
    hideTip();
    if (G.Audio) G.Audio.scene(id, R.run);
    if (G.FX && G.FX.setDust) G.FX.setDust(dustWanted());
  }
  async function go(id, render) {
    await G.FX.iris(() => {
      render();
      show(id);
    });
  }

  // ------------------------------------------------------------------ messages et bandeaux (audit 1.3)
  // Une seule file pour les messages et les bandeaux de succès : un seul à la fois, en entier, posé là où il
  // ne couvre ni une boîte de dialogue, ni une consigne, ni la barre du haut, ni la main. Un message répond à
  // un geste : il attend au plus 2,5 s une place libre. Un bandeau attend que la place se libère.
  const notes = [];
  let noteCur = null;
  const BLOCKERS = [
    '#coach.show .coach-bubble',
    '#coach.show .coach-ring',
    '#guide.show .guide-bubble',
    '.overlay.show > *',
    '.eclat-pick',
    '#tip',
    '.screen.show .topbar',
    '.screen.show .panel-head',
    '.screen.show .shop-sec',
    '#combat.show .hand',
    '#combat.show .drop-hint.show',
  ].join(',');
  // un bandeau évite aussi, ses premières secondes, ce qu'on peut toucher : cartes, choix, boutons
  const CHOICES = '.screen.show .card, .screen.show .choice, .screen.show button';
  // places possibles : le haut de la boîte, en part de la hauteur de l'écran
  const SPOTS = { toast: [0.34, 0.16, 0.5, 0.64, 0.25, 0.76], ach: [0.13, 0.3, 0.48, 0.64] };
  const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  /** Pose la boîte à la place la moins couverte ; renvoie la surface qui chevauche encore une consigne. */
  function placeNote(el, kind, strict) {
    const s = UI.S || 1;
    const W = window.innerWidth / s;
    const H = window.innerHeight / s;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const rects = [...document.querySelectorAll(strict ? BLOCKERS + ',' + CHOICES : BLOCKERS)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    let best = null;
    for (const f of SPOTS[kind]) {
      const top = Math.round(Math.min(H * f, H - h - 8));
      const box = { left: ((W - w) / 2) * s, right: ((W + w) / 2) * s, top: top * s, bottom: (top + h) * s };
      const over = rects.reduce((a, r) => a + overlap(box, r), 0);
      if (!best || over < best.over) best = { top, over };
      if (!over) break;
    }
    el.style.top = best.top + 'px';
    return best.over;
  }
  const noteDur = (item) => (item.kind === 'ach' ? 3200 : Math.min(6500, Math.max(2200, 1400 + item.text.length * 40)));
  function endNote() {
    const cur = noteCur;
    if (!cur) return;
    clearTimeout(cur.timer);
    clearInterval(cur.watch);
    cur.el.classList.remove('show');
    noteCur = null;
    setTimeout(pumpNotes, 260);
  }
  // écrans de choix : les bandeaux de succès y attendent, pour réapparaître sur la carte ou l'écran de fin (second audit 1.2)
  const HOLD_ACH = ['reward', 'shop', 'event', 'altar'];
  const holding = () => HOLD_ACH.includes(S.current);
  function holdBanner() {
    const cur = noteCur;
    if (!cur || cur.item.kind !== 'ach') return;
    notes.unshift(cur.item);
    endNote();
  }
  function pumpNotes() {
    clearTimeout(pumpNotes.wait);
    if (noteCur || !notes.length) return;
    // les messages passent avant les bandeaux : ils répondent à un geste
    const item = notes.find((n) => n.kind === 'toast') || (holding() ? null : notes[0]);
    if (!item) return; // seuls des bandeaux attendent, sur un écran de choix : show() relance la file
    const el = $(item.kind === 'ach' ? '#ach-pop' : '#toast');
    if (item.kind === 'ach') el.innerHTML = item.html;
    else el.textContent = item.text;
    el.classList.remove('show');
    const waited = Date.now() - item.at;
    const strict = item.kind === 'ach' && waited < 6000;
    const over = placeNote(el, item.kind, strict);
    if (over > 0 && (item.kind === 'ach' || waited < 2500)) {
      pumpNotes.wait = setTimeout(pumpNotes, 250);
      return;
    }
    notes.splice(notes.indexOf(item), 1);
    void el.offsetWidth;
    el.classList.add('show');
    if (item.onShow) item.onShow();
    noteCur = { item, el, since: Date.now() };
    noteCur.timer = setTimeout(endNote, noteDur(item));
    // une consigne apparaît sous la boîte : elle se déplace
    noteCur.watch = setInterval(() => placeNote(el, item.kind, strict), 300);
  }
  /** Un nouveau message : celui qui est affiché lui cède la place après un court instant. */
  function hurryNote() {
    if (!noteCur) return pumpNotes();
    const left = (noteCur.item.kind === 'ach' ? 1500 : 900) - (Date.now() - noteCur.since);
    clearTimeout(noteCur.timer);
    noteCur.timer = setTimeout(endNote, Math.max(0, left));
  }
  UI.toast = function (msg) {
    const text = String(msg || '');
    if (!text) return;
    if (noteCur && noteCur.item.text === text) {
      clearTimeout(noteCur.timer);
      noteCur.timer = setTimeout(endNote, noteDur(noteCur.item));
      return;
    }
    if (notes.some((n) => n.text === text)) return;
    notes.push({ kind: 'toast', text, at: Date.now() });
    hurryNote();
  };
  /** Bandeau (succès obtenu) : dans la même file, quand la place est libre. */
  UI.banner = function (html, onShow) {
    notes.push({ kind: 'ach', html, onShow, at: Date.now() });
    pumpNotes();
  };
  /** Retire le message affiché (un écran de choix s'ouvre par-dessus). */
  UI.dropToast = function () {
    if (noteCur && noteCur.item.kind === 'toast') endNote();
  };

  // ------------------------------------------------------------------ conseils de première partie
  const TUTO = {
    doors: [{ sel: '#map .map-board', text: T('Voici la carte de l’acte, à lire <b>de bas en haut</b>. Les salles qui brillent sont celles où tu peux entrer : <b>touche-en une</b> pour voir ce qu’elle cache, puis <b>Franchir</b>. Les traits montrent où chaque chemin mène : le gardien t’attend tout en haut.') }],
    vitrail: [{ sel: '#reward .v-reward', text: T('Ton premier <b>vitrail</b> ! C’est un pouvoir permanent, qui t’accompagne jusqu’à la fin de l’ascension. <b>Touche-en un</b> pour le choisir : il est serti avec la carte que tu prends, ou seul avec « Vitrail seulement ».') }],
    groups: [{ sel: '#combat .foes', text: T('Plusieurs ennemis ! <b>Glisse une carte sur l’un d’eux</b> pour le viser, ou touche-le pour en faire ta cible. Le cadre doré montre qui est visé.') }],
    combat: [
      { sel: '#combat .intent', text: T('Voici ce que l’ennemi fera à son tour. Ici, l’épée indique une <b>attaque</b> et ses dégâts.') },
      { sel: '#combat .hand', text: T('<b>Touche une carte</b> pour la choisir, puis <b>touche-la encore</b> pour la jouer. Tu peux aussi la glisser vers le haut. Un appui long l’affiche en grand.'), finger: true },
      { sel: '#combat .ink', text: T('Chaque carte coûte de l’<b>Encre</b> (le chiffre bleu). Tu en as 3 par tour.') },
      { sel: '#combat .p-head', text: T('La partie claire de ta jauge : les PV que tu vas perdre si tu termines ton tour. L’<b>Armure</b> la réduit.') },
      { sel: '#combat .end-turn', text: T('Quand tu as fini, <b>termine ton tour</b>. L’ennemi agit, puis tu pioches 5 nouvelles cartes.') },
    ],
  };
  function tutorial(key) {
    const steps = TUTO[key];
    if (!steps || UI.settings.tuto[key]) return;
    UI.settings.tuto[key] = true;
    saveSettings();
    const coach = $('#coach');
    let i = 0;
    const next = () => {
      if (i >= steps.length) {
        coach.className = '';
        coach.innerHTML = '';
        return;
      }
      const st = steps[i++];
      const target = $(st.sel);
      if (!target) return next();
      const b = target.getBoundingClientRect();
      const r = { left: S.sx(b.left), top: S.sx(b.top), width: S.sx(b.width), height: S.sx(b.height), bottom: S.sx(b.bottom) };
      const pad = 6;
      const below = r.top < S.stageH() * 0.45;
      coach.className = 'show';
      coach.innerHTML =
        `<div class="coach-ring" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>` +
        `<div class="coach-bubble" style="${below ? `top:${r.bottom + 14}px` : `bottom:${S.stageH() - r.top + 14}px`}">${st.text}<div class="coach-next">${i < steps.length ? T('Toucher pour continuer') : T('Compris')} · ${i}/${steps.length}</div></div>` +
        (st.finger ? `<div class="coach-finger" style="left:${r.left + r.width / 2}px;top:${r.top + r.height * 0.55}px"></div>` : '');
    };
    coach.onclick = next;
    next();
  }

  // ------------------------------------------------------------------ infobulles
  function showTip(el, title, text) {
    const tip = $('#tip');
    tip.innerHTML = `<b>${title}</b>${text}`;
    tip.style.display = 'block';
    const b = el.getBoundingClientRect();
    const r = { left: S.sx(b.left), top: S.sx(b.top), width: S.sx(b.width), bottom: S.sx(b.bottom) };
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(S.stageW() - tw - 8, x));
    let y = r.bottom + 8;
    if (y + th > S.stageH() - 8) y = r.top - th - 8;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() {
    $('#tip').style.display = 'none';
  }
  UI.hideTip = hideTip;
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('[data-tip], #tip')) hideTip();
  });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el) return;
    const [kind, id] = el.dataset.tip.split(':');
    if (kind === 'relic') {
      const r = G.RELICS[id];
      showTip(el, r.name, r.desc);
    } else if (kind === 'vitrail') {
      const v = R.run && (R.run.vitraux || []).find((x) => x.id === id);
      const def = G.VITRAUX[id];
      if (v) showTip(el, `${def.name}${v.lvl ? T(' · ravivé') : ''}`, R.vitrailLv(v).desc);
      else if (def) showTip(el, def.name, `${def.lv[0].desc} ${L`Raviver : ${def.lv[1].desc}`}`);
    } else if (kind === 'st') {
      const n = Number(el.dataset.n);
      const s = G.STATUS[id];
      showTip(el, s.name, s.desc.replace('{n}', n));
    } else if (kind === 'intent') {
      showTip(el, el.dataset.title, el.dataset.text);
    } else if (kind === 'rule' && G.ACT_RULES[id]) {
      showTip(el, G.ACT_RULES[id].name, `${G.ACT_RULES[id].desc} ${T('Jusqu’à la fin de l’acte.')}`);
    }
  });

  // ------------------------------------------------------------------ cartes
  function cardText(card, combat) {
    const def = G.CARDS[card.id];
    const v = G.cardVals(card);
    let txt = G.cardTextOf(card);
    txt = txt.replace('{D}', () => {
      if (!combat) return `<b>${v.d}</b>`;
      const d = combat.previewDamage(v.d);
      const cls = d > v.d ? 'buffed' : d < v.d ? 'nerfed' : '';
      return `<b class="${cls}">${d}</b>`;
    });
    txt = txt.replace(/\{(\w)\}/g, (m, k) => `<b>${v[k]}</b>`);
    txt = txt.replace(KW_RE, '<b class="kw">$1</b>');
    return txt;
  }

  // Taille des textes de carte : on simule le retour à la ligne sur un canvas (carte de 100 unités de large,
  // police de base 9,8 unités) et on garde le plus grand palier qui tient dans son cadre. Le même effet prend
  // plus de place en anglais ou en allemand qu'en français : compter les lettres ne suffit plus.
  const TEXT_FIT = [
    // classe, taille (em), interligne, hauteur du cadre : à garder en phase avec .card.long/.xlong/.xxlong .c-text
    ['', 1.07, 1.12, 37.5],
    ['long', 0.96, 1.08, 37.5],
    ['xlong', 0.86, 1.05, 37.5],
    ['xxlong', 0.76, 1.04, 41.25],
  ];
  const fit = { ctx: null, cache: new Map(), fonts: {} };
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => fit.cache.clear());
  const textWidth = (s, font) => {
    const ctx = fit.ctx || (fit.ctx = document.createElement('canvas').getContext('2d'));
    ctx.font = font;
    return ctx.measureText(s).width;
  };
  function wrapLines(text, font, width) {
    const space = textWidth(' ', font);
    let lines = 1;
    let x = 0;
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const ww = textWidth(w, font) * 1.05; // marge : chiffres et mots-clés en gras
      if (x && x + space + ww > width) {
        lines++;
        x = ww;
      } else x += (x ? space : 0) + ww;
    }
    return lines;
  }
  /** [classe du texte, classe du nom] pour qu'ils tiennent sur la carte, selon le thème et sa police. */
  function fitClasses(text, name) {
    const theme = document.documentElement.dataset.theme || '';
    if (!fit.fonts[theme]) {
      const cs = getComputedStyle(document.documentElement);
      fit.fonts[theme] = [cs.getPropertyValue('--body').trim() || 'serif', cs.getPropertyValue('--label').trim() || 'serif'];
    }
    const [body, label] = fit.fonts[theme];
    const key = theme + '|' + name + '|' + text;
    if (fit.cache.has(key)) return fit.cache.get(key);
    let t = TEXT_FIT[TEXT_FIT.length - 1][0];
    for (const [cls, em, lh, h] of TEXT_FIT) {
      const px = 9.8 * em;
      // 83 unités au lieu des 86 du cadre : marge pour les écarts de rendu d'un navigateur à l'autre (la CI débordait de peu)
      if (wrapLines(text, `500 ${px}px ${body}`, 83) * px * lh <= h + 0.5) {
        t = cls;
        break;
      }
    }
    // le nom tient sur une ligne : le thème clair l'empêche de passer à la ligne
    const [base, long, width] = theme === 'jour' ? [1.14, 0.98, 96] : [1.28, 1.04, 92];
    // marge de 4 % : le nom tient sur une ligne, et un système qui cale chaque lettre au pixel l'élargit un peu
    const n = textWidth(name, `400 ${9.8 * base}px ${label}`) * 1.04 <= width ? '' : textWidth(name, `400 ${9.8 * long}px ${label}`) * 1.04 <= width ? 'long' : 'xlong';
    const res = [t, n];
    fit.cache.set(key, res);
    return res;
  }

  /** Type affiché : les cartes doubles (prism) nomment les pastilles qu'elles allument. */
  function typeLabel(def) {
    if (!Array.isArray(def.prism)) return TYPE_NAME[def.type];
    return def.prism.length >= 3 ? T('Trois couleurs') : def.prism.map((t) => TYPE_NAME[t]).join(' · ');
  }
  /** Libellé lu par les lecteurs d'écran (audit 9.2) : nom, coût, type et effet, sans les icônes. */
  const plain = (html) => String(html).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  // boutons du haut : le libellé contient le compteur affiché (second audit 9.3)
  const glassLabel = () => L`Voir la rosace, ${R.equippedVitraux().length}/${R.slotCount()}`;
  const deckLabel = (run) => L`Voir le paquet, ${run.deck.length} cartes`;
  // libellé dans l'ordre de ce qui est écrit sur la carte (coût, nom, type, texte), puis le coût en clair :
  // le lecteur d'écran et la commande vocale reconnaissent la carte par ce qu'on y lit (second audit 9.3)
  function cardAria(el, card, combat, key) {
    const cost = G.cardCost(card);
    const ench = card.ench && G.ENCH[card.ench];
    el.setAttribute('aria-label', `${cost >= 0 ? cost + ' ' : ''}${ench ? ench.name + ' ' : ''}${G.cardName(card)}, ${plain(typeLabel(G.CARDS[card.id]))}. ${plain(cardText(card, combat))} ${key ? key + ' ' : ''}${cost >= 0 ? L`Coût : ${cost} Encre.` : T('Injouable.')}`);
  }
  function cardEl(card, combat) {
    const def = G.CARDS[card.id];
    const el = document.createElement('div');
    el.className = `card lit t-${def.type}${card.up ? ' up' : ''}`;
    el.dataset.uid = card.uid;
    const cost = G.cardCost(card);
    const [textCls, nameCls] = fitClasses(G.cardTextOf(card).replace(/\{\w\}/g, '00').replace(/<[^>]*>/g, ''), G.cardName(card));
    if (textCls) el.classList.add(textCls);
    if (def.name.length > 15) el.classList.add('longname');
    const ench = card.ench && G.ENCH[card.ench];
    if (ench) el.classList.add('ench', 'ench-' + ench.kind);
    cardAria(el, card, combat);
    // des espaces entre les blocs : le texte lu d'un bloc à l'autre reste fait de mots séparés (second audit 9.3)
    el.innerHTML = [
      `<div class="c-art"><img alt="" src="${G.Art.cardArt(card.id)}"><div class="c-light"></div></div>`,
      cost >= 0 ? `<div class="c-cost">${cost}</div>` : '',
      ench ? `<div class="c-ench" title="${ench.desc}">${ench.name}</div>` : '',
      `<div class="c-name${nameCls ? ' ' + nameCls : ''}">${G.cardName(card)}</div>`,
      `<div class="c-type${Array.isArray(def.prism) ? ' dual' : ''}">${typeLabel(def)}</div>`,
      `<div class="c-text"><span>${cardText(card, combat)}</span></div>`,
      `<div class="c-glint"></div>`,
    ].filter(Boolean).join(' ');
    return el;
  }
  UI.cardEl = cardEl;

  function openCardView(card, extra) {
    const def = G.CARDS[card.id];
    const ov = $('#cardview');
    ov.innerHTML = '';
    ov.appendChild(cardEl(card, S.C && S.C.combat));
    const kws = Object.keys(KEYWORDS).filter((k) => (def.text + (def.textUp || '')).includes(k.split(' ')[0]));
    const ench = card.ench && G.ENCH[card.ench];
    ov.insertAdjacentHTML(
      'beforeend',
      (ench ? `<div class="kws ench-desc"><b>${ench.kind === 'bless' ? T('Bénie') : T('Maudite')} : ${ench.name}</b> — ${ench.desc}</div>` : '') +
      `<div class="quote">${L`« ${def.quote || ''} »`}</div>` +
        (kws.length ? `<div class="kws">${kws.map((k) => `<b>${k}</b> : ${KEYWORDS[k]}`).join('<br>')}</div>` : '') +
        (extra || '') +
        T('<div class="foot">Touchez pour fermer</div>')
    );
    ov.classList.add('show');
    // ignore le « clic fantôme » qui suit le toucher ayant ouvert la vue
    const opened = performance.now();
    ov.onclick = () => {
      if (performance.now() - opened > 350) ov.classList.toggle('show', false);
    };
  }

  // ------------------------------------------------------------------ barre du haut
  function relicsHTML() {
    return (
      R.run.relics.map((id) => `<div class="relic" data-tip="relic:${id}" data-relic="${id}"><img alt="${G.RELICS[id].name}" src="${G.Art.relic(id)}"></div>`).join('') +
      R.equippedVitraux().map((v) => `<div class="relic vit" data-tip="vitrail:${v.id}" data-relic="v:${v.id}"><img alt="${G.VITRAUX[v.id].name}" src="${G.Art.vitrail(v.id)}"></div>`).join('') +
      // règles de l'acte posées par un événement (audit 4.4)
      R.actRules().map((id) => `<div class="relic rule" data-tip="rule:${id}" role="img" aria-label="${G.ACT_RULES[id].name}">${icon('flag')}</div>`).join('')
    );
  }
  function potionsHTML() {
    let h = '';
    for (let i = 0; i < 3; i++) {
      const id = R.run.potions[i];
      h += id
        ? `<button class="potion" data-pot="${i}" aria-label="${G.POTIONS[id].name}"><img alt="" src="${G.Art.potion(id)}"></button>`
        : `<div class="potion empty" aria-hidden="true"></div>`;
    }
    return h;
  }
  let goldRun = null;
  let goldSeen = 0;
  /** Un tintement quand la bourse affichée change (gain ou achat), jamais en plein combat. */
  function goldWatch(run) {
    if (!run) return;
    if (goldRun !== run) {
      goldRun = run;
      goldSeen = run.gold;
      return;
    }
    if (run.gold === goldSeen) return;
    const fighting = S.C && S.C.combat && !S.C.combat.over;
    if (!fighting && G.Audio) G.Audio.sfx(run.gold > goldSeen ? 'gold' : 'buy', { n: Math.ceil(Math.abs(run.gold - goldSeen) / 25) });
    goldSeen = run.gold;
  }
  function topbar(where) {
    const run = R.run;
    goldWatch(run);
    return (
      `<div class="topbar">` +
      `<div class="stat hp">${icon('heart')}<span class="v-hp">${run.hp}/${run.maxHp}</span></div>` +
      `<div class="stat gold">${icon('coin')}<span class="v-gold">${run.gold}</span></div>` +
      `<div class="where">${(where || '').replace(/^([^·]+?)( · .*)$/, '$1<span class="w-n">$2</span>')}</div>` +
      `<button class="icon-btn b-glass" aria-label="${glassLabel()}">${icon('rose')}<span class="badge">${R.equippedVitraux().length}/${R.slotCount()}</span></button>` +
      `<button class="icon-btn b-deck" aria-label="${deckLabel(run)}">${icon('deck')}<span class="badge">${run.deck.length}</span></button>` +
      `<button class="icon-btn b-menu" aria-label="${L`Menu`}">${icon('menu')}</button>` +
      `</div>` +
      `<div class="belt"><div class="relics">${relicsHTML()}</div><div class="potions" data-key="${run.potions.join(',')}">${potionsHTML()}</div></div>`
    );
  }
  function bindTopbar(root) {
    const b = $('.b-deck', root);
    if (b) b.onclick = () => S.openDeck();
    const gl = $('.b-glass', root);
    if (gl) gl.onclick = () => S.openGlass();
    const m = $('.b-menu', root);
    if (m) m.onclick = () => openMenu();
    bindPotions(root);
  }
  function bindPotions(root) {
    $$('.potion[data-pot]', root).forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        potionMenu(el, Number(el.dataset.pot), root);
      };
    });
  }
  function refreshTopbar(root) {
    const run = R.run;
    const hp = $('.v-hp', root);
    if (hp) hp.textContent = `${run.hp}/${run.maxHp}`;
    const g = $('.v-gold', root);
    if (g) g.textContent = run.gold;
    goldWatch(run);
    const gb = $('.b-glass .badge', root);
    if (gb) {
      gb.textContent = `${R.equippedVitraux().length}/${R.slotCount()}`;
      gb.parentNode.setAttribute('aria-label', glassLabel());
    }
    const badge = $('.b-deck .badge', root);
    if (badge) {
      badge.textContent = run.deck.length;
      badge.parentNode.setAttribute('aria-label', deckLabel(run));
    }
    const rel = $('.relics', root);
    if (rel && rel.children.length !== run.relics.length + R.equippedVitraux().length + R.actRules().length) rel.innerHTML = relicsHTML();
    const pots = $('.potions', root);
    if (pots && pots.dataset.key !== run.potions.join(',')) {
      pots.dataset.key = run.potions.join(',');
      pots.innerHTML = potionsHTML();
      bindPotions(root);
    }
  }

  function potionMenu(el, idx, root) {
    const id = R.run.potions[idx];
    const pot = G.POTIONS[id];
    if (!pot) return;
    const inCombat = S.current === 'combat' && S.C.combat && !S.C.combat.over && !S.C.busy;
    const canUse = inCombat || pot.anywhere;
    showTip(
      el,
      pot.name,
      `${pot.desc}<div class="tip-actions">` +
        (canUse ? `<button class="btn gold sm" data-act="use">${L`Boire`}</button>` : `<span class="tip-note">${L`Utilisable en combat.`}</span>`) +
        `<button class="btn ghost sm" data-act="drop">${L`Jeter`}</button></div>`
    );
    const tip = $('#tip');
    tip.onclick = (e) => {
      const act = e.target.dataset && e.target.dataset.act;
      if (!act) return;
      hideTip();
      if (act === 'drop') {
        R.removePotion(idx);
        refreshTopbar(root);
        R.save();
        return;
      }
      if (inCombat) {
        S.C.fxDelay = 0;
        S.C.undo = null;
        S.C.combat.usePotion(idx);
        S.saveCombat('player');
        refreshTopbar(root);
        S.renderCombat();
        if (S.C.combat.over) S.handleOver();
      } else {
        R.removePotion(idx);
        pot.use(null);
        UI.toast(L`${pot.name} bue`);
        refreshTopbar(root);
        R.save();
      }
    };
  }

  // ---- glossaire et rappel des règles
  function openGlossary(back) {
    const ov = $('#menu');
    const states = Object.values(G.STATUS)
      .filter((st) => st.desc)
      .map((st) => `<div class="gl-row"><b>${st.name}</b><span>${st.desc.replace(/\{n\}/g, 'X')}</span></div>`)
      .join('');
    const words = Object.entries(KEYWORDS)
      .map(([k, v]) => `<div class="gl-row"><b>${k}</b><span>${v}</span></div>`)
      .join('');
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Glossaire`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Glossaire`}</h2><span>${L`Règles en bref`}</span></div>` +
      `<div class="gl-scroll" tabindex="0">` +
      `<div class="gl-rules"><b>${L`Un tour`}</b> ${L`: tu as 3 Encre. Touche une carte pour la lire et voir ce qu’elle fera aux jauges, touche-la encore (ou glisse-la vers le haut) pour la jouer. Appui long : la lire en grand. L’icône ↶ annule la dernière carte, une fois par tour.`}</div>` +
      `<div class="gl-rules"><b>${L`Rosace du tour`}</b> ${L`: les trois pastilles (rubis, saphir, or) s’allument quand tu joues une Attaque, une Technique et un Pouvoir. Les trois dans le même tour : <b>Éclat</b>, au choix +1 Encre ou +4 Armure ; certains Pouvoirs y répondent.`}</div>` +
      `<div class="gl-rules"><b>${L`Encre dormante`}</b> ${L`: l’Encre que tu ne dépenses pas n’est pas perdue, elle se dépose dans la rosace (les gouttes sous ton Encre). Deux gouttes l’<b>éveillent</b> au début du tour suivant : sa pastille Pouvoir est déjà allumée, il te reste à jouer une Attaque et une Technique pour l’Éclat.`}</div>` +
      `<div class="gl-rules"><b>${L`L’ennemi`}</b> ${L`annonce son prochain coup au-dessus de sa verrière. La barre de ta Vie montre en clair ce que tu perdras si tu termines ton tour maintenant.`}</div>` +
      `<div class="gl-rules"><b>${L`Au clavier`}</b> ${L`: 1 à 9 choisissent une carte (la même touche la joue), Entrée joue la carte choisie, E finit le tour, ← → changent de cible, J ouvre le journal, Échap met en pause. Dans les menus : Tab ou les flèches, puis Entrée.`}</div>` +
      `<div class="gl-rules"><b>${L`À la manette`}</b> ${L`: la croix parcourt ta main, A joue la carte, B la repose, Y finit le tour, LB et RB changent de cible, X lit la carte en grand, Start met en pause. Dans les menus : la croix, A pour valider, B pour revenir.`}</div>` +
      `<div class="look-row"><div class="lab">${L`Mots-clés`}</div>${words}</div>` +
      `<div class="look-row"><div class="lab">${L`États`}</div>${states}</div>` +
      `</div>` +
      `<button class="btn gold" id="gl-ok">${L`Terminé`}</button></div>`;
    ov.classList.add('show');
    const done = () => {
      ov.classList.remove('show');
      if (back) back();
    };
    $('#gl-ok').onclick = done;
    ov.onclick = (e) => {
      if (e.target === ov) done();
    };
  }

  // ---- nouveautés après une mise à jour
  function openNews(back, since) {
    const ov = $('#menu');
    const num = (v) => String(v).split('.').reduce((t, x) => t * 1000 + (parseInt(x, 10) || 0), 0);
    const list = (G.NEWS || []).filter((n) => !since || num(n.v) > num(since)).slice(0, since ? 3 : 2);
    const shown = list.length ? list : (G.NEWS || []).slice(0, 1);
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Nouveautés`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Nouveautés`}</h2><span>${L`version ${esc(window.GRIMOIRE_VERSION || '')}`}</span></div>` +
      `<div class="gl-scroll" tabindex="0">` +
      shown.map((n) => `<div class="look-row"><div class="lab">${esc(n.v)} · ${esc(n.title)}</div>${n.items.map((t) => `<div class="gl-row news-row"><span>${esc(t)}</span></div>`).join('')}</div>`).join('') +
      `</div>` +
      `<button class="btn gold" id="nw-ok">${L`Compris`}</button></div>`;
    ov.classList.add('show');
    const done = () => {
      ov.classList.toggle('show', false);
      if (back) back();
    };
    $('#nw-ok').onclick = done;
    ov.onclick = (e) => {
      if (e.target === ov) done();
    };
  }
  /** Courte introduction (trois écrans, qu'on peut passer) : histoire, geste de jeu, but de la partie. */
  function openIntro(back) {
    const ov = $('#menu');
    const vit = Object.keys(G.VITRAUX || {})[0];
    const pages = [
      { t: T('Le Grimoire de Vitrail'), img: vit && G.Art.vitrail(vit), d: T('Les cathédrales ont oublié la lumière. Tu es le dernier peintre-verrier : chaque carte de ton grimoire est un éclat de vitrail, et chaque combat en rallume un peu.') },
      { t: T('Touche, puis rejoue'), img: G.Art.cardArt('taille'), d: T('Touche une carte pour la lire, touche-la encore pour la jouer (ou glisse-la vers l’ennemi). L’Encre limite ce que tu peux jouer chaque tour. Appui long : lire en grand.') },
      { t: T('Monte vers la lumière'), img: G.Art.cardArt('egide'), d: T('Franchis les portes, gagne des cartes, sertis des vitraux dans ta rosace et brise le gardien de chaque acte. Trois actes t’attendent. La lumière te guide.') },
    ];
    let i = 0;
    ov.classList.add('sheet-ov', 'intro-ov');
    const finish = () => {
      // « déjà vu » n'est noté qu'ici, à la fin ou sur « Passer » (audit 1.4) : coupée avant, elle revient
      UI.settings.intro = true;
      if (!UI.settings.seen) UI.settings.seen = window.GRIMOIRE_VERSION;
      saveSettings();
      ov.classList.toggle('show', false);
      ov.classList.remove('intro-ov');
      ov.onclick = null;
      if (back) back();
    };
    const draw = () => {
      const pg = pages[i];
      const last = i === pages.length - 1;
      ov.innerHTML =
        `<div class="sheet intro" role="dialog" aria-label="${L`Introduction`}"><div class="handle"></div>` +
        `<div class="intro-art"><img alt="" src="${pg.img}"></div>` +
        `<div class="sheet-head"><h2>${esc(pg.t)}</h2><span>${i + 1} / ${pages.length}</span></div>` +
        `<p class="intro-text">${esc(pg.d)}</p>` +
        `<div class="intro-dots">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>` +
        `<button class="btn gold" id="in-next">${last ? T('Commencer') : T('Suivant')}</button>` +
        (last ? '' : `<button class="btn ghost sm" id="in-skip">${L`Passer`}</button>`) +
        `</div>`;
      $('#in-next').onclick = () => (last ? finish() : (i++, draw()));
      const skip = $('#in-skip');
      if (skip) skip.onclick = finish;
    };
    draw();
    ov.classList.add('show');
  }
  /** À l'écran titre, après une mise à jour : on montre ce qui a changé ; au tout premier lancement : l'introduction. */
  UI.maybeNews = function () {
    const ver = window.GRIMOIRE_VERSION;
    const returning = UI.settings.seen || (R.meta && R.meta.stats && R.meta.stats.runs > 0);
    if (!returning && !UI.settings.intro) {
      setTimeout(() => {
        if (S.current === 'title' && !$('#menu').classList.contains('show')) openIntro();
        else {
          // partie lancée tout de suite : pas d'introduction, ni de nouveautés à la session suivante
          UI.settings.seen = ver;
          saveSettings();
        }
      }, 700);
      return;
    }
    if (!ver || UI.settings.seen === ver) return;
    const since = UI.settings.seen;
    UI.settings.seen = ver;
    saveSettings();
    if (!returning) return;
    setTimeout(() => {
      if (S.current === 'title' && !$('#menu').classList.contains('show')) openNews(null, since);
    }, 900);
  };

  // ---- réglages d'apparence
  function openLook(back) {
    const ov = $('#menu');
    const st = UI.settings;
    const nuit = st.theme === 'nuit';
    const seg = (key, items) =>
      `<div class="seg" data-key="${key}">` +
      items.map(([v, label, sub]) => `<button data-v="${v}" class="${(st[key] || items[0][0]) === v ? 'on' : ''}">${label}${sub ? `<small>${sub}</small>` : ''}</button>`).join('') +
      `</div>`;
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Apparence`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Apparence`}</h2><span>${L`Réglages enregistrés sur cet appareil`}</span></div>` +
      `<div class="look-sheet">` +
      `<div class="look-row"><div class="lab">${L`Ambiance`}</div>${seg('theme', [['nuit', T('Nef de nuit'), T('sombre, à la bougie')], ['jour', T('Verrière de jour'), T('claire, lumineuse')]])}</div>` +
      (nuit
        ? ''
        : `<div class="look-row"><div class="lab">${L`Couleur d’accent`}</div><div class="swatches" data-key="accent">` +
          ACCENTS.map(([n, c]) => `<button data-v="${c}" aria-label="${n}" title="${n}" class="${(st.accent || ACCENTS[0][1]) === c ? 'on' : ''}" style="background:${c}"></button>`).join('') +
          `</div></div>`) +
      `<div class="look-row"><div class="lab">${L`Taille des textes`}</div><div class="seg" data-key="bigText"><button data-v="0" class="${st.bigText ? '' : 'on'}">${L`Normale`}</button><button data-v="1" class="${st.bigText ? 'on' : ''}">${L`Grands textes`}<small>${L`cartes et bulles plus grandes`}</small></button></div></div>` +
      `<div class="look-row"><div class="lab">${L`Police des titres`}</div>${seg('titleFont', Object.entries(TITLE_FONTS).map(([k, v]) => [k, v[0]]))}<div class="font-demo">${L`Grimoire de Vitrail`}</div></div>` +
      `<div class="look-row"><div class="lab">${L`Fin de tour automatique`}</div><div class="seg" data-key="autoEnd"><button data-v="1" class="${st.autoEnd !== false ? 'on' : ''}">${L`Oui`}<small>${L`plus de carte jouable`}</small></button><button data-v="0" class="${st.autoEnd === false ? 'on' : ''}">${L`Non`}</button></div></div>` +
      (navigator.vibrate ? `<div class="look-row"><div class="lab">${L`Vibrations`}</div><div class="seg" data-key="vibrate"><button data-v="1" class="${st.vibrate !== false ? 'on' : ''}">${L`Oui`}<small>${L`coups, dégâts`}</small></button><button data-v="0" class="${st.vibrate === false ? 'on' : ''}">${L`Non`}</button></div></div>` : '') +
      `</div>` +
      `<button class="btn gold" id="lk-ok">${L`Terminé`}</button></div>`;
    ov.classList.add('show');
    const done = () => {
      ov.classList.remove('show');
      if (back) back();
    };
    $('#lk-ok').onclick = done;
    ov.onclick = (e) => {
      if (e.target === ov) done();
    };
    ov.querySelectorAll('[data-key]').forEach((grp) => {
      grp.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const flag = grp.dataset.key === 'vibrate' || grp.dataset.key === 'autoEnd' || grp.dataset.key === 'bigText';
          st[grp.dataset.key] = flag ? b.dataset.v === '1' : b.dataset.v;
          if (grp.dataset.key === 'vibrate') haptic(1);
          saveSettings();
          applyLook();
          openLook(back);
        };
      });
    });
  }

  // ---- réglages du son : deux volumes indépendants
  const SOUND_LEVELS = [['0', T('Coupé')], ['0.35', T('Bas')], ['0.7', T('Moyen')], ['1', T('Fort')]];
  const levelName = (v) => (SOUND_LEVELS.find(([x]) => Math.abs(Number(x) - v) < 0.05) || SOUND_LEVELS[2])[1].toLowerCase();
  const soundLabel = () => {
    const st = UI.settings;
    if (!st.music && !st.sfx) return T('coupé');
    return L`musique ${levelName(st.music)} · effets ${levelName(st.sfx)}`;
  };
  function openSound(back) {
    const ov = $('#menu');
    const st = UI.settings;
    const seg = (key) =>
      `<div class="seg" data-key="${key}">` +
      SOUND_LEVELS.map(([v, label]) => `<button data-v="${v}" class="${Math.abs(Number(v) - st[key]) < 0.05 ? 'on' : ''}">${label}</button>`).join('') +
      `</div>`;
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Son`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Son`}</h2><span>${L`Réglages enregistrés sur cet appareil`}</span></div>` +
      `<div class="look-sheet">` +
      `<div class="look-row"><div class="lab">${L`Musique`}</div>${seg('music')}</div>` +
      `<div class="look-row"><div class="lab">${L`Effets`}</div>${seg('sfx')}</div>` +
      `<p class="foot">${G.Audio && G.Audio.supported ? T('Sur iPhone, le son suit le bouton silencieux et ne coupe pas la musique d’une autre application.') : T('Ce navigateur ne permet pas de jouer le son du jeu.')}</p>` +
      `</div>` +
      `<button class="btn gold" id="snd-ok">${L`Terminé`}</button></div>`;
    ov.classList.add('show');
    const done = () => {
      ov.classList.remove('show');
      if (back) back();
    };
    $('#snd-ok').onclick = done;
    ov.onclick = (e) => {
      if (e.target === ov) done();
    };
    ov.querySelectorAll('[data-key]').forEach((grp) => {
      grp.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const key = grp.dataset.key;
          st[key] = Number(b.dataset.v);
          saveSettings();
          if (G.Audio) {
            G.Audio.setVolume(key, st[key]);
            if (key === 'sfx') G.Audio.sfx('relic');
          }
          openSound(back);
        };
      });
    });
  }

  // ---- bilans de partie anonymes (audit 10.3) : désactivés tant que le joueur ne les accepte pas
  const dataLabel = () => (UI.settings.telemetry ? T('activés') : T('désactivés'));
  function openData(back) {
    const ov = $('#menu');
    const P = G.Platform;
    const on = !!UI.settings.telemetry;
    const n = P ? P.reports().length : 0;
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Bilans anonymes`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Bilans anonymes`}</h2><span>${L`Facultatifs`}</span></div>` +
      `<div class="look-sheet">` +
      `<div class="data-text"><p class="foot">${T('Pour aider à équilibrer le jeu, chaque fin de partie peut laisser un court bilan : le héros, le palier, la salle de la défaite, les cartes et les reliques prises, la durée. Rien qui permette de t’identifier : ni nom, ni compte, ni appareil.')}</p>` +
      `<p class="foot">${P && P.telemetryUrl() ? T('Les bilans sont envoyés aux auteurs du jeu, sans aucun identifiant.') : T('Cette version n’envoie rien : les bilans restent sur ton appareil, et tu peux les copier pour les partager.')}</p></div>` +
      `<div class="look-row"><div class="lab">${L`Bilans de partie`}</div><div class="seg" id="dt-seg"><button data-v="1" class="${on ? 'on' : ''}">${L`Oui`}</button><button data-v="0" class="${on ? '' : 'on'}">${L`Non`}</button></div></div>` +
      (n ? `<div class="look-row"><div class="lab">${L`Sur cet appareil : ${n} bilan${n > 1 ? 's' : ''}`}</div><div class="seg"><button id="dt-copy">${L`Copier`}</button><button id="dt-clear">${L`Effacer`}</button></div></div>` : '') +
      `</div>` +
      `<button class="btn gold" id="dt-ok">${L`Terminé`}</button></div>`;
    ov.classList.add('show');
    const done = () => {
      ov.classList.remove('show');
      if (back) back();
    };
    $('#dt-ok').onclick = done;
    ov.onclick = (e) => {
      if (e.target === ov) done();
    };
    ov.querySelectorAll('#dt-seg button').forEach((b) => {
      b.onclick = () => {
        UI.settings.telemetry = b.dataset.v === '1';
        saveSettings();
        openData(back);
      };
    });
    if ($('#dt-copy')) $('#dt-copy').onclick = () => S.copyText(JSON.stringify(P.reports(), null, 1));
    if ($('#dt-clear')) {
      $('#dt-clear').onclick = () => {
        P.clearReports();
        openData(back);
      };
    }
  }

  // ---- menu de pause
  function openMenu() {
    const ov = $('#menu');
    const tile = (id, ic, label, sub) => `<button class="tile" id="${id}">${icon(ic)}<span class="t">${label}</span>${sub ? `<span class="s">${sub}</span>` : ''}</button>`;
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Pause`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Pause`}</h2><span>${R.run ? whereText() + L` · étage ${Math.min(R.run.step + 1, R.FLOORS + 1)}` : ''}</span></div>` +
      (R.run ? `<div class="rep-line" title="${L`Ta réputation`}">${S.repHTML()}</div>` : '') +
      (R.run && R.run.palier ? `<div class="fleaux">${R.activeFleaux(R.run.palier).map((f) => `<span title="${f.desc}"><b>${f.name}</b> ${f.desc}</span>`).join('')}</div>` : '') +
      `<div class="tiles">` +
      (R.run ? tile('m-deck', 'deck', T('Mon paquet'), L`${R.run.deck.length} cartes`) : '') +
      (R.run ? tile('m-glass', 'rose', T('Ma rosace'), L`${R.equippedVitraux().length}/${R.slotCount()} vitraux`) : '') +
      (S.current === 'combat' && S.openLog ? tile('m-log', 'log', T('Journal du combat'), T('les derniers tours')) : '') +
      tile('m-speed', 'speed', T('Animations'), motionLabel()) +
      tile('m-look', 'rose', T('Apparence'), UI.settings.theme === 'nuit' ? T('Nuit') : T('Jour')) +
      tile('m-sound', 'sound', T('Son'), soundLabel()) +
      tile('m-data', 'log', T('Bilans anonymes'), dataLabel()) +
      tile('m-gloss', 'bulb', T('Glossaire'), T('règles en bref')) +
      tile('m-news', 'bulb', T('Nouveautés'), T('version ') + (window.GRIMOIRE_VERSION || '')) +
      tile('m-tuto', 'bulb', T('Conseils'), T('les revoir')) +
      tile('m-intro', 'bulb', T('Introduction'), T('l’histoire en bref')) +
      tile('m-account', 'user', T('Compte'), T('et sauvegarde')) +
      (G.I18N ? tile('m-lang', 'globe', T('Langue'), G.I18N.NAMES[G.I18N.lang]) : '') +
      `</div>` +
      `<button class="btn gold" id="m-resume">${L`Reprendre`}</button>` +
      `<div class="sheet-foot"><button class="btn ghost sm" id="m-title">${L`Sauvegarder et quitter`}</button><button class="quit" id="m-abandon">${L`Abandonner`}</button></div>` +
      `</div>`;
    ov.classList.add('show');
    const close = () => ov.classList.toggle('show', false);
    $('#m-resume').onclick = close;
    ov.onclick = (e) => {
      if (e.target === ov) close();
    };
    const deckBtn = $('#m-deck');
    if (deckBtn) {
      deckBtn.onclick = () => {
        close();
        S.openDeck();
      };
    }
    const glassBtn = $('#m-glass');
    if (glassBtn) {
      glassBtn.onclick = () => {
        close();
        S.openGlass();
      };
    }
    $('#m-speed').onclick = () => {
      cycleMotion();
      openMenu();
    };
    $('#m-look').onclick = () => openLook(() => openMenu());
    $('#m-sound').onclick = () => openSound(() => openMenu());
    $('#m-data').onclick = () => openData(() => openMenu());
    $('#m-gloss').onclick = () => openGlossary(() => openMenu());
    $('#m-news').onclick = () => openNews(() => openMenu());
    if ($('#m-log')) $('#m-log').onclick = () => S.openLog(() => openMenu());
    $('#m-intro').onclick = () => openIntro(() => openMenu());
    $('#m-account').onclick = () => {
      close();
      openAccount();
    };
    // langue : on enregistre la partie, puis on recharge le jeu dans l'autre langue
    if ($('#m-lang')) {
      $('#m-lang').onclick = () => {
        if (S.current === 'combat' && S.C && S.C.busy) return UI.toast(T('Impossible de quitter pendant le tour de l’ennemi. Réessaie dans un instant.'));
        const langs = Object.keys(G.I18N.NAMES);
        UI.settings.lang = langs[(langs.indexOf(G.I18N.lang) + 1) % langs.length];
        saveSettings();
        if (S.current === 'combat') S.saveCombat('player');
        else if (R.run) R.save();
        location.reload();
      };
    }
    $('#m-tuto').onclick = () => {
      UI.settings.tuto = {};
      saveSettings();
      close();
      UI.toast(T('Les conseils réapparaîtront.'));
    };
    $('#m-title').onclick = () => {
      if (S.current === 'combat' && S.C.busy) {
        UI.toast(T('Impossible de quitter pendant le tour de l’ennemi. Réessaie dans un instant.'));
        return;
      }
      close();
      if (S.current === 'combat') S.saveCombat('player');
      else R.save();
      S.openHome('play');
    };
    let armed = false;
    $('#m-abandon').onclick = (e) => {
      if (!armed) {
        armed = true;
        e.currentTarget.textContent = T('Toucher encore pour abandonner');
        e.currentTarget.classList.add('armed');
        return;
      }
      close();
      if (R.run && R.run.daily) R.dailyEnd(R.run, false);
      R.clear();
      S.openHome('play');
    };
  }

  // ---- compte en ligne et transfert de progression
  UI.inGame = () => !['title', 'heroes', 'end', null].includes(S.current);
  UI.onCloudPulled = () => {
    if (S.current === 'title') S.renderTitle();
  };
  function cloudLine() {
    const Cl = G.Cloud;
    if (!Cl || !Cl.enabled()) return '';
    if (!Cl.loggedIn()) return T('Non connecté');
    const st = { syncing: T('synchronisation…'), ok: T('synchronisé'), offline: T('hors ligne : sera synchronisé plus tard'), error: Cl.message || T('erreur'), idle: '' }[Cl.status] || '';
    return L`Connecté : ${Cl.session.pseudo}${st ? ' · ' + st : ''}`;
  }
  /** Où la progression est gardée (audit 6.4) : nuage Steam, ou ce navigateur seulement. */
  function storeNote() {
    const where = G.Platform ? G.Platform.storage() : 'browser';
    if (where === 'files') return `<p class="acc-note">${L`Sur Steam, ta progression est aussi copiée dans le nuage Steam : elle te suit d’un ordinateur à l’autre.`}</p>`;
    if (where === 'browser') return `<p class="acc-note">${L`Pour l’instant, ta progression n’est gardée que dans ce navigateur : effacer ses données l’effacerait aussi.`}</p>`;
    if (where === 'app') return `<p class="acc-note">${L`Pour l’instant, ta progression n’est gardée que sur cet appareil.`}</p>`;
    return '';
  }
  function openAccount(tab) {
    const ov = $('#account');
    const Cl = G.Cloud;
    tab = tab || 'login';
    let cloud = '';
    if (!Cl || !Cl.enabled()) {
      cloud = `<p class="acc-note">${L`Les comptes en ligne ne sont pas encore activés pour ce jeu. En attendant, utilise le code de transfert ci-dessous pour passer d’un appareil à l’autre.`}</p>`;
    } else if (Cl.loggedIn()) {
      cloud =
        `<p class="acc-status">${esc(cloudLine())}</p><p class="acc-note">${L`${esc(Cl.session.user.email)} · ta progression est enregistrée en ligne et te suit sur tous tes appareils.`}</p>` +
        `<div class="actions"><button class="btn blue sm" id="acc-sync">${L`Synchroniser maintenant`}</button><button class="btn ghost sm" id="acc-out">${L`Se déconnecter`}</button></div>`;
    } else {
      const sign = tab === 'signup';
      cloud =
        `<div class="acc-tabs"><button class="${sign ? '' : 'on'}" id="acc-t-login">${L`Se connecter`}</button><button class="${sign ? 'on' : ''}" id="acc-t-signup">${L`Créer un compte`}</button></div>` +
        `<form class="acc-form" id="acc-form" novalidate>` +
        (sign ? `<label>${L`Pseudo`}<input id="acc-pseudo" autocomplete="nickname" maxlength="20" required></label>` : '') +
        `<label>E-mail<input id="acc-email" type="email" autocomplete="email" inputmode="email" required></label>` +
        `<label>${L`Mot de passe`}<input id="acc-pass" type="password" autocomplete="${sign ? 'new-password' : 'current-password'}" minlength="6" required></label>` +
        `<p class="acc-msg" id="acc-msg"></p>` +
        `<button class="btn gold" type="submit">${sign ? T('Créer mon compte') : T('Me connecter')}</button>` +
        `</form>`;
    }
    ov.innerHTML =
      `<div class="inner"><div class="panel-head"><h2>${L`Compte`}</h2><p>${L`Garde ta progression, et retrouve-la sur un autre appareil.`}</p></div>` +
      `<div class="scroll">` +
      `<div class="shop-sec">${L`Compte en ligne`}</div>${cloud}` +
      `<div class="shop-sec">${L`Transférer ma progression`}</div>` +
      storeNote() +
      `<p class="acc-note">${L`Un code contient tes héros éveillés, tes paliers et ta partie en cours. Copie-le ici, colle-le sur l’autre appareil.`}</p>` +
      `<div class="actions"><button class="btn sm" id="acc-export">${L`Afficher mon code`}</button><button class="btn sm" id="acc-import">${L`Coller un code`}</button></div>` +
      `<div id="acc-code"></div>` +
      `</div>` +
      `<div class="actions"><button class="btn gold" id="acc-close">${L`Fermer`}</button></div></div>`;
    ov.classList.add('show');
    const close = () => {
      ov.classList.toggle('show', false);
      if (S.current === 'title') S.renderTitle();
    };
    $('#acc-close').onclick = close;
    if (Cl && Cl.enabled()) {
      Cl.onChange = () => {
        const s = $('#account .acc-status');
        if (s) s.textContent = cloudLine();
        const t = $('#title .acc-line');
        if (t) t.textContent = cloudLine();
      };
      if (Cl.loggedIn()) {
        $('#acc-sync').onclick = () => Cl.sync(true);
        $('#acc-out').onclick = async () => {
          await Cl.signOut();
          openAccount();
        };
      } else {
        $('#acc-t-login').onclick = () => openAccount('login');
        $('#acc-t-signup').onclick = () => openAccount('signup');
        $('#acc-form').onsubmit = async (e) => {
          e.preventDefault();
          const email = $('#acc-email').value.trim();
          const pass = $('#acc-pass').value;
          const msg = $('#acc-msg');
          const pseudoEl = $('#acc-pseudo');
          if (!email || pass.length < 6 || (pseudoEl && !pseudoEl.value.trim())) {
            msg.textContent = pseudoEl ? T('Pseudo, e-mail et mot de passe (6 caractères au moins) sont nécessaires.') : T('E-mail et mot de passe (6 caractères au moins) sont nécessaires.');
            return;
          }
          msg.textContent = T('Un instant…');
          const err = pseudoEl ? await Cl.signUp(email, pass, pseudoEl.value.trim()) : await Cl.signIn(email, pass);
          if (err) {
            msg.textContent = err;
            return;
          }
          UI.toast(L`Bienvenue, ${Cl.session.pseudo} !`);
          openAccount();
        };
      }
    }
    $('#acc-export').onclick = () => {
      const code = R.exportCode();
      $('#acc-code').innerHTML =
        `<textarea id="acc-code-txt" readonly rows="4" aria-label="${L`Ton code de transfert`}">${code}</textarea>` +
        `<div class="actions"><button class="btn gold sm" id="acc-copy">${L`Copier`}</button></div>`;
      const ta = $('#acc-code-txt');
      $('#acc-copy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(code);
          UI.toast(T('Code copié'));
        } catch {
          ta.focus();
          ta.select();
          UI.toast(T('Sélectionné : copie-le avec le menu de ton téléphone'));
        }
      };
    };
    $('#acc-import').onclick = () => {
      $('#acc-code').innerHTML =
        `<textarea id="acc-in" rows="4" placeholder="${L`Colle ici le code (il commence par GV2-)`}" aria-label="${L`Code à importer`}"></textarea>` +
        `<p class="acc-msg" id="acc-in-msg"></p>` +
        `<div class="actions"><button class="btn gold sm" id="acc-apply">${L`Importer`}</button></div>`;
      let armed = false;
      $('#acc-apply').onclick = (e) => {
        const code = $('#acc-in').value;
        if (!code.trim()) return;
        if (R.hasSave() && !armed) {
          armed = true;
          e.currentTarget.textContent = T('Remplacer ma partie en cours ?');
          return;
        }
        const err = R.importCode(code);
        if (err) {
          $('#acc-in-msg').textContent = err;
          return;
        }
        R.run = null;
        R.saveMeta();
        UI.toast(T('Progression importée'));
        close();
      };
    };
  }
  UI.openAccount = openAccount;

  // un léger clic sous le doigt pour chaque bouton (les cartes ont leurs propres sons)
  document.addEventListener(
    'click',
    (e) => {
      if (!G.Audio || !e.target.closest) return;
      const b = e.target.closest('button, .tile, .choice, .mn');
      if (b && !b.disabled && !b.closest('.hand') && !b.classList.contains('potion')) G.Audio.sfx('ui');
    },
    true
  );

  UI.settings = { fast: false, intro: false, reduce: false, vibrate: true, autoEnd: true, tuto: {}, theme: 'nuit', accent: '', titleFont: 'dm', music: 0.7, sfx: 0.7, telemetry: false, bigText: false };
  const ACCENTS = [
    [T('Rubis'), '#a3202f'],
    [T('Cobalt'), '#2a56b8'],
    [T('Émeraude'), '#1f7a4d'],
    [T('Améthyste'), '#7a3fb0'],
    [T('Ambre'), '#b8731a'],
  ];
  const TITLE_FONTS = {
    dm: ['DM Serif', "'DM Serif Display', Georgia, serif"],
    fraunces: ['Fraunces', "'Fraunces', Georgia, serif"],
    gothic: [T('Gothique'), "'Grenze Gotisch', 'UnifrakturCook', Georgia, serif"],
  };
  /** Applique thème, couleur d’accent et police de titre (réglages « Apparence »). */
  function applyLook() {
    const st = UI.settings;
    const root = document.documentElement;
    const nuit = st.theme === 'nuit';
    root.setAttribute('data-theme', nuit ? 'nuit' : 'jour');
    if (!nuit && st.accent) root.style.setProperty('--accent', st.accent);
    else root.style.removeProperty('--accent');
    const f = TITLE_FONTS[st.titleFont];
    if (f && st.titleFont !== 'dm') root.style.setProperty('--display', f[1]);
    else root.style.removeProperty('--display');
    root.classList.toggle('reduce-motion', !!st.reduce);
    // grands textes (audit 2.2) : cartes et bulles plus grandes ; la main se recompose
    if (root.classList.contains('big-text') !== !!st.bigText) {
      root.classList.toggle('big-text', !!st.bigText);
      if (S.setCardWidth) S.setCardWidth();
      if (S.current === 'combat' && S.layoutHand) S.layoutHand();
    }
    if (G.FX && G.FX.setDust) G.FX.setDust(dustWanted());
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', nuit ? '#0b0710' : '#efe6d4');
  }
  UI.applyLook = applyLook;
  const motionLabel = () => (UI.settings.reduce ? T('réduites') : UI.settings.fast ? T('rapides') : T('normales'));
  /** normales → rapides → réduites (sans secousses ni éclats) → normales */
  function cycleMotion() {
    const st = UI.settings;
    if (st.reduce) {
      st.reduce = false;
      st.fast = false;
    } else if (st.fast) st.reduce = true;
    else st.fast = true;
    saveSettings();
    applyLook();
  }
  /** Petit retour tactile selon la force du coup (0 léger, 1 normal, 2 lourd). */
  function haptic(tier) {
    const st = UI.settings;
    if (!st.vibrate || st.reduce || !navigator.vibrate) return;
    navigator.vibrate(tier >= 2 ? [30, 30, 50] : tier === 1 ? 20 : 10);
  }
  function loadSettings() {
    let raw = null;
    try {
      raw = localStorage.getItem('grimoire-vitrail.settings');
      Object.assign(UI.settings, JSON.parse(raw || '{}'));
    } catch {
      /* ignoré */
    }
    // premier lancement : on suit la préférence du système (« réduire les animations », audit 9.2)
    if (!raw && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) UI.settings.reduce = true;
  }
  function saveSettings() {
    try {
      localStorage.setItem('grimoire-vitrail.settings', JSON.stringify(UI.settings));
    } catch {
      /* ignoré */
    }
  }
  // durées raccourcies en mode rapide
  const TM = (ms) => (UI.settings.fast ? Math.round(ms * 0.55) : ms);
  const ROMAN = ['', 'I', 'II', 'III'];
  const cycleTag = (run) => (run && run.cycle ? L`Boucle ${run.cycle + 1} · ` : '');
  const whereText = () => L`${cycleTag(R.run)}Acte ${ROMAN[R.run.act]} · ${G.ACT_POOLS[R.run.act].name}`;

  Object.assign(S, { $, $$, wait, esc, R, ROMAN, ST_ICON, TM, applyLook, cycleTag, bindTopbar, cardAria, cardEl, cardText, cloudLine, cycleMotion, go, haptic, icon, loadSettings, motionLabel, openAccount, openCardView, openData, openGlossary, openIntro, openLook, openMenu, openSound, refreshTopbar, saveSettings, show, dataLabel, soundLabel, topbar, tutorial, whereText });
})(window.G = window.G || {});
