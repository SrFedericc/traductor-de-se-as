import React, { useRef, useEffect, useState, useCallback } from 'react';
import { classifyGesture, GestureBuffer } from './gestureClassifier';
import './App.css';

const gestureBuffer = new GestureBuffer(18, 0.6, 0.5);

// Guía del alfabeto dactilológico utilizado en Paraguay (LSPy).
// Basado en la configuración de manos del alfabeto manual hispanoamericano,
// compartido en gran medida entre LSPY, LSE y LSA, ya que el Manual de Lengua
// de Señas del Instituto Desarrollo (desarrollo.edu.py) presenta el abecedario
// mediante videos sin descripciones escritas de cada postura.
const LSP_GUIDE = {
  A: 'Puño cerrado, pulgar al costado',
  B: 'Cuatro dedos extendidos y juntos',
  C: 'Mano curvada en forma de C',
  D: 'Índice arriba, pulgar toca dedo medio',
  E: 'Todos los dedos doblados hacia la palma',
  F: 'Índice y pulgar forman círculo, resto extendido',
  G: 'Índice apunta en horizontal',
  H: 'Índice y medio horizontales juntos',
  I: 'Solo meñique extendido',
  J: 'Meñique extendido con movimiento en J',
  K: 'Índice y medio en V con pulgar entre ellos',
  L: 'Índice arriba, pulgar extendido (forma L)',
  M: 'Pulgar bajo tres dedos doblados',
  N: 'Pulgar bajo dos dedos doblados',
  O: 'Todos los dedos curvados formando O',
  P: 'Índice apunta hacia abajo',
  Q: 'Índice y pulgar apuntan abajo',
  R: 'Índice y medio cruzados',
  S: 'Puño cerrado, pulgar sobre dedos',
  T: 'Pulgar entre índice y medio',
  U: 'Índice y medio juntos y verticales',
  V: 'Índice y medio en V separados',
  W: 'Índice, medio y anular extendidos',
  X: 'Índice curvado como gancho',
  Y: 'Pulgar y meñique extendidos',
  Z: 'Índice extendido, traza Z en el aire',
  '0': 'Dedos curvados formando O',
  '1': 'Solo índice extendido hacia arriba',
  '2': 'Índice y medio en V',
  '3': 'Índice, medio y anular extendidos',
  '4': 'Cuatro dedos extendidos sin pulgar',
  '5': 'Todos los dedos extendidos',
};

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17]
];

