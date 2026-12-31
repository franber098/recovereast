// ==========================================================================
// RECOVER EAST - MOTOR INTERACTIVO PRINCIPAL (main.js v2.0)
// Carrito persistente en localStorage, Checkout a WhatsApp con IDs,
// Filtros URL dinámicos, Galería interactiva y Accesibilidad
// ==========================================================================

// Teléfono de WhatsApp de la marca para recibir pedidos
const WHATSAPP_NUMERO = "5493454262796"; // WhatsApp de RECOVER (345 4262796)

// Formateador de moneda argentina estándar (ej. $ 24.500)
const formatearARS = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
});

const SRCSET_SIZES_CARD = "(max-width: 767px) 46vw, (max-width: 1023px) 30vw, 280px";

function escaparHTML(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function etiquetaCategoria(id) {
  if (typeof CATEGORIAS === "undefined") return id;
  const cat = CATEGORIAS.find((c) => c.id === id);
  return cat ? cat.label : id;
}

// Medidas de una prenda como lista [{n: "Ancho", v: 54}, ...]
// (las del panel vienen así; las de ejemplo de productos.js vienen como {ancho, largo, cintura...})
function listaMedidas(producto) {
  if (Array.isArray(producto.medidasLista) && producto.medidasLista.length) return producto.medidasLista;
  const m = producto.medidas || {};
  const nombres = { ancho: "Ancho", largo: "Largo", cintura: "Cintura", circunferencia: "Circunferencia" };
  return Object.keys(nombres).filter((k) => m[k]).map((k) => ({ n: nombres[k], v: m[k] }));
}
const textoMedida = (m) => `${m.n} ${m.v}${/^\d+([.,]\d+)?$/.test(String(m.v)) ? " cm" : ""}`;

function categoriasVisibles() {
  if (typeof CATEGORIAS === "undefined" || typeof PRODUCTOS === "undefined") return [];
  return CATEGORIAS.filter((cat) => PRODUCTOS.some((p) => p.categoria === cat.id));
}

function srcsetPrenda(full, thumb) {
  if (thumb && full && thumb !== full) return `${thumb} 450w, ${full} 900w`;
  return full ? `${full} 900w` : "";
}

function llenarSelect(select, valores, textoTodas, valorTodas, etiqueta) {
  if (!select) return;
  const label = etiqueta || ((v) => v);
  select.innerHTML = [`<option value="${valorTodas}">${textoTodas}</option>`]
    .concat(valores.map((v) => `<option value="${escaparHTML(v)}">${escaparHTML(label(v))}</option>`))
    .join("");
}

// --------------------------------------------------------------------------
// 1. GESTIÓN DEL CARRITO (PIEZAS ÚNICAS)
// --------------------------------------------------------------------------
class CarritoRecover {
  constructor() {
    this.items = this.cargarStorage();
    // Los precios del carrito se actualizan con el precio de hoy (por si empezó o terminó un descuento)
    if (typeof PRODUCTOS !== "undefined") {
      this.items.forEach((item) => {
        const p = PRODUCTOS.find((x) => x.id === item.id);
        if (p) { item.precio = p.precio; item.precioOriginal = p.precioOriginal || null; item.descuento = p.descuento || 0; }
      });
      this.guardarStorage();
    }
    this.initDOM();
    this.actualizarUI();
  }

  // Carga segura con try/catch para evitar bloqueos por privacidad de navegador
  cargarStorage() {
    try {
      const data = localStorage.getItem("recover_east_cart");
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.warn("No se pudo acceder a localStorage:", e);
      return [];
    }
  }

  guardarStorage() {
    try {
      localStorage.setItem("recover_east_cart", JSON.stringify(this.items));
    } catch (e) {
      console.warn("No se pudo guardar en localStorage:", e);
    }
  }

  initDOM() {
    this.drawer = document.getElementById("cartDrawer");
    this.overlay = document.getElementById("cartOverlay");
    this.itemsContainer = document.getElementById("cartItemsContainer");
    this.badgeCount = document.getElementById("cartCountBadge");
    this.subtotalEl = document.getElementById("cartSubtotalAmount");
    this.btnCheckout = document.getElementById("cartBtnCheckout");
    this.btnOpen = document.getElementById("btnOpenCart");
    this.btnClose = document.getElementById("btnCloseCart");
    this.toast = document.getElementById("toastNotice");

    if (this.btnOpen) {
      this.btnOpen.addEventListener("click", () => this.abrir());
    }
    if (this.btnClose) {
      this.btnClose.addEventListener("click", () => this.cerrar());
    }
    // "Seguir comprando": cierra el carrito; si no estás en Ropa o en una prenda, te lleva a Ropa
    const btnSeguir = document.getElementById("btnSeguirComprando");
    if (btnSeguir) {
      btnSeguir.addEventListener("click", () => {
        this.cerrar();
        const pag = document.body.dataset.page;
        if (pag !== "tienda" && pag !== "producto") window.location.href = "tienda.html";
      });
    }
    if (this.overlay) {
      this.overlay.addEventListener("click", () => this.cerrar());
    }

    // Cerrar con Escape y atrapar foco
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.drawer && this.drawer.classList.contains("is-open")) {
        this.cerrar();
      }
      if (e.key === "Tab" && this.drawer && this.drawer.classList.contains("is-open")) {
        this.atraparFoco(e);
      }
    });

    if (this.btnCheckout) {
      this.btnCheckout.addEventListener("click", () => this.finalizarPorWhatsApp());
    }
  }

  atraparFoco(e) {
    if (!this.drawer) return;
    const focusables = this.drawer.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusables.length === 0) return;
    const firstEl = focusables[0];
    const lastEl = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === firstEl) {
      lastEl.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === lastEl) {
      firstEl.focus();
      e.preventDefault();
    }
  }

  abrir() {
    if (this.drawer && this.overlay) {
      this.drawer.classList.add("is-open");
      this.overlay.classList.add("is-visible");
      document.documentElement.style.overflow = "hidden";
      if (this.btnOpen) this.btnOpen.setAttribute("aria-expanded", "true");
      if (this.btnClose) this.btnClose.focus();
    }
  }

  cerrar() {
    if (this.drawer && this.overlay) {
      this.drawer.classList.remove("is-open");
      this.overlay.classList.remove("is-visible");
      document.documentElement.style.overflow = "";
      if (this.btnOpen) {
        this.btnOpen.setAttribute("aria-expanded", "false");
        this.btnOpen.focus();
      }
    }
  }

  sumar(productoId) {
    if (typeof PRODUCTOS === "undefined") return;

    const producto = PRODUCTOS.find(p => p.id === productoId);
    if (!producto) return;

    if (producto.vendido) {
      this.mostrarToast("Esta prenda ya fue vendida 👋");
      return;
    }

    const yaExiste = this.items.some(item => item.id === productoId);
    if (yaExiste) {
      this.mostrarToast("¡Esta pieza ya está en tu carrito! Es única.");
      this.abrir();
      return;
    }

    this.items.push({
      id: producto.id,
      nombre: producto.nombre,
      categoria: producto.categoria,
      talle: producto.talle,
      precio: producto.precio,
      precioOriginal: producto.precioOriginal || null,
      descuento: producto.descuento || 0,
      foto: (producto.fotosThumb && producto.fotosThumb[0]) ? producto.fotosThumb[0] : producto.fotos[0]
    });

    this.guardarStorage();
    this.actualizarUI();
    this.mostrarToast(`Sumaste "${producto.nombre}" al carrito 🤙`);
    this.abrir();
  }

  quitar(productoId) {
    this.items = this.items.filter(item => item.id !== productoId);
    this.guardarStorage();
    this.actualizarUI();
  }

  // Promo del carrito (ej.: llevando 2 prendas, descuento en la segunda unidad)
  pintarPromo(subtotal) {
    const pie = document.querySelector(".cart-footer");
    if (!pie) return;
    let caja = document.getElementById("cartPromo");
    if (!caja) {
      caja = document.createElement("div");
      caja.id = "cartPromo";
      caja.className = "cart-promo";
      pie.insertBefore(caja, this.btnCheckout || null);
    }
    const promo = typeof calcularPromoCarrito === "function" ? calcularPromoCarrito(this.items) : null;
    const falta = !promo && typeof proximaPromo === "function" ? proximaPromo(this.items) : "";
    if (promo) {
      caja.innerHTML = `<div class="cart-promo-row"><span>🎁 ${escaparHTML(promo.texto)}</span><b>- ${formatearARS.format(promo.ahorro)}</b></div>
        <div class="cart-promo-total"><span>TOTAL CON PROMO:</span><b>${formatearARS.format(subtotal - promo.ahorro)}</b></div>`;
      caja.hidden = false;
    } else if (falta) {
      caja.innerHTML = `<div class="cart-promo-falta">🎁 ${escaparHTML(falta)}</div>`;
      caja.hidden = false;
    } else { caja.innerHTML = ""; caja.hidden = true; }
  }

  calcularSubtotal() {
    return this.items.reduce((total, item) => total + item.precio, 0);
  }

  actualizarUI() {
    if (this.badgeCount) {
      this.badgeCount.textContent = this.items.length;
      this.badgeCount.setAttribute("aria-label", `${this.items.length} prendas en el carrito`);
    }

    const subtotal = this.calcularSubtotal();
    if (this.subtotalEl) {
      this.subtotalEl.textContent = formatearARS.format(subtotal);
    }
    this.pintarPromo(subtotal);

    if (!this.itemsContainer) return;

    if (this.items.length === 0) {
      this.itemsContainer.innerHTML = `
        <div class="cart-empty-message">
          <img src="img/marca/pibe-hero.webp" alt="Mascota Recover East" class="cart-empty-mascot" width="120" height="120">
          <h4 class="font-chicle" style="font-size: 1.8rem; line-height: 1.1;">Todavía no elegiste nada</h4>
          <p style="font-size: 0.92rem; color: var(--gris-gastado); max-width: 280px;">
            Las prendas son pieza única. Pegate una vuelta por la ropa antes de que se las lleven.
          </p>
          <a href="tienda.html" class="btn btn-primary" style="margin-top: 0.35rem;" data-accion="cerrar-carrito">
            VER LA ROPA
          </a>
        </div>
      `;
      if (this.btnCheckout) {
        this.btnCheckout.disabled = true;
      }
      return;
    }

    if (this.btnCheckout) {
      this.btnCheckout.disabled = false;
    }

    this.itemsContainer.innerHTML = this.items.map(item => `
      <div class="cart-item" data-id="${item.id}">
        <img src="${item.foto}" alt="${escaparHTML(item.nombre)}" class="cart-item-thumb" width="68" height="82" loading="lazy">
        <div class="cart-item-info">
          <span class="cart-item-meta">${escaparHTML(etiquetaCategoria(item.categoria))} · TALLE ${escaparHTML(item.talle)} · [${item.id}]</span>
          <h4 class="cart-item-title">${escaparHTML(item.nombre)}</h4>
          <span class="cart-item-price">${item.precioOriginal ? `<s class="precio-tachado">${formatearARS.format(item.precioOriginal)}</s> ` : ""}${formatearARS.format(item.precio)}${item.descuento ? ` <span class="badge-descuento-mini">-${item.descuento}%</span>` : ""}</span>
        </div>
        <button class="cart-item-remove" data-accion="quitar" data-id="${item.id}" aria-label="Quitar ${escaparHTML(item.nombre)} del carrito">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `).join("");
  }

  // Generador de mensaje de WhatsApp con ID exacto de cada prenda
  finalizarPorWhatsApp() {
    if (this.items.length === 0) return;

    /* ======================================================================
       CONEXIÓN MERCADO PAGO (FUTURO):
       Aquí se reemplazaría la redirección a WhatsApp por una llamada al backend
       o a Mercado Pago Checkout Pro (ej: mp.checkout({ preference: { id } }))
       para procesar tarjetas y dinero en cuenta automáticamente.
       ====================================================================== */

    const subtotal = this.calcularSubtotal();

    let mensaje = `¡Buenas RECOVER EAST! Quiero confirmar la compra de estas piezas únicas:\n\n`;

    // Link a la foto de cada prenda (WhatsApp no deja adjuntar imágenes desde un link, así que va la foto como enlace)
    const linkFoto = (item) => {
      const prod = (typeof PRODUCTOS !== "undefined") ? PRODUCTOS.find((p) => String(p.id) === String(item.id)) : null;
      const f = (prod && prod.fotos && prod.fotos[0]) || item.foto;
      if (!f) return "";
      try { return new URL(f, location.href).href; } catch (e) { return ""; }
    };

    this.items.forEach((item, index) => {
      const foto = linkFoto(item);
      let ficha = "";
      try { ficha = new URL(`producto.html?id=${encodeURIComponent(item.id)}`, location.href).href; } catch (e) {}
      mensaje += `${index + 1}. *${item.nombre}*\n   [ID: ${item.id}] · Talle: ${item.talle} · Precio: ${formatearARS.format(item.precio)}${item.precioOriginal ? ` (antes ${formatearARS.format(item.precioOriginal)}, -${item.descuento}%)` : ""}\n${ficha ? `   🔗 Prenda: ${ficha}\n` : ""}${foto ? `   📷 Foto: ${foto}\n` : ""}`;
    });

    mensaje += `\n*Subtotal:* ${formatearARS.format(subtotal)}`;
    const promo = typeof calcularPromoCarrito === "function" ? calcularPromoCarrito(this.items) : null;
    if (promo) {
      mensaje += `\n*Promo:* ${promo.texto} → - ${formatearARS.format(promo.ahorro)}`;
      mensaje += `\n*Total con promo:* ${formatearARS.format(subtotal - promo.ahorro)}`;
    }
    mensaje += `\n\n¿Me confirman disponibilidad y los datos para abonar? ¡Muchas gracias!`;

    const url = `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, "_blank");
  }

  mostrarToast(texto) {
    if (!this.toast) return;
    this.toast.textContent = texto;
    this.toast.classList.add("is-active");
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toast.classList.remove("is-active");
    }, 3200);
  }
}

// --------------------------------------------------------------------------
// 2. GENERADOR DE TARJETA DE PRODUCTO (COMPONENTE REUTILIZABLE)
// --------------------------------------------------------------------------
function renderTarjetaProducto(producto) {
  const nombre = escaparHTML(producto.nombre);

  const medidasCard = listaMedidas(producto);
  // En la tarjeta va corto: "Ancho (axila a axila)" → "Ancho"
  const textoMedidas = medidasCard.map((m) => escaparHTML(textoMedida({ n: String(m.n).replace(/\s*\(.*?\)\s*/g, " ").trim(), v: m.v }))).join(" · ");

  const full1 = producto.fotos[0];
  const full2 = producto.fotos[1];
  const thumb1 = (producto.fotosThumb && producto.fotosThumb[0]) ? producto.fotosThumb[0] : full1;
  const thumb2 = (producto.fotosThumb && producto.fotosThumb[1]) ? producto.fotosThumb[1] : null;
  const secundaria = full2 ? `
          <img src="${thumb2 || full2}" srcset="${srcsetPrenda(full2, thumb2)}" sizes="${SRCSET_SIZES_CARD}" alt="Espalda de ${nombre}" class="product-thumb-secondary" width="450" height="600" loading="lazy">` : "";

  return `
    <article class="product-card ${producto.vendido ? 'is-sold' : ''}" data-id="${producto.id}" data-category="${producto.categoria}" data-size="${escaparHTML(producto.talle)}" data-decada="${escaparHTML(producto.decada || '')}" data-marca="${escaparHTML(producto.marcaOriginal || '')}">
      <div class="product-thumb-wrap">
        <a href="producto.html?id=${producto.id}" aria-label="Ver detalles de ${nombre}">
          <img src="${thumb1}" srcset="${srcsetPrenda(full1, thumb1)}" sizes="${SRCSET_SIZES_CARD}" alt="${nombre}" class="product-thumb-primary" width="450" height="600" loading="lazy">
          ${secundaria}
        </a>

        <div class="product-badges-top">
          ${producto.vendido 
            ? `<span class="badge-vendida">VENDIDA</span>` 
            : (producto.nuevo ? `<span class="badge-nuevo">NUEVO</span>` : '')}
          ${!producto.vendido && producto.descuento ? `<span class="badge-descuento">-${producto.descuento}%</span>` : ''}
        </div>

        <div class="product-size-badge">
          TALLE ${producto.talle}
        </div>

        ${producto.vendido ? `<div class="estampa-vendida">VENDIDA 👋</div>` : ''}
      </div>

      <div class="product-info">
        <span class="product-category-text">${escaparHTML(etiquetaCategoria(producto.categoria))}${producto.decada ? ' · ' + escaparHTML(producto.decada) : ''}</span>
        <h3 class="product-title">
          <a href="producto.html?id=${producto.id}">${nombre}</a>
        </h3>
        
        ${producto.estado ? `<div class="product-specs"><span>Estado ${escaparHTML(producto.estado)}</span></div>` : ""}
        ${textoMedidas ? `<div class="product-medidas"><span class="product-medidas-tag">MEDIDAS</span> ${textoMedidas}</div>` : ""}

        <div class="product-price-row">
          ${producto.precioOriginal ? `<s class="precio-tachado">${formatearARS.format(producto.precioOriginal)}</s>` : ""}
          <span class="product-price">${formatearARS.format(producto.precio)}</span>
        </div>

        <div class="product-card-actions">
          ${producto.vendido ? `
            <button class="btn btn-disabled btn-card-buy-icon" disabled>
              VENDIDA
            </button>
          ` : `
            <button class="btn btn-primary btn-card-buy-icon" data-accion="sumar" data-id="${producto.id}" aria-label="Sumar ${nombre} al carrito">
              SUMAR AL CARRITO 🤙
            </button>
          `}
        </div>
      </div>
    </article>
  `;
}

// --------------------------------------------------------------------------
// 3. MENÚ MÓVIL HAMBURGUESA
// --------------------------------------------------------------------------
function initMenuMobile() {
  const btnHamburger = document.getElementById("btnHamburger");
  const navMobile = document.getElementById("navMobile");
  if (!btnHamburger || !navMobile) return;

  const dim = document.getElementById("navMobileDim");
  if (dim) dim.addEventListener("click", () => { if (navMobile.classList.contains("is-open")) toggleMenu(); });

  function toggleMenu() {
    // El menú arranca justo debajo del header (la cinta de arriba cambia la altura según el scroll)
    const header = document.querySelector(".site-header");
    if (header) { const t = `${Math.max(0, header.getBoundingClientRect().bottom)}px`; navMobile.style.top = t; if (dim) dim.style.top = t; }
    const isOpen = navMobile.classList.toggle("is-open");
    btnHamburger.classList.toggle("is-active");
    btnHamburger.setAttribute("aria-expanded", isOpen);
    document.documentElement.style.overflow = isOpen ? "hidden" : "";
    btnHamburger.setAttribute("aria-label", isOpen ? "Cerrar menú" : "Abrir menú");
    if (dim) dim.hidden = !isOpen;
  }

  btnHamburger.addEventListener("click", toggleMenu);

  // "Ropa" despliega los tipos de prenda (no navega); cada tipo lleva a la sección Ropa ya filtrada
  navMobile.querySelectorAll(".nav-mobile-toggle").forEach((btn) => {
    const sub = document.getElementById(btn.getAttribute("aria-controls"));
    if (!sub) return;
    btn.addEventListener("click", () => {
      const abrir = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(abrir));
      sub.hidden = !abrir;
    });
  });

  navMobile.addEventListener("click", (e) => {
    if (e.target.closest("a") && navMobile.classList.contains("is-open")) toggleMenu();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navMobile.classList.contains("is-open")) {
      toggleMenu();
    }
  });
}

// --------------------------------------------------------------------------
// 4. SUSCRIPCIÓN NEWSLETTER (FRONTEND + NETLIFY FORMS READY)
// --------------------------------------------------------------------------
function initNewsletter() {
  const forms = document.querySelectorAll(".newsletter-form");
  forms.forEach(form => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = form.querySelector(".newsletter-input");
      const feedback = form.querySelector(".newsletter-feedback");
      if (!input || !feedback) return;

      const email = input.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(email)) {
        feedback.textContent = "Porfa ingresá un mail válido para que te llegue el aviso.";
        feedback.className = "newsletter-feedback error is-visible";
        input.focus();
        return;
      }

      feedback.textContent = "¡De una! Te sumamos. Te avisamos cuando entren prendas nuevas.";
      feedback.className = "newsletter-feedback success is-visible";
      input.value = "";
    });
  });
}

// --------------------------------------------------------------------------
// 5. CARRUSEL DE LA HOME
// --------------------------------------------------------------------------
// Video de inicio: loop continuo, sin controles, y cada visita arranca en un punto al azar
function initHeroVideo() {
  const v = document.getElementById("heroVideo");
  if (!v) return;
  const celu = window.matchMedia("(max-width: 900px)").matches;
  v.muted = true; v.defaultMuted = true; v.loop = true; v.controls = false;
  v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
  let saltado = false;
  const arrancar = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
  v.addEventListener("loadedmetadata", () => {
    if (saltado) return;
    saltado = true;
    const d = v.duration;
    if (isFinite(d) && d > 2) { try { v.currentTime = Math.random() * (d - 1); } catch (e) {} }
    arrancar();
  });
  v.addEventListener("playing", () => v.classList.add("andando"));
  // Si nadie lo frena (ahorro de batería, iPhone en modo bajo consumo), arranca con el primer toque
  const destrabar = () => { if (v.paused) arrancar(); };
  ["touchstart", "pointerdown", "scroll", "keydown"].forEach((ev) => window.addEventListener(ev, destrabar, { once: true, passive: true }));
  // Si se pausa solo (por ejemplo, al volver a la pestaña), sigue
  v.addEventListener("pause", () => { if (!document.hidden) setTimeout(arrancar, 300); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) arrancar(); });
  v.src = celu ? "img/hero/hero2-640.mp4" : "img/hero/hero2-960.mp4";
  v.load();
}

function initCarrusel() {
  // Carrusel de inicio: 3 fotos a la vista que pasan de forma continua (cinta sin fin, velocidad constante).
  const root = document.querySelector("[data-hero-slider]");
  if (!root) return;
  const track = root.querySelector(".hero-slider-track");
  const originales = Array.from(track.children);
  if (originales.length < 4) return;

  const VELOCIDAD = 140;            // píxeles por segundo (más alto = más rápido)

  // Se duplica la tira para que el final empalme con el principio sin salto
  originales.forEach((li) => {
    const copia = li.cloneNode(true);
    copia.setAttribute("aria-hidden", "true");
    copia.querySelectorAll("img").forEach((img) => { img.alt = ""; img.removeAttribute("fetchpriority"); });
    track.appendChild(copia);
  });
  root.classList.add("cinta-lista");
  // La duración sale del ancho real de la tira, así la velocidad es siempre la misma
  const ajustar = () => track.style.setProperty("--carrusel-duracion", `${(track.scrollWidth / 2) / VELOCIDAD}s`);
  ajustar();
  window.addEventListener("load", ajustar);
  window.addEventListener("resize", ajustar);

  // Las primeras fotos cargan al toque; el resto apenas termina de cargar la página
  const imgs = Array.from(track.querySelectorAll("img"));
  imgs.slice(0, 6).forEach((img) => { img.loading = "eager"; });
  const cargarResto = () => imgs.forEach((img) => { img.loading = "eager"; });
  if (document.readyState === "complete") cargarResto(); else window.addEventListener("load", cargarResto);

  // Si la pestaña no está a la vista, se pausa (ahorra batería en el celular)
  document.addEventListener("visibilitychange", () => {
    track.style.animationPlayState = document.hidden ? "paused" : "running";
  });
}

// --------------------------------------------------------------------------
// 6. MENÚ, FILTROS, TARJETAS Y FOOTER DESDE CATEGORIAS
// --------------------------------------------------------------------------
function initCategoriasUI() {
  const cats = categoriasVisibles();

  document.querySelectorAll("[data-nav-categorias]").forEach((slot) => {
    const mobile = slot.dataset.navCategorias === "mobile";
    const html = cats.map((cat) => {
      if (mobile) {
        return `<li><a href="tienda.html?cat=${encodeURIComponent(cat.id)}" class="nav-mobile-link">${escaparHTML(cat.label)}</a></li>`;
      }
      return `<li><a href="tienda.html?cat=${encodeURIComponent(cat.id)}" class="nav-link">${escaparHTML(cat.label.toUpperCase())}</a></li>`;
    }).join("");
    slot.insertAdjacentHTML("beforebegin", html);
    slot.remove();
  });

  const page = document.body.dataset.page;
  if (page) {
    document.querySelectorAll(`[data-nav-page="${page}"]`).forEach((link) => {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    });
  }

  document.querySelectorAll("[data-menu-categorias]").forEach((box) => {
    box.innerHTML = cats.map((cat) =>
      `<a href="tienda.html?cat=${encodeURIComponent(cat.id)}">${escaparHTML(cat.label)}</a>`
    ).join("");
  });

  document.querySelectorAll("[data-footer-categorias]").forEach((ul) => {
    ul.insertAdjacentHTML("beforeend", cats.map((cat) =>
      `<li><a href="tienda.html?cat=${encodeURIComponent(cat.id)}" class="footer-link">${escaparHTML(cat.label)}</a></li>`
    ).join(""));
  });

  const homeGrid = document.getElementById("homeCategoriesGrid");
  if (homeGrid) {
    homeGrid.innerHTML = cats.map((cat) => {
      const muestra = PRODUCTOS.find((p) => p.categoria === cat.id && p.fotos && p.fotos.length);
      const foto = (muestra && muestra.fotosThumb && muestra.fotosThumb[0]) || (muestra && muestra.fotos[0]) || "";
      const n = PRODUCTOS.filter((p) => p.categoria === cat.id && !p.vendido).length;
      const texto = n === 1 ? "1 pieza única" : `${n} piezas únicas`;
      return `
        <a href="tienda.html?cat=${encodeURIComponent(cat.id)}" class="category-card" aria-label="Ver categoría ${escaparHTML(cat.label)}">
          <img src="${foto}" alt="${escaparHTML(cat.label)}" width="450" height="600" loading="lazy">
          <div class="category-overlay">
            <h3 class="category-name">${escaparHTML(cat.label.toUpperCase())}</h3>
            <div class="category-meta">
              <span class="category-count">${texto}</span>
              <span class="category-arrow" aria-hidden="true">→</span>
            </div>
          </div>
        </a>`;
    }).join("");
  }

  const chips = document.getElementById("categoryFilterChips");
  if (chips) {
    chips.insertAdjacentHTML("beforeend", cats.map((cat) =>
      `<button type="button" class="chip-btn" data-category="${escaparHTML(cat.id)}">${escaparHTML(cat.label.toUpperCase())}</button>`
    ).join(""));
  }
}

// --------------------------------------------------------------------------
// 7. LÓGICA DE LA PÁGINA HOME (index.html)
// --------------------------------------------------------------------------
function initHome() {
  const grid = document.getElementById("homeProductsGrid");
  if (!grid || typeof PRODUCTOS === "undefined") return;

  const recientes = PRODUCTOS
    .filter((p) => p.nuevo && !p.vendido)
    .sort((a, b) => new Date(b.fechaIngreso) - new Date(a.fechaIngreso))
    .slice(0, 8);

  grid.innerHTML = recientes.map((p) => renderTarjetaProducto(p)).join("");
}

// --------------------------------------------------------------------------
// 7. LÓGICA DEL CATÁLOGO (tienda.html)
// --------------------------------------------------------------------------
function initTienda() {
  const grid = document.getElementById("catalogGrid");
  if (!grid || typeof PRODUCTOS === "undefined") return;

  const urlParams = new URLSearchParams(window.location.search);
  let categoriaActual = urlParams.get("cat") || "todas";
  let talleActual = "todos";
  let decadaActual = "todas";
  let marcaActual = "todas";
  let ordenActual = "novedad";
  let ocultarVendidas = false;

  const chips = document.querySelectorAll(".chip-btn");
  const sizeSelect = document.getElementById("filterSize");
  const decadaSelect = document.getElementById("filterDecade");
  const marcaSelect = document.getElementById("filterBrand");
  const sortSelect = document.getElementById("sortProducts");
  const hideSoldCheck = document.getElementById("hideSoldCheckbox");
  const countBar = document.getElementById("catalogCount");

  const ordenTalle = ["S", "M", "L", "XL", "XXL", "34", "US 10"];
  const talles = [...new Set(PRODUCTOS.map((p) => p.talle).filter(Boolean))].sort((a, b) => {
    const ia = ordenTalle.indexOf(a);
    const ib = ordenTalle.indexOf(b);
    return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib) || String(a).localeCompare(String(b), "es");
  });
  llenarSelect(sizeSelect, talles, "Talle: Todos", "todos", (v) => `Talle: ${v}`);

  const ordenDecada = ["70s", "80s", "90s", "00s", "10s"];
  const decadas = [...new Set(PRODUCTOS.map((p) => p.decada).filter(Boolean))].sort((a, b) => {
    const ia = ordenDecada.indexOf(a);
    const ib = ordenDecada.indexOf(b);
    return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib);
  });
  llenarSelect(decadaSelect, decadas, "Década: Todas", "todas", (v) => `Años ${v}`);

  const marcas = [...new Set(PRODUCTOS.map((p) => p.marcaOriginal).filter((m) => m && m !== "PROVISORIO"))]
    .sort((a, b) => a.localeCompare(b, "es"));
  llenarSelect(marcaSelect, marcas, "Marca: Todas", "todas");

  chips.forEach(chip => {
    if (chip.dataset.category === categoriaActual) {
      chips.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
    }
    chip.addEventListener("click", () => {
      chips.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      categoriaActual = chip.dataset.category;
      
      const newUrl = new URL(window.location);
      if (categoriaActual === "todas") {
        newUrl.searchParams.delete("cat");
      } else {
        newUrl.searchParams.set("cat", categoriaActual);
      }
      window.history.replaceState({}, "", newUrl);

      filtrarYRenderizar();
    });
  });

  if (sizeSelect) {
    sizeSelect.addEventListener("change", (e) => {
      talleActual = e.target.value;
      filtrarYRenderizar();
    });
  }

  if (decadaSelect) {
    decadaSelect.addEventListener("change", (e) => {
      decadaActual = e.target.value;
      filtrarYRenderizar();
    });
  }

  if (marcaSelect) {
    marcaSelect.addEventListener("change", (e) => {
      marcaActual = e.target.value;
      filtrarYRenderizar();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      ordenActual = e.target.value;
      filtrarYRenderizar();
    });
  }

  if (hideSoldCheck) {
    hideSoldCheck.addEventListener("change", (e) => {
      ocultarVendidas = e.target.checked;
      filtrarYRenderizar();
    });
  }

  function filtrarYRenderizar() {
    let listado = [...PRODUCTOS];

    // Filtro por categoría
    if (categoriaActual !== "todas") {
      listado = listado.filter(p => p.categoria === categoriaActual);
    }

    // Filtro por talle
    if (talleActual !== "todos") {
      listado = listado.filter(p => p.talle.toUpperCase() === talleActual.toUpperCase());
    }

    // Filtro por década
    if (decadaActual !== "todas") {
      listado = listado.filter(p => p.decada === decadaActual);
    }

    // Filtro por marca
    if (marcaActual !== "todas") {
      listado = listado.filter(p => p.marcaOriginal && p.marcaOriginal.toLowerCase().includes(marcaActual.toLowerCase()));
    }

    // Filtro por vendidas
    if (ocultarVendidas) {
      listado = listado.filter(p => !p.vendido);
    }

    // Ordenamiento
    if (ordenActual === "precio-asc") {
      listado.sort((a, b) => a.precio - b.precio);
    } else if (ordenActual === "precio-desc") {
      listado.sort((a, b) => b.precio - a.precio);
    } else if (ordenActual === "novedad") {
      listado.sort((a, b) => new Date(b.fechaIngreso) - new Date(a.fechaIngreso));
    }

    if (countBar) {
      countBar.textContent = `Mostrando ${listado.length} piezas ${listado.length === 1 ? 'única' : 'únicas'}`;
    }

    if (listado.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem;">
          <h3 class="font-chicle" style="font-size: 2rem;">No encontramos prendas con esos filtros</h3>
          <p style="margin-top: 0.5rem; color: var(--gris-gastado);">Probá eligiendo otra categoría o desmarcando "Ocultar vendidas".</p>
          <button class="btn btn-outline" style="margin-top: 1.25rem;" data-accion="reset-filtros">LIMPIAR FILTROS</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = listado.map(p => renderTarjetaProducto(p)).join("");
  }

  window.resetFiltros = function() {
    categoriaActual = "todas";
    talleActual = "todos";
    decadaActual = "todas";
    marcaActual = "todas";
    ocultarVendidas = false;
    chips.forEach(c => c.classList.toggle("active", c.dataset.category === "todas"));
    if (sizeSelect) sizeSelect.value = "todos";
    if (decadaSelect) decadaSelect.value = "todas";
    if (marcaSelect) marcaSelect.value = "todas";
    if (hideSoldCheck) hideSoldCheck.checked = false;
    filtrarYRenderizar();
  };

  filtrarYRenderizar();
}

// --------------------------------------------------------------------------
// 8. LÓGICA DE LA FICHA DE PRODUCTO (producto.html)
// --------------------------------------------------------------------------
function initProducto() {
  const container = document.getElementById("productDetailLayout");
  if (!container || typeof PRODUCTOS === "undefined") return;

  const urlParams = new URLSearchParams(window.location.search);
  const id = urlParams.get("id");
  const producto = PRODUCTOS.find(p => p.id === id);

  if (!producto) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem;">
        <h2 class="font-chicle" style="font-size: 2.6rem;">Esa prenda no existe o ya no está disponible</h2>
        <p style="margin-top: 0.65rem; color: var(--gris-gastado);">Recordá que en Recover East cada prenda es pieza única.</p>
        <a href="tienda.html" class="btn btn-primary" style="margin-top: 1.25rem;">VER LA ROPA</a>
      </div>
    `;
    return;
  }

  // Actualizar título dinámico
  document.title = `${producto.nombre} · TALLE ${producto.talle} | RECOVER EAST`;

  // Breadcrumbs
  const breadcrumbCategory = document.getElementById("breadcrumbCategory");
  const breadcrumbCurrent = document.getElementById("breadcrumbCurrent");
  const breadcrumbBackMobile = document.getElementById("breadcrumbBackMobile");

  if (breadcrumbCategory) {
    breadcrumbCategory.textContent = etiquetaCategoria(producto.categoria).toUpperCase();
    breadcrumbCategory.href = `tienda.html?cat=${encodeURIComponent(producto.categoria)}`;
  }
  if (breadcrumbCurrent) {
    breadcrumbCurrent.textContent = producto.nombre;
  }
  if (breadcrumbBackMobile) {
    breadcrumbBackMobile.href = `tienda.html?cat=${encodeURIComponent(producto.categoria)}`;
    breadcrumbBackMobile.textContent = `← Volver a ${etiquetaCategoria(producto.categoria)}`;
  }

  // Generar datos estructurados Schema.org/Product en head
  const schemaScript = document.createElement("script");
  schemaScript.type = "application/ld+json";
  schemaScript.textContent = JSON.stringify({
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": producto.nombre,
    "image": producto.fotos.map(f => `https://recovereast.netlify.app/${f}`),
    "description": producto.descripcion,
    "sku": producto.id,
    "brand": {
      "@type": "Brand",
      "name": producto.marcaOriginal || "Recover East"
    },
    "offers": {
      "@type": "Offer",
      "url": window.location.href,
      "priceCurrency": "ARS",
      "price": producto.precio,
      "availability": producto.vendido ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      "itemCondition": "https://schema.org/UsedCondition"
    }
  });
  document.head.appendChild(schemaScript);

  // Medidas formateadas (una fila por medida)
  const medidasHtml = listaMedidas(producto).map((m) => `
      <div class="specs-row">
        <span class="specs-label">${escaparHTML(String(m.n).toUpperCase())}</span>
        <span class="specs-val">${escaparHTML(textoMedida(m).slice(String(m.n).length + 1))}</span>
      </div>`).join("");

  const nombreSeguro = escaparHTML(producto.nombre);
  const guiaMedidas = listaMedidas(producto).some((m) => /^ancho/i.test(m.n)) && ["remeras", "buzos"].includes(producto.categoria) ? `
        <div class="medidas-guide-box">
          <svg class="medidas-guide-svg" viewBox="0 0 100 100" fill="none" stroke="#191715" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M 30 20 Q 50 32 70 20 L 88 38 L 76 50 L 70 44 L 70 85 L 30 85 L 30 44 L 24 50 L 12 38 Z" fill="#F2ECDF"/>
            <line x1="30" y1="52" x2="70" y2="52" stroke="#3ACBCE" stroke-width="2.5" stroke-dasharray="3 2"/>
            <line x1="50" y1="28" x2="50" y2="85" stroke="#B1E416" stroke-width="2.5" stroke-dasharray="3 2"/>
          </svg>
          <div class="medidas-guide-text">
            <strong>¿Cómo medimos?</strong> Tomamos las medidas en plano: ancho de axila a axila (celeste) y largo desde el cuello hasta el ruedo (lima). Comparalas con una remera tuya para asegurarte el calce.
          </div>
        </div>` : "";

  container.innerHTML = `
    <!-- Columna Galería -->
    <div class="gallery-container">
      <div class="gallery-main-view">
        <img id="mainGalleryImg" src="${producto.fotos[0]}" alt="Frente de ${nombreSeguro}" width="900" height="1200">
        ${producto.vendido ? `<div class="estampa-vendida" style="font-size: 1.6rem;">VENDIDA 👋</div>` : ''}
      </div>

      <div class="gallery-thumbs" id="galleryThumbs">
        ${producto.fotos.map((foto, idx) => `
          <div class="gallery-thumb-item ${idx === 0 ? 'active' : ''}" data-src="${foto}">
            <img src="${(producto.fotosThumb && producto.fotosThumb[idx]) ? producto.fotosThumb[idx] : foto}" alt="${idx === 0 ? "Frente" : idx === 1 ? "Espalda" : "Foto " + (idx + 1)} de ${nombreSeguro}" width="450" height="600" loading="lazy">
          </div>
        `).join("")}
      </div>
    </div>

    <!-- Columna Información de la prenda -->
    <div class="product-detail-info">
      <div class="detail-badges-row">
        ${producto.vendido 
          ? `<span class="badge-vendida">VENDIDA</span>` 
          : `<span class="badge-unica">PIEZA ÚNICA</span>`}
        <span class="badge-nuevo">TALLE ${producto.talle}</span>
        ${producto.decada ? `<span class="badge-nuevo" style="background-color: var(--crema-tostada);">${producto.decada}</span>` : ''}
      </div>

      <h1 class="detail-title font-chicle">${nombreSeguro}</h1>

      <div class="detail-price-box">
        ${producto.precioOriginal ? `<div class="detail-old-price"><s class="precio-tachado">${formatearARS.format(producto.precioOriginal)}</s> <span class="badge-descuento">-${producto.descuento}%</span></div>` : ""}
        <div class="detail-main-price">${formatearARS.format(producto.precio)}</div>
        ${producto.descuentoHasta ? `<div class="detail-desc-hasta">Precio con descuento hasta el ${producto.descuentoHasta.split("-").reverse().join("/")}</div>` : ""}
      </div>

      <!-- Medidas antes que talle + Guía ¿Cómo medimos? -->
      <div class="detail-specs-card">
        <div class="specs-row">
          <span class="specs-label">MEDIDAS REALES</span>
          <span class="specs-val" style="color: var(--petroleo);">AL CENTÍMETRO</span>
        </div>
        ${medidasHtml}
        <div class="specs-row">
          <span class="specs-label">TALLE ETIQUETA</span>
          <span class="specs-val">${escaparHTML(producto.talle)}</span>
        </div>
        ${producto.marcaOriginal ? `
        <div class="specs-row">
          <span class="specs-label">MARCA ORIGINAL</span>
          <span class="specs-val">${escaparHTML(producto.marcaOriginal)}</span>
        </div>
        ` : ''}
        <div class="specs-row">
          <span class="specs-label">ESTADO DE CONSERVACIÓN</span>
          <span class="specs-val">${producto.estado}</span>
        </div>
        <div class="specs-row-stacked">
          <span class="specs-label">DETALLE</span>
          <span style="font-family: var(--font-rubik); font-size: 0.9rem; line-height: 1.4; color: var(--negro);">
            ${escaparHTML(producto.detalleEstado)}
          </span>
        </div>

        ${guiaMedidas}
      </div>

      <div class="detail-desc-box">
        <h4 class="font-chicle" style="font-size: 1.5rem; margin-bottom: 0.35rem;">SOBRE ESTA PRENDA</h4>
        <p>${escaparHTML(producto.descripcion)}</p>
      </div>

      <div>
        ${producto.vendido ? `
          <button class="btn btn-disabled" style="width: 100%; padding: 1rem;" disabled>
            ESTA PRENDA YA FUE VENDIDA 👋
          </button>
        ` : `
          <button class="btn btn-primary" style="width: 100%; padding: 1rem; font-size: 1.05rem;" data-accion="sumar" data-id="${producto.id}">
            SUMAR AL CARRITO 🤙
          </button>
        `}
      </div>

      <div class="detail-perks-list">
        <div class="detail-perks-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 14 14"></polyline></svg>
          <span>Cada prenda es única. Las piezas se reservan al confirmar el pago por WhatsApp.</span>
        </div>
        <div class="detail-perks-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
          <span>Estamos en Concordia, Entre Ríos. La entrega se coordina por WhatsApp.</span>
        </div>
      </div>
    </div>
  `;

  // Miniaturas
  const mainImg = document.getElementById("mainGalleryImg");
  const thumbs = document.querySelectorAll(".gallery-thumb-item");
  thumbs.forEach(thumb => {
    thumb.addEventListener("click", () => {
      thumbs.forEach(t => t.classList.remove("active"));
      thumb.classList.add("active");
      if (mainImg) mainImg.src = thumb.dataset.src;
    });
  });

  // Sección "También te puede gustar"
  const relatedGrid = document.getElementById("relatedProductsGrid");
  if (relatedGrid) {
    const relacionados = PRODUCTOS
      .filter(p => p.id !== producto.id && !p.vendido)
      .slice(0, 4);
    relatedGrid.innerHTML = relacionados.map(p => renderTarjetaProducto(p)).join("");
  }
}

