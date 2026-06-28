import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GESTURE_CATALOG } from './gestureClassifier';
import './App.css';

// ── Modelo Teachable Machine ──────────────────────────────────────
const TM_MODEL_URL = 'https://teachablemachine.withgoogle.com/models/AM7vWPtmV/';

// Letras que tienen movimiento — se muestran con nota especial
const MOTION_LETTERS = new Set(['H', 'I', 'J', 'N', 'U', 'V', 'W', 'X', 'Y', 'Ñ', 'J (*)', 'U (*)', 'V (*)', 'W (*)', 'X (*)']);

// Tipos de gestos para colores
const TYPE_COLOR = { greeting: '#ffd700', letter: '#3498db', number: '#00cfff' };
const TYPE_LABEL = { greeting: 'Saludo', letter: 'Letra', number: 'Número' };

const GUIDE_SECTIONS = [
  { key: 'greeting', title: '🤝 Saludos' },
  { key: 'letter', title: '🔤 Alfabeto' },
  { key: 'number', title: '🔢 Números' },
];

const LSPY_TIPS = [
  '📌 Letras con (*) tienen movimiento — Teachable Machine las aprende igual',
  '📌 Mantené la mano centrada y bien iluminada',
  '📌 El modelo fue entrenado con tu mano — funciona mejor con vos',
  '📌 Si una letra falla, repetí la seña más lento y estable',
];

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const modelRef = useRef(null);   // modelo TM
  const animRef = useRef(null);
  const isDetRef = useRef(true);
  const lastRunRef = useRef(0);

  const [currentLabel, setCurrentLabel] = useState(null);
  const [confidence, setConfidence] = useState(0);
  const [composedText, setText] = useState('');
  const [isDetecting, setDetecting] = useState(true);
  const [isSpeaking, setSpeaking] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('Cargando TensorFlow...');
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [autoAdd, setAutoAdd] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState('greeting');
  const [pendingLabel, setPendingLabel] = useState(null);

  // Buffer de estabilización simple
  const bufRef = useRef([]);
  const lastConfirmedRef = useRef(null);
  const lastConfirmedTimeRef = useRef(0);
  const COOLDOWN = 3500;  // 3.5 segundos entre la misma seña
  const BUF_SIZE = 25;    // más frames para confirmar
  const MIN_CONS = 0.60; // mayoría más estricta
  const MIN_CONF = 0.92;

  const gestureActiveRef = useRef(false);
  const gestureLockRef = useRef(false);
  const noGestureCountRef = useRef(0); // frames consecutivos sin seña

  const stabilize = useCallback((label, conf) => {
    const noGesture = conf < MIN_CONF || label === 'Ninguna' || label === 'ninguna';

    if (noGesture) {
      noGestureCountRef.current += 1;
      // Esperar 8 frames sin seña antes de desbloquear (evita parpadeos)
      if (noGestureCountRef.current >= 8) {
        bufRef.current = [];
        gestureActiveRef.current = false;
        gestureLockRef.current = false;
        setCurrentLabel(null);
        setConfidence(0);
        setPendingLabel(null);
      }
      return;
    }

    // Hay seña — resetear contador de "sin seña"
    noGestureCountRef.current = 0;

    // Si está bloqueado, no hacer nada
    if (gestureLockRef.current) return;

    bufRef.current.push(label);
    if (bufRef.current.length > BUF_SIZE) bufRef.current.shift();

    const counts = {};
    bufRef.current.forEach(l => { counts[l] = (counts[l] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!top) return;

    const consistency = top[1] / bufRef.current.length;
    if (consistency < MIN_CONS) return;

    const stable = top[0];
    setCurrentLabel(stable);
    setConfidence(Math.round(conf * 100));

    if (!gestureActiveRef.current) {
      gestureActiveRef.current = true;
      gestureLockRef.current = true;
      setPendingLabel(stable);
    }
  }, []);

  // Auto-agregar
  useEffect(() => {
    if (!pendingLabel || !autoAdd || !isDetecting) return;
    // Siempre agregar espacio antes si ya hay texto
    setText(prev => prev.length > 0 ? prev + ' ' + pendingLabel : pendingLabel);
    setHistory(prev => [...prev.slice(-19), {
      label: pendingLabel,
      type: GESTURE_CATALOG.find(g => g.label === pendingLabel)?.type || 'greeting'
    }]);
    bufRef.current = [];
    setPendingLabel(null);
  }, [pendingLabel, autoAdd, isDetecting]);

  // Loop de predicción
  const predictLoop = useCallback(async () => {
    const video = videoRef.current;
    const model = modelRef.current;
    const canvas = canvasRef.current;

    if (!video || !model || !canvas) {
      animRef.current = requestAnimationFrame(predictLoop); return;
    }

    if (video.readyState >= 2 && isDetRef.current) {
      const now = performance.now();
      if (now - lastRunRef.current >= 80) {
        lastRunRef.current = now;

        // Dibujar video espejado en canvas
        const ctx = canvas.getContext('2d');
        ctx.save(); ctx.scale(-1, 1); ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height); ctx.restore();

        try {
          // Predecir con modelo TM
          const predictions = await model.predict(video);
          // Encontrar la predicción con mayor probabilidad
          const best = predictions.reduce((a, b) => a.probability > b.probability ? a : b);
          stabilize(best.className, best.probability);
        } catch (e) {
          // ignorar errores de frame
        }
      } else {
        // Redibujar sin predecir
        const ctx = canvas.getContext('2d');
        ctx.save(); ctx.scale(-1, 1); ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height); ctx.restore();
      }
    }
    animRef.current = requestAnimationFrame(predictLoop);
  }, [stabilize]);

  // Inicialización
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        // Cargar TensorFlow.js y el modelo de TM
        setLoadingMsg('Cargando TensorFlow.js...');
        const tf = await import('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest/dist/tf.min.js');

        setLoadingMsg('Cargando modelo Teachable Machine...');
        // Cargar tmImage desde CDN
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@teachablemachine/image@latest/dist/teachablemachine-image.min.js';
        await new Promise((res, rej) => {
          script.onload = res; script.onerror = rej;
          document.head.appendChild(script);
        });

        if (!mounted) return;

        // Cargar modelo
        const modelURL = TM_MODEL_URL + 'model.json';
        const metaURL = TM_MODEL_URL + 'metadata.json';
        const model = await window.tmImage.load(modelURL, metaURL);
        modelRef.current = model;

        setLoadingMsg('Iniciando cámara...');

        // Iniciar cámara
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' }
        });
        if (!mounted) { stream.getTracks().forEach(t => t.stop()); return; }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        setModelReady(true);
        animRef.current = requestAnimationFrame(predictLoop);

      } catch (err) {
        if (!mounted) return;
        console.error(err);
        if (err.name === 'NotAllowedError') {
          setError('Permiso de cámara denegado. Permitilo y recargá la página.');
        } else {
          setError('Error cargando el modelo. Verificá tu conexión y recargá. (' + err.message + ')');
        }
      }
    };
    init();
    return () => {
      mounted = false;
      cancelAnimationFrame(animRef.current);
      videoRef.current?.srcObject?.getTracks().forEach(t => t.stop());
    };
  }, [predictLoop]);

  const toggleDetection = () => {
    const next = !isDetecting;
    setDetecting(next); isDetRef.current = next;
    if (!next) { bufRef.current = []; setCurrentLabel(null); setPendingLabel(null); }
  };

  const handleSpeak = () => {
    const text = composedText.trim(); if (!text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES'; u.rate = 0.9;
    const voice = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('es'));
    if (voice) u.voice = voice;
    u.onstart = () => setSpeaking(true); u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  };

  // Determinar tipo del label actual
  const currentType = currentLabel
    ? (GESTURE_CATALOG.find(g => g.label === currentLabel)?.type || 'letter')
    : null;
  const tc = currentType ? TYPE_COLOR[currentType] : null;

  return (
    <div className="app">
      <div className="bg-grid" /><div className="bg-glow" />

      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">🤟</span>
            <div>
              <h1>LSPy <span className="logo-accent">Traductor</span></h1>
              <p className="logo-sub">Lengua de Señas Paraguaya · Tiempo Real</p>
            </div>
          </div>
          <div className="header-btns">
            <span className={`model-badge ${modelReady ? 'ready' : ''}`}>
              {modelReady ? '🟢 Modelo listo' : '⏳ Cargando...'}
            </span>
            <button className={`btn-guide ${showGuide ? 'active' : ''}`}
              onClick={() => setShowGuide(p => !p)}>
              📖 Guía LSPy
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        {error && <div className="error-banner">⚠️ {error}</div>}

        {showGuide && (
          <div className="guide-panel">
            <div className="guide-tabs">
              {GUIDE_SECTIONS.map(s => (
                <button key={s.key}
                  className={`guide-tab ${guideTab === s.key ? 'active' : ''}`}
                  style={guideTab === s.key ? { borderColor: TYPE_COLOR[s.key], color: TYPE_COLOR[s.key] } : {}}
                  onClick={() => setGuideTab(s.key)}>{s.title}</button>
              ))}
            </div>
            {guideTab === 'letter' && (
              <div className="lspy-notes">{LSPY_TIPS.map((n, i) => <p key={i}>{n}</p>)}</div>
            )}
            <div className="guide-grid">
              {GESTURE_CATALOG.filter(g => g.type === guideTab).map(g => (
                <div key={g.id} className="guide-item"
                  onClick={() => { const u = new SpeechSynthesisUtterance(g.label); u.lang = 'es-ES'; window.speechSynthesis.speak(u); }}>
                  <span className="guide-letter" style={{ color: TYPE_COLOR[g.type] }}>{g.label}</span>
                  <span className="guide-desc">{g.description}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="content-grid">
          {/* ── Cámara ── */}
          <div className="camera-section">
            <div className="camera-wrapper">
              <video ref={videoRef} style={{ display: 'none' }} playsInline muted />
              <canvas ref={canvasRef} width={640} height={480} className="camera-canvas" />
              {!modelReady && !error && (
                <div className="camera-loading">
                  <div className="loader-ring" />
                </div>
              )}
              <div className={`detection-badge ${modelReady && isDetecting ? 'active' : ''}`}>
                <span className="detection-dot" />
                {modelReady && isDetecting ? 'Detectando señas' : modelReady ? 'Pausado' : 'Cargando...'}
              </div>
            </div>

            <div className="camera-controls">
              <button className={`btn-toggle ${isDetecting ? 'detecting' : 'paused'}`} onClick={toggleDetection}>
                {isDetecting ? '⏸ Pausar' : '▶ Detectar'}
              </button>
              <label className="auto-toggle">
                <input type="checkbox" checked={autoAdd} onChange={e => setAutoAdd(e.target.checked)} />
                <span>Auto-agregar al texto</span>
              </label>
            </div>

            <div className="tips-panel">
              <p className="tips-title">💡 Consejos para mejor precisión</p>
              <ul className="tips-list">
                <li>Iluminación frontal pareja, sin sombras sobre la mano</li>
                <li>Fondo liso detrás de la mano</li>
                <li>Mantené la seña quieta 1-2 segundos</li>
                <li>El modelo fue entrenado con vos — usá la misma mano y posición</li>
              </ul>
            </div>
          </div>

          {/* ── Panel derecho ── */}
          <div className="right-panel">
            <div className="detection-card" style={tc ? { borderColor: `${tc}45` } : {}}>
              <div className="detection-header">
                <span>Seña detectada</span>
                {currentType && (
                  <span className="type-badge"
                    style={{ background: `${tc}20`, color: tc, borderColor: `${tc}40` }}>
                    {TYPE_LABEL[currentType]}
                  </span>
                )}
              </div>

              <div className="letter-display" style={tc ? {
                color: tc,
                fontSize: currentLabel && currentLabel.length > 2 ? '38px' : '96px',
                textShadow: `0 0 40px ${tc}55`,
              } : {}}>
                {currentLabel || (modelReady ? '...' : '–')}
              </div>

              {currentLabel && (
                <p className="letter-hint">
                  {GESTURE_CATALOG.find(g => g.label === currentLabel)?.description || ''}
                </p>
              )}

              {confidence > 0 && (
                <>
                  <div className="confidence-bar">
                    <div className="confidence-fill" style={{
                      width: `${confidence}%`,
                      background: tc ? `linear-gradient(90deg,${tc}88,${tc})` : undefined
                    }} />
                  </div>
                  <p className="conf-text">{confidence}% confianza</p>
                </>
              )}

              {!autoAdd && (
                <button className="btn-add-letter" disabled={!currentLabel}
                  onClick={() => {
                    if (!currentLabel) return;
                    const isG = GESTURE_CATALOG.some(g => g.label === currentLabel && g.type === 'greeting');
                    setText(prev => isG ? prev + (prev.length > 0 ? ' ' : '') + currentLabel : prev + currentLabel);
                    setHistory(prev => [...prev.slice(-19), { label: currentLabel, type: currentType || 'letter' }]);
                    lastConfirmedRef.current = currentLabel;
                    lastConfirmedTimeRef.current = Date.now();
                    bufRef.current = [];
                  }}>
                  + Agregar al texto
                </button>
              )}
            </div>

            {history.length > 0 && (
              <div className="history-card">
                <span className="history-label">Recientes</span>
                <div className="history-chips">
                  {history.slice(-10).map((h, i) => (
                    <span key={i} className="history-chip"
                      style={{ borderColor: `${TYPE_COLOR[h.type] || '#3498db'}45`, color: TYPE_COLOR[h.type] || '#3498db' }}>
                      {h.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="text-card">
              <div className="text-header">
                <span>Texto compuesto</span>
                <span className="char-count">{composedText.length} chars</span>
              </div>
              <div className="text-display">
                {composedText || <span className="text-placeholder">Las señas aparecerán aquí...</span>}
              </div>
              <div className="text-actions">
                <button className="btn-action" onClick={() => setText(p => p + ' ')}>⎵ Espacio</button>
                <button className="btn-action" onClick={() => setText(p => p.slice(0, -1))}>⌫ Borrar</button>
                <button className="btn-action danger"
                  onClick={() => { setText(''); setHistory([]); bufRef.current = []; }}>
                  🗑 Limpiar
                </button>
              </div>
            </div>

            <button className={`btn-speak ${isSpeaking ? 'speaking' : ''}`}
              onClick={handleSpeak} disabled={!composedText.trim() || isSpeaking}>
              {isSpeaking ? <><span className="speak-wave">〜</span>Reproduciendo...</> : <>🔊 Escuchar en voz alta</>}
            </button>
            <p className="tts-note">Web Speech API · español</p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;