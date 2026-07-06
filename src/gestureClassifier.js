// ─────────────────────────────────────────────────────────────────
//  Clasificador de gestos LSPy — Lengua de Señas Paraguaya
//  Basado en el alfabeto dactilológico oficial de la LSPy
//  Fuente: manosalaobraparaguay.blogspot.com / signario SLS Paraguay
//
//  El dactilológico de LSPy es UNIMANUAL (mano dominante).
//  Las configuraciones son similares al alfabeto latinoamericano
//  estándar, con algunas diferencias propias del Paraguay.
//
//  NOTAS IMPORTANTES DEL ALFABETO LSPy:
//   - F es la letra más difícil
//   - H se mueve hacia la derecha
//   - J se dibuja en el aire
//   - Ñ se mueve en vaivén
//   - P es igual que K pero horizontal
//   - X se trae hacia uno mismo
//   - Z se dibuja en el aire
//   - 9 se hace moviendo la muñeca hacia abajo
// ─────────────────────────────────────────────────────────────────

// Índices de landmarks MediaPipe
const WRIST     = 0;
const THUMB_CMC = 1, THUMB_MCP = 2, THUMB_IP = 3,  THUMB_TIP  = 4;
const INDEX_MCP = 5, INDEX_PIP = 6, INDEX_DIP = 7,  INDEX_TIP  = 8;
const MIDDLE_MCP= 9, MIDDLE_PIP=10, MIDDLE_DIP=11,  MIDDLE_TIP =12;
const RING_MCP  =13, RING_PIP  =14, RING_DIP  =15,  RING_TIP   =16;
const PINKY_MCP =17, PINKY_PIP =18, PINKY_DIP =19,  PINKY_TIP  =20;

// ── Utilidades geométricas ────────────────────────────────────────