// --------------------------------------------------------------------------
// 9. INICIALIZADOR GLOBAL
// --------------------------------------------------------------------------
let carrito;

document.addEventListener("DOMContentLoaded", async () => {
  // El carrusel arranca YA (no depende de las prendas), así no se ve el diseño viejo mientras carga la base
  initHeroVideo();
  initCarrusel();
  initMenuMobile();   // el menú funciona desde el primer toque, sin esperar a la base
  // Trae las prendas cargadas desde el panel (si Supabase está configurado)
  // Prendas y descuentos se piden a la vez (no uno después del otro)
  await Promise.all([
    typeof cargarCatalogo === "function" ? cargarCatalogo() : null,
    typeof traerDescuentos === "function" ? traerDescuentos() : null,
  ]);
  if (typeof cargarDescuentos === "function") await cargarDescuentos();
  pintarAvisoPromos();
  carrito = new CarritoRecover();
  initCategoriasUI();
  initNewsletter();
  initHome();
  initTienda();
  initProducto();
});

// --------------------------------------------------------------------------
// APP: registra el service worker para que la web se pueda instalar en el celular
// --------------------------------------------------------------------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// --------------------------------------------------------------------------
// ROPA (celular): la barra de filtros se esconde al scrollear para abajo y
// vuelve a aparecer apenas se scrollea para arriba o se llega arriba de todo.
// --------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  const barra = document.querySelector(".tienda-filters-bar");
  if (!barra) return;
  const esCelular = window.matchMedia("(max-width: 900px)");
  let ultimoY = window.scrollY;
  let pendiente = false;

  const revisar = () => {
    pendiente = false;
    const y = window.scrollY;
    const dif = y - ultimoY;
    if (!esCelular.matches) { barra.classList.remove("filtros-ocultos", "filtros-flotando"); ultimoY = y; return; }
    // Hasta dónde llega la barra "en su lugar" (debajo del banner de Ropa)
    const antes = barra.previousElementSibling;
    const header = document.querySelector(".site-header");
    const inicio = antes
      ? antes.getBoundingClientRect().bottom + y - (header ? header.getBoundingClientRect().height : 0) + 40
      : 0;
    if (y <= inicio) {
      barra.classList.remove("filtros-ocultos", "filtros-flotando");
    } else if (dif > 6) {
      barra.classList.add("filtros-ocultos");
    } else if (dif < -6) {
      barra.classList.remove("filtros-ocultos");
      barra.classList.add("filtros-flotando");
    }
    if (Math.abs(dif) > 6 || y <= inicio) ultimoY = y;
  };

  window.addEventListener("scroll", () => {
    if (!pendiente) { pendiente = true; requestAnimationFrame(revisar); }
  }, { passive: true });
  // Si se abre un desplegable (talle, década...) la barra no se esconde mientras se usa
  barra.addEventListener("focusin", () => barra.classList.remove("filtros-ocultos"));
});

