/* Charge les données et le moteur du jeu web (js/) dans un bac à sable Node.
 * Math.random peut être remplacé par un générateur à graine (setSeed) pour des traces reproductibles. */
'use strict';
const path = require('path');
const vm = require('vm');
const fs = require('fs');

const WEB = path.join(__dirname, '..', '..', 'js');

/** Générateur mulberry32, identique à G.rng (js/engine.js) et à scripts/core/rng.gd. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadWeb(files) {
  const window = {};
  const store = {};
  let gen = Math.random;
  const SeededMath = Object.create(Math);
  SeededMath.random = () => gen();
  const ctx = {
    window, Math: SeededMath, JSON, console, Date, Object, btoa, atob, escape, unescape, encodeURIComponent, decodeURIComponent,
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
  };
  vm.createContext(ctx);
  for (const f of files || ['data.js', 'engine.js', 'meta.js']) {
    vm.runInContext(fs.readFileSync(path.join(WEB, f), 'utf8'), ctx, { filename: f });
  }
  const G = window.G;
  G.UI = { toast() {} };
  G.setSeed = (seed) => {
    gen = mulberry32(seed);
  };
  G.unseed = () => {
    gen = Math.random;
  };
  return G;
}

module.exports = { loadWeb, mulberry32, WEB };