function dist(a, b) {
  return Math.sqrt((a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2);
}

function dist2d(a, b) {
  return Math.sqrt((a.x-b.x)**2 + (a.y-b.y)**2);
}

// Dedo extendido: punta claramente por encima del nudillo
function up(lm, tip, pip, mcp) {
  return lm[tip].y < lm[pip].y - 0.025 && lm[pip].y < lm[mcp].y + 0.01;
}

// Dedo claramente doblado hacia abajo
function down(lm, tip, mcp) {
  return lm[tip].y > lm[mcp].y - 0.01;
}

// Dedo en gancho (tip entre pip y mcp en altura)
function hooked(lm, tip, pip, mcp) {
  return lm[tip].y > lm[pip].y - 0.01 && lm[tip].y < lm[mcp].y + 0.03;
}

// Pulgar extendido lateralmente (alejado de la palma)
function thumbOut(lm) {
  // tip más alejado del índice MCP que el IP
  return lm[THUMB_TIP].x < lm[THUMB_IP].x - 0.015;
}

// Pulgar apuntando hacia arriba
function thumbUp(lm) {
  return lm[THUMB_TIP].y < lm[THUMB_MCP].y - 0.05;
}

// Distancias clave
function dists(lm) {
  return {
    ti: dist(lm[THUMB_TIP], lm[INDEX_TIP]),   // pulgar-índice
    tm: dist(lm[THUMB_TIP], lm[MIDDLE_TIP]),  // pulgar-medio
    tr: dist(lm[THUMB_TIP], lm[RING_TIP]),    // pulgar-anular
    tp: dist(lm[THUMB_TIP], lm[PINKY_TIP]),   // pulgar-meñique
    im: dist(lm[INDEX_TIP], lm[MIDDLE_TIP]),  // índice-medio
    mr: dist(lm[MIDDLE_TIP], lm[RING_TIP]),   // medio-anular
    rp: dist(lm[RING_TIP],  lm[PINKY_TIP]),   // anular-meñique
    // pulgar a nudillo índice (para detectar pulgar encima del puño)
    tImcp: dist(lm[THUMB_TIP], lm[INDEX_MCP]),
  };
}

const T  = 0.055; // umbral "tocando"
const N  = 0.09;  // umbral "cerca"
const touch = d => d < T;
const near  = d => d < N;

// ── Estado de todos los dedos ─────────────────────────────────────
function f(lm) {
  return {
    I:  up(lm, INDEX_TIP,  INDEX_PIP,  INDEX_MCP),   // índice extendido
    M:  up(lm, MIDDLE_TIP, MIDDLE_PIP, MIDDLE_MCP),  // medio extendido
    R:  up(lm, RING_TIP,   RING_PIP,   RING_MCP),    // anular extendido
    P:  up(lm, PINKY_TIP,  PINKY_PIP,  PINKY_MCP),   // meñique extendido
    Ic: down(lm, INDEX_TIP,  INDEX_MCP),  // índice cerrado
    Mc: down(lm, MIDDLE_TIP, MIDDLE_MCP),
    Rc: down(lm, RING_TIP,   RING_MCP),
    Pc: down(lm, PINKY_TIP,  PINKY_MCP),
    Ih: hooked(lm, INDEX_TIP, INDEX_PIP, INDEX_MCP),  // índice en gancho
    TL: thumbOut(lm),   // pulgar lateral (extendido)
    TU: thumbUp(lm),    // pulgar arriba
  };
}

// ── Catálogo de gestos LSPy ───────────────────────────────────────
// Cada entrada: { id, label, type, description, check(lm,fi,d) → confianza 0..1 }
// type: 'letter' | 'number' | 'greeting'
// Orden importante: primero los más específicos, luego los generales

const GESTURES = [

  {
    id: 'HOLA',
    label: 'HOLA',
    type: 'greeting',
    description: 'Palma abierta y dedos separados',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P) return 0;

      const spread =
        dist2d(lm[INDEX_TIP], lm[PINKY_TIP]);

      if (spread < 0.18) return 0;

      return 0.90;
    }
  },

  {
    id: 'GRACIAS',
    label: 'GRACIAS',
    type: 'greeting',
    description: 'Mano abierta con dedos juntos',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P)
        return 0;

      const spread =
        dist2d(lm[INDEX_TIP], lm[PINKY_TIP]);

      if (spread > 0.14)
        return 0;

      return 0.87;
    }
  },

  {
    id: 'BUENOS_DIAS',
    label: 'BUENOS DÍAS',
    type: 'greeting',
    description: 'Pulgar arriba pronunciado',
    check(lm, fi, d) {

      if (fi.I || fi.M || fi.R || fi.P)
        return 0;

      if (!fi.TU)
        return 0;

      const delta =
        lm[THUMB_MCP].y -
        lm[THUMB_TIP].y;

      if (delta < 0.08)
        return 0;

      return 0.88;
    }
  },

  {
    id: 'SI',
    label: 'SÍ',
    type: 'greeting',
    description: 'Puño cerrado',
    check(lm, fi, d) {

      if (!fi.Ic ||
          !fi.Mc ||
          !fi.Rc ||
          !fi.Pc)
        return 0;

      if (fi.TL || fi.TU)
        return 0;

      return 0.84;
    }
  },

  {
    id: 'NO',
    label: 'NO',
    type: 'greeting',
    description: 'Índice vertical',
    check(lm, fi, d) {

      if (!fi.I)
        return 0;

      if (fi.M || fi.R || fi.P)
        return 0;

      return 0.83;
    }
  },

  {
    id: 'BIEN',
    label: 'BIEN',
    type: 'greeting',
    description: 'Pulgar arriba corto',
    check(lm, fi, d) {

      if (fi.I || fi.M || fi.R || fi.P)
        return 0;

      if (!fi.TU)
        return 0;

      const delta =
        lm[THUMB_MCP].y -
        lm[THUMB_TIP].y;

      if (delta < 0.05 || delta > 0.08)
        return 0;

      return 0.82;
    }
  },

  {
    id: 'AYUDA',
    label: 'AYUDA',
    type: 'greeting',
    description: 'Índice y meñique extendidos',
    check(lm, fi, d) {

      if (!fi.I || !fi.P)
        return 0;

      if (fi.M || fi.R)
        return 0;

      if (!fi.TL && !fi.TU)
        return 0;

      return 0.91;
    }
  },

  {
    id: 'POR_FAVOR',
    label: 'POR FAVOR',
    type: 'greeting',
    description: 'Pulgar y meñique extendidos',
    check(lm, fi, d) {

      if (fi.I || fi.M || fi.R)
        return 0;

      if (!fi.P)
        return 0;

      if (!fi.TL && !fi.TU)
        return 0;

      return 0.86;
    }
  },

  {
    id: 'NO_ENTIENDO',
    label: 'NO ENTIENDO',
    type: 'greeting',
    description: 'Índice en gancho',
    check(lm, fi, d) {

      if (!fi.Ih)
        return 0;

      if (fi.M || fi.R || fi.P)
        return 0;

      return 0.84;
    }
  },

  {
    id: 'PERMISO',
    label: 'PERMISO',
    type: 'greeting',
    description: 'Índice y medio juntos',
    check(lm, fi, d) {

      if (!fi.I || !fi.M)
        return 0;

      if (fi.R || fi.P)
        return 0;

      if (d.im > 0.06)
        return 0;

      return 0.85;
    }
  },

  {
    id: 'ADIOS',
    label: 'ADIÓS',
    type: 'greeting',
    description: 'Índice y medio separados',
    check(lm, fi, d) {

      if (!fi.I || !fi.M)
        return 0;

      if (fi.R || fi.P)
        return 0;

      if (d.im < 0.075)
        return 0;

      return 0.87;
    }
  }

];


