// ─────────────────────────────────────────────────────────────────
//  LSPy — Lengua de Señas Paraguaya
//  Clasificador PROVISIONAL basado en imagen oficial LSPy
//  
//  Este archivo será REEMPLAZADO por el modelo de Teachable Machine.
//  Por ahora sirve como guía de referencia para la app.
//
//  Fuente de señas: imagen oficial del alfabeto LSPy
// ─────────────────────────────────────────────────────────────────

const WRIST = 0, T0 = 1, T1 = 2, T2 = 3, T3 = 4;
const I0 = 5, I1 = 6, I2 = 7, I3 = 8;
const M0 = 9, M1 = 10, M2 = 11, M3 = 12;
const R0 = 13, R1 = 14, R2 = 15, R3 = 16;
const P0 = 17, P1 = 18, P2 = 19, P3 = 20;

function dist(a, b) { return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2); }
function vec(a, b) { return { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function norm(v) { return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); }
function normalize(v) { const n = norm(v) || 1; return { x: v.x / n, y: v.y / n, z: v.z / n }; }

function getPalmAxes(lm) {
  return { up: normalize(vec(lm[WRIST], lm[M0])), lat: normalize(vec(lm[I0], lm[P0])) };
}
function projUp(lm, tip, mcp, ax) { return dot(vec(lm[mcp], lm[tip]), ax.up); }

function getFingers(lm) {
  const ax = getPalmAxes(lm);
  const pl = dist(lm[WRIST], lm[M0]);
  const ET = 0.28 * pl, CT = -0.05 * pl;
  const ext = (t, p, m) => { const tp = projUp(lm, t, m, ax), pp = projUp(lm, p, m, ax); return tp > ET && tp > pp * 0.6; };
  const curl = (t, m) => projUp(lm, t, m, ax) < CT;
  const tv = vec(lm[WRIST], lm[T3]);
  return {
    I: ext(I3, I1, I0), M: ext(M3, M1, M0), R: ext(R3, R1, R0), P: ext(P3, P1, P0),
    Ic: curl(I3, I0), Mc: curl(M3, M0), Rc: curl(R3, R0), Pc: curl(P3, P0),
    TU: dot(tv, ax.up) > pl * 0.3,
    TL: Math.abs(dot(tv, ax.lat)) > pl * 0.25,
    pl, ax
  };
}

function getDists(lm, pl) {
  const sc = pl || 1;
  return {
    ti: dist(lm[T3], lm[I3]) / sc, tm: dist(lm[T3], lm[M3]) / sc,
    tr: dist(lm[T3], lm[R3]) / sc, tp: dist(lm[T3], lm[P3]) / sc,
    im: dist(lm[I3], lm[M3]) / sc, mr: dist(lm[M3], lm[R3]) / sc,
    ip: dist(lm[I3], lm[P3]) / sc,
  };
}
const T = 0.28, N = 0.45;
const touch = d => d < T, near = d => d < N;

// ─────────────────────────────────────────────────────────────────
//  CATÁLOGO LSPy — descripciones basadas en imagen oficial
//  Letras con (*) requieren movimiento — Teachable Machine las aprenderá
// ─────────────────────────────────────────────────────────────────
const GESTURES = [

  // ── SALUDOS ───────────────────────────────────────────────────
  {
    id: 'HOLA', label: 'HOLA', type: 'greeting',
    description: 'Palma abierta hacia adelante, todos los dedos extendidos y separados',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || !f.P) return 0;
      if (d.ip < 0.7) return 0;
      return 0.90;
    }
  },
  {
    id: 'ADIOS', label: 'ADIOS', type: 'greeting',
    description: 'Mano abierta, dedos juntos, se mueve de lado a lado (*)',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || !f.P) return 0;
      if (d.ip > 0.55 || d.im > 0.18) return 0;
      return 0.82;
    }
  },
  {
    id: 'GRACIAS', label: 'GRACIAS', type: 'greeting',
    description: 'Mano abierta, dedos juntos, toca la barbilla y se aleja',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || !f.P) return 0;
      if (d.ip > 0.50 || d.im > 0.16) return 0;
      if (d.ip < 0.30) return 0;
      return 0.85;
    }
  },
  {
    id: 'SI', label: 'SÍ', type: 'greeting',
    description: 'Puño cerrado que asiente hacia abajo (*)',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!f.Ic || !f.Mc || !f.Rc || !f.Pc) return 0;
      if (f.TU || f.TL) return 0;
      return 0.83;
    }
  },
  {
    id: 'NO', label: 'NO', type: 'greeting',
    description: 'Índice y medio juntos, se mueven de lado a lado (*)',
    check(lm, f, d) {
      if (!f.I || !f.M || f.R || f.P) return 0;
      if (d.im > 0.15) return 0;
      if (f.TL || f.TU) return 0;
      return 0.80;
    }
  },
  {
    id: 'BIEN', label: 'BIEN', type: 'greeting',
    description: 'Pulgar arriba — todo bien / OK',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!f.TU) return 0;
      return 0.85;
    }
  },

  // ── ALFABETO LSPy (basado en imagen oficial) ──────────────────
  // A: puño cerrado, pulgar al costado
  {
    id: 'A', label: 'A', type: 'letter',
    description: 'Puño cerrado, pulgar al costado (no encima, no arriba)',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!f.Ic || !f.Mc || !f.Rc || !f.Pc) return 0;
      if (f.TU) return 0;
      if (touch(d.ti)) return 0;
      if (near(d.ti) && !f.TL) return 0.80;
      return 0;
    }
  },

  // B: índice y medio en V, pulgar lateral (imagen: dedos separados tipo paz)
  {
    id: 'B', label: 'B', type: 'letter',
    description: 'Índice y medio en V separados, pulgar extendido lateral',
    check(lm, f, d) {
      if (!f.I || !f.M || f.R || f.P) return 0;
      if (d.im < 0.20) return 0;
      if (!f.TL) return 0;
      return 0.83;
    }
  },

  // C: mano curvada en C
  {
    id: 'C', label: 'C', type: 'letter',
    description: 'Mano curvada en forma de C, todos los dedos semiflexionados',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      const iP = projUp(lm, I3, I0, f.ax) / f.pl;
      const mP = projUp(lm, M3, M0, f.ax) / f.pl;
      if (iP > 0.55 || mP > 0.55) return 0;
      if (iP < 0.05 || mP < 0.05) return 0;
      if (!near(d.ti) || touch(d.ti)) return 0;
      return 0.78;
    }
  },

  // D: índice y pulgar forman círculo, resto extendido (como OK con más dedos)
  {
    id: 'D', label: 'D', type: 'letter',
    description: 'Índice y pulgar forman círculo (O), medio+anular+meñique extendidos',
    check(lm, f, d) {
      if (!touch(d.ti)) return 0;
      if (!f.M || !f.R || !f.P) return 0;
      return 0.83;
    }
  },

  // E: cuatro dedos extendidos y separados (imagen: como 4/5 pero sin pulgar)
  {
    id: 'E', label: 'E', type: 'letter',
    description: 'Cuatro dedos extendidos y separados, pulgar doblado',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || !f.P) return 0;
      if (f.TU || f.TL) return 0;
      if (d.ip < 0.55) return 0;
      return 0.82;
    }
  },

  // F: índice+medio extendidos y juntos, pulgar lateral (imagen: dos dedos arriba)
  {
    id: 'F', label: 'F', type: 'letter',
    description: 'Índice y medio extendidos juntos, pulgar extendido, anular+meñique cerrados',
    check(lm, f, d) {
      if (!f.I || !f.M || f.R || f.P) return 0;
      if (d.im > 0.15) return 0;
      if (!f.TL && !f.TU) return 0;
      return 0.82;
    }
  },

  // G: solo índice arriba, mano horizontal hacia la derecha (*)
  {
    id: 'G', label: 'G', type: 'letter',
    description: 'Solo índice apunta hacia un lado (mano de lado, mov. derecha) (*)',
    check(lm, f, d) {
      if (!f.I || f.M || f.R || f.P) return 0;
      const tipVec = vec(lm[I0], lm[I3]);
      const pLat = Math.abs(dot(tipVec, f.ax.lat));
      const pUp = Math.abs(dot(tipVec, f.ax.up));
      if (pLat <= pUp * 0.7) return 0;
      return 0.77;
    }
  },

  // H: solo índice arriba, movimiento hacia la derecha (*)
  {
    id: 'H', label: 'H', type: 'letter',
    description: 'Solo índice extendido hacia arriba, movimiento hacia la derecha (*)',
    check(lm, f, d) {
      if (!f.I || f.M || f.R || f.P) return 0;
      if (f.TL || f.TU) return 0;
      const p = projUp(lm, I3, I0, f.ax) / f.pl;
      return p > 0.65 ? 0.74 : 0;
    }
  },

  // I: índice en gancho / doblado (imagen: índice curvado)
  {
    id: 'I', label: 'I', type: 'letter',
    description: 'Índice doblado en gancho hacia adentro, resto cerrado',
    check(lm, f, d) {
      if (f.M || f.R || f.P) return 0;
      if (f.TU || f.TL) return 0;
      const tipP = projUp(lm, I3, I0, f.ax);
      const pipP = projUp(lm, I1, I0, f.ax);
      const hooked = tipP > 0 && tipP < pipP * 0.85;
      return hooked ? 0.78 : 0;
    }
  },

  // J: igual que I pero con movimiento en J (*)
  {
    id: 'J', label: 'J (*)', type: 'letter',
    description: 'Igual que I pero trazando una J en el aire — requiere movimiento (*)',
    check(lm, f, d) { return 0; }
  },

  // K: índice+medio cruzados (imagen: dos dedos cruzados)
  {
    id: 'K', label: 'K', type: 'letter',
    description: 'Índice y medio extendidos y cruzados entre sí',
    check(lm, f, d) {
      if (!f.I || !f.M || f.R || f.P) return 0;
      if (d.im > 0.18) return 0;
      const crossed = lm[I3].x > lm[M3].x + 0.005;
      return crossed ? 0.79 : 0;
    }
  },

  // L: índice arriba + pulgar lateral (forma de L)
  {
    id: 'L', label: 'L', type: 'letter',
    description: 'Índice apunta arriba, pulgar extendido hacia un lado — forma L',
    check(lm, f, d) {
      if (!f.I || f.M || f.R || f.P) return 0;
      if (!f.TL || f.TU) return 0;
      return 0.86;
    }
  },

  // M: pulgar + índice juntos (imagen: like pinch pero con gesto específico)
  {
    id: 'M', label: 'M', type: 'letter',
    description: 'Pulgar e índice se tocan formando un círculo pequeño, resto doblado',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!touch(d.ti)) return 0;
      if (f.TU) return 0;
      return 0.78;
    }
  },

  // N: índice+medio extendidos juntos, mov. lateral (*)
  {
    id: 'N', label: 'N (*)', type: 'letter',
    description: 'Índice y medio juntos apuntando arriba, movimiento lateral (*)',
    check(lm, f, d) {
      if (!f.I || !f.M || f.R || f.P) return 0;
      if (d.im > 0.14) return 0;
      if (f.TL || f.TU) return 0;
      return 0.75;
    }
  },

  // Ñ: igual que N con movimiento en vaivén (*)
  {
    id: 'Ñ', label: 'Ñ (*)', type: 'letter',
    description: 'Igual que N pero con movimiento en vaivén — requiere movimiento (*)',
    check(lm, f, d) { return 0; }
  },

  // O: todos los dedos curvados formando O con pulgar
  {
    id: 'O', label: 'O', type: 'letter',
    description: 'Todos los dedos curvados formando una O con el pulgar',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!near(d.ti)) return 0;
      const iP = projUp(lm, I3, I0, f.ax) / f.pl;
      return (iP > 0.05 && iP < 0.55) ? 0.81 : 0;
    }
  },

  // P: índice+medio+anular extendidos, meñique+pulgar doblados
  {
    id: 'P', label: 'P', type: 'letter',
    description: 'Índice+medio+anular extendidos juntos, meñique y pulgar cerrados',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || f.P) return 0;
      if (f.TU || f.TL) return 0;
      if (d.im > 0.18 || d.mr > 0.18) return 0;
      return 0.81;
    }
  },

  // Q: índice+medio+anular extendidos, con puño (imagen similar a P pero diferente)
  {
    id: 'Q', label: 'Q', type: 'letter',
    description: 'Índice+medio+anular extendidos, pulgar lateral, meñique cerrado',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || f.P) return 0;
      if (!f.TL) return 0;
      return 0.79;
    }
  },

  // R: índice+medio en V separados (imagen: señal de paz/victoria)
  {
    id: 'R', label: 'R', type: 'letter',
    description: 'Índice y medio en V bien separados, resto cerrado',
    check(lm, f, d) {
      if (!f.I || !f.M || f.R || f.P) return 0;
      if (d.im < 0.22) return 0;
      if (f.TL || f.TU) return 0;
      return 0.84;
    }
  },

  // S: solo meñique extendido (imagen: meñique arriba)
  {
    id: 'S', label: 'S', type: 'letter',
    description: 'Solo meñique extendido hacia arriba, resto cerrado con pulgar',
    check(lm, f, d) {
      if (f.I || f.M || f.R) return 0;
      if (!f.P) return 0;
      if (f.TU || f.TL) return 0;
      return 0.87;
    }
  },

  // T: índice+medio doblados en gancho (imagen: dos garras)
  {
    id: 'T', label: 'T', type: 'letter',
    description: 'Índice y medio doblados en gancho, anular+meñique cerrados',
    check(lm, f, d) {
      if (f.R || f.P) return 0;
      if (f.I || f.M) return 0;
      const iTipP = projUp(lm, I3, I0, f.ax);
      const iPipP = projUp(lm, I1, I0, f.ax);
      const mTipP = projUp(lm, M3, M0, f.ax);
      const mPipP = projUp(lm, M1, M0, f.ax);
      const iH = iTipP > 0 && iTipP < iPipP * 0.9;
      const mH = mTipP > 0 && mTipP < mPipP * 0.9;
      return (iH && mH) ? 0.77 : 0;
    }
  },

  // U: V con movimiento lateral (*)
  {
    id: 'U', label: 'U (*)', type: 'letter',
    description: 'Índice y medio en V, movimiento lateral de ida y vuelta (*)',
    check(lm, f, d) { return 0; }
  },

  // V: índice+medio+anular en W/abanico (imagen: 3 dedos)
  {
    id: 'V', label: 'V', type: 'letter',
    description: 'Índice+medio+anular extendidos separados (forma de abanico/W)',
    check(lm, f, d) {
      if (!f.I || !f.M || !f.R || f.P) return 0;
      if (d.im < 0.15 || d.mr < 0.12) return 0;
      return 0.81;
    }
  },

  // W: índice+medio+anular extendidos con mov. lateral (*)
  {
    id: 'W', label: 'W (*)', type: 'letter',
    description: 'Índice+medio+anular extendidos, movimiento lateral (*)',
    check(lm, f, d) { return 0; }
  },

  // X: puño cerrado, movimiento hacia abajo (*)
  {
    id: 'X', label: 'X (*)', type: 'letter',
    description: 'Puño cerrado que se mueve hacia abajo — requiere movimiento (*)',
    check(lm, f, d) { return 0; }
  },

  // Y: puño cerrado (imagen: mano cerrada, diferente a A)
  {
    id: 'Y', label: 'Y', type: 'letter',
    description: 'Puño cerrado con pulgar encima de los dedos',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!f.Ic || !f.Mc || !f.Rc || !f.Pc) return 0;
      if (f.TU || f.TL) return 0;
      if (!near(d.ti)) return 0;
      return 0.76;
    }
  },

  // Z: índice+pulgar círculo (imagen: O pequeña)
  {
    id: 'Z', label: 'Z', type: 'letter',
    description: 'Índice y pulgar forman un círculo pequeño, resto doblado',
    check(lm, f, d) {
      if (f.I || f.M || f.R || f.P) return 0;
      if (!touch(d.ti)) return 0;
      if (!f.Mc || !f.Rc || !f.Pc) return 0;
      return 0.78;
    }
  },

  // A final (imagen muestra una A alternativa al final)
  {
    id: 'A2', label: 'A (alt)', type: 'letter',
    description: 'Variante de A: índice semiflexionado, resto cerrado',
    check(lm, f, d) { return 0; }
  },

  // ── NÚMEROS ───────────────────────────────────────────────────
  {
    id: '0', label: '0', type: 'number', description: 'Todos los dedos curvados formando O con el pulgar',
    check(lm, f, d) { if (f.I || f.M || f.R || f.P) return 0; if (!near(d.ti)) return 0; return 0.80; }
  },
  {
    id: '1', label: '1', type: 'number', description: 'Solo índice extendido hacia arriba',
    check(lm, f, d) { if (!f.I || f.M || f.R || f.P) return 0; if (f.TL || f.TU) return 0; return projUp(lm, I3, I0, f.ax) / f.pl > 0.65 ? 0.88 : 0; }
  },
  {
    id: '2', label: '2', type: 'number', description: 'Índice y medio extendidos',
    check(lm, f, d) { if (!f.I || !f.M || f.R || f.P) return 0; return 0.80; }
  },
  {
    id: '3', label: '3', type: 'number', description: 'Índice, medio y anular extendidos',
    check(lm, f, d) { if (!f.I || !f.M || !f.R || f.P) return 0; return 0.82; }
  },
  {
    id: '4', label: '4', type: 'number', description: 'Cuatro dedos extendidos, pulgar cerrado',
    check(lm, f, d) { if (!f.I || !f.M || !f.R || !f.P) return 0; if (f.TU || f.TL) return 0; return 0.84; }
  },
  {
    id: '5', label: '5', type: 'number', description: 'Todos los dedos extendidos y abiertos',
    check(lm, f, d) { if (!f.I || !f.M || !f.R || !f.P) return 0; if (!f.TL && !f.TU) return 0; return 0.86; }
  },
  {
    id: '6', label: '6', type: 'number', description: 'Meñique toca el pulgar, índice+medio+anular extendidos',
    check(lm, f, d) { if (!f.I || !f.M || !f.R || f.P) return 0; if (!touch(d.tp)) return 0; return 0.81; }
  },
  {
    id: '7', label: '7', type: 'number', description: 'Anular toca el pulgar, índice+medio+meñique extendidos',
    check(lm, f, d) { if (!f.I || !f.M || f.R || !f.P) return 0; if (!touch(d.tr)) return 0; return 0.81; }
  },
  {
    id: '8', label: '8', type: 'number', description: 'Medio toca el pulgar, índice+anular+meñique extendidos',
    check(lm, f, d) { if (!f.I || f.M || !f.R || !f.P) return 0; if (!touch(d.tm)) return 0; return 0.81; }
  },
  {
    id: '9', label: '9', type: 'number', description: 'Índice en gancho tocando el pulgar, bajar muñeca',
    check(lm, f, d) {
      if (f.M || f.R || f.P) return 0;
      if (!near(d.ti)) return 0;
      const tp = projUp(lm, I3, I0, f.ax), pp = projUp(lm, I1, I0, f.ax);
      return (tp > 0 && tp < pp * 0.9) ? 0.80 : 0;
    }
  },
];

