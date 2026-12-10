/* Grimoire de Vitrail — interface : paquet et choix de carte */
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
    cardEl,
    openCardView,
    renderTitle,
  } = S;

  // ------------------------------------------------------------------ paquet, choix de carte
  function openDeck(title, cards, sub) {
    const ov = $('#deck');
    const list = cards || R.run.deck.slice().sort((a, b) => {
      const order = { atk: 0, skl: 1, pow: 2, curse: 3 };
      const da = G.CARDS[a.id];
      const db = G.CARDS[b.id];
      return order[da.type] - order[db.type] || da.name.localeCompare(db.name);
    });
    ov.innerHTML =
      `<div class="inner"><div class="panel-head"><h2>${title || T('Ton grimoire')}</h2><p>${sub || L`${list.length} cartes`}</p></div>` +
      `<div class="scroll"><div class="deck-grid"></div></div>` +
      `<div class="actions"><button class="btn gold" id="b-deck-close">${L`Fermer`}</button></div></div>`;
    const grid = $('.deck-grid', ov);
    list.forEach((card) => {
      const ce = cardEl(card, C.combat && S.current === 'combat' ? C.combat : null);
      ce.onclick = () => openCardView(card);
      grid.appendChild(ce);
    });
    if (!list.length) grid.innerHTML = `<p class="foot">${L`Vide.`}</p>`;
    ov.classList.add('show');
    $('#b-deck-close').onclick = () => ov.classList.remove('show');
  }

  /** Choisir une carte du paquet. Renvoie une promesse : message, ou null si annulé. */
  /** Deux améliorations possibles pour une carte : renforcée (A) ou variante (B). Renvoie 'a', 'b' ou null. */
  UI.chooseVariant = function (card) {
    return new Promise((resolve) => {
      const ov = $('#variant');
      const def = G.CARDS[card.id];
      const A = Object.assign({}, card, { up: true, ub: false });
      const B = Object.assign({}, card, { up: true, ub: true });
      let sel = null;
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${L`Deux chemins`}</h2><p>${L`${def.name} : renforcer la carte, ou la faire évoluer ?`}</p></div>` +
        `<div class="variant-row"></div>` +
        `<div class="actions"><button class="btn ghost" id="b-var-cancel">${L`Retour`}</button><button class="btn gold" id="b-var-ok" disabled>${L`Choisis une version`}</button></div></div>`;
      const row = $('.variant-row', ov);
      const draw = () => {
        row.innerHTML = '';
        [['a', A, T('Renforcée')], ['b', B, T('Variante')]].forEach(([k, inst, label]) => {
          const w = document.createElement('div');
          w.className = 'variant-opt';
          w.innerHTML = `<div class="v-lab">${label}</div>`;
          const ce = cardEl(inst);
          if (sel === k) ce.classList.add('chosen');
          ce.onclick = () => {
            sel = k;
            draw();
            const ok = $('#b-var-ok');
            ok.disabled = false;
            ok.textContent = L`Choisir : ${G.cardName(k === 'a' ? A : B)}`;
          };
          w.appendChild(ce);
          row.appendChild(w);
        });
      };
      draw();
      ov.classList.add('show');
      const done = (v) => {
        ov.classList.remove('show');
        resolve(v);
      };
      $('#b-var-ok').onclick = () => sel && done(sel);
      $('#b-var-cancel').onclick = () => done(null);
    });
  };

  UI.pickFromDeck = function (title, filter, apply, verb, cancelable, action) {
    return new Promise((resolve) => {
      const ov = $('#pick');
      const list = R.run.deck.filter(filter);
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${title}</h2><p>${list.length ? T('Touche une carte, puis confirme.') : T('Aucune carte possible.')}</p></div>` +
        `<div class="scroll"><div class="deck-grid"></div></div>` +
        `<div class="actions">${cancelable ? `<button class="btn ghost" id="b-pick-cancel">${L`Annuler`}</button>` : ''}<button class="btn gold" id="b-pick-ok" ${list.length ? 'disabled' : ''}>${list.length ? T('Confirmer') : T('Continuer')}</button></div></div>`;
      const grid = $('.deck-grid', ov);
      let sel = null;
      const upgrading = verb === T('Améliorée');
      const draw = () => {
        grid.innerHTML = '';
        list.forEach((card) => {
          const shown = upgrading && sel === card ? Object.assign({}, card, { up: true }) : card;
          const ce = cardEl(shown);
          if (sel === card) ce.classList.add('chosen');
          ce.onclick = () => {
            sel = card;
            draw();
            const ok = $('#b-pick-ok');
            ok.disabled = false;
            ok.textContent = `${action || (upgrading ? T('Améliorer') : T('Retirer'))} : ${G.CARDS[card.id].name}`;
          };
          grid.appendChild(ce);
        });
      };
      draw();
      ov.classList.add('show');
      $('#b-pick-ok').onclick = async () => {
        if (!list.length) {
          ov.classList.remove('show');
          resolve(T('Rien ne se passe.'));
          return;
        }
        if (!sel) return;
        let vb = false;
        if (upgrading && G.CARDS[sel.id].upB) {
          const choice = await UI.chooseVariant(sel);
          if (!choice) return;
          vb = choice === 'b';
        }
        apply(sel, vb);
        ov.classList.remove('show');
        const msg = `${verb} : ${vb ? G.CARDS[sel.id].upB.name : G.CARDS[sel.id].name}.`;
        UI.toast(msg);
        resolve(msg);
      };
      if (cancelable) {
        $('#b-pick-cancel').onclick = () => {
          ov.classList.remove('show');
          resolve(null);
        };
      }
    });
  };
  R.chooseRemove = (cancelable) => UI.pickFromDeck(T('Effacer une page'), () => true, (c) => R.removeCard(c.uid), T('Retirée'), cancelable);
  R.chooseUpgrade = (cancelable) => UI.pickFromDeck(T('Graver une rune'), (c) => !c.up && G.CARDS[c.id].type !== 'curse', (c, vb) => R.upgradeCard(c.uid, vb), T('Améliorée'), cancelable);

  /** Préparatifs : les compétences « choix de départ » proposent une carte du héros, une offre après l'autre. */
  const PREP_TYPE = { atk: T('une Attaque'), skl: T('une Technique'), pow: T('un Pouvoir') };
  let prepOpen = false;
  UI.offerPrep = async function () {
    if (prepOpen) return;
    prepOpen = true;
    try {
      while (R.run && R.run.prep && R.run.prep.length) {
        const o = R.run.prep[0];
        if (G.Meta) {
          G.Meta.seeAll('c', o.cards);
          G.Meta.flush();
        }
        const msg = await new Promise((resolve) => {
          const ov = $('#pick');
          UI.dropToast(); // l'annonce de l'acte ne doit pas couvrir les cartes
          const old = o.swap && G.CARDS[o.swap] ? G.CARDS[o.swap].name : '';
          ov.innerHTML =
            `<div class="inner"><div class="panel-head"><h2>${L`Préparatifs`}</h2><p>${
              old
                ? L`Ta compétence te permet d’échanger ${G.cardRef(o.swap, 'un')} contre ${PREP_TYPE[o.type]} pour cette ascension. Touche une carte pour faire l’échange.`
                : L`Ta compétence t’offre ${PREP_TYPE[o.type]} pour cette ascension. Touche une carte pour l’ajouter à ton paquet.`
            }</p></div>` +
            `<div class="scroll"><div class="card-row"></div></div>` +
            `<div class="actions"><button class="btn ghost" id="b-prep-skip">${old ? L`Garder ${G.cardRef(o.swap, 'mon')}` : T('Ne rien prendre')}</button></div></div>`;
          const row = $('.card-row', ov);
          o.cards.forEach((id) => {
            const ce = cardEl(G.newCard(id));
            ce.onclick = () => {
              R.takePrep(id);
              ov.classList.remove('show');
              resolve(old ? L`${G.CARDS[id].name} prend la place ${G.cardRef(o.swap, 'dun')}.` : L`${G.CARDS[id].name} rejoint ton grimoire.`);
            };
            row.appendChild(ce);
          });
          ov.classList.add('show');
          $('#b-prep-skip').onclick = () => {
            R.takePrep(null);
            ov.classList.remove('show');
            resolve(old ? T('Ton paquet de départ reste tel quel.') : T('Tu pars sans carte de plus.'));
          };
        });
        UI.toast(msg);
      }
    } finally {
      prepOpen = false;
    }
  };

  /** Choisir une carte parmi des propositions (événements). */
  UI.cardReward = function (ids, title) {
    if (G.Meta) {
      G.Meta.seeAll('c', ids);
      G.Meta.flush();
    }
    return new Promise((resolve) => {
      const ov = $('#pick');
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${title}</h2><p>${L`Touche une carte pour l’ajouter.`}</p></div>` +
        `<div class="scroll"><div class="card-row"></div></div>` +
        `<div class="actions"><button class="btn ghost" id="b-cr-skip">${L`Ne rien prendre`}</button></div></div>`;
      const row = $('.card-row', ov);
      ids.forEach((id) => {
        const ce = cardEl(G.newCard(id));
        ce.onclick = () => {
          R.addCard(id);
          ov.classList.remove('show');
          resolve(L`${G.CARDS[id].name} rejoint ton grimoire.`);
        };
        row.appendChild(ce);
      });
      ov.classList.add('show');
      $('#b-cr-skip').onclick = () => {
        ov.classList.remove('show');
        resolve(T('Tu refermes le livre.'));
      };
    });
  };
  R.chooseCard = (n) => UI.cardReward(R.cardChoices(n, 0.08), T('Choisis une carte'));
  /** Événements : dupliquer une carte du paquet (sa transformation est copiée aussi). */
  R.chooseCopy = () =>
    UI.pickFromDeck(T('Dupliquer une carte'), (c) => G.CARDS[c.id].type !== 'curse', (c) => {
      R.addCard(c.id, c.up);
      const copy = R.run.deck[R.run.deck.length - 1];
      if (c.ench) copy.ench = c.ench;
    }, T('Dupliquée'), false, T('Dupliquer'));
  /** Événements : un manuscrit à copier, 3 cartes peu communes au choix. */
  R.chooseScribe = () => UI.cardReward(R.cardChoices(3, 0, 'u'), T('Copier un manuscrit'));

  /**
   * Transformer une carte : on choisit la carte, puis une transformation parmi celles proposées.
   * kind : 'bless' (bénédiction) ou 'curse' (malédiction). Renvoie un message, ou null si annulé.
   */
  UI.pickEnchant = function (kind, cancelable) {
    return new Promise((resolve) => {
      const ov = $('#pick');
      const list = R.run.deck.filter((c) => G.enchOptions(c, kind).length);
      const bless = kind === 'bless';
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${bless ? T('Bénir une carte') : T('Maudire une carte')}</h2>` +
        `<p>${list.length ? (bless ? T('Touche la carte à bénir.') : T('Une carte maudite devient plus puissante, mais elle a un prix.')) : T('Aucune carte ne peut être transformée.')}</p></div>` +
        `<div class="scroll"><div class="deck-grid"></div><div class="ench-opts"></div></div>` +
        `<div class="actions">${cancelable || !list.length ? `<button class="btn ghost" id="b-ench-cancel">${list.length ? T('Annuler') : T('Continuer')}</button>` : ''}</div></div>`;
      const grid = $('.deck-grid', ov);
      const opts = $('.ench-opts', ov);
      let sel = null;
      // propositions fixées pour chaque carte (pas de « relance » en changeant d'avis)
      const offers = {};
      const draw = () => {
        grid.innerHTML = '';
        list.forEach((card) => {
          const ce = cardEl(card);
          if (sel === card) ce.classList.add('chosen');
          ce.onclick = () => {
            sel = card;
            draw();
            const all = G.shuffle(G.enchOptions(card, kind));
            offers[card.uid] = offers[card.uid] || all.slice(0, bless ? 3 : 2);
            opts.innerHTML =
              `<div class="shop-sec">${L`${G.CARDS[card.id].name} : choisis sa transformation`}</div>` +
              `<div class="choice-list">${offers[card.uid]
                .map((k) => `<button class="choice" data-e="${k}"><span class="t">${G.ENCH[k].name}</span><span class="d">${G.ENCH[k].desc}</span></button>`)
                .join('')}</div>`;
            $$('.choice', opts).forEach((b) => {
              b.onclick = () => {
                R.enchant(card.uid, b.dataset.e);
                ov.classList.toggle('show', false);
                const msg = L`${G.CARDS[card.id].name} est désormais ${bless ? T('bénie') : T('maudite')} : ${G.ENCH[b.dataset.e].name}.`;
                UI.toast(msg);
                resolve(msg);
              };
            });
            opts.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          };
          grid.appendChild(ce);
        });
      };
      draw();
      ov.classList.add('show');
      const cancel = $('#b-ench-cancel');
      if (cancel) {
        cancel.onclick = () => {
          ov.classList.toggle('show', false);
          resolve(list.length ? null : T('Rien ne se passe.'));
        };
      }
    });
  };
  R.chooseEnchant = (kind, cancelable) => UI.pickEnchant(kind, cancelable).then((m) => m || T('Tu renonces.'));

  // ================================================================== le Grimoire : compétences, collection, succès, statistiques
  S.hubHero = 'chevalier';
  let colTab = 'cards';

  /** « Prochain déblocage au niveau 4 : une carte et une relique » (audit 6.3). */
  function nextUnlockHTML(h) {
    const nx = G.Meta.trackNext(h);
    return nx ? `<div class="lvl-next">${L`Prochain déblocage au niveau ${nx.lv} : ${G.Meta.kindsText(nx.items)}.`}</div>` : `<div class="lvl-next">${T('Toute la piste de déblocages est ouverte.')}</div>`;
  }
  S.nextUnlockHTML = nextUnlockHTML;

  // ---- compétences
  function hubSkills(body) {
    const M = G.Meta;
    const h = S.hubHero;
    const st = M.hero(h);
    const lv = M.levelOf(st.xp);
    const pts = M.points(h);
    const heroes = Object.keys(G.HEROES).filter(R.heroUnlocked);
    body.innerHTML =
      `<div class="hub-heroes">${heroes.map((x) => `<button class="${x === h ? 'on' : ''}" data-h="${x}">${G.heroShort(x)}${M.spendable(x) ? ' <i class="dot"></i>' : ''}</button>`).join('')}</div>` +
      `<div class="lvl"><div class="lvl-top"><b>${L`Niveau ${lv.level}`}</b><span>${lv.next ? L`${lv.into} / ${lv.next} expérience` : T('Niveau maximum')}</span></div>` +
      `<div class="xp-bar"><div class="xp-fill" style="width:${lv.next ? Math.round((lv.into / lv.next) * 100) : 100}%"></div></div>` +
      `<div class="lvl-pts">${M.spendable(h) ? `<b>${L`${pts} point${pts > 1 ? 's' : ''} à dépenser`}</b> ${L`: touche une compétence dorée.`}` : pts > 0 ? T('Arbre complet : les niveaux suivants ouvrent encore ta piste de déblocages.') : T('Gagne de l’expérience en jouant (étages, ennemis, gardiens, pactes) pour obtenir des points.')}</div>` +
      nextUnlockHTML(h) +
      `</div>` +
      `<div class="tree">${G.TREES[h]
        .map(
          (br) =>
            `<div class="branch"><div class="br-name">${br.name}</div>${br.nodes
              .map((n, i) => {
                const have = st.alloc.includes(n.id);
                const can = M.canLearn(h, n.id);
                return `${i ? '<div class="br-link ' + (have ? 'on' : '') + '"></div>' : ''}<button class="node ${have ? 'have' : can ? 'can' : ''}" data-n="${n.id}"><span class="n-name">${n.name}</span></button>`;
              })
              .join('')}</div>`
        )
        .join('')}</div>` +
      `<div class="node-detail" id="node-detail"><p class="foot">${L`Touche une compétence pour la lire.`}</p></div>` +
      (st.alloc.length ? `<div class="actions"><button class="btn ghost sm" id="tree-reset">${L`Réinitialiser (gratuit)`}</button></div>` : '');
    $$('.hub-heroes button', body).forEach((b) => {
      b.onclick = () => {
        S.hubHero = b.dataset.h;
        renderTitle();
      };
    });
    $$('.node', body).forEach((b) => {
      b.onclick = () => {
        const n = G.SKILL_NODES[b.dataset.n];
        const have = st.alloc.includes(n.id);
        const can = M.canLearn(h, n.id);
        $('#node-detail', body).innerHTML =
          `<div class="nd-name">${n.name}</div><div class="nd-desc">${n.desc}</div>` +
          (have ? `<div class="nd-state">${T('Apprise')}</div>` : can ? `<button class="btn gold sm" id="learn">${T('Apprendre (1 point)')}</button>` : `<div class="nd-state">${pts > 0 ? T('Apprends d’abord la compétence précédente de la branche.') : T('Il te faut un point de compétence.')}</div>`);
        const lb = $('#learn', body);
        if (lb) {
          lb.onclick = () => {
            if (M.learn(h, n.id)) {
              UI.toast(L`${n.name} apprise`);
              renderTitle();
            }
          };
        }
      };
    });
    const rs = $('#tree-reset', body);
    if (rs) {
      let armed = false;
      rs.onclick = (e) => {
        if (!armed) {
          armed = true;
          e.currentTarget.textContent = T('Toucher encore : récupérer tous les points');
          return;
        }
        M.resetTree(h);
        renderTitle();
      };
    }
  }

  // ---- piste de déblocage du héros (audit 6.3)
  /** Une case de la piste : ouverte (image et nom, à toucher pour lire) ou scellée (le niveau qui l'ouvre). */
  function trackTile(x, open, fresh) {
    const def = G.Meta.defOf(x.kind, x.id);
    if (!open) return `<div class="unl sealed unl-${x.kind}"><span class="unl-q">?</span><span class="unl-n">${G.Meta.kindName(x.kind)}</span><span class="unl-k">${L`Niveau ${x.lv}`}</span></div>`;
    const img = x.kind === 'card' ? G.Art.cardArt(x.id) : x.kind === 'relic' ? G.Art.relic(x.id) : G.Art.vitrail(x.id);
    const hook = x.kind === 'card' ? `data-card="${x.id}"` : `data-tip="${x.kind}:${x.id}"`;
    return `<button class="unl open unl-${x.kind}${fresh ? ' fresh' : ''}" ${hook}><img alt="" src="${img}"><span class="unl-n">${def.name}</span><span class="unl-k">${G.Meta.kindName(x.kind)}</span></button>`;
  }
  /** Les cartes de la piste s'ouvrent en grand ; reliques et vitraux passent par l'infobulle (data-tip). */
  function bindTrack(el) {
    $$('.unl[data-card]', el).forEach((b) => (b.onclick = () => openCardView(G.newCard(b.dataset.card))));
  }
  function hubTrack(el, h) {
    if (!el || !G.TRACKS[h]) return;
    const M = G.Meta;
    el.innerHTML = `<div class="track-grid">${G.TRACKS[h].map((x) => trackTile(x, M.trackOpen(h, x.lv))).join('')}</div>`;
    bindTrack(el);
  }

  // ---- collection
  function lockHint(lock) {
    const a = G.ACH.find((x) => x.id === lock);
    return a ? L`Succès « ${a.name} »` : '';
  }
  /** Indice d'un contenu scellé : le succès à obtenir, ou le niveau du héros qui l'ouvre. */
  function sealHint(kind, id) {
    const def = G.Meta.defOf(kind, id);
    if (def && def.lock && G.Meta.locked(def.lock)) return lockHint(def.lock);
    const t = G.Meta.trackOf(kind, id);
    return t && !G.Meta.trackOpen(t.hero, t.lv) ? L`${G.heroShort(t.hero)}, niveau ${t.lv}` : '';
  }
  function hubCollection(body) {
    const col = G.Meta.collection();
    const tabs = [
      ['cards', T('Cartes'), col.cards.length, col.cards.filter((id) => col.seen.c[id]).length],
      ['relics', T('Reliques'), col.relics.length, col.relics.filter((id) => col.seen.r[id]).length],
      ['enemies', T('Ennemis'), col.enemies.length, col.enemies.filter((id) => col.seen.e[id]).length],
      ['pots', T('Fioles'), col.pots.length, col.pots.filter((id) => col.seen.p[id]).length],
      ['vitraux', T('Vitraux'), col.vitraux.length, col.vitraux.filter((id) => col.seen.v && col.seen.v[id]).length],
      ['journal', T('Journal'), G.JOURNAL.length, G.JOURNAL.filter((e) => G.Meta.journalOpen(e)).length],
    ];
    body.innerHTML =
      `<div class="col-pct"><b>${col.pct} %</b> ${L`de la collection découverte (${col.found} / ${col.total})`}</div>` +
      `<div class="hub-heroes">${tabs.map(([k, n, t, f]) => `<button class="${k === colTab ? 'on' : ''}" data-c="${k}">${n} <small>${f}/${t}</small></button>`).join('')}</div>` +
      `<div class="col-body"></div>`;
    $$('.hub-heroes button', body).forEach((b) => {
      b.onclick = () => {
        colTab = b.dataset.c;
        renderTitle();
      };
    });
    const cb = $('.col-body', body);
    const unknown = (label, hint) => `<div class="unknown"><div class="u-q">?</div><div class="u-l">${label}</div>${hint ? `<div class="u-h">${hint}</div>` : ''}</div>`;
    if (colTab === 'cards') {
      let html = '';
      const groups = [...Object.keys(G.HEROES), 'neutre'];
      for (const h of groups) {
        const ids = col.cards.filter((id) => G.CARDS[id].hero === h);
        html += `<div class="shop-sec">${h === 'neutre' ? T('Incolores') : G.HEROES[h].name}</div><div class="deck-grid col-grid" data-h="${h}"></div>`;
        void ids;
      }
      cb.innerHTML = html;
      for (const h of groups) {
        const grid = $(`.col-grid[data-h="${h}"]`, cb);
        col.cards
          .filter((id) => G.CARDS[id].hero === h)
          .forEach((id) => {
            if (col.seen.c[id]) {
              const card = G.newCard(id);
              const ce = cardEl(card);
              ce.onclick = () => openCardView(card);
              grid.appendChild(ce);
            } else {
              grid.insertAdjacentHTML('beforeend', `<div class="card unknown-card">${unknown(T('Carte inconnue'), sealHint('card', id))}</div>`);
            }
          });
      }
    } else if (colTab === 'relics') {
      cb.innerHTML = `<div class="col-list">${col.relics
        .map((id) => {
          const r = G.RELICS[id];
          if (!col.seen.r[id]) return `<div class="col-item">${unknown(T('Relique inconnue'), sealHint('relic', id) || (r.hero ? G.HEROES[r.hero].name : ''))}</div>`;
          return `<div class="col-item"><img alt="" src="${G.Art.relic(id)}"><div><div class="t">${r.name}</div><div class="d">${r.desc}</div></div></div>`;
        })
        .join('')}</div>`;
    } else if (colTab === 'vitraux') {
      cb.innerHTML = `<div class="col-list">${col.vitraux
        .map((id) => {
          const v = G.VITRAUX[id];
          if (!(col.seen.v && col.seen.v[id])) return `<div class="col-item">${unknown(T('Vitrail inconnu'), sealHint('vitrail', id) || G.HEROES[v.hero].name)}</div>`;
          return `<div class="col-item"><img alt="" src="${G.Art.vitrail(id)}"><div><div class="t">${v.name} <small>· ${G.HEROES[v.hero].name}</small></div><div class="d">${v.lv[0].desc}</div><div class="d lv1">${L`Raviver : ${v.lv[1].desc}`}</div></div></div>`;
        })
        .join('')}</div>`;
    } else if (colTab === 'journal') {
      const bosses = Object.keys(G.ENEMIES).filter((id) => G.ENEMIES[id].boss);
      const beaten = G.Meta.guardiansBeaten();
      cb.innerHTML =
        `<div class="shop-sec">${L`Verrière des gardiens · ${beaten.length}/${bosses.length}`}</div>` +
        `<div class="glass-wall">${bosses.map((id) => `<div class="gw ${beaten.includes(id) ? 'broken' : ''}" title="${beaten.includes(id) ? esc(G.ENEMIES[id].name) : T('Gardien non vaincu')}">${beaten.includes(id) ? `<img alt="${esc(G.ENEMIES[id].name)}" src="${G.Art.enemy(id)}">` : '<span>?</span>'}</div>`).join('')}</div>` +
        `<div class="shop-sec">${L`Journal du verrier`}</div>` +
        `<div class="journal">${G.JOURNAL.map((e) => (G.Meta.journalOpen(e) ? `<div class="jr"><div class="t">${e.title}</div><div class="d">${e.text}</div></div>` : `<div class="jr blank"><div class="t">${L`Page blanche`}</div><div class="d">${e.hint || ''}</div></div>`)).join('')}</div>`;
    } else if (colTab === 'enemies') {
      const s = G.Meta.stats();
      cb.innerHTML = `<div class="col-foes">${col.enemies
        .map((id) => {
          const e = G.ENEMIES[id];
          if (!col.seen.e[id]) return `<div class="col-foe">${unknown(T('Ennemi inconnu'), L`Acte ${ROMAN[e.act]}`)}</div>`;
          const tag = e.boss ? T('Gardien') : e.elite ? T('Élite') : T('Acte ') + ROMAN[e.act];
          return `<div class="col-foe"><img alt="" src="${G.Art.enemy(id)}"><div class="t">${e.name}</div><div class="d">${L`${tag} · vaincu ${s.enemies[id] || 0} fois`}</div></div>`;
        })
        .join('')}</div>`;
    } else {
      cb.innerHTML = `<div class="col-list">${col.pots
        .map((id) => {
          const p = G.POTIONS[id];
          if (!col.seen.p[id]) return `<div class="col-item">${unknown(T('Fiole inconnue'))}</div>`;
          return `<div class="col-item"><img alt="" src="${G.Art.potion(id)}"><div><div class="t">${p.name}</div><div class="d">${p.desc}</div></div></div>`;
        })
        .join('')}</div>`;
    }
  }

  // ---- succès
  function hubAch(body) {
    const got = R.meta.ach || {};
    const n = G.ACH.filter((a) => got[a.id]).length;
    body.innerHTML =
      `<div class="col-pct"><b>${n} / ${G.ACH.length}</b> ${L`succès obtenus`}</div>` +
      `<div class="ach-list">${G.ACH.map((a) => {
        const ok = !!got[a.id];
        const date = ok ? new Date(got[a.id]).toLocaleDateString(G.I18N ? G.I18N.locale() : 'fr-FR') : '';
        return (
          `<div class="ach ${ok ? 'ok' : ''}"><div class="ach-ico">${ok ? '✦' : '✧'}</div><div class="ach-txt"><div class="t">${a.name}</div><div class="d">${a.desc}</div>` +
          (a.unlock ? `<div class="u">${G.Meta.unlockText(a.unlock)}</div>` : '') +
          `</div>${ok ? `<div class="ach-date">${date}</div>` : ''}</div>`
        );
      }).join('')}</div>`;
  }

  // ---- statistiques
  /** Résumé court et anonyme des statistiques, à coller dans une conversation. */
  function statsText() {
    const s = G.Meta.stats();
    const top = (obj, n) => Object.keys(obj).sort((a, b) => obj[b] - obj[a]).slice(0, n);
    const nm = (tab, id) => (tab[id] ? tab[id].name : id);
    const hrs = Math.floor(s.time / 3600);
    const mins = Math.floor((s.time % 3600) / 60);
    const lines = [L`Grimoire de Vitrail — ${s.runs} parties, ${s.wins} victoires (${s.runs ? Math.round((s.wins / s.runs) * 100) : 0} %), ${hrs ? hrs + ' h ' : ''}${mins} min de jeu`];
    const heroes = Object.keys(G.HEROES)
      .filter((h) => s.heroes[h] && s.heroes[h].runs)
      .map((h) => L`${G.heroShort(h)} niv. ${G.Meta.levelOf(G.Meta.hero(h).xp).level} (${s.heroes[h].wins}/${s.heroes[h].runs})`);
    if (heroes.length) lines.push(T('Héros : ') + heroes.join(', '));
    lines.push(L`Meilleure série ${s.bestStreak}${s.bestPalier >= 0 ? L` · plus haut palier gagné ${s.bestPalier}` : ''}${s.bestCycle ? L` · sans fin : ${s.bestCycle} boucle${s.bestCycle > 1 ? 's' : ''}` : ''} · ${s.kills} ennemis, ${s.guardians} gardiens vaincus`);
    const cards = top(s.cards, 3).map((id) => `${nm(G.CARDS, id)} ×${s.cards[id]}`);
    if (cards.length) lines.push(T('Cartes favorites : ') + cards.join(', '));
    const killers = top(s.killers, 3).map((id) => `${nm(G.ENEMIES, id)} ×${s.killers[id]}`);
    if (killers.length) lines.push(T('Les plus meurtriers : ') + killers.join(', '));
    const last = s.history.slice(0, 10);
    if (last.length) lines.push(L`10 dernières : ${last.map((r) => (r.cycle ? 'B' + r.cycle : r.won ? 'V' : 'D' + ROMAN[r.act])).join(' ')}`);
    return lines.join('\n');
  }

  function hubStats(body) {
    const s = G.Meta.stats();
    const rate = s.runs ? Math.round((s.wins / s.runs) * 100) : 0;
    const top = (obj, n) => Object.keys(obj).sort((a, b) => obj[b] - obj[a]).slice(0, n);
    const tile = (v, l) => `<div class="tile"><b>${v}</b><small>${l}</small></div>`;
    const hours = Math.floor(s.time / 3600);
    const mins = Math.floor((s.time % 3600) / 60);
    const heroRows = Object.keys(G.HEROES)
      .map((h) => {
        const x = s.heroes[h] || { runs: 0, wins: 0, bestAct: 0 };
        const lv = G.Meta.levelOf(G.Meta.hero(h).xp).level;
        return `<tr><th>${G.heroShort(h)}</th><td>${lv}</td><td>${x.runs}</td><td>${x.wins}</td><td>${x.bestAct === 4 ? T('Victoire') : x.bestAct ? T('Acte ') + ROMAN[x.bestAct] : '—'}</td></tr>`;
      })
      .join('');
    const list = (ids, obj, name) => (ids.length ? `<ol class="rank">${ids.map((id) => `<li><span>${name(id)}</span><b>${obj[id]}</b></li>`).join('')}</ol>` : T('<p class="foot">Pas encore de données.</p>'));
    const hist = s.history.length
      ? s.history
          .map((r) => {
            const d = new Date(r.date).toLocaleDateString(G.I18N ? G.I18N.locale() : 'fr-FR', { day: 'numeric', month: 'short' });
            const end = r.cycle ? `<b class="win">${L`${r.cycle} boucle${r.cycle > 1 ? 's' : ''}`}</b>${L`, acte ${ROMAN[r.act]}`}` : r.won ? `<b class="win">${T('Victoire')}</b>` : L`Acte ${ROMAN[r.act]}${r.killer && G.ENEMIES[r.killer] ? ', ' + G.ENEMIES[r.killer].name : ''}`;
            return `<div class="hist ${r.won ? 'won' : ''}"><div class="h-top"><span>${L`${G.HEROES[r.hero] ? G.heroShort(r.hero) : esc(r.hero)} · palier ${r.palier}`}</span><span>${d}</span></div><div class="h-mid">${L`${end} · étage ${r.floor} · +${r.xp} exp.`}</div>${r.pacts && r.pacts.length ? `<div class="h-pacts">${r.pacts.map((p) => (G.PACTS[p] ? G.PACTS[p].name : esc(p))).join(', ')}</div>` : ''}</div>`;
          })
          .join('')
      : T('<p class="foot">Aucune partie terminée pour l’instant.</p>');
    body.innerHTML =
      `<div class="shop-sec">${L`Générales`}</div><div class="tiles">` +
      tile(s.runs, T('Parties')) + tile(s.wins, T('Victoires')) + tile(rate + ' %', T('Réussite')) + tile(hours ? `${hours} h ${mins}` : `${mins} min`, T('Temps de jeu')) +
      tile(s.bestStreak, T('Meilleure série')) + tile(s.bestPalier >= 0 ? s.bestPalier : '—', T('Plus haut palier gagné')) + tile(s.bestCycle || '—', T('Meilleure boucle sans fin')) + tile(s.kills, T('Ennemis vaincus')) + tile(s.guardians, T('Gardiens vaincus')) +
      `</div>` +
      `<div class="shop-sec">${L`Par héros`}</div><table class="hero-tab"><thead><tr><th></th><th>${L`Niv.`}</th><th>${L`Parties`}</th><th>${L`Victoires`}</th><th>${L`Record`}</th></tr></thead><tbody>${heroRows}</tbody></table>` +
      `<div class="shop-sec">${L`Cartes les plus jouées`}</div>${list(top(s.cards, 5), s.cards, (id) => (G.CARDS[id] ? G.CARDS[id].name : esc(id)))}` +
      `<div class="shop-sec">${L`Ennemis les plus vaincus`}</div>${list(top(s.enemies, 5), s.enemies, (id) => (G.ENEMIES[id] ? G.ENEMIES[id].name : esc(id)))}` +
      `<div class="shop-sec">${L`Les plus meurtriers`}</div>${list(top(s.killers, 3), s.killers, (id) => (G.ENEMIES[id] ? G.ENEMIES[id].name : esc(id)))}` +
      `<div class="shop-sec">${L`Dernières parties`}</div><div class="hist-list">${hist}</div>` +
      `<button class="btn" id="st-copy">${L`Copier mes statistiques`}</button>`;
    $('#st-copy', body).onclick = () => S.copyText(statsText());
  }

  // ---- succès obtenus : un bandeau chacun, dans la file des messages (audit 1.3), et la liste de
  // l'ascension en cours pour l'écran de fin de partie
  UI.onAchievements = function (list) {
    for (const a of list) {
      if (R.run) R.run.achs = (R.run.achs || []).concat(a.id);
      const html = `<div class="ap-k">${L`Succès`}</div><div class="ap-t">${a.name}</div>${a.unlock ? `<div class="ap-u">${G.Meta.unlockText(a.unlock)}</div>` : `<div class="ap-u">${a.desc}</div>`}`;
      if (!UI.quietBanners) UI.banner(html, () => {
        G.FX.burst(window.innerWidth / 2, 70, '245,220,150', 24);
        if (G.Audio) G.Audio.sfx('ach');
      });
    }
  };

  // ---- pactes : choisis sur l'écran des héros
  S.selPacts = [];
  S.selMut = null;
  S.selBuild = {}; // voie choisie, par héros
  /** Voie courante d'un héros (identifiant) ou null, en tenant compte de ce qui est débloqué. */
  S.buildFor = (hero) => {
    const b = G.buildOf(hero, S.selBuild[hero]);
    return b && G.Meta.buildAvailable(hero) ? b : null;
  };
  S.buildLabel = (hero) => {
    if (!(G.BUILDS[hero] || []).length) return '';
    if (!G.Meta.buildAvailable(hero)) return T('Voie classique');
    const b = S.buildFor(hero);
    return b ? b.name : T('Voie classique');
  };
  /** Passe à la voie suivante (classique, puis chacune des voies du héros). */
  S.cycleBuild = (hero) => {
    const list = G.BUILDS[hero] || [];
    if (!G.Meta.buildAvailable(hero) || !list.length) return UI.toast(T('Gagne une partie avec ce héros pour ouvrir ses autres voies.'));
    const cur = list.findIndex((b) => b.id === S.selBuild[hero]);
    const next = cur + 1 < list.length ? list[cur + 1] : null;
    S.selBuild[hero] = next ? next.id : null;
    UI.toast(next ? next.desc : T('Paquet de départ classique.'));
  };
  /** Résumé des pactes et du mutateur choisis, pour les boutons de départ. */
  S.pactLabel = () => {
    const n = S.selPacts.length;
    const parts = [];
    if (n) parts.push(L`${n} pacte${n > 1 ? 's' : ''}`);
    if (S.selMut && G.MUTATORS[S.selMut]) parts.push(G.MUTATORS[S.selMut].name);
    return parts.length ? parts.join(' · ') + ' · +' + Math.round((G.Meta.pactXp(S.selPacts) + G.Meta.mutXp(S.selMut)) * 100) + ' %' : T('aucun');
  };
  function openPacts() {
    const ov = $('#pick');
    const avail = Object.keys(G.PACTS);
    const draw = () => {
      const bonus = Math.round((G.Meta.pactXp(S.selPacts) + G.Meta.mutXp(S.selMut)) * 100);
      ov.innerHTML =
        `<div class="inner"><div class="panel-head"><h2>${L`Pactes et mutateurs`}</h2><p>${L`Jusqu’à trois pactes : chacun rend l’ascension plus dure, mais rapporte plus d’expérience. Un mutateur change une règle du jeu.`}</p></div>` +
        `<div class="scroll"><div class="choice-list">${avail
          .map((id) => {
            const p = G.PACTS[id];
            const open = G.Meta.pactAvailable(id);
            const on = S.selPacts.includes(id);
            return `<button class="choice pact ${on ? 'on' : ''}" data-p="${id}" ${open ? '' : 'disabled'}><span class="t">${open ? p.name : T('Pacte scellé')}<em>${L`+${Math.round(p.xp * 100)} % exp.`}</em></span><span class="d">${open ? p.desc : T('Se débloque par le ') + lockHint(p.lock).toLowerCase() + '.'}</span></button>`;
          })
          .join('')}</div>` +
        `<div class="shop-sec">${L`Mutateurs · un seul`}</div><div class="choice-list">${Object.keys(G.MUTATORS)
          .map((id) => {
            const m = G.MUTATORS[id];
            const open = G.Meta.mutAvailable(id);
            const won = (G.Meta.stats().mutWins || {})[id];
            return `<button class="choice pact mut ${S.selMut === id ? 'on' : ''}" data-m="${id}" ${open ? '' : 'disabled'}><span class="t">${open ? m.name : T('Mutateur scellé')}<em>${won ? T('✓ défi réussi · ') : ''}${L`+${Math.round(m.xp * 100)} % exp.`}</em></span><span class="d">${open ? m.desc : T('Se débloque par le ') + lockHint(m.lock).toLowerCase() + '.'}</span></button>`;
          })
          .join('')}</div></div>` +
        `<div class="actions"><div class="pact-sum">${L`${S.selPacts.length}/3${S.selMut ? T(' + mutateur') : ''} · expérience`} <b>+${bonus} %</b></div><button class="btn gold" id="pact-ok">${L`Valider`}</button></div></div>`;
      $$('.mut', ov).forEach((b) => {
        b.onclick = () => {
          S.selMut = S.selMut === b.dataset.m ? null : b.dataset.m;
          draw();
        };
      });
      $$('.pact:not(.mut)', ov).forEach((b) => {
        b.onclick = () => {
          const id = b.dataset.p;
          if (S.selPacts.includes(id)) S.selPacts = S.selPacts.filter((x) => x !== id);
          else if (S.selPacts.length < 3) S.selPacts.push(id);
          else UI.toast(T('Trois pactes au plus.'));
          draw();
        };
      });
      $('#pact-ok').onclick = () => {
        ov.classList.toggle('show', false);
        if (S.current === 'title') renderTitle();
      };
    };
    draw();
    ov.classList.add('show');
  }

  // ---- temps de jeu : compté pendant la partie, écran visible
  setInterval(() => {
    if (!document.hidden && R.run && UI.inGame()) R.run.stats.time = (R.run.stats.time || 0) + 5;
  }, 5000);

  Object.assign(S, { hubAch, hubCollection, hubSkills, hubStats, hubTrack, bindTrack, trackTile, openDeck, openPacts });
})(window.G = window.G || {});
