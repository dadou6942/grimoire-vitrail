#!/usr/bin/env node
/**
 * Vérifie le son sans haut-parleur : chaque bruitage et chaque thème musical sont rendus
 * hors ligne dans Chromium (OfflineAudioContext), au volume par défaut, puis mesurés :
 *   - aucun silence ni valeur invalide ;
 *   - aucune saturation (crête sous 0 dBFS) ;
 *   - niveaux comparables (la musique reste sous les effets).
 * Usage : node tools/audio-check.js [--verbose]   (nécessite le paquet « playwright »)
 */
'use strict';
const fs = require('fs');
const path = require('path');

let playwright;
try {
  playwright = require('playwright');
} catch (e) {
  console.error('Le paquet « playwright » est introuvable : npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}
const VERBOSE = process.argv.includes('--verbose');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');

(async () => {
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<!doctype html><title>audio</title>');
  const res = await page.evaluate(async (code) => {
    const RATE = 44100;
    /** Charge une copie neuve du module dans un faux contexte, joue `fn`, rend `seconds` secondes. */
    async function render(seconds, fn) {
      let tick = null;
      const later = [];
      let made = null;
      class FakeAC extends OfflineAudioContext {
        constructor() {
          super(2, Math.ceil(RATE * seconds), RATE);
          this._t = 0;
          made = this;
        }
        get state() {
          return 'running';
        }
        get currentTime() {
          return this._t;
        }
        resume() {
          return Promise.resolve();
        }
        suspend() {
          return Promise.resolve();
        }
      }
      const listeners = {};
      const win = { AudioContext: FakeAC, G: {}, addEventListener: (ev, f) => (listeners[ev] = f) };
      const doc = { addEventListener() {}, hidden: false };
      // eslint-disable-next-line no-new-func
      new Function('window', 'document', 'navigator', 'setInterval', 'clearInterval', 'setTimeout', code)(
        win,
        doc,
        {},
        (f) => ((tick = f), 1),
        () => {},
        (f) => (later.push(f), 1)
      );
      const A = win.G.Audio;
      A.init({ music: 0.7, sfx: 0.7 });
      listeners.pointerdown(); // premier geste : le contexte naît
      fn(A, (t) => {
        made._t = t;
        if (tick) tick();
      });
      later.splice(0).forEach((f) => f());
      const buf = await made.startRendering();
      const L = buf.getChannelData(0);
      const R = buf.getChannelData(1);
      let peak = 0;
      let bad = 0;
      let sum = 0;
      const win50 = Math.round(RATE * 0.1);
      let best = 0;
      let acc = 0;
      for (let i = 0; i < L.length; i++) {
        const a = Math.abs(L[i]);
        const b = Math.abs(R[i]);
        if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) bad++;
        peak = Math.max(peak, a, b);
        const e = (L[i] * L[i] + R[i] * R[i]) / 2;
        sum += e;
        acc += e;
        if (i >= win50) {
          const o = i - win50;
          acc -= (L[o] * L[o] + R[o] * R[o]) / 2;
        }
        if (i >= win50 - 1) best = Math.max(best, acc / win50);
      }
      const db = (x) => (x > 0 ? 10 * Math.log10(x) : -120);
      return { peak, peakDb: 20 * Math.log10(peak || 1e-6), loud: db(best), rms: db(sum / L.length), bad };
    }
    const out = { sfx: {}, music: {} };
    const probe = await render(0.1, () => {});
    void probe;
    // liste des bruitages et des thèmes, lue dans une copie du module
    const names = await new Promise((resolve) => {
      const win = { AudioContext: null, G: {}, addEventListener() {} };
      // eslint-disable-next-line no-new-func
      new Function('window', 'document', 'navigator', 'setInterval', 'clearInterval', 'setTimeout', code)(win, { addEventListener() {} }, {}, () => 0, () => {}, () => 0);
      resolve({ sfx: win.G.Audio.names, themes: win.G.Audio.themes });
    });
    const OPTS = { hit: [{}, { tier: 1 }, { tier: 2 }], hurt: [{}, { big: true }], shatter: [{}, { big: true }], deal: [{ n: 5 }], gold: [{ n: 3 }] };
    for (const n of names.sfx) {
      for (const o of OPTS[n] || [{}]) {
        const key = n + (Object.keys(o).length ? ' ' + JSON.stringify(o) : '');
        out.sfx[key] = await render(n === 'defeat' || n === 'victory' ? 4 : 2.5, (A) => A.sfx(n, o));
      }
    }
    for (const k of names.themes) {
      const secs = 14;
      out.music[k] = await render(secs + 1, (A, advance) => {
        A.theme(k);
        for (let t = 0; t < secs; t += 0.09) advance(t);
      });
    }
    return out;
  }, src);
  await browser.close();

  let failed = 0;
  const fmt = (x) => x.toFixed(1).padStart(6);
  const check = (ok, label) => {
    if (!ok) {
      failed++;
      console.log('ÉCHEC  ' + label);
    }
  };
  console.log('Bruitages (au volume par défaut) : crête dBFS, niveau le plus fort sur 100 ms (dBFS)');
  const louds = [];
  for (const [k, r] of Object.entries(res.sfx)) {
    if (VERBOSE) console.log(`  ${k.padEnd(28)} crête ${fmt(r.peakDb)}   fort ${fmt(r.loud)}`);
    check(r.bad === 0, `${k} : valeurs invalides`);
    check(r.peak > 0.003, `${k} : silencieux`);
    check(r.peak < 0.99, `${k} : sature (crête ${r.peakDb.toFixed(1)} dBFS)`);
    louds.push(r.loud);
  }
  console.log('Musique (14 s) : crête dBFS, niveau moyen (dBFS)');
  const ms = [];
  for (const [k, r] of Object.entries(res.music)) {
    if (VERBOSE) console.log(`  ${k.padEnd(28)} crête ${fmt(r.peakDb)}   moyen ${fmt(r.rms)}`);
    check(r.bad === 0, `${k} : valeurs invalides`);
    check(r.rms > -45, `${k} : presque muet (${r.rms.toFixed(1)} dBFS)`);
    check(r.peak < 0.99, `${k} : sature (crête ${r.peakDb.toFixed(1)} dBFS)`);
    ms.push(r.rms);
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  console.log(`  ${Object.keys(res.sfx).length} bruitages : niveau médian ${med(louds).toFixed(1)} dBFS (de ${Math.min(...louds).toFixed(1)} à ${Math.max(...louds).toFixed(1)})`);
  console.log(`  ${Object.keys(res.music).length} thèmes : niveau moyen médian ${med(ms).toFixed(1)} dBFS (de ${Math.min(...ms).toFixed(1)} à ${Math.max(...ms).toFixed(1)})`);
  // la musique doit laisser la place aux effets
  check(med(ms) < med(louds) - 3, 'la musique couvre les effets');
  console.log(failed ? `${failed} problème(s) de son.` : 'Son : tout est audible, rien ne sature.');
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