// --------------------------------------------------------------------------
// Botones armados por la página (sumar al carrito, quitar, limpiar filtros...).
// Se manejan desde acá y no con "onclick" adentro del HTML: así la protección de
// seguridad de Netlify puede bloquear cualquier código metido a escondidas.
// --------------------------------------------------------------------------
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-accion]");
  if (!el) return;
  const accion = el.dataset.accion, id = el.dataset.id;
  if (accion === "sumar" && typeof carrito !== "undefined" && carrito) carrito.sumar(id);
  else if (accion === "quitar" && typeof carrito !== "undefined" && carrito) carrito.quitar(id);
  else if (accion === "cerrar-carrito" && typeof carrito !== "undefined" && carrito) carrito.cerrar();
  else if (accion === "reset-filtros" && typeof resetFiltros === "function") resetFiltros();
});

// Debajo del título de Ropa: la promo activa (solo mientras dura según el calendario del panel)
function pintarAvisoPromos() {
  const banner = document.querySelector(".page-banner--tienda");
  if (!banner || typeof PROMOS_ACTIVAS === "undefined" || !PROMOS_ACTIVAS.length) return;
  const textos = [...new Set(PROMOS_ACTIVAS.map((d) => textoPromo(d, false)))];
  let p = document.getElementById("bannerPromo");
  if (!p) { p = document.createElement("p"); p.id = "bannerPromo"; p.className = "banner-promo"; banner.appendChild(p); }
  p.innerHTML = textos.map((t) => `<span>🎁 ${escaparHTML(t)}</span>`).join("");
}
