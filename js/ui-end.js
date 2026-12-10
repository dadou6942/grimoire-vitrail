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

  // ------------------------------------------------------------------ clavier (PC)
  // 1 à 9 (0 = 10e) : choisir une carte, la même touche la joue ; Entrée / Espace : fin du tour ;
  // ← → : changer de cible ; Échap : annuler, fermer, ou ouvrir la pause.
  const CLOSERS = { deck: '#b-deck-close', account: '#acc-close', pick: '#b-pick-cancel', menu: '#m-resume' };
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    const coach = $('#coach.show');
    if (coach) {
      if (['Enter', ' ', 'Escape'].includes(e.key)) {
        e.preventDefault();
        coach.click();
      }
      return;
    }
    const ov = [...$$('.overlay.show')].pop();
    if (ov) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      const btn = CLOSERS[ov.id] && $(CLOSERS[ov.id]);
      if (btn) btn.click();
      else if (ov.id === 'cardview' || ov.id === 'deck') ov.classList.remove('show');
      return;
    }
    if (S.current !== 'combat' || !C.combat) return;
    const c = C.combat;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (S.selectedUid) deselect();
      else if (!C.busy) openMenu();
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
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (S.selectedUid) {
        const card = c.hand.find((k) => k.uid === S.selectedUid);
        if (card) return tryPlay(card, handEls.get(card.uid));
      }
      return endTurn();
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const alive = c.alive();
      if (alive.length < 2) return;
      e.preventDefault();
      const i = alive.indexOf(c.e);
      const next = alive[(i + (e.key === 'ArrowRight' ? 1 : alive.length - 1)) % alive.length];
      c.setTarget(next.uid);
      renderCombat();
      if (S.selectedUid) {
        const card = c.hand.find((k) => k.uid === S.selectedUid);
        if (card) showPlayPreview(card);
      }
      return;
    }
    if (/^[0-9]$/.test(e.key)) {
      const idx = e.key === '0' ? 9 : +e.key - 1;
      const card = c.hand[idx];
      const el = card && handEls.get(card.uid);
      if (!el) return;
      e.preventDefault();
      if (S.selectedUid === card.uid) tryPlay(card, el);
      else select(card, el);
    }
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
    window.addEventListener('keydown', onKey);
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
