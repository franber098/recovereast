// ==========================================================================
// RECOVER EAST · CARGA DEL CATÁLOGO DESDE SUPABASE
// ==========================================================================
// Si Supabase está configurado (js/config.js), reemplaza las prendas de ejemplo
// de productos.js por las que Rosy carga en el panel (admin.html).
// Las vendidas se ven 48 h con el sello "VENDIDA"; después la base deja de mostrarlas.
// ==========================================================================

function prendaAProducto(p) {
  const marca = (p.marca || "").trim();
  const modelo = (p.modelo || "").trim();
  let nombre = marca;
  if (modelo) nombre = modelo.toLowerCase().includes(marca.toLowerCase()) ? modelo : `${marca} ${modelo}`;
  const fotos = (p.fotos || []).filter(Boolean);
  const dias = (Date.now() - new Date(p.created_at).getTime()) / 86400000;
  return {
    id: p.id,
    nombre,
    categoria: p.categoria || "remeras",
    marcaOriginal: marca,
    decada: p.decada || "",
    talle: p.talle,
    medidas: { ancho: p.ancho || null, largo: p.largo || null },
    // Medidas cargadas desde el panel: [{n: "Ancho", v: 54}, ...]
    medidasLista: Array.isArray(p.medidas) ? p.medidas.filter((m) => m && m.n && m.v !== "" && m.v != null) : [],
    estado: p.estado || "",
    detalleEstado: p.detalle || "",
    precio: Number(p.precio) || 0,
    fotos,
    fotosThumb: fotos,
    vendido: Boolean(p.vendida_at),
    nuevo: !p.vendida_at && dias <= 14,
    fechaIngreso: p.created_at,
    descripcion: p.detalle || "",
  };
}

// Pide algo a la base "en carrera": si a los 2,5 s no respondió, larga un segundo pedido
// igual (y a los 6 s un tercero) y se queda con el que llegue primero. La conexión a
// Supabase a veces se traba 10-15 s en un pedido suelto; así eso no se nota.
async function pedirRapido(url, opciones = {}, limite = 25000) {
  const controles = [];
  const lanzar = () => {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    controles.push(ctrl);
    return fetch(url, { ...opciones, cache: "no-store", signal: ctrl ? ctrl.signal : undefined }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    });
  };
  const timers = [];
  try {
    return await new Promise((resolve, reject) => {
      let fallos = 0, lanzados = 0, listo = false;
      const uno = () => {
        if (listo) return;
        lanzados++;
        lanzar().then((d) => { if (!listo) { listo = true; resolve(d); } })
          .catch((e) => { fallos++; if (fallos >= 3 && !listo) { listo = true; reject(e); } else if (fallos === lanzados && lanzados < 3) uno(); });
      };
      uno();
      timers.push(setTimeout(uno, 2500), setTimeout(uno, 6000));
      timers.push(setTimeout(() => { if (!listo) { listo = true; reject(new Error("tiempo agotado")); } }, limite));
    });
  } finally {
    timers.forEach(clearTimeout);
    controles.forEach((c) => { try { c && c.abort(); } catch (e) {} });
  }
}

async function cargarCatalogo() {
  if (typeof SUPABASE_LISTO === "undefined" || !SUPABASE_LISTO) return; // usa productos.js
  // Las prendas de ejemplo de productos.js NO se muestran nunca con la base conectada
  PRODUCTOS.length = 0;
  const CACHE = "recover_catalogo_v2", VIGENCIA = 3 * 60 * 1000; // 3 minutos
  let filas = null;
  // Si se navegó entre páginas hace poco, se usa lo ya descargado (la página abre al instante)
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE) || "null");
    if (c && Date.now() - c.t < VIGENCIA && Array.isArray(c.filas)) filas = c.filas;
  } catch (e) {}
  if (!filas) {
    try {
      filas = await pedirRapido(`${SUPABASE_URL}/rest/v1/prendas?select=*&order=created_at.desc`, { headers: { apikey: SUPABASE_ANON_KEY } });
      try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), filas })); } catch (e) {}
    } catch (e) {
      console.warn("No se pudo cargar el catálogo.", e);
    }
  }
  if (!filas) return;
  const limite = Date.now() - HORAS_VENDIDA * 3600000;
  const visibles = filas.filter((p) => !p.vendida_at || new Date(p.vendida_at).getTime() > limite);
  // Tipos de prenda nuevos creados desde el panel (Gorros, Pulseras...): se suman a filtros, menú y home
  visibles.forEach((p) => {
    const c = (p.categoria || "").trim();
    if (c && !CATEGORIAS.some((x) => x.id === c)) CATEGORIAS.push({ id: c, label: c, labelPlural: c });
  });
  visibles.forEach((p) => PRODUCTOS.push(prendaAProducto(p)));
}

// ==========================================================================
// DESCUENTOS (se cargan desde el panel con fecha de inicio y fin)
// ==========================================================================
// Si una prenda tiene un descuento activo hoy, su precio pasa a ser el precio con
// descuento (lo usan la tarjeta, el orden por precio, el carrito y WhatsApp) y el
// precio normal queda en "precioOriginal" para mostrarlo tachado.
let DESC_LISTA = null; // lista de descuentos traída de la base (null = todavía no se pidió)
async function traerDescuentos() {
  if (typeof SUPABASE_LISTO === "undefined" || !SUPABASE_LISTO) return;
  try {
    const filas = await pedirRapido(`${SUPABASE_URL}/rest/v1/ajustes?clave=eq.descuentos&select=valor`, { headers: { apikey: SUPABASE_ANON_KEY } }, 15000);
    DESC_LISTA = filas.length ? JSON.parse(filas[0].valor || "[]") : [];
  } catch (e) {
    DESC_LISTA = [];
    console.warn("No se pudieron cargar los descuentos.", e);
  }
}
async function cargarDescuentos() {
  if (DESC_LISTA === null) await traerDescuentos();
  if (DESC_LISTA && DESC_LISTA.length) aplicarDescuentos(DESC_LISTA);
}

