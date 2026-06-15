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

  // ═══════════════════════════════════════════════
  //  GESTOS DE SALUDO — palabras completas LSPy
  // ═══════════════════════════════════════════════

  {
    id: 'HOLA', label: 'HOLA', type: 'greeting',
    description: 'Palma abierta hacia adelante, todos los dedos extendidos y separados',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P) return 0;
      // Dedos bien separados (palma abierta tipo saludo)
      const spread = dist2d(lm[INDEX_TIP], lm[PINKY_TIP]) > 0.18;
      if (!spread) return 0;
      // Muñeca abajo de los MCPs (mano erguida)
      if (lm[WRIST].y < lm[MIDDLE_MCP].y) return 0;
      // Pulgar también extendido o al menos no totalmente cerrado
      return 0.90;
    }
  },

  {
    id: 'GRACIAS', label: 'GRACIAS', type: 'greeting',
    description: 'Mano abierta con dedos juntos, como lanzar un beso desde la barbilla',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P) return 0;
      // Dedos juntos (no abiertos)
      const tight = dist2d(lm[INDEX_TIP], lm[PINKY_TIP]) < 0.14;
      if (!tight) return 0;
      // Mano elevada (puntas por encima de la muñeca notablemente)
      const raised = lm[MIDDLE_TIP].y < lm[WRIST].y - 0.18;
      if (!raised) return 0;
      return 0.87;
    }
  },

  {
    id: 'BUENAS', label: 'BUENOS DÍAS', type: 'greeting',
    description: 'Pulgar arriba, puño cerrado — gesto de saludo positivo',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.TU) return 0;
      const tDist = lm[THUMB_MCP].y - lm[THUMB_TIP].y;
      if (tDist < 0.06) return 0;
      // Diferencia con "Bien": pulgar más pronunciado hacia arriba
      if (tDist < 0.08) return 0;
      return 0.85;
    }
  },

  {
    id: 'SI', label: 'SÍ', type: 'greeting',
    description: 'Puño cerrado que asiente (movimiento hacia abajo) — todos los dedos cerrados',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc || !fi.Rc || !fi.Pc) return 0;
      if (fi.TU || fi.TL) return 0; // pulgar no extendido
      return 0.83;
    }
  },

  {
    id: 'NO', label: 'NO', type: 'greeting',
    description: 'Índice extendido, se mueve de lado a lado. Resto de dedos cerrados',
    check(lm, fi, d) {
      if (!fi.I || fi.M || fi.R || fi.P) return 0;
      if (fi.TL || fi.TU) return 0;
      // Índice bien vertical
      const vert = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.08;
      return vert ? 0.82 : 0;
    }
  },

  {
    id: 'TE_AMO', label: 'TE AMO', type: 'greeting',
    description: 'ILY: pulgar + índice + meñique extendidos — seña internacional "Te Amo"',
    check(lm, fi, d) {
      if (!fi.I || fi.M || fi.R || !fi.P) return 0;
      if (!fi.TL && !fi.TU) return 0;
      const iUp = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.06;
      const pUp = lm[PINKY_TIP].y < lm[PINKY_MCP].y - 0.06;
      return (iUp && pUp) ? 0.91 : 0;
    }
  },

  {
    id: 'BIEN', label: 'BIEN', type: 'greeting',
    description: 'Pulgar arriba — "todo bien" / "ok"',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.TU) return 0;
      const tDist = lm[THUMB_MCP].y - lm[THUMB_TIP].y;
      return (tDist >= 0.05 && tDist < 0.08) ? 0.82 : 0;
    }
  },

  // ═══════════════════════════════════════════════
  //  ALFABETO LSPy (configuraciones dactilológicas)
  //
  //  LETRAS CON CONDICIONES MUY ESPECÍFICAS PRIMERO
  //  para evitar colisiones con letras similares
  // ═══════════════════════════════════════════════

  // ── F (la más difícil según el blog LSPy) ──
  // En LSPy: índice toca pulgar formando círculo, medio+anular+meñique extendidos juntos
  {
    id: 'F', label: 'F', type: 'letter',
    description: 'Índice y pulgar forman un círculo, medio+anular+meñique extendidos juntos',
    check(lm, fi, d) {
      if (!touch(d.ti)) return 0;
      if (!fi.M || !fi.R || !fi.P) return 0;
      // Tres dedos juntos
      if (d.im > 0.07 || d.mr > 0.07) return 0;
      return 0.85;
    }
  },

  // ── K ──
  // En LSPy: índice y medio extendidos en V, pulgar entre ellos tocando el medio
  {
    id: 'K', label: 'K', type: 'letter',
    description: 'Índice y medio en V, pulgar entre ellos tocando el medio',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || fi.R || fi.P) return 0;
      if (d.im < 0.07) return 0;       // deben estar separados
      if (!near(d.tm)) return 0;        // pulgar cerca del medio
      if (touch(d.ti)) return 0;        // pero NO tocando el índice
      // Ambos dedos arriba
      const iUp = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.06;
      const mUp = lm[MIDDLE_TIP].y < lm[MIDDLE_MCP].y - 0.06;
      return (iUp && mUp) ? 0.80 : 0;
    }
  },

  // ── P (= K pero horizontal, según blog LSPy) ──
  // En LSPy: igual configuración que K pero la mano apunta hacia abajo/horizontal
  {
    id: 'P', label: 'P', type: 'letter',
    description: 'Como K pero con la mano inclinada hacia abajo (índice apunta abajo)',
    check(lm, fi, d) {
      // Índice y medio extendidos pero apuntando hacia abajo
      const iDown = lm[INDEX_TIP].y > lm[INDEX_MCP].y + 0.03;
      const mDown = lm[MIDDLE_TIP].y > lm[MIDDLE_MCP].y + 0.03;
      if (!iDown || !mDown) return 0;
      if (fi.R || fi.P) return 0;
      if (!near(d.tm)) return 0;  // pulgar cerca del medio
      return 0.77;
    }
  },

  // ── D ──
  // Índice extendido arriba, pulgar toca el medio (resto cerrado)
  {
    id: 'D', label: 'D', type: 'letter',
    description: 'Índice extendido hacia arriba, pulgar toca el dedo medio, resto cerrado',
    check(lm, fi, d) {
      if (!fi.I || fi.M || fi.R || fi.P) return 0;
      if (!touch(d.tm)) return 0;
      // Índice vertical
      const iUp = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.07;
      return iUp ? 0.83 : 0;
    }
  },

  // ── G ──
  // En LSPy: índice apunta en horizontal lateral, pulgar paralelo, resto cerrado
  {
    id: 'G', label: 'G', type: 'letter',
    description: 'Índice apunta horizontalmente hacia un lado, pulgar paralelo, resto cerrado',
    check(lm, fi, d) {
      if (fi.M || fi.R || fi.P) return 0;
      // Índice más horizontal que vertical
      const dx = Math.abs(lm[INDEX_TIP].x - lm[INDEX_MCP].x);
      const dy = Math.abs(lm[INDEX_TIP].y - lm[INDEX_MCP].y);
      if (dy >= dx * 0.55) return 0;
      // El índice va hacia un lado (no hacia arriba)
      if (lm[INDEX_TIP].y < lm[WRIST].y - 0.15) return 0;
      return 0.79;
    }
  },

  // ── H ──
  // En LSPy: índice y medio apuntan en horizontal juntos (se mueven hacia la derecha)
  {
    id: 'H', label: 'H', type: 'letter',
    description: 'Índice y medio extendidos en horizontal juntos (la H se mueve hacia la derecha)',
    check(lm, fi, d) {
      if (fi.R || fi.P) return 0;
      // Índice y medio en horizontal
      const iDx = Math.abs(lm[INDEX_TIP].x - lm[INDEX_MCP].x);
      const iDy = Math.abs(lm[INDEX_TIP].y - lm[INDEX_MCP].y);
      const mDx = Math.abs(lm[MIDDLE_TIP].x - lm[MIDDLE_MCP].x);
      const mDy = Math.abs(lm[MIDDLE_TIP].y - lm[MIDDLE_MCP].y);
      if (iDy >= iDx * 0.75 || mDy >= mDx * 0.75) return 0;
      if (d.im > 0.07) return 0;  // juntos
      return 0.80;
    }
  },

  // ── R ── (índice y medio cruzados)
  {
    id: 'R', label: 'R', type: 'letter',
    description: 'Índice y medio extendidos y cruzados entre sí',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || fi.R || fi.P) return 0;
      if (d.im > 0.065) return 0;  // deben estar juntos/cruzados
      // El índice pasa por encima del medio (crossed)
      const crossed = lm[INDEX_TIP].x > lm[MIDDLE_TIP].x + 0.008;
      return crossed ? 0.79 : 0;
    }
  },

  // ── T ──
  // Pulgar asoma entre índice y medio (todos cerrados)
  {
    id: 'T', label: 'T', type: 'letter',
    description: 'Pulgar asoma entre índice y medio doblados, todos los dedos cerrados',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc) return 0;
      // Pulgar entre índice y medio
      const thumbThrough =
        lm[THUMB_TIP].y < lm[INDEX_PIP].y + 0.015 &&
        touch(d.ti);
      return thumbThrough ? 0.77 : 0;
    }
  },

  // ── X ── (se trae hacia uno mismo — en LSPy es el índice en gancho)
  {
    id: 'X', label: 'X', type: 'letter',
    description: 'Índice doblado en gancho (se mueve hacia uno mismo)',
    check(lm, fi, d) {
      if (fi.M || fi.R || fi.P) return 0;
      if (!fi.Ih) return 0;
      // Tip del índice claramente por debajo del PIP
      const hk = lm[INDEX_TIP].y > lm[INDEX_PIP].y &&
                 lm[INDEX_TIP].y < lm[INDEX_MCP].y + 0.025;
      return hk ? 0.76 : 0;
    }
  },

  // ── Y ── (pulgar y meñique extendidos — "shaka" / ILY sin índice)
  {
    id: 'Y', label: 'Y', type: 'letter',
    description: 'Pulgar y meñique extendidos, índice+medio+anular cerrados',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R) return 0;
      if (!fi.P) return 0;
      if (!fi.TL && !fi.TU) return 0;
      // Meñique bien arriba
      const pUp = lm[PINKY_TIP].y < lm[PINKY_MCP].y - 0.05;
      // Sin índice extendido (diferencia con TE_AMO)
      return pUp ? 0.86 : 0;
    }
  },

  // ── I ── (solo meñique — sin pulgar lateral)
  {
    id: 'I', label: 'I', type: 'letter',
    description: 'Solo meñique extendido hacia arriba, resto cerrado, pulgar cerrado',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R) return 0;
      if (!fi.P) return 0;
      if (fi.TL || fi.TU) return 0;  // sin pulgar (diferencia con Y)
      const pUp = lm[PINKY_TIP].y < lm[PINKY_MCP].y - 0.07;
      return pUp ? 0.87 : 0;
    }
  },

  // ── L ── (índice arriba + pulgar lateral → forma de L)
  {
    id: 'L', label: 'L', type: 'letter',
    description: 'Índice apunta arriba, pulgar extendido hacia un lado formando L',
    check(lm, fi, d) {
      if (!fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.TL) return 0;
      if (fi.TU) return 0;  // pulgar lateral, no arriba
      // Índice claramente vertical
      const iVert = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.08;
      return iVert ? 0.86 : 0;
    }
  },

  // ── Z ── (índice extendido arriba, sin pulgar — se traza Z en el aire)
  {
    id: 'Z', label: 'Z', type: 'letter',
    description: 'Solo índice extendido, se traza la letra Z en el aire',
    check(lm, fi, d) {
      if (!fi.I || fi.M || fi.R || fi.P) return 0;
      if (fi.TL || fi.TU) return 0;  // sin pulgar (diferencia con L y 1)
      const iVert = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.09;
      return iVert ? 0.74 : 0;  // menor confianza que 1 (número)
    }
  },

  // ── 1 ── (índice arriba solo — mayor confianza que Z)
  {
    id: '1', label: '1', type: 'number',
    description: 'Solo índice extendido apuntando hacia arriba',
    check(lm, fi, d) {
      if (!fi.I || fi.M || fi.R || fi.P) return 0;
      if (fi.TL || fi.TU) return 0;
      const iVert = lm[INDEX_TIP].y < lm[INDEX_MCP].y - 0.10;
      return iVert ? 0.88 : 0;  // mayor confianza que Z
    }
  },

  // ── A ──
  // Puño cerrado, pulgar al costado (no encima, no apuntando arriba)
  {
    id: 'A', label: 'A', type: 'letter',
    description: 'Puño cerrado, pulgar al costado (ni arriba ni sobre los dedos)',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc || !fi.Rc || !fi.Pc) return 0;
      if (fi.TU) return 0;             // sin pulgar arriba
      if (touch(d.ti)) return 0;       // pulgar no toca el índice
      // Pulgar al costado: tip a nivel de MCP del índice
      const side = Math.abs(lm[THUMB_TIP].y - lm[INDEX_MCP].y) < 0.07;
      return side ? 0.82 : 0;
    }
  },

  // ── S ──
  // Puño cerrado, pulgar ENCIMA / sobre los dedos
  {
    id: 'S', label: 'S', type: 'letter',
    description: 'Puño cerrado, pulgar cruzado sobre los dedos',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc || !fi.Rc || !fi.Pc) return 0;
      if (fi.TU) return 0;
      // Pulgar cubre los dedos (tip encima del puño)
      const over =
        lm[THUMB_TIP].x > lm[INDEX_MCP].x - 0.03 &&
        lm[THUMB_TIP].y < lm[INDEX_MCP].y + 0.02;
      return over ? 0.79 : 0;
    }
  },

  // ── E ──
  // Todos los dedos doblados hacia la palma con uñas hacia arriba
  {
    id: 'E', label: 'E', type: 'letter',
    description: 'Todos los dedos doblados hacia la palma, uñas visibles',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc || !fi.Rc || !fi.Pc) return 0;
      // Tips por debajo de los PIPs (doblados hacia palma)
      const clawed =
        lm[INDEX_TIP].y  > lm[INDEX_PIP].y  - 0.01 &&
        lm[MIDDLE_TIP].y > lm[MIDDLE_PIP].y - 0.01 &&
        lm[RING_TIP].y   > lm[RING_PIP].y   - 0.01;
      // Pulgar también doblado
      const tDown = lm[THUMB_TIP].y > lm[THUMB_MCP].y - 0.02;
      return (clawed && tDown) ? 0.79 : 0;
    }
  },

  // ── M ──
  // Pulgar debajo de tres dedos doblados (índice+medio+anular lo cubren)
  {
    id: 'M', label: 'M', type: 'letter',
    description: 'Pulgar oculto bajo índice, medio y anular doblados',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc || !fi.Rc) return 0;
      // Pulgar bajo los tres dedos
      const hidden =
        lm[THUMB_TIP].y > lm[INDEX_PIP].y - 0.01 &&
        lm[THUMB_TIP].x > lm[RING_MCP].x - 0.02;
      if (!hidden) return 0;
      // Meñique cerrado también
      if (!fi.Pc) return 0;
      return 0.76;
    }
  },

  // ── N ──
  // Pulgar debajo de dos dedos (índice+medio)
  {
    id: 'N', label: 'N', type: 'letter',
    description: 'Pulgar oculto bajo índice y medio doblados',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!fi.Ic || !fi.Mc || !fi.Rc || !fi.Pc) return 0;
      const hidden =
        lm[THUMB_TIP].y > lm[INDEX_PIP].y - 0.01 &&
        lm[THUMB_TIP].y < lm[MIDDLE_MCP].y + 0.04;
      return hidden ? 0.76 : 0;
    }
  },

  // ── C ──
  // Mano curvada en C: todos los dedos semiflexionados, pulgar opuesto
  {
    id: 'C', label: 'C', type: 'letter',
    description: 'Mano curvada en forma de C, todos los dedos semiflexionados',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      // No completamente doblados tampoco
      const semi =
        lm[INDEX_TIP].y  > lm[INDEX_PIP].y  - 0.03 &&
        lm[INDEX_TIP].y  < lm[INDEX_MCP].y  + 0.02 &&
        lm[MIDDLE_TIP].y > lm[MIDDLE_PIP].y - 0.03;
      if (!semi) return 0;
      // Pulgar opuesto a los dedos (cerca pero sin tocar)
      if (!near(d.ti) || touch(d.ti)) return 0;
      return 0.78;
    }
  },

  // ── O ──
  // Todos los dedos curvados formando O con el pulgar
  {
    id: 'O', label: 'O', type: 'letter',
    description: 'Todos los dedos curvados formando una O con el pulgar',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!near(d.ti)) return 0;        // pulgar cerca del índice
      // Forma redonda: tips no completamente abajo
      const round =
        lm[INDEX_TIP].y  < lm[INDEX_MCP].y  + 0.04 &&
        lm[MIDDLE_TIP].y < lm[MIDDLE_MCP].y + 0.04;
      return round ? 0.81 : 0;
    }
  },

  // ── B ──
  // 4 dedos extendidos JUNTOS, pulgar doblado hacia la palma
  {
    id: 'B', label: 'B', type: 'letter',
    description: 'Cuatro dedos extendidos y juntos, pulgar doblado hacia la palma',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P) return 0;
      if (fi.TL || fi.TU) return 0;  // pulgar no extendido
      // Dedos juntos
      if (d.im > 0.07 || d.mr > 0.07 || d.rp > 0.07) return 0;
      // Spread total pequeño
      const span = dist2d(lm[INDEX_TIP], lm[PINKY_TIP]);
      return span < 0.17 ? 0.85 : 0;
    }
  },

  // ── W ──
  // Índice+medio+anular extendidos, meñique cerrado
  {
    id: 'W', label: 'W', type: 'letter',
    description: 'Índice, medio y anular extendidos, meñique cerrado',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || fi.P) return 0;
      return 0.82;
    }
  },

  // ── U ──
  // Índice y medio extendidos JUNTOS, verticales, sin anular ni meñique
  {
    id: 'U', label: 'U', type: 'letter',
    description: 'Índice y medio extendidos y juntos verticalmente',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || fi.R || fi.P) return 0;
      if (d.im > 0.058) return 0;        // deben estar MUY juntos
      // Ambos verticales
      const iV = lm[INDEX_TIP].y  < lm[INDEX_MCP].y  - 0.07;
      const mV = lm[MIDDLE_TIP].y < lm[MIDDLE_MCP].y - 0.07;
      return (iV && mV) ? 0.83 : 0;
    }
  },

  // ── V ──
  // Índice y medio en V SEPARADOS
  {
    id: 'V', label: 'V', type: 'letter',
    description: 'Índice y medio extendidos en V, bien separados',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || fi.R || fi.P) return 0;
      if (d.im < 0.075) return 0;       // deben estar SEPARADOS
      const iV = lm[INDEX_TIP].y  < lm[INDEX_MCP].y  - 0.06;
      const mV = lm[MIDDLE_TIP].y < lm[MIDDLE_MCP].y - 0.06;
      return (iV && mV) ? 0.87 : 0;
    }
  },

  // ─── NÚMEROS ─────────────────────────────────────────────────────

  // 0: forma de O
  {
    id: '0', label: '0', type: 'number',
    description: 'Dedos curvados formando O con el pulgar',
    check(lm, fi, d) {
      if (fi.I || fi.M || fi.R || fi.P) return 0;
      if (!near(d.ti)) return 0;
      const round = lm[INDEX_TIP].y < lm[INDEX_MCP].y + 0.04;
      return round ? 0.80 : 0;
    }
  },

  // 2: índice y medio (igual que V pero con menor confianza)
  {
    id: '2', label: '2', type: 'number',
    description: 'Índice y medio extendidos',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || fi.R || fi.P) return 0;
      const both =
        lm[INDEX_TIP].y  < lm[INDEX_MCP].y  - 0.06 &&
        lm[MIDDLE_TIP].y < lm[MIDDLE_MCP].y - 0.06;
      return both ? 0.78 : 0;
    }
  },

  // 3: índice+medio+anular
  {
    id: '3', label: '3', type: 'number',
    description: 'Índice, medio y anular extendidos',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || fi.P) return 0;
      return 0.82;
    }
  },

  // 4: cuatro dedos sin pulgar
  {
    id: '4', label: '4', type: 'number',
    description: 'Cuatro dedos extendidos, pulgar cerrado',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P) return 0;
      if (fi.TL || fi.TU) return 0;
      return 0.84;
    }
  },

  // 5: mano abierta, todos los dedos incluido pulgar
  {
    id: '5', label: '5', type: 'number',
    description: 'Todos los dedos extendidos y abiertos',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R || !fi.P) return 0;
      if (!fi.TL && !fi.TU) return 0;
      // Diferencia con HOLA: los dedos pueden estar más juntos
      return 0.83;
    }
  },

  // 6: meñique + pulgar tocan (resto extendido)
  {
    id: '6', label: '6', type: 'number',
    description: 'Meñique toca el pulgar, índice+medio+anular extendidos',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || !fi.R) return 0;
      if (fi.P) return 0;   // meñique cerrado/tocando pulgar
      if (!touch(d.tp)) return 0;
      return 0.81;
    }
  },

  // 7: anular + pulgar tocan (resto extendido)
  {
    id: '7', label: '7', type: 'number',
    description: 'Anular toca el pulgar, índice+medio+meñique extendidos',
    check(lm, fi, d) {
      if (!fi.I || !fi.M || fi.R || !fi.P) return 0;
      if (!touch(d.tr)) return 0;
      return 0.81;
    }
  },

  // 8: medio + pulgar tocan (resto extendido)
  {
    id: '8', label: '8', type: 'number',
    description: 'Medio toca el pulgar, índice+anular+meñique extendidos',
    check(lm, fi, d) {
      if (!fi.I || fi.M || !fi.R || !fi.P) return 0;
      if (!touch(d.tm)) return 0;
      return 0.81;
    }
  },

  // 9: índice curvado tocando pulgar (muñeca hacia abajo según LSPy)
  {
    id: '9', label: '9', type: 'number',
    description: 'Índice en gancho tocando el pulgar (el 9 baja la muñeca)',
    check(lm, fi, d) {
      if (!fi.Ih) return 0;
      if (fi.M || fi.R || fi.P) return 0;
      if (!near(d.ti)) return 0;
      return 0.80;
    }
  },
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
  constructor(bufferSize = 22, minConfidence = 0.55, minConsistency = 0.48) {
    this.buffer          = [];
    this.bufferSize      = bufferSize;
    this.minConfidence   = minConfidence;
    this.minConsistency  = minConsistency;
    this.lastStable      = null;
    this.lastStableTime  = 0;
    this.cooldown        = 1600; // ms entre repeticiones del mismo gesto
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