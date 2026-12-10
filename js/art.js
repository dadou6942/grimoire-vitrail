/* Grimoire de Vitrail — générateur de vitraux
 * Chaque image est un pavage de cellules de verre (Voronoï) cerclées de plomb.
 * Un motif vectoriel découpe les cellules en régions (fond, sujet, détail, éclat),
 * puis la grisaille peint les traits (visages, plis) par-dessus. */
(function (G) {
  'use strict';

  // Safari avant la version 16 (iPad restés sous iPadOS 15…) ne connaît pas roundRect :
  // on le fournit, sinon certains vitraux (héros, ennemis) ne peuvent pas être dessinés.
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      let rad = Array.isArray(r) ? r[0] || 0 : r || 0;
      rad = Math.max(0, Math.min(rad, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + rad, y);
      this.lineTo(x + w - rad, y);
      this.arcTo(x + w, y, x + w, y + rad, rad);
      this.lineTo(x + w, y + h - rad);
      this.arcTo(x + w, y + h, x + w - rad, y + h, rad);
      this.lineTo(x + rad, y + h);
      this.arcTo(x, y + h, x, y + h - rad, rad);
      this.lineTo(x, y + rad);
      this.arcTo(x, y, x + rad, y, rad);
      this.closePath();
    };
  }

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const PAL = {
    rubis: ['#6e0a16', '#951222', '#bd1d30', '#e0384b'],
    saphir: ['#0b2563', '#143a92', '#1f53bd', '#3b78de'],
    or: ['#8f620c', '#bb8719', '#dcae34', '#f5d77a'],
    emeraude: ['#0a442c', '#116540', '#1c8655', '#36ad74'],
    amethyste: ['#371462', '#511f88', '#6c31ad', '#9459d3'],
    ambre: ['#8d3d0d', '#b85715', '#d97724', '#f0a145'],
    os: ['#9d947d', '#bdb59c', '#d8d1b7', '#efe9d4'],
    nuit: ['#0b1024', '#121a36', '#1a2449', '#25305d'],
    braise: ['#ffcf6b', '#ffe39a', '#fff2c8', '#ffb347'],
    sang: ['#ff4a4a', '#ff7a5a', '#ffb08a', '#ff3030'],
    ciel: ['#9fd8ff', '#c9ecff', '#e9f8ff', '#7cc4ff'],
    ombre: ['#0c0709', '#150b0e', '#1d1015', '#28141c'],
  };
  const PALRGB = {};
  for (const k in PAL) PALRGB[k] = PAL[k].map(hex);

  const hash = (a, b, c) => {
    let h = (a * 374761393 + b * 668265263 + (c || 0) * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // ------------------------------------------------------------------ motifs
  // Chaque motif dessine dans une boîte 100 x 100 avec trois « encres » :
  // A = sujet, B = détail, C = éclat lumineux. paint() = grisaille.
  const M = {};
  const A = '#ff0000';
  const B = '#00ff00';
  const C = '#0000ff';

  function poly(x, pts, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
    x.closePath();
    x.fill();
  }
  function circ(x, cx, cy, r, col) {
    x.fillStyle = col;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  }
  function ell(x, cx, cy, rx, ry, col, rot) {
    x.fillStyle = col;
    x.beginPath();
    x.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2);
    x.fill();
  }
  function rect(x, a, b, w, h, col) {
    x.fillStyle = col;
    x.fillRect(a, b, w, h);
  }
  function ring(x, cx, cy, r1, r2, col) {
    x.fillStyle = col;
    x.beginPath();
    x.arc(cx, cy, r2, 0, Math.PI * 2);
    x.arc(cx, cy, r1, 0, Math.PI * 2, true);
    x.fill();
  }
  function line(x, pts) {
    x.beginPath();
    x.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
    x.stroke();
  }
  function rot(x, cx, cy, a, fn) {
    x.save();
    x.translate(cx, cy);
    x.rotate(a);
    x.translate(-cx, -cy);
    fn();
    x.restore();
  }

  function sword(x, cx, cy, s, a) {
    rot(x, cx, cy, a || 0, () => {
      x.save();
      x.translate(cx, cy);
      x.scale(s, s);
      x.translate(-50, -50);
      poly(x, [50, 6, 56, 16, 56, 63, 44, 63, 44, 16], A);
      rect(x, 30, 63, 40, 7, B);
      rect(x, 46.5, 70, 7, 16, B);
      circ(x, 50, 90, 5.5, C);
      circ(x, 50, 66.5, 3, C);
      x.restore();
    });
  }
  function shieldShape(x, inset, col) {
    const i = inset;
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(22 + i, 14 + i);
    x.lineTo(78 - i, 14 + i);
    x.lineTo(78 - i, 48);
    x.quadraticCurveTo(76 - i, 76 - i * 0.5, 50, 92 - i * 1.4);
    x.quadraticCurveTo(24 + i, 76 - i * 0.5, 22 + i, 48);
    x.closePath();
    x.fill();
  }
  function flameShape(x, cx, by, w, h, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx, by - h);
    x.bezierCurveTo(cx + w * 0.2, by - h * 0.6, cx + w, by - h * 0.55, cx + w * 0.55, by);
    x.quadraticCurveTo(cx, by + w * 0.35, cx - w * 0.55, by);
    x.bezierCurveTo(cx - w, by - h * 0.5, cx - w * 0.1, by - h * 0.5, cx, by - h);
    x.fill();
  }

  M.sword = { draw: (x) => sword(x, 50, 50, 1, 0.0), paint: (x) => line(x, [50, 14, 50, 60]) };
  M.swords = {
    draw: (x) => {
      sword(x, 50, 50, 0.95, -0.62);
      sword(x, 50, 50, 0.95, 0.62);
    },
  };
  M.shield = {
    draw: (x) => {
      shieldShape(x, 0, B);
      shieldShape(x, 6, A);
      poly(x, [50, 30, 55, 45, 70, 50, 55, 55, 50, 72, 45, 55, 30, 50, 45, 45], C);
    },
  };
  M.shieldSword = {
    draw: (x) => {
      sword(x, 50, 50, 1.05, 0.78);
      x.save();
      x.translate(50, 54);
      x.scale(0.72, 0.72);
      x.translate(-50, -50);
      shieldShape(x, 0, B);
      shieldShape(x, 6, A);
      circ(x, 50, 47, 9, C);
      x.restore();
    },
  };
  M.shieldFlame = {
    draw: (x) => {
      flameShape(x, 50, 96, 44, 92, C);
      x.save();
      x.translate(50, 56);
      x.scale(0.7, 0.7);
      x.translate(-50, -50);
      shieldShape(x, 0, B);
      shieldShape(x, 6, A);
      x.restore();
    },
  };
  M.flame = {
    draw: (x) => {
      flameShape(x, 50, 90, 36, 82, A);
      flameShape(x, 52, 90, 22, 54, B);
      flameShape(x, 51, 90, 11, 28, C);
    },
  };
  M.shard = {
    draw: (x) => {
      poly(x, [50, 4, 64, 40, 54, 96, 38, 46], A);
      poly(x, [50, 4, 38, 46, 30, 30], B);
      poly(x, [64, 40, 82, 58, 54, 96], B);
      poly(x, [38, 46, 18, 70, 54, 96], A);
      poly(x, [50, 22, 56, 42, 48, 60, 44, 42], C);
    },
  };
  M.tower = {
    draw: (x) => {
      rect(x, 30, 32, 40, 62, A);
      for (let i = 0; i < 4; i++) rect(x, 28 + i * 12, 22, 8, 12, A);
      poly(x, [26, 34, 74, 34, 70, 40, 30, 40], B);
      x.fillStyle = C;
      x.beginPath();
      x.moveTo(43, 94);
      x.lineTo(43, 72);
      x.quadraticCurveTo(50, 60, 57, 72);
      x.lineTo(57, 94);
      x.fill();
      rect(x, 46, 48, 8, 12, C);
    },
  };
  M.fist = {
    draw: (x) => {
      rect(x, 30, 62, 40, 30, B);
      x.fillStyle = A;
      x.beginPath();
      x.roundRect(24, 22, 52, 44, 12);
      x.fill();
      for (let i = 0; i < 4; i++) {
        x.fillStyle = B;
        x.beginPath();
        x.roundRect(27 + i * 12, 18, 11, 20, 5);
        x.fill();
      }
      ell(x, 70, 48, 9, 14, A, 0.4);
      circ(x, 50, 78, 5, C);
    },
  };
  M.lance = {
    draw: (x) => {
      rot(x, 50, 50, 0.55, () => {
        rect(x, 47.5, 20, 5, 76, B);
        poly(x, [50, 2, 58, 24, 50, 30, 42, 24], A);
        poly(x, [52, 32, 82, 38, 72, 46, 82, 54, 52, 52], C);
      });
    },
  };
  M.candle = {
    draw: (x) => {
      rect(x, 38, 42, 24, 46, A);
      ell(x, 50, 42, 12, 4, A);
      poly(x, [26, 88, 74, 88, 66, 96, 34, 96], B);
      flameShape(x, 50, 36, 9, 28, C);
    },
    paint: (x) => line(x, [44, 50, 44, 80]),
  };
  M.crown = {
    draw: (x) => {
      poly(x, [16, 74, 18, 30, 34, 52, 50, 22, 66, 52, 82, 30, 84, 74], A);
      rect(x, 16, 72, 68, 14, B);
      circ(x, 50, 79, 5, C);
      circ(x, 30, 79, 3.5, C);
      circ(x, 70, 79, 3.5, C);
      circ(x, 50, 24, 4, C);
      circ(x, 18, 30, 3.5, C);
      circ(x, 82, 30, 3.5, C);
    },
  };
  M.hand = {
    draw: (x) => {
      ring(x, 50, 46, 30, 40, B);
      x.fillStyle = A;
      x.beginPath();
      x.roundRect(32, 44, 36, 40, 10);
      x.fill();
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        x.roundRect(32 + i * 9.2, 14 + Math.abs(1.5 - i) * 5, 8.5, 36, 4);
        x.fill();
      }
      ell(x, 30, 58, 6, 14, A, -0.6);
      circ(x, 50, 64, 5, C);
    },
  };
  M.sun = {
    draw: (x) => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r1 = 26;
        const r2 = i % 2 ? 40 : 47;
        poly(x, [50 + Math.cos(a - 0.12) * r1, 50 + Math.sin(a - 0.12) * r1, 50 + Math.cos(a) * r2, 50 + Math.sin(a) * r2, 50 + Math.cos(a + 0.12) * r1, 50 + Math.sin(a + 0.12) * r1], i % 2 ? B : A);
      }
      circ(x, 50, 50, 24, C);
    },
    paint: (x) => {
      x.beginPath();
      x.arc(42, 46, 2, 0, Math.PI * 2);
      x.arc(58, 46, 2, 0, Math.PI * 2);
      x.stroke();
      line(x, [43, 58, 50, 61, 57, 58]);
    },
  };
  M.axe = {
    draw: (x) => {
      rot(x, 50, 50, -0.5, () => {
        rect(x, 47, 10, 6, 86, B);
        x.fillStyle = A;
        x.beginPath();
        x.moveTo(52, 14);
        x.quadraticCurveTo(92, 18, 86, 52);
        x.quadraticCurveTo(70, 40, 52, 44);
        x.fill();
        circ(x, 50, 92, 4, C);
      });
    },
  };
  M.chalice = {
    draw: (x) => {
      x.fillStyle = B;
      x.beginPath();
      x.moveTo(24, 18);
      x.lineTo(76, 18);
      x.quadraticCurveTo(74, 56, 54, 60);
      x.lineTo(54, 78);
      x.lineTo(68, 90);
      x.lineTo(32, 90);
      x.lineTo(46, 78);
      x.lineTo(46, 60);
      x.quadraticCurveTo(26, 56, 24, 18);
      x.fill();
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(30, 24);
      x.lineTo(70, 24);
      x.quadraticCurveTo(68, 50, 50, 52);
      x.quadraticCurveTo(32, 50, 30, 24);
      x.fill();
      circ(x, 50, 70, 4, C);
      circ(x, 50, 10, 6, C);
    },
  };
  M.heart = {
    draw: (x) => {
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(50, 90);
      x.bezierCurveTo(10, 62, 8, 30, 30, 22);
      x.bezierCurveTo(42, 18, 50, 28, 50, 34);
      x.bezierCurveTo(50, 28, 58, 18, 70, 22);
      x.bezierCurveTo(92, 30, 90, 62, 50, 90);
      x.fill();
      flameShape(x, 50, 30, 8, 26, C);
      ring(x, 50, 54, 22, 26, B);
    },
  };
  M.bell = {
    draw: (x) => {
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(50, 12);
      x.bezierCurveTo(26, 14, 30, 40, 24, 70);
      x.lineTo(16, 80);
      x.lineTo(84, 80);
      x.lineTo(76, 70);
      x.bezierCurveTo(70, 40, 74, 14, 50, 12);
      x.fill();
      rect(x, 16, 76, 68, 6, B);
      circ(x, 50, 88, 7, C);
      rect(x, 44, 4, 12, 10, B);
    },
    paint: (x) => line(x, [32, 56, 68, 56]),
  };
  M.eye = {
    draw: (x) => {
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(8, 50);
      x.quadraticCurveTo(50, 8, 92, 50);
      x.quadraticCurveTo(50, 92, 8, 50);
      x.fill();
      circ(x, 50, 50, 18, B);
      circ(x, 50, 50, 8, C);
    },
    paint: (x) => {
      x.beginPath();
      x.arc(50, 50, 4, 0, Math.PI * 2);
      x.fill();
    },
  };
  M.rose = {
    draw: (x) => {
      circ(x, 50, 50, 44, B);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ell(x, 50 + Math.cos(a) * 26, 50 + Math.sin(a) * 26, 13, 8, A, a);
      }
      circ(x, 50, 50, 13, C);
    },
  };
  M.drop = {
    draw: (x) => {
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(50, 6);
      x.bezierCurveTo(60, 30, 80, 50, 78, 66);
      x.bezierCurveTo(76, 90, 24, 90, 22, 66);
      x.bezierCurveTo(20, 50, 40, 30, 50, 6);
      x.fill();
      ell(x, 40, 64, 6, 10, C, 0.4);
    },
  };
  M.skull = {
    draw: (x) => {
      circ(x, 50, 42, 30, A);
      x.fillStyle = A;
      x.beginPath();
      x.roundRect(32, 56, 36, 28, 6);
      x.fill();
      ell(x, 38, 46, 8, 10, C);
      ell(x, 62, 46, 8, 10, C);
      poly(x, [50, 58, 55, 68, 45, 68], B);
    },
    paint: (x) => {
      for (let i = 0; i < 5; i++) line(x, [38 + i * 6, 74, 38 + i * 6, 84]);
    },
  };
  M.feather = {
    draw: (x) => {
      rot(x, 50, 50, 0.5, () => {
        x.fillStyle = A;
        x.beginPath();
        x.moveTo(50, 4);
        x.bezierCurveTo(78, 24, 70, 64, 52, 82);
        x.bezierCurveTo(34, 64, 24, 26, 50, 4);
        x.fill();
        rect(x, 48.5, 12, 3, 86, B);
        circ(x, 50, 96, 3, C);
      });
    },
  };
  M.coin = {
    draw: (x) => {
      circ(x, 50, 50, 40, B);
      circ(x, 50, 50, 31, A);
      poly(x, [50, 28, 56, 44, 72, 50, 56, 56, 50, 72, 44, 56, 28, 50, 44, 44], C);
    },
  };
  M.hourglass = {
    draw: (x) => {
      rect(x, 22, 8, 56, 8, B);
      rect(x, 22, 84, 56, 8, B);
      poly(x, [28, 16, 72, 16, 54, 50, 72, 84, 28, 84, 46, 50], A);
      poly(x, [36, 84, 64, 84, 50, 64], C);
      poly(x, [40, 26, 60, 26, 50, 42], C);
    },
  };
  M.book = {
    draw: (x) => {
      poly(x, [6, 30, 50, 24, 94, 30, 94, 82, 50, 76, 6, 82], B);
      poly(x, [12, 30, 48, 26, 48, 72, 12, 76], A);
      poly(x, [52, 26, 88, 30, 88, 76, 52, 72], A);
      circ(x, 50, 18, 8, C);
    },
    paint: (x) => {
      for (let i = 0; i < 5; i++) {
        line(x, [18, 38 + i * 7, 42, 35 + i * 7]);
        line(x, [58, 35 + i * 7, 82, 38 + i * 7]);
      }
    },
  };
  M.key = {
    draw: (x) => {
      rot(x, 50, 50, -0.7, () => {
        ring(x, 50, 22, 9, 17, B);
        rect(x, 46, 36, 8, 56, B);
        rect(x, 54, 72, 14, 7, B);
        rect(x, 54, 84, 10, 7, B);
        circ(x, 50, 22, 9, C);
      });
    },
  };
  M.star = {
    draw: (x) => {
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI / 2 + (i / 16) * Math.PI * 2;
        const r = i % 2 ? 16 : i % 4 === 0 ? 46 : 30;
        pts.push(50 + Math.cos(ang) * r, 50 + Math.sin(ang) * r);
      }
      poly(x, pts, A);
      circ(x, 50, 50, 13, C);
      for (let i = 0; i < 6; i++) circ(x, 50 + Math.cos(i) * 40, 50 + Math.sin(i * 1.7) * 40, 2.5, B);
    },
  };
  M.moon = {
    draw: (x) => {
      circ(x, 50, 50, 38, A);
      circ(x, 64, 42, 32, '#000000');
      circ(x, 30, 30, 4, C);
    },
  };

  M.flask = {
    draw: (x) => {
      rect(x, 42, 10, 16, 8, B);
      rect(x, 44, 18, 12, 14, A);
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(44, 30);
      x.lineTo(56, 30);
      x.bezierCurveTo(80, 42, 84, 66, 76, 80);
      x.quadraticCurveTo(50, 98, 24, 80);
      x.bezierCurveTo(16, 66, 20, 42, 44, 30);
      x.fill();
      x.fillStyle = C;
      x.beginPath();
      x.moveTo(24, 62);
      x.quadraticCurveTo(50, 54, 78, 62);
      x.quadraticCurveTo(80, 74, 74, 80);
      x.quadraticCurveTo(50, 94, 26, 80);
      x.quadraticCurveTo(20, 72, 24, 62);
      x.fill();
      ell(x, 34, 50, 4, 8, B, 0.4);
    },
  };
  M.door = {
    draw: (x) => {
      x.fillStyle = B;
      x.beginPath();
      x.moveTo(18, 96);
      x.lineTo(18, 40);
      x.quadraticCurveTo(50, 0, 82, 40);
      x.lineTo(82, 96);
      x.fill();
      x.fillStyle = A;
      x.beginPath();
      x.moveTo(26, 96);
      x.lineTo(26, 42);
      x.quadraticCurveTo(50, 10, 74, 42);
      x.lineTo(74, 96);
      x.fill();
      circ(x, 64, 64, 4, C);
    },
  };

  // ------------------------------------------------------------------ figures (ennemis, héros)
  // boîte 100 x 120, sujet centré, pieds en bas
  function robe(x, cx, top, bottom, wTop, wBot, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx - wTop, top);
    x.lineTo(cx + wTop, top);
    x.quadraticCurveTo(cx + wBot * 0.8, (top + bottom) / 2, cx + wBot, bottom);
    for (let i = 4; i >= -4; i--) x.lineTo(cx + (wBot * i) / 4, bottom - (i % 2 ? 5 : 0));
    x.quadraticCurveTo(cx - wBot * 0.8, (top + bottom) / 2, cx - wTop, top);
    x.fill();
  }
  function hood(x, cx, cy, r, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx, cy - r * 1.6);
    x.quadraticCurveTo(cx + r * 1.2, cy - r * 0.8, cx + r * 1.1, cy + r);
    x.lineTo(cx - r * 1.1, cy + r);
    x.quadraticCurveTo(cx - r * 1.2, cy - r * 0.8, cx, cy - r * 1.6);
    x.fill();
  }
  function wings(x, cx, cy, span, n, col, col2, up) {
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + side * (0.35 + (i / n) * 1.25) * (up ? 0.9 : 1.1);
        const len = span * (1 - i * 0.08);
        const ex = cx + Math.cos(a) * len;
        const ey = cy + Math.sin(a) * len * 0.9 + i * 2;
        const nx = Math.cos(a + Math.PI / 2) * 4.5;
        const ny = Math.sin(a + Math.PI / 2) * 4.5;
        poly(x, [cx + nx, cy + ny, ex + nx * 0.4, ey + ny * 0.4, ex + Math.cos(a) * 5, ey + Math.sin(a) * 5, ex - nx * 0.4, ey - ny * 0.4, cx - nx, cy - ny], i % 2 ? col2 : col);
      }
    }
  }
  function eyes(x, cx, cy, gap, r, col) {
    ell(x, cx - gap, cy, r, r * 0.7, col);
    ell(x, cx + gap, cy, r, r * 0.7, col);
  }

  const F = {};
  // Le Fossoyeur : silhouette encapuchonnée, pelle plantée dans un tertre
  // La Rosace noire : un vitrail rond qui regarde, entouré de pétales
  // héros
  F.knight = {
    draw: (x) => {
      robe(x, 50, 48, 118, 20, 30, B);
      x.fillStyle = A;
      x.beginPath();
      x.roundRect(36, 14, 28, 34, 11);
      x.fill();
      poly(x, [50, 0, 56, 14, 44, 14], C);
      rect(x, 40, 28, 20, 3, '#000000');
      rect(x, 48, 24, 4, 16, '#000000');
      x.save();
      x.translate(50, 82);
      x.scale(0.55, 0.55);
      x.translate(-50, -50);
      shieldShape(x, 0, B);
      shieldShape(x, 6, A);
      poly(x, [50, 30, 55, 45, 70, 50, 55, 55, 50, 72, 45, 55, 30, 50, 45, 45], C);
      x.restore();
      sword(x, 82, 70, 0.55, 0.15);
    },
  };
  F.witch = {
    draw: (x) => {
      robe(x, 50, 46, 118, 16, 34, A);
      poly(x, [24, 34, 54, -2, 62, 18, 76, 34], B);
      circ(x, 50, 40, 9, B);
      eyes(x, 50, 40, 4, 1.8, C);
      circ(x, 22, 76, 8, C);
      rect(x, 76, 30, 3, 88, B);
    },
  };
  F.bleeder = {};
  F.bleeder.draw = (x) => {
    robe(x, 50, 46, 118, 20, 32, A);
    hood(x, 50, 34, 16, A);
    ell(x, 50, 38, 9, 11, B);
    eyes(x, 50, 37, 4, 2, C);
    x.save();
    x.translate(50, 80);
    x.scale(0.3, 0.3);
    x.translate(-50, -50);
    M.drop.draw(x);
    x.restore();
    poly(x, [74, 44, 92, 20, 86, 50], B);
  };

  // ---- ennemis de la version 1.6
  const rr = (x, a, b, w, h, r, col) => {
    x.fillStyle = col;
    x.beginPath();
    x.roundRect(a, b, w, h, r);
    x.fill();
  };
  const path = (x, col, fn) => {
    x.fillStyle = col;
    x.beginPath();
    fn();
    x.closePath();
    x.fill();
  };
  // ---- monstres (v2.1) : silhouettes sombres (encre D = ombre), éclats lumineux (C), crocs et griffes (B)
  const D = '#ff00ff';
  const fangsDown = (x, x0, x1, y, n, h, col) => {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) poly(x, [x0 + i * w, y, x0 + (i + 1) * w, y, x0 + (i + 0.5) * w, y + h * (i % 2 ? 0.65 : 1)], col);
  };
  const fangsUp = (x, x0, x1, y, n, h, col) => {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) poly(x, [x0 + i * w, y, x0 + (i + 1) * w, y, x0 + (i + 0.5) * w, y - h * (i % 2 ? 1 : 0.65)], col);
  };
  const talons = (x, cx, cy, dir, n, len, col) => {
    for (let i = 0; i < n; i++) {
      const a = dir + (i - (n - 1) / 2) * 0.34;
      const ex = cx + Math.cos(a) * len - Math.sin(a) * 2.5;
      const ey = cy + Math.sin(a) * len + Math.cos(a) * 2.5;
      poly(x, [cx - Math.sin(a) * 2.6, cy + Math.cos(a) * 2.6, ex, ey, cx + Math.sin(a) * 2.6, cy - Math.cos(a) * 2.6], col);
    }
  };
  const horn = (x, bx, by, tx, ty, w, col, bend) => {
    const dx = tx - bx;
    const dy = ty - by;
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * (bend || 1);
    const ny = (dx / l) * (bend || 1);
    const mx = bx + dx * 0.5 + nx * 6;
    const my = by + dy * 0.5 + ny * 6;
    poly(x, [bx - nx * w, by - ny * w, mx - nx * w * 0.6, my - ny * w * 0.6, tx, ty, mx + nx * w * 0.5, my + ny * w * 0.5, bx + nx * w, by + ny * w], col);
  };
  const slits = (x, cx, cy, gap, r, col) => {
    poly(x, [cx - gap - r, cy - r * 0.7, cx - gap + r, cy + r * 0.2, cx - gap - r * 0.2, cy + r * 0.6], col);
    poly(x, [cx + gap + r, cy - r * 0.7, cx + gap - r, cy + r * 0.2, cx + gap + r * 0.2, cy + r * 0.6], col);
  };
  const maw = (x, cx, cy, w, h, teeth, col) => {
    ell(x, cx, cy, w / 2, h / 2, D);
    fangsDown(x, cx - w / 2 + 1.5, cx + w / 2 - 1.5, cy - h / 2 + 1, teeth, h * 0.5, col);
    fangsUp(x, cx - w / 2 + 3, cx + w / 2 - 3, cy + h / 2 - 1, Math.max(2, teeth - 1), h * 0.4, col);
  };

  F.ghoul = {
    draw: (x) => {
      poly(x, [26, 60, 62, 38, 82, 64, 72, 118, 34, 118, 28, 88], D);
      poly(x, [34, 64, 60, 48, 74, 68, 66, 108, 42, 108], A);
      for (let i = 0; i < 4; i++) poly(x, [42 + i, 68 + i * 9, 66, 62 + i * 9, 66, 66 + i * 9, 43 + i, 72 + i * 9], B);
      poly(x, [28, 58, 6, 98, 2, 118, 16, 116, 20, 100, 40, 72], A);
      poly(x, [78, 60, 94, 94, 98, 118, 84, 114, 80, 98, 66, 72], A);
      talons(x, 9, 116, Math.PI / 2, 4, 13, B);
      talons(x, 91, 116, Math.PI / 2, 4, 13, B);
      ell(x, 52, 34, 20, 17, A);
      maw(x, 52, 44, 24, 17, 5, B);
      slits(x, 52, 28, 8, 4.6, C);
    },
    paint: (x) => { line(x, [46, 80, 56, 76]); line(x, [44, 92, 58, 88]); line(x, [30, 24, 38, 18]); },
  };
  F.hooded = {
    draw: (x) => {
      robe(x, 50, 40, 118, 22, 42, D);
      robe(x, 50, 48, 116, 14, 30, A);
      hood(x, 50, 33, 21, A);
      ell(x, 50, 38, 11.5, 14, D);
      slits(x, 50, 37, 4.5, 3, C);
      poly(x, [28, 60, 6, 88, 18, 92, 40, 72], A);
      poly(x, [72, 60, 94, 88, 82, 92, 60, 72], A);
      talons(x, 12, 90, Math.PI * 0.75, 4, 11, B);
      talons(x, 88, 90, Math.PI * 0.25, 4, 11, B);
      rect(x, 49, 66, 2, 20, B);
      circ(x, 50, 94, 8, B);
      circ(x, 50, 94, 4, C);
    },
    paint: (x) => { line(x, [38, 100, 34, 116]); line(x, [62, 100, 66, 116]); },
  };
  F.swarm = {
    draw: (x) => {
      const r = G.rng(42);
      for (let i = 0; i < 46; i++) {
        const a = r() * Math.PI * 2;
        const d = 10 + r() * 44;
        const cx = 50 + Math.cos(a) * d;
        const cy = 62 + Math.sin(a) * d * 1.02;
        const s = 3.5 + r() * 6;
        poly(x, [cx, cy - s, cx + s * 0.8, cy, cx, cy + s * 1.2, cx - s * 0.8, cy], i % 3 ? D : i % 2 ? A : C);
      }
      ell(x, 50, 56, 20, 24, D);
      ell(x, 50, 52, 15, 17, B);
      ell(x, 50, 66, 10, 8, B);
      ell(x, 43, 52, 5, 6, D);
      ell(x, 57, 52, 5, 6, D);
      circ(x, 43, 53, 2.4, C);
      circ(x, 57, 53, 2.4, C);
      poly(x, [50, 58, 47, 64, 53, 64], D);
      fangsDown(x, 41, 59, 68, 6, 6, D);
    },
    paint: (x) => { line(x, [38, 40, 46, 36]); line(x, [62, 40, 54, 36]); },
  };
  F.gargoyle = {
    draw: (x) => {
      poly(x, [46, 60, 0, 18, 8, 44, 0, 60, 18, 66, 10, 90, 40, 82], D);
      poly(x, [54, 60, 100, 18, 92, 44, 100, 60, 82, 66, 90, 90, 60, 82], D);
      poly(x, [46, 62, 10, 28, 14, 48, 8, 62, 24, 68, 40, 80], A);
      poly(x, [54, 62, 90, 28, 86, 48, 92, 62, 76, 68, 60, 80], A);
      ell(x, 50, 84, 24, 28, D);
      ell(x, 50, 80, 17, 20, A);
      ell(x, 50, 44, 19, 16, D);
      ell(x, 50, 42, 15, 12.5, A);
      horn(x, 38, 34, 22, 4, 4.5, B, -1);
      horn(x, 62, 34, 78, 4, 4.5, B, 1);
      slits(x, 50, 40, 7, 4.4, C);
      maw(x, 50, 51, 19, 9, 5, B);
      talons(x, 30, 108, Math.PI / 2, 3, 10, B);
      talons(x, 70, 108, Math.PI / 2, 3, 10, B);
      rect(x, 20, 108, 60, 10, A);
    },
    paint: (x) => { line(x, [50, 70, 50, 96]); line(x, [14, 40, 30, 62]); line(x, [86, 40, 70, 62]); },
  };
  F.rat = {
    draw: (x) => {
      poly(x, [14, 40, 4, 8, 28, 22], D);
      poly(x, [86, 40, 96, 8, 72, 22], D);
      ell(x, 17, 24, 8, 10, A);
      ell(x, 83, 24, 8, 10, A);
      robe(x, 50, 62, 118, 22, 40, D);
      robe(x, 50, 70, 116, 14, 28, A);
      ell(x, 50, 40, 25, 24, D);
      ell(x, 50, 40, 21, 20, A);
      poly(x, [38, 48, 62, 48, 50, 76], A);
      circ(x, 50, 74, 4.5, D);
      slits(x, 50, 34, 11, 5, C);
      rect(x, 44, 62, 5, 14, B);
      rect(x, 51, 62, 5, 14, B);
      poly(x, [14, 56, 0, 54, 8, 60], B);
      poly(x, [86, 56, 100, 54, 92, 60], B);
      poly(x, [60, 108, 92, 96, 98, 78, 92, 92, 66, 100], A);
    },
    paint: (x) => { line(x, [32, 52, 16, 50]); line(x, [68, 52, 84, 50]); line(x, [32, 58, 18, 62]); line(x, [68, 58, 82, 62]); },
  };
  F.reader = {
    draw: (x) => {
      robe(x, 50, 36, 118, 22, 40, D);
      robe(x, 50, 44, 116, 15, 31, A);
      hood(x, 50, 32, 20, A);
      ell(x, 50, 36, 12, 15, D);
      rect(x, 37, 30, 26, 5, B);
      ell(x, 44, 32.5, 2.4, 1.2, C);
      ell(x, 56, 32.5, 2.4, 1.2, C);
      maw(x, 50, 46, 12, 5, 4, B);
      poly(x, [20, 66, 50, 58, 80, 66, 80, 106, 50, 98, 20, 106], B);
      poly(x, [24, 70, 48, 64, 48, 94, 24, 100], A);
      poly(x, [76, 70, 52, 64, 52, 94, 76, 100], A);
      maw(x, 50, 80, 20, 14, 5, C);
      talons(x, 18, 108, Math.PI * 0.6, 4, 10, B);
      talons(x, 82, 108, Math.PI * 0.4, 4, 10, B);
    },
    paint: (x) => { line(x, [28, 76, 44, 74]); line(x, [28, 84, 44, 82]); line(x, [56, 74, 72, 76]); },
  };
  F.candles = {
    draw: (x) => {
      path(x, D, () => { x.moveTo(24, 118); x.lineTo(20, 60); x.quadraticCurveTo(50, 40, 80, 60); x.lineTo(76, 118); });
      path(x, A, () => { x.moveTo(32, 118); x.lineTo(30, 68); x.quadraticCurveTo(50, 54, 70, 68); x.lineTo(68, 118); });
      for (let i = 0; i < 4; i++) poly(x, [32 + i * 10, 66, 38 + i * 10, 66, 35 + i * 10, 88 + (i % 2) * 14], B);
      rect(x, 40, 22, 20, 36, B);
      flameShape(x, 50, 22, 12, 22, C);
      ell(x, 50, 44, 11, 14, D);
      slits(x, 50, 41, 4, 2.6, C);
      maw(x, 50, 52, 10, 5, 3, B);
      poly(x, [24, 66, 6, 78, 8, 100, 16, 82, 28, 76], A);
      poly(x, [76, 66, 94, 78, 92, 100, 84, 82, 72, 76], A);
      rect(x, 3, 56, 7, 26, B);
      flameShape(x, 6.5, 56, 6, 12, C);
      rect(x, 90, 56, 7, 26, B);
      flameShape(x, 93.5, 56, 6, 12, C);
    },
    paint: (x) => { line(x, [34, 100, 36, 114]); line(x, [66, 96, 64, 114]); },
  };
  F.skeleton = {
    draw: (x) => {
      ell(x, 50, 24, 17, 18, B);
      poly(x, [38, 36, 62, 36, 58, 46, 42, 46], B);
      ell(x, 43, 24, 5.5, 6.5, D);
      ell(x, 57, 24, 5.5, 6.5, D);
      circ(x, 43, 25, 2.6, C);
      circ(x, 57, 25, 2.6, C);
      poly(x, [50, 30, 47, 37, 53, 37], D);
      fangsDown(x, 42, 58, 42, 6, 5, D);
      path(x, D, () => { x.moveTo(26, 54); x.lineTo(74, 54); x.lineTo(70, 96); x.lineTo(30, 96); });
      for (let i = 0; i < 4; i++) {
        poly(x, [30, 58 + i * 9, 70, 58 + i * 9, 70, 62 + i * 9, 30, 62 + i * 9], B);
      }
      rect(x, 48, 54, 4, 40, B);
      poly(x, [30, 96, 70, 96, 62, 110, 38, 110], B);
      poly(x, [26, 54, 8, 84, 14, 88, 34, 62], B);
      poly(x, [74, 54, 86, 80, 80, 84, 66, 62], B);
      poly(x, [90, 4, 96, 14, 90, 24, 92, 118, 88, 118, 86, 24, 84, 14], A);
      talons(x, 11, 88, Math.PI / 2, 4, 9, A);
      poly(x, [34, 110, 44, 110, 40, 118, 30, 118], A);
      poly(x, [56, 110, 66, 110, 70, 118, 60, 118], A);
    },
  };
  F.knightFoe = {
    draw: (x) => {
      poly(x, [24, 52, 76, 52, 84, 118, 16, 118], D);
      poly(x, [30, 58, 70, 58, 74, 112, 26, 112], A);
      ell(x, 22, 54, 14, 9, A);
      ell(x, 78, 54, 14, 9, A);
      poly(x, [12, 52, 18, 36, 24, 52], B);
      poly(x, [88, 52, 82, 36, 76, 52], B);
      ell(x, 50, 32, 18, 22, D);
      ell(x, 50, 32, 14.5, 19, A);
      rect(x, 38, 28, 24, 5, D);
      slits(x, 50, 31, 5, 3, C);
      poly(x, [44, 8, 56, 8, 50, -4], B);
      poly(x, [38, 40, 62, 40, 62, 52, 38, 52], D);
      for (let i = 0; i < 4; i++) rect(x, 40 + i * 6, 42, 3, 8, B);
      path(x, B, () => { x.moveTo(6, 66); x.lineTo(30, 66); x.lineTo(30, 92); x.lineTo(18, 108); x.lineTo(6, 92); });
      circ(x, 18, 82, 6, C);
      poly(x, [88, 0, 96, 12, 92, 112, 84, 112, 80, 12], B);
      rect(x, 76, 100, 24, 6, A);
    },
    paint: (x) => { line(x, [50, 60, 50, 108]); line(x, [34, 70, 44, 86]); line(x, [66, 70, 56, 86]); },
  };
  F.boneMother = {
    draw: (x) => {
      ring(x, 50, 24, 20, 24, C);
      for (let i = -3; i <= 3; i++) poly(x, [50 + i * 7 - 2, 6, 50 + i * 7 + 2, 6, 50 + i * 8, -6], B);
      path(x, D, () => { x.moveTo(30, 44); x.lineTo(70, 44); x.lineTo(84, 118); x.lineTo(16, 118); });
      for (let i = 0; i < 5; i++) {
        poly(x, [32 - i * 2, 52 + i * 10, 68 + i * 2, 52 + i * 10, 68 + i * 2, 57 + i * 10, 32 - i * 2, 57 + i * 10], B);
      }
      rect(x, 48, 48, 4, 66, B);
      ell(x, 50, 28, 14, 16, B);
      ell(x, 44, 27, 4.5, 5.5, D);
      ell(x, 56, 27, 4.5, 5.5, D);
      circ(x, 44, 28, 2.2, C);
      circ(x, 56, 28, 2.2, C);
      fangsDown(x, 42, 58, 38, 7, 5, D);
      for (const s of [-1, 1]) {
        poly(x, [50 + s * 18, 58, 50 + s * 46, 36, 50 + s * 48, 44, 50 + s * 26, 68], A);
        poly(x, [50 + s * 20, 76, 50 + s * 48, 70, 50 + s * 46, 78, 50 + s * 24, 88], A);
        talons(x, 50 + s * 47, 38, s > 0 ? -0.6 : Math.PI + 0.6, 4, 12, B);
        talons(x, 50 + s * 47, 74, s > 0 ? 0.1 : Math.PI - 0.1, 4, 12, B);
      }
    },
    paint: (x) => { line(x, [50, 62, 50, 112]); },
  };
  F.gravedigger = {
    draw: (x) => {
      poly(x, [20, 14, 80, 14, 70, 26, 30, 26], D);
      rect(x, 30, 8, 40, 8, A);
      robe(x, 50, 36, 118, 22, 40, D);
      robe(x, 50, 46, 116, 14, 30, A);
      ell(x, 50, 36, 13, 14, D);
      slits(x, 50, 35, 5, 3.4, C);
      maw(x, 50, 44, 12, 5, 4, B);
      poly(x, [28, 56, 8, 86, 18, 92, 38, 66], A);
      poly(x, [72, 56, 88, 84, 78, 90, 62, 66], A);
      talons(x, 14, 90, Math.PI * 0.7, 4, 10, B);
      poly(x, [88, 6, 92, 6, 92, 100, 88, 100], B);
      path(x, B, () => { x.moveTo(78, 96); x.lineTo(102, 96); x.lineTo(100, 118); x.lineTo(80, 118); });
      ell(x, 50, 108, 14, 6, D);
    },
    paint: (x) => { line(x, [40, 60, 36, 100]); line(x, [60, 60, 64, 100]); },
  };
  F.penitent = {
    draw: (x) => {
      robe(x, 50, 44, 118, 20, 36, D);
      robe(x, 50, 52, 116, 13, 26, A);
      ell(x, 48, 32, 16, 18, D);
      ell(x, 48, 32, 12, 15, B);
      slits(x, 48, 30, 5, 3.2, C);
      maw(x, 48, 40, 10, 5, 3, D);
      poly(x, [34, 14, 62, 14, 58, 22, 38, 22], A);
      poly(x, [66, 56, 98, 24, 100, 32, 72, 66], A);
      poly(x, [98, 24, 90, 12, 96, 10], C);
      poly(x, [34, 56, 6, 28, 4, 38, 28, 66], A);
      poly(x, [6, 28, 12, 14, 14, 26], C);
      for (let i = 0; i < 5; i++) {
        poly(x, [28 + i * 9, 72 + (i % 2) * 6, 30 + i * 9, 90 + (i % 3) * 5, 32 + i * 9, 72], C);
      }
    },
    paint: (x) => { line(x, [40, 70, 36, 112]); line(x, [58, 70, 62, 112]); },
  };
  F.mask = {
    draw: (x) => {
      ell(x, 50, 60, 42, 52, D);
      ell(x, 50, 60, 36, 46, A);
      horn(x, 24, 28, 2, -6, 6, B, -1);
      horn(x, 76, 28, 98, -6, 6, B, 1);
      poly(x, [20, 46, 44, 52, 38, 62, 18, 56], D);
      poly(x, [80, 46, 56, 52, 62, 62, 82, 56], D);
      slits(x, 50, 54, 15, 8, C);
      poly(x, [50, 56, 40, 80, 60, 80], D);
      maw(x, 50, 94, 40, 20, 8, B);
      poly(x, [14, 70, 4, 96, 22, 84], B);
      poly(x, [86, 70, 96, 96, 78, 84], B);
    },
    paint: (x) => { line(x, [30, 38, 40, 40]); line(x, [70, 38, 60, 40]); line(x, [50, 34, 50, 46]); },
  };
  F.nun = {
    draw: (x) => {
      robe(x, 50, 40, 118, 20, 42, D);
      robe(x, 50, 50, 116, 12, 28, A);
      path(x, B, () => { x.moveTo(50, 6); x.quadraticCurveTo(78, 14, 72, 52); x.lineTo(28, 52); x.quadraticCurveTo(22, 14, 50, 6); });
      ell(x, 50, 32, 13, 18, D);
      poly(x, [38, 40, 44, 52, 50, 42, 56, 52, 62, 40, 50, 30], D);
      circ(x, 44, 30, 2, C);
      circ(x, 56, 30, 2, C);
      for (const s of [-1, 1]) {
        poly(x, [50 + s * 14, 56, 50 + s * 42, 70, 50 + s * 46, 92, 50 + s * 38, 90, 50 + s * 30, 76, 50 + s * 10, 66], A);
        talons(x, 50 + s * 42, 92, Math.PI / 2, 5, 15, B);
      }
    },
    paint: (x) => { line(x, [50, 60, 50, 112]); },
  };
  F.hound = {
    draw: (x) => {
      poly(x, [20, 40, 8, 6, 38, 26], D);
      poly(x, [80, 40, 92, 6, 62, 26], D);
      ell(x, 50, 60, 36, 36, D);
      ell(x, 50, 56, 31, 31, A);
      poly(x, [34, 56, 66, 56, 62, 90, 38, 90], D);
      slits(x, 50, 46, 13, 5.5, C);
      poly(x, [50, 52, 44, 62, 56, 62], D);
      maw(x, 50, 78, 34, 22, 7, B);
      poly(x, [14, 56, 22, 78, 28, 60], B);
      poly(x, [86, 56, 78, 78, 72, 60], B);
    },
    paint: (x) => { line(x, [34, 38, 44, 42]); line(x, [66, 38, 56, 42]); },
  };
  F.candleFoe = {
    draw: (x) => {
      rect(x, 30, 30, 40, 80, D);
      rect(x, 34, 34, 32, 76, B);
      flameShape(x, 50, 30, 18, 30, C);
      flameShape(x, 50, 28, 9, 16, B);
      for (let i = 0; i < 4; i++) poly(x, [34 + i * 9, 62, 41 + i * 9, 62, 37 + i * 9, 88 + (i % 2) * 14], A);
      ell(x, 50, 52, 13, 14, D);
      slits(x, 50, 49, 5.5, 3.4, C);
      maw(x, 50, 62, 14, 8, 4, B);
      poly(x, [30, 66, 8, 78, 10, 104, 20, 86, 32, 80], A);
      poly(x, [70, 66, 92, 78, 90, 104, 80, 86, 68, 80], A);
      ell(x, 50, 112, 34, 7, A);
    },
    paint: (x) => { line(x, [40, 90, 42, 106]); line(x, [60, 90, 58, 106]); },
  };
  F.weepingBell = {
    draw: (x) => {
      rect(x, 44, 0, 12, 14, D);
      path(x, D, () => { x.moveTo(30, 12); x.lineTo(70, 12); x.quadraticCurveTo(90, 60, 98, 106); x.lineTo(2, 106); x.quadraticCurveTo(10, 60, 30, 12); });
      path(x, A, () => { x.moveTo(34, 20); x.lineTo(66, 20); x.quadraticCurveTo(82, 62, 88, 98); x.lineTo(12, 98); x.quadraticCurveTo(18, 62, 34, 20); });
      slits(x, 50, 54, 14, 7, C);
      path(x, D, () => { x.moveTo(30, 78); x.lineTo(70, 78); x.lineTo(76, 104); x.lineTo(24, 104); });
      fangsDown(x, 30, 70, 78, 7, 9, B);
      poly(x, [38, 98, 62, 98, 56, 118, 44, 118], C);
      for (let i = 0; i < 3; i++) poly(x, [24 + i * 22, 62, 28 + i * 22, 62, 26 + i * 22, 84], B);
    },
    paint: (x) => { line(x, [20, 50, 30, 36]); line(x, [80, 50, 70, 36]); },
  };
  F.reliquary = {
    draw: (x) => {
      for (const s of [-1, 1]) {
        poly(x, [50 + s * 22, 74, 50 + s * 48, 80, 50 + s * 44, 118, 50 + s * 40, 118, 50 + s * 40, 88, 50 + s * 20, 84], D);
        poly(x, [50 + s * 40, 112, 50 + s * 48, 118, 50 + s * 34, 118], B);
      }
      rect(x, 20, 40, 60, 42, D);
      rect(x, 25, 45, 50, 32, A);
      path(x, D, () => { x.moveTo(16, 42); x.lineTo(84, 42); x.lineTo(70, 20); x.lineTo(30, 20); });
      ell(x, 50, 62, 15, 12, D);
      ell(x, 50, 62, 7, 7, C);
      ell(x, 50, 62, 2.6, 6, D);
      fangsDown(x, 26, 74, 42, 8, 9, B);
      fangsUp(x, 28, 72, 82, 7, 8, B);
      poly(x, [50, 4, 56, 20, 44, 20], C);
      rect(x, 48, 0, 4, 12, B);
    },
    paint: (x) => { line(x, [30, 54, 70, 54]); },
  };
  F.executioner = {
    draw: (x) => {
      robe(x, 50, 40, 118, 28, 40, D);
      robe(x, 50, 50, 116, 20, 30, A);
      hood(x, 50, 32, 21, D);
      ell(x, 50, 36, 15, 12, A);
      rect(x, 36, 31, 28, 6, D);
      slits(x, 50, 34, 5, 3, C);
      ell(x, 24, 56, 15, 10, D);
      ell(x, 76, 56, 15, 10, D);
      poly(x, [78, 0, 98, 14, 98, 44, 84, 54, 84, 100, 78, 100], B);
      poly(x, [98, 14, 84, 22, 86, 40, 98, 44], C);
      rect(x, 82, 52, 5, 60, A);
    },
    paint: (x) => { line(x, [42, 66, 38, 112]); line(x, [58, 66, 62, 112]); },
  };
  F.inquisitor = {
    draw: (x) => {
      poly(x, [50, -6, 66, 38, 34, 38], D);
      poly(x, [50, 2, 60, 36, 40, 36], A);
      robe(x, 50, 44, 118, 20, 38, D);
      robe(x, 50, 52, 116, 14, 28, A);
      ell(x, 50, 44, 13, 14, B);
      rect(x, 37, 38, 26, 8, D);
      slits(x, 50, 41, 5.4, 3.2, C);
      poly(x, [40, 52, 60, 52, 50, 66], D);
      poly(x, [28, 62, 10, 84, 22, 88, 40, 74], A);
      poly(x, [72, 62, 90, 84, 78, 88, 60, 74], A);
      circ(x, 50, 80, 7, C);
      circ(x, 50, 80, 3, D);
      for (let i = 0; i < 6; i++) poly(x, [34 + i * 6, 96, 38 + i * 6, 96, 36 + i * 6, 112], B);
    },
    paint: (x) => { line(x, [30, 20, 70, 20]); },
  };
  F.choir = {
    draw: (x) => {
      robe(x, 50, 50, 118, 34, 46, D);
      robe(x, 50, 58, 116, 26, 36, A);
      for (const [cx, cy] of [[22, 40], [50, 28], [78, 40]]) {
        ring(x, cx, cy - 20, 12, 15, C);
        ell(x, cx, cy, 14, 16, B);
        ell(x, cx - 5, cy - 2, 2.4, 3, D);
        ell(x, cx + 5, cy - 2, 2.4, 3, D);
        maw(x, cx, cy + 9, 11, 10, 3, B);
      }
      for (const s of [-1, 1]) talons(x, 50 + s * 42, 100, Math.PI / 2, 4, 12, B);
    },
    paint: (x) => { line(x, [30, 66, 30, 112]); line(x, [70, 66, 70, 112]); },
  };
  F.glassMother = {
    draw: (x) => {
      path(x, D, () => { x.moveTo(40, 46); x.lineTo(60, 46); x.lineTo(88, 118); x.lineTo(12, 118); });
      path(x, A, () => { x.moveTo(44, 52); x.lineTo(56, 52); x.lineTo(78, 116); x.lineTo(22, 116); });
      poly(x, [50, 54, 32, 116, 44, 116], B);
      poly(x, [50, 54, 56, 116, 68, 116], B);
      poly(x, [46, 72, 38, 98, 50, 94], C);
      poly(x, [40, 52, 2, 28, 8, 22, 44, 44], D);
      poly(x, [60, 52, 98, 28, 92, 22, 56, 44], D);
      for (let i = 0; i < 5; i++) {
        poly(x, [6 + i * 4, 24 - i * 3, 12 + i * 4, 30 - i * 3, 4 + i * 5, 8], C);
        poly(x, [94 - i * 4, 24 - i * 3, 88 - i * 4, 30 - i * 3, 96 - i * 5, 8], C);
      }
      ell(x, 50, 36, 11, 14, B);
      slits(x, 50, 34, 4.2, 3, C);
      maw(x, 50, 44, 8, 5, 3, D);
      poly(x, [36, 28, 38, 6, 44, 20, 50, -2, 56, 20, 62, 6, 64, 28], C);
    },
    paint: (x) => { line(x, [50, 60, 48, 76, 53, 88, 49, 104]); },
  };
  F.shard = {
    draw: (x) => {
      poly(x, [50, 0, 82, 56, 66, 116, 30, 108, 18, 48], D);
      poly(x, [50, 8, 74, 56, 62, 108, 34, 102, 26, 50], A);
      poly(x, [50, 8, 62, 108, 46, 70], B);
      poly(x, [26, 50, 46, 70, 34, 102], B);
      poly(x, [6, 70, 20, 56, 18, 80], A);
      poly(x, [94, 80, 80, 60, 82, 86], A);
      slits(x, 50, 50, 8, 4.6, C);
      maw(x, 50, 66, 18, 12, 4, B);
    },
    paint: (x) => { line(x, [38, 24, 44, 40]); line(x, [62, 74, 68, 94]); },
  };
  F.angel = {
    draw: (x) => {
      for (const s of [-1, 1]) {
        poly(x, [50 + s * 6, 56, 50 + s * 52, 6, 50 + s * 46, 38, 50 + s * 56, 52, 50 + s * 42, 66, 50 + s * 50, 84, 50 + s * 20, 78], D);
        poly(x, [50 + s * 10, 58, 50 + s * 44, 20, 50 + s * 40, 42, 50 + s * 24, 70], A);
      }
      path(x, D, () => { x.moveTo(40, 46); x.lineTo(60, 46); x.lineTo(70, 118); x.lineTo(30, 118); });
      path(x, B, () => { x.moveTo(44, 52); x.lineTo(56, 52); x.lineTo(62, 112); x.lineTo(38, 112); });
      ring(x, 54, 14, 12, 15, C);
      ell(x, 50, 32, 12, 14, B);
      slits(x, 50, 31, 4.6, 3, C);
      maw(x, 50, 40, 8, 5, 3, D);
      poly(x, [38, 20, 32, 4, 42, 16], D);
      poly(x, [62, 20, 68, 4, 58, 16], D);
      talons(x, 42, 114, Math.PI / 2, 3, 6, A);
      talons(x, 58, 114, Math.PI / 2, 3, 6, A);
    },
    paint: (x) => { line(x, [50, 56, 50, 108]); },
  };
  F.bellFoe = {
    draw: (x) => {
      circ(x, 50, 10, 7, B);
      path(x, D, () => { x.moveTo(28, 14); x.lineTo(72, 14); x.quadraticCurveTo(88, 60, 98, 108); x.lineTo(2, 108); x.quadraticCurveTo(12, 60, 28, 14); });
      path(x, A, () => { x.moveTo(34, 24); x.lineTo(66, 24); x.quadraticCurveTo(80, 62, 86, 100); x.lineTo(14, 100); x.quadraticCurveTo(20, 62, 34, 24); });
      ell(x, 50, 54, 14, 12, D);
      ell(x, 50, 54, 7, 7, C);
      ell(x, 50, 54, 2.6, 6.5, D);
      maw(x, 50, 86, 44, 22, 8, B);
      poly(x, [30, 100, 20, 118, 36, 106], B);
      poly(x, [70, 100, 80, 118, 64, 106], B);
      for (let i = 0; i < 3; i++) poly(x, [26 + i * 24, 34, 30 + i * 24, 34, 28 + i * 24, 50], C);
    },
    paint: (x) => { line(x, [24, 74, 18, 90]); line(x, [76, 74, 82, 90]); },
  };
  F.scribe = {
    draw: (x) => {
      robe(x, 50, 36, 118, 22, 40, D);
      robe(x, 50, 46, 116, 15, 30, A);
      hood(x, 50, 32, 20, A);
      ell(x, 50, 36, 12, 14, D);
      slits(x, 50, 35, 4.6, 3.2, C);
      maw(x, 50, 44, 10, 5, 3, B);
      path(x, B, () => { x.moveTo(24, 78); x.lineTo(76, 78); x.lineTo(80, 112); x.lineTo(20, 112); });
      rect(x, 28, 82, 44, 3, D);
      rect(x, 28, 90, 44, 3, D);
      rect(x, 28, 98, 30, 3, D);
      for (const [px, py, ang] of [[14, 62, 0.8], [86, 60, -0.8], [8, 84, 1.2], [92, 82, -1.2]]) {
        rot(x, px, py, ang, () => { poly(x, [px - 3, py, px + 3, py, px, py + 24], A); talons(x, px, py + 22, Math.PI / 2, 3, 8, B); });
      }
      poly(x, [88, 20, 100, 8, 94, 36], C);
      rect(x, 90, 24, 3, 40, B);
    },
    paint: (x) => { line(x, [32, 84, 62, 84]); line(x, [32, 92, 62, 92]); },
  };
  F.effigy = {
    draw: (x) => {
      rect(x, 6, 92, 88, 22, D);
      rect(x, 10, 96, 80, 14, B);
      path(x, D, () => { x.moveTo(14, 94); x.lineTo(86, 94); x.lineTo(78, 62); x.lineTo(22, 62); });
      path(x, A, () => { x.moveTo(22, 90); x.lineTo(78, 90); x.lineTo(72, 68); x.lineTo(28, 68); });
      ell(x, 24, 66, 16, 14, D);
      ell(x, 24, 64, 12, 11, A);
      slits(x, 24, 62, 4.6, 3, C);
      poly(x, [8, 70, 0, 54, 12, 64], B);
      poly(x, [40, 74, 56, 40, 68, 46, 54, 78], A);
      talons(x, 64, 42, -0.8, 4, 12, B);
      poly(x, [70, 80, 90, 56, 96, 62, 78, 88], A);
      talons(x, 94, 58, -0.6, 4, 12, B);
      poly(x, [40, 86, 60, 86, 56, 100, 44, 100], D);
    },
    paint: (x) => { line(x, [32, 80, 70, 80]); },
  };
  F.herald = {
    draw: (x) => {
      robe(x, 50, 44, 118, 20, 40, D);
      robe(x, 50, 52, 116, 14, 28, A);
      ell(x, 50, 30, 15, 17, B);
      ell(x, 43, 28, 4.5, 5.5, D);
      ell(x, 57, 28, 4.5, 5.5, D);
      circ(x, 43, 29, 2.2, C);
      circ(x, 57, 29, 2.2, C);
      fangsDown(x, 43, 57, 38, 6, 5, D);
      poly(x, [34, 18, 66, 18, 60, 8, 40, 8], D);
      poly(x, [66, 58, 94, 34, 98, 42, 74, 70], A);
      poly(x, [90, 24, 100, 24, 100, 44, 90, 36], B);
      poly(x, [96, 28, 112, 14, 112, 48, 96, 40], C);
      poly(x, [34, 58, 12, 78, 20, 84, 40, 68], A);
      talons(x, 16, 82, Math.PI * 0.7, 4, 9, B);
    },
    paint: (x) => { line(x, [40, 66, 36, 112]); line(x, [60, 66, 64, 112]); },
  };
  // ---- v2.6 : le Sanctuaire reçoit de nouveaux habitants
  F.cantor = {
    draw: (x) => {
      robe(x, 50, 48, 118, 26, 40, D);
      robe(x, 50, 56, 116, 18, 30, A);
      hood(x, 50, 34, 21, D);
      ell(x, 50, 38, 14, 13, B);
      slits(x, 50, 32, 6, 3.4, C);
      maw(x, 50, 46, 16, 20, 5, B);
      // partitions qui s'échappent de la bouche
      poly(x, [34, 62, 14, 56, 8, 70, 28, 78], C);
      poly(x, [66, 62, 86, 56, 92, 70, 72, 78], C);
      for (let i = 0; i < 3; i++) {
        rect(x, 14 + i * 4, 60 + i * 5, 12, 2, D);
        rect(x, 74 + i * 4 - 8, 60 + i * 5, 12, 2, D);
      }
      ell(x, 30, 88, 9, 6, B);
      ell(x, 70, 88, 9, 6, B);
    },
    paint: (x) => { line(x, [42, 84, 38, 112]); line(x, [58, 84, 62, 112]); },
  };
  F.monstrance = {
    draw: (x) => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r1 = 24;
        const r2 = i % 2 ? 34 : 44;
        poly(x, [50 + Math.cos(a - 0.12) * r1, 46 + Math.sin(a - 0.12) * r1, 50 + Math.cos(a) * r2, 46 + Math.sin(a) * r2, 50 + Math.cos(a + 0.12) * r1, 46 + Math.sin(a + 0.12) * r1], i % 2 ? A : C);
      }
      circ(x, 50, 46, 25, D);
      circ(x, 50, 46, 22, B);
      ell(x, 50, 46, 15, 9, D);
      circ(x, 50, 46, 6, C);
      circ(x, 50, 46, 2.6, D);
      rect(x, 45, 70, 10, 26, A);
      circ(x, 50, 82, 8, B);
      poly(x, [26, 116, 74, 116, 62, 98, 38, 98], D);
      poly(x, [32, 114, 68, 114, 60, 102, 40, 102], A);
      fangsDown(x, 36, 64, 98, 6, 6, B);
    },
    paint: (x) => { line(x, [30, 46, 70, 46]); line(x, [50, 22, 50, 70]); },
  };
  F.booth = {
    draw: (x) => {
      ell(x, 50, 34, 30, 24, D);
      rect(x, 20, 34, 60, 84, D);
      ell(x, 50, 36, 25, 20, A);
      rect(x, 25, 36, 50, 78, A);
      rect(x, 33, 46, 34, 30, D);
      slits(x, 50, 58, 8, 4.4, C);
      // grille et mains qui la saisissent
      for (let i = 0; i < 4; i++) rect(x, 36 + i * 8, 46, 2, 30, B);
      talons(x, 33, 62, 0, 4, 11, B);
      talons(x, 67, 62, Math.PI, 4, 11, B);
      poly(x, [28, 84, 72, 84, 72, 116, 28, 116], D);
      for (let i = 0; i < 5; i++) poly(x, [30 + i * 9, 84, 36 + i * 9, 84, 34 + i * 9, 116, 28 + i * 9, 116], i % 2 ? B : C);
    },
    paint: (x) => { line(x, [50, 8, 50, 30]); line(x, [34, 46, 66, 46]); line(x, [34, 76, 66, 76]); },
  };
  F.organ = {
    draw: (x) => {
      rect(x, 10, 84, 80, 32, D);
      rect(x, 14, 88, 72, 24, A);
      for (let i = 0; i < 9; i++) {
        const h = 62 - Math.abs(i - 4) * 9;
        rect(x, 12 + i * 9, 84 - h, 7, h, B);
        rect(x, 12 + i * 9, 84 - h, 7, 4, C);
        ell(x, 15.5 + i * 9, 84 - h, 3.5, 2.5, D);
      }
      circ(x, 36, 62, 7, D);
      circ(x, 64, 62, 7, D);
      circ(x, 36, 62, 3.2, C);
      circ(x, 64, 62, 3.2, C);
      maw(x, 50, 98, 56, 16, 9, B);
    },
    paint: (x) => { line(x, [20, 30, 20, 84]); line(x, [80, 30, 80, 84]); line(x, [50, 16, 50, 84]); },
  };
  F.leadAngel = {
    draw: (x) => {
      for (const s of [-1, 1]) {
        poly(x, [50 + s * 6, 52, 50 + s * 50, 14, 50 + s * 52, 50, 50 + s * 44, 80, 50 + s * 18, 76], D);
        poly(x, [50 + s * 10, 56, 50 + s * 42, 26, 50 + s * 42, 52, 50 + s * 24, 70], A);
      }
      path(x, D, () => { x.moveTo(36, 46); x.lineTo(64, 46); x.lineTo(76, 118); x.lineTo(24, 118); });
      path(x, A, () => { x.moveTo(42, 52); x.lineTo(58, 52); x.lineTo(66, 112); x.lineTo(34, 112); });
      ring(x, 50, 24, 17, 21, C);
      ell(x, 50, 32, 12, 14, B);
      rect(x, 38, 28, 24, 5, D);
      slits(x, 50, 31, 4.6, 3, C);
      rr(x, 47, 62, 6, 52, 1, B);
      rr(x, 36, 58, 28, 6, 2, B);
      circ(x, 50, 70, 4, C);
    },
    paint: (x) => { line(x, [40, 76, 36, 112]); line(x, [60, 76, 64, 112]); },
  };
  F.seraph = {
    draw: (x) => {
      for (let i = 0; i < 3; i++) {
        for (const s of [-1, 1]) {
          const a = -0.9 + i * 0.7;
          poly(x, [50, 60, 50 + s * Math.cos(a) * 52, 60 + Math.sin(a) * 52, 50 + s * Math.cos(a + 0.28) * 48, 60 + Math.sin(a + 0.28) * 48], i % 2 ? A : D);
        }
      }
      ell(x, 50, 60, 24, 30, D);
      ell(x, 50, 60, 20, 26, B);
      ell(x, 50, 60, 12, 12, C);
      ell(x, 50, 60, 5, 10, D);
      for (const [ex, ey] of [[30, 32], [70, 32], [26, 86], [74, 86], [50, 100]]) {
        ell(x, ex, ey, 5, 3.4, B);
        circ(x, ex, ey, 1.8, C);
      }
      ring(x, 50, 12, 9, 12, C);
    },
    paint: (x) => { line(x, [30, 56, 40, 60]); line(x, [70, 56, 60, 60]); },
  };
  F.blackRose = {
    draw: (x) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        poly(x, [50 + Math.cos(a - 0.14) * 22, 56 + Math.sin(a - 0.14) * 22, 50 + Math.cos(a) * 50, 56 + Math.sin(a) * 50, 50 + Math.cos(a + 0.14) * 22, 56 + Math.sin(a + 0.14) * 22], i % 2 ? D : A);
      }
      ring(x, 50, 56, 22, 30, D);
      ring(x, 50, 56, 30, 34, C);
      ell(x, 50, 56, 18, 18, A);
      ell(x, 50, 56, 11, 11, B);
      circ(x, 50, 56, 6, C);
      ell(x, 50, 56, 2.4, 6, D);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        poly(x, [50 + Math.cos(a - 0.1) * 28, 56 + Math.sin(a - 0.1) * 28, 50 + Math.cos(a) * 40, 56 + Math.sin(a) * 40, 50 + Math.cos(a + 0.1) * 28, 56 + Math.sin(a + 0.1) * 28], B);
      }
      poly(x, [46, 90, 54, 90, 56, 118, 44, 118], D);
    },
    paint: (x) => { line(x, [34, 56, 40, 56]); line(x, [60, 56, 66, 56]); },
  };
  F.bishop = {
    draw: (x) => {
      for (let i = 0; i < 7; i++) {
        const a = -2.6 + i * 0.37;
        poly(x, [50, 64, 50 + Math.cos(a) * 54, 64 + Math.sin(a) * 54, 50 + Math.cos(a + 0.16) * 50, 64 + Math.sin(a + 0.16) * 50], i % 2 ? C : B);
      }
      path(x, D, () => { x.moveTo(36, 46); x.lineTo(64, 46); x.lineTo(80, 118); x.lineTo(20, 118); });
      path(x, A, () => { x.moveTo(42, 52); x.lineTo(58, 52); x.lineTo(70, 114); x.lineTo(30, 114); });
      rect(x, 47, 52, 6, 62, B);
      poly(x, [50, 4, 68, 26, 66, 38, 34, 38, 32, 26], D);
      poly(x, [50, 10, 62, 26, 38, 26], B);
      rect(x, 48, 12, 4, 18, C);
      rect(x, 43, 18, 14, 4, C);
      ell(x, 50, 44, 12, 12, D);
      slits(x, 50, 42, 4.6, 3.2, C);
      maw(x, 50, 51, 10, 6, 3, B);
      poly(x, [36, 56, 8, 70, 12, 76, 40, 66], A);
      poly(x, [64, 56, 92, 70, 88, 76, 60, 66], A);
      talons(x, 10, 74, Math.PI * 0.75, 4, 10, B);
      talons(x, 90, 74, Math.PI * 0.25, 4, 10, B);
    },
    paint: (x) => { line(x, [50, 60, 50, 110]); },
  };

  // ---- gardiens ajoutés en 2.9
  F.waxWidow = {
    draw: (x) => {
      for (const dx of [-20, -7, 7, 20]) flameShape(x, 50 + dx, 22 + Math.abs(dx) * 0.35, 7, 18 - Math.abs(dx) * 0.2, C);
      robe(x, 50, 34, 118, 17, 46, D);
      robe(x, 50, 44, 116, 9, 32, A);
      ell(x, 50, 34, 12, 14, B);
      slits(x, 50, 33, 5, 3, C);
      poly(x, [36, 46, 64, 46, 58, 62, 42, 62], D);
      for (const s of [-1, 1]) {
        poly(x, [50 + s * 12, 54, 50 + s * 40, 70, 50 + s * 44, 94, 50 + s * 36, 92, 50 + s * 28, 78, 50 + s * 8, 66], A);
        talons(x, 50 + s * 42, 94, Math.PI / 2, 5, 14, B);
      }
      for (const px of [26, 38, 62, 74]) poly(x, [px - 3, 82, px + 3, 82, px, 112], B);
    },
    paint: (x) => { line(x, [50, 60, 50, 110]); line(x, [34, 20, 40, 14]); },
  };
  F.glassblower = {
    draw: (x) => {
      robe(x, 50, 40, 118, 22, 40, D);
      robe(x, 50, 50, 116, 14, 30, A);
      hood(x, 50, 32, 20, D);
      ell(x, 50, 36, 12, 10, B);
      slits(x, 50, 35, 5, 3, C);
      poly(x, [34, 58, 16, 80, 26, 86, 44, 70], A);
      poly(x, [64, 60, 94, 26, 98, 30, 70, 68], B);
      circ(x, 92, 22, 15, C);
      circ(x, 92, 22, 9, B);
      circ(x, 92, 22, 4, A);
      for (let i = 0; i < 5; i++) poly(x, [30 + i * 10, 96, 36 + i * 10, 96, 33 + i * 10, 112], B);
    },
    paint: (x) => { line(x, [50, 62, 50, 112]); line(x, [88, 18, 96, 26]); },
  };
  F.leadJudge = {
    draw: (x) => {
      poly(x, [24, 36, 50, 0, 76, 36, 68, 44, 32, 44], D);
      poly(x, [34, 36, 50, 10, 66, 36], A);
      robe(x, 50, 42, 118, 28, 46, D);
      robe(x, 50, 52, 116, 20, 34, A);
      ell(x, 50, 40, 13, 13, B);
      rect(x, 37, 35, 26, 6, D);
      slits(x, 50, 39, 5, 3, C);
      rect(x, 48, 58, 4, 34, B);
      rect(x, 22, 62, 56, 4, B);
      poly(x, [14, 66, 36, 66, 25, 84], C);
      poly(x, [64, 66, 86, 66, 75, 84], C);
      rect(x, 40, 92, 20, 8, D);
      for (let i = 0; i < 5; i++) poly(x, [28 + i * 10, 100, 34 + i * 10, 100, 31 + i * 10, 116], B);
    },
    paint: (x) => { line(x, [50, 66, 50, 112]); line(x, [20, 68, 80, 68]); },
  };

  F.firstGlazier = {
    draw: (x) => {
      poly(x, [30, 46, 50, 2, 70, 46, 62, 52, 38, 52], D);
      poly(x, [40, 46, 50, 12, 60, 46], A);
      robe(x, 50, 46, 118, 30, 48, D);
      robe(x, 50, 56, 116, 20, 34, B);
      ell(x, 50, 44, 11, 12, C);
      slits(x, 50, 43, 5, 3, A);
      poly(x, [58, 62, 78, 56, 78, 64, 60, 76], D);
      rect(x, 78, 32, 3, 80, D);
      circ(x, 79, 24, 15, A);
      circ(x, 79, 24, 10, C);
      circ(x, 79, 24, 5, B);
      for (let i = 0; i < 5; i++) poly(x, [32 + i * 9, 104, 38 + i * 9, 104, 35 + i * 9, 118], C);
    },
    paint: (x) => { line(x, [50, 60, 50, 112]); line(x, [79, 40, 79, 110]); line(x, [70, 24, 88, 24]); },
  };

  // ---- ennemis de la version 3.0 (audit 7.3) : une élite et deux ennemis à mécanique de plus par acte
  // La Ronce du cloître : un tronc tordu, des branches hérissées d'épines, deux yeux dans le fourré
  F.bramble = {
    draw: (x) => {
      poly(x, [40, 118, 46, 70, 38, 40, 50, 24, 62, 40, 54, 70, 60, 118], D);
      poly(x, [45, 116, 49, 72, 43, 44, 50, 32, 57, 44, 51, 72, 55, 116], A);
      for (const [bx, by, tx, ty] of [[46, 60, 8, 34], [54, 56, 94, 30], [44, 84, 6, 78], [56, 82, 96, 74], [50, 34, 34, 2], [52, 36, 70, 4]]) {
        horn(x, bx, by, tx, ty, 4.2, D, 1.4);
        horn(x, bx, by, tx, ty, 2.4, A, 1.4);
        for (let i = 1; i < 4; i++) {
          const px = bx + (tx - bx) * (i / 4);
          const py = by + (ty - by) * (i / 4);
          poly(x, [px - 2.5, py, px + 2.5, py, px, py - 7], B);
        }
      }
      circ(x, 50, 46, 9, D);
      eyes(x, 50, 46, 4, 2.4, C);
      for (const [cx, cy] of [[20, 44], [80, 40], [26, 80]]) {
        circ(x, cx, cy, 5, B);
        circ(x, cx, cy, 2.2, C);
      }
    },
    paint: (x) => { line(x, [48, 112, 48, 74]); line(x, [52, 70, 52, 50]); },
  };
  // La Pleureuse des cryptes : voilée, les mains sur le visage, des larmes de lumière
  F.mourner = {
    draw: (x) => {
      robe(x, 50, 40, 118, 20, 40, D);
      robe(x, 50, 48, 116, 14, 30, A);
      hood(x, 50, 32, 19, B);
      hood(x, 50, 34, 15, D);
      ell(x, 50, 38, 9.5, 12, A);
      slits(x, 50, 36, 4, 2.6, C);
      poly(x, [36, 48, 46, 38, 50, 44, 42, 56], B);
      poly(x, [64, 48, 54, 38, 50, 44, 58, 56], B);
      for (const [cx, cy] of [[44, 52], [56, 52], [42, 64], [58, 66], [46, 76]]) poly(x, [cx, cy - 3.5, cx + 2.2, cy + 1.5, cx, cy + 3.5, cx - 2.2, cy + 1.5], C);
      for (let i = 0; i < 5; i++) poly(x, [30 + i * 10, 100, 34 + i * 10, 100, 32 + i * 10, 116], B);
    },
    paint: (x) => { line(x, [42, 60, 36, 112]); line(x, [58, 60, 64, 112]); },
  };
  // L'Abbesse de cendres : guimpe claire, coiffe haute, encensoir ardent au bout d'une chaîne
  F.abbess = {
    draw: (x) => {
      poly(x, [32, 36, 50, 4, 68, 36], D);
      poly(x, [38, 34, 50, 12, 62, 34], A);
      robe(x, 50, 44, 118, 24, 42, D);
      robe(x, 50, 52, 116, 16, 32, A);
      ell(x, 50, 46, 15, 9, B);
      ell(x, 50, 38, 10, 12, B);
      ell(x, 50, 39, 7.5, 9.5, D);
      slits(x, 50, 38, 3.6, 2.4, C);
      poly(x, [66, 58, 84, 50, 86, 56, 68, 66], A);
      rect(x, 84.5, 54, 1.6, 26, B);
      circ(x, 85, 86, 9, D);
      circ(x, 85, 86, 6.5, B);
      for (let i = 0; i < 3; i++) poly(x, [80 + i * 5, 80, 83 + i * 5, 66 - i * 3, 86 + i * 5, 80], C);
      poly(x, [32, 58, 18, 82, 26, 86, 38, 68], A);
      rect(x, 48, 62, 4, 30, B);
      rect(x, 42, 70, 16, 4, B);
    },
    paint: (x) => { line(x, [50, 96, 50, 114]); line(x, [85, 30, 85, 54]); },
  };
  // Le Bedeau de plomb : épaules massives, chapeau plat, bâton de procession à pommeau
  F.beadle = {
    draw: (x) => {
      robe(x, 50, 44, 118, 30, 40, D);
      robe(x, 50, 50, 116, 22, 30, A);
      rr(x, 22, 42, 56, 16, 7, D);
      rr(x, 26, 44, 48, 11, 5, B);
      ell(x, 50, 32, 11, 12, D);
      ell(x, 50, 33, 8.5, 9.5, A);
      slits(x, 50, 33, 3.8, 2.4, C);
      rr(x, 34, 18, 32, 6, 3, D);
      rr(x, 42, 8, 16, 12, 4, D);
      rect(x, 82, 14, 4, 104, D);
      rect(x, 83, 16, 2, 100, B);
      circ(x, 84, 12, 8, D);
      circ(x, 84, 12, 5, C);
      poly(x, [72, 56, 86, 50, 86, 58, 74, 66], A);
      for (let i = 0; i < 4; i++) rect(x, 36 + i * 8, 70, 4, 4, B);
    },
    paint: (x) => { line(x, [50, 60, 50, 112]); line(x, [28, 50, 72, 50]); },
  };
  // La Quêteuse aux mains vides : courbée, capuche basse, une sébile tendue où brillent des pièces
  F.almoner = {
    draw: (x) => {
      path(x, D, () => {
        x.moveTo(30, 118);
        x.quadraticCurveTo(26, 64, 46, 38);
        x.quadraticCurveTo(70, 30, 76, 60);
        x.lineTo(80, 118);
      });
      path(x, A, () => {
        x.moveTo(36, 116);
        x.quadraticCurveTo(34, 68, 48, 46);
        x.quadraticCurveTo(66, 40, 70, 64);
        x.lineTo(74, 116);
      });
      hood(x, 52, 36, 15, D);
      hood(x, 52, 38, 11, A);
      ell(x, 54, 42, 6.5, 7.5, D);
      slits(x, 54, 41, 2.8, 2, C);
      poly(x, [60, 56, 80, 64, 78, 70, 58, 64], A);
      ell(x, 84, 68, 11, 5, D);
      ell(x, 84, 66, 9, 3.4, B);
      for (const [cx, cy] of [[80, 63], [86, 62], [84, 60]]) circ(x, cx, cy, 2.2, C);
      talons(x, 74, 66, 0, 3, 6, B);
    },
    paint: (x) => { line(x, [46, 70, 44, 112]); line(x, [62, 72, 64, 112]); },
  };
  // Le Maître de chapelle : bras levés, baguette dressée, partition ouverte et bouche qui chante
  F.choirmaster = {
    draw: (x) => {
      robe(x, 50, 46, 118, 22, 40, D);
      robe(x, 50, 54, 116, 16, 30, A);
      ell(x, 50, 46, 16, 7, B);
      ell(x, 50, 34, 11, 13, D);
      ell(x, 50, 35, 8.5, 10, A);
      slits(x, 50, 32, 3.8, 2.2, C);
      ell(x, 50, 40, 3, 4, D);
      poly(x, [36, 52, 16, 24, 22, 20, 42, 46], A);
      poly(x, [64, 52, 84, 24, 78, 20, 58, 46], A);
      poly(x, [16, 22, 6, 2, 9, 1, 20, 20], B);
      circ(x, 81, 20, 4, B);
      rr(x, 34, 66, 32, 20, 2, B);
      rect(x, 49, 66, 2, 20, D);
      for (let i = 0; i < 3; i++) {
        rect(x, 37, 70 + i * 5, 10, 1.2, D);
        rect(x, 53, 70 + i * 5, 10, 1.2, D);
      }
      for (const [cx, cy] of [[30, 8], [70, 6], [88, 40]]) {
        circ(x, cx, cy, 2.6, C);
        rect(x, cx + 2, cy - 8, 1.2, 8, C);
      }
    },
    paint: (x) => { line(x, [42, 90, 38, 112]); line(x, [58, 90, 62, 112]); },
  };
  // L'Encenseur du sanctuaire : un grand encensoir suspendu, ses chaînes, la fumée et un regard dans les braises
  F.censer = {
    draw: (x) => {
      for (const cx of [38, 50, 62]) rect(x, cx - 0.8, 0, 1.6, 40, B);
      circ(x, 50, 4, 5, B);
      path(x, D, () => {
        x.moveTo(26, 52);
        x.quadraticCurveTo(50, 28, 74, 52);
        x.lineTo(70, 92);
        x.quadraticCurveTo(50, 104, 30, 92);
      });
      path(x, A, () => {
        x.moveTo(32, 54);
        x.quadraticCurveTo(50, 36, 68, 54);
        x.lineTo(65, 88);
        x.quadraticCurveTo(50, 98, 35, 88);
      });
      for (let i = 0; i < 5; i++) poly(x, [33 + i * 8, 62, 37 + i * 8, 62, 35 + i * 8, 76], D);
      rect(x, 28, 50, 44, 4, B);
      rect(x, 30, 86, 40, 4, B);
      eyes(x, 50, 70, 8, 3, C);
      for (const [cx, cy, s] of [[18, 40, 7], [12, 60, 5], [84, 36, 8], [90, 58, 5], [20, 100, 6], [82, 100, 6]]) circ(x, cx, cy, s, D);
      rect(x, 46, 98, 8, 14, D);
      poly(x, [40, 112, 60, 112, 56, 118, 44, 118], B);
    },
    paint: (x) => { line(x, [50, 40, 50, 52]); line(x, [34, 70, 66, 70]); },
  };
  // La Statue-colonne : un saint pris dans le fût, chapiteau sculpté, base fendue
  F.pillar = {
    draw: (x) => {
      rect(x, 22, 6, 56, 12, D);
      rect(x, 26, 8, 48, 8, B);
      for (let i = 0; i < 4; i++) circ(x, 30 + i * 13.3, 12, 3, D);
      rect(x, 30, 18, 40, 86, D);
      rect(x, 34, 18, 32, 86, A);
      ell(x, 50, 34, 10, 12, D);
      ell(x, 50, 35, 7.5, 9.5, B);
      slits(x, 50, 34, 3.4, 2.2, C);
      poly(x, [38, 50, 62, 50, 58, 92, 42, 92], B);
      poly(x, [44, 56, 56, 56, 54, 88, 46, 88], D);
      rect(x, 20, 104, 60, 14, D);
      rect(x, 24, 106, 52, 10, B);
      poly(x, [60, 106, 66, 112, 62, 112, 70, 118, 58, 112], D);
      poly(x, [36, 24, 40, 40, 37, 52], D);
    },
    paint: (x) => { line(x, [50, 92, 50, 104]); line(x, [34, 20, 34, 102]); line(x, [66, 20, 66, 102]); },
  };
  // Le Chancelier de verre : coiffe à deux pointes, grand sceau de verre sur la poitrine, manteau à pans
  F.chancellor = {
    draw: (x) => {
      poly(x, [34, 30, 38, 2, 50, 18, 62, 2, 66, 30], D);
      poly(x, [38, 28, 41, 10, 50, 22, 59, 10, 62, 28], A);
      robe(x, 50, 44, 118, 28, 46, D);
      for (let i = 0; i < 4; i++) robe(x, 50, 52 + i * 6, 116, 18 - i * 3, 34 - i * 6, i % 2 ? B : A);
      ell(x, 50, 38, 11, 12, D);
      ell(x, 50, 39, 8.5, 9.5, B);
      slits(x, 50, 38, 3.8, 2.4, C);
      circ(x, 50, 70, 14, D);
      circ(x, 50, 70, 11, C);
      poly(x, [50, 60, 53, 67, 60, 70, 53, 73, 50, 80, 47, 73, 40, 70, 47, 67], B);
      poly(x, [24, 56, 8, 86, 18, 90, 34, 66], A);
      poly(x, [76, 56, 92, 86, 82, 90, 66, 66], A);
      rr(x, 4, 88, 16, 10, 2, B);
    },
    paint: (x) => { line(x, [50, 84, 50, 114]); line(x, [36, 70, 64, 70]); },
  };

  // ------------------------------------------------------------------ rendu
  const cache = {};

  /**
   * opts : w, h, seed, motif (nom), figure (bool), pal (fond), a, b, c (palettes des encres),
   *        cell (taille des cellules), layout ('grid' | 'radial'), shape ('rect' | 'arch' | 'circle'),
   *        light ([x, y] relatif), scale, offsetY
   */
  /** Ornements des cartes : quelle part du fond prend la seconde teinte. x, y en fractions ; ar = largeur / hauteur. */
  const ZONES = {
    // un cadre de petites pièces tout autour
    cadre: () => (x, y) => x < 0.06 || x > 0.94 || y < 0.085 || y > 0.915,
    // une fenêtre en ogive : la seconde teinte autour de l'arche
    arche: (z, ar) => (x, y) => {
      const top = 0.12;
      const spring = 0.5;
      if (x < 0.14 || x > 0.86 || y < top) return true;
      if (y >= spring) return false;
      const dy = (spring - y) / (spring - top);
      const half = 0.36 * Math.sqrt(Math.max(0, 1 - dy * dy * 0.94));
      return Math.abs(x - 0.5) > half * (1 + 0.05 * ar);
    },
    // un nimbe derrière le motif
    nimbe: (z, ar) => (x, y) => Math.hypot((x - z.x) * ar, y - z.y) < z.r,
    // une bande en biais
    bande: (z) => (x, y) => Math.abs(x * 0.7 + y * (z.s || 1) * 0.7 - z.c) < 0.13,
    // un sol ondulé
    sol: () => (x, y) => y > 0.8 + Math.sin(x * 9) * 0.035,
    // des rayons partant du motif
    rayons: (z, ar) => (x, y) => Math.floor(((Math.atan2(y - z.y, (x - z.x) * ar) + Math.PI) / (Math.PI * 2)) * 12) % 2 === 0 && Math.hypot((x - z.x) * ar, y - z.y) > 0.2,
  };

  function render(o) {
    const W = o.w;
    const H = o.h;
    const S = W / 240; // facteur d'échelle de référence
    // ---- carte des régions
    const mc = document.createElement('canvas');
    mc.width = W;
    mc.height = H;
    const mx = mc.getContext('2d');
    mx.fillStyle = '#000';
    mx.fillRect(0, 0, W, H);
    // calques : une scène (plusieurs motifs / figures) ou un motif seul
    const layers = [];
    if (o.scene) {
      // [nom, x, y, taille, rotation en degrés] en fractions de la verrière ; préfixe « F: » = figure
      for (const [name, fx, fy, fs, rot] of o.scene) {
        const fig = name.startsWith('F:');
        const mo = (fig ? F : M)[fig ? name.slice(2) : name] || M.rose;
        const k = (fs * H) / (fig ? 120 : 100);
        layers.push({ mo, k, tx: fx * W - 50 * k, ty: fy * H - (fig ? 60 : 50) * k, rot: ((rot || 0) * Math.PI) / 180, hh: fig ? 60 : 50 });
      }
    } else {
      const lib = o.figure ? F : M;
      const mo = lib[o.motif] || M.rose;
      const box = o.figure ? 120 : 100;
      const k = ((o.figure ? H * 0.92 : Math.min(W, H) * 0.86) / box) * (o.scale || 1);
      layers.push({
        mo, k, tx: W / 2 - 50 * k,
        ty: o.figure ? H - box * k - H * 0.02 + (o.offsetY || 0) * H : H / 2 - 50 * k + (o.offsetY || 0) * H,
      });
    }
    // place un calque : rotation autour du centre du motif (les scènes de cartes inclinent parfois le leur)
    const place = (ctx, L) => {
      if (L.rot) {
        ctx.translate(L.tx + 50 * L.k, L.ty + L.hh * L.k);
        ctx.rotate(L.rot);
        ctx.translate(-50 * L.k, -L.hh * L.k);
      } else ctx.translate(L.tx, L.ty);
      ctx.scale(L.k, L.k);
    };
    for (const L of layers) {
      mx.save();
      place(mx, L);
      L.mo.draw(mx);
      mx.restore();
    }
    const md = mx.getImageData(0, 0, W, H).data;

    // forme extérieure (ogive, cercle)
    const inside = (px, py) => {
      if (o.shape === 'circle') {
        const r = Math.min(W, H) / 2 - 1;
        return (px - W / 2) ** 2 + (py - H / 2) ** 2 <= r * r;
      }
      if (o.shape === 'arch') {
        const archH = W * 0.62;
        if (py >= archH) return true;
        // ogive : deux arcs de rayon W centrés sur les bords opposés
        const R = W * 0.92;
        const dy = archH - py;
        const okL = (px - (W - R)) ** 2 + dy ** 2 <= R * R;
        const okR = (px - R) ** 2 + dy ** 2 <= R * R;
        return px >= 0 && okL && okR;
      }
      return true;
    };

    // ---- zone d'ornement (fractions de la verrière)
    const zone = o.zone ? ZONES[o.zone.kind] && ZONES[o.zone.kind](o.zone, W / H) : null;
    // ---- germes
    const cell = (o.cell || 26) * S;
    const seeds = [];
    const r = G.rng(o.seed || 1);
    if (o.layout === 'radial') {
      const cx = W * (o.center ? o.center[0] : 0.5);
      const cy = H * (o.center ? o.center[1] : 0.45);
      seeds.push([cx, cy]);
      const maxR = Math.hypot(W, H);
      for (let k = 1; k * cell * 0.9 < maxR; k++) {
        const rr = k * cell * 0.9;
        const n = Math.max(6, Math.round((2 * Math.PI * rr) / cell));
        const off = r() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          seeds.push([cx + Math.cos(a) * rr + (r() - 0.5) * cell * 0.25, cy + Math.sin(a) * rr + (r() - 0.5) * cell * 0.25]);
        }
      }
    } else {
      for (let gy = -1; gy * cell < H + cell; gy++) {
        for (let gx = -1; gx * cell < W + cell; gx++) {
          seeds.push([(gx + 0.5 + (r() - 0.5) * 0.85) * cell, (gy + 0.5 + (r() - 0.5) * 0.85) * cell]);
        }
      }
    }
    // grille d'accélération
    const gs = cell;
    const gw = Math.ceil(W / gs) + 3;
    const gh = Math.ceil(H / gs) + 3;
    const grid = Array.from({ length: gw * gh }, () => []);
    seeds.forEach((s, i) => {
      const gx = Math.floor(s[0] / gs) + 1;
      const gy = Math.floor(s[1] / gs) + 1;
      if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) grid[gy * gw + gx].push(i);
    });
    const N = W * H;
    const cellOf = new Int32Array(N);
    const dist = new Float32Array(N);
    const region = new Uint8Array(N);
    for (let py = 0; py < H; py++) {
      const gy0 = Math.floor(py / gs) + 1;
      for (let px = 0; px < W; px++) {
        const gx0 = Math.floor(px / gs) + 1;
        let best = -1;
        let bd = Infinity;
        for (let dy = -2; dy <= 2; dy++) {
          const gy = gy0 + dy;
          if (gy < 0 || gy >= gh) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const gx = gx0 + dx;
            if (gx < 0 || gx >= gw) continue;
            const lst = grid[gy * gw + gx];
            for (let k = 0; k < lst.length; k++) {
              const s = seeds[lst[k]];
              const d = (s[0] - px) ** 2 + (s[1] - py) ** 2;
              if (d < bd) {
                bd = d;
                best = lst[k];
              }
            }
          }
        }
        const i = py * W + px;
        cellOf[i] = best;
        dist[i] = Math.sqrt(bd);
        if (!inside(px, py)) {
          region[i] = 9;
          continue;
        }
        const rr = md[i * 4];
        const gg = md[i * 4 + 1];
        const bb = md[i * 4 + 2];
        region[i] = rr > 128 && bb > 128 && gg < 128 ? 4 : rr > 128 ? 1 : gg > 128 ? 2 : bb > 128 ? 3 : 0;
        // ornement : une partie du fond prend la seconde teinte (cadre, arche, nimbe, bande, sol)
        if (region[i] === 0 && zone && zone(px / W, py / H)) region[i] = 5;
        // fond uni : une seule pièce de verre, sans plomb, pour que la silhouette se lise (reliques)
        if (region[i] === 0 && o.plain) cellOf[i] = -1;
      }
    }

    // ---- couleurs par (cellule, région)
    const pals = [PALRGB[o.pal || 'nuit'], PALRGB[o.a || 'os'], PALRGB[o.b || 'or'], PALRGB[o.c || 'braise'], PALRGB.ombre, PALRGB[o.pal2 || o.pal || 'nuit']];
    const glowPal = o.glow ? PALRGB[o.glow] : null;
    const light = o.light || [0.5, 0.15];
    const lx = light[0] * W;
    const ly = light[1] * H;
    const colorCache = new Map();
    const colorFor = (ci, rg) => {
      const key = ci * 8 + rg;
      let c = colorCache.get(key);
      if (c) return c;
      if (ci < 0) {
        // fond uni : la teinte moyenne de la palette
        const p0 = pals[rg][1];
        c = [p0[0], p0[1], p0[2], 0.5];
        colorCache.set(key, c);
        return c;
      }
      const s = seeds[ci];
      const h1 = hash(ci, rg, o.seed);
      const p = pals[rg];
      let base = p[Math.floor(h1 * p.length)];
      let k = 0.85 + hash(ci, rg + 7, o.seed) * 0.3;
      if (rg === 0 && glowPal) {
        // lueur lumineuse derrière la figure : la silhouette se détache en sombre sur le verre clair
        const dg = Math.hypot((s[0] - W / 2) / (W * 0.62), (s[1] - H * 0.5) / (H * 0.62));
        const t = Math.max(0, Math.min(1, 1.15 - dg * 1.35));
        const g = glowPal[Math.floor(hash(ci, 31, o.seed) * glowPal.length)];
        base = [base[0] + (g[0] - base[0]) * t, base[1] + (g[1] - base[1]) * t, base[2] + (g[2] - base[2]) * t];
        k *= 1 + 0.55 * t;
      }
      if (rg === 4) k = 0.7 + hash(ci, 17, o.seed) * 0.5;
      if (rg === 0 || rg === 5) {
        // la lumière traverse le vitrail depuis un point
        const d = Math.hypot(s[0] - lx, s[1] - ly) / Math.hypot(W, H);
        k *= 0.55 + 0.75 * Math.exp(-d * d * 7);
        if (o.halo) {
          const dh = Math.hypot(s[0] - W / 2, s[1] - H * 0.45) / Math.min(W, H);
          k *= 0.75 + 0.6 * Math.exp(-dh * dh * 9);
        }
      }
      if (rg === 3) k *= 1.08;
      c = [base[0] * k, base[1] * k, base[2] * k, hash(ci, rg + 3, o.seed)];
      colorCache.set(key, c);
      return c;
    };

    // ---- plomb : pixels où la clé (cellule, région) change
    const lead = new Uint8Array(N);
    const lw = Math.max(1, Math.round(1.6 * S * (o.leadScale || 1)));
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const i = py * W + px;
        const k = cellOf[i] * 16 + region[i];
        let edge = false;
        if (px + 1 < W && cellOf[i + 1] * 16 + region[i + 1] !== k) edge = true;
        if (py + 1 < H && cellOf[i + W] * 16 + region[i + W] !== k) edge = true;
        if (edge) {
          for (let dy = -lw + 1; dy <= lw - 1 + 1; dy++) {
            for (let dx = -lw + 1; dx <= lw - 1 + 1; dx++) {
              const x2 = px + dx;
              const y2 = py + dy;
              if (x2 >= 0 && y2 >= 0 && x2 < W && y2 < H) lead[y2 * W + x2] = 1;
            }
          }
        }
      }
    }

    // ---- composition
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ox = out.getContext('2d');
    const img = ox.createImageData(W, H);
    const d = img.data;
    for (let i = 0; i < N; i++) {
      const rg = region[i];
      const j = i * 4;
      if (rg === 9) {
        if (lead[i] && hasInsideNeighbor(i)) {
          d[j] = 12;
          d[j + 1] = 10;
          d[j + 2] = 9;
          d[j + 3] = 255;
        } else d[j + 3] = 0;
        continue;
      }
      if (lead[i]) {
        // plomb, avec un léger reflet
        const px = i % W;
        const py = (i / W) | 0;
        const hl = hash(px >> 1, py >> 1, 5) < 0.08 ? 28 : 0;
        d[j] = 14 + hl;
        d[j + 1] = 12 + hl;
        d[j + 2] = 11 + hl;
        d[j + 3] = 255;
        continue;
      }
      const c = colorFor(cellOf[i], rg);
      const px = i % W;
      const py = (i / W) | 0;
      // bombé du verre, grain, stries du soufflage (le fond uni s'éclaire en son centre)
      const bulge = cellOf[i] < 0 ? 1.25 - 0.75 * Math.min(1, Math.hypot(px - W / 2, py - H / 2) / (Math.min(W, H) / 2)) : 1.14 - 0.42 * Math.min(1, dist[i] / cell);
      const grain = 1 + (hash(px, py, 11) - 0.5) * 0.09;
      const streak = 1 + Math.sin((px * 0.7 + py * 0.32) * 0.35 / S + c[3] * 20) * 0.05;
      const k = bulge * grain * streak;
      d[j] = Math.min(255, c[0] * k);
      d[j + 1] = Math.min(255, c[1] * k);
      d[j + 2] = Math.min(255, c[2] * k);
      d[j + 3] = 255;
    }
    function hasInsideNeighbor(i) {
      const px = i % W;
      for (const off of [1, -1, W, -W, 2, -2, 2 * W, -2 * W]) {
        const k = i + off;
        if (k < 0 || k >= N) continue;
        if (Math.abs((k % W) - px) > 3) continue;
        if (region[k] !== 9) return true;
      }
      return false;
    }
    ox.putImageData(img, 0, 0);

    // ---- grisaille (traits peints)
    for (const L of layers) {
      if (!L.mo.paint) continue;
      ox.save();
      place(ox, L);
      ox.strokeStyle = 'rgba(18,10,6,0.7)';
      ox.fillStyle = 'rgba(18,10,6,0.75)';
      ox.lineWidth = 1.6;
      ox.lineCap = 'round';
      ox.lineJoin = 'round';
      L.mo.paint(ox);
      ox.restore();
    }
    // ---- patine : vignettage et reflet
    if (o.shape !== 'circle') {
      const vg = ox.createRadialGradient(W / 2, H * 0.4, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.38)');
      ox.globalCompositeOperation = 'source-atop';
      ox.fillStyle = vg;
      ox.fillRect(0, 0, W, H);
      ox.globalCompositeOperation = 'source-over';
    }
    return out;
  }

  // ------------------------------------------------------------------ scènes des événements (v2.7)
  // Une verrière propre à chaque événement : [motif, x, y, taille] (fractions de la verrière), « F: » = figure.
  const SCENES = {
    reliquaireVerre: [['chalice', 0.5, 0.54, 0.84], ['star', 0.2, 0.3, 0.3], ['star', 0.8, 0.3, 0.3]],
    forgeNoire: [['flame', 0.32, 0.52, 0.8], ['sword', 0.72, 0.5, 0.86]],
    confessionnal: [['F:booth', 0.5, 0.52, 0.98]],
    fontaine: [['chalice', 0.5, 0.6, 0.76], ['drop', 0.5, 0.2, 0.36], ['drop', 0.3, 0.32, 0.24], ['drop', 0.7, 0.32, 0.24]],
    orgue: [['F:organ', 0.5, 0.52, 0.98]],
    gisant: [['F:effigy', 0.5, 0.52, 0.98]],
    vitrailPleure: [['eye', 0.5, 0.42, 0.78], ['drop', 0.5, 0.88, 0.3], ['drop', 0.3, 0.8, 0.22]],
    pelerin: [['feather', 0.4, 0.5, 0.9], ['moon', 0.8, 0.3, 0.4]],
    cloches: [['bell', 0.3, 0.5, 0.82], ['bell', 0.72, 0.52, 0.62]],
    bibliotheque: [['book', 0.26, 0.56, 0.62], ['book', 0.74, 0.56, 0.62], ['candle', 0.5, 0.42, 0.62]],
    pacte: [['skull', 0.34, 0.5, 0.8], ['hand', 0.74, 0.54, 0.72]],
    forge: [['flame', 0.28, 0.54, 0.7], ['axe', 0.7, 0.5, 0.84]],
    miroir: [['eye', 0.28, 0.5, 0.62], ['eye', 0.72, 0.5, 0.62], ['moon', 0.5, 0.5, 0.34]],
    apothicaire: [['flask', 0.28, 0.54, 0.76], ['flask', 0.72, 0.58, 0.58], ['star', 0.5, 0.28, 0.3]],
    scriptorium: [['book', 0.46, 0.58, 0.76], ['feather', 0.8, 0.36, 0.56]],
    puits: [['drop', 0.5, 0.44, 0.78], ['coin', 0.22, 0.72, 0.28], ['coin', 0.8, 0.76, 0.24]],
    reclus: [['F:hooded', 0.5, 0.52, 0.98]],
    banquet: [['skull', 0.5, 0.5, 0.66], ['chalice', 0.2, 0.6, 0.5], ['candle', 0.82, 0.54, 0.62]],
    atelier: [['flask', 0.3, 0.54, 0.7], ['hourglass', 0.72, 0.5, 0.74]],
    rosaceBrisee: [['rose', 0.5, 0.5, 0.9], ['shard', 0.5, 0.5, 0.42]],
    mendiant: [['hand', 0.46, 0.52, 0.84], ['coin', 0.82, 0.3, 0.28]],
    pelerinGratitude: [['feather', 0.32, 0.5, 0.8], ['sun', 0.74, 0.42, 0.62]],
    pelerinTraque: [['feather', 0.32, 0.5, 0.8], ['skull', 0.74, 0.5, 0.6]],
    creancier: [['coin', 0.28, 0.5, 0.6], ['hand', 0.72, 0.52, 0.78]],
    reclusLibere: [['F:hooded', 0.32, 0.52, 0.94], ['sun', 0.76, 0.4, 0.62], ['key', 0.9, 0.78, 0.26]],
    sacristie: [['door', 0.36, 0.5, 0.9], ['flask', 0.76, 0.58, 0.6]],
    hospice: [['heart', 0.5, 0.5, 0.8], ['star', 0.22, 0.3, 0.28], ['star', 0.78, 0.3, 0.28]],
    chandelier: [['candle', 0.5, 0.5, 0.9], ['candle', 0.22, 0.64, 0.54], ['candle', 0.78, 0.64, 0.54]],
    echo: [['bell', 0.5, 0.5, 0.7], ['moon', 0.18, 0.28, 0.3], ['moon', 0.82, 0.28, 0.3]],
    ossuaire: [['skull', 0.3, 0.58, 0.6], ['skull', 0.7, 0.58, 0.6], ['skull', 0.5, 0.34, 0.5]],
    serre: [['rose', 0.5, 0.44, 0.7], ['drop', 0.2, 0.76, 0.3], ['drop', 0.8, 0.76, 0.3]],
    colporteur: [['coin', 0.3, 0.54, 0.62], ['key', 0.72, 0.5, 0.7]],
    cartographe: [['eye', 0.5, 0.36, 0.6], ['star', 0.24, 0.68, 0.34], ['moon', 0.76, 0.68, 0.34]],
    cenotaphe: [['crown', 0.5, 0.26, 0.4], ['sword', 0.5, 0.6, 0.9]],
    fonts: [['chalice', 0.5, 0.64, 0.7], ['drop', 0.5, 0.24, 0.4]],
    fondeur: [['bell', 0.5, 0.5, 0.8], ['flame', 0.22, 0.72, 0.4], ['flame', 0.78, 0.72, 0.4]],
    mosaiste: [['shard', 0.3, 0.5, 0.7], ['shard', 0.7, 0.5, 0.7], ['hand', 0.5, 0.64, 0.5]],
  };

  /**
   * Renvoie une URL d'image mise en cache. Le PNG est gardé tel quel pour le cache durable, mais l'interface reçoit
   * une adresse blob: courte : redessiner la main ou la carte ne fait plus analyser ni hacher des centaines de
   * kilo-octets de texte, et le navigateur réutilise l'image déjà décodée pour chaque carte affichée de nouveau.
   */
  const blobs = {};
  function blobUrl(key) {
    if (blobs[key]) return blobs[key];
    const d = cache[key];
    if (typeof URL === 'undefined' || !URL.createObjectURL || typeof Blob === 'undefined' || typeof atob === 'undefined') return d;
    try {
      const bin = atob(d.slice(d.indexOf(',') + 1));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      blobs[key] = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      return blobs[key];
    } catch (e) {
      return d;
    }
  }
  function url(key, opts) {
    if (!cache[key]) {
      const c = render(opts);
      cache[key] = c.toDataURL('image/png');
      persist(key, cache[key]);
    }
    return blobUrl(key);
  }

  // ------------------------------------------------------------------ cache durable (IndexedDB)
  // Les vitraux sont dessinés une seule fois par version du jeu et par densité d'écran :
  // aux lancements suivants, on relit les images déjà prêtes au lieu de les redessiner.
  const DB_NAME = 'grimoire-vitrail-art';
  const STORE = 'img';
  const tag = () => (window.GRIMOIRE_VERSION || 'dev') + '@' + DPR + ':';
  let db = null;
  let pending = [];
  let flushing = false;

  function openDb() {
    return new Promise((ok) => {
      try {
        if (!window.indexedDB) return ok(null);
        const rq = indexedDB.open(DB_NAME, 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
        rq.onsuccess = () => ok(rq.result);
        rq.onerror = () => ok(null);
        rq.onblocked = () => ok(null);
      } catch (e) {
        ok(null);
      }
    });
  }

  /** Relit le cache durable (et efface les images des anciennes versions). */
  function warm() {
    return openDb().then(
      (d) =>
        new Promise((ok) => {
          if (!d) return ok(0);
          db = d;
          try {
            const mine = tag();
            const tx = d.transaction(STORE, 'readwrite');
            const st = tx.objectStore(STORE);
            let n = 0;
            const cur = st.openCursor();
            cur.onsuccess = () => {
              const c = cur.result;
              if (!c) return;
              if (typeof c.key === 'string' && c.key.startsWith(mine) && typeof c.value === 'string') {
                const k = c.key.slice(mine.length);
                if (!cache[k]) cache[k] = c.value;
                n++;
              } else c.delete();
              c.continue();
            };
            tx.oncomplete = () => ok(n);
            tx.onerror = tx.onabort = () => ok(n);
          } catch (e) {
            ok(0);
          }
        })
    );
  }

  function persist(key, value) {
    if (!db) return;
    pending.push([key, value]);
    if (flushing) return;
    flushing = true;
    const later = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    later(() => {
      flushing = false;
      const batch = pending;
      pending = [];
      try {
        const tx = db.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        const mine = tag();
        batch.forEach(([k, v]) => st.put(v, mine + k));
      } catch (e) {
        /* stockage plein ou refusé : le jeu continue sans cache durable */
      }
    });
  }

  /** Image déjà prête dans la mémoire ? (sert aux tests et au préchauffage) */
  const cached = (key) => !!cache[key];

  // ------------------------------------------------------------------ préréglages
  const TYPE_STYLE = {
    atk: { pal: 'rubis', a: 'os', b: 'or', c: 'braise' },
    skl: { pal: 'saphir', a: 'os', b: 'or', c: 'braise' },
    pow: { pal: 'amethyste', a: 'or', b: 'os', c: 'braise' },
    curse: { pal: 'nuit', a: 'amethyste', b: 'rubis', c: 'sang' },
  };
  const seedOf = (s) => {
    let h = 7;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  };
  const DPR = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);

  /**
   * Chaque carte a sa composition, unique dans tout le jeu (audit 8.1) : son motif principal et, selon ce qu'elle fait
   * (brûler, soigner, piocher…), un second motif ; un cadrage (centré, gros plan, de biais, en blason…) ; un ornement
   * (cadre, arche, nimbe, bande, sol, rayons) dans une seconde teinte ; et le point d'où vient la lumière.
   * La couleur de fond reste celle du type et du héros, pour qu'on reconnaisse une Attaque d'un coup d'œil.
   * `def.scene` impose une scène à la main.
   */
  const ACCENTS = [
    [/Brûlure/, 'flame'], [/Fêlure/, 'shard'], [/Faiblesse/, 'moon'], [/Épines/, 'lance'], [/Armure/, 'shield'], [/Soigne|PV/, 'heart'],
    [/Pioche/, 'book'], [/Encre/, 'flask'], [/Force/, 'fist'], [/tous les ennemis|à tous/, 'axe'], [/Épuise/, 'hourglass'], [/Mort|tomb/, 'skull'],
    [/rosace|Éclat|pastille/, 'rose'], [/vitrail/, 'key'],
  ];
  const SPARE = ['star', 'rose', 'sun', 'moon', 'feather', 'key', 'candle', 'bell'];
  // cadrages : [motif principal x, y, taille], second motif [x, y, taille], troisième (ou null)
  const FRAMES = {
    centre: [[0.5, 0.52, 0.84], [0.84, 0.22, 0.26], null],
    gros: [[0.57, 0.6, 1.16], [0.15, 0.24, 0.3], null],
    gauche: [[0.36, 0.52, 0.8], [0.78, 0.36, 0.44], null],
    droite: [[0.64, 0.52, 0.8], [0.22, 0.36, 0.44], null],
    biais: [[0.5, 0.5, 0.86], [0.85, 0.76, 0.3], null],
    blason: [[0.5, 0.56, 0.72], [0.14, 0.3, 0.3], [0.86, 0.3, 0.3]],
    bas: [[0.5, 0.62, 0.86], [0.18, 0.2, 0.3], [0.82, 0.2, 0.22]],
  };
  const ORNS = ['aucun', 'cadre', 'arche', 'nimbe', 'bande', 'sol', 'rayons'];
  // seconde teinte de l'ornement : pas de verre blanc, qui concurrencerait le motif
  const SECOND = {
    rubis: ['or', 'ambre', 'nuit', 'saphir'], saphir: ['or', 'ciel', 'nuit', 'amethyste'], amethyste: ['or', 'nuit', 'ambre', 'saphir'],
    ambre: ['rubis', 'or', 'nuit', 'amethyste'], nuit: ['rubis', 'amethyste', 'or', 'saphir'], os: ['or', 'ambre', 'saphir', 'nuit'],
    ciel: ['saphir', 'or', 'nuit', 'amethyste'], or: ['ambre', 'nuit', 'rubis', 'saphir'],
  };
  const LIGHTS = [[0.5, 0.0], [0.22, 0.0], [0.78, 0.0], [0.5, 0.3]];
  /** Palette de fond et couleurs du motif : la lumière de chaque héros (améthyste et ambre pour la Sorcière, rubis et nuit pour le Saigneur). */
  function cardStyle(def) {
    let st = TYPE_STYLE[def.type];
    if (def.hero === 'sorciere') st = Object.assign({}, st, { pal: { atk: 'ambre', skl: 'amethyste', pow: 'nuit' }[def.type] || st.pal, a: def.type === 'pow' ? 'or' : 'os' });
    if (def.hero === 'neutre') st = Object.assign({}, st, { pal: { atk: 'os', skl: 'ciel', pow: 'or' }[def.type] || st.pal });
    if (def.hero === 'saigneur') st = Object.assign({}, st, { pal: { atk: 'rubis', skl: 'nuit', pow: 'rubis' }[def.type] || st.pal, c: 'sang' });
    return st;
  }
  // le second motif se lit dans le texte français de la carte : la même illustration dans toutes les langues
  let rev = null;
  const frText = (t) => {
    const d = G.I18N && G.I18N.dict;
    if (!d || !t) return t || '';
    if (!rev) {
      rev = new Map();
      for (const k in d) if (!rev.has(d[k])) rev.set(d[k], k);
    }
    return rev.get(t) || t;
  };
  /** Toutes les compositions, tirées une fois : deux cartes au même motif n'ont jamais le même cadrage et le même ornement. */
  let compositions = null;
  function composeAll() {
    const out = {};
    const used = new Set();
    const pairs = new Set();
    for (const id of Object.keys(G.CARDS)) {
      const def = G.CARDS[id];
      const st = cardStyle(def);
      const text = frText(def.text) + ' ' + frText(def.textUp);
      const seed = seedOf(id);
      const acc = (ACCENTS.find(([re, m]) => m !== def.art && re.test(text)) || [0, SPARE.filter((m) => m !== def.art)[seed % 7]])[1];
      const sec = SECOND[st.pal] || ['or', 'os', 'nuit', 'ambre'];
      const fk = Object.keys(FRAMES);
      let pick = null;
      // on parcourt les combinaisons dans un ordre propre à la carte, et on garde la première encore libre
      for (let t = 0; t < fk.length * ORNS.length * sec.length && !pick; t++) {
        const frame = fk[(seed + t) % fk.length];
        const orn = ORNS[(Math.floor(seed / 7) + Math.floor(t / fk.length)) % ORNS.length];
        const pal2 = sec[(Math.floor(seed / 49) + Math.floor(t / (fk.length * ORNS.length))) % sec.length];
        const sig = [def.art, acc, frame, orn, pal2].join('|');
        if (used.has(sig) || pairs.has(def.art + '|' + frame + '|' + orn)) continue;
        used.add(sig);
        pairs.add(def.art + '|' + frame + '|' + orn);
        pick = { frame, orn, pal2 };
      }
      pick = pick || { frame: 'centre', orn: 'aucun', pal2: sec[0] };
      const [m1, m2, m3] = FRAMES[pick.frame];
      const tilt = pick.frame === 'biais' ? (seed % 2 ? 24 : -24) : pick.frame === 'gros' ? (seed % 2 ? 12 : -12) : 0;
      const scene = def.scene || [[def.art, m1[0], m1[1], m1[2], tilt], [acc, m2[0], m2[1], m2[2]]].concat(m3 ? [[pick.frame === 'bas' ? 'star' : acc, m3[0], m3[1], m3[2]]] : []);
      const zone =
        pick.orn === 'aucun' || pick.orn === 'rayons' && def.scene ? null
          : pick.orn === 'nimbe' ? { kind: 'nimbe', x: m1[0], y: m1[1] - 0.04, r: 0.36 * Math.min(1.1, m1[2] + 0.2) }
            : pick.orn === 'bande' ? { kind: 'bande', c: 0.7, s: seed % 2 ? 1 : -1 }
              : pick.orn === 'rayons' ? { kind: 'rayons', x: m1[0], y: m1[1] }
                : { kind: pick.orn };
      out[id] = {
        scene, zone, pal: st.pal, pal2: pick.pal2, a: st.a, b: st.b, c: st.c, frame: pick.frame, orn: pick.orn, acc,
        light: LIGHTS[Math.floor(seed / 343) % LIGHTS.length], cell: 30 + (seed % 4) * 3,
        layout: pick.orn === 'rayons' || pick.frame === 'blason' ? 'radial' : 'grid', center: [m1[0], m1[1]],
      };
    }
    return out;
  }
  /** Composition d'une carte (sert aussi aux tests : unicité, motifs connus). */
  function cardComposition(id) {
    compositions = compositions || composeAll();
    return compositions[id];
  }

  const Art = {
    PAL,
    render,
    cardArt(id) {
      const k = cardComposition(id);
      return url('card:' + id, {
        w: Math.round(150 * DPR), h: Math.round(104 * DPR), seed: seedOf(id), motif: G.CARDS[id].art, scene: k.scene, zone: k.zone,
        pal: k.pal, pal2: k.pal2, a: k.a, b: k.b, c: k.c, cell: k.cell, layout: k.layout, center: k.center, light: k.light, scale: 1.04,
      });
    },
    cardComposition,
    enemy(id) {
      const def = G.ENEMIES[id];
      // lueur derrière la figure : une teinte claire qui ne se confond pas avec celle du monstre
      const glows = { 1: ['or', 'ciel', 'ambre'], 2: ['ciel', 'ambre', 'or'], 3: ['ciel', 'or', 'ambre'] }[def.act] || ['ambre'];
      const bPal = def.palB || (def.pal === 'os' ? 'or' : 'os');
      const glow = glows.find((g) => g !== def.pal && g !== bPal) || glows[0];
      return url('enemy:' + id, {
        w: Math.round(200 * DPR), h: Math.round(250 * DPR), seed: seedOf(id), motif: def.art, figure: true,
        pal: 'nuit', glow, a: def.pal, b: bPal, c: def.boss ? 'braise' : 'sang', cell: 26,
        layout: 'radial', center: [0.5, 0.45], shape: 'arch', light: [0.5, 0.35], halo: true,
      });
    },
    hero(id) {
      const h = G.HEROES[id];
      return url('hero:' + id, {
        w: Math.round(160 * DPR), h: Math.round(220 * DPR), seed: seedOf(id), motif: h.art, figure: true,
        // le Chevalier porte une armure claire sur fond saphir ; les autres une robe à leur couleur sur fond de nuit
        pal: h.color === 'saphir' ? 'saphir' : 'nuit', a: h.color === 'saphir' ? 'os' : h.color, b: h.color === 'saphir' ? 'saphir' : 'os', c: 'braise', cell: 28,
        layout: 'radial', center: [0.5, 0.38], shape: 'arch', light: [0.5, 0.3], halo: true,
      });
    },
    relic(id) {
      // une silhouette claire sur fond uni (audit 8.1) : grandes pièces dans le motif, plomb épais pour le contour
      const r = G.RELICS[id];
      // les reliques sombres (nuit, saphir, améthyste) se posent sur un fond clair, les autres sur la nuit
      const dark = r.pal === 'nuit' || r.pal === 'saphir' || r.pal === 'amethyste';
      return url('relic:' + id, {
        w: Math.round(72 * DPR), h: Math.round(72 * DPR), seed: seedOf(id), motif: r.art, plain: true,
        pal: dark ? 'os' : 'nuit', a: r.pal, b: 'or', c: 'braise', cell: 40, layout: 'grid', shape: 'circle', light: [0.4, 0.3], scale: 1.02, leadScale: 1.7,
      });
    },
    vitrail(id) {
      const v = G.VITRAUX[id];
      return url('vitrail:' + id, {
        w: Math.round(84 * DPR), h: Math.round(84 * DPR), seed: seedOf('v' + id), motif: v.art,
        pal: v.pal, a: 'os', b: 'or', c: 'braise', cell: 18, layout: 'radial', shape: 'circle', light: [0.4, 0.3], scale: 0.8, leadScale: 1.6, halo: true,
      });
    },
    node(type, done) {
      const m = { combat: ['sword', 'rubis'], elite: ['skull', 'amethyste'], merchant: ['coin', 'or'], altar: ['candle', 'ambre'], event: ['eye', 'saphir'], boss: ['crown', 'rubis'], treasure: ['key', 'or'] }[type];
      return url('node:' + type + (done ? ':d' : ''), {
        w: Math.round(64 * DPR), h: Math.round(64 * DPR), seed: seedOf(type), motif: m[0],
        pal: done ? 'nuit' : m[1], a: done ? 'nuit' : 'os', b: 'or', c: 'braise', cell: 18, layout: 'radial', shape: 'circle', light: [0.4, 0.3], scale: 0.7, leadScale: 1.5,
      });
    },
    potion(id) {
      const pot = G.POTIONS[id];
      return url('potion:' + id, {
        w: Math.round(56 * DPR), h: Math.round(56 * DPR), seed: seedOf(id), motif: 'flask',
        pal: 'nuit', a: 'os', b: 'or', c: pot.pal, cell: 16, layout: 'radial', shape: 'circle', light: [0.4, 0.3], scale: 0.86, leadScale: 1.3,
      });
    },
    event(ev) {
      return url('event:' + ev.id, {
        w: Math.round(300 * DPR), h: Math.round(150 * DPR), seed: seedOf(ev.id), motif: ev.art, scene: SCENES[ev.id],
        pal: ev.pal, a: 'os', b: 'or', c: 'braise', cell: 30, layout: 'radial', center: [0.5, 0.5], light: [0.5, 0.2], scale: 0.9,
      });
    },
    rosace(key, pal, size) {
      return url('rosace:' + key, {
        w: Math.round(size * DPR), h: Math.round(size * DPR), seed: seedOf(key), motif: 'rose',
        pal: 'nuit', a: pal, b: 'or', c: 'braise', cell: 22, layout: 'radial', shape: 'circle', light: [0.5, 0.5], scale: 0.95, halo: true,
      });
    },
  };
  Art.ready = warm();
  Art.cached = cached;
  G.Art = Art;
})(window.G = window.G || {});
