/* Grimoire de Vitrail — interface : combat : main de cartes, cibles, tour des ennemis */
(function (G) {
  'use strict';
  const UI = G.UI;
  const S = UI.shared;
  const R = G.Run;
  const { $, $$, wait, esc } = S;
  const { T, L } = G;
  const {
    ST_ICON,
    TM,
    bindTopbar,
    cardEl,
    cardText,
    haptic,
    icon,
    openCardView,
    refreshTopbar,
    saveSettings,
    topbar,
    tutorial,
    whereText,
  } = S;

  // ------------------------------------------------------------------ combat
  const C = { combat: null, busy: false, type: null };
  UI.C = C;
  // redessine l'écran de combat (utilisé aussi par les tests)
  UI.refresh = () => S.current === 'combat' && C.combat && renderCombat();

  /** Mémorise le combat en cours. phase : 'player' (à toi de jouer), 'ended' (tour terminé), 'enemy' (l'ennemi a joué). */
  function saveCombat(phase) {
    const c = C.combat;
    if (!c || c.over || !R.run) return;
    R.run.hp = c.p.hp;
    R.saveResume({ screen: 'combat', type: C.type, mod: C.mod, phase, snap: c.snapshot() });
  }

  /** Liste d'ennemis d'une porte (meute, élite escortée) ou identifiant seul. */
  function doorSpec(d) {
    if (!d.group) return d.enemy;
    return d.group.map((id, i) => (d.minion === 'escort' && i === 0 ? { id } : { id, minion: d.minion }));
  }
  UI.doorSpec = doorSpec;

  const foeSel = (uid) => `#combat .foe[data-uid="${uid}"]`;
  function foeHTML(e, i, n, mod) {
    const portrait = G.Art.enemy(e.id);
    return (
      `<div class="foe${e.minion ? ' minion' : ''}${e.def.boss ? ' boss' : ''}" data-uid="${e.uid}">` +
      `<div class="intent" data-tip="intent:"></div>` +
      `<div class="window"><img class="portrait" alt="${e.name}" src="${portrait}" style="animation-delay:-${i * 1.3}s"><div class="w-flash" style="--mask:url(${portrait})"></div><div class="aim-ring"></div></div>` +
      `<div class="e-name">${n > 1 ? G.noArticle(e.name) : e.name}${mod && i === 0 && n === 1 ? ` <span class="e-mod" data-tip="intent:" data-title="${G.MODS[mod].name}" data-text="${G.MODS[mod].desc}">${G.MODS[mod].name}</span>` : ''}</div>` +
      `<div class="bar-wrap e-bar"><div class="block-badge"></div><div class="bar"><div class="lag"></div><div class="fill"></div><div class="preview"></div><div class="txt"></div></div></div>` +
      `<div class="statuses e-st"></div>` +
      `</div>`
    );
  }

  /** Construit les vitraux des ennemis présents (refait quand la gardienne se brise ou se ressoude). */
  function mountFoes() {
    const c = C.combat;
    const box = $('#combat .foes');
    if (!c || !box) return;
    const shown = c.enemies.filter((e) => !e.away);
    box.className = 'foes n' + shown.length;
    box.innerHTML = shown.map((e, i) => foeHTML(e, i, shown.length, C.mod)).join('');
    // toucher un ennemi le prend pour cible
    $$('.foe', box).forEach((f) => {
      f.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-tip]') || C.combat.alive().length < 2) return;
        C.combat.setTarget(f.dataset.uid);
        renderCombat();
        if (S.selectedUid) {
          const card = C.combat.hand.find((k) => k.uid === S.selectedUid);
          if (card) showPlayPreview(card);
        }
      });
    });
    // ennemis déjà tombés
    c.killed.forEach((e) => {
      const f = $(foeSel(e.uid));
      if (f) f.classList.add('dead', 'gone');
    });
    recenterFoes();
  }

  function startCombat(spec, type, mod, resume) {
    C.type = type;
    C.mod = mod || null;
    C.busy = false;
    if (!(resume && resume.undone)) {
      C.undo = null;
      C.undoneTurn = -1;
      C.log = [];
    }
    const el = $('#combat');
    // les éléments de cartes du combat précédent ne doivent pas être réutilisés
    handEls.clear();
    S.selectedUid = null;
    drag = null;
    if (resume && resume.snap) {
      C.combat = G.Combat.restore(resume.snap, onEvent);
    } else {
      C.combat = new G.Combat(spec, onEvent, mod);
    }
    const c = C.combat;
    c.askEclat = true; // à l'écran, l'Éclat se choisit
    const n = c.enemies.length;
    if (G.Audio) {
      const lead = c.enemies.find((e) => e.def.boss) || c.enemies[0];
      G.Audio.combat(type, lead && lead.id, R.run && R.run.act);
    }
    if (G.Meta) c.enemies.forEach((e) => G.Meta.see('e', e.id));
    el.innerHTML =
      topbar(whereText()) +
      `<div class="enemy-zone">` +
      `<div class="move-banner"></div>` +
      (n > 1 && mod ? `<div class="group-mod"><span class="e-mod" data-tip="intent:" data-title="${G.MODS[mod].name}" data-text="${G.MODS[mod].desc}">${G.MODS[mod].name}</span></div>` : '') +
      `<div class="foes"></div>` +
      `</div>` +
      `<div class="controls">` +
      `<div class="ink" aria-label="${L`Encre`}" data-label="${L`Encre`}"></div>` +
      `<div class="player-zone">` +
      `<div class="p-head">${icon('heart')}<div class="bar-wrap p-bar" role="img"><div class="block-badge"></div><div class="bar"><div class="lag"></div><div class="fill"></div><div class="preview"></div><div class="txt"></div></div></div></div>` +
      `<div class="statuses p-st"></div>` +
      `<div class="piles"><button class="pile b-draw" aria-label="${L`Pioche : les cartes que tu vas tirer`}"><span class="pi">${icon('deck')}<b class="n-draw">0</b></span> <small>${L`Pioche`}</small></button><button class="pile b-disc" aria-label="${L`Défausse : les cartes déjà jouées`}"><span class="pi">${icon('discard')}<b class="n-disc">0</b></span> <small>${L`Défausse`}</small></button><button class="pile b-undo" hidden aria-label="${L`Annuler la dernière carte jouée`}"><span aria-hidden="true">↶</span></button></div>` +
      `</div>` +
      `<button class="btn gold end-turn" aria-keyshortcuts="E" title="${L`Fin du tour (touche E)`}">${L`Fin du tour`}</button>` +
      `</div>` +
      `<div class="hand"></div><div class="drop-hint">${L`Relâche pour jouer`}</div>`;
    bindTopbar(el);
    $('.end-turn', el).onclick = () => endTurn();
    $('.b-draw', el).onclick = () => openPile(T('Pioche'), C.combat.pile, true);
    $('.b-disc', el).onclick = () => openPile(T('Défausse'), C.combat.discard);
    $('.b-undo', el).onclick = () => undoCard();
    $('.ink', el).onclick = () => UI.toast(T('Encre : chaque carte en coûte, et elle revient à chaque tour. Attaque + Technique + Pouvoir dans le même tour = Éclat (+1 Encre ou +4 Armure). L’Encre que tu ne dépenses pas se dépose dans la rosace : 2 gouttes l’éveillent au tour suivant, sa pastille Pouvoir déjà allumée.'));
    mountFoes();
    if (resume && resume.snap) {
      if (resume.phase === 'ended') c.enemyTurn();
      if ((resume.phase === 'ended' || resume.phase === 'enemy') && !c.over) c.startTurn();
      renderCombat(true);
      setTimeout(layoutHand, 620);
      if (!resume.undone) setTimeout(() => UI.toast(T('Combat repris là où tu l’avais laissé')), 700);
      if (c.over) setTimeout(handleOver, 800);
      else saveCombat('player');
      if (c.eclatPending) setTimeout(eclatPrompt, 800);
      return;
    }
    // tout premier combat : une main qui permet d'attaquer puis de se protéger, et des consignes qui attendent ses gestes
    const guided = n === 1 && type === 'combat' && !UI.settings.tuto.combat && !UI.settings.tuto.guided;
    if (guided) c.guided(); // main d'Attaques et d'Armure, rosace éveillée par une seule goutte (second audit 1.1)
    c.start();
    if (guided) guideIntent(c);
    renderCombat(true);
    saveCombat('player');
    setTimeout(layoutHand, 620);
    const boss = c.enemies.find((e) => e.def.boss);
    if (boss) setTimeout(() => banner(boss.name), 600);
    else if (n > 1) setTimeout(() => banner(c.enemies.some((e) => e.def.elite) ? T('Une élite et son escorte') : mod === 'rude' ? T('Une meute rude') : T('Une meute')), 500);
    if (guided) setTimeout(guideStart, 1100);
    else setTimeout(() => tutorial(n > 1 ? 'groups' : 'combat'), 900);
  }

  // ---- premier combat guidé : des consignes qui attendent que le joueur fasse vraiment le geste
  const guide = { on: false, shown: '' };
  const GUIDE_TEXT = {
    attack: T('Touche une <b>Attaque</b> (rouge), puis touche-la encore pour frapper.'),
    block: T('L’épée de l’ennemi annonce son <b>attaque</b>. Joue une carte d’<b>Armure</b> (bleue) pour l’absorber.'),
    end: T('Plus d’Encre ? <b>Fin du tour</b> : l’ennemi agit, puis tu repioches.'),
    keep: T('Garde l’Encre qui reste : en fin de tour, elle se dépose en <b>goutte</b> dans la rosace, à droite de l’Encre. <b>Fin du tour</b> !'),
    eclat: T('La goutte a éveillé la <b>rosace</b> : sa pastille Pouvoir brille déjà. Joue une <b>Attaque</b> (rouge) et une <b>Technique</b> (bleue) ce tour : trois pastilles allumées font jaillir un <b>Éclat</b>.'),
    done: T('Bien joué ! <b>Choisir, jouer, finir le tour</b> : tu sais l’essentiel.'),
    doneEclat: T('<b>Éclat !</b> Garder de l’Encre éveille la rosace ; d’habitude, il faut <b>deux gouttes</b>. Tu sais l’essentiel.'),
  };
  /** Premier tour guidé : un ennemi annonce une attaque (la plus douce qu'il ait), pour que la consigne d'Armure dise vrai. */
  function guideIntent(c) {
    const isAtk = (m) => !!(m && m.dmg > 0);
    if (c.alive().some((e) => isAtk(e.intent))) return;
    for (const e of c.alive()) {
      const moves = c.movesOf(e);
      const key = Object.keys(moves)
        .filter((k) => isAtk(moves[k]) && !moves[k].summon && !moves[k].split)
        .sort((a, b) => moves[a].dmg * (moves[a].hits || 1) - moves[b].dmg * (moves[b].hits || 1))[0];
      if (!key) continue;
      e.moveKey = key;
      e.intent = moves[key];
      c.refreshCopy();
      return;
    }
  }
  /** Étape du combat guidé selon ce que montre l'écran : Encre restante et intention réelle des ennemis. */
  function guideStepOf(c) {
    const attacked = c.alive().some((e) => {
      const info = c.intentInfo(e);
      return !!(info && info.kinds.includes('atk'));
    });
    const hasBlock = c.ink > 0 && attacked && c.hand.some((k) => G.CARDS[k.id].type === 'skl' && G.cardVals(k).b > 0 && c.canPlay(k));
    if (c.stats.played < 1 && c.hand.some((k) => G.CARDS[k.id].type === 'atk' && c.canPlay(k))) return 'attack';
    if (c.stats.played < 2 && hasBlock && c.turn < 2) return 'block';
    if (c.turn < 2) return c.ink > 0 && c.needOf() ? 'keep' : 'end';
    // tour 2 : la goutte gardée a éveillé la rosace, il reste une Attaque et une Technique à jouer
    if (c.turn === 2 && c.awake && !c.eclat && c.prism.length < 3) return 'eclat';
    return c.stats.eclats ? 'doneEclat' : 'done';
  }
  /** Une consigne dépassée (Encre épuisée, intention changée) s'efface tout de suite, sans attendre la suivante. */
  function guideHideStale() {
    const c = C.combat;
    const g = $('#guide');
    if (!c || !g || !guide.shown || guide.shown.startsWith(guideStepOf(c))) return;
    g.className = '';
    guide.shown = '';
  }
  function guideStop(done) {
    guide.on = false;
    guide.shown = '';
    const g = $('#guide');
    if (g) {
      g.className = '';
      g.innerHTML = '';
    }
    if (done) {
      UI.settings.tuto.guided = true;
      saveSettings();
    }
  }
  function guideStart() {
    const c = C.combat;
    if (!c || c.over || S.current !== 'combat') return;
    UI.settings.tuto.combat = true; // le conseil classique n'a plus lieu d'être
    saveSettings();
    guide.on = true;
    guide.shown = '';
    guideTick();
  }
  function guideTick() {
    if (!guide.on) return;
    const c = C.combat;
    if (!c || c.over || S.current !== 'combat') return guideStop(true);
    const g0 = $('#guide');
    // le choix de l'Éclat s'ouvre : la bulle s'efface, elle reviendra après
    if (c.eclatPending) {
      if (g0) g0.className = '';
      guide.shown = '';
      return;
    }
    const step = guideStepOf(c);
    const find = (f) => {
      const k = c.hand.find(f);
      return k ? handEls.get(k.uid) || $(`#combat .hand .card[data-uid="${k.uid}"]`) : null;
    };
    const target = step === 'attack' ? find((k) => G.CARDS[k.id].type === 'atk') : step === 'block' ? find((k) => G.CARDS[k.id].type === 'skl' && G.cardVals(k).b > 0) : step === 'end' || step === 'keep' ? $('#combat .end-turn') : step === 'eclat' ? $('#combat .ink') : null;
    const g = $('#guide');
    if (!g) return;
    const key = step + (target ? target.dataset.uid || '' : '');
    if (key === guide.shown && g.classList.contains('show')) return;
    guide.shown = key;
    let ring = '';
    let pos = `bottom:${stageH() * 0.5}px`;
    // sur grand écran, la bulle se pose à côté des ennemis et ne cache rien (audit 2.3) ;
    // sinon sur le vitrail de l'ennemi : ni la vie, ni l'Encre, ni le bouton de fin de tour ne sont masqués
    const wins = [...document.querySelectorAll('#combat .foe .window')].map((x) => x.getBoundingClientRect()).filter((q) => q.width > 0);
    let beside = '';
    let onFoe = '';
    if (wins.length) {
      const top = sx(Math.min(...wins.map((q) => q.top)));
      const bottom = sx(Math.max(...wins.map((q) => q.bottom)));
      const left = sx(Math.min(...wins.map((q) => q.left))) - 24;
      const right = stageW() - sx(Math.max(...wins.map((q) => q.right))) - 24;
      onFoe = `top:${top + (bottom - top) * 0.28}px`;
      if (Math.max(left, right) >= 280) {
        const toLeft = left >= 280 || left >= right;
        const bw = Math.min(380, (toLeft ? left : right) - 12);
        const x = toLeft ? left - bw : stageW() - right;
        beside = `left:${Math.round(x)}px;top:${Math.round(top + (bottom - top) * 0.28)}px;width:${Math.round(bw)}px;transform:none`;
      }
    }
    if (target) {
      const b = target.getBoundingClientRect();
      const r = { left: sx(b.left), top: sx(b.top), width: sx(b.width), height: sx(b.height), bottom: sx(b.bottom) };
      ring = `<div class="guide-ring" style="left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px"></div>`;
      pos = beside || onFoe || (r.top > stageH() * 0.45 ? `bottom:${stageH() - r.top + 16}px` : `top:${r.bottom + 16}px`);
    } else if (beside) pos = beside;
    g.className = 'show';
    g.innerHTML = ring + `<div class="coach-bubble guide-bubble" data-step="${step}" style="${pos}"><span class="guide-txt">${GUIDE_TEXT[step]}</span><button class="guide-skip">${step.startsWith('done') ? 'OK' : T('Passer')}</button></div>`;
    $('.guide-skip', g).onclick = () => guideStop(true);
    if (step.startsWith('done')) setTimeout(() => guide.on && guide.shown.startsWith('done') && guideStop(true), 9000);
  }


  /** Aperçu de dégâts sur une barre : `amount` PV en surbrillance au bout de la jauge. */
  function barPreview(wrap, hp, max, block, amount) {
    const pv = wrap && $('.preview', wrap);
    if (!pv) return;
    const lost = Math.max(0, Math.min(hp, amount - block));
    if (lost <= 0) {
      pv.style.width = '0';
      return;
    }
    pv.style.left = ((hp - lost) / max) * 100 + '%';
    pv.style.width = (lost / max) * 100 + '%';
  }

  /**
   * Scène : sur un grand écran (PC, tablette à l'horizontale), toute l'interface est agrandie
   * pour remplir la hauteur, et les écrans s'élargissent (classe « wide »).
   * Sur téléphone, échelle 1 : rien ne change. UI.S convertit les pixels d'écran en pixels de scène.
   */
  UI.S = 1;
  const sx = (v) => v / UI.S;
  const stageW = () => window.innerWidth / UI.S;
  const stageH = () => window.innerHeight / UI.S;
  function fitStage() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const desk = w >= 700 && h >= 520 && w > h * 0.9;
    const s = desk ? Math.min(2.4, Math.max(1, h / 800)) : 1;
    UI.S = s;
    const st = $('#stage');
    st.style.width = w / s + 'px';
    st.style.height = h / s + 'px';
    st.style.transform = s === 1 ? 'none' : `scale(${s})`;
    document.documentElement.classList.toggle('wide', w / s >= 900);
    document.documentElement.classList.toggle('desk', desk);
  }

  function setCardWidth() {
    const wide = document.documentElement.classList.contains('wide');
    const big = document.documentElement.classList.contains('big-text'); // grands textes : cartes plus grandes
    const w = Math.min(stageW(), wide ? 860 : 520);
    const cw = big
      ? Math.max(116, Math.min(wide ? 182 : 140, Math.floor(w * (wide ? 0.23 : 0.34))))
      : Math.max(92, Math.min(wide ? 152 : 120, Math.floor(w * (wide ? 0.2 : 0.29))));
    document.documentElement.style.setProperty('--cw', cw + 'px');
  }

  function barUpdate(wrap, hp, max, block) {
    if (!wrap) return;
    const pct = Math.max(0, (hp / max) * 100) + '%';
    $('.fill', wrap).style.width = pct;
    $('.lag', wrap).style.width = pct;
    $('.txt', wrap).textContent = `${hp} / ${max}`;
    wrap.classList.toggle('blk', block > 0);
    $('.bar', wrap).classList.toggle('has-block', block > 0);
    $('.block-badge', wrap).textContent = block;
  }
  function statusHTML(st) {
    return Object.keys(st)
      .filter((k) => st[k] > 0 && G.STATUS[k])
      .map((k) => {
        const s = G.STATUS[k];
        const val = ['rempart'].includes(k) ? '' : st[k];
        return `<div class="st ${s.good ? '' : 'bad'}" data-tip="st:${k}" data-n="${st[k]}" aria-label="${s.name} ${st[k]}">${icon(ST_ICON[k] || 'up')}${val}</div>`;
      })
      .join('');
  }

  function intentHTML(info) {
    const kinds = info.kinds;
    let html = '';
    if (kinds.includes('hidden')) html += icon('eye', 'i-curse') + '<span>?</span>';
    // coups inégaux (Fêlure ou Faiblesse consommées en route) : on les montre un à un, ou leur total
    const dmgTxt = info.even !== false ? `${info.dmg}${info.hits > 1 ? '×' + info.hits : ''}` : info.hits <= 3 ? info.dmgs.join('+') : `${info.total}`;
    if (kinds.includes('atk')) html += icon('sword', 'i-atk') + `<span>${dmgTxt}</span>`;
    if (kinds.includes('def')) html += icon('shield', 'i-def');
    if (kinds.includes('buff')) html += icon('up', 'i-buff');
    if (kinds.includes('debuff')) html += icon('crack', 'i-debuff');
    if (kinds.includes('curse')) html += icon('eye', 'i-curse');
    return html + `<span class="nm">${info.name}</span>`;
  }

  function renderCombat(fresh) {
    if (guide.on) {
      guideHideStale();
      setTimeout(guideTick, 650);
    }
    const c = C.combat;
    const el = $('#combat');
    R.run.hp = c.p.hp;
    refreshTopbar(el);
    const multi = c.alive().length > 1;
    const target = c.e;
    for (const e of c.enemies) {
      const f = $(foeSel(e.uid));
      if (!f) continue;
      f.classList.toggle('target', multi && e === target && e.hp > 0 && !c.over);
      const it = $('.intent', f);
      const info = c.intentInfo(e);
      if (info && !c.over) {
        it.innerHTML = intentHTML(info);
        it.className = 'intent' + (info.kinds.includes('atk') ? ' atk' : '');
        it.style.visibility = '';
        it.dataset.title = info.name;
        it.dataset.text = info.kinds.includes('hidden') ? T('La brume cache ce que prépare l’ennemi.') : intentText(e.intent, info);
        it.setAttribute('aria-label', L`Intention : ${info.name}. ${it.dataset.text}`);
      } else it.style.visibility = 'hidden';
      // ce que lit un lecteur d'écran sur l'ennemi : PV, Armure, effets et intention (audit 9.2)
      const sts = Object.keys(e.st).filter((k) => e.st[k] > 0 && G.STATUS[k]).map((k) => `${G.STATUS[k].name} ${e.st[k]}`);
      $('.window', f).setAttribute('aria-label', `${e.name}${multi && e === target ? T(' (cible)') : ''}. ${L`${e.hp} PV sur ${e.maxHp}`}${e.block ? ', ' + L`${e.block} Armure` : ''}${sts.length ? ', ' + sts.join(', ') : ''}.${info && !c.over ? ' ' + it.getAttribute('aria-label') : ''}`);
      barUpdate($('.e-bar', f), e.hp, e.maxHp, e.block);
      barPreview($('.e-bar', f), e.hp, e.maxHp, e.block, 0);
      $('.e-st', f).innerHTML = statusHTML(e.st);
    }
    barUpdate($('.p-bar', el), c.p.hp, c.p.maxHp, c.p.block);
    $('.p-bar', el).setAttribute('aria-label', `${L`${c.p.hp} PV sur ${c.p.maxHp}`}${c.p.block ? ', ' + L`${c.p.block} Armure` : ''}`);
    // dégâts que tu vas subir si tu finis ton tour maintenant
    barPreview($('.p-bar', el), c.p.hp, c.p.maxHp, 0, c.over ? 0 : c.incoming());
    $('.p-bar', el).dataset.incoming = c.over ? 0 : c.incoming();
    $('.p-st', el).innerHTML = statusHTML(c.p.st);
    const ink = $('.ink', el);
    // Encre dormante : les gouttes déposées dans la rosace (2 l'éveillent au tour suivant, 1 dans le combat guidé)
    const need = c.needOf();
    const drops = need ? `<span class="dormant" aria-hidden="true">${Array.from({ length: need }, (_, i) => `<i class="${i < c.dormant ? 'on' : ''}"></i>`).join('')}</span>` : '';
    ink.innerHTML = `${c.ink}<small>/${R.energyPerTurn()}</small>${drops}<span class="prism"><i class="pr-atk"></i><i class="pr-skl"></i><i class="pr-pow"></i></span>`;
    ink.classList.toggle('empty', c.ink === 0);
    const lit = ['atk', 'skl', 'pow'].filter((t) => c.prism.includes(t)).map((t) => ({ atk: T('Attaque'), skl: T('Technique'), pow: T('Pouvoir') })[t]);
    ink.setAttribute('aria-label', L`Encre : ${c.ink}/${R.energyPerTurn()}. Rosace : ${lit.length ? lit.join(', ') : T('aucune pastille')}${c.eclat ? T(', Éclat obtenu') : ''}.${need ? L` Encre dormante : ${c.dormant} sur ${need}.` : ''}`);
    $('.n-draw', el).textContent = c.pile.length;
    $('.n-disc', el).textContent = c.discard.length;
    // le libellé reprend le nombre affiché (second audit 9.3)
    $('.b-draw', el).setAttribute('aria-label', L`${c.pile.length} Pioche : les cartes que tu vas tirer`);
    $('.b-disc', el).setAttribute('aria-label', L`${c.discard.length} Défausse : les cartes déjà jouées`);
    renderHand(fresh);
    const anyPlayable = c.hand.some((k) => c.canPlay(k));
    $('.end-turn', el).classList.toggle('glow', !anyPlayable && !C.busy);
    $('.end-turn', el).disabled = C.busy || c.over;
    if (!S.selectedUid && !drag) $$('.dmg-chip', el).forEach((x) => x.parentNode.removeChild(x));
    const pr = $('.prism', el);
    if (pr) {
      ['atk', 'skl', 'pow'].forEach((t) => pr.classList.toggle('on-' + t, c.prism.includes(t)));
      pr.classList.toggle('eclat', c.eclat);
      pr.classList.toggle('awake', !!c.awake && !c.eclat);
    }
    const ub = $('.b-undo', el);
    if (ub) ub.hidden = !(C.undo && C.undo.turn === c.turn && !C.busy && !c.over);
  }

  /** Annule la dernière carte jouée (une fois par tour) : on revient à la photo prise juste avant. */
  function undoCard() {
    const u = C.undo;
    const c = C.combat;
    if (!u || C.busy || !c || c.over || u.turn !== c.turn) return;
    const run = R.run;
    run.gold = u.gold;
    run.stats.cards = u.cards;
    C.undo = null;
    C.undoneTurn = c.turn;
    if (C.log) C.log.length = Math.min(C.log.length, u.logLen || 0);
    run.hp = u.snap.p.hp;
    startCombat(null, C.type, C.mod, { snap: u.snap, phase: 'player', undone: true });
  }

  function intentText(m, info) {
    const parts = [];
    if (m.dmg) parts.push(info.even !== false ? L`Attaque : ${info.dmg} dégâts${info.hits > 1 ? ` × ${info.hits}` : ''}.` : L`Attaque : ${info.dmgs.join(' + ')} dégâts.`);
    if (m.block) parts.push(L`Se protège (${m.block} Armure).`);
    if (m.buff) parts.push(T('Se renforce : ') + Object.keys(m.buff).map((k) => `${G.STATUS[k].name} +${m.buff[k]}`).join(', ') + '.');
    if (m.debuff) parts.push(T('T’affaiblit : ') + Object.keys(m.debuff).map((k) => `${G.STATUS[k].name} ${m.debuff[k]}`).join(', ') + '.');
    if (m.copy) parts.push(T('Recopie la dernière attaque que tu as jouée, à moitié de sa force.'));
    if (m.curse) parts.push(L`Ajoute ${m.n || 1} « ${G.CARDS[m.curse].name} » à ta ${m.curseTo === 'pile' ? T('pioche') : T('défausse')}.`);
    return parts.join(' ');
  }

  /**
   * Valeur clé d'une carte (dégâts, armure) : la main se chevauche, seul le bord gauche de chaque carte se voit,
   * donc on y porte l'essentiel — « épée 7 », « bouclier 5 » — au lieu d'un texte coupé.
   */
  function keyHTML(card, c) {
    const v = G.cardVals(card);
    const t = G.cardTextOf(card);
    const times = /deux fois/.test(t) ? 2 : +((/(\d+) fois/.exec(t) || [])[1] || 1);
    let h = '';
    if (v.d > 0) {
      const d = c.previewDamage(v.d);
      h += `<span class="k-atk${d > v.d ? ' buffed' : d < v.d ? ' nerfed' : ''}">${icon('sword')}${d}${times > 1 ? `<i>×${times}</i>` : ''}</span>`;
    }
    if (v.b > 0) h += `<span class="k-blk">${icon('shield')}${v.b}</span>`;
    return h;
  }

  // ---- main en éventail
  const handEls = new Map();
  function renderHand(fresh) {
    const c = C.combat;
    const hand = $('#combat .hand');
    if (!hand) return;
    const keep = new Set(c.hand.map((k) => k.uid));
    if (S.selectedUid && !keep.has(S.selectedUid)) S.selectedUid = null;
    for (const [uid, el] of handEls) {
      if (!keep.has(uid)) {
        el.remove();
        handEls.delete(uid);
      }
    }
    let delay = 0;
    c.hand.forEach((card) => {
      let el = handEls.get(card.uid);
      if (!el) {
        el = cardEl(card, c);
        el.classList.add('drawn');
        el.style.animationDelay = delay + 'ms';
        delay += 70;
        bindDrag(el, card);
        hand.appendChild(el);
        handEls.set(card.uid, el);
        setTimeout(() => el.classList.remove('drawn'), 600 + delay);
      } else {
        $('.c-text span', el).innerHTML = cardText(card, c);
      }
      el.classList.toggle('unplayable', !c.canPlay(card));
      let key = $('.c-key', el);
      if (!key) {
        key = document.createElement('div');
        key.className = 'c-key';
        el.appendChild(key);
      }
      const kh = keyHTML(card, c);
      if (key.innerHTML !== kh) key.innerHTML = kh;
      // la valeur clé affichée sur la carte fait aussi partie de son libellé (second audit 9.3)
      S.cardAria(el, card, c, [...key.children].map((x) => x.textContent.trim()).filter(Boolean).join(' '));
      const cost = $('.c-cost', el);
      if (cost) cost.classList.toggle('dim', G.cardCost(card) > c.ink);
    });
    layoutHand();
    void fresh;
  }

  /** Carte choisie : redressée et agrandie (texte ≥ 13 px), sans sortir de l'écran. */
  function raisedPose(el) {
    const cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw')) || 110;
    const k = 1.15; // assez grande pour se lire, assez basse pour ne pas recouvrir la zone du joueur
    const lim = Math.max(0, stageW() / 2 - (cw * k) / 2 - 6);
    const x = Math.max(-lim, Math.min(lim, parseBaseX(el)));
    return `translateX(calc(-50% + ${x}px)) translateY(2px) scale(${k})${el.dataset.tilt || ''}`;
  }

  /** Effet holographique : reflet irisé et légère inclinaison qui suivent le doigt (ou la souris) sur la carte. */
  function holoAt(el, e, tilt) {
    if (UI.settings.reduce) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    if (!el.querySelector('.c-holo')) {
      const h = document.createElement('div');
      h.className = 'c-holo';
      el.appendChild(h);
    }
    el.style.setProperty('--hx', (fx * 100).toFixed(1) + '%');
    el.style.setProperty('--hy', (fy * 100).toFixed(1) + '%');
    el.classList.add('holo');
    if (tilt) {
      el.dataset.tilt = ` perspective(520px) rotateX(${((0.5 - fy) * 16).toFixed(1)}deg) rotateY(${((fx - 0.5) * 18).toFixed(1)}deg)`;
      el.style.transform = raisedPose(el);
    }
  }
  function holoOff(el) {
    el.classList.remove('holo');
    delete el.dataset.tilt;
  }

  function layoutHand() {
    const c = C.combat;
    const hand = $('#combat .hand');
    if (!hand) return;
    const n = c.hand.length;
    const cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw')) || 110;
    // grand écran (scène d'au moins 1000 px) : la main s'étale sur toute la largeur, cartes côte à côte,
    // à peine inclinées ; elles ne se chevauchent que si elles ne tiennent plus (audit 2.3)
    const roomy = stageW() >= 1000;
    // les cartes des bouts sont inclinées autour de leur bas : leur sommet déborde vers l'extérieur,
    // on réserve de chaque côté la place de ce débord pour que tout reste dans l'écran
    const step = n > 1 ? (roomy ? Math.min(2, 8 / n) : Math.min(5, 22 / n)) : 0;
    const first = handEls.get(c.hand[0] && c.hand[0].uid);
    const ch = (first && first.offsetHeight) || cw * 1.5;
    const lean = Math.sin((((n - 1) / 2) * step * Math.PI) / 180) * ch;
    const room = roomy ? Math.min(stageW() - 48, 1500) : hand.clientWidth || Math.min(window.innerWidth, 520);
    const width = room - 2 * (lean + 6);
    // éventail : toutes les cartes tiennent sur l'écran, elles se chevauchent si la main est grande
    const spacing = n > 1 ? Math.min(roomy ? cw + 12 : cw * 0.82, (width - cw) / (n - 1)) : 0;
    const drop = roomy ? 1 : 2.2;
    c.hand.forEach((card, i) => {
      const el = handEls.get(card.uid);
      if (!el || el.classList.contains('dragging') || el.classList.contains('fly')) return;
      const off = i - (n - 1) / 2;
      const x = off * spacing;
      const rot = off * step;
      const y = Math.abs(off) ** 1.8 * drop;
      el.dataset.base = `translateX(calc(-50% + ${x}px)) translateY(${y}px) rotate(${rot}deg)`;
      if (card.uid !== S.selectedUid && !(el.matches(':hover') && !S.selectedUid && el.classList.contains('holo'))) holoOff(el);
      el.style.transform = card.uid === S.selectedUid ? raisedPose(el) : el.dataset.base;
      if (card.uid === S.selectedUid) {
        el.style.zIndex = 60;
        return;
      }
      el.style.zIndex = 10 + i;
    });
  }

  // ---- gestes sur les cartes
  // toucher = sélectionner (aperçu), toucher à nouveau = jouer, glisser vers le haut = jouer,
  // appui long = lire en grand. Le suivi du doigt se fait sur la fenêtre, sans capture de
  // pointeur (la capture peut rester bloquée sur iOS, surtout dans une page intégrée).
  let drag = null;
  let lastPointer = '';
  S.selectedUid = null;
  const LONG_PRESS = 450;

  function bindDrag(el, card) {
    // à la souris : la carte se redresse et s'agrandit au survol (lisible sans cliquer)
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || drag || C.busy || C.combat.over || S.selectedUid) return;
      el.style.transform = raisedPose(el);
      el.style.zIndex = 60;
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || drag || C.busy || C.combat.over || el.classList.contains('fly')) return;
      if (S.selectedUid && S.selectedUid !== card.uid) return;
      holoAt(el, e, true);
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || drag || S.selectedUid === card.uid || el.classList.contains('dragging') || el.classList.contains('fly')) return;
      holoOff(el);
      if (el.dataset.base) el.style.transform = el.dataset.base;
      const i = C.combat.hand.findIndex((k) => k.uid === card.uid);
      el.style.zIndex = 10 + Math.max(0, i);
    });
    // à la souris, le clic droit lit la carte en grand (l'appui long reste possible)
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (lastPointer !== 'mouse' || C.busy || C.combat.over) return;
      cancelDrag();
      openCardView(card);
    });
    el.addEventListener('pointerdown', (e) => {
      if (C.busy || C.combat.over) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (drag) cancelDrag();
      e.preventDefault();
      // la carte choisie auparavant redescend dès qu'on en touche une autre
      if (S.selectedUid && S.selectedUid !== card.uid) {
        S.selectedUid = null;
        handEls.forEach((x) => x.classList.toggle('selected', false));
        clearPlayPreview();
        layoutHand();
      }
      drag = { el, card, id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false, ready: false, long: false };
      drag.timer = setTimeout(() => {
        if (drag && drag.el === el && !drag.moved) {
          drag.long = true;
          const c = card;
          cancelDrag();
          openCardView(c);
        }
      }, LONG_PRESS);
      el.classList.add('dragging');
      el.style.transform = raisedPose(el);
      el.style.zIndex = 60;
      showPlayPreview(card);
    });
  }

  function onDragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { el, card } = drag;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (Math.hypot(dx, dy) > 10 && !drag.moved) {
      drag.moved = true;
    }
    holoAt(el, e, !drag.moved);
    if (!drag.moved) return;
    const playable = C.combat.canPlay(card);
    // visée : la carte glissée au-dessus d'un ennemi le prend pour cible
    const aim = playable ? foeAt(e.clientX, e.clientY) : null;
    if (aim !== drag.aim) {
      drag.aim = aim;
      $$('#combat .foe').forEach((f) => f.classList.toggle('aim', f.dataset.uid === aim));
      if (aim && C.combat.enemies.length > 1) {
        C.combat.setTarget(aim);
        showPlayPreview(card);
      }
    }
    drag.ready = playable && (!!aim || dy < -Math.min(100, window.innerHeight * 0.11));
    el.classList.toggle('ready', drag.ready);
    const hint = $('#combat .drop-hint');
    const aimed = aim && C.combat.enemies.length > 1 ? C.combat.enemies.find((x) => x.uid === aim) : null;
    hint.textContent = aimed ? T('Relâche pour viser : ') + aimed.name : T('Relâche pour jouer');
    hint.classList.toggle('show', playable);
    if (playable) placeHint(hint);
    el.style.transform = `translateX(calc(-50% + ${sx(dx) + parseBaseX(el)}px)) translateY(${sx(dy) - 30}px) rotate(${Math.max(-6, Math.min(6, sx(dx) * 0.04))}deg) scale(1.12)`;
  }
  /** L'invite de jeu se pose juste au-dessus des barres de vie des ennemis : elle ne cache ni leurs PV ni les tiens. */
  function placeHint(hint) {
    const parent = hint.offsetParent;
    const bars = [...document.querySelectorAll('#combat .foes .e-bar')].map((b) => b.getBoundingClientRect()).filter((r) => r.height > 0);
    if (!parent || !bars.length) return;
    const y = (Math.min(...bars.map((r) => r.top)) - parent.getBoundingClientRect().top) / UI.S - hint.offsetHeight - 6;
    hint.style.top = Math.max(8, Math.round(y)) + 'px';
  }
  /** Ennemi vivant sous le point (x, y), avec une marge généreuse pour le doigt. */
  function foeAt(x, y) {
    const c = C.combat;
    if (!c) return null;
    for (const f of $$('#combat .foe')) {
      const en = c.enemies.find((q) => q.uid === f.dataset.uid);
      if (!en || en.hp <= 0) continue;
      const r = $('.window', f).getBoundingClientRect();
      if (x >= r.left - 14 && x <= r.right + 14 && y >= r.top - 30 && y <= r.bottom + 40) return f.dataset.uid;
    }
    return null;
  }

  function onDragEnd(e) {
    if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    const d = drag;
    clearTimeout(d.timer);
    drag = null;
    d.el.classList.toggle('dragging', false);
    d.el.classList.toggle('ready', false);
    $$('#combat .foe.aim').forEach((f) => f.classList.toggle('aim', false));
    const hint = $('#combat .drop-hint');
    if (hint) hint.classList.toggle('show', false);
    if (d.aim) C.combat.setTarget(d.aim);
    if (d.long || (e && e.type === 'pointercancel')) {
      deselect();
      return;
    }
    if (!d.moved) {
      // simple toucher
      if (S.selectedUid === d.card.uid) return tryPlay(d.card, d.el);
      return select(d.card, d.el);
    }
    if (d.ready) {
      S.selectedUid = null;
      return playCard(d.card, d.el);
    }
    if (e && e.clientY - d.y0 < -60 && !C.combat.canPlay(d.card)) noInk(d.card);
    deselect();
  }

  function cancelDrag() {
    if (!drag) return;
    clearTimeout(drag.timer);
    drag.el.classList.toggle('dragging', false);
    drag.el.classList.toggle('ready', false);
    drag = null;
    const hint = $('#combat .drop-hint');
    if (hint) hint.classList.toggle('show', false);
    deselect();
  }

  function select(card, el) {
    if (S.selectedUid !== card.uid && G.Audio) G.Audio.sfx('select');
    S.selectedUid = card.uid;
    handEls.forEach((x) => x.classList.toggle('selected', x === el));
    layoutHand(); // replace toutes les cartes : seule celle-ci reste levée
    showPlayPreview(card);
    const hint = $('#combat .drop-hint');
    if (hint) {
      hint.textContent = C.combat.canPlay(card) ? T('Touche encore pour jouer') : G.cardCost(card) < 0 ? T('Carte injouable') : T('Pas assez d’Encre');
      hint.classList.add('show');
      placeHint(hint);
    }
  }

  function deselect() {
    S.selectedUid = null;
    handEls.forEach((x) => x.classList.toggle('selected', false));
    const hint = $('#combat .drop-hint');
    if (hint) {
      hint.classList.toggle('show', false);
      hint.textContent = T('Relâche pour jouer');
    }
    clearPlayPreview();
    layoutHand();
  }

  function tryPlay(card, el) {
    if (!C.combat.canPlay(card)) {
      noInk(card);
      return deselect();
    }
    S.selectedUid = null;
    const hint = $('#combat .drop-hint');
    if (hint) hint.classList.toggle('show', false);
    playCard(card, el);
  }

  function noInk(card) {
    UI.toast(G.cardCost(card) < 0 ? T('Cette carte est injouable.') : T('Pas assez d’Encre.'));
    if (G.Audio) G.Audio.sfx('error');
    const ink = $('#combat .ink');
    if (ink) {
      ink.classList.toggle('flash', false);
      void ink.offsetWidth;
      ink.classList.add('flash');
    }
  }

  window.addEventListener('pointermove', onDragMove, { passive: true });
  window.addEventListener('pointerup', onDragEnd);
  window.addEventListener('pointercancel', onDragEnd);
  window.addEventListener('blur', cancelDrag);
  document.addEventListener('visibilitychange', cancelDrag);
  // toucher hors de la main : annule la sélection ; un autre doigt annule un geste resté coincé
  document.addEventListener(
    'pointerdown',
    (e) => {
      lastPointer = e.pointerType;
      if (drag && e.pointerId !== drag.id) cancelDrag();
      if (S.selectedUid && S.current === 'combat' && !e.target.closest('.hand .card') && !e.target.closest('.potion, #tip')) deselect();
    },
    true
  );
  // aperçu de l'effet d'une carte sur les jauges pendant qu'on la tient
  function showPlayPreview(card) {
    const c = C.combat;
    if (!c.canPlay(card)) return;
    const sim = c.simulate(card);
    const el = $('#combat');
    // chaque ennemi : PV qu'il va perdre, et coup fatal
    for (const after of sim.enemies) {
      const e = c.enemies.find((x) => x.uid === after.uid);
      const f = $(foeSel(after.uid));
      if (!e || !f || e.hp <= 0) continue;
      const eb = $('.e-bar', f);
      barPreview(eb, e.hp, e.maxHp, 0, e.hp - after.hp);
      eb.classList.toggle('previewing', e.hp + e.block > after.hp + after.block);
      eb.classList.toggle('lethal', after.hp <= 0);
      // chiffre net : PV perdus (et Armure absorbée), ou coup fatal
      let chip = $('.dmg-chip', f);
      const lost = e.hp - Math.max(0, after.hp);
      const soaked = e.block - after.block;
      if (lost > 0 || soaked > 0) {
        if (!chip) {
          chip = document.createElement('div');
          chip.className = 'dmg-chip';
          f.appendChild(chip);
        }
        chip.classList.toggle('lethal', after.hp <= 0);
        chip.innerHTML = after.hp <= 0 ? T('Coup fatal') : lost > 0 ? L`−${lost} PV${soaked > 0 ? `<small>${L`${soaked} absorbés`}</small>` : ''}` : `<small>${L`${soaked} absorbés`}</small>`;
      } else if (chip) chip.parentNode.removeChild(chip);
    }
    // armure gagnée : la menace annoncée diminue
    const pb = $('.p-bar', el);
    barPreview(pb, c.p.hp, c.p.maxHp, sim.pBlock, c.hidden ? 0 : c.incomingRaw());
    if (sim.pBlock > c.p.block) {
      pb.classList.add('blk', 'gain');
      $('.block-badge', pb).textContent = sim.pBlock;
    }
  }
  function clearPlayPreview() {
    const el = $('#combat');
    if (!el || !C.combat) return;
    $$('.dmg-chip', el).forEach((x) => x.parentNode.removeChild(x));
    $$('.e-bar', el).forEach((eb) => {
      eb.classList.toggle('previewing', false);
      eb.classList.toggle('lethal', false);
    });
    $('.p-bar', el).classList.toggle('gain', false);
    renderCombat();
  }

  function parseBaseX(el) {
    const m = /calc\(-50% \+ (-?[\d.]+)px\)/.exec(el.dataset.base || '');
    return m ? parseFloat(m[1]) : 0;
  }

  async function playCard(card, el) {
    const c = C.combat;
    C.busy = true;
    const def = G.CARDS[card.id];
    const win = ($(foeSel(c.e.uid) + ' .window') || $('#combat .window')).getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const tx = sx(win.left + win.width / 2 - (r.left + r.width / 2));
    const ty = sx(win.top + win.height * 0.55 - (r.top + r.height / 2));
    // la carte s'envole vers sa cible et se dissout en lumière (animation légère : transform + opacité)
    const toEnemy = def.type === 'atk';
    if (G.Audio) G.Audio.sfx(def.type === 'atk' || def.type === 'skl' || def.type === 'pow' ? def.type : 'skl');
    el.classList.add('fly', 'played');
    const cur = el.style.transform;
    el.style.transform = toEnemy
      ? `${cur} translate(${tx * 0.8}px, ${ty * 0.8}px) scale(0.55) rotate(8deg)`
      : `${cur} translate(${tx * 0.25}px, ${ty * 0.35}px) scale(0.9)`;
    el.style.opacity = '0';
    handEls.delete(card.uid);
    await wait(TM(170));
    const r2 = el.getBoundingClientRect();
    el.remove();
    $$('.dmg-chip').forEach((x) => x.parentNode.removeChild(x));
    C.fxDelay = 0;
    // photo juste avant la carte : permet de l’annuler (une seule fois par tour, pas après une fiole)
    C.undo = C.undoneTurn === c.turn ? null : { snap: c.snapshot(), turn: c.turn, gold: R.run.gold, cards: R.run.stats.cards, logLen: (C.log || []).length };
    logPush(L`Tu joues ${G.cardName(card)}`, 'play');
    c.rolled = false;
    c.play(card);
    // la pioche a été mélangée (ou un monstre a surgi) : on ne propose pas d'annuler, le hasard serait retiré
    if (c.rolled && C.undo) {
      C.undo = null;
      UI.toast(T('La pioche a été mélangée : plus d’annulation possible.'));
    }
    const col = def.type === 'atk' ? '255,214,170' : def.type === 'skl' ? '170,205,255' : '245,220,150';
    G.FX.burst(r2.left + r2.width / 2, r2.top + r2.height / 2, col, def.type === 'pow' ? 26 : 12);
    renderCombat();
    if (c.over) return handleOver();
    C.busy = false;
    renderCombat();
    saveCombat('player');
    if (c.eclatPending) setTimeout(eclatPrompt, 450);
    else autoEndCheck();
  }

  /** Fin de tour automatique : après une carte jouée, s'il ne reste aucune carte jouable (plus d'encre), on termine le tour. */
  function autoEndCheck() {
    const c = C.combat;
    if (!c || c.over || C.busy || c.eclatPending || guide.on || UI.settings.autoEnd === false) return;
    if (c.hand.some((k) => c.canPlay(k))) return;
    const turn = c.turn;
    const tok = (C.autoTok = (C.autoTok || 0) + 1);
    setTimeout(() => {
      const d = C.combat;
      if (tok !== C.autoTok || d !== c || d.turn !== turn || d.over || C.busy || d.eclatPending || guide.on || UI.settings.autoEnd === false) return;
      if (!$('#combat') || d.hand.some((k) => d.canPlay(k))) return;
      UI.toast(T('Plus de carte jouable : fin du tour'));
      endTurn();
    }, TM(900));
  }

  /** Éclat : le joueur choisit entre +1 Encre et +4 Armure (le jeu attend sa réponse). */
  function eclatPrompt() {
    const c = C.combat;
    const root = $('#combat');
    if (!c || !root || !c.eclatPending || c.over || $('.eclat-pick', root)) return;
    C.busy = true;
    const box = document.createElement('div');
    box.className = 'eclat-pick';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', T('Éclat'));
    box.innerHTML =
      `<div class="ep-t">${L`Éclat !`}</div><div class="ep-d">${L`Attaque, Technique et Pouvoir dans le même tour. Choisis ta récompense.`}</div>` +
      `<div class="ep-row"><button class="btn gold" data-k="ink">${L`+1 Encre`}</button><button class="btn" data-k="block">${L`+4 Armure`}</button></div>`;
    root.appendChild(box);
    const pick = (k) => {
      if (!c.eclatPending) return;
      c.resolveEclat(k);
      box.parentNode && box.parentNode.removeChild(box);
      C.busy = false;
      renderCombat();
      saveCombat('player');
      autoEndCheck();
    };
    $$('button', box).forEach((b) => (b.onclick = () => pick(b.dataset.k)));
    S.eclatPick = pick;
  }

  async function endTurn() {
    const c = C.combat;
    if (C.busy || c.over) return;
    C.busy = true;
    C.undo = null;
    if (G.Audio) G.Audio.sfx('endTurn');
    renderCombat();
    // la main glisse vers la défausse
    const disc = $('#combat .b-disc').getBoundingClientRect();
    for (const [uid, el] of handEls) {
      const r = el.getBoundingClientRect();
      el.classList.add('fly');
      el.style.transform = `${el.dataset.base} translate(${sx(disc.left - r.left)}px, ${sx(disc.top - r.top)}px) scale(0.3)`;
      el.style.opacity = '0';
      void uid;
    }
    C.fxDelay = 0;
    c.endTurn();
    saveCombat('ended');
    await wait(TM(240));
    handEls.forEach((el) => el.remove());
    handEls.clear();
    renderCombat();
    if (c.over) return handleOver();
    await wait(TM(150));
    // les ennemis qui attaquent prennent leur élan
    let hits = 0;
    for (const en of c.alive()) {
      if (!en.intent || !en.intent.dmg) continue;
      hits += en.intent.hits || 1;
      const w = $(foeSel(en.uid) + ' .window');
      if (w) {
        w.classList.toggle('lunge', false);
        void w.offsetWidth;
        w.classList.add('lunge');
      }
    }
    if (hits) {
      if (G.Audio) G.Audio.sfx('lunge');
      await wait(TM(180));
    }
    C.fxDelay = 0;
    C.fxStops = 0;
    c.enemyTurn();
    saveCombat('enemy');
    renderCombat();
    await wait(TM(380 + hits * 130 + (c.enemies.length - 1) * 120) + C.fxStops);
    if (c.over) return handleOver();
    C.fxDelay = 0;
    c.startTurn();
    if (c.over) {
      renderCombat();
      return handleOver();
    }
    saveCombat('player');
    C.busy = false;
    renderCombat(true);
  }

  async function handleOver() {
    const c = C.combat;
    C.busy = true;
    renderCombat();
    if (c.won) {
      if (G.Audio) {
        G.Audio.theme(null);
        G.Audio.sfx('victory', { delay: TM(250) });
      }
      await wait(TM(200));
      // les vitraux encore debout se brisent (normalement déjà fait à chaque mort)
      c.enemies.forEach((en) => shatterFoe(en.uid));
      await wait(TM(1000));
      S.onCombatWon();
    } else {
      if (G.Audio) {
        G.Audio.theme(null);
        G.Audio.sfx('defeat');
      }
      document.body.classList.add('shake');
      await wait(1400);
      document.body.classList.remove('shake');
      const killer = c.alive()[0];
      // le gardien caché n'efface pas une victoire déjà acquise
      if (R.run && R.run.secret) S.endRun(true, null);
      else S.endRun(false, killer ? killer.id : null);
    }
  }

  /** Le vitrail d'un ennemi tombé se brise : le seul vrai bris de verre du jeu. */
  function shatterFoe(uid) {
    const f = $(foeSel(uid));
    if (!f || f.dataset.shattered) return;
    f.dataset.shattered = '1';
    const win = $('.window', f);
    const img = $('img.portrait', win);
    const rect = win.getBoundingClientRect();
    if (rect.width) G.FX.shatter(img, { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, { power: 1.1, count: C.combat.enemies.length > 1 ? 7 : 9 });
    f.classList.add('dead');
    setTimeout(() => {
      f.classList.add('gone');
      recenterFoes();
    }, TM(450));
  }
  /** Les ennemis restants reprennent la place libérée (2 ou 1 colonne). */
  function recenterFoes() {
    const box = $('#combat .foes');
    if (!box) return;
    const left = $$('.foe:not(.gone)', box).length;
    if (left) box.className = 'foes n' + left;
  }

  // ---- réactions aux événements du moteur
  function center(sel) {
    const el = $(sel);
    if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function floatText(text, x, y, cls, delay) {
    setTimeout(() => {
      const f = document.createElement('div');
      f.className = 'float ' + (cls || '');
      f.textContent = text;
      f.style.left = sx(x) + (Math.random() - 0.5) * 30 + 'px';
      f.style.top = sx(y) + (Math.random() - 0.5) * 16 + 'px';
      $('#stage').appendChild(f);
      setTimeout(() => f.remove(), 1050);
    }, delay || 0);
  }
  function banner(text) {
    const b = $('#combat .move-banner');
    if (!b) return;
    b.textContent = text;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }
  // ---- journal du combat : une ligne par fait marquant, regroupées par tour
  const LOG_MAX = 400;
  function logPush(text, kind) {
    if (!C.log) C.log = [];
    C.log.push({ turn: Math.max(1, C.combat ? C.combat.turn : 1), text, kind: kind || '' });
    if (C.log.length > LOG_MAX) C.log.splice(0, C.log.length - LOG_MAX);
  }
  function logEvent(ev) {
    const c = C.combat;
    const foe = (uid) => {
      const e = c && c.enemies.find((x) => x.uid === uid);
      return e ? e.name : T('L’ennemi');
    };
    switch (ev.t) {
      case 'enemyMove': {
        const m = ev.move || {};
        const dmg = m.dmg ? ` (${m.dmg}${m.hits > 1 ? ' × ' + m.hits : ''})` : '';
        logPush(`${foe(ev.uid)} : ${m.name || 'agit'}${dmg}`, 'foe');
        break;
      }
      case 'hit':
        if (ev.who === 'p') {
          if (ev.dmg > 0) logPush(L`Tu perds ${ev.dmg} PV${ev.kind === 'burn' ? T(' (brûlure)') : ''}`, 'bad');
          else if (ev.blocked > 0) logPush(T('Ton armure bloque le coup'), 'good');
        } else if (ev.dmg > 0) logPush(L`${foe(ev.uid)} perd ${ev.dmg} PV${ev.kind === 'burn' ? T(' (brûlure)') : ''}`, 'good');
        else if (ev.blocked > 0) logPush(L`${foe(ev.uid)} bloque le coup`, '');
        break;
      case 'block':
        if (ev.n > 0) logPush(ev.who === 'p' ? L`Tu gagnes ${ev.n} Armure` : L`${foe(ev.uid)} gagne ${ev.n} Armure`, '');
        break;
      case 'status': {
        const s = G.STATUS[ev.st];
        if (!s || !ev.n) break;
        const amount = ev.st === 'rempart' ? '' : ` ${ev.n > 0 ? '+' : ''}${ev.n}`;
        logPush(`${s.name}${amount} ${ev.who === 'p' ? T('sur toi') : L`sur ${foe(ev.uid)}`}`, s.good === (ev.who === 'p') ? 'good' : 'bad');
        break;
      }
      case 'heal':
        if (ev.n > 0) logPush(L`Tu soignes ${ev.n} PV`, 'good');
        break;
      case 'curse':
        logPush(L`Une malédiction glisse dans ${ev.to === 'hand' ? T('ta main') : ev.to === 'draw' ? T('ta pioche') : T('ta défausse')}`, 'bad');
        break;
      case 'steal':
        logPush(L`${ev.n} or volé`, 'bad');
        break;
      case 'phase':
        logPush(L`${foe(ev.uid)} change de forme`, 'foe');
        break;
      case 'enemyDeath':
        logPush(L`${foe(ev.uid)} est brisé`, 'good');
        break;
      case 'potion':
        if (G.POTIONS[ev.id]) logPush(L`Tu bois : ${G.POTIONS[ev.id].name}`, '');
        break;
      case 'relic':
        if (G.RELICS[ev.id]) logPush(`${G.RELICS[ev.id].name} agit`, '');
        break;
      case 'reshuffle':
        logPush(T('Ta défausse est mélangée dans la pioche'), '');
        break;
      case 'eclat':
        logPush(T('Éclat : trois couleurs réunies'), 'good');
        break;
      case 'awake':
        logPush(T('La rosace s’éveille : sa pastille Pouvoir est déjà allumée'), 'good');
        break;
      case 'dormant':
        logPush(L`${ev.n} Encre dormante déposée dans la rosace (${ev.total}/${C.combat ? C.combat.needOf() : 2})`, '');
        break;
    }
  }
  /** Fenêtre du journal : les derniers tours, le plus récent en premier. */
  function openLog(back) {
    const ov = $('#menu');
    const rows = C.log || [];
    const turns = [...new Set(rows.map((r) => r.turn))].reverse().slice(0, 6);
    ov.classList.add('sheet-ov');
    ov.innerHTML =
      `<div class="sheet" role="dialog" aria-label="${L`Journal du combat`}"><div class="handle"></div>` +
      `<div class="sheet-head"><h2>${L`Journal`}</h2><span>${L`derniers tours`}</span></div>` +
      `<div class="gl-scroll" tabindex="0">` +
      (turns.length
        ? turns
            .map(
              (t) =>
                `<div class="look-row"><div class="lab">${L`Tour ${t}`}</div>${rows
                  .filter((r) => r.turn === t)
                  .map((r) => `<div class="gl-row news-row log-${r.kind}"><span>${esc(r.text)}</span></div>`)
                  .join('')}</div>`
            )
            .join('')
        : `<p class="foot">${L`Rien à signaler pour l’instant.`}</p>`) +
      `</div>` +
      `<button class="btn gold" id="lg-ok">${L`Fermer`}</button></div>`;
    ov.classList.add('show');
    const done = () => {
      ov.classList.toggle('show', false);
      if (back) back();
    };
    $('#lg-ok').onclick = done;
    ov.onclick = (e) => {
      if (e.target === ov) done();
    };
  }

  /** Bruitages des événements du moteur, calés sur les effets visuels. */
  function soundEvent(ev, delay) {
    const A = G.Audio;
    if (!A) return;
    const at = { delay: Math.max(0, delay) };
    switch (ev.t) {
      case 'hit':
        if (ev.kind === 'burn') {
          if (ev.dmg > 0) A.sfx('burn', at);
        } else if (ev.who === 'e') {
          if (ev.dmg > 0) A.sfx(ev.kind === 'thorns' ? 'thorns' : 'hit', { delay: at.delay, tier: ev.dmg >= 15 ? 2 : ev.dmg >= 7 ? 1 : 0 });
          else if (ev.blocked > 0) A.sfx('blocked', at);
        } else if (ev.dmg > 0) A.sfx('hurt', { delay: at.delay, big: ev.dmg >= 10 });
        else if (ev.blocked > 0) A.sfx('blocked', at);
        break;
      case 'block':
        if (ev.n > 0) A.sfx('armor', { delay: at.delay, foe: ev.who !== 'p' });
        break;
      case 'crack':
        A.sfx('crack', at);
        break;
      case 'status': {
        const s = G.STATUS[ev.st];
        if (!s || !(ev.n > 0)) break;
        if (ev.st === 'fel') A.sfx('crack', at);
        else if (ev.st === 'brulure') A.sfx('burn', at);
        else if (s.good === (ev.who === 'p')) A.sfx('buff', at);
        else A.sfx('weak', at);
        break;
      }
      case 'enemyDeath': {
        const e = C.combat && C.combat.enemies.find((x) => x.uid === ev.uid);
        A.sfx('shatter', { delay: at.delay + 120, big: !!(e && (e.def.boss || e.def.elite)) });
        break;
      }
      case 'split':
        A.sfx('shatter', { delay: at.delay + 150, big: true });
        break;
      case 'reform':
        A.sfx('glassSet', { delay: at.delay + 150 });
        break;
      case 'phase':
        A.sfx('phase', at);
        break;
      case 'eclat':
        A.sfx('eclat', at);
        break;
      case 'awake':
        A.sfx('awake', { delay: at.delay + 250 });
        break;
      case 'dormant':
        A.sfx('ink');
        break;
      case 'heal':
        if (ev.n > 0) A.sfx('heal', at);
        break;
      case 'potion':
        A.sfx('potion');
        break;
      case 'relic':
        A.sfx('relic', at);
        break;
      case 'curse':
        A.sfx('curse', at);
        break;
      case 'steal':
        A.sfx('steal', at);
        break;
      case 'opened':
        A.sfx('gold', { delay: 600, n: 3 });
        break;
      case 'reshuffle':
        A.sfx('shuffle', at);
        break;
      case 'draw':
        A.draw();
        break;
      case 'ink':
        A.sfx('ink', at);
        break;
      case 'pay':
        A.sfx('pay', at);
        break;
      case 'echo':
        A.sfx('echo', at);
        break;
      default:
        break;
    }
  }

  /**
   * Retours d'un coup selon son importance (audit 3.3), calés au même endroit : léger (moins de 7 dégâts),
   * moyen (7 à 14), lourd (15 et plus). Secousse : amplitude et durée dans style.css (.window.hit-0/1/2,
   * .shake-s / .shake / .shake-l) ; son : palier du bruit de coup (audio.js) ; vibration : haptic(palier).
   * Pause d'impact : l'image se fige un instant sur les coups lourds, les coups fatals et les gros coups reçus ;
   * les effets suivants attendent d'autant. Rien de tout cela avec « Animations réduites ».
   */
  const hitTier = (dmg) => (dmg >= 15 ? 2 : dmg >= 7 ? 1 : 0);
  const IMPACT_STOP = { heavy: 70, kill: 90, hurt: 60 };
  function impactStop(ev, tier, fatal) {
    if (UI.settings.reduce || !(ev.dmg > 0)) return 0;
    if (ev.who === 'e') return fatal ? IMPACT_STOP.kill : tier === 2 ? IMPACT_STOP.heavy : 0;
    return tier === 2 ? IMPACT_STOP.hurt : 0;
  }

  function onEvent(ev) {
    logEvent(ev);
    const d = (C.fxDelay = (C.fxDelay || 0) + (ev.t === 'hit' ? 130 : 40));
    const delay = d - 130;
    soundEvent(ev, delay);
    // position de l'ennemi concerné (ou de la cible)
    const euid = ev.uid || (C.combat && C.combat.e.uid);
    const pe = center(foeSel(euid) + ' .window');
    const pp = center('#combat .p-bar');
    switch (ev.t) {
      case 'enemyDeath':
        setTimeout(() => shatterFoe(ev.uid), Math.max(0, delay) + 120);
        break;
      // une charge de Fêlure ou de Faiblesse part avec le coup : on le dit à l'endroit du coup
      case 'crack': {
        const at = ev.who === 'e' ? pe : pp;
        floatText(L`Fêlure +${G.FEL_HIT}`, at.x, at.y + 34, 'label bad', delay);
        break;
      }
      case 'weakHit': {
        const at = ev.who === 'e' ? pe : pp;
        floatText(L`Faiblesse −${G.FAIB_HIT}`, at.x, at.y + 34, 'label bad', delay);
        break;
      }
      case 'hit': {
        const at = ev.who === 'e' ? { x: pe.x, y: pe.y - 10 } : pp;
        const tier = hitTier(ev.dmg);
        const foe = ev.who === 'e' && C.combat ? C.combat.enemies.find((x) => x.uid === euid) : null;
        const fatal = !!(foe && foe.hp <= 0 && ev.dmg > 0);
        const stop = impactStop(ev, tier, fatal);
        if (stop) {
          C.fxDelay += stop;
          C.fxStops = (C.fxStops || 0) + stop;
        }
        if (ev.dmg > 0) floatText(ev.dmg, at.x, at.y, (ev.dmg >= 15 ? 'big ' : '') + (ev.kind === 'burn' ? 'burn' : ''), delay);
        else if (ev.blocked > 0) floatText(T('Bloqué'), at.x, at.y, 'blocked', delay);
        const shakeScreen = (cls) => {
          const scr = $('#combat');
          if (!scr) return;
          scr.classList.remove('shake', 'shake-s', 'shake-l');
          void scr.offsetWidth;
          scr.classList.add(cls);
        };
        setTimeout(() => {
          if (ev.who === 'e') {
            const w = $(foeSel(euid) + ' .window');
            const shown = fatal ? Math.max(1, tier) : tier;
            const strike = () => {
              if (w) {
                w.classList.remove('stop', 'hit', 'hit-0', 'hit-1', 'hit-2');
                void w.offsetWidth;
                w.classList.add('hit', 'hit-' + shown);
              }
              if (tier === 2 || fatal) shakeScreen('shake-s');
            };
            if (ev.dmg > 0) haptic(shown);
            G.FX.burst(at.x, at.y, ev.kind === 'thorns' ? '200,255,200' : '255,225,170', ev.dmg > 0 ? (fatal || tier === 2 ? 22 : 14) : 6);
            // pause d'impact : le vitrail reste figé, éclairé par le coup, puis tremble
            if (stop && w) {
              w.classList.remove('hit', 'hit-0', 'hit-1', 'hit-2');
              w.classList.add('stop');
              setTimeout(strike, stop);
            } else strike();
          } else if (ev.dmg > 0) {
            const v = $('#vignette');
            v.classList.add('hurt');
            setTimeout(() => v.classList.remove('hurt'), 120 + stop);
            haptic(Math.max(1, tier));
            const cls = tier === 2 ? 'shake-l' : tier === 1 ? 'shake' : 'shake-s';
            if (stop) setTimeout(() => shakeScreen(cls), stop);
            else shakeScreen(cls);
          }
        }, Math.max(0, delay));
        break;
      }
      case 'eclat':
        floatText(T('Éclat !'), pp.x, pp.y - 40, 'label', delay);
        setTimeout(() => {
          const pr = $('#combat .prism');
          if (pr) {
            pr.classList.remove('flash');
            void pr.offsetWidth;
            pr.classList.add('flash');
          }
          G.FX.burst(pp.x, pp.y, '255,230,160', 16);
        }, Math.max(0, delay));
        break;
      case 'block': {
        const at = ev.who === 'e' ? pe : pp;
        floatText('+' + ev.n, at.x - 40, at.y, 'block', delay);
        break;
      }
      case 'awake': {
        const ik = center('#combat .ink');
        floatText(T('La rosace s’éveille'), ik.x, ik.y - 46, 'label', Math.max(0, delay) + 250);
        setTimeout(() => {
          const pr = $('#combat .prism');
          if (pr) {
            pr.classList.remove('flash');
            void pr.offsetWidth;
            pr.classList.add('flash');
          }
          G.FX.burst(ik.x, ik.y, '245,220,150', 10);
        }, Math.max(0, delay) + 250);
        break;
      }
      case 'dormant': {
        const ik = center('#combat .ink');
        floatText(L`+${ev.n} Encre dormante`, ik.x, ik.y - 40, 'label', 0);
        break;
      }
      case 'heal':
        if (ev.n > 0) floatText('+' + ev.n, pp.x, pp.y, 'heal', delay);
        break;
      case 'status': {
        const at = ev.who === 'e' ? pe : pp;
        const s = G.STATUS[ev.st];
        if (s) floatText(`${s.name} ${ev.st === 'rempart' ? '' : (ev.n > 0 ? '+' : '') + ev.n}`, at.x, at.y + 30, 'label ' + (s.good ? '' : 'bad'), delay);
        break;
      }
      case 'relic': {
        const el = $(`#combat .relic[data-relic="${ev.id}"]`);
        if (el) {
          el.classList.remove('pulse');
          void el.offsetWidth;
          el.classList.add('pulse');
        }
        break;
      }
      case 'curse':
        setTimeout(() => UI.toast(L`${ev.n} « ${G.CARDS[ev.id].name} » ajouté${ev.n > 1 ? 's' : ''} à ta ${ev.to === 'pile' ? T('pioche') : T('défausse')}`), 500);
        break;
      case 'split':
        setTimeout(() => {
          shatterFoe(ev.uid);
          banner(T('Elle se brise !'));
          setTimeout(() => {
            if (G.Meta) C.combat.enemies.forEach((e) => G.Meta.see('e', e.id));
            mountFoes();
            renderCombat();
            UI.toast(L`Abats les deux éclats en ${ev.turns} tours, ou ils se ressoudent.`);
          }, TM(650));
        }, Math.max(0, delay) + 150);
        break;
      case 'phase':
        setTimeout(() => {
          banner(ev.text || T('Il change de forme'));
          renderCombat();
        }, Math.max(0, delay) + 150);
        break;
      case 'reform':
        setTimeout(() => {
          ev.from.forEach((u) => shatterFoe(u));
          banner(T('Les éclats se ressoudent'));
          setTimeout(() => {
            mountFoes();
            renderCombat();
          }, TM(650));
        }, Math.max(0, delay) + 150);
        break;
      case 'opened':
        setTimeout(() => UI.toast(T('Le reliquaire s’ouvre : une relique de plus t’attend !')), 600);
        break;
      case 'enemyMove':
        banner(ev.move.name);
        break;
      case 'pay':
        floatText(L`−${ev.n} PV`, pp.x, pp.y - 10, 'label bad', delay);
        break;
      case 'echo':
        banner(T('Écho !'));
        break;
      case 'steal':
        floatText(L`−${ev.n} or`, pp.x, pp.y - 20, 'label bad', delay);
        setTimeout(() => UI.toast(L`Il t’a volé ${ev.n} or. Abats-le pour le récupérer !`), 300);
        refreshTopbar($('#combat'));
        break;
      case 'potion': {
        const pot = G.POTIONS[ev.id];
        floatText(pot.name, pp.x, pp.y - 30, 'label', 0);
        G.FX.burst(pp.x, pp.y, '200,230,255', 18);
        break;
      }
      case 'ink': {
        const ink = $('#combat .ink');
        if (ink) {
          ink.classList.remove('flash');
          void ink.offsetWidth;
          ink.classList.add('flash');
        }
        break;
      }
      default:
        break;
    }
  }

  function openPile(title, cards, shuffled) {
    const list = shuffled ? cards.slice().sort((a, b) => G.CARDS[a.id].name.localeCompare(G.CARDS[b.id].name)) : cards.slice().reverse();
    S.openDeck(title, list, shuffled ? T('Ordre de pioche caché') : '');
  }

  Object.assign(S, { C, openLog, deselect, doorSpec, endTurn, fitStage, handEls, handleOver, layoutHand, renderCombat, saveCombat, select, setCardWidth, showPlayPreview, stageH, stageW, startCombat, sx, tryPlay });
})(window.G = window.G || {});
