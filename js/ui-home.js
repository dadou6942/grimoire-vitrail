/* Grimoire de Vitrail — interface : accueil, vitraux, carrefour (la carte des portes) */
(function (G) {
  'use strict';
  const UI = G.UI;
  const S = UI.shared;
  const R = G.Run;
  const { $, $$, wait, esc } = S;
  const { T, L } = G;
  const {
    ROMAN,
    bindTopbar,
    cloudLine,
    cycleMotion,
    go,
    icon,
    motionLabel,
    openAccount,
    openGlossary,
    openLook,
    refreshTopbar,
    saveSettings,
    topbar,
    tutorial,
    whereText,
  } = S;

  // ------------------------------------------------------------------ titre
  // une nouvelle version est installée : on recharge à l'écran titre (jamais en pleine partie)
  UI.onUpdateReady = function () {
    if (S.current === 'title') location.reload();
    else UI.toast(T('Mise à jour prête : elle s’appliquera au retour à l’écran titre.'));
  };
  // ------------------------------------------------------------------ accueil : onglets en bas
  // Collection · Héros · Jouer · Succès · Profil. La barre n'existe qu'entre deux ascensions.
  const HOME_TABS = [
    ['collection', T('Collection'), 'grid', 'saphir'],
    ['heroes', T('Héros'), 'hero', 'rubis'],
    ['play', T('Jouer'), 'play', 'or'],
    ['ach', T('Succès'), 'trophy', 'amethyste'],
    ['profile', T('Profil'), 'user', 'emeraude'],
  ];
  let homeTab = 'play';
  let selHero = 'chevalier';
  let selPalier = null;
  const anyPoints = () => G.Meta && Object.keys(G.HEROES).some((h) => R.heroUnlocked(h) && G.Meta.spendable(h));
  const startHero = () => (R.heroUnlocked(selHero) ? selHero : 'chevalier');
  // dernier héros et dernier palier choisis, retenus d'une session à l'autre dans les réglages (audit 1.5)
  let restored = false;
  function restoreChoice() {
    if (restored) return;
    restored = true;
    const st = UI.settings;
    if (st.lastHero && G.HEROES[st.lastHero]) selHero = st.lastHero;
    const p = st.palierBy && st.palierBy[selHero];
    if (Number.isInteger(p) && p >= 0) selPalier = p;
  }
  function rememberChoice() {
    const st = UI.settings;
    const by = st.palierBy && typeof st.palierBy === 'object' ? st.palierBy : (st.palierBy = {});
    if (st.lastHero === selHero && (selPalier === null || by[selHero] === selPalier)) return;
    st.lastHero = selHero;
    if (selPalier !== null) by[selHero] = selPalier;
    saveSettings();
  }
  /** Un palier vient de s'ouvrir : le sélecteur s'y place pour la prochaine ascension. */
  S.rememberPalier = (hero, p) => {
    restoreChoice();
    const st = UI.settings;
    (st.palierBy && typeof st.palierBy === 'object' ? st.palierBy : (st.palierBy = {}))[hero] = p;
    if (selHero === hero) selPalier = p;
    saveSettings();
  };

  /** Ouvre l'accueil sur un onglet (depuis n'importe quel écran). */
  function openHome(tab, hero) {
    if (tab) homeTab = tab;
    restoreChoice();
    if (hero && hero !== selHero) {
      selHero = hero;
      const p = UI.settings.palierBy && UI.settings.palierBy[hero];
      selPalier = Number.isInteger(p) ? p : null;
    }
    if (S.current === 'title') renderTitle();
    else go('title', renderTitle);
  }
  UI.openHome = openHome;
  // ancien point d'entrée du Grimoire : chaque page a maintenant son onglet
  function openHub(tab, hero) {
    const map = { skills: 'heroes', collection: 'collection', ach: 'ach', stats: 'profile' };
    openHome(map[tab] || 'heroes', hero);
  }
  UI.openHub = openHub;

  function renderTitle() {
    if (window.GRIMOIRE_UPDATE && S.current && S.current !== 'title') {
      location.reload();
      return;
    }
    const el = $('#title');
    const M = G.Meta;
    restoreChoice();
    // même onglet redessiné (compétence apprise, palier…) : on garde la position de défilement
    const prevBody = $('.home-body', el);
    const keepScroll = prevBody && prevBody.classList.contains('tab-' + homeTab) && S.current === 'title' ? prevBody.scrollTop : 0;
    const hero = homeTab === 'play' && R.hasSave() && R.load() ? R.run.hero : startHero();
    const lv = M.levelOf(M.hero(hero).xp);
    const pts = M.spendable(hero) ? M.points(hero) : 0;
    el.innerHTML =
      `<header class="home-head">` +
      `<button class="lv-badge" id="h-level" aria-label="${L`Niveau ${lv.level} : ouvrir les héros`}">${lv.level}</button>` +
      `<div class="lv-xp"><span>${G.heroShort(hero)} · ${lv.next ? `${lv.into} / ${lv.next}` : T('niveau max')}</span><i><b style="width:${lv.next ? Math.round((lv.into / lv.next) * 100) : 100}%"></b></i></div>` +
      (pts > 0 ? `<button class="pts-chip" id="h-points">${L`${pts} point${pts > 1 ? 's' : ''}`}</button>` : '') +
      `<button class="icon-btn" id="h-gear" aria-label="${L`Profil et réglages`}">${icon('gear')}</button>` +
      `</header>` +
      `<div class="home-body tab-${homeTab}"></div>` +
      `<nav class="tabbar" role="tablist">${HOME_TABS.map(
        ([k, n, ic, pal]) =>
          `<button role="tab" aria-selected="${k === homeTab}" class="${k === homeTab ? 'on' : ''}${k === 'play' ? ' play' : ''}" data-t="${k}">` +
          `<span class="disc" style="background-image:url(${G.Art.rosace('tab-' + k, pal, k === 'play' ? 96 : 60)})">${icon(ic)}</span>` +
          `<span class="nm">${n}</span>${k === 'heroes' && anyPoints() ? '<i class="dot"></i>' : ''}</button>`
      ).join('')}</nav>`;
    $$('.tabbar button', el).forEach((b) => {
      b.onclick = () => {
        if (b.dataset.t === homeTab) return;
        homeTab = b.dataset.t;
        renderTitle();
      };
    });
    $('#h-level').onclick = () => openHome('heroes', hero);
    $('#h-gear').onclick = () => openHome('profile');
    if ($('#h-points')) $('#h-points').onclick = () => openHome('heroes', hero);
    const body = $('.home-body', el);
    if (homeTab === 'play') homePlay(body);
    else if (homeTab === 'heroes') homeHeroes(body);
    else if (homeTab === 'collection') S.hubCollection(body);
    else if (homeTab === 'ach') S.hubAch(body);
    else homeProfile(body);
    body.scrollTop = keepScroll;
  }

  // ---- Jouer : l'ascension en cours, ou le porteur choisi et « Nouvelle ascension »
  const dayLabel = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(G.I18N ? G.I18N.locale() : 'fr-FR', { day: 'numeric', month: 'short' });
  };
  /** Texte à partager : une ligne, lisible dans une conversation. */
  function shareLine(run, won) {
    const h = G.heroShort(run.hero);
    const head = run.daily ? L`Verrière du ${dayLabel(run.daily)}` : T('Grimoire de Vitrail');
    return L`${head} — ${h}, palier ${run.palier || 0} — ${run.trueEnd ? T('vraie fin') : run.cycle ? L`${run.cycle} boucle${run.cycle > 1 ? 's' : ''} sans fin, tombé à l’acte ${ROMAN[run.act]}` : won ? T('victoire') : L`défaite à l’acte ${ROMAN[run.act]}`}, étage ${run.floor} · ${run.stats.kills} ennemis${run.stats.time ? L` · ${Math.max(1, Math.round(run.stats.time / 60))} min` : ''}`;
  }
  function copyText(txt) {
    const done = () => UI.toast(T('Copié : tu peux le coller où tu veux.'));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => window.prompt(T('Copie ce texte :'), txt));
    else window.prompt(T('Copie ce texte :'), txt);
  }
  /** Carte de la Verrière du jour sur l'écran « Jouer ». */
  function dailyCard() {
    const info = R.dailyInfo();
    const done = R.dailyToday();
    const d = R.meta.daily || {};
    const h = G.HEROES[info.hero];
    const hn = G.heroShort(h.id);
    const fl = info.palier ? ` · ${R.FLEAUX[info.palier].name}` : '';
    let state;
    if (!done) state = `<button class="btn sm gold" id="b-daily">${L`Jouer`}</button>`;
    else if (done.status === 'won') state = `<div class="d-res won">${L`Victoire`}<small>${L`étage ${done.floor}`}</small></div>`;
    else if (done.status === 'playing') state = `<div class="d-res">${L`Non terminée`}</div>`;
    else state = `<div class="d-res">${L`Acte ${ROMAN[done.act]}`}<small>${L`étage ${done.floor}`}</small></div>`;
    return (
      `<div class="daily"><div class="d-head"><b>${L`Verrière du ${dayLabel(info.key)}`}</b><span>${d.streak ? L`série : ${d.streak} jour${d.streak > 1 ? 's' : ''}` : T('une tentative par jour')}</span></div>` +
      `<div class="d-body"><img alt="" src="${G.Art.hero(info.hero)}"><div><b>${hn}</b><span>${L`Palier ${info.palier}${fl} · sans compétences`}</span></div>${state}</div></div>`
    );
  }

  function homePlay(body) {
    const run = R.hasSave() && R.load() ? R.run : null;
    if (run) {
      const h = G.HEROES[run.hero];
      const boss = run.step >= R.FLOORS;
      const steps = Array.from({ length: R.FLOORS + 1 }, (_, i) => `<i class="${i < run.step ? 'd' : i === run.step ? 'c' : ''}${i === R.FLOORS ? ' boss' : ''}"></i>`).join('');
      body.innerHTML =
        `<div class="run-card"><div class="k">${L`Ascension en cours`}</div><div class="t">${L`${S.cycleTag(run)}Acte ${ROMAN[run.act]} · ${G.ACT_POOLS[run.act].name}`}</div>` +
        `<div class="steps">${steps}<span>${boss ? T('le gardien') : L`étage ${run.step + 1} sur ${R.FLOORS}`}</span></div>` +
        `<div class="row"><span class="hp">${icon('heart')} ${run.hp} / ${run.maxHp}</span><span class="gold">${icon('coin')} ${L`${run.gold} or`}</span><span>${L`${run.deck.length} cartes`}</span></div></div>` +
        `<div class="play-hero"><img alt="" src="${G.Art.hero(run.hero)}"></div>` +
        `<h2 class="play-name">${h.name}</h2>` +
        `<div class="chips">${run.daily ? `<span>${L`Verrière du`} <b>${dayLabel(run.daily)}</b></span>` : ''}<span>${L`Palier`} <b>${run.palier || 0}</b></span>${run.cycle ? `<span>${L`Boucle`} <b>${run.cycle + 1}</b></span>` : ''}<span>${L`Pactes :`} <b>${(run.pacts || []).length || T('aucun')}</b></span>${run.mut && G.MUTATORS[run.mut] ? `<span>${L`Mutateur :`} <b>${G.MUTATORS[run.mut].name}</b></span>` : ''}${G.buildOf(run.hero, run.build) ? `<span><b>${G.buildOf(run.hero, run.build).name}</b></span>` : ''}<span>${L`Reliques :`} <b>${run.relics.length}</b></span></div>` +
        `<button class="btn gold play-go" id="b-continue">${L`Continuer`}</button>` +
        `<button class="link-btn" id="b-abandon">${L`Abandonner et recommencer`}</button>`;
      $('#b-continue').onclick = () => continueRun();
      let armed = false;
      $('#b-abandon').onclick = (e) => {
        if (!armed) {
          armed = true;
          e.currentTarget.textContent = T('Toucher encore : la partie en cours sera perdue');
          e.currentTarget.classList.add('armed');
          return;
        }
        if (R.run && R.run.daily) R.dailyEnd(R.run, false);
        R.clear();
        renderTitle();
      };
      return;
    }
    const id = startHero();
    const h = G.HEROES[id];
    const maxP = R.maxPalier(id);
    if (selPalier === null || selPalier > maxP) selPalier = maxP;
    rememberChoice();
    // premier lancement : pas de jargon (Palier, Pactes, Voie) ni de seconde partie à choisir tant qu'aucune ascension n'est terminée
    const rookie = !((R.meta.stats && R.meta.stats.runs) || R.meta.wins);
    // premier lancement sur téléphone : on propose les grands textes (cartes deux par rangée) une fois (second audit 2.2)
    const phone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 500;
    const askText = rookie && phone && !UI.settings.askedText;
    const textAsk = askText
      ? `<div class="look-row text-ask"><div class="lab">${L`Taille des textes`}</div><div class="seg" id="text-ask"><button data-v="0" class="${UI.settings.bigText ? '' : 'on'}">${L`Normale`}</button><button data-v="1" class="${UI.settings.bigText ? 'on' : ''}">${L`Grands textes`}</button></div></div>`
      : '';
    const chips = rookie ? '' : `<div class="chips"><button id="b-palier">${L`Palier`} <b>${selPalier}</b></button><button id="b-pacts">${L`Pactes :`} <b>${S.pactLabel()}</b></button><button id="b-build">${S.buildLabel(id)}</button></div>`;
    body.innerHTML =
      `<div class="play-title"><div class="kicker">${L`Un jeu de cartes et de verre`}</div><h1>${L`Grimoire`}<small>${L`de Vitrail`}</small></h1></div>` +
      `<button class="play-hero" id="b-pick-hero" aria-label="${L`Changer de porteur`}"><img alt="" src="${G.Art.hero(id)}"></button>` +
      `<h2 class="play-name">${h.name}</h2><div class="play-sub">${h.title}</div>` +
      chips +
      textAsk +
      `<button class="btn gold play-go" id="b-start">${rookie ? T('Commencer l’aventure') : T('Nouvelle ascension')}</button>` +
      (rookie ? '' : dailyCard()) +
      `<div class="foot">${R.meta.wins ? L`Victoires : ${R.meta.wins}` : rookie ? T('Trois actes, un gardien au bout de chacun. Une partie dure une vingtaine de minutes.') : T('La rosace attend ton retour.')}</div>`;
    const dbtn = $('#b-daily');
    if (dbtn) {
      dbtn.onclick = () => {
        const info = R.dailyInfo();
        if (R.dailyToday()) return;
        R.dailyStart(info);
        R.newRun(info.hero, info.palier, [], { daily: info.key });
        go('map', renderMap).then(() => UI.toast(T('Verrière du ') + dayLabel(info.key)));
      };
    }
    $('#b-pick-hero').onclick = () => openHome('heroes');
    document.querySelectorAll('#text-ask button').forEach((b) => {
      b.onclick = () => {
        UI.settings.bigText = b.dataset.v === '1';
        S.saveSettings();
        S.applyLook();
        document.querySelectorAll('#text-ask button').forEach((x) => x.classList.toggle('on', x === b));
      };
    });
    if (!rookie) {
      $('#b-palier').onclick = () => openHome('heroes');
      $('#b-pacts').onclick = () => S.openPacts();
      $('#b-build').onclick = () => {
        S.cycleBuild(id);
        renderTitle();
      };
    }
    $('#b-start').onclick = () => {
      if (askText) {
        UI.settings.askedText = true; // proposé une fois : ensuite, le réglage vit dans Apparence
        S.saveSettings();
      }
      R.newRun(id, selPalier, S.selPacts.filter((p) => G.Meta.pactAvailable(p)), { mut: S.selMut && G.Meta.mutAvailable(S.selMut) ? S.selMut : undefined, build: (S.buildFor(id) || {}).id });
      go('map', renderMap).then(() => UI.toast(T('Acte I · ') + G.ACT_POOLS[1].name));
    };
  }

  // ---- Héros : choix du porteur, palier, pactes, arbre de compétences
  function homeHeroes(body) {
    const h = G.HEROES[selHero];
    const open = R.heroUnlocked(selHero);
    const maxP = R.maxPalier(selHero);
    if (selPalier === null || selPalier > maxP) selPalier = maxP;
    rememberChoice();
    const g = R.meta.guardians || 0;
    const lockText = (x) => L`Bats ${x.unlock} gardien${x.unlock > 1 ? 's' : ''} (${Math.min(g, x.unlock)}/${x.unlock})`;
    const wins = (R.meta.winsBy && R.meta.winsBy[selHero]) || 0;
    body.innerHTML =
      `<div class="hero-row">${Object.values(G.HEROES)
        .map((x) => {
          const ok = R.heroUnlocked(x.id);
          return (
            `<button class="hero-pick ${x.id === selHero ? 'sel' : ''} ${ok ? '' : 'locked'}" data-h="${x.id}"><img alt="" src="${G.Art.hero(x.id)}">` +
            `<div class="nm">${G.heroShort(x.id)}${ok && G.Meta.spendable(x.id) ? ' <i class="dot"></i>' : ''}</div>${ok ? '' : `<div class="lock">${lockText(x)}</div>`}</button>`
          );
        })
        .join('')}</div>` +
      `<div class="hero-info"><h3>${h.name}</h3><div class="sub">${h.title}</div><p>${h.desc}</p>` +
      (open
        ? `<div class="facts"><span>${icon('heart')} ${L`${h.hp} PV`}</span><span>${L`Relique : ${G.RELICS[h.relic].name}`}</span>${wins ? `<span>${L`Victoires : ${wins}`}</span>` : ''}</div>` +
          `<div class="palier"><button class="icon-btn" id="p-minus" ${selPalier <= 0 ? 'disabled' : ''} aria-label="${L`Palier inférieur`}">−</button>` +
          `<div class="p-txt"><b>${L`Palier ${selPalier}${selPalier ? ' · ' + R.FLEAUX[selPalier].name : ''}`}</b><span>${R.PALIERS[selPalier]}</span>${maxP === 0 ? T('<span class="p-hint">Gagne une partie pour débloquer le palier 1.</span>') : selPalier > 0 ? T('<span class="p-hint">Les paliers s’additionnent.</span>') : ''}</div>` +
          `<button class="icon-btn" id="p-plus" ${selPalier >= maxP ? 'disabled' : ''} aria-label="${L`Palier supérieur`}">+</button></div>` +
          `<div class="hero-extra"><button class="btn sm" id="b-pacts">${L`Pactes :`} ${S.pactLabel()}</button>` +
          `<button class="btn gold sm" id="b-hero-play">${h.play}</button></div>`
        : `<div class="facts"><span>${L`${lockText(h)} pour l’éveiller.`}</span></div>`) +
      `</div>` +
      (open ? `<div class="shop-sec">${L`Compétences`}</div><div class="hero-tree"></div>` : '') +
      (open ? `<div class="shop-sec">${L`Déblocages · ${G.Meta.trackCount(selHero).open}/${G.Meta.trackCount(selHero).total}`}</div><p class="track-intro">${T('Chaque niveau de ce héros ajoute des cartes, des reliques ou des vitraux à sa réserve.')}</p><div class="hero-track"></div>` : '');
    $$('.hero-pick', body).forEach((b) => {
      b.onclick = () => {
        selHero = b.dataset.h;
        const p = UI.settings.palierBy && UI.settings.palierBy[selHero];
        selPalier = Number.isInteger(p) ? p : null;
        renderTitle();
      };
    });
    $$('.facts svg', body).forEach((x) => (x.style.cssText = 'width:16px;height:16px;fill:#c21f31;vertical-align:-2px'));
    if (!open) return;
    $('#b-pacts').onclick = () => S.openPacts();
    $('#b-hero-play').onclick = () => openHome('play');
    $('#p-minus').onclick = () => {
      selPalier = Math.max(0, selPalier - 1);
      renderTitle();
    };
    $('#p-plus').onclick = () => {
      selPalier = Math.min(maxP, selPalier + 1);
      renderTitle();
    };
    S.hubHero = selHero;
    S.hubSkills($('.hero-tree', body));
    S.hubTrack($('.hero-track', body), selHero);
  }

  // ---- Profil : compte, réglages, statistiques
  function homeProfile(body) {
    body.innerHTML =
      `<div class="profile-top">` +
      `<button class="tile" id="pf-account">${icon('user')}<span class="t">${L`Compte`}</span><span class="s">${G.Cloud && G.Cloud.enabled() && G.Cloud.loggedIn() ? T('connecté') : T('et sauvegarde')}</span></button>` +
      `<button class="tile" id="pf-speed">${icon('speed')}<span class="t">${L`Animations`}</span><span class="s">${motionLabel()}</span></button>` +
      `<button class="tile" id="pf-look">${icon('rose')}<span class="t">${L`Apparence`}</span><span class="s">${UI.settings.theme === 'nuit' ? T('Nuit') : T('Jour')}</span></button>` +
      `<button class="tile" id="pf-sound">${icon('sound')}<span class="t">${L`Son`}</span><span class="s">${S.soundLabel()}</span></button>` +
      `<button class="tile" id="pf-gloss">${icon('bulb')}<span class="t">${L`Glossaire`}</span><span class="s">${L`règles en bref`}</span></button>` +
      `<button class="tile" id="pf-tuto">${icon('bulb')}<span class="t">${L`Conseils`}</span><span class="s">${L`les revoir`}</span></button>` +
      `<button class="tile wide" id="pf-data">${icon('log')}<span class="t">${L`Bilans anonymes`}</span><span class="s">${S.dataLabel()}</span></button>` +
      `</div>` +
      (G.Cloud && G.Cloud.enabled() ? `<div class="foot acc-line">${esc(cloudLine())}</div>` : '') +
      `<div class="stats-body"></div>` +
      `<div class="version">${L`Version ${window.GRIMOIRE_VERSION || 'locale'}`}</div>`;
    $('#pf-account').onclick = () => openAccount();
    $('#pf-speed').onclick = () => {
      cycleMotion();
      renderTitle();
    };
    $('#pf-look').onclick = () => openLook(() => renderTitle());
    $('#pf-sound').onclick = () => S.openSound(() => renderTitle());
    $('#pf-data').onclick = () => S.openData(() => renderTitle());
    $('#pf-gloss').onclick = () => openGlossary(() => renderTitle());
    $('#pf-tuto').onclick = () => {
      UI.settings.tuto = {};
      saveSettings();
      UI.toast(T('Les conseils réapparaîtront.'));
    };
    S.hubStats($('.stats-body', body));
  }

  /** Reprend la partie exactement où on l'avait laissée. */
  function continueRun() {
    if (!R.load()) return;
    const run = R.run;
    const st = run.resume;
    const d = run.pending;
    if (st && st.screen === 'combat' && st.snap) return go('combat', () => S.startCombat(null, st.type, st.mod, st));
    if (st && st.screen === 'trial') return S.openTrialEnd();
    if (st && st.screen === 'reward') {
      S.C.type = st.type;
      return go('reward', () => S.renderReward(st.rw));
    }
    if (st && st.screen === 'shop') {
      S.stock = st.stock;
      return go('shop', () => S.renderShop(false));
    }
    if (st && st.screen === 'event') {
      const ev = G.EVENTS.find((x) => x.id === st.id);
      if (ev) return go('event', () => S.renderEvent(ev, st.result || (st.chosen ? T('Tu as déjà fait ton choix. Tu poursuis ta route.') : undefined)));
    }
    if (st && st.screen === 'altar') return go('altar', S.renderAltar);
    if (st && st.screen === 'treasure') return go('reward', () => renderTreasure(st.pool));
    // une porte franchie juste avant de quitter : on y retourne
    if (d && !st) {
      if (d.type === 'combat' || d.type === 'elite' || d.type === 'boss') return go('combat', () => S.startCombat(S.doorSpec(d), d.type, d.mod));
      if (d.type === 'event') return go('event', () => S.renderEvent(R.nextEvent()));
      if (d.type === 'merchant') return go('shop', () => S.renderShop(true));
      if (d.type === 'altar') return go('altar', S.renderAltar);
      if (d.type === 'treasure') return go('reward', () => renderTreasure());
    }
    go('map', renderMap);
  }


  // ------------------------------------------------------------------ vitraux : rosace, choix, réputation
  /** Une tuile de vitrail (récompense, marchand, choix). */
  function vitrailTile(id, lvl, extra) {
    const v = G.VITRAUX[id];
    return `<button class="shop-relic shop-vit ${extra || ''}" data-id="${id}"><img alt="" src="${G.Art.vitrail(id)}"><div class="t">${v.name}${lvl ? ' ✦' : ''}</div><div class="d">${v.lv[lvl ? 1 : 0].desc}</div></button>`;
  }
  /** La jauge Lumière / Ombre. */
  function repHTML() {
    const r = R.run.rep || 0;
    let cells = '';
    for (let i = -R.REP_MAX; i <= R.REP_MAX; i++) cells += `<i class="${i === 0 ? 'mid' : ''}${r > 0 && i > 0 && i <= r ? ' on light' : ''}${r < 0 && i < 0 && i >= r ? ' on dark' : ''}"></i>`;
    const fx = r >= 4 ? T('Autels : +6 PV · marchand : −10 %') : r >= 2 ? T('Autels : +6 PV') : r <= -4 ? T('Or : +20 % · 1 Force au début des combats') : r <= -2 ? T('Or : +20 %') : T('Aucun effet pour l’instant');
    return `<div class="rep-bar"><span>${L`Ombre`}</span><div class="cells">${cells}</div><span>${L`Lumière`}</span></div><div class="rep-desc"><b>${R.repName(r)}</b> · ${fx}</div>`;
  }

  /** Choisir un vitrail parmi une liste [{id, lvl}] ; renvoie une promesse (indice choisi, ou null si annulé). */
  UI.pickVitrail = function (title, entries, cancelable, verb) {
    return new Promise((resolve) => {
      const ov = $('#pick');
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${title}</h2><p>${entries.length ? T('Touche un vitrail, puis confirme.') : T('Rien à choisir.')}</p></div>` +
        `<div class="scroll"><div class="shop-relics v-pick">${entries.map((e, k) => vitrailTile(e.id, e.lvl).replace('data-id', `data-k="${k}" data-id`)).join('')}</div></div>` +
        `<div class="actions">${cancelable ? `<button class="btn ghost" id="b-vp-cancel">${L`Annuler`}</button>` : ''}<button class="btn gold" id="b-vp-ok" ${entries.length ? 'disabled' : ''}>${entries.length ? verb || T('Confirmer') : T('Continuer')}</button></div></div>`;
      let sel = -1;
      $$('.shop-vit', ov).forEach((b) => {
        b.onclick = () => {
          sel = Number(b.dataset.k);
          $$('.shop-vit', ov).forEach((x) => x.classList.toggle('picked', x === b));
          $('#b-vp-ok').disabled = false;
        };
      });
      const done = (v) => {
        ov.classList.remove('show');
        resolve(v);
      };
      $('#b-vp-ok').onclick = () => done(entries.length && sel >= 0 ? sel : null);
      const cancel = $('#b-vp-cancel');
      if (cancel) cancel.onclick = () => done(null);
      ov.classList.add('show');
    });
  };
  function vitrailGainText(id) {
    const where = R.gainVitrail(id);
    return `${G.VITRAUX[id].name} ${where === 'on' ? T('est serti dans ta rosace.') : T('rejoint ton coffre : toutes tes alvéoles sont pleines.')}`;
  }
  /** Gagner un vitrail parmi n propositions (événements). Renvoie un message. */
  R.chooseVitrail = async function (n, title) {
    const ids = R.vitrailChoices(n);
    if (!ids.length) return T('Plus aucun vitrail à trouver.');
    if (G.Meta) G.Meta.seeAll('v', ids);
    const k = await UI.pickVitrail(title || T('Choisis un vitrail'), ids.map((id) => ({ id, lvl: 0 })), false);
    return vitrailGainText(ids[k === null ? 0 : k]);
  };
  R.gainRandomVitrail = function () {
    const pool = R.vitrailPool();
    if (!pool.length) return T('Aucun vitrail ne répond.');
    return vitrailGainText(G.pick(pool));
  };
  /** Raviver un vitrail (niveau 2). Renvoie un message, ou null si annulé. */
  R.chooseRevive = async function (cancelable) {
    const list = R.run.vitraux.map((v, i) => ({ id: v.id, lvl: v.lvl, i })).filter((e) => !e.lvl);
    if (!list.length) return T('Tous tes vitraux sont déjà ravivés.');
    const k = await UI.pickVitrail(T('Raviver un vitrail'), list.map((e) => ({ id: e.id, lvl: 0 })), cancelable, T('Raviver'));
    if (k === null) return cancelable ? null : T('Tu renonces.');
    R.reviveVitrail(list[k].i);
    return L`${G.VITRAUX[list[k].id].name} brille plus fort : ${G.VITRAUX[list[k].id].lv[1].desc}`;
  };

  /** La rosace : les alvéoles ouvertes, et le coffre à vitraux. */
  function openGlass() {
    const ov = $('#glass');
    const run = R.run;
    let lit = null; // vitrail qu'on vient de sertir : il s'allume
    const draw = () => {
      const slots = R.slotCount();
      const eq = R.equippedVitraux();
      const inCombat = S.current === 'combat';
      let rose = '';
      for (let i = 0; i < 3; i++) {
        const v = eq[i];
        const open = i < slots;
        rose +=
          `<div class="gslot s${i} ${open ? 'open' : 'locked'} ${v ? 'full' : ''} ${v && v === lit ? 'lighting' : ''}">` +
          (v ? `<img alt="" src="${G.Art.vitrail(v.id)}"><span class="gname">${G.VITRAUX[v.id].name}</span>` : open ? `<span class="gempty">${L`vide`}</span>` : `<span class="glock">${L`Acte ${ROMAN[i + 1]}`}</span>`) +
          `</div>`;
      }
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${L`La Rosace`}</h2><p>${L`${slots} alvéole${slots > 1 ? 's' : ''} ouverte${slots > 1 ? 's' : ''} : une de plus à chaque acte.`}</p></div>` +
        `<div class="scroll"><div class="rosace-board">${rose}</div>` +
        `<div class="shop-sec">${L`Ton coffre à vitraux`}</div>` +
        (run.vitraux.length
          ? `<div class="v-list">${run.vitraux
              .map((v, i) => {
                const d = G.VITRAUX[v.id];
                return `<button class="v-item ${v.on ? 'on' : ''}" data-i="${i}"><img alt="" src="${G.Art.vitrail(v.id)}"><div class="vt"><div class="t">${d.name}${v.lvl ? ' ✦' : ''}</div><div class="d">${d.lv[v.lvl ? 1 : 0].desc}</div>${v.lvl ? '' : `<div class="d lv1">${L`Ravivé : ${d.lv[1].desc}`}</div>`}</div><span class="v-act">${v.on ? T('Retirer') : T('Sertir')}</span></button>`;
              })
              .join('')}</div>`
          : `<p class="foot">${L`Aucun vitrail pour l’instant. Les élites, les gardiens et le premier combat en offrent ; le marchand en vend.`}</p>`) +
        (inCombat ? `<p class="foot">${L`On ne change pas de vitrail en plein combat.`}</p>` : `<p class="foot">${L`Les vitraux sertis agissent gratuitement au début de chaque combat. L’autel peut les raviver.`}</p>`) +
        `<div class="shop-sec">${L`Réputation`}</div><div class="rep-box">${repHTML()}</div></div>` +
        `<div class="actions"><button class="btn gold" id="b-glass-close">${L`Fermer`}</button></div></div>`;
      $$('.v-item', ov).forEach((b) => {
        b.onclick = () => {
          if (inCombat) return UI.toast(T('Pas en plein combat.'));
          const entry = run.vitraux[Number(b.dataset.i)];
          if (!R.toggleVitrail(Number(b.dataset.i))) return UI.toast(T('Toutes tes alvéoles sont pleines : retire d’abord un vitrail.'));
          if (G.Audio) G.Audio.sfx('glassSet');
          lit = entry && entry.on ? entry : null;
          draw();
          if (lit) S.haptic(0);
          if (S.current) refreshTopbar($('#' + S.current));
        };
      });
      $('#b-glass-close').onclick = () => ov.classList.remove('show');
    };
    draw();
    ov.classList.add('show');
  }
  UI.openGlass = openGlass;

  // ------------------------------------------------------------------ carrefour : choisir sa porte
  // pictogramme de chaque type de salle, lisible même de loin (le vitrail reste en fond de médaillon)
  const NODE_ICON = { combat: 'sword', elite: 'skull', merchant: 'coin', altar: 'altar', event: 'mystery', boss: 'crown', treasure: 'chest' };
  const NODE_NAME = { combat: T('Combat'), elite: T('Élite'), merchant: T('Marchand'), altar: T('Autel'), event: T('Mystère'), boss: T('Gardien'), treasure: T('Trésor') };
  function doorInfo(d) {
    const run = R.run;
    if (d.type === 'combat' || d.type === 'elite' || d.type === 'boss') {
      const e = G.ENEMIES[d.enemy];
      const mod = d.mod ? G.MODS[d.mod] : null;
      const reward = d.type === 'boss' ? T('Relique de gardien · carte rare · PV restaurés') : d.type === 'elite' ? T('Relique · beaucoup d’or · carte') : T('Or · carte · peut-être une fiole');
      // PV annoncés = PV à l'arrivée : même calcul que la création de l'ennemi (variante, meute, palier, boucle)
      const hpTxt = (id, minion) => {
        const [a, b] = R.enemyHpRange(id, minion, d.mod);
        return a === b ? L`${a} PV` : L`${a} à ${b} PV`;
      };
      const named = (id, minion) => L`${G.ENEMIES[id].name} (${hpTxt(id, minion)})`;
      const others = (d.group || []).slice(1).map((id) => named(id, 'escort'));
      const rude = d.mod === 'rude';
      const groupTxt = !d.group
        ? ''
        : d.minion === 'escort'
          ? L`${hpTxt(d.enemy)}. Escorté par : ${others.join(', ')}. `
          : rude
            ? L`${d.group.map((id) => named(id, d.minion)).join(', ')}. `
            : L`Une meute : ${d.group.map((id) => named(id, d.minion)).join(', ')}. Chacun est plus faible, mais ils frappent ensemble. `;
      return {
        kicker: d.type === 'boss' ? T('Gardien de l’acte') : d.type === 'elite' ? (d.group ? T('Élite escortée') : T('Élite')) : rude ? T('Combat rude') : d.group ? L`Meute ×${d.group.length}` : T('Combat'),
        group: d.group ? d.group.length : 0,
        title: rude ? T('Meute rude') : d.group && d.minion !== 'escort' ? T('Meute') : e.name,
        art: G.Art.enemy(d.enemy),
        portrait: true,
        desc: (mod ? `<b class="mod">${mod.name}</b> ${mod.desc} ` : '') + (groupTxt || hpTxt(d.enemy) + '.'),
        reward: (mod ? `${reward} · <b>${mod.reward}</b>` : reward) + (d.group ? T(' · <b>butin plus riche</b>') : ''),
      };
    }
    const ROOM = {
      event: [T('Mystère'), T('Une rencontre inattendue : un choix, un risque, une chance.'), T('Imprévisible')],
      merchant: [T('Le Marchand'), L`Cartes, reliques et fioles. Ta bourse : ${run.gold} or.`, T('Achats · effacer une carte')],
      altar: [T('L’Autel'), T('Repose-toi ou grave une rune sur une carte.'), R.altarHeal() > 0 ? L`Soin de ${R.altarHeal()} PV, amélioration ou bénédiction` : T('Amélioration ou bénédiction (pas de soin)')],
      treasure: [T('Le Trésor'), T('Un reliquaire oublié, sans gardien.'), T('Une relique au choix parmi deux')],
    }[d.type];
    return { kicker: NODE_NAME[d.type], title: ROOM[0], art: G.Art.node(d.type), desc: ROOM[1], reward: ROOM[2] };
  }

  /**
   * La carte de l'acte : on la lit de bas en haut. Chaque salle est reliée à celles de l'étage suivant ;
   * on ne peut aller que là où le chemin mène. Le gardien attend tout en haut.
   */
  function renderMap() {
    const run = R.run;
    const el = $('#map');
    const rows = run.route.rows;
    const boss = run.step >= R.FLOORS;
    const reach = run.doors;
    // position d'une salle, en pourcentage de la carte (le gardien en haut, l'étage 1 en bas)
    const X = (col) => ((col + 0.5) / R.COLS) * 100;
    const Y = (row) => ((R.FLOORS - row + 0.5) / (R.FLOORS + 1)) * 100;
    const visited = (r, i) => r < run.step && (run.path || [])[r] === i;
    const isReach = (r, i) => (boss ? r === R.FLOORS : r === run.step && reach.some((d) => d.idx === i));
    let lines = '';
    rows.forEach((row, r) => {
      row.forEach((n) => {
        const targets = r === R.FLOORS - 1 ? [{ col: 2, y: Y(R.FLOORS), boss: true, idx: 0 }] : n.next.map((k) => ({ col: rows[r + 1][k].col, y: Y(r + 1), idx: k }));
        targets.forEach((t) => {
          const done = t.boss ? visited(r, n.idx) : visited(r, n.idx) && visited(r + 1, t.idx);
          const live = r === run.step - 1 && run.at === n.idx;
          const open = !boss && !live && r === run.step - 1 && run.at === null;
          lines += `<line class="${done ? 'done' : live ? 'live' : open ? 'open' : ''}" x1="${X(n.col)}" y1="${Y(r)}" x2="${X(t.col)}" y2="${t.y}"/>`;
        });
      });
    });
    let nodes = '';
    const node = (n, r) => {
      const can = isReach(r, n.idx);
      const done = visited(r, n.idx);
      const cls = ['mn', `t-${n.type}`, can ? 'reach' : '', done ? 'done' : '', r < run.step && !done ? 'past' : '', !can && r >= run.step ? 'far' : ''].filter(Boolean).join(' ');
      const badge = n.group ? `<span class="mn-count">×${n.group.length}</span>` : '';
      // meute rude (audit 4.3) : marque plus grande et nom propre, visibles même de loin
      const rude = n.mod === 'rude';
      const mod = n.mod ? `<span class="mn-mod${rude ? ' rude' : ''}" title="${G.MODS[n.mod].name}"></span>` : '';
      const name = rude ? T('Combat rude') : NODE_NAME[n.type];
      return `<button class="${cls}${rude ? ' rude' : ''}" data-r="${r}" data-i="${n.idx}" style="--r:${r};left:${X(n.col)}%;top:${Y(r)}%" aria-label="${name}${n.group ? ` ×${n.group.length}` : ''}"><img alt="" src="${G.Art.node(n.type, done)}"><span class="mn-ico">${icon(rude ? 'flame' : NODE_ICON[n.type])}</span>${mod}${can ? `<span class="mn-lab">${name}</span>` : ''}${badge}</button>`;
    };
    rows.forEach((row, r) => row.forEach((n) => (nodes += node(n, r))));
    nodes += node({ type: 'boss', idx: 0, col: 2, enemy: R.bossOf(run.act) }, R.FLOORS);
    el.innerHTML =
      topbar(whereText()) +
      `<div class="act-title"><div class="n">${L`${S.cycleTag(run)}Acte ${ROMAN[run.act]} · ${boss ? T('Le gardien') : L`Étage ${run.step + 1} sur ${R.FLOORS}`}`}</div><h2>${G.ACT_POOLS[run.act].name}</h2></div>` +
      `<div class="map-board"><svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}${legend(rows)}</div>` +
      `<p class="cross-hint">${boss ? T('Le gardien t’attend en haut de la nef.') : run.at === null && run.step > 0 ? T('Choisis ta prochaine salle.') : run.step === 0 ? T('Choisis où entrer : la carte montre où chaque chemin mène.') : T('Suis un des chemins lumineux.')}</p>` +
      `<div class="door-detail"></div>`;
    bindTopbar(el);
    requestAnimationFrame(() => requestAnimationFrame(() => spreadLabels(el)));
    // la légende se pose dans un coin de la carte (elle ne repousse ni les salles ni le bouton « Franchir ») ;
    // ouverte d'elle-même pour qui n'a jamais gagné, elle se replie dès qu'on touche une salle
    const leg = $('.map-legend', el);
    if (leg) {
      leg.addEventListener('toggle', () => {
        UI.settings.legend = leg.open;
        saveSettings();
      });
    }
    const detail = $('.door-detail', el);
    const select = (r, idx) => {
      if (leg && leg.open) leg.open = false;
      const n = r === R.FLOORS ? { type: 'boss', enemy: R.bossOf(run.act) } : rows[r][idx];
      const door = reach.findIndex((d) => (boss ? d.type === 'boss' : r === run.step && d.idx === idx));
      $$('.mn', el).forEach((x) => x.classList.toggle('sel', Number(x.dataset.r) === r && Number(x.dataset.i) === idx));
      const info = doorInfo(n);
      detail.innerHTML =
        `<img class="dd-art" alt="" src="${info.art}">` +
        `<div class="dd-text"><div class="dd-kicker">${info.kicker}</div><div class="dd-title">${info.title}</div><div class="dd-desc">${info.desc}</div><div class="dd-reward">${icon('coin')}${info.reward}</div></div>` +
        (door >= 0 ? `<button class="btn gold" id="b-door">${L`Franchir`}</button>` : `<span class="dd-far">${r < run.step ? T('Déjà derrière toi') : T('Hors de portée')}</span>`);
      detail.classList.add('show');
      if (door >= 0) $('#b-door').onclick = () => enterDoor(door);
    };
    $$('.mn', el).forEach((b) => {
      const r = Number(b.dataset.r);
      const i = Number(b.dataset.i);
      b.onclick = () => {
        const door = reach.findIndex((d) => (boss ? d.type === 'boss' : r === run.step && d.idx === i));
        if (b.classList.contains('sel') && door >= 0) return enterDoor(door);
        select(r, i);
      };
    });
    if (reach.length === 1) select(boss ? R.FLOORS : run.step, reach[0].idx);
    R.save();
    tutorial('doors');
    // compétences « choix de départ » : proposées à l'arrivée sur la carte (et de nouveau après une reprise)
    if (run.prep && run.prep.length && UI.offerPrep) setTimeout(() => R.run === run && S.current === 'map' && UI.offerPrep(), 450);
  }

  /** Légende repliable de la carte : un pictogramme par type de salle présent dans l'acte. */
  /** Noms de salles voisines qui se chevauchent (petits écrans) : on les écarte, sans sortir de la carte. */
  function spreadLabels(el) {
    const board = $('.map-board', el);
    if (!board) return;
    const s = UI.S || 1;
    const box = board.getBoundingClientRect();
    const items = [...el.querySelectorAll('.mn-lab')]
      .map((l) => {
        l.style.marginLeft = '';
        return { l, r: l.getBoundingClientRect(), dx: 0 };
      })
      .filter((x) => x.r.width > 0)
      .sort((a, b) => a.r.left - b.r.left);
    const move = (x, d) => {
      x.dx += d;
      x.r = { left: x.r.left + d, right: x.r.right + d, top: x.r.top, bottom: x.r.bottom };
    };
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < items.length; i++) {
        const a = items[i - 1];
        const b = items[i];
        if (a.r.bottom <= b.r.top || b.r.bottom <= a.r.top) continue; // pas à la même hauteur
        const over = a.r.right + 4 - b.r.left;
        if (over <= 0) continue;
        move(a, -over / 2);
        move(b, over / 2);
      }
      for (const x of items) {
        if (x.r.left < box.left + 2) move(x, box.left + 2 - x.r.left);
        if (x.r.right > box.right - 2) move(x, box.right - 2 - x.r.right);
      }
    }
    for (const x of items) if (x.dx) x.l.style.marginLeft = Math.round(x.dx / s) + 'px';
  }
  function legend(rows) {
    const types = ['combat', 'elite', 'event', 'merchant', 'altar', 'treasure'].filter((t) => rows.some((row) => row.some((n) => n.type === t)));
    types.push('boss');
    const open = UI.settings.legend === undefined ? !R.meta.wins : !!UI.settings.legend;
    const item = (t) => `<span class="t-${t}"><i class="ml-i t-${t}">${icon(NODE_ICON[t])}</i>${NODE_NAME[t]}</span>`;
    // combat rude (audit 4.3) : juste après le combat ordinaire
    const rude = rows.some((row) => row.some((n) => n.mod === 'rude')) ? `<span class="t-combat rude"><i class="ml-i t-combat rude">${icon('flame')}</i>${T('Combat rude')}</span>` : '';
    return (
      `<details class="map-legend"${open ? ' open' : ''}><summary aria-label="${L`Légende`}">${icon('log')}<span>${L`Légende`}</span></summary>` +
      `<div class="ml-list">${types.map((t) => item(t) + (t === 'combat' ? rude : '')).join('')}</div></details>`
    );
  }

  let entering = false;
  function enterDoor(i) {
    if (entering) return;
    entering = true;
    setTimeout(() => (entering = false), 1500);
    const d = R.chooseDoor(i);
    if (G.Audio) G.Audio.sfx('door');
    if (d.type === 'combat' || d.type === 'elite' || d.type === 'boss') go('combat', () => S.startCombat(S.doorSpec(d), d.type, d.mod));
    else if (d.type === 'event') go('event', () => S.renderEvent(R.nextEvent()));
    else if (d.type === 'merchant') go('shop', () => S.renderShop(true));
    else if (d.type === 'altar') go('altar', S.renderAltar);
    else if (d.type === 'treasure') go('reward', renderTreasure);
  }

  function completeNode() {
    if (!R.finishStep()) return; // déjà terminé (double appui pendant la transition)
    go('map', renderMap);
  }

  function renderTreasure(savedPool) {
    const el = $('#reward');
    const pool = savedPool || G.shuffle(R.relicPool(['c', 'u', 'r'])).slice(0, 2);
    // plus aucune relique à offrir : une bourse à la place, donnée une seule fois (pas à chaque reprise)
    if (!savedPool && !pool.length) R.gainGold(60);
    R.saveResume({ screen: 'treasure', pool });
    el.innerHTML =
      topbar(whereText()) +
      `<div class="panel-head"><h2>${L`Le Trésor`}</h2><p>${L`Deux reliques dorment sous la poussière. Tu ne pourras en emporter qu’une.`}</p></div>` +
      `<div class="scroll"><div class="shop-relics treasure">${pool
        .map((id) => `<button class="shop-relic big" data-id="${id}"><img alt="" src="${G.Art.relic(id)}"><div class="t">${G.RELICS[id].name}</div><div class="d">${G.RELICS[id].desc}</div></button>`)
        .join('')}</div></div>` +
      `<div class="actions"><button class="btn ghost" id="b-skip">${L`Partir les mains vides`}</button></div>`;
    bindTopbar(el);
    $$('.shop-relic', el).forEach((b) => {
      b.onclick = () => {
        R.gainRelic(b.dataset.id);
        UI.toast(L`${G.RELICS[b.dataset.id].name} acquise`);
        completeNode();
      };
    });
    $('#b-skip').onclick = () => completeNode();
  }

  Object.assign(S, { completeNode, copyText, dayLabel, openGlass, openHome, renderMap, renderTitle, repHTML, shareLine, vitrailTile });
})(window.G = window.G || {});
