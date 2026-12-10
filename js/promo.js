// ==========================================================================
// RECOVER EAST · PROMO DE DICIEMBRE (alert animado al entrar a la Tienda)
// ==========================================================================
// Se muestra hasta el 15/01/2027 a las 23:59 (hora Argentina): la promo va del 09/12/2026 al 15/01/2027.
// Aparece UNA vez por pestaña: si cerrás la pestaña/página y volvés a entrar a la Tienda, aparece de nuevo.
// Para sacarla antes: borrar la línea <script src="js/promo.js"> de tienda.html.
// ==========================================================================
(function () {
  const FIN = new Date("2027-01-16T00:00:00-03:00");   // deja de mostrarse al terminar el 15 de enero (y la cuenta regresiva llega a cero ahí)
  if (Date.now() >= FIN.getTime()) return;
  const CLAVE = "recover_promo_vista";
  try { if (sessionStorage.getItem(CLAVE)) return; sessionStorage.setItem(CLAVE, "1"); } catch (e) {}

  const R = "img/alert-diciembre/capas-animacion/";
  const html = `
    <div class="promo-dim" id="promoDim" role="dialog" aria-modal="true" aria-label="La 2da con off: llevando 2 prendas, descuento en la segunda unidad. Solo diciembre">
      <div class="promo-wrap">
        <div class="promo-card" id="promoCard">
          <img class="promo-capa promo-fondo" src="${R}fondo.webp" alt="">
          <img class="promo-capa promo-num" src="${R}numero-2da.webp" alt="La 2da">
          <img class="promo-capa promo-off" src="${R}off-2da.webp" alt="con off">
          <img class="promo-capa promo-pibe" src="${R}pibe.webp" alt="">
          <img class="promo-capa promo-toda" src="${R}toda-2da.webp" alt="Llevando 2 prendas, descuento en la segunda unidad">
          <img class="promo-capa promo-dic" src="${R}diciembre.webp" alt="Solo diciembre">
          <img class="promo-capa promo-marca" src="${R}marca.webp" alt="Recover East">
          <img class="promo-capa promo-cintas" src="${R}cintas.webp" alt="">
        </div>
        <button class="promo-x" id="promoX" aria-label="Cerrar">✕</button>
        <div class="promo-cuenta" id="promoCuenta" aria-live="off">
          <span class="promo-cuenta-tit">LA OFERTA TERMINA EN</span>
          <div class="promo-cuenta-nums">
            <span><b data-u="d">00</b><i>DÍAS</i></span><em>:</em>
            <span><b data-u="h">00</b><i>HS</i></span><em>:</em>
            <span><b data-u="m">00</b><i>MIN</i></span><em>:</em>
            <span><b data-u="s">00</b><i>SEG</i></span>
          </div>
        </div>
        <button class="promo-cta" id="promoCta">VER LA ROPA →</button>
      </div>
    </div>`;

  function abrir() {
    document.body.insertAdjacentHTML("beforeend", html);
    const dim = document.getElementById("promoDim");
    document.documentElement.classList.add("promo-abierta");
    requestAnimationFrame(() => dim.classList.add("ver"));
    // contador hasta el fin de la oferta
    const dos = (n) => String(n).padStart(2, "0");
    const tic = () => {
      let r = Math.max(0, Math.floor((FIN.getTime() - Date.now()) / 1000));
      const v = { d: Math.floor(r / 86400), h: Math.floor(r % 86400 / 3600), m: Math.floor(r % 3600 / 60), s: r % 60 };
      dim.querySelectorAll("[data-u]").forEach((b) => (b.textContent = dos(v[b.dataset.u])));
      if (!r) cerrar();
    };
    let reloj = null;
    const cerrar = () => {
      clearInterval(reloj);
      dim.classList.remove("ver"); dim.classList.add("chau");
      document.documentElement.classList.remove("promo-abierta");
      document.removeEventListener("keydown", tecla);
      setTimeout(() => dim.remove(), 350);
    };
    const tecla = (e) => { if (e.key === "Escape") cerrar(); };
    document.getElementById("promoX").onclick = cerrar;
    document.getElementById("promoCta").onclick = cerrar;
    dim.addEventListener("click", (e) => { if (e.target === dim) cerrar(); });
    document.addEventListener("keydown", tecla);
    tic(); reloj = setInterval(tic, 1000);
    document.getElementById("promoX").focus({ preventScroll: true });
  }

  // espera a que carguen las imágenes para que la animación no salga cortada
  const capas = ["fondo", "numero-2da", "off-2da", "pibe", "toda-2da", "diciembre", "marca", "cintas"].map((n) => new Promise((ok) => {
    const i = new Image(); i.onload = i.onerror = ok; i.src = R + n + ".webp";
  }));
  const arrancar = () => Promise.all(capas).then(() => setTimeout(abrir, 500));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
})();
