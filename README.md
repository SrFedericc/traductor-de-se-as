# 🤟 LSPY Traductor — Lengua de Señas Paraguaya

Traductor de Lengua de Señas Paraguaya (LSPY) a texto y sonido en tiempo real, usando la cámara del usuario.

## ✨ Características

- 📷 **Detección en tiempo real** usando MediaPipe Hands (Google)
- 🖐️ **Visualización de landmarks** — 21 puntos de la mano sobre la cámara
- 🔤 **Alfabeto dactilológico LSPY** (A-Z) con clasificador geométrico
- 🔢 **Números 0-9**
- 📝 **Compositor de texto** — deletrea palabras y frases
- 🔊 **Síntesis de voz** en español neutro (Web Speech API)
- 📖 **Guía integrada** con descripción de cada seña
- 💯 **100% en el navegador** — sin servidor, sin instalación

## 🚀 Instalación y uso local

### Prerrequisitos
- Node.js 16+ y npm

### Pasos

```bash
# 1. Clonar o descomprimir el proyecto
cd lse-translator

# 2. Instalar dependencias
npm install

# 3. Ejecutar en modo desarrollo
npm start
```

Abre http://localhost:3000 en tu navegador.

**Importante:** Necesitas permitir el acceso a la cámara cuando el navegador lo solicite.


### Actualizaciones

```bash
npm run deploy
```

## 🖐️ Cómo usar la aplicación

1. **Permite el acceso a la cámara** cuando el navegador lo solicite
2. **Coloca tu mano** frente a la cámara con buena iluminación
3. **Haz la seña** del alfabeto LSPY — la letra aparecerá en pantalla
4. Con **Auto-agregar activado**, las letras se componen solas
5. Usa los botones para agregar espacios, borrar o limpiar
6. Presiona **🔊 Escuchar** para oír el texto en español
7. Consulta la **📖 Guía LSPY** para ver cómo hacer cada seña

### Cómo funciona el clasificador

No usa un modelo de ML externo ni dataset. En su lugar:
1. MediaPipe (`@mediapipe/tasks-vision`, `HandLandmarker`) devuelve 21 coordenadas 3D de la mano, ~12 veces por segundo
2. El clasificador analiza:
   - Si cada dedo está extendido o cerrado (comparando posición de punta vs nudillo)
   - Distancias entre puntas (para detectar toques entre dedos)
   - Ángulos y posiciones relativas
3. Reglas geométricas mapean la configuración a una letra LSPY
4. Un buffer de estabilización acumula 18 frames y solo confirma cuando el 50%+ coincide

### Sobre el alfabeto LSPY

Las posturas de mano están basadas en el alfabeto dactilológico hispanoamericano, compartido en gran medida entre LSPY, LSE y LSA. El [Manual de Lengua de Señas del Instituto Desarrollo](https://desarrollo.edu.py/manual-lengua-de-senas/) presenta el abecedario LSPY mediante un video por letra, sin descripciones textuales de las posturas, por lo que las reglas geométricas se basan en la configuración estándar de dedos para cada letra del alfabeto manual. Si notás que alguna letra no coincide exactamente con la seña LSPY oficial, podés ajustar su regla en `gestureClassifier.js` comparando con el video correspondiente del manual.

### Detección de la mano (corrección de un bug común)

Versiones anteriores condicionaban cada detección a que `video.currentTime` cambiara entre frames. En streams de cámara (`getUserMedia`), `currentTime` no siempre se actualiza de forma confiable en todos los navegadores, lo que hacía que la detección casi nunca se ejecutara después del primer frame. Ahora el loop usa `performance.now()` con un intervalo fijo (~80ms, 12 detecciones/segundo) independiente de `currentTime`, y además intenta el delegate `GPU` de MediaPipe y cae a `CPU` automáticamente si el GPU no está disponible.

### Agregar nuevas señas

Edita `src/gestureClassifier.js` y agrega una nueva condición en la función `classifyGesture()`:

```javascript
// Ejemplo: nueva seña
if (f.indexExtended && !f.middleExtended && condicion_especial) {
  return { letter: 'NUEVA', confidence: 0.80 };
}
```

## 🔧 Tecnologías

| Tecnología | Uso |
|---|---|
| React 18 | UI y estado |
| @mediapipe/tasks-vision (HandLandmarker) | Detección de mano en WebAssembly |
| Web Speech API | Síntesis de voz en español |
| CSS puro | Diseño moderno con paleta azul (#3498db) |
| GitHub Pages | Hosting gratuito |

## ⚠️ Limitaciones conocidas

- El clasificador geométrico no distingue algunas señas muy similares (ej: A vs S, U vs V dependiendo del ángulo)
- Gestos con movimiento (J, Z) se detectan por posición estática aproximada
- Requiere buena iluminación para mejor rendimiento
- Mejor con mano derecha
- No reconoce palabras completas directamente — se deletrea letra por letra
- Las posturas no fueron validadas letra por letra contra el manual oficial LSPY (ver sección "Sobre el alfabeto LSPY")

## 🛠️ Mejoras futuras posibles

- Entrenar un modelo TensorFlow.js con datos reales de LSPY
- Agregar detección de gestos dinámicos (con movimiento)
- Base de datos de palabras comunes en LSPY con seña completa
- Historial de sesiones
- Modo de práctica / quiz

## 📄 Licencia

MIT — libre para usar, modificar y distribuir.