// Procesamos la detección a un ritmo fijo (independiente de video.currentTime,
// que en streams de getUserMedia no siempre se actualiza de forma confiable
// en todos los navegadores). ~12 detecciones por segundo es más que suficiente
// para señas estáticas y evita sobrecargar el hilo principal.
const DETECTION_INTERVAL_MS = 80;

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const detectorRef = useRef(null);
  const animFrameRef = useRef(null);
  const isDetectingRef = useRef(true);
  const lastDetectTimeRef = useRef(0);

  const [currentLetter, setCurrentLetter] = useState(null);
  const [confidence, setConfidence] = useState(0);
  const [composedText, setComposedText] = useState('');
  const [isDetecting, setIsDetecting] = useState(true);
  const [handDetected, setHandDetected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState(null);
  const [pendingLetter, setPendingLetter] = useState(null);
  const [showGuide, setShowGuide] = useState(false);
  const [history, setHistory] = useState([]);
  const [autoAdd, setAutoAdd] = useState(true);

  const drawLandmarks = useCallback((landmarks, ctx, w, h) => {
    HAND_CONNECTIONS.forEach(([a, b]) => {
      const pa = landmarks[a];
      const pb = landmarks[b];
      ctx.beginPath();
      ctx.moveTo(pa.x * w, pa.y * h);
      ctx.lineTo(pb.x * w, pb.y * h);
      ctx.strokeStyle = 'rgba(52, 152, 219, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    landmarks.forEach((lm, i) => {
      const x = lm.x * w;
      const y = lm.y * h;
      const isTip = [4, 8, 12, 16, 20].includes(i);
      ctx.beginPath();
      ctx.arc(x, y, isTip ? 7 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = isTip ? 'rgba(52, 152, 219, 0.95)' : 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
      ctx.strokeStyle = isTip ? 'rgba(26, 110, 165, 1)' : 'rgba(93, 173, 226, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }, []);

  // Loop de detección — corre en cada frame de animación, pero solo ejecuta
  // detectForVideo cada DETECTION_INTERVAL_MS para mantener el rendimiento
  // estable. El dibujo del video (espejado) ocurre en cada frame para que
  // la previsualización se vea fluida.
  const detectLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const detector = detectorRef.current;

    if (!video || !canvas || !detector) {
      animFrameRef.current = requestAnimationFrame(detectLoop);
      return;
    }

    if (video.readyState >= 2) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;

      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(video, -w, 0, w, h);
      ctx.restore();

      const now = performance.now();
      if (isDetectingRef.current && now - lastDetectTimeRef.current >= DETECTION_INTERVAL_MS) {
        lastDetectTimeRef.current = now;
        try {
          const results = detector.detectForVideo(video, now);

          if (results.landmarks && results.landmarks.length > 0) {
            setHandDetected(true);
            const landmarks = results.landmarks[0];
            const mirrored = landmarks.map(lm => ({ ...lm, x: 1 - lm.x }));
            drawLandmarks(mirrored, ctx, w, h);

            const prediction = classifyGesture(landmarks);
            gestureBuffer.add(prediction);
            const stable = gestureBuffer.getStable();
            if (stable) {
              setCurrentLetter(stable.letter);
              setConfidence(Math.round(stable.confidence * 100));
              if (!stable.pending) setPendingLetter(stable.letter);
            } else {
              setCurrentLetter(null);
              setConfidence(0);
              setPendingLetter(null);
            }
          } else {
            setHandDetected(false);
            setCurrentLetter(null);
            setConfidence(0);
            setPendingLetter(null);
            gestureBuffer.add(null);
          }
        } catch (e) {
          // Loguear para depuración, pero no interrumpir el loop
          console.error('Error en detección de mano:', e);
        }
      }
    }

    animFrameRef.current = requestAnimationFrame(detectLoop);
  }, [drawLandmarks]);

  // Crea el HandLandmarker, intentando GPU primero y CPU como respaldo
  // (el delegate GPU puede fallar o no estar soportado en algunos
  // navegadores/tarjetas gráficas, lo que impedía toda detección).
  const createLandmarker = useCallback(async (visionModule, filesetResolver) => {
    const { HandLandmarker } = visionModule;
    const baseConfig = {
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    };

    try {
      return await HandLandmarker.createFromOptions(filesetResolver, {
        ...baseConfig,
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU',
        },
      });
    } catch (gpuErr) {
      console.warn('Delegate GPU no disponible, usando CPU:', gpuErr);
      return await HandLandmarker.createFromOptions(filesetResolver, {
        ...baseConfig,
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'CPU',
        },
      });
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const visionModule = await import('@mediapipe/tasks-vision');
        const { FilesetResolver } = visionModule;

        const filesetResolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );

        const handLandmarker = await createLandmarker(visionModule, filesetResolver);

        if (!mounted) { handLandmarker.close(); return; }
        detectorRef.current = handLandmarker;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' }
        });

        if (!mounted) { stream.getTracks().forEach(t => t.stop()); return; }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        setCameraReady(true);
        animFrameRef.current = requestAnimationFrame(detectLoop);

      } catch (err) {
        console.error(err);
        if (!mounted) return;
        if (err.name === 'NotAllowedError') {
          setError('Permiso de cámara denegado. Permite el acceso y recarga la página.');
        } else {
          setError('Error al cargar el modelo. Verifica tu conexión a internet y recarga.');
        }
      }
    };

    init();

    return () => {
      mounted = false;
      cancelAnimationFrame(animFrameRef.current);
      videoRef.current?.srcObject?.getTracks().forEach(t => t.stop());
      detectorRef.current?.close?.();
    };
  }, [detectLoop, createLandmarker]);

  // Auto-add confirmed letter
  useEffect(() => {
    if (pendingLetter && autoAdd && isDetecting) {
      setComposedText(prev => prev + pendingLetter);
      setHistory(prev => [...prev.slice(-19), pendingLetter]);
      gestureBuffer.confirmLetter(pendingLetter);
      setPendingLetter(null);
    }
  }, [pendingLetter, autoAdd, isDetecting]);

  const toggleDetection = () => {
    const next = !isDetecting;
    setIsDetecting(next);
    isDetectingRef.current = next;
    if (!next) {
      gestureBuffer.reset();
      setCurrentLetter(null);
      setPendingLetter(null);
      setHandDetected(false);
    }
  };

  const handleSpeak = () => {
    const text = composedText.trim();
    if (!text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES'; u.rate = 0.9;
    const esVoice = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('es'));
    if (esVoice) u.voice = esVoice;
    u.onstart = () => setIsSpeaking(true);
    u.onend = () => setIsSpeaking(false);
    u.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="app">
      <div className="bg-grid" />
      <div className="bg-glow" />

      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">🤟</span>
            <div>
              <h1>Traductor de Señas <span className="logo-accent">LSPY</span></h1>
              <p className="logo-sub">Lengua de Señas Paraguaya · Tiempo Real</p>
            </div>
          </div>
          <button className={`btn-guide ${showGuide ? 'active' : ''}`} onClick={() => setShowGuide(p => !p)}>
            📖 Guía LSPY
          </button>
        </div>
      </header>

      <main className="main">
        {error && <div className="error-banner">⚠️ {error}</div>}

        {showGuide && (
          <div className="guide-panel">
            <h3>Guía del Alfabeto LSPY</h3>
            <div className="guide-grid">
              {Object.entries(LSP_GUIDE).map(([letter, desc]) => (
                <div key={letter} className="guide-item" onClick={() => {
                  const u = new SpeechSynthesisUtterance(letter);
                  u.lang = 'es-ES';
                  window.speechSynthesis.speak(u);
                }}>
                  <span className="guide-letter">{letter}</span>
                  <span className="guide-desc">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="content-grid">
          <div className="camera-section">
            <div className="camera-wrapper">
              <video ref={videoRef} style={{ display: 'none' }} playsInline muted />
              <canvas ref={canvasRef} width={640} height={480} className="camera-canvas" />

              {!cameraReady && !error && (
                <div className="camera-loading">
                  <div className="loader-ring" />
                  <p>Cargando modelo MediaPipe...</p>
                  <p className="loading-sub">Puede tardar unos segundos la primera vez</p>
                </div>
              )}

              {cameraReady && !handDetected && (
                <div className="hand-hint"><span>Muestra tu mano a la cámara</span></div>
              )}

              <div className={`detection-badge ${handDetected && isDetecting ? 'active' : ''}`}>
                <span className="detection-dot" />
                {handDetected && isDetecting ? 'Mano detectada' : 'Sin detección'}
              </div>
            </div>

            <div className="camera-controls">
              <button className={`btn-toggle ${isDetecting ? 'detecting' : 'paused'}`} onClick={toggleDetection}>
                {isDetecting ? '⏸ Pausar' : '▶ Detectar'}
              </button>
              <label className="auto-toggle">
                <input type="checkbox" checked={autoAdd} onChange={e => setAutoAdd(e.target.checked)} />
                <span>Auto-agregar letras/frases</span>
              </label>
            </div>
          </div>

          <div className="right-panel">
            <div className="detection-card">
              <div className="detection-header">
                <span>Seña detectada</span>
                {confidence > 0 && <span className="conf-badge">{confidence}% confianza</span>}
              </div>
              <div className={`letter-display ${currentLetter ? 'has-letter' : ''}`}>
                {currentLetter || (handDetected ? '...' : '–')}
              </div>
              {currentLetter && LSP_GUIDE[currentLetter] && (
                <p className="letter-hint">{LSP_GUIDE[currentLetter]}</p>
              )}
              {confidence > 0 && (
                <div className="confidence-bar">
                  <div className="confidence-fill" style={{ width: `${confidence}%` }} />
                </div>
              )}
              {!autoAdd && (
                <button className="btn-add-letter" onClick={() => {
                  if (currentLetter) {
                    setComposedText(p => p + currentLetter);
                    setHistory(p => [...p.slice(-19), currentLetter]);
                    gestureBuffer.confirmLetter(currentLetter);
                  }
                }} disabled={!currentLetter}>
                  + Agregar letra
                </button>
              )}
            </div>

            {history.length > 0 && (
              <div className="history-card">
                <span className="history-label">Últimas letras/palabras</span>
                <div className="history-chips">
                  {history.slice(-10).map((l, i) => <span key={i} className="history-chip">{l}</span>)}
                </div>
              </div>
            )}

            <div className="text-card">
              <div className="text-header">
                <span>Texto compuesto</span>
                <span className="char-count">{composedText.length} chars</span>
              </div>
              <div className="text-display">
                {composedText || <span className="text-placeholder">Las letras/frases aparecerán aquí...</span>}
              </div>
              <div className="text-actions">
                <button className="btn-action" onClick={() => setComposedText(p => p + ' ')}>⎵ Espacio</button>
                <button className="btn-action" onClick={() => setComposedText(p => p.slice(0, -1))}>⌫ Borrar</button>
                <button className="btn-action danger" onClick={() => { setComposedText(''); setHistory([]); gestureBuffer.reset(); }}>🗑 Limpiar</button>
              </div>
            </div>

            <button className={`btn-speak ${isSpeaking ? 'speaking' : ''}`} onClick={handleSpeak} disabled={!composedText.trim() || isSpeaking}>
              {isSpeaking ? <><span className="speak-wave">〜</span>Reproduciendo...</> : <>🔊 Escuchar en voz alta</>}
            </button>
            <p className="tts-note">Voz en español neutro · Web Speech API</p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
