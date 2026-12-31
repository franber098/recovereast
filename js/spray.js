// ==========================================================================
// RECOVER EAST · Spray del cursor
// Al hacer clic sale un disparo de pintura en aerosol desde la boquilla de la mano,
// queda manchada unos segundos (con chorreados que bajan) y se desvanece. En celular sale donde tocás.
// ==========================================================================
(function () {

  const COLORES = [[58, 203, 206], [177, 228, 22], [25, 23, 21]]; // celeste, lima, negro
  const QUEDA = 3200, SE_VA = 1600;                                 // ms que queda la mancha y ms que tarda en irse
  let lienzo, ctx, dpr = 1, manchas = [], animando = false;

  function crearLienzo() {
    lienzo = document.createElement("canvas");
    lienzo.setAttribute("aria-hidden", "true");
    lienzo.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:99999";
    document.body.appendChild(lienzo);
    ctx = lienzo.getContext("2d");
    medir();
    window.addEventListener("resize", medir);
  }
  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    lienzo.width = innerWidth * dpr; lienzo.height = innerHeight * dpr;
  }

  // Una mancha = muchos puntitos tirados en cono hacia la izquierda de la boquilla (como sale el aerosol)
  function disparar(x, y) {
    const [r, g, b] = COLORES[Math.floor(Math.random() * 2)];      // celeste o lima
    const puntos = [];
    for (let i = 0; i < 280; i++) {
      const ang = Math.PI + (Math.random() - 0.5) * 0.9 + (Math.random() - 0.5) * 0.5;
      const dist = 4 + Math.pow(Math.random(), 1.5) * 80;
      const lejos = dist / 86;
      puntos.push({
        x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist - lejos * 6,
        r: 0.6 + Math.random() * (3.0 - lejos * 1.8),
        a: 0.35 + Math.random() * 0.6 * (1 - lejos * 0.6),
        t: Math.random() * 120,                                   // aparecen escalonados (efecto de rociado)
      });
    }
    // un par de gotitas negras sueltas para darle textura callejera
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI + (Math.random() - 0.5) * 1.2, dist = 20 + Math.random() * 55;
      puntos.push({ x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist, r: 0.8 + Math.random(), a: 0.7, t: 60 + Math.random() * 80, negro: true });
    }
    // chorreados: 2 a 4 gotas que bajan despacito desde lo más cargado de la mancha (pintura fresca)
    const chorros = [];
    const cant = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < cant; i++) {
      chorros.push({ x: x - 12 - Math.random() * 60, y: y - 6 + Math.random() * 14, largo: 18 + Math.random() * 46,
        ancho: 1.4 + Math.random() * 1.6, demora: 250 + Math.random() * 500, dura: 1400 + Math.random() * 1400 });
    }
    manchas.push({ x, y, r, g, b, puntos, chorros, nace: performance.now() });
    if (manchas.length > 30) manchas.shift();                     // tope para no cargar el celu
    if (!animando) { animando = true; requestAnimationFrame(dibujar); }
  }

  function dibujar(ahora) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    manchas = manchas.filter((m) => ahora - m.nace < QUEDA + SE_VA);
    manchas.forEach((m) => {
      const edad = ahora - m.nace;
      const fade = edad < QUEDA ? 1 : 1 - (edad - QUEDA) / SE_VA;
      // niebla suave detrás de los puntos
      const nube = ctx.createRadialGradient(m.x - 34, m.y - 3, 2, m.x - 34, m.y - 3, 56);
      nube.addColorStop(0, `rgba(${m.r},${m.g},${m.b},${0.38 * fade * Math.min(1, edad / 120)})`);
      nube.addColorStop(1, `rgba(${m.r},${m.g},${m.b},0)`);
      ctx.fillStyle = nube; ctx.beginPath(); ctx.arc(m.x - 34, m.y - 3, 56, 0, Math.PI * 2); ctx.fill();
      m.puntos.forEach((p) => {
        if (edad < p.t) return;
        ctx.fillStyle = p.negro ? `rgba(25,23,21,${p.a * fade})` : `rgba(${m.r},${m.g},${m.b},${p.a * fade})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      m.chorros.forEach((c) => {
        const t = Math.min(1, Math.max(0, (edad - c.demora) / c.dura));
        if (!t) return;
        const baja = c.largo * (1 - Math.pow(1 - t, 3));          // arranca rápido y frena, como la pintura
        ctx.fillStyle = `rgba(${m.r},${m.g},${m.b},${0.85 * fade})`;
        ctx.fillRect(c.x - c.ancho / 2, c.y, c.ancho, baja);
        ctx.beginPath(); ctx.arc(c.x, c.y + baja, c.ancho * 1.25, 0, Math.PI * 2); ctx.fill();
      });
    });
    if (manchas.length) requestAnimationFrame(dibujar);
    else { animando = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  function iniciar() {
    crearLienzo();
    const sonar = () => {};   // sin sonido en los clics (el sonido queda solo en la intro)
    // Compu: sale al apretar el mouse. Celular: sale al tocar (no al deslizar para scrollear).
    let ultimoFueMouse = false;
    document.addEventListener("pointerdown", (e) => {
      ultimoFueMouse = e.pointerType === "mouse";
      if (!ultimoFueMouse || e.button !== 0) return;
      disparar(e.clientX, e.clientY); sonar();
    }, { passive: true });
    document.addEventListener("click", (e) => {
      if (ultimoFueMouse || !e.isTrusted || (e.clientX === 0 && e.clientY === 0)) return;
      disparar(e.clientX + 30, e.clientY); sonar();
    }, { passive: true, capture: true });
    // En los links que cambian de página, se espera un toque para que se vea el spray
    document.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
      e.preventDefault();
      setTimeout(() => { location.href = a.href; }, 260);
    });
  }
  if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);
})();
