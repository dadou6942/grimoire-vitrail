/* Grimoire de Vitrail — interface : récompenses, autel, marchand, événements */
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
    bindTopbar,
    cardEl,
    completeNode,
    go,
    icon,
    openCardView,
    refreshTopbar,
    renderMap,
    topbar,
    vitrailTile,
    whereText,
  } = S;

  // ------------------------------------------------------------------ fin de combat et récompenses
  /** Dernier gardien vaincu : s'arrêter sur la victoire, ou poursuivre l'ascension sans fin (le gain est acquis dans les deux cas). */
  function askEndless(onFinish, onGo, onSecret) {
    const ov = $('#menu');
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`La rosace est sauve`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`La rosace est sauve`}</h2><span>${L`dernier gardien vaincu`}</span></div>` +
      (onSecret ? `<div class="secret-note"><b>${L`La rosace est complète.`}</b> ${L`Derrière elle, une fissure s’ouvre dans le verre, et quelqu’un y souffle encore.`}</div>` : '') +
      `<div class="gl-scroll" tabindex="0"><div class="gl-row"><span>${L`La victoire est acquise. Tu peux t’arrêter ici, ou`} <b>${L`descendre plus bas`}</b> ${L`: l’acte I se reforme, avec ce que tu as. Chaque boucle rend les ennemis plus résistants (+40 % de PV par boucle) et plus forts à chaque boucle. La partie ne s’arrête qu’à ta chute : plus tu tiens, plus tu gagnes d’expérience.`}</span></div></div>` +
      `<div class="menu">${onSecret ? `<button class="btn gold" id="en-secret">${L`Entrer dans la fissure`}</button>` : ''}<button class="btn ${onSecret ? '' : 'gold'}" id="en-go">${L`Descendre plus bas`}</button><button class="btn ghost" id="en-end">${L`Achever l’ascension`}</button></div></div>`;
    ov.classList.add('show');
    const close = () => ov.classList.toggle('show', false);
    $('#en-go').onclick = () => {
      close();
      onGo();
    };
    $('#en-end').onclick = () => {
      close();
      onFinish();
    };
    const sec = $('#en-secret');
    if (sec) {
      sec.onclick = () => {
        close();
        onSecret();
      };
    }
  }

  function onCombatWon(asked) {
    const c = C.combat;
    const run = R.run;
    const type = C.type;
    if (!asked) {
      c.finish();
      run.stats.kills += c.enemies.filter((e) => !(e.away && e.spawnedBy)).length;
      for (const fx of R.effects()) if (fx.combatEnd) fx.combatEnd(run, c);
      // le premier gardien de chaque sorte qui tombe brise un vitrail de plus dans la Verrière des gardiens
      const fresh = type === 'boss' && G.Meta ? c.enemies.filter((e) => e.def.boss && !(G.Meta.stats().enemies[e.id] > 0)).map((e) => e.name) : [];
      // statistiques et succès du combat
      if (G.Meta) G.Meta.recordCombat(c, type);
      if (fresh.length) setTimeout(() => UI.toast(L`Vitrail brisé : ${fresh[0]} (${G.Meta.guardiansBeaten().length}/${Object.keys(G.ENEMIES).filter((id) => G.ENEMIES[id].boss).length} dans la Verrière)`), 1500);
      // le gardien caché est vaincu : la vraie fin
      if (run.secret && c.enemies.some((e) => e.id === 'verrierPremier')) {
        run.trueEnd = true;
        if (G.Meta) G.Meta.see('e', 'verrierPremier');
        if (G.Meta) G.Meta.flush();
        return S.endRun(true);
      }
      if (type === 'boss' && run.act >= 3 && !run.cycle && !run.daily) {
        const bookkeeping = () => {
          run.stats.bosses++;
          R.recordGuardian();
          if (G.Meta) G.Meta.flush();
        };
        return askEndless(
          () => {
            bookkeeping();
            S.endRun(true);
          },
          () => onCombatWon(true),
          R.secretOpen()
            ? () => {
                bookkeeping();
                run.secret = true;
                R.heal(run.maxHp); // la fissure t’enveloppe de lumière : tu entres en pleine forme
                R.save();
                go('combat', () => S.startCombat([{ id: 'verrierPremier' }], 'boss'));
              }
            : null
        );
      }
    }
    const group = c.enemies.length > 1;
    const mod = C.mod ? G.MODS[C.mod] : null;
    const reward = { gold: 0, relic: null, bossRelics: null, cards: null, potion: null, stolen: c.stolen, bonusRelic: null };
    if (c.bonusRelic) reward.bonusRelic = R.gainRandomRelicSilent();
    if (c.stolen) run.gold += c.stolen;
    const gm = mod && mod.gold ? mod.gold : 1;
    if (type === 'combat') reward.gold = R.gainGold(Math.round((14 + Math.floor(Math.random() * 8)) * gm * (group ? 1.3 : 1)));
    if (type === 'elite') {
      run.stats.elites++;
      reward.gold = R.gainGold(30 + Math.floor(Math.random() * 8) + (group ? 15 : 0));
      // Reliquaire de voyage (compétence) : la relique d'élite se choisit parmi 2
      const two = R.fxSum('eliteChoice') > 0 ? R.relicChoices(2) : [];
      if (two.length >= 2) {
        reward.bossRelics = two;
        reward.eliteRelics = true;
      } else reward.relic = R.gainRandomRelicSilent();
    }
    if (type === 'boss') {
      run.stats.bosses++;
      const woke = R.recordGuardian();
      // le héros éveillé s'annonce sur l'écran de fin de partie, avec les autres déblocages (audit 1.3)
      if (woke.length) run.unlocks = (run.unlocks || []).concat(woke);
      // dernier gardien de la verrière du jour : la partie est gagnée, pas de récompense à choisir
      if (run.act >= 3 && run.daily) {
        if (G.Meta) G.Meta.flush();
        return S.endRun(true);
      }
      reward.gold = R.gainGold(70);
      reward.bossRelics = G.shuffle(R.relicPool(['boss'])).slice(0, 3 + R.fxSum('bossChoices'));
    }
    // fioles : souvent après un combat, toujours dans la brume
    const potChance = type === 'boss' ? 0 : mod && mod.potion ? 1 : type === 'elite' ? 0.6 : 0.4;
    if (Math.random() < potChance) {
      const id = G.pick(Object.keys(G.POTIONS));
      if (R.addPotion(id)) reward.potion = id;
    }
    const n = R.rewardCount();
    const boost = (type === 'elite' ? 0.12 : 0) + (mod && mod.rare ? mod.rare : 0) + (group ? 0.05 : 0);
    reward.cards = type === 'boss' ? R.cardChoices(n, 0, 'r') : R.cardChoices(n, boost);
    // parfois une carte proposée est déjà améliorée
    reward.upgraded = reward.cards.map(() => Math.random() < (type === 'elite' ? 0.35 : 0.15));
    reward.boost = boost;
    // un vitrail à sertir : toujours le premier, les élites et les gardiens, parfois un combat ordinaire
    reward.vitraux = R.vitrailOffer(type) || undefined;
    if (G.Meta) {
      G.Meta.seeAll('c', reward.cards);
      if (reward.vitraux) G.Meta.seeAll('v', reward.vitraux);
      if (reward.bossRelics) G.Meta.seeAll('r', reward.bossRelics);
      G.Meta.flush();
      G.Meta.check({ k: 'tick' });
    }
    R.save();
    R.saveResume({ screen: 'reward', rw: reward, type });
    go('reward', () => renderReward(reward));
  }
  R.gainRandomRelicSilent = function () {
    const id = R.randomRelic();
    if (id) R.gainRelic(id);
    return id;
  };

  // butin du combat : une rangée de pastilles, pour que les cartes à choisir tiennent à l'écran (audit 2.1) ;
  // une pastille se touche pour lire la relique ou la fiole
  function lootPills(rw) {
    const tip = (title, text) => `data-tip="intent:" data-title="${esc(title)}" data-text="${esc(text)}"`;
    const pills = [];
    if (rw.gold) pills.push(`<span class="loot-pill">${icon('coin')}<span>+${L`${rw.gold} or`}</span></span>`);
    if (rw.stolen) pills.push(`<button type="button" class="loot-pill" ${tip(L`${rw.stolen} or récupérés`, T('Le voleur rend ce qu’il t’a pris.'))}><span class="lp-ico">↩</span><span>${L`${rw.stolen} or récupérés`}</span></button>`);
    if (rw.relic) pills.push(`<button type="button" class="loot-pill" data-tip="relic:${rw.relic}"><img alt="" src="${G.Art.relic(rw.relic)}"><span>${G.RELICS[rw.relic].name}</span></button>`);
    if (rw.bonusRelic) pills.push(`<button type="button" class="loot-pill" ${tip(G.RELICS[rw.bonusRelic].name, L`Le reliquaire ouvert à temps. ${G.RELICS[rw.bonusRelic].desc}`)}><img alt="" src="${G.Art.relic(rw.bonusRelic)}"><span>${G.RELICS[rw.bonusRelic].name}</span></button>`);
    if (rw.potion) pills.push(`<button type="button" class="loot-pill" ${tip(G.POTIONS[rw.potion].name, L`${G.POTIONS[rw.potion].desc} Touche-la dans ta ceinture pour la boire.`)}><img alt="" src="${G.Art.potion(rw.potion)}"><span>${G.POTIONS[rw.potion].name}</span></button>`);
    return pills.length ? `<div class="loot-pills" aria-label="${T('Butin')}">${pills.join('')}</div>` : '';
  }

  function renderReward(rw) {
    const el = $('#reward');
    const boss = C.type === 'boss';
    const hasBoss = !!(rw.bossRelics && rw.bossRelics.length);
    // gardien : d'abord la relique (ou aucune), puis la carte ; tout tient à l'écran
    const relicStep = hasBoss && rw.bossChoice === undefined;
    let relicPick = null;
    el.innerHTML =
      topbar(whereText()) +
      `<div class="panel-head"><h2>${boss ? T('Le gardien tombe') : T('Victoire')}</h2><p>${boss ? T('La rosace frémit, une page se tourne.') : T('Le verre se tait. Ramasse ce qui brille.')}</p></div>` +
      `<div class="scroll">` +
      lootPills(rw) +
      (relicStep
        ? `<div class="shop-sec">${L`Étape 1 sur 2 · choisis une relique ${rw.eliteRelics ? T('d’élite') : T('de gardien')}`}</div><div class="shop-relics boss-relics">${rw.bossRelics
            .map((id) => `<button class="shop-relic b-boss" data-id="${id}"><img alt="" src="${G.Art.relic(id)}"><div class="t">${G.RELICS[id].name}</div><div class="d">${G.RELICS[id].desc}</div></button>`)
            .join('')}</div>`
        : (
          `<div class="cols"><div class="col-a">` +
          `<div class="shop-sec">${L`${hasBoss ? T('Étape 2 sur 2 · ') : ''}Ajoute une carte à ton grimoire (une seule)`}</div>` +
          (R.run.rerolls > 0 && !rw.rerolled ? `<div class="reroll"><button class="link-btn" id="b-reroll">${L`Relancer les cartes (${R.run.rerolls} pour cet acte)`}</button></div>` : '') +
          `<div class="card-row"></div></div><div class="col-b">` +
          (hasBoss
            ? rw.bossChoice
              ? `<div class="loot"><img alt="" src="${G.Art.relic(rw.bossChoice)}"><div><div class="t">${G.RELICS[rw.bossChoice].name}</div><div class="d">${G.RELICS[rw.bossChoice].desc}</div></div><button class="link-btn" id="b-reboss">${L`Changer`}</button></div>`
              : `<div class="loot"><div class="loot-ico">—</div><div><div class="t">${L`Aucune relique ${rw.eliteRelics ? T('d’élite') : T('de gardien')}`}</div><div class="d">${L`Tu as laissé les reliques ${rw.eliteRelics ? T('sur place') : T('au gardien')}.`}</div></div><button class="link-btn" id="b-reboss">${L`Changer`}</button></div>`
            : '') +
          (rw.vitraux && rw.vitraux.length
            ? `<div class="shop-sec">${L`Un vitrail à équiper (facultatif)`}</div><p class="shop-note">${L`Un vitrail est un pouvoir permanent pour toute l’ascension. Touche-en un pour le choisir.`}</p><div class="shop-relics v-reward">${rw.vitraux.map((id) => vitrailTile(id, 0, rw.vitrailPick === id ? 'picked' : '')).join('')}</div>`
            : '') +
          `</div></div>`)) +
      `</div>` +
      (relicStep
        ? `<div class="actions duo"><button class="btn ghost" id="b-noboss">${L`N’en prendre aucune`}</button><button class="btn gold" id="b-boss-ok" disabled>${L`Choisis une relique`}</button></div>`
        : `<div class="actions duo"><button class="btn ghost" id="b-skip">${L`Ne rien prendre`}</button><button class="btn gold waiting" id="b-take">${L`Choisis une carte`}</button></div>`);
    bindTopbar(el);
    if (relicStep) {
      const ok = $('#b-boss-ok');
      $$('.b-boss', el).forEach((b) => {
        b.onclick = () => {
          relicPick = b.dataset.id;
          $$('.b-boss', el).forEach((x) => x.classList.toggle('picked', x === b));
          ok.disabled = false;
          ok.textContent = T('Prendre cette relique');
        };
      });
      const choose = (v) => {
        rw.bossChoice = v;
        R.saveResume({ screen: 'reward', rw, type: C.type });
        renderReward(rw);
      };
      ok.onclick = () => relicPick && choose(relicPick);
      $('#b-noboss').onclick = () => choose(null);
      return;
    }
    // compétence « relance » : de nouvelles cartes, une fois par récompense
    const rr = $('#b-reroll');
    if (rr) {
      rr.onclick = () => {
        if (!(R.run.rerolls > 0) || rw.rerolled) return;
        R.run.rerolls--;
        rw.rerolled = true;
        const n = rw.cards.length;
        rw.cards = C.type === 'boss' ? R.cardChoices(n, 0, 'r') : R.cardChoices(n, Number(rw.boost) || 0);
        rw.upgraded = rw.cards.map(() => Math.random() < (C.type === 'elite' ? 0.35 : 0.15));
        if (G.Meta) G.Meta.seeAll('c', rw.cards);
        R.save();
        R.saveResume({ screen: 'reward', rw, type: C.type });
        renderReward(rw);
      };
    }
    const re = $('#b-reboss');
    if (re) {
      re.onclick = () => {
        rw.bossChoice = undefined;
        R.saveResume({ screen: 'reward', rw, type: C.type });
        renderReward(rw);
      };
    }
    $$('.v-reward .shop-vit', el).forEach((b) => {
      b.onclick = () => {
        // un second appui sur le même vitrail le repose
        rw.vitrailPick = rw.vitrailPick === b.dataset.id ? undefined : b.dataset.id;
        R.saveResume({ screen: 'reward', rw, type: C.type });
        $$('.v-reward .shop-vit', el).forEach((x) => x.classList.toggle('picked', x.dataset.id === rw.vitrailPick));
        syncSkip();
      };
    });
    // « Ne rien prendre » ne ment pas : si un vitrail est choisi, il sera bien pris
    const syncSkip = () => {
      const sk = $('#b-skip');
      if (sk) sk.textContent = rw.vitrailPick ? T('Vitrail seulement, sans carte') : T('Ne rien prendre');
    };
    syncSkip();
    // premier vitrail proposé : une bulle l'explique (second audit 1.1)
    if (rw.vitraux && rw.vitraux.length && !UI.settings.tuto.vitrail) {
      setTimeout(() => {
        const v = $('.v-reward', el);
        if (!v || S.current !== 'reward') return;
        v.scrollIntoView({ block: 'nearest' });
        setTimeout(() => S.current === 'reward' && $('.v-reward', el) && S.tutorial('vitrail'), 350);
      }, 900);
    }
    const row = $('.card-row', el);
    let chosen = null;
    let chosenUp = false;
    rw.cards.forEach((id, i) => {
      const up = !!(rw.upgraded && rw.upgraded[i]);
      const card = G.newCard(id, up);
      const ce = cardEl(card);
      ce.onclick = () => {
        if (chosen === id) {
          openCardView(card);
          return;
        }
        chosen = id;
        chosenUp = up;
        $$('.card', row).forEach((x) => x.classList.toggle('chosen', x === ce));
        const b = $('#b-take');
        b.classList.remove('waiting');
        b.textContent = T('Prendre ') + G.CARDS[id].name + (up ? '+' : '');
      };
      row.appendChild(ce);
    });
    let left = false;
    const leave = () => {
      if (left) return;
      if (hasBoss && rw.bossChoice === undefined) {
        UI.toast(T('Choisis une relique, ou « N’en prendre aucune ».'));
        return;
      }
      left = true;
      if (hasBoss && rw.bossChoice) R.gainRelic(rw.bossChoice);
      if (rw.vitrailPick) {
        const where = R.gainVitrail(rw.vitrailPick);
        if (where) UI.toast(`${G.VITRAUX[rw.vitrailPick].name} ${where === 'on' ? T('est serti dans ta rosace') : T('rejoint ton coffre à vitraux')}`);
      }
      if (C.type === 'boss') nextAct();
      else completeNode();
    };
    $('#b-skip').onclick = leave;
    $('#b-take').onclick = () => {
      if (left) return;
      if (!chosen) {
        // les cartes sont peut-être plus bas : on les montre
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.remove('flash');
        void row.offsetWidth;
        row.classList.add('flash');
        UI.toast(T('Touche une carte pour la choisir.'));
        return;
      }
      if (hasBoss && rw.bossChoice === undefined) {
        UI.toast(T('Choisis une relique, ou « N’en prendre aucune ».'));
        return;
      }
      R.addCard(chosen, chosenUp);
      UI.toast(G.CARDS[chosen].name + T(' rejoint ton grimoire'));
      leave();
    };
  }

  function nextAct() {
    const run = R.run;
    // édition d'essai ou de démo : l'ascension s'arrête après le gardien de l'acte I (audit 10.2)
    if (run.act < 3 && G.Platform && !G.Platform.actAllowed(run.act + 1)) return S.openTrialEnd();
    if (run.act >= 3) {
      R.startNextCycle();
      go('map', renderMap).then(() => UI.toast(L`Boucle ${run.cycle + 1} · le vitrail se reforme — PV restaurés`));
      return;
    }
    R.startNextAct();
    go('map', renderMap).then(() => UI.toast(L`Acte ${ROMAN[run.act]} · ${G.ACT_POOLS[run.act].name} — PV restaurés`));
  }

  // ------------------------------------------------------------------ autel
  function renderAltar() {
    R.saveResume({ screen: 'altar' });
    const el = $('#altar');
    const noHeal = R.altarHeal() <= 0;
    const heal = R.altarHeal();
    el.innerHTML =
      topbar(whereText()) +
      `<div class="panel-head"><h2>${L`L’Autel`}</h2><p>${L`Les cierges brûlent sans fondre. Une seule grâce t’est accordée.`}</p></div>` +
      `<div class="event-art lit"><img alt="" src="${G.Art.event({ id: 'altar', art: 'candle', pal: 'ambre' })}"><div class="c-light" style="position:absolute;inset:0;background:radial-gradient(circle at var(--gx,50%) var(--gy,30%),rgba(255,240,200,.5),transparent 55%);mix-blend-mode:overlay"></div></div>` +
      `<div class="altar-opts">` +
      `<button class="choice" id="b-rest" ${noHeal ? 'disabled' : ''}><span class="t">${L`Se recueillir`}</span><span class="d">${noHeal ? T('Ici, nul repos ne t’est accordé.') : L`Soigne ${heal} PV.`}</span></button>` +
      `<button class="choice" id="b-forge"><span class="t">${L`Graver une rune`}</span><span class="d">${L`Améliore une carte de ton grimoire.`}</span></button>` +
      `<button class="choice" id="b-bless"><span class="t">${L`Bénir une carte`}</span><span class="d">${L`Choisis une bénédiction : Économe, Vive, Tenace, Ardente ou Sainte.`}</span></button>` +
      `<button class="choice" id="b-revive" ${R.run.vitraux.some((v) => !v.lvl) ? '' : 'disabled'}><span class="t">${L`Raviver un vitrail`}</span><span class="d">${R.run.vitraux.some((v) => !v.lvl) ? T('Un vitrail passe à son second niveau.') : R.run.vitraux.length ? T('Tous tes vitraux sont déjà ravivés.') : T('Tu n’as aucun vitrail à raviver.')}</span></button>` +
      `</div>`;
    bindTopbar(el);
    $('#b-rest').onclick = () => {
      R.heal(heal);
      UI.toast(L`+${heal} PV`);
      completeNode();
    };
    $('#b-forge').onclick = async () => {
      const done = await R.chooseUpgrade(true);
      if (done) completeNode();
    };
    $('#b-bless').onclick = async () => {
      const done = await UI.pickEnchant('bless', true);
      if (done) completeNode();
    };
    $('#b-revive').onclick = async () => {
      const done = await R.chooseRevive(true);
      if (done) {
        UI.toast(done);
        completeNode();
      }
    };
  }

  // ------------------------------------------------------------------ marchand
  S.stock = null;
  function makeStock() {
    const disc = (R.has('cle') ? 0.75 : 1) * ((R.run.rep || 0) >= 4 ? 0.9 : 1) * ((R.run.palier || 0) >= 7 ? 1.2 : 1); // palier 7 : Marchands avides
    const price = (base) => Math.round(base * (0.9 + Math.random() * 0.2) * disc);
    const cards = [];
    const want = ['c', 'c', 'c', 'u', Math.random() < 0.6 ? 'u' : 'r'];
    for (let i = 0; i < R.fxSum('shopCards'); i++) want.push('u'); // compétence : un étal plus garni
    want.forEach((rar) => {
      let id;
      let guard = 0;
      do {
        id = G.pick(R.cardPool(rar));
      } while (cards.some((x) => x.id === id) && guard++ < 20);
      cards.push({ id, price: price({ c: 50, u: 78, r: 145 }[rar]), sold: false });
    });
    const relics = G.shuffle(R.relicPool(['c', 'u', 'r'])).slice(0, 2).map((id) => ({ id, price: price({ c: 140, u: 190, r: 250 }[G.RELICS[id].rarity]), sold: false }));
    const potions = G.shuffle(Object.keys(G.POTIONS)).slice(0, 3).map((id) => ({ id, price: price(id === 'larme' ? 60 : 45), sold: false }));
    const vitraux = R.vitrailChoices(2).map((id) => ({ id, price: price(G.VITRAUX[id].rarity === 'r' ? 190 : 125), sold: false }));
    return { cards, relics, potions, vitraux, remove: Math.round(R.run.removeCost * disc), removed: false, bless: Math.round(90 * disc), blessed: false };
  }
  function renderShop(fresh) {
    if (fresh || !S.stock) {
      S.stock = makeStock();
      if (G.Meta) {
        G.Meta.seeAll('c', S.stock.cards.map((x) => x.id));
        G.Meta.seeAll('r', S.stock.relics.map((x) => x.id));
        G.Meta.seeAll('p', S.stock.potions.map((x) => x.id));
        G.Meta.seeAll('v', S.stock.vitraux.map((x) => x.id));
        G.Meta.flush();
      }
    }
    if (G.Meta) G.Meta.check({ k: 'tick' });
    // chaque passage (et chaque achat, qui redessine l'écran) mémorise l'étal
    R.saveResume({ screen: 'shop', stock: S.stock });
    const run = R.run;
    const el = $('#shop');
    const pr = (p) => `<div class="price ${run.gold < p ? 'no' : ''}">${icon('coin')}${p}</div>`;
    el.innerHTML =
      topbar(whereText()) +
      `<div class="panel-head"><h2>${L`Le Marchand`}</h2><p>${L`« Tout se vend, même la lumière. Surtout la lumière. »`}</p></div>` +
      `<div class="scroll"><div class="cols">` +
      `<div class="col-a"><div class="shop-sec">${L`Cartes`}</div><div class="card-row shop-cards"></div></div>` +
      `<div class="col-b"><div class="shop-sec">${L`Reliques`}</div><div class="shop-relics">${S.stock.relics
        .map((x, i) => `<button class="shop-relic ${x.sold ? 'sold' : ''}" data-i="${i}" style="${x.sold ? 'visibility:hidden' : ''}"><img alt="" src="${G.Art.relic(x.id)}"><div class="t">${G.RELICS[x.id].name}</div><div class="d">${G.RELICS[x.id].desc}</div>${pr(x.price)}</button>`)
        .join('')}</div>` +
      ((S.stock.vitraux || []).length
        ? `<div class="shop-sec">${L`Vitraux`}</div><div class="shop-relics">${S.stock.vitraux
            .map((x, i) => `<button class="shop-relic shop-vit ${x.sold ? 'sold' : ''}" data-v="${i}" style="${x.sold ? 'visibility:hidden' : ''}"><img alt="" src="${G.Art.vitrail(x.id)}"><div class="t">${G.VITRAUX[x.id].name}</div><div class="d">${G.VITRAUX[x.id].lv[0].desc}</div>${pr(x.price)}</button>`)
            .join('')}</div>`
        : '') +
      `<div class="shop-sec">${L`Fioles`}</div><div class="shop-relics">${S.stock.potions
        .map((x, i) => `<button class="shop-relic shop-pot" data-p="${i}" style="${x.sold ? 'visibility:hidden' : ''}"><img alt="" src="${G.Art.potion(x.id)}"><div class="t">${G.POTIONS[x.id].name}</div><div class="d">${G.POTIONS[x.id].desc}</div>${pr(x.price)}</button>`)
        .join('')}</div></div>` +
      `<div class="col-c"><div class="shop-sec">${L`Service`}</div><div class="choice-list"><button class="choice" id="b-remove" ${S.stock.removed || run.gold < S.stock.remove ? 'disabled' : ''}><span class="t">${L`Effacer une page — ${S.stock.remove} or`}</span><span class="d">${S.stock.removed ? T('Déjà fait aujourd’hui.') : T('Retire une carte de ton grimoire.')}</span></button>` +
      `<button class="choice" id="b-shop-bless" ${S.stock.blessed || run.gold < (S.stock.bless || 90) ? 'disabled' : ''}><span class="t">${L`Bénir une carte — ${S.stock.bless || 90} or`}</span><span class="d">${S.stock.blessed ? T('Déjà fait aujourd’hui.') : T('Une bénédiction au choix sur une carte de ton grimoire.')}</span></button></div></div>` +
      `</div></div>` +
      `<div class="actions"><button class="btn gold" id="b-leave">${L`Partir`}</button></div>`;
    bindTopbar(el);
    $$('.shop-pot', el).forEach((b) => {
      b.onclick = () => {
        const x = S.stock.potions[Number(b.dataset.p)];
        if (x.sold) return;
        if (run.gold < x.price) return UI.toast(T('Pas assez d’or'));
        if (run.potions.length >= 3) return UI.toast(T('Ta ceinture est pleine (3 fioles).'));
        if (!b.dataset.armed) {
          b.dataset.armed = '1';
          b.style.boxShadow = '0 0 0 2px #f5dc96';
          return UI.toast(T('Touche encore pour acheter'));
        }
        run.gold -= x.price;
        x.sold = true;
        R.addPotion(x.id);
        UI.toast(G.POTIONS[x.id].name + T(' achetée'));
        renderShop(false);
      };
    });
    const row = $('.shop-cards', el);
    S.stock.cards.forEach((x) => {
      const card = G.newCard(x.id);
      const wrap = document.createElement('div');
      wrap.className = 'shop-item' + (x.sold ? ' sold' : '');
      const ce = cardEl(card);
      wrap.appendChild(ce);
      wrap.insertAdjacentHTML('beforeend', pr(x.price));
      ce.onclick = () => {
        if (x.sold) return;
        if (run.gold < x.price) {
          openCardView(card, `<div class="price no">${L`${icon('coin')}${x.price} — pas assez d’or`}</div>`);
          return;
        }
        if (wrap.dataset.armed) {
          run.gold -= x.price;
          x.sold = true;
          R.addCard(x.id);
          UI.toast(L`${G.CARDS[x.id].name} achetée`);
          renderShop(false);
          return;
        }
        $$('.shop-item', row).forEach((w) => {
          delete w.dataset.armed;
          $('.card', w).classList.remove('chosen');
        });
        wrap.dataset.armed = '1';
        ce.classList.add('chosen');
        UI.toast(T('Touche encore pour acheter'));
      };
      row.appendChild(wrap);
    });
    $$('.shop-vit', el).forEach((b) => {
      b.onclick = () => {
        const x = S.stock.vitraux[Number(b.dataset.v)];
        if (!x || x.sold) return;
        if (run.gold < x.price) return UI.toast(T('Pas assez d’or'));
        if (!b.dataset.armed) {
          b.dataset.armed = '1';
          b.style.boxShadow = '0 0 0 2px #f5dc96';
          return UI.toast(T('Touche encore pour acheter'));
        }
        run.gold -= x.price;
        x.sold = true;
        const where = R.gainVitrail(x.id);
        UI.toast(`${G.VITRAUX[x.id].name} ${where === 'on' ? T('est serti dans ta rosace') : T('rejoint ton coffre à vitraux')}`);
        renderShop(false);
      };
    });
    $$('.shop-relic:not(.shop-pot):not(.shop-vit)', el).forEach((b) => {
      b.onclick = () => {
        const x = S.stock.relics[Number(b.dataset.i)];
        if (x.sold) return;
        if (run.gold < x.price) {
          UI.toast(T('Pas assez d’or'));
          return;
        }
        if (!b.dataset.armed) {
          b.dataset.armed = '1';
          b.style.boxShadow = '0 0 0 2px #f5dc96';
          UI.toast(T('Touche encore pour acheter'));
          return;
        }
        run.gold -= x.price;
        x.sold = true;
        R.gainRelic(x.id);
        UI.toast(L`${G.RELICS[x.id].name} acquise`);
        renderShop(false);
      };
    });
    $('#b-remove').onclick = async () => {
      if (S.stock.removed || run.gold < S.stock.remove) return;
      const done = await R.chooseRemove(true);
      if (done) {
        run.gold -= S.stock.remove;
        run.removeCost += 25;
        S.stock.removed = true;
        renderShop(false);
      }
    };
    $('#b-shop-bless').onclick = async () => {
      const price = S.stock.bless || 90;
      if (S.stock.blessed || run.gold < price) return;
      const done = await UI.pickEnchant('bless', true);
      if (done) {
        run.gold -= price;
        S.stock.blessed = true;
        renderShop(false);
      }
    };
    $('#b-leave').onclick = () => completeNode();
  }

  // ------------------------------------------------------------------ événement
  function renderEvent(ev, savedResult) {
    const el = $('#event');
    R.saveResume({ screen: 'event', id: ev.id, result: savedResult });
    el.innerHTML =
      topbar(whereText()) +
      `<div class="panel-head"><h2>${ev.title}</h2></div>` +
      `<div class="scroll">` +
      `<div class="event-art"><img alt="" src="${G.Art.event(ev)}"></div>` +
      `<p class="event-text">${ev.text}</p>` +
      `<div class="choice-list">${ev.choices
        .map((ch, i) => `<button class="choice" data-i="${i}" ${ch.cond && !ch.cond(R) ? 'disabled' : ''}><span class="t">${ch.label}</span><span class="d">${ch.detail}${ch.rep ? ` <em class="rep ${ch.rep > 0 ? 'light' : 'dark'}">${ch.rep > 0 ? T('☀ Lumière') : T('☾ Ombre')}</em>` : ''}</span></button>`)
        .join('')}</div>` +
      `</div>`;
    bindTopbar(el);
    $$('.choice', el).forEach((b) => {
      b.onclick = async () => {
        $$('.choice', el).forEach((x) => (x.disabled = true));
        const ch = ev.choices[Number(b.dataset.i)];
        let res = ch.act(R);
        if (res && typeof res.then === 'function') res = await res;
        else R.saveResume({ screen: 'event', id: ev.id, chosen: true }); // effet déjà appliqué : jamais reproposé
        let text = typeof res === 'string' ? res : T('C’est fait.');
        // réputation : un geste de Lumière ou d'Ombre
        if (ch.rep) {
          const moved = R.addRep(ch.rep);
          if (moved) text += moved > 0 ? T(' ☀ Ta Lumière grandit.') : T(' ☾ L’Ombre s’approche.');
        }
        showResult(text);
      };
    });
    const showResult = (text) => {
      R.saveResume({ screen: 'event', id: ev.id, result: text });
      refreshTopbar(el);
      const list = $('.choice-list', el);
      list.innerHTML = `<p class="event-text result">${esc(text)}</p><div class="actions"><button class="btn gold" id="b-ev-ok">${L`Continuer`}</button></div>`;
      $('#b-ev-ok').onclick = () => completeNode();
    };
    if (savedResult) showResult(savedResult);
  }

  Object.assign(S, { nextAct, onCombatWon, renderAltar, renderEvent, renderReward, renderShop });
})(window.G = window.G || {});
