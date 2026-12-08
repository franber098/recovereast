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
    for (let intento = 1; intento <= 2 && !filas; intento++) {
      try {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const corte = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
        const r = await fetch(`${SUPABASE_URL}/rest/v1/prendas?select=*&order=created_at.desc`, {
          headers: { apikey: SUPABASE_ANON_KEY },
          signal: ctrl ? ctrl.signal : undefined,
        });
        if (corte) clearTimeout(corte);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        filas = await r.json();
        // Solo se guarda si las fotos ya son links (si todavía hay fotos viejas pesadas, no entra en memoria)
        try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), filas })); } catch (e) {}
      } catch (e) {
        console.warn(`No se pudo cargar el catálogo (intento ${intento}).`, e);
      }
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
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const corte = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    const r = await fetch(`${SUPABASE_URL}/rest/v1/ajustes?clave=eq.descuentos&select=valor`, {
      headers: { apikey: SUPABASE_ANON_KEY }, signal: ctrl ? ctrl.signal : undefined,
    });
    if (corte) clearTimeout(corte);
    if (!r.ok) { DESC_LISTA = []; return; }
    const filas = await r.json();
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

function aplicarDescuentos(lista) {
  const ahora = Date.now();
  const activos = (lista || []).filter((d) =>
    d && d.pct > 0 &&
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