export function classifyGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;
  const lm = landmarks, fi = getFingers(lm), d = getDists(lm, fi.pl);
  let best = null, bc = 0;
  for (const g of GESTURES) { const c = g.check(lm, fi, d); if (c > bc) { bc = c; best = g; } }
  if (!best || bc === 0) return null;
  return { letter: best.label, id: best.id, type: best.type, description: best.description, confidence: bc };
}

export class GestureBuffer {
  constructor(size = 18, minConf = 0.50, minCons = 0.45) {
    this.buf = []; this.size = size; this.minConf = minConf; this.minCons = minCons;
    this.last = null; this.lastTime = 0; this.cooldown = 1500;
  }
  add(p) { this.buf.push(p || null); if (this.buf.length > this.size) this.buf.shift(); }
  getStable() {
    if (this.buf.length < Math.floor(this.size * 0.4)) return null;
    const valid = this.buf.filter(p => p && p.confidence >= this.minConf);
    if (valid.length < 3) return null;
    const counts = {};
    valid.forEach(p => { counts[p.letter] = (counts[p.letter] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!top) return null;
    const cons = top[1] / this.buf.length;
    if (cons < this.minCons) return null;
    const letter = top[0], now = Date.now();
    if (letter === this.last && now - this.lastTime < this.cooldown)
      return { letter, confidence: cons, pending: true };
    return { letter, confidence: cons, pending: false };
  }
  confirmLetter(l) { this.last = l; this.lastTime = Date.now(); this.buf = []; }
  reset() { this.buf = []; this.last = null; this.lastTime = 0; }
}

export const GESTURE_CATALOG = GESTURES;
export function getRawFingerState(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;
  const lm = landmarks, fi = getFingers(lm), d = getDists(lm, fi.pl);
  return {
    I: fi.I, M: fi.M, R: fi.R, P: fi.P, TU: fi.TU, TL: fi.TL,
    dTI: d.ti.toFixed(2), dTM: d.tm.toFixed(2), dIM: d.im.toFixed(2)
  };
}