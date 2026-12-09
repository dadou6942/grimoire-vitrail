/* Grimoire de Vitrail — son : bruitages et musique, entièrement synthétisés (Web Audio).
 * Aucun fichier à télécharger : le jeu reste léger et fonctionne hors ligne.
 * - Le contexte audio ne démarre qu'au premier geste du joueur (règle des navigateurs).
 * - Sur iPhone, la session audio est « ambient » : le son suit le bouton silencieux
 *   et ne coupe pas la musique d'une autre application.
 * - Musique et effets ont chacun leur volume (réglages « Son »).
 * - En arrière-plan, le contexte est suspendu : aucun calcul, aucune pile consommée.
 * Le timbre dominant est celui du verre : partiels inharmoniques qui s'éteignent vite,
 * dans une réverbération de nef. */
(function (G) {
  'use strict';

  const A = {};
  G.Audio = A;

  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  A.supported = !!AC;

  let ctx = null;
  let master;
  let musicBus;
  let musicSend;
  let sfxBus;
  let sfxSend;
  let noiseBuf;
  const vol = { music: 0.7, sfx: 0.7 };
  let wanted = null; // thème demandé, même avant le premier geste
  let seq = null; // séquenceur de la musique en cours
  let timer = 0;
  const last = {}; // dernière lecture programmée de chaque bruitage (anti-rafale)
  let pendingDraw = 0;
  let lvl = 1; // niveau du bruitage en cours de construction
  // niveau propre à chaque bruitage, calé par mesure (node tools/audio-check.js --verbose) :
  // les gestes essentiels (frapper, encaisser, se fêler) passent devant les sons d'interface.
  const LEVEL = { atk: 6.9, skl: 1.36, pow: 1, select: 6.2, deal: 1.5, shuffle: 2.1, hit: 2.26, thorns: 13, hurt: 2.2, blocked: 2.26, armor: 4.95, crack: 6.9, weak: 2.2, buff: 1.9, burn: 2.6, shatter: 1.84, eclat: 1.16, ink: 3, pay: 1.86, heal: 1.17, potion: 1.93, relic: 1.53, echo: 1.84, curse: 1.93, gold: 2.37, buy: 2.16, steal: 2.32, door: 0.52, endTurn: 1.07, lunge: 4.47, phase: 0.48, victory: 1.16, defeat: 0.72, reward: 1.17, ach: 1.23, glassSet: 1.82, awake: 1.5, ui: 6.8, error: 2.32 };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // ------------------------------------------------------------------ mise en route
  function create() {
    if (ctx || !AC) return ctx;
    try {
      // iPhone (Safari 17+) : se mêler aux autres sons et respecter le mode silencieux
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    } catch (e) {
      /* ignoré */
    }
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      try {
        ctx = new AC();
      } catch (e2) {
        ctx = null;
        return null;
      }
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    comp.connect(ctx.destination);
    // une seule réverbération (une nef de pierre), alimentée par deux envois
    const verb = ctx.createConvolver();
    verb.buffer = impulse(2.2, 2.6);
    verb.connect(master);
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicSend = ctx.createGain();
    sfxSend = ctx.createGain();
    musicBus.connect(master);
    sfxBus.connect(master);
    musicSend.connect(verb);
    sfxSend.connect(verb);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    applyVolumes(true);
    return ctx;
  }

  /** Réponse impulsionnelle synthétique : bruit qui s'éteint, un peu plus long dans les graves. */
  function impulse(sec, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const x = i / len;
        const fade = i < rate * 0.01 ? i / (rate * 0.01) : 1;
        // filtre passe-bas qui se ferme : la queue est plus sourde que l'attaque
        const k = 0.55 - 0.4 * x;
        lp += k * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.pow(1 - x, decay) * fade * 1.6;
      }
    }
    return buf;
  }

  /** Premier geste : on crée (ou réveille) le contexte. Les gestes suivants le réveillent après une interruption. */
  function unlock() {
    if (ctx && ctx.state === 'running') return;
    if (!create()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    try {
      // iOS : un tampon vide joué pendant le geste ouvre la sortie
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
    } catch (e) {
      /* ignoré */
    }
    if (wanted && !seq) startTheme(wanted);
  }
  if (typeof window !== 'undefined') {
    ['pointerdown', 'touchend', 'keydown', 'click'].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else ctx.resume().catch(() => {});
    });
  }

  function applyVolumes(now) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const set = (p, v) => (now ? (p.value = v) : p.setTargetAtTime(v, t, 0.04));
    // courbe douce : la moitié du curseur reste bien audible
    const m = vol.music * vol.music * 0.7;
    const s = vol.sfx * vol.sfx * 2;
    set(musicBus.gain, m);
    set(musicSend.gain, m * 0.75);
    set(sfxBus.gain, s);
    set(sfxSend.gain, s * 0.5);
    if (vol.music <= 0 && seq) stopSeq(seq);
    else if (vol.music > 0 && wanted && !seq) startTheme(wanted);
  }

  /** Lit les volumes enregistrés (0 à 1). */
  A.init = function (settings) {
    if (settings) {
      if (typeof settings.music === 'number') vol.music = Math.max(0, Math.min(1, settings.music));
      if (typeof settings.sfx === 'number') vol.sfx = Math.max(0, Math.min(1, settings.sfx));
    }
    applyVolumes();
  };
  A.setVolume = function (kind, v) {
    if (kind !== 'music' && kind !== 'sfx') return;
    vol[kind] = Math.max(0, Math.min(1, Number(v) || 0));
    applyVolumes();
  };
  A.volume = (kind) => vol[kind];
  A.state = () => (ctx ? ctx.state : 'off');
  A.playing = () => (seq ? seq.key : null);

  // ------------------------------------------------------------------ briques de synthèse
  /** Sortie d'un son : niveau sec vers le bus, part réverbérée vers l'envoi, panoramique facultatif. */
  function out(bus, wet, pan) {
    const g = ctx.createGain();
    if (bus === 's') g.gain.value = lvl;
    let node = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      node = p;
    }
    node.connect(bus === 'm' ? musicBus : sfxBus);
    if (wet > 0) {
      const w = ctx.createGain();
      w.gain.value = wet;
      node.connect(w);
      w.connect(bus === 'm' ? musicSend : sfxSend);
    }
    return g;
  }
  /** Enveloppe : montée linéaire (a), tenue (h), extinction exponentielle (d). */
  function env(dest, t, a, h, d, peak) {
    const g = ctx.createGain();
    const p = Math.max(0.00011, peak);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(p, t + a);
    if (h > 0) g.gain.setValueAtTime(p, t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + d);
    g.connect(dest);
    return g;
  }
  /** Un oscillateur enveloppé. o : f, f2 (glissando), glide, type, detune, a, h, d, g, lp (passe-bas). */
  function osc(dest, t, o) {
    const a = o.a || 0.004;
    const h = o.h || 0;
    const d = o.d || 0.3;
    const s = ctx.createOscillator();
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || a + h + d));
    if (o.detune) s.detune.value = o.detune;
    const e = env(dest, t, a, h, d, o.g || 0.2);
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      f.Q.value = o.lpQ || 0.7;
      s.connect(f);
      f.connect(e);
    } else s.connect(e);
    s.start(t);
    s.stop(t + a + h + d + 0.05);
  }
  /** Bruit filtré. o : ft (type de filtre), f, f2, glide, q, a, h, d, g. */
  function noise(dest, t, o) {
    const a = o.a || 0.002;
    const h = o.h || 0;
    const d = o.d || 0.2;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.ft || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || a + h + d));
    f.Q.value = o.q || 1;
    s.connect(f);
    f.connect(env(dest, t, a, h, d, o.g || 0.2));
    s.start(t, Math.random() * 0.9);
    s.stop(t + a + h + d + 0.05);
  }
  // partiels d'une lame de verre (barre libre) et d'une cloche
  const GLASS = [[1, 1, 1], [2.756, 0.45, 0.55], [5.404, 0.2, 0.3], [8.933, 0.08, 0.16]];
  const BELL = [[1, 1, 1], [2, 0.5, 0.65], [2.4, 0.32, 0.5], [3, 0.2, 0.35]];
  function glass(dest, t, f, o) {
    o = o || {};
    for (const [r, amp, dk] of o.partials || GLASS) {
      if (f * r > 16000) continue;
      osc(dest, t, { f: f * r, g: (o.g || 0.12) * amp, a: 0.002, d: (o.d || 1.2) * dk });
    }
  }

  // ------------------------------------------------------------------ bruitages
  // Chaque bruitage reçoit l'instant de départ (secondes, horloge audio) et ses options.
  const SFX = {
    // --- cartes
    atk(t) {
      // Attaque : la lame fend l'air
      const d = out('s', 0.12, -0.1);
      noise(d, t, { ft: 'bandpass', f: 600, f2: 3600, q: 1.4, a: 0.02, d: 0.15, g: 0.3 });
      osc(d, t + 0.02, { f: 240, f2: 90, type: 'triangle', d: 0.12, g: 0.08 });
    },
    skl(t) {
      // Technique : un sceau de verre bleu
      const d = out('s', 0.35);
      glass(d, t, 880 * rnd(0.98, 1.02), { g: 0.08, d: 0.9 });
      noise(d, t, { ft: 'highpass', f: 5000, d: 0.07, g: 0.05 });
    },
    pow(t) {
      // Pouvoir : un accord de verre qui s'élève
      const d = out('s', 0.5);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => glass(d, t + i * 0.06, f, { g: 0.06, d: 1.5 }));
      osc(d, t, { f: 130.8, type: 'triangle', a: 0.15, d: 0.9, g: 0.07 });
    },
    select(t) {
      osc(out('s', 0), t, { f: 1250, f2: 1500, type: 'triangle', d: 0.04, g: 0.04 });
    },
    deal(t, o) {
      // la main se remplit : une carte qui glisse par carte piochée
      const d = out('s', 0.05);
      const n = Math.min(7, (o && o.n) || 5);
      for (let i = 0; i < n; i++) noise(d, t + i * 0.06, { ft: 'highpass', f: 2600, f2: 6000, a: 0.004, d: 0.05, g: 0.06 });
    },
    shuffle(t) {
      const d = out('s', 0.05);
      for (let i = 0; i < 10; i++) noise(d, t + i * 0.026 + Math.random() * 0.01, { ft: 'highpass', f: 3000, d: 0.03, g: 0.045 });
    },
    // --- coups
    hit(t, o) {
      // impact sur un ennemi : plus le coup est fort, plus il est sourd et long
      const tier = (o && o.tier) || 0;
      const d = out('s', 0.12 + tier * 0.06, 0.15);
      osc(d, t, { f: 170, f2: 42, d: 0.15 + tier * 0.1, g: 0.32 + tier * 0.1 });
      noise(d, t, { ft: 'lowpass', f: 2600 - tier * 500, d: 0.05 + tier * 0.03, g: 0.2 + tier * 0.07 });
      if (tier >= 2) SFX.crack(t + 0.03, { quiet: true });
    },
    thorns(t) {
      const d = out('s', 0.15, 0.15);
      noise(d, t, { ft: 'bandpass', f: 4200, q: 6, d: 0.05, g: 0.16 });
      osc(d, t, { f: 900, f2: 500, type: 'triangle', d: 0.06, g: 0.05 });
    },
    hurt(t, o) {
      // le héros est touché : plus grave, plus sourd
      const big = o && o.big;
      const d = out('s', 0.1, -0.15);
      osc(d, t, { f: 120, f2: 36, d: big ? 0.36 : 0.22, g: big ? 0.48 : 0.36 });
      noise(d, t, { ft: 'lowpass', f: 900, d: big ? 0.18 : 0.11, g: 0.24 });
    },
    blocked(t) {
      // l'Armure encaisse : choc de métal
      const d = out('s', 0.3);
      [[523, 0.1], [781, 0.07], [1243, 0.05], [1867, 0.035]].forEach(([f, g]) => osc(d, t, { f: f * rnd(0.99, 1.01), type: 'triangle', d: 0.32, g }));
      noise(d, t, { ft: 'bandpass', f: 3000, q: 2, d: 0.05, g: 0.14 });
    },
    armor(t, o) {
      // Armure gagnée : un « shing » qui monte (plus bas pour un ennemi)
      const lo = o && o.foe ? 0.6 : 1;
      const d = out('s', 0.3, o && o.foe ? 0.15 : -0.15);
      noise(d, t, { ft: 'bandpass', f: 2400 * lo, f2: 6000 * lo, q: 3, a: 0.03, d: 0.16, g: 0.11 });
      osc(d, t + 0.03, { f: 1320 * lo, type: 'triangle', d: 0.24, g: 0.045 });
      osc(d, t + 0.03, { f: 1980 * lo, d: 0.18, g: 0.025 });
    },
    crack(t, o) {
      // Fêlure : le verre se fend
      const q = o && o.quiet;
      const d = out('s', 0.25);
      const n = q ? 3 : 5;
      let tt = t;
      for (let i = 0; i < n; i++) {
        noise(d, tt, { ft: 'bandpass', f: rnd(2500, 6500), q: 8, d: 0.025, g: q ? 0.12 : 0.22 });
        tt += rnd(0.015, 0.045);
      }
      osc(d, t, { f: 2600, f2: 1700, type: 'triangle', d: 0.12, g: q ? 0.02 : 0.035 });
    },
    weak(t) {
      osc(out('s', 0.2), t, { f: 440, f2: 250, type: 'triangle', d: 0.34, g: 0.1, glide: 0.3 });
    },
    buff(t) {
      const d = out('s', 0.3);
      osc(d, t, { f: 330, f2: 660, type: 'triangle', d: 0.26, g: 0.08, glide: 0.2 });
      glass(d, t + 0.12, 990, { g: 0.035, d: 0.6 });
    },
    burn(t) {
      // Brûlure : un crépitement
      const d = out('s', 0.15);
      noise(d, t, { ft: 'lowpass', f: 1300, a: 0.05, d: 0.3, g: 0.1 });
      for (let i = 0; i < 6; i++) noise(d, t + Math.random() * 0.28, { ft: 'highpass', f: 3200, d: 0.012, g: 0.11 });
    },
    shatter(t, o) {
      // verre brisé : un vitrail ennemi tombe
      const big = o && o.big;
      const d = out('s', 0.35);
      noise(d, t, { ft: 'highpass', f: 1800, d: 0.24, g: big ? 0.32 : 0.24 });
      osc(d, t, { f: 95, f2: 40, d: 0.24, g: 0.22 });
      const n = big ? 20 : 13;
      for (let i = 0; i < n; i++) {
        const tt = t + 0.02 + Math.pow(Math.random(), 1.6) * (big ? 0.9 : 0.6);
        glass(d, tt, rnd(1800, 5200), { g: rnd(0.02, 0.05), d: rnd(0.15, 0.45), partials: GLASS.slice(0, 2) });
      }
    },
    eclat(t) {
      // Éclat : trois couleurs réunies, une gamme de verre qui monte
      const d = out('s', 0.55);
      [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => glass(d, t + i * 0.08, f, { g: 0.08, d: 1.5 }));
      noise(d, t + 0.25, { ft: 'highpass', f: 7000, a: 0.1, d: 0.6, g: 0.04 });
    },
    ink(t) {
      // une goutte d'Encre
      const d = out('s', 0.3);
      osc(d, t, { f: 1400, f2: 480, d: 0.09, g: 0.1, glide: 0.06 });
      osc(d, t + 0.05, { f: 900, f2: 1300, d: 0.1, g: 0.04 });
    },
    pay(t) {
      // le Saigneur paie en PV
      const d = out('s', 0.15);
      osc(d, t, { f: 220, f2: 80, d: 0.18, g: 0.18 });
      noise(d, t, { ft: 'lowpass', f: 700, d: 0.14, g: 0.12 });
    },
    heal(t) {
      const d = out('s', 0.5);
      [587.33, 739.99, 880].forEach((f, i) => osc(d, t + i * 0.09, { f, a: 0.03, d: 0.7, g: 0.05 }));
    },
    potion(t) {
      // glouglou, puis le flacon tinte
      const d = out('s', 0.25);
      for (let i = 0; i < 3; i++) osc(d, t + i * 0.11, { f: rnd(300, 380), f2: rnd(600, 800), d: 0.08, g: 0.1 });
      glass(d, t + 0.36, 1567, { g: 0.035, d: 0.7 });
    },
    relic(t) {
      glass(out('s', 0.4), t, 1396.9 * rnd(0.99, 1.01), { g: 0.05, d: 0.8 });
    },
    echo(t) {
      const d = out('s', 0.6);
      glass(d, t, 1174.7, { g: 0.05, d: 0.8 });
      glass(d, t + 0.18, 1174.7, { g: 0.025, d: 0.8 });
    },
    curse(t) {
      // malédiction : un accord grinçant
      const d = out('s', 0.4);
      [110, 116.5, 155.6].forEach((f) => osc(d, t, { f, type: 'sawtooth', a: 0.05, d: 0.7, g: 0.04, lp: 900 }));
    },
    gold(t, o) {
      // pièces : deux tintements aigus par pièce
      const d = out('s', 0.2, 0.1);
      const n = Math.max(1, Math.min(4, (o && o.n) || 2));
      for (let i = 0; i < n; i++) {
        const tt = t + i * 0.07;
        osc(d, tt, { f: 2093 * rnd(0.98, 1.03), d: 0.16, g: 0.05 });
        osc(d, tt + 0.03, { f: 2637 * rnd(0.98, 1.03), d: 0.26, g: 0.04 });
        noise(d, tt, { ft: 'bandpass', f: 6000, q: 4, d: 0.02, g: 0.05 });
      }
    },
    buy(t) {
      // achat : la bourse se délie
      const d = out('s', 0.2);
      noise(d, t, { ft: 'bandpass', f: 1800, q: 1, d: 0.08, g: 0.08 });
      SFX.gold(t + 0.05, { n: 2 });
    },
    steal(t) {
      const d = out('s', 0.2);
      [2637, 2093, 1568].forEach((f, i) => osc(d, t + i * 0.08, { f, d: 0.14, g: 0.045 }));
    },
    door(t) {
      // franchir une porte : grincement puis chute du battant
      const d = out('s', 0.6);
      noise(d, t, { ft: 'bandpass', f: 380, f2: 950, q: 10, a: 0.08, d: 0.42, g: 0.13 });
      osc(d, t, { f: 170, f2: 240, type: 'sawtooth', a: 0.05, d: 0.38, g: 0.02, lp: 1200 });
      osc(d, t + 0.4, { f: 72, f2: 38, d: 0.5, g: 0.36 });
      noise(d, t + 0.4, { ft: 'lowpass', f: 500, d: 0.2, g: 0.22 });
    },
    endTurn(t) {
      // fin du tour : une cloche grave
      glass(out('s', 0.6), t, 196, { g: 0.07, d: 1.6, partials: BELL });
    },
    lunge(t) {
      // l'ennemi prend son élan
      noise(out('s', 0.1, 0.15), t, { ft: 'bandpass', f: 300, f2: 1300, q: 1.2, a: 0.08, d: 0.2, g: 0.16 });
    },
    phase(t) {
      // un gardien change de forme : grondement
      const d = out('s', 0.6);
      noise(d, t, { ft: 'lowpass', f: 180, a: 0.3, d: 1.1, g: 0.36 });
      osc(d, t, { f: 55, f2: 41, a: 0.3, d: 1.1, g: 0.26 });
    },
    victory(t) {
      // victoire : arpège majeur de verre, puis accord tenu
      const d = out('s', 0.6);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => glass(d, t + i * 0.12, f, { g: 0.09, d: 2 }));
      [261.63, 329.63, 392].forEach((f) => osc(d, t + 0.45, { f, type: 'triangle', a: 0.2, d: 1.8, g: 0.05 }));
    },
    defeat(t) {
      // défaite : la ligne descend, un bourdon grave reste
      const d = out('s', 0.7);
      [392, 349.23, 311.13, 261.63].forEach((f, i) => osc(d, t + i * 0.3, { f, type: 'triangle', a: 0.02, d: 1.2, g: 0.08 }));
      osc(d, t, { f: 65.4, a: 0.4, d: 2.6, g: 0.16 });
      SFX.shatter(t + 1.1, {});
    },
    reward(t) {
      const d = out('s', 0.5);
      glass(d, t, 1046.5, { g: 0.05, d: 0.9 });
      glass(d, t + 0.09, 1568, { g: 0.045, d: 0.9 });
    },
    ach(t) {
      // succès : une pluie d'éclats dorés
      const d = out('s', 0.5);
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => glass(d, t + i * 0.07, f, { g: 0.045, d: 1 }));
    },
    awake(t) {
      // la rosace s'éveille : deux notes de verre qui montent, un souffle doré
      const d = out('s', 0.6);
      glass(d, t, 783.99, { g: 0.05, d: 1.1 });
      glass(d, t + 0.12, 1174.7, { g: 0.05, d: 1.3 });
      noise(d, t, { ft: 'bandpass', f: 3000, f2: 7000, q: 2, a: 0.15, d: 0.5, g: 0.04 });
    },
    glassSet(t) {
      // un vitrail serti (ou retiré) dans la rosace
      const d = out('s', 0.45);
      glass(d, t, 1318.5, { g: 0.05, d: 0.7 });
      osc(d, t, { f: 300, f2: 180, d: 0.08, g: 0.06 });
    },
    ui(t) {
      osc(out('s', 0), t, { f: 920, type: 'triangle', d: 0.035, g: 0.03 });
    },
    error(t) {
      const d = out('s', 0);
      osc(d, t, { f: 180, type: 'square', d: 0.07, g: 0.05, lp: 900 });
      osc(d, t + 0.09, { f: 150, type: 'square', d: 0.09, g: 0.05, lp: 900 });
    },
  };
  A.names = Object.keys(SFX);

  /**
   * Joue un bruitage. o.delay : décalage en millisecondes (calé sur les effets visuels).
   * Les rafales du même bruitage à moins de 30 ms d'écart sont fusionnées.
   */
  A.sfx = function (name, o) {
    if (!ctx || ctx.state !== 'running' || vol.sfx <= 0 || !SFX[name]) return;
    const t = ctx.currentTime + 0.01 + Math.max(0, ((o && o.delay) || 0) / 1000);
    if (last[name] !== undefined && Math.abs(t - last[name]) < 0.03) return;
    last[name] = t;
    lvl = LEVEL[name] || 1;
    try {
      SFX[name](t, o || {});
    } catch (e) {
      /* un son raté ne doit jamais gêner la partie */
    }
  };
  /** Les cartes piochées d'un même instant deviennent un seul bruit de donne. */
  A.draw = function () {
    if (!ctx || vol.sfx <= 0) return;
    if (!pendingDraw) setTimeout(() => {
      const n = pendingDraw;
      pendingDraw = 0;
      A.sfx('deal', { n });
    }, 0);
    pendingDraw++;
  };

  // ------------------------------------------------------------------ musique
  const MODES = {
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    phrygDom: [0, 1, 4, 5, 7, 8, 10],
  };
  // percussions par pas (croches) : T timbale grave, t timbale aiguë, k tambour, s grelots, . rien
  const DRUMS = {
    pulse: 'k . s . k . s .',
    war: 'T s t s T s t s',
    march: 'T . s . t . s .',
    heavy: 'T . . . T . t .',
    gallop: 'T . t T . t',
    waltz: 'T . s . s .',
  };
  // Une mélodie : degrés de la gamme par croche (« - » prolonge, « . » silence), mesures séparées par « | ».
  // Les accords sont donnés par leur degré, une mesure chacun.
  const THEMES = {
    // accueil : ré dorien, orgue et verre
    title: { lvl: 1.15, bpm: 58, root: 62, mode: 'dorian', pad: 'organ', lead: 'glass', arp: 'harp', chords: [0, 0, 6, 3, 0, 4, 3, 0], mel: '4 - - 3 2 - 0 - | 1 - 2 - 0 - - - | 3 - 1 - -1 - 0 1 | 0 - - - -2 - - - | 4 - 7 - 6 - 4 - | 8 - 7 6 4 - - - | 5 - 4 3 0 - 1 2 | 0 - - - - - - -' },
    // acte I, les Cryptes : la mineur, harpe et cordes basses
    act1: { lvl: 1.29, bpm: 66, root: 57, mode: 'aeolian', pad: 'strings', lead: 'harp', arp: 'harp', bass: 'pedal', chords: [0, 5, 6, 0, 3, 0, 4, 0], mel: '0 - - - 2 - 1 0 | -2 - - - . . . . | -1 - 0 - 1 - 3 - | 2 - - - 1 - - - | 3 - - 2 3 - 4 - | 2 - 1 - 0 - - - | 1 - - - -1 - 1 - | 0 - - - - - . .' },
    // acte II, la Nef : mi phrygien, chœur et verre
    act2: { lvl: 1.3, bpm: 72, root: 64, mode: 'phrygian', pad: 'choir', lead: 'glass', arp: 'harp', bass: 'pedal', chords: [0, 1, 0, 6, 3, 1, 0, 0], mel: '4 - - 5 4 - 2 - | 1 - - - 0 - - - | 0 - 2 - 4 - 7 - | 6 - - 5 3 - - - | 3 - 4 5 4 - 3 - | 1 - - 2 1 - 0 - | 2 - - - 1 - - - | 0 - - - - - - -' },
    // acte III, le Sanctuaire : fa lydien à trois temps, cloches célestes
    act3: { lvl: 1.22, bpm: 62, meter: 6, root: 65, mode: 'lydian', pad: 'choir', lead: 'bell', arp: 'glass', bass: 'pedal', chords: [0, 1, 5, 1, 0, 2, 1, 0], mel: '4 - - 6 - 7 | 8 - - 6 - 5 | 7 - - 5 - 4 | 3 - - - - - | 2 - 4 - 7 - | 9 - 8 - 7 - | 8 - - 3 - 5 | 7 - - - - -' },
    // gardiens : un thème chacun
    'boss:mereOs': { lvl: 1.03, bpm: 112, root: 57, mode: 'phrygian', pad: 'organ', lead: 'bone', bass: 'drive', drums: 'war', chords: [0, 1, 0, 6], mel: '0 1 0 . 4 . 3 1 | 1 - 3 - 1 - 0 . | 0 1 0 . 4 . 5 4 | 3 - 1 - -1 - - -' },
    'boss:fossoyeur': { lvl: 1.07, bpm: 100, meter: 6, root: 50, mode: 'aeolian', pad: 'strings', lead: 'brass', bass: 'gallop', drums: 'gallop', chords: [0, 0, 5, 4], mel: '0 - 2 4 - 2 | 3 - 2 1 - . | 2 - 0 -2 - 0 | 1 - - -3 - -' },
    'boss:veuveCire': { lvl: 1.5, bpm: 92, meter: 6, root: 72, mode: 'harmonic', pad: 'strings', lead: 'musicbox', arp: 'harp', bass: 'pedal', drums: 'waltz', chords: [0, 3, 4, 0], mel: '4 - 2 - 0 - | 3 - 5 - 3 - | 6 - 4 - 1 - | 2 - 0 - - -' },
    'boss:choeur': { lvl: 1.45, bpm: 84, root: 64, mode: 'aeolian', pad: 'choir', lead: 'choir', bass: 'march', drums: 'march', chords: [0, 5, 2, 6], mel: '4 - - - 3 - - - | 2 - - - 4 - - - | 4 - 5 - 6 - 4 - | 3 - - - - - . .' },
    'boss:mereVerriere': { lvl: 1.3, bpm: 120, root: 59, mode: 'dorian', pad: 'strings', lead: 'glass', arp: 'glass', bass: 'walk', drums: 'pulse', chords: [0, 3, 6, 4], mel: '0 2 4 7 4 2 0 2 | 3 5 7 8 7 5 3 5 | 6 4 6 8 9 8 6 4 | 4 - 1 - 4 - - -' },
    'boss:verrierFou': { lvl: 0.93, bpm: 132, root: 55, mode: 'phrygDom', pad: 'organ', lead: 'glass', lead2: 'bone', bass: 'drive', drums: 'war', chords: [0, 1, 0, 6], mel: '0 1 2 1 0 . 4 . | 5 4 5 4 1 - - . | 0 1 2 3 4 5 4 2 | 1 - 0 - -1 - . .' },
    'boss:rosaceNoire': { lvl: 1.23, bpm: 104, root: 61, mode: 'harmonic', pad: 'organ', lead: 'bell', bass: 'march', drums: 'march', chords: [0, 5, 4, 0], mel: '0 - 2 - 4 - 3 2 | 5 - - - 4 - - - | 6 - 4 - 1 - 4 - | 2 - 1 - 0 - - -' },
    'boss:jugePlomb': { lvl: 1.12, bpm: 80, root: 50, mode: 'phrygian', pad: 'organ', lead: 'brass', bass: 'march', drums: 'heavy', chords: [0, 1, 0, 5], mel: '0 - - - 0 - 1 - | 1 - - - 2 - 1 - | 0 - - - 4 - 3 - | 2 - 1 - 0 - - -' },
    'boss:eveque': { lvl: 0.94, bpm: 126, root: 64, mode: 'harmonic', pad: 'organ', lead: 'organ', bass: 'drive', drums: 'war', chords: [0, 5, 3, 4], mel: '7 4 2 4 0 4 2 4 | 7 5 2 5 0 5 2 5 | 7 3 5 3 0 3 5 3 | 6 4 1 4 6 4 8 6' },
    'boss:verrierPremier': { lvl: 1.4, bpm: 100, root: 57, mode: 'lydian', pad: 'choir', lead: 'glass', arp: 'bell', bass: 'pedal', drums: 'pulse', chords: [0, 1, 0, 1, 5, 4, 1, 0], mel: '4 - 6 - 7 - 8 - | 8 - - - 7 - 6 - | 4 - 3 - 4 - 6 - | 5 - - - - - . .' },
  };
  // variantes de combat des actes : même mélodie, plus vive, avec percussions
  for (const k of ['act1', 'act2', 'act3']) {
    const b = THEMES[k];
    THEMES[k + 'b'] = Object.assign({}, b, { lvl: { act1: 1.5, act2: 1.5, act3: 0.97 }[k], bpm: Math.round(b.bpm * 1.35), battle: true, bass: 'drive', drums: b.meter === 6 ? 'gallop' : 'pulse' });
    THEMES[k + 'e'] = Object.assign({}, THEMES[k + 'b'], { lvl: { act1: 1, act2: 0.97, act3: 0.9 }[k], bpm: Math.round(b.bpm * 1.5), drums: b.meter === 6 ? 'gallop' : 'war', pad: 'organ' });
  }
  A.themes = Object.keys(THEMES);

  function parse(th) {
    return th.mel.split('|').map((bar) => bar.trim().split(/\s+/));
  }
  function midiOf(th, deg, base) {
    const sc = MODES[th.mode];
    const o = Math.floor(deg / 7);
    return base + sc[((deg % 7) + 7) % 7] + 12 * o;
  }

  // ---- instruments
  function lead(kind, dest, t, midi, dur, vel) {
    const f = hz(midi);
    switch (kind) {
      case 'glass':
        return glass(dest, t, f, { g: 0.06 * vel, d: Math.max(1.1, dur * 1.6) });
      case 'bell':
        return glass(dest, t, f, { g: 0.06 * vel, d: Math.max(1.4, dur * 2), partials: BELL });
      case 'harp':
        osc(dest, t, { f, type: 'triangle', d: Math.max(0.8, dur * 2), g: 0.08 * vel });
        return osc(dest, t, { f: f * 2, d: 0.45, g: 0.02 * vel });
      case 'musicbox':
        osc(dest, t, { f: f * 2, d: 1, g: 0.045 * vel });
        return osc(dest, t, { f: f * 6, d: 0.22, g: 0.012 * vel });
      case 'bone':
        // xylophone d'os : court et sec
        osc(dest, t, { f, d: 0.22, g: 0.12 * vel });
        osc(dest, t, { f: f * 3.93, d: 0.07, g: 0.04 * vel });
        return noise(dest, t, { ft: 'bandpass', f: Math.min(9000, f * 4), q: 5, d: 0.02, g: 0.04 * vel });
      case 'organ':
        for (const [r, g] of [[1, 0.035], [2, 0.018], [3, 0.008], [4, 0.005]]) osc(dest, t, { f: f * r, a: 0.02, h: Math.max(0, dur - 0.05), d: 0.12, g: g * vel });
        return;
      case 'brass': {
        // cuivre : dent de scie dont le filtre s'ouvre à l'attaque
        const s = ctx.createOscillator();
        s.type = 'sawtooth';
        s.frequency.value = f;
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.Q.value = 2;
        flt.frequency.setValueAtTime(f * 1.5, t);
        flt.frequency.linearRampToValueAtTime(f * 5, t + 0.06);
        flt.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.3);
        s.connect(flt);
        flt.connect(env(dest, t, 0.04, Math.max(0, dur - 0.08), 0.18, 0.06 * vel));
        s.start(t);
        s.stop(t + dur + 0.3);
        return;
      }
      case 'choir':
        return choir(dest, t, f, dur, 0.09 * vel, 0.12);
      default:
        return glass(dest, t, f, { g: 0.06 * vel, d: 1.2 });
    }
  }
  /** Voix de chœur : dent de scie à travers deux formants (voyelle « a »). */
  function choir(dest, t, f, dur, g, a) {
    const s = ctx.createOscillator();
    s.type = 'sawtooth';
    s.frequency.value = f;
    s.detune.value = rnd(-7, 7);
    const e = env(dest, t, a, Math.max(0, dur - a), 0.5, g);
    for (const [ff, q] of [[730, 5], [1090, 7]]) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = ff;
      flt.Q.value = q;
      s.connect(flt);
      flt.connect(e);
    }
    s.start(t);
    s.stop(t + a + dur + 0.6);
  }
  function pad(kind, dest, t, midis, dur) {
    for (const m of midis) {
      const f = hz(m);
      if (kind === 'organ') {
        for (const [r, g] of [[1, 0.022], [2, 0.009], [4, 0.003]]) osc(dest, t, { f: f * r, a: 0.25, h: Math.max(0, dur - 0.25), d: 0.6, g });
      } else if (kind === 'strings') {
        for (const dt of [-7, 7]) osc(dest, t, { f, type: 'sawtooth', detune: dt, a: Math.min(0.6, dur / 3), h: Math.max(0, dur - 0.6), d: 0.9, g: 0.011, lp: 1100 });
      } else if (kind === 'choir') choir(dest, t, f, dur, 0.05, Math.min(0.5, dur / 3));
    }
  }
  function bassNote(dest, t, midi, dur) {
    osc(dest, t, { f: hz(midi), type: 'triangle', a: 0.008, d: Math.max(0.2, dur), g: 0.15, lp: 800 });
  }
  function drum(ch, dest, t) {
    if (ch === 'T') {
      osc(dest, t, { f: 98, f2: 58, d: 0.7, g: 0.26, glide: 0.25 });
      noise(dest, t, { ft: 'lowpass', f: 320, d: 0.1, g: 0.14 });
    } else if (ch === 't') {
      osc(dest, t, { f: 147, f2: 98, d: 0.45, g: 0.18, glide: 0.2 });
      noise(dest, t, { ft: 'lowpass', f: 420, d: 0.08, g: 0.1 });
    } else if (ch === 'k') {
      osc(dest, t, { f: 130, f2: 45, d: 0.22, g: 0.24, glide: 0.08 });
    } else if (ch === 's') {
      noise(dest, t, { ft: 'highpass', f: 7000, d: 0.04, g: 0.03 });
    }
  }

  // ---- séquenceur (programmation en avance sur l'horloge audio)
  function startTheme(key) {
    if (!ctx || vol.music <= 0) return;
    if (seq && seq.key === key) return;
    if (seq) stopSeq(seq);
    const th = THEMES[key];
    if (!th) return;
    const t = ctx.currentTime;
    const g = out('m', th.battle || key.startsWith('boss:') ? 0.45 : 0.7);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(th.lvl || 1, t + 1.6);
    seq = {
      key,
      th,
      out: g,
      bars: parse(th),
      boss: key.startsWith('boss:'),
      step: 0,
      nextT: t + 0.15,
      stepDur: 30 / th.bpm,
    };
    if (!timer) timer = setInterval(tick, 90);
  }
  function stopSeq(s) {
    const t = ctx.currentTime;
    s.out.gain.cancelScheduledValues(t);
    s.out.gain.setTargetAtTime(0.0001, t, 0.35);
    setTimeout(() => {
      try {
        s.out.disconnect();
      } catch (e) {
        /* déjà débranché */
      }
    }, 2500);
    if (seq === s) seq = null;
  }
  function tick() {
    if (!ctx || !seq) {
      clearInterval(timer);
      timer = 0;
      return;
    }
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // après une mise en veille, on reprend sans rattraper les notes perdues
    if (seq.nextT < now - 0.2) seq.nextT = now + 0.05;
    while (seq.nextT < now + 0.3) {
      stepNotes(seq, seq.step, seq.nextT);
      seq.step++;
      seq.nextT += seq.stepDur;
    }
  }
  function stepNotes(s, step, t) {
    const th = s.th;
    const m = th.meter || 8;
    const bar = Math.floor(step / m);
    const pos = step % m;
    const nCh = th.chords.length;
    const chord = th.chords[bar % nCh];
    const pass = Math.floor(bar / nCh);
    // forme : thème, thème enrichi, interlude (sans mélodie), reprise — les combats ne font pas de pause
    const section = s.boss || th.battle ? pass % 2 : pass % 4;
    const melOn = s.boss || th.battle || section !== 2;
    const arpOn = th.arp && (s.boss || th.battle || section >= 1);
    const sd = s.stepDur;
    const hum = () => t + rnd(-0.004, 0.004);
    if (pos === 0 && th.pad) {
      const base = th.root - 12;
      const degs = [chord, chord + 2, chord + 4].map((d) => (d >= 5 ? d - 7 : d));
      pad(th.pad, s.out, t, degs.map((d) => midiOf(th, d, base)), m * sd);
    }
    if (th.bass) {
      const b = th.bass;
      const base = th.root - 24;
      let dur = 0;
      let deg = chord;
      if (b === 'pedal' && pos === 0) dur = m;
      else if (b === 'march' && pos % (m / 2) === 0) dur = 2;
      else if (b === 'drive') {
        dur = 1;
        if (pos % 2) deg = chord + 7;
      } else if (b === 'walk' && pos % 2 === 0) {
        dur = 2;
        deg = chord + [0, 2, 4, 2][(pos / 2) % 4];
      } else if (b === 'gallop' && [0, 2, 3, 5].includes(pos)) dur = 1;
      if (dur) bassNote(s.out, t, midiOf(th, deg >= 5 && b !== 'drive' ? deg - 7 : deg, base), dur * sd * 0.95);
    }
    if (melOn) {
      const tokens = s.bars[bar % s.bars.length];
      const tok = tokens[pos];
      if (tok !== undefined && tok !== '-' && tok !== '.') {
        let n = 1;
        while (tokens[pos + n] === '-') n++;
        const kind = section === 1 && th.lead2 ? th.lead2 : th.lead;
        lead(kind, s.out, hum(), midiOf(th, parseInt(tok, 10), th.root), n * sd * 0.95, rnd(0.85, 1));
      }
    }
    if (arpOn && (s.boss || th.battle || pos % 2 === 0)) {
      const pat = [0, 2, 4, 7, 4, 2];
      const i = s.boss || th.battle ? pos : pos / 2;
      lead(th.arp, s.out, hum(), midiOf(th, chord + pat[i % pat.length], th.root - 12), sd * 1.5, melOn ? 0.4 : 0.6);
    }
    if (th.drums) {
      const pat = DRUMS[th.drums].split(' ');
      const ch = pat[pos % pat.length];
      if (ch !== '.') drum(ch, s.out, t);
    }
  }

  /** Choisit la musique (clé de thème) ; null l'arrête en fondu. */
  A.theme = function (key) {
    wanted = key || null;
    if (!ctx) return;
    if (!wanted) {
      if (seq) stopSeq(seq);
      return;
    }
    startTheme(wanted);
  };
  /** Musique d'un écran hors combat. */
  A.scene = function (screen, run) {
    if (screen === 'combat') return; // le combat choisit son thème lui-même
    if (screen === 'end') return A.theme(null);
    if (screen === 'title' || !run) return A.theme('title');
    A.theme('act' + Math.min(3, Math.max(1, run.act || 1)));
  };
  /** Musique d'un combat : thème du gardien, ou variante de combat de l'acte. */
  A.combat = function (type, enemyId, act) {
    const a = Math.min(3, Math.max(1, act || 1));
    if (type === 'boss' && THEMES['boss:' + enemyId]) return A.theme('boss:' + enemyId);
    A.theme('act' + a + (type === 'elite' ? 'e' : 'b'));
  };
})(window.G = window.G || {});
