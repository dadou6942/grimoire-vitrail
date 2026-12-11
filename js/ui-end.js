/* Grimoire de Vitrail — interface : fin de partie, clavier, démarrage */
(function (G) {
  'use strict';
  const UI = G.UI;
  const S = UI.shared;
  const R = G.Run;
  const { $, $$, wait, esc } = S;
  const { T, L } = G;
  const {
    C,
    ROMAN,
    applyLook,
    copyText,
    dayLabel,
    deselect,
    endTurn,
    fitStage,
    go,
    handEls,
    layoutHand,
    loadSettings,
    openHome,
    openMenu,
    renderCombat,
    renderMap,
    renderTitle,
    saveCombat,
    select,
    setCardWidth,
    shareLine,
    show,
    showPlayPreview,
    tryPlay,
  } = S;

  // ------------------------------------------------------------------ fin de partie
  // ---- affiche de fin de partie (image à partager)
  const loadImg = (src) =>
    new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => ok(null);
      im.src = src;
    });
  async function runPoster(run, won) {
    const W = 1080;
    const H = 1350;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const x = cv.getContext('2d');
    const day = !!run.daily;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a3202f';
    const serif = "'DM Serif Display', Georgia, serif";
    const sans = "'DM Sans', system-ui, sans-serif";
    try {
      await Promise.all([document.fonts.load(`64px ${serif}`), document.fonts.load(`28px ${sans}`)]);
    } catch {
      /* polices système */
    }
    // fond : verrière claire, ou nuit en cas de défaite
    const g = x.createLinearGradient(0, 0, 0, H);
    if (won) {
      g.addColorStop(0, '#fbf3df');
      g.addColorStop(1, '#e8d9b8');
    } else {
      g.addColorStop(0, '#2a2233');
      g.addColorStop(1, '#120d18');
    }
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    const ink = won ? '#231d2b' : '#f3e6c8';
    const soft = won ? 'rgba(35,29,43,0.62)' : 'rgba(243,230,200,0.65)';
    // rosace en filigrane
    const ros = await loadImg(G.Art.rosace(won ? 'win' : 'lose', won ? 'or' : 'nuit', 720));
    if (ros) {
      x.globalAlpha = won ? 0.2 : 0.5;
      x.drawImage(ros, W / 2 - 520, 120, 1040, 1040);
      x.globalAlpha = 1;
    }
    x.textAlign = 'center';
    x.fillStyle = accent;
    x.font = `600 28px ${sans}`;
    x.fillText((day ? T('VERRIÈRE DU ') + dayLabel(run.daily).toUpperCase() : T('UN JEU DE CARTES ET DE VERRE')), W / 2, 96);
    x.fillStyle = ink;
    x.font = `92px ${serif}`;
    x.fillText(T('Grimoire de Vitrail'), W / 2, 192);
    // le héros dans son arche
    const hero = await loadImg(G.Art.hero(run.hero));
    const aw = 330;
    const ah = 410;
    const ax = W / 2 - aw / 2;
    const ay = 250;
    if (hero) {
      x.save();
      x.beginPath();
      x.moveTo(ax, ay + ah);
      x.lineTo(ax, ay + aw / 2);
      x.arc(W / 2, ay + aw / 2, aw / 2, Math.PI, 0);
      x.lineTo(ax + aw, ay + ah);
      x.closePath();
      x.clip();
      x.drawImage(hero, ax, ay, aw, ah);
      x.restore();
      x.lineWidth = 6;
      x.strokeStyle = '#b07d1e';
      x.beginPath();
      x.moveTo(ax, ay + ah);
      x.lineTo(ax, ay + aw / 2);
      x.arc(W / 2, ay + aw / 2, aw / 2, Math.PI, 0);
      x.lineTo(ax + aw, ay + ah);
      x.closePath();
      x.stroke();
    }
    const hn = G.heroShort(run.hero);
    x.fillStyle = ink;
    x.font = `72px ${serif}`;
    x.fillText(hn, W / 2, 745);
    x.fillStyle = won ? accent : '#e0a040';
    x.font = `600 34px ${sans}`;
    x.fillText(run.trueEnd ? T('LA VRAIE FIN') : run.cycle ? L`${run.cycle} BOUCLE${run.cycle > 1 ? 'S' : ''} SANS FIN` : won ? T('LA ROSACE EST SAUVE') : L`TOMBÉ À L’ACTE ${ROMAN[run.act]}`, W / 2, 800);
    x.fillStyle = soft;
    x.font = `500 28px ${sans}`;
    const fl = run.palier ? ` · ${R.FLEAUX[run.palier].name}` : '';
    x.fillText(L`Palier ${run.palier || 0}${fl}`, W / 2, 846);
    // chiffres
    const stats = [
      [run.floor, T('étages')],
      [run.stats.kills, T('ennemis')],
      [run.stats.cards, T('cartes jouées')],
      [Math.max(1, Math.round((run.stats.time || 0) / 60)), T('minutes')],
    ];
    stats.forEach(([n, l], i) => {
      const cx = 180 + i * 240;
      x.fillStyle = ink;
      x.font = `66px ${serif}`;
      x.fillText(String(n), cx, 950);
      x.fillStyle = soft;
      x.font = `500 24px ${sans}`;
      x.fillText(l, cx, 988);
    });
    // reliques et vitraux
    const icons = [];
    (run.relics || []).slice(0, 7).forEach((id) => icons.push(G.Art.relic(id)));
    (run.vitraux || []).filter((v) => v.on).slice(0, 4).forEach((v) => icons.push(G.Art.vitrail(v.id)));
    const imgs = await Promise.all(icons.map(loadImg));
    const sz = 84;
    const gap = 16;
    const total = imgs.length * sz + (imgs.length - 1) * gap;
    imgs.forEach((im, i) => {
      if (im) x.drawImage(im, W / 2 - total / 2 + i * (sz + gap), 1040, sz, sz);
    });
    x.fillStyle = soft;
    x.font = `500 26px ${sans}`;
    x.fillText(L`${run.deck.length} cartes dans le paquet · ${run.relics.length} relique${run.relics.length > 1 ? 's' : ''}`, W / 2, 1180);
    x.fillStyle = ink;
    x.font = `34px ${serif}`;
    x.fillText(day ? T('Même carte pour tous. Fais mieux ?') : T('Un jeu de cartes et de verre'), W / 2, 1270);
    return cv;
  }
  async function sharePoster(run, won) {
    UI.toast(T('Je prépare l’affiche…'));
    const cv = await runPoster(run, won);
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    if (!blob) return UI.toast(T('Impossible de créer l’image.'));
    const file = new File([blob], 'grimoire-de-vitrail.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: shareLine(run, won) });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'grimoire-de-vitrail.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    UI.toast(T('Affiche enregistrée.'));
  }
  UI.runPoster = runPoster;

  /**
   * Fin de l'ascension. opts.trial : fin de l'essai ou de la démo, après le gardien de l'acte I
   * (audit 10.2) ; la partie compte comme une ascension terminée, sans victoire.
   */
  function endRun(won, killer, opts) {
    const trial = !!(opts && opts.trial);
    const demo = trial && G.Platform && G.Platform.edition() === 'demo';
    const run = R.run;
    const s = run.stats;
    if (won) R.meta.wins++;
    R.meta.best = Math.max(R.meta.best || 0, run.act);
    // une ascension sans fin commencée a déjà vaincu le dernier gardien : c'est une victoire
    const cycles = run.cycle || 0;
    const victory = won || cycles > 0;
    if (cycles && !won) R.meta.wins++;
    const newPalier = victory ? R.recordWin() : null;
    // le palier ouvert devient le choix par défaut de la prochaine ascension (audit 1.5)
    if (newPalier && S.rememberPalier) S.rememberPalier(run.hero, newPalier);
    R.dailyEnd(run, won);
    R.saveMeta();
    // bilan anonyme de la partie, seulement si le joueur l'a accepté (audit 10.3)
    if (G.Platform) G.Platform.report(run, trial ? 'trial' : victory ? 'win' : 'loss', killer);
    // expérience, niveaux, statistiques et succès (ceux de la fin de partie s'affichent dans la liste ci-dessous,
    // sans bandeau par-dessus l'écran)
    UI.quietBanners = true;
    const xp = G.Meta ? G.Meta.recordRun(run, victory, killer) : null;
    UI.quietBanners = false;
    R.clear();
    const unlocks = run.unlocks || [];
    const el = $('#end');
    const lv = xp && G.Meta.levelOf(G.Meta.hero(run.hero).xp);
    const xpHTML = xp
      ? `<div class="xp-gain"><div class="xp-line"><b>${L`+${xp.xp} expérience`}</b> ${L`pour ${G.HEROES[run.hero].name.toLowerCase()}`}` +
        ((run.pacts || []).length || run.mut || cycles ? ` <small>(${[(run.pacts || []).length ? T('pactes') : '', run.mut ? T('mutateur') : '', cycles ? T('boucles') : ''].filter(Boolean).join(', ')} : +${Math.round((G.Meta.pactXp(run.pacts) + G.Meta.mutXp(run.mut) + cycles * 0.1) * 100)} %)</small>` : '') +
        `</div><div class="xp-bar"><div class="xp-fill" style="width:${lv.next ? Math.round((lv.into / lv.next) * 100) : 100}%"></div></div>` +
        `<div class="xp-lv">${L`Niveau ${lv.level}${xp.after > xp.before && G.Meta.spendable(run.hero) ? ` — <b>${L`${xp.after - xp.before} point${xp.after - xp.before > 1 ? 's' : ''} de compétence à dépenser`}</b>` : ''}`}</div>` +
        S.nextUnlockHTML(run.hero) +
        `</div>`
      : '';
    // la piste du héros : ce que les niveaux gagnés viennent d'ouvrir (audit 6.3)
    const fresh = xp ? G.Meta.trackBetween(run.hero, xp.before, xp.after) : [];
    const freshHTML = fresh.length ? `<div class="end-new"><div class="eu-k">${T('Nouveau dans ta réserve')}</div><div class="track-grid">${fresh.map((x) => S.trackTile(x, true, true)).join('')}</div></div>` : '';
    go('end', () => {
      el.innerHTML =
        `<div class="title-rose lit" style="width:min(46vw,200px)"><img alt="" src="${G.Art.rosace(victory || trial ? 'win' : 'lose', victory || trial ? 'or' : 'nuit', 220)}"></div>` +
        `<h2>${trial ? (demo ? T('Fin de la démo') : T('Fin de l’essai')) : run.trueEnd ? T('La première rosace est achevée') : run.secret ? T('La fissure se referme') : cycles ? T('La verrière se brise, la rosace reste sauve') : won ? T('La rosace est sauve') : T('Ton vitrail s’est brisé')}</h2>` +
        `<p>${trial ? T('Le gardien de l’acte I est tombé. La suite t’attend dans le jeu complet : deux autres actes, leurs gardiens, puis l’ascension sans fin.') : run.trueEnd ? T('Le Verrier premier lâche sa canne. Pour la première fois, il regarde la rosace sans y chercher de défaut, puis s’efface dans la lumière. Au loin, les cloches sonnent un jour que personne n’avait vu.') : run.secret ? T('La fissure se referme sur toi. Le Verrier premier t’a vaincu, mais la rosace reste sauve : tu pourras revenir lui disputer sa canne.') : cycles ? L`Tu as franchi le dernier gardien puis tenu ${cycles} boucle${cycles > 1 ? 's' : ''} de plus, avant de tomber à l’acte ${ROMAN[run.act]}, ${G.ACT_POOLS[run.act].name.toLowerCase()}. Le grimoire garde ton nom.` : won ? L`${G.ENEMIES[(run.bosses && run.bosses[3]) || 'eveque'].name.split(',')[0]} s’effondre en mille éclats de lumière. Dans la nef, le jour revient, couleur de rubis et de saphir.` : L`Tu es tombé à l’acte ${ROMAN[run.act]}, ${G.ACT_POOLS[run.act].name.toLowerCase()}. Le grimoire se referme, mais il se souviendra.`}</p>` +
        `<div class="end-stats"><div><b>${run.floor}</b><small>${L`Étages`}</small></div><div><b>${s.kills}</b><small>${L`Ennemis`}</small></div><div><b>${s.cards}</b><small>${L`Cartes jouées`}</small></div>${cycles ? `<div><b>${cycles}</b><small>${L`Boucle${cycles > 1 ? 's' : ''}`}</small></div>` : ''}</div>` +
        xpHTML +
        freshHTML +
        unlockList(run, newPalier, unlocks) +
        backupHTML(newPalier) +
        `<div class="menu">` +
        (trial ? trialButtons() : '') +
        `<button class="btn ${trial ? '' : 'gold'}" id="b-again">${L`Nouvelle ascension`}</button>` +
        `<div class="share-row"><button class="btn sm" id="b-share">${L`Partager l’affiche`}</button><button class="btn sm ghost" id="b-copy">${L`Copier le résumé`}</button></div>` +
        (xp && G.Meta.spendable(run.hero) ? `<button class="btn" id="b-skills">${L`Dépenser mes points`}</button>` : '') +
        `<button class="btn ghost" id="b-home">${L`Accueil`}</button></div>`;
      S.bindTrack(el);
      $('#b-again').onclick = () => openHome('play', run.hero);
      $('#b-share').onclick = () => sharePoster(run, victory);
      $('#b-copy').onclick = () => copyText(shareLine(run, victory));
      const bk = $('#b-backup');
      if (bk) bk.onclick = () => copyText(R.exportCode());
      const sk = $('#b-skills');
      if (sk) sk.onclick = () => openHome('heroes', run.hero);
      $('#b-home').onclick = () => openHome('play');
      if (trial) bindTrialButtons(() => UI.toast(T('Merci ! Le jeu complet est débloqué : ta prochaine ascension ira jusqu’au bout.')));
    });
  }

  /** Palier gagné : la progression n'existe que sur cet appareil, on propose le code de transfert (audit 6.4). */
  function backupHTML(newPalier) {
    const where = G.Platform ? G.Platform.storage() : 'browser';
    if (!newPalier || (where !== 'browser' && where !== 'app')) return '';
    const here = where === 'app' ? T('Ta progression n’est gardée que sur cet appareil.') : T('Ta progression n’est gardée que dans ce navigateur : effacer ses données l’effacerait aussi.');
    return `<div class="end-backup"><p>${here} ${T('Ton code de transfert la restaure, ici ou sur un autre appareil : garde-le en lieu sûr.')}</p><button class="btn sm" id="b-backup">${L`Copier mon code de transfert`}</button></div>`;
  }

  /** Tout ce que l'ascension a débloqué, réuni sur l'écran de fin (audit 1.3) : palier, héros, succès. */
  function unlockList(run, newPalier, unlocks) {
    const achs = (run.achs || []).map((id) => (G.ACH || []).find((a) => a.id === id)).filter(Boolean);
    const lines = [];
    if (newPalier) lines.push(L`Palier ${newPalier} débloqué pour ${G.HEROES[run.hero].name.toLowerCase()} : ${R.FLEAUX[newPalier].name}, ${R.PALIERS[newPalier].charAt(0).toLowerCase() + R.PALIERS[newPalier].slice(1)}`);
    if (run.trueEnd && !achs.some((a) => a.id === 'vraiefin')) lines.push(L`Succès « Le Verrier premier » : la Canne du verrier rejoint les reliques possibles.`);
    for (const id of unlocks) lines.push(L`${G.HEROES[id].name} s’est éveillé${id === 'sorciere' ? 'e' : ''} : un nouveau porteur t’attend !`);
    for (const a of achs) lines.push(`${L`Succès « ${a.name} »`}${a.unlock ? ' — ' + G.Meta.unlockText(a.unlock) : ''}`);
    if (!lines.length) return '';
    const more = lines.length > 6 ? lines.splice(5) : [];
    if (more.length) lines.push(L`… et ${more.length} autres succès, à retrouver dans l’onglet Succès`);
    return `<div class="end-unlocks"><div class="eu-k">${L`Pendant cette ascension`}</div>${lines.map((t) => `<p class="unlock">${t}</p>`).join('')}</div>`;
  }

  // ------------------------------------------------------------------ fin de l'essai ou de la démo (audit 10.2)
  // Démo (Steam) : un lien vers la page du jeu. Essai (mobile) : l'achat unique du jeu complet,
  // et l'ascension reprend là où elle s'est arrêtée.
  function trialButtons() {
    const P = G.Platform;
    const wish = P.edition() === 'demo' && P.wishlistUrl();
    return (
      (wish ? `<button class="btn gold" id="b-wish">${L`Ajouter à ma liste de souhaits`}</button>` : '') +
      (P.canBuy() ? `<button class="btn gold" id="b-buy">${L`Débloquer le jeu complet`}</button><button class="btn sm ghost" id="b-restore">${L`Restaurer un achat`}</button>` : '')
    );
  }
  function bindTrialButtons(onUnlock) {
    const P = G.Platform;
    const wish = $('#b-wish');
    if (wish) wish.onclick = () => P.openUrl(P.wishlistUrl());
    const tryIt = (btn, fn, fail) => {
      if (!btn) return;
      btn.onclick = async () => {
        btn.disabled = true;
        const ok = await fn();
        btn.disabled = false;
        if (ok) onUnlock();
        else UI.toast(fail);
      };
    };
    tryIt($('#b-buy'), P.buy, T('Achat annulé ou impossible pour le moment.'));
    tryIt($('#b-restore'), P.restore, T('Aucun achat à restaurer pour ce compte.'));
  }
  function openTrialEnd() {
    const run = R.run;
    const P = G.Platform;
    if (!run) return openHome('play');
    if (P.actAllowed(run.act + 1)) return S.nextAct(); // jeu débloqué entre-temps : on poursuit
    R.saveResume({ screen: 'trial' });
    const demo = P.edition() === 'demo';
    const el = $('#end');
    go('end', () => {
      el.innerHTML =
        `<div class="title-rose lit" style="width:min(46vw,200px)"><img alt="" src="${G.Art.rosace('win', 'or', 220)}"></div>` +
        `<h2>${demo ? T('Fin de la démo') : T('Fin de l’essai')}</h2>` +
        `<p>${T('Le gardien de l’acte I est tombé. La suite t’attend dans le jeu complet : deux autres actes, leurs gardiens, puis l’ascension sans fin.')}</p>` +
        (demo ? '' : `<p class="trial-note">${P.canBuy() ? T('Un achat unique, sans publicité ni abonnement. Ton ascension reprend là où tu l’as laissée.') : T('Le jeu complet se débloque dans l’application, par un achat unique.')}</p>`) +
        `<div class="menu">` +
        trialButtons() +
        `<button class="btn" id="b-trial-end">${L`Terminer l’ascension`}</button>` +
        `<button class="btn ghost" id="b-home">${L`Accueil`}</button></div>`;
      bindTrialButtons(() => {
        UI.toast(T('Merci ! Le jeu complet est débloqué.'));
        S.nextAct();
      });
      $('#b-trial-end').onclick = () => endRun(false, null, { trial: true });
      $('#b-home').onclick = () => openHome('play');
    });
  }
  S.openTrialEnd = openTrialEnd;

  // ------------------------------------------------------------------ clavier et manette
  // Combat, au clavier : 1 à 9 (0 = 10e) choisissent une carte, la même touche la joue ; Entrée ou
  // Espace jouent la carte choisie ; E finit le tour, en deux appuis s'il reste une carte jouable
  // (audit 2.4) ; ← → changent de cible ; J ouvre le journal ; Échap annule, ferme ou met en pause.
  // Partout (audit 9.2) : Tab ou les flèches déplacent le focus, bien visible ; Entrée ou Espace
  // valident ; Échap revient. À la manette : la croix (ou le stick) déplace, A valide, B revient,
  // Start met en pause ; en combat, la croix parcourt la main, A (ou haut) joue la carte, B (ou bas)
  // la repose, Y finit le tour, LB et RB changent de cible, X lit la carte en grand, Select ouvre le journal.
  const CLOSERS = { deck: '#b-deck-close', account: '#acc-close', pick: '#b-pick-cancel', menu: '#m-resume' };
  const NATIVE = 'button, a[href], input, select, textarea, [tabindex]';
  const CLICKY = '.foe .window, [data-tip], .hand .card'; // l'ennemi se vise par son vitrail : rien de cliquable imbriqué (second audit 9.3)
  const SKIP = '.overlay, .screen, #coach, #tip, #stage, .foe';
  const DIRS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

  /** Rend atteignable ce qu'on touche sans que ce soit un bouton : cartes, reliques, ennemis, effets… */
  function markFocusable(root) {
    if (!root || root.nodeType !== 1) return;
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (el.matches(NATIVE) || el.matches(SKIP) || !(el.onclick || el.matches(CLICKY))) continue;
      el.tabIndex = 0;
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    }
  }
  /** Ce qui reçoit le clavier : la bulle d'aide, la fenêtre ouverte, le choix de l'Éclat, sinon l'écran. */
  function activeLayer() {
    const top = $('#coach.show') || [...$$('.overlay.show')].pop();
    if (top) return top;
    if (S.current === 'combat' && $('#combat .eclat-pick')) return $('#combat .eclat-pick');
    return (S.current && $('#' + S.current)) || document.body;
  }
  function visible(el) {
    if (el.disabled || el.closest('[hidden], [aria-hidden="true"]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && Number(cs.opacity) > 0;
  }
  function focusables(layer) {
    markFocusable(layer);
    return [...layer.querySelectorAll(NATIVE)].filter((el) => el.tabIndex >= 0 && visible(el));
  }
  const focusEl = (el) => {
    el.focus();
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  /** Le focus va à l'élément le plus proche dans la direction voulue (ou, faute de focus, au bouton principal). */
  function moveFocus(dir) {
    const items = focusables(activeLayer());
    if (!items.length) return false;
    const cur = document.activeElement;
    if (!items.includes(cur)) {
      focusEl(items.find((b) => b.matches('.btn.gold')) || items[0]);
      return true;
    }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (const el of items) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const dx = r.left + r.width / 2 - ax;
      const dy = r.top + r.height / 2 - ay;
      const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (main <= 4) continue;
      const score = main + side * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (best) focusEl(best);
    return true;
  }
  /** Tab reste dans la fenêtre ouverte : on boucle de son dernier élément au premier. */
  function trapTab(e) {
    const layer = activeLayer();
    const items = focusables(layer);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === items.length - 1)) {
      e.preventDefault();
      focusEl(e.shiftKey ? items[items.length - 1] : items[0]);
    }
  }
  /** Échap : ferme la fenêtre du dessus ; en combat, repose la carte choisie ou met en pause. */
  function goBack() {
    const coach = $('#coach.show');
    if (coach) return coach.click();
    const ov = [...$$('.overlay.show')].pop();
    if (ov) {
      const btn = CLOSERS[ov.id] && $(CLOSERS[ov.id]);
      if (btn) btn.click();
      else if (ov.id === 'cardview' || ov.id === 'deck') ov.classList.remove('show');
      return;
    }
    if (S.current !== 'combat' || !C.combat) return;
    if (S.selectedUid) deselect();
    else if (!C.busy) openMenu();
  }
  /** Fin du tour au clavier ou à la manette : un second appui est demandé s'il reste une carte jouable. */
  let endArmed = 0;
  function endTurnKey() {
    const c = C.combat;
    if (!c || C.busy || c.over) return;
    if (c.hand.some((k) => c.canPlay(k)) && performance.now() - endArmed > 2500) {
      endArmed = performance.now();
      UI.toast(T('Il te reste de l’Encre et des cartes jouables : appuie encore pour finir le tour.'));
      const b = $('#combat .end-turn');
      if (b) {
        b.classList.remove('arm');
        void b.offsetWidth;
        b.classList.add('arm');
      }
      return;
    }
    endArmed = 0;
    endTurn();
  }
  /** Carte choisie dans la main, ou -1. */
  const selIndex = (c) => c.hand.findIndex((k) => k.uid === S.selectedUid);
  function pickCard(c, card) {
    const el = card && handEls.get(card.uid);
    if (!el) return;
    if (S.selectedUid === card.uid) tryPlay(card, el);
    else select(card, el);
  }
  function retarget(c, step) {
    const alive = c.alive();
    if (alive.length < 2) return;
    const i = alive.indexOf(c.e);
    c.setTarget(alive[(i + step + alive.length) % alive.length].uid);
    renderCombat();
    if (S.selectedUid) {
      const card = c.hand.find((k) => k.uid === S.selectedUid);
      if (card) showPlayPreview(card);
    }
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    document.documentElement.classList.remove('pad');
    const dir = DIRS[e.key];
    const c = S.current === 'combat' && C.combat;
    const layer = activeLayer();
    // le choix de l'Éclat garde ses touches (1, 2, Entrée) ; à la manette, on s'y déplace comme dans un menu
    const inCombat = c && (layer === $('#combat') || layer.classList.contains('eclat-pick'));
    if (e.repeat && !(dir && !inCombat)) return;
    if (e.key === 'Tab') return trapTab(e);
    if (e.key === 'Escape') {
      e.preventDefault();
      return goBack();
    }
    // un élément choisi au clavier (cadre visible) : Entrée ou Espace le valident
    const fe = document.activeElement;
    const kb = fe && fe !== document.body && layer.contains(fe) && fe.matches(':focus-visible');
    if ((e.key === 'Enter' || e.key === ' ') && kb) {
      const hc = inCombat && fe.closest('.hand .card');
      if (hc) {
        e.preventDefault();
        if (!C.busy && !c.over) pickCard(c, c.hand.find((k) => k.uid === hc.dataset.uid));
        return;
      }
      if (!fe.matches('button, a[href]')) {
        e.preventDefault();
        fe.click();
      }
      return;
    }
    if (!inCombat) {
      const coach = $('#coach.show');
      if (coach && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        coach.click();
      } else if (dir) {
        e.preventDefault();
        moveFocus(dir);
      }
      return;
    }
    if (e.key === 'j' || e.key === 'J') {
      e.preventDefault();
      if (!C.busy) S.openLog(null);
      return;
    }
    if (c.eclatPending && $('.eclat-pick') && S.eclatPick) {
      // Éclat : 1 = +1 Encre, 2 = +4 Armure
      if (['1', 'Enter', ' '].includes(e.key)) S.eclatPick('ink');
      else if (e.key === '2') S.eclatPick('block');
      e.preventDefault();
      return;
    }
    if (C.busy || c.over) return;
    if (e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      return endTurnKey();
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // Entrée joue la carte choisie ; sans carte choisie, elle choisit la première jouable (audit 2.4)
      const i = selIndex(c);
      if (i >= 0) return pickCard(c, c.hand[i]);
      const card = c.hand.find((k) => c.canPlay(k));
      if (card) return pickCard(c, card);
      UI.toast(T('Aucune carte jouable : appuie sur E pour finir le tour.'));
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      return retarget(c, e.key === 'ArrowRight' ? 1 : -1);
    }
    if (/^[0-9]$/.test(e.key)) {
      const card = c.hand[e.key === '0' ? 9 : +e.key - 1];
      if (!card) return;
      e.preventDefault();
      pickCard(c, card);
    }
  }

  // ---- manette (API Gamepad) : lue à chaque image tant qu'une manette est branchée
  const pad = { held: {}, raf: 0 };
  const PAD_DIRS = ['up', 'down', 'left', 'right'];
  function padLoop() {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (!gp) {
      pad.raf = 0;
      pad.held = {};
      return;
    }
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0;
    const ay = gp.axes[1] || 0;
    const state = {
      a: b(0), b: b(1), x: b(2), y: b(3), lb: b(4), rb: b(5), back: b(8), start: b(9),
      up: b(12) || ay < -0.6, down: b(13) || ay > 0.6, left: b(14) || ax < -0.6, right: b(15) || ax > 0.6,
    };
    const now = performance.now();
    for (const k in state) {
      const h = pad.held[k];
      if (!state[k]) delete pad.held[k];
      else if (!h) {
        pad.held[k] = { next: now + 380 };
        padPress(k);
      } else if (PAD_DIRS.includes(k) && now >= h.next) {
        h.next = now + 140;
        padPress(k);
      }
    }
    pad.raf = requestAnimationFrame(padLoop);
  }
  function padPress(k) {
    document.documentElement.classList.add('pad');
    if (G.UI.hideTip) G.UI.hideTip();
    const c = S.current === 'combat' && C.combat;
    const layer = activeLayer();
    if (c && layer === $('#combat')) return padCombat(k, c);
    if (PAD_DIRS.includes(k)) return moveFocus(k);
    if (k === 'a') {
      const fe = document.activeElement;
      if (fe && fe !== document.body && layer.contains(fe) && focusables(layer).includes(fe)) fe.click();
      else if ($('#coach.show')) $('#coach.show').click();
      else moveFocus('down');
    } else if (k === 'b') goBack();
    else if (k === 'start') {
      if (layer.id === 'menu') goBack();
      else if (R.run && ['map', 'combat', 'shop', 'event', 'rest', 'reward'].includes(S.current) && !$$('.overlay.show').length) openMenu();
    }
  }
  function padCombat(k, c) {
    if (k === 'start') return goBack();
    if (k === 'back') return !C.busy && S.openLog(null);
    if (C.busy || c.over) return;
    const i = selIndex(c);
    if (k === 'left' || k === 'right') {
      const n = c.hand.length;
      if (!n) return;
      const j = i < 0 ? (k === 'right' ? 0 : n - 1) : (i + (k === 'right' ? 1 : n - 1)) % n;
      const card = c.hand[j];
      if (handEls.get(card.uid)) select(card, handEls.get(card.uid));
    } else if (k === 'a' || k === 'up') {
      const card = i >= 0 ? c.hand[i] : c.hand.find((x) => c.canPlay(x)) || c.hand[0];
      if (card) pickCard(c, card);
    } else if (k === 'b' || k === 'down') {
      if (i >= 0) deselect();
    } else if (k === 'y') endTurnKey();
    else if (k === 'lb' || k === 'rb') retarget(c, k === 'rb' ? 1 : -1);
    else if (k === 'x' && i >= 0) S.openCardView(c.hand[i]);
  }
  function initInput() {
    window.addEventListener('keydown', onKey);
    // ce qu'on ajoute à l'écran devient atteignable au clavier et lisible par un lecteur d'écran
    markFocusable(document.body);
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) markFocusable(n);
    }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('pointerdown', () => document.documentElement.classList.remove('pad'), true);
    window.addEventListener('gamepadconnected', () => {
      if (!pad.raf) pad.raf = requestAnimationFrame(padLoop);
    });
  }

  // ------------------------------------------------------------------ démarrage
  /** Si quelque chose empêche l'affichage, on le dit au lieu de laisser un écran vide. */
  function startupError(err) {
    const el = $('#title');
    if (!el) return;
    el.classList.add('show');
    el.innerHTML =
      `<div class="boot-error"><h2>${L`Le grimoire ne s’ouvre pas`}</h2>` +
      `<p>${L`Une erreur empêche le jeu de s’afficher sur cet appareil. Ta progression n’est pas touchée.`}</p>` +
      `<p class="err">${String((err && err.message) || err).replace(/</g, '&lt;')}</p>` +
      `<p>${L`Envoie ce message au développeur, puis réessaie.`}</p>` +
      `<button class="btn gold" id="b-reload">${L`Réessayer`}</button></div>`;
    $('#b-reload').onclick = () => location.reload();
  }

  UI.init = function () {
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      try {
        boot();
      } catch (err) {
        console.error(err);
        startupError(err);
      }
    };
    // on attend (au plus 0,6 s) que le cache durable des vitraux soit relu : il évite de les redessiner
    if (G.Art && G.Art.ready) {
      G.Art.ready.then(go, go);
      setTimeout(go, 600);
    } else go();
  };
  function boot() {
    initInput();
    R.loadMeta();
    R.askPersistence();
    loadSettings();
    applyLook();
    if (G.Audio) G.Audio.init(UI.settings);
    if (G.Cloud) G.Cloud.init();
    // Steam : la progression est aussi recopiée dans des fichiers synchronisés par le nuage (audit 6.4)
    if (G.Platform && G.Platform.initSaves) G.Platform.initSaves();
    fitStage();
    setCardWidth();
    window.addEventListener('resize', () => {
      fitStage();
      setCardWidth();
      if (S.current === 'combat') layoutHand();
      if (S.current === 'map') renderMap();
    });
    $('#backdrop .rose').src = G.Art.rosace('backdrop', 'rubis', 520);
    $('#iris img').src = G.Art.rosace('iris', 'saphir', 360);
    G.FX.init();
    renderTitle();
    show('title');
    UI.maybeNews();
    document.addEventListener('visibilitychange', () => {
      // l'app passe en arrière-plan (ou est fermée) : on sauvegarde l'état exact
      if (!document.hidden || !R.run) return;
      if (S.current === 'combat' && C.combat && !C.busy && !C.combat.over) saveCombat('player');
      else R.save();
    });
  }

  window.addEventListener('load', UI.init);
  Object.assign(S, { endRun });
})(window.G = window.G || {});