// ── Clasificador principal ─────────────────────────────────────────

export function classifyGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;

  const lm = landmarks;
  const fi = f(lm);
  const d  = dists(lm);

  let best = null;
  let bestConf = 0;

  for (const g of GESTURES) {
    const conf = g.check(lm, fi, d);
    if (conf > bestConf) {
      bestConf = conf;
      best = g;
    }
  }

  if (!best || bestConf === 0) return null;
  if (bestConf < 0.82) {
  return null;
}

  return {
    letter:      best.label,
    id:          best.id,
    type:        best.type,
    description: best.description,
    confidence:  bestConf,
  };
}

// ── Buffer de estabilización ───────────────────────────────────────

export class GestureBuffer {
  constructor(bufferSize = 30, minConfidence = 0.82, minConsistency = 0.75) {
    this.buffer          = [];
    this.bufferSize      = bufferSize;
    this.minConfidence   = minConfidence;
    this.minConsistency  = minConsistency;
    this.lastStable      = null;
    this.lastStableTime  = 0;
    this.cooldown        = 3000; // ms entre repeticiones del mismo gesto
  }

  add(prediction) {
    this.buffer.push(prediction || null);
    if (this.buffer.length > this.bufferSize) this.buffer.shift();
  }

  getStable() {
    if (this.buffer.length < Math.floor(this.bufferSize * 0.45)) return null;

    const valid = this.buffer.filter(
      p => p !== null && p.confidence >= this.minConfidence
    );
    if (valid.length < 3) return null;

    const counts = {};
    valid.forEach(p => { counts[p.letter] = (counts[p.letter] || 0) + 1; });

    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!top) return null;

    const consistency = top[1] / this.buffer.length;
    if (consistency < this.minConsistency) return null;

    const letter = top[0];
    const now    = Date.now();

    if (letter === this.lastStable && now - this.lastStableTime < this.cooldown) {
      return { letter, confidence: consistency, pending: true };
    }

    return { letter, confidence: consistency, pending: false };
  }

  confirmLetter(letter) {
    this.lastStable     = letter;
    this.lastStableTime = Date.now();
    this.buffer         = [];
  }

  reset() {
    this.buffer         = [];
    this.lastStable     = null;
    this.lastStableTime = 0;
  }
}

// ── Catálogo público (para la guía) ───────────────────────────────
export const GESTURE_CATALOG = GESTURES;