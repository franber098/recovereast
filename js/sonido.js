// ==========================================================================
// RECOVER EAST · Sonidos (hechos con código, sin archivos de audio)
// - Sonido.spray(): el "psssst" del aerosol
// - Sonido.sacudida(): el ruidito de la bolita dentro de la lata
// - Sonido.brillo(): el "ting" de algo limpio y reluciente
// Funciona en Chrome, Safari, Firefox, Edge, Android y iPhone.
// Los navegadores solo dejan sonar después de que la persona toca o hace clic
// en la página (regla de todos los navegadores): por eso se "desbloquea" en el primer toque.
// ==========================================================================
window.Sonido = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return { spray() {}, sacudida() {}, brillo() {}, listo: () => false, alDesbloquear() {}, intentar() {}, ya() {} };
  let ctx = null, ruido = null, master = null;
  const esperando = [];

  function crear() {
    if (ctx) return ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    ruido = buf;
    return ctx;
  }
  const listo = () => !!ctx && ctx.state === "running";
  const avisar = () => { if (listo()) while (esperando.length) esperando.shift()(); };

  // Desbloqueo: en el primer toque/clic/tecla se activa el audio (iPhone necesita un sonido mudo en ese momento)
  function desbloquear() {
    crear();
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    const p = ctx.resume ? ctx.resume() : null;
    if (p && p.then) p.then(avisar).catch(() => {}); else avisar();
  }
  ["pointerdown", "touchstart", "keydown", "click"].forEach((ev) =>
    document.addEventListener(ev, desbloquear, { capture: true, passive: true }));

  function spray(cuando = 0, dur = 0.35, vol = 0.45) {
    crear(); if (!listo()) return;
    const t = ctx.currentTime + cuando;
    const src = ctx.createBufferSource(); src.buffer = ruido; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.6;
    bp.frequency.setValueAtTime(5200, t); bp.frequency.linearRampToValueAtTime(4300, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol * 0.9, t + Math.max(0.04, dur - 0.1));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.12);
  }

  // "clac clac": golpecitos metálicos cortos
  function sacudida(cuando = 0, golpes = 3) {
    crear(); if (!listo()) return;
    for (let i = 0; i < golpes; i++) {
      const t = ctx.currentTime + cuando + i * 0.055 + Math.random() * 0.01;
      const src = ctx.createBufferSource(); src.buffer = ruido;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2600 + Math.random() * 900; bp.Q.value = 9;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(bp); bp.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + 0.06);
      const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 3100 + Math.random() * 600;
      const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.12, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.05);
    }
  }

  // "ting" brillante: campanita con armónicos y unos destellos agudos
  function brillo(cuando = 0, vol = 0.22) {
    crear(); if (!listo()) return;
    const t = ctx.currentTime + cuando;
    [[1760, 1], [2637, 0.55], [3520, 0.35], [5274, 0.18]].forEach(([f, a], i) => {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 - i * 0.12);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 1);
    });
    [0.06, 0.13, 0.21].forEach((d, i) => {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = 6200 + i * 900;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(vol * 0.25, t + d + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
      o.connect(g); g.connect(master); o.start(t + d); o.stop(t + d + 0.2);
    });
  }

  // intenta activar el audio sin toque (algunos navegadores lo permiten si la persona ya usó la web)
  function intentar() { try { crear(); if (ctx.resume) ctx.resume().then(avisar).catch(() => {}); } catch (e) {} }
  // para los clics: si el audio todavía se está activando, espera un instante y suena
  function ya(fn) { crear(); if (listo()) fn(); else if (ctx.resume) ctx.resume().then(() => { if (listo()) fn(); }).catch(() => {}); }
  function alDesbloquear(fn) { if (listo()) fn(); else esperando.push(fn); }

  return { spray, sacudida, brillo, listo, intentar, alDesbloquear, ya, ctx: () => ctx };
})();
