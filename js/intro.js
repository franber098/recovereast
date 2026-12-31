// ==========================================================================
// RECOVER EAST · INTRO DE INICIO (la mano grafitea el logo)
// ==========================================================================
// Se ve al abrir la web en una pestaña nueva (una vez por pestaña).
// 1) Aparece el óvalo del logo en blanco con «TOCÁ PARA ENTRAR» adentro, con la letra del logo.
// 2) Al tocar, arranca la animación CON sonido (los navegadores solo dejan sonar después de un toque).
// 3) Al terminar, la intro se levanta como una persiana y deja ver la web.
// ==========================================================================
(function () {
  try { if (sessionStorage.getItem("recover_intro_vista")) return; } catch (e) {}

  const R = "img/intro/";
  
  document.documentElement.classList.add("intro-activa");
  const capa = document.createElement("div");
  capa.className = "intro-capa esperando";
  capa.id = "introCapa";
  capa.setAttribute("role", "button");
  capa.setAttribute("tabindex", "0");
  capa.setAttribute("aria-label", "Tocá para entrar a RECOVER EAST");
  // Celular parado (pantalla vertical): la misma animación, dentro de una ventana con borde (estilo sticker),
  // más grande y recortada a los costados. El brazo entra desde el borde de abajo de la ventana, con su largo real.
  const vertical = window.matchMedia && matchMedia("(max-aspect-ratio: 4/5)").matches;
  if (vertical) capa.classList.add("vertical");
  capa.innerHTML = `
    <div class="intro-ventana">
    <img class="intro-inicio" src="${R}inicio.jpg?v=2" alt="" draggable="false">
    <video class="intro-video" id="introVideo" muted playsinline preload="auto">
      <source src="${R}intro.mp4?v=2" type="video/mp4">
    </video>
    <div class="intro-marco"><img class="intro-tocar" src="${R}tocar.png?v=3" alt="Tocá para entrar" draggable="false"></div>
    </div>`;

  let cerrada = false;
  function cerrar(rapido) {
    if (cerrada) return; cerrada = true;
    try { sessionStorage.setItem("recover_intro_vista", "1"); } catch (e) {}
    capa.classList.add(rapido ? "chau-rapido" : "chau");
    document.documentElement.classList.remove("intro-activa");
    setTimeout(() => capa.remove(), rapido ? 450 : 1100);
  }

  function montar() {
    document.body.appendChild(capa);
    const v = document.getElementById("introVideo");
    let arranco = false;

    // Sonido sincronizado con la animación (sacudida, aerosol, brillo), según el segundo del video
    function programar() {
      if (cerrada || !window.Sonido) return;
      const off = v.currentTime;
      // medido cuadro por cuadro en el video: la pintura aparece en 0,50 s y el logo queda completo en 1,40 s
      const ini = 0.50, fin = 1.40;
      if (off < 0.30 && Sonido.sacudida) Sonido.sacudida(Math.max(0, 0.08 - off), 3);   // la mano entra sacudiendo la lata
      if (off < fin) Sonido.spray(Math.max(0, ini - off), fin - Math.max(ini, off), 0.35);
      if (off < 1.44) Sonido.brillo(Math.max(0, 1.42 - off));                          // «ting» apenas termina de pintar
    }

    function arrancar() {
      if (arranco || cerrada) return; arranco = true;
      capa.classList.remove("esperando");
      capa.classList.add("reproduciendo");          // el primer cuadro del video es igual a la imagen de inicio: no hay salto
      const p = v.play();
      if (p && p.catch) p.catch(() => cerrar(true));
      if (window.Sonido) Sonido.ya(programar);      // el toque ya habilitó el audio
      setTimeout(() => cerrar(false), 9000);       // por las dudas (red muy lenta)
    }

    // el video se carga entero mientras la persona ve «TOCÁ PARA ENTRAR», así arranca sin trabarse
    try { v.load(); } catch (e) {}
    capa.addEventListener("pointerdown", arrancar);
    capa.addEventListener("click", arrancar);
    capa.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); arrancar(); } });
    v.addEventListener("ended", () => setTimeout(() => cerrar(false), 350));
    v.addEventListener("error", () => cerrar(true));
    try { capa.focus({ preventScroll: true }); } catch (e) {}
  }
  if (document.body) montar(); else document.addEventListener("DOMContentLoaded", montar);
})();