// --------------------------------------------------------------------------
// PROMOS DEL CARRITO: descuentos que dependen de lo que lleva la persona
//   cond "cantidad": llevando N prendas → descuento en la N° unidad (modo "unidad")
//                    o en toda la compra (modo "todo")
//   cond "monto":    comprando desde $X → descuento en toda la compra
// (cond "directo" o sin cond = el descuento de siempre, que baja el precio de la prenda)
// --------------------------------------------------------------------------
let PROMOS_ACTIVAS = [];
const ORDINALES = ["", "primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "séptima", "octava", "novena", "décima"];
function esPromoCarrito(d) { return d && (d.cond === "cantidad" || d.cond === "monto"); }
function promoAlcanza(d, item) {
  return d.alcance === "todo" || (d.alcance === "tipo" && item.categoria === d.tipo) || (d.alcance === "prendas" && (d.ids || []).map(String).includes(String(item.id)));
}
function textoPromo(d, conPct) {
  const pct = conPct ? ` del ${d.pct}%` : "";
  let t;
  if (d.cond === "monto") t = `Comprando desde ${formatearPesosPromo(d.min)}, descuento${pct} en toda la compra`;
  else if (Number(d.n) <= 1) t = `Descuento${pct} en cada prenda`;
  else if (d.modo === "todo") t = `Llevando ${d.n} prendas, descuento${pct} en toda la compra`;
  else t = `Llevando ${d.n} prendas, descuento${pct} en la ${ORDINALES[d.n] || d.n + "°"} unidad`;
  if (d.alcance === "tipo") { const c = (typeof CATEGORIAS !== "undefined" ? CATEGORIAS : []).find((x) => x.id === d.tipo); t += ` (en ${c ? c.labelPlural || c.label : d.tipo})`; }
  else if (d.alcance === "prendas") t += " (en prendas seleccionadas)";
  return t;
}
function formatearPesosPromo(n) { return "$" + Number(n || 0).toLocaleString("es-AR"); }
// Devuelve la promo que más le conviene a la persona con lo que tiene en el carrito
function calcularPromoCarrito(items) {
  let mejor = null;
  PROMOS_ACTIVAS.forEach((d) => {
    const elegibles = (items || []).filter((it) => promoAlcanza(d, it));
    if (!elegibles.length) return;
    let conDesc = [];
    if (d.cond === "monto") {
      const total = elegibles.reduce((t, it) => t + it.precio, 0);
      if (total >= Number(d.min || 0)) conDesc = elegibles;
    } else {
      const n = Math.max(1, Number(d.n) || 1);
      if (d.modo === "todo" || n === 1) { if (elegibles.length >= n) conDesc = elegibles; }
      else {
        const k = Math.floor(elegibles.length / n); // cada N prendas, la más barata va con descuento
        conDesc = [...elegibles].sort((a, b) => a.precio - b.precio).slice(0, k);
      }
    }
    const ahorro = conDesc.reduce((t, it) => t + Math.round(it.precio * d.pct / 100), 0);
    if (ahorro > 0 && (!mejor || ahorro > mejor.ahorro)) mejor = { d, ahorro, texto: textoPromo(d, true), ids: conDesc.map((it) => it.id) };
  });
  return mejor;
}
// Lo que falta para activar una promo (para avisar en el carrito)
function proximaPromo(items) {
  for (const d of PROMOS_ACTIVAS) {
    const elegibles = (items || []).filter((it) => promoAlcanza(d, it));
    if (d.cond === "monto") { const total = elegibles.reduce((t, it) => t + it.precio, 0); if (total < d.min) return `Sumando ${formatearPesosPromo(d.min - total)} más tenés ${d.pct}% de descuento en toda la compra.`; }
    else if (Number(d.n) > 1 && elegibles.length > 0 && elegibles.length < d.n) { const f = d.n - elegibles.length; return `Sumá ${f} ${f === 1 ? "prenda" : "prendas"} más y tenés ${d.pct}% de descuento${d.modo === "todo" ? " en toda la compra" : ` en la ${ORDINALES[d.n] || d.n + "°"} unidad`}.`; }
  }
  return "";
}

function aplicarDescuentos(lista) {
  const ahora = Date.now();
  const vigente = (d) => d && d.pct > 0 &&
    ahora >= new Date(d.desde + "T00:00:00-03:00").getTime() &&
    ahora <= new Date(d.hasta + "T23:59:59-03:00").getTime();
  PROMOS_ACTIVAS = (lista || []).filter((d) => esPromoCarrito(d) && vigente(d));
  const activos = (lista || []).filter((d) =>
    d && !esPromoCarrito(d) && d.pct > 0 &&
    ahora >= new Date(d.desde + "T00:00:00-03:00").getTime() &&
    ahora <= new Date(d.hasta + "T23:59:59-03:00").getTime());
  if (!activos.length) return;
  PRODUCTOS.forEach((p) => {
    let mejor = null;
    activos.forEach((d) => {
      const toca = d.alcance === "todo" || (d.alcance === "tipo" && p.categoria === d.tipo) || (d.alcance === "prendas" && (d.ids || []).includes(p.id));
      if (toca && (!mejor || d.pct > mejor.pct)) mejor = d;
    });
    if (!mejor) return;
    p.precioOriginal = p.precio;
    p.descuento = mejor.pct;
    p.descuentoHasta = mejor.hasta;
    p.precio = Math.round(p.precio * (1 - mejor.pct / 100));
  });
}
