// ==========================================================================
// RECOVER EAST · PANEL DE LA TIENDA (ADMINCATALOGO)
// ==========================================================================
// Cargar prendas, editar TODOS sus datos, cargar medidas, sumar/borrar tipos
// de prenda (con DESHACER), marcar como vendidas (quedan 48 h en "Ropa
// archivada" y en la tienda con el sello VENDIDA) y borrar del todo.
// Habla con Supabase por su API REST: no necesita librerías.
// ==========================================================================

const TALLES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const CATS_BASE = (typeof CATEGORIAS !== "undefined" ? CATEGORIAS : [
  { id: "remeras", label: "Remeras" }, { id: "buzos", label: "Buzos y camperas" },
  { id: "shorts", label: "Shorts" }, { id: "zapatillas", label: "Zapatillas" },
]).map((c) => ({ id: c.id, label: c.label }));

// Medidas que se proponen solas según el tipo de prenda (se pueden borrar o cambiar)
const MEDIDAS_SUGERIDAS = {
  remeras: ["Ancho (axila a axila)", "Largo"],
  buzos: ["Ancho (axila a axila)", "Largo", "Manga"],
  shorts: ["Cintura", "Largo"],
  zapatillas: ["Largo de plantilla"],
};
const NOMBRES_MEDIDA = ["Ancho (axila a axila)", "Largo", "Manga", "Hombros", "Cintura", "Cadera", "Tiro", "Largo de pierna", "Largo de plantilla", "Circunferencia"];

const capitalizar = (t) => t.trim().replace(/\s+/g, " ").replace(/^./, (l) => l.toUpperCase());
const ars = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let prendas = [];
let clave = "";
let TIPOS = [...CATS_BASE];   // lista de tipos de prenda del panel
let tiposEnBase = false;      // true si la base ya guarda la lista de tipos

// Todas las acciones van a funciones de la base que revisan la contraseña (ROSSIPA).
// Pedidos que solo LEEN: si la conexión se traba, se larga otro igual y gana el primero que responda.
const RPC_LECTURA = new Set(["admin_check", "admin_listar", "admin_tipos", "admin_descuentos", "admin_permiso_subida"]);
function rpcUnaVez(funcion, cuerpo, limite) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const corte = setTimeout(() => ctrl && ctrl.abort(), limite);
  return fetch(`${SUPABASE_URL}/rest/v1/rpc/${funcion}`, {
    method: "POST", cache: "no-store",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: cuerpo, signal: ctrl ? ctrl.signal : undefined,
  }).then(async (r) => ({ ok: r.ok, texto: await r.text() })).finally(() => clearTimeout(corte));
}
async function rpc(funcion, datos = {}) {
  const cuerpo = JSON.stringify({ p_clave: clave, ...datos });
  let res;
  try {
    if (RPC_LECTURA.has(funcion)) {
      res = await new Promise((resolve, reject) => {
        let fallos = 0, listo = false; const timers = [];
        const uno = () => { if (listo) return; rpcUnaVez(funcion, cuerpo, 25000)
          .then((x) => { if (!listo) { listo = true; timers.forEach(clearTimeout); resolve(x); } })
          .catch((e) => { if (++fallos >= 3 && !listo) { listo = true; reject(e); } }); };
        uno(); timers.push(setTimeout(uno, 2500), setTimeout(uno, 6000));
      });
    } else {
      res = await rpcUnaVez(funcion, cuerpo, 45000);
    }
  } catch (e) {
    throw new Error(RPC_LECTURA.has(funcion)
      ? "La conexión está lenta. Probá de nuevo en un ratito."
      : "La conexión se cortó. Revisá la lista antes de volver a intentar (puede que sí se haya guardado).");
  }
  if (!res.ok) {
    if (res.texto.includes("contraseña incorrecta")) { salir(); throw new Error("Contraseña incorrecta"); }
    throw new Error("No se pudo conectar con la base");
  }
  return res.texto ? JSON.parse(res.texto) : null;
}

// ---------------------------------------------------------------- vistas
function mostrar(vista) {
  ["vistaLogin", "vistaSinConfig", "vistaPanel"].forEach((v) => ($(v).hidden = v !== vista));
}
// Aviso abajo. Si se le pasa una función "deshacer", aparece el botón DESHACER.
function toast(t, deshacer) {
  const el = $("toast"); $("toastTxt").textContent = t; el.classList.add("ver");
  const b = $("toastDeshacer");
  b.hidden = !deshacer;
  b.onclick = deshacer ? async () => { b.hidden = true; el.classList.remove("ver"); await deshacer(); } : null;
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("ver"), deshacer ? 8000 : 3000);
}
function salir() {
  clave = ""; try { localStorage.removeItem("recover_clave"); } catch (e) {}
  mostrar("vistaLogin"); $("loginPass").value = "";
}

// ---------------------------------------------------------------- alert de confirmación
function confirmar({ titulo, texto, ok, tipo, foto, soloOk }) {
  return new Promise((resolve) => {
    $("modalTitulo").textContent = titulo;
    $("modalTexto").textContent = texto;
    const img = document.querySelector(".modal-foto");
    img.hidden = !foto; if (foto) img.src = foto;
    const bOk = $("modalOk");
    bOk.textContent = ok;
    bOk.className = "btn " + (tipo === "rojo" ? "btn-rojo" : tipo === "verde" ? "btn-verde" : "btn-negro");
    $("modalCancelar").hidden = Boolean(soloOk);
    $("modal").hidden = false; bOk.focus();
    const cerrar = (v) => { $("modal").hidden = true; bOk.onclick = $("modalCancelar").onclick = null; document.removeEventListener("keydown", tecla); resolve(v); };
    const tecla = (e) => { if (e.key === "Escape") cerrar(false); };
    bOk.onclick = () => cerrar(true);
    $("modalCancelar").onclick = () => cerrar(false);
    document.addEventListener("keydown", tecla);
  });
}

// ---------------------------------------------------------------- fotos (se achican antes de subir)
function achicarImagen(archivo, maxLado = 1400) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxLado / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo procesar la foto"))), "image/webp", 0.72);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error("Ese archivo no es una imagen válida"));
    img.src = URL.createObjectURL(archivo);
  });
}
// Las fotos se guardan como archivos en Supabase Storage (carpeta "fotos") y la prenda guarda solo el link.
// Así la tienda baja liviana y las fotos se cargan de a una, desde una red rápida.
let permisoSubida = null; // { token, hasta }
async function pedirPermisoSubida() {
  if (permisoSubida && permisoSubida.hasta > Date.now()) return permisoSubida.token;
  const token = await rpc("admin_permiso_subida");
  permisoSubida = { token, hasta: Date.now() + 2.5 * 3600000 };
  return token;
}
async function subirBlob(blob) {
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/jpeg" ? "jpg" : "webp";
  for (let intento = 1; intento <= 3; intento++) {
    const nombre = `${(await pedirPermisoSubida())}/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${ext}`;
    try {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const corte = setTimeout(() => ctrl && ctrl.abort(), 40000);
      const r = await fetch(`${SUPABASE_URL}/storage/v1/object/fotos/${nombre}`, {
        method: "POST", signal: ctrl ? ctrl.signal : undefined,
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": blob.type || "image/webp", "cache-control": "31536000", "x-upsert": "false" },
        body: blob,
      }).finally(() => clearTimeout(corte));
      if (r.ok) return `${SUPABASE_URL}/storage/v1/object/public/fotos/${nombre}`;
      if (r.status === 400 || r.status === 403) { permisoSubida = null; if (intento === 1) { await pedirPermisoSubida(); continue; } }
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (intento === 3) throw new Error("No se pudo subir una foto (revisá la conexión y probá de nuevo)");
      await new Promise((ok) => setTimeout(ok, 1200 * intento));
    }
  }
}
async function subirFoto(archivo) {
  let blob;
  try { blob = await achicarImagen(archivo, 1000); }
  catch (e) {
    // Algunos navegadores con anti-rastreo estricto (Firefox, Brave) no dejan achicar la foto: se usa la original
    if (archivo.size > 3 * 1024 * 1024) throw new Error("La foto es muy pesada. Probá con una más chica o sacale una captura.");
    blob = archivo;
  }
  return subirBlob(blob);
}

// Prendas cargadas antes: sus fotos estaban guardadas dentro de la base (pesadas y lentas).
// Al entrar al panel se pasan solas a archivos, una por una, sin que haya que hacer nada.
let migrando = false;
async function migrarFotosViejas() {
  if (migrando) return;
  const viejas = (prendas || []).filter((p) => (p.fotos || []).some((f) => typeof f === "string" && f.startsWith("data:")));
  if (!viejas.length) return;
  migrando = true;
  let hechas = 0;
  try {
    for (const p of viejas) {
      toast(`Optimizando fotos para que la tienda cargue rápido… ${hechas + 1}/${viejas.length}`);
      const fotos = [];
      for (const f of p.fotos || []) {
        if (typeof f === "string" && f.startsWith("data:")) fotos.push(await subirBlob(await (await fetch(f)).blob()));
        else fotos.push(f);
      }
      const datos = {
        marca: p.marca || "", modelo: p.modelo || "", categoria: p.categoria, talle: p.talle || "", precio: p.precio,
        estado: p.estado || "", detalle: p.detalle || "", medidas: Array.isArray(p.medidas) ? p.medidas : [], fotos,
      };
      await rpc("admin_editar", { p_id: p.id, p: datos });
      p.fotos = fotos; hechas++;
    }
    toast(`¡Listo! ${hechas} prendas optimizadas 🤙`);
    await cargar();
  } catch (e) {
    toast(`Se optimizaron ${hechas} de ${viejas.length}. El resto se completa la próxima vez que entres.`);
  } finally { migrando = false; }
}

// ---------------------------------------------------------------- tipos de prenda (sumar / borrar / deshacer)
const etiquetaTipo = (id) => (TIPOS.find((c) => c.id === id) || CATS_BASE.find((c) => c.id === id) || {}).label || id;

function sumarTiposEnUso() {
  // Un tipo que tiene prendas cargadas nunca desaparece de la lista
  [...new Set(prendas.map((p) => p.categoria))].forEach((c) => {
    if (c && !TIPOS.some((t) => t.id === c)) TIPOS.push({ id: c, label: etiquetaTipo(c) });
  });
}
async function cargarTipos() {
  try {
    const guardados = await rpc("admin_tipos");
    tiposEnBase = true;
    if (Array.isArray(guardados) && guardados.length) TIPOS = guardados.filter((t) => t && t.id);
    else TIPOS = [...CATS_BASE];
  } catch (e) {
    if (e.message === "Contraseña incorrecta") throw e;
    tiposEnBase = false; // la base todavía no tiene la actualización 2: se arma la lista como antes
    TIPOS = [...CATS_BASE];
  }
  sumarTiposEnUso();
  pintarChipsCategoria();
}
async function guardarTipos() {
  if (!tiposEnBase) return;
  await rpc("admin_tipos_guardar", { p_tipos: TIPOS });
}

async function sumarTipo(nombre) {
  const label = capitalizar(nombre || "");
  if (!label) { toast("Escribí el nombre del tipo nuevo"); $("catOtra").focus(); return null; }
  const existe = TIPOS.find((t) => t.label.toLowerCase() === label.toLowerCase() || t.id.toLowerCase() === label.toLowerCase());
  if (existe) { elegirTipo(existe.id); toast(`«${existe.label}» ya estaba en la lista`); return existe.id; }
  if (!(await confirmar({ titulo: "¿Sumar este tipo de prenda?", texto: `«${label}» se agrega a la lista de tipos. Aparece en la tienda cuando cargues la primera prenda de este tipo.`, ok: "AGREGAR", tipo: "verde" }))) return null;
  TIPOS.push({ id: label, label });
  try { await guardarTipos(); } catch (e) { toast("Error: " + e.message); }
  $("catOtra").value = ""; $("tipoNuevo").hidden = true;
  elegirTipo(label);
  toast(`Tipo «${label}» agregado`, async () => {
    TIPOS = TIPOS.filter((t) => t.id !== label);
    if (elegido.categoria === label) elegido.categoria = TIPOS[0] ? TIPOS[0].id : "remeras";
    await guardarTipos().catch(() => {}); pintarChipsCategoria(); toast(`Se sacó «${label}»`);
  });
  return label;
}

async function borrarTipo(id) {
  const tipo = TIPOS.find((t) => t.id === id); if (!tipo) return;
  const usan = prendas.filter((p) => p.categoria === id).length;
  if (usan) {
    await confirmar({ titulo: "Este tipo está en uso", texto: `Hay ${usan} ${usan === 1 ? "prenda cargada" : "prendas cargadas"} como «${tipo.label}». Para borrar el tipo, primero cambiales el tipo con EDITAR (o borralas).`, ok: "ENTENDIDO", tipo: "negro", soloOk: true });
    return;
  }
  if (TIPOS.length <= 1) { toast("Tiene que quedar al menos un tipo de prenda"); return; }
  if (!(await confirmar({ titulo: "¿Borrar este tipo de prenda?", texto: `«${tipo.label}» deja de aparecer en la lista. Si te equivocaste, después tocá DESHACER.`, ok: "BORRAR", tipo: "rojo" }))) return;
  const pos = TIPOS.indexOf(tipo);
  TIPOS.splice(pos, 1);
  if (elegido.categoria === id) elegido.categoria = TIPOS[0].id;
  try { await guardarTipos(); } catch (e) { toast("Error: " + e.message); }
  pintarChipsCategoria();
  toast(`Se borró «${tipo.label}»`, async () => {
    TIPOS.splice(Math.min(pos, TIPOS.length), 0, tipo);
    await guardarTipos().catch(() => {}); pintarChipsCategoria(); toast(`«${tipo.label}» volvió a la lista`);
  });
}

// ---------------------------------------------------------------- formulario
const elegido = { categoria: "remeras", talle: "" };
const archivos = { frente: null, espalda: null };
let editando = null;          // prenda que se está editando (null = cargando una nueva)
let espaldaQuitada = false;   // al editar: si sacó la foto de espalda que ya tenía
let extras = [];              // más fotos: { archivo, ver } (nuevas) o { src, ver } (ya guardadas)

function pintarChipsCategoria() {
  if (elegido.categoria !== "OTRA" && !TIPOS.some((c) => c.id === elegido.categoria)) elegido.categoria = TIPOS[0] ? TIPOS[0].id : "remeras";
  const sel = elegido.categoria;
  $("chipsCategoria").innerHTML = TIPOS.map((c) => `<span class="chip-tipo"><button type="button" class="chip" data-cat="${esc(c.id)}" aria-pressed="${c.id === sel}">${esc(c.label)}</button><button type="button" class="chip-borrar" data-borrar-cat="${esc(c.id)}" title="Borrar el tipo ${esc(c.label)}" aria-label="Borrar el tipo ${esc(c.label)}">✕</button></span>`).join("")
    + `<button type="button" class="chip chip-mas" data-cat="OTRA" aria-pressed="${sel === "OTRA"}">+ Otra</button>`;
  $("tipoNuevo").hidden = sel !== "OTRA";
}
function elegirTipo(id) {
  elegido.categoria = id;
  pintarChipsCategoria();
  if (id === "OTRA") { $("catOtra").focus(); return; }
  if (!editando && medidasVacias()) ponerMedidasSugeridas(id);
}

function pintarChipsTalle() {
  $("chipsTalle").innerHTML = [...TALLES, "OTRO"].map((t) => `<button type="button" class="chip" data-talle="${t}" aria-pressed="${elegido.talle === t}">${t === "OTRO" ? "Otro…" : t}</button>`).join("");
  $("talleOtro").hidden = elegido.talle !== "OTRO";
}

function armarChips() {
  pintarChipsCategoria();
  pintarChipsTalle();
  $("chipsCategoria").onclick = (e) => {
    const borrar = e.target.closest("[data-borrar-cat]");
    if (borrar) { borrarTipo(borrar.dataset.borrarCat); return; }
    const b = e.target.closest("[data-cat]"); if (!b) return;
    elegirTipo(b.dataset.cat);
  };
  $("chipsTalle").onclick = (e) => {
    const b = e.target.closest("[data-talle]"); if (!b) return;
    elegido.talle = b.dataset.talle;
    pintarChipsTalle();
    if (elegido.talle === "OTRO") $("talleOtro").focus();
  };
  $("btnSumarTipo").onclick = () => sumarTipo($("catOtra").value);
  $("catOtra").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sumarTipo($("catOtra").value); } });
}

// ---------------------------------------------------------------- medidas
function filaMedida(n = "", v = "") {
  const fila = document.createElement("div");
  fila.className = "medida-fila";
  fila.innerHTML = `<input class="medida-n" list="listaNombresMedida" placeholder="Qué medida (ej: Largo)" value="${esc(n)}" aria-label="Nombre de la medida">
    <div class="medida-cm"><input class="medida-v" inputmode="decimal" placeholder="54" value="${esc(v)}" aria-label="Centímetros"></div>
    <button type="button" class="medida-borrar" title="Borrar esta medida" aria-label="Borrar esta medida">✕</button>`;
  $("medidasLista").appendChild(fila);
  return fila;
}
function ponerMedidas(lista) {
  $("medidasLista").innerHTML = "";
  lista.forEach((m) => filaMedida(m.n, m.v));
}
function ponerMedidasSugeridas(cat) {
  ponerMedidas((MEDIDAS_SUGERIDAS[cat] || ["Ancho", "Largo"]).map((n) => ({ n, v: "" })));
}
const medidasVacias = () => [...$("medidasLista").querySelectorAll(".medida-v")].every((i) => !i.value.trim());
function leerMedidas() {
  return [...$("medidasLista").querySelectorAll(".medida-fila")].map((f) => ({
    n: capitalizar(f.querySelector(".medida-n").value || ""),
    v: f.querySelector(".medida-v").value.trim().replace(/\s*cm$/i, ""),
  })).filter((m) => m.n && m.v);
}
function prepararMedidas() {
  const dl = document.createElement("datalist"); dl.id = "listaNombresMedida";
  dl.innerHTML = NOMBRES_MEDIDA.map((n) => `<option value="${esc(n)}">`).join("");
  document.body.appendChild(dl);
  $("btnSumarMedida").onclick = () => filaMedida().querySelector(".medida-n").focus();
  $("medidasLista").addEventListener("click", async (e) => {
    const b = e.target.closest(".medida-borrar"); if (!b) return;
    const fila = b.closest(".medida-fila");
    const n = fila.querySelector(".medida-n").value, v = fila.querySelector(".medida-v").value;
    const siguiente = fila.nextSibling;
    fila.remove();
    if (n || v) toast(`Se borró la medida${n ? " «" + n + "»" : ""}`, () => {
      const nueva = filaMedida(n, v);
      if (siguiente && siguiente.parentNode) $("medidasLista").insertBefore(nueva, siguiente);
    });
  });
  ponerMedidasSugeridas(elegido.categoria);
}

// ---------------------------------------------------------------- fotos del formulario
function verFoto(idZona, src) {
  const zona = $(idZona); const prev = zona.querySelector("img");
  if (src) { prev.src = src; prev.hidden = false; zona.classList.add("tiene"); }
  else { prev.removeAttribute("src"); prev.hidden = true; zona.classList.remove("tiene"); }
  if (idZona === "dropEspalda") $("quitarEspalda").hidden = !src;
}
function prepararDrop(idZona, cual) {
  const zona = $(idZona); const input = zona.querySelector("input");
  const usar = (f) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast("Usá una foto JPG, PNG o WEBP"); return; }
    archivos[cual] = f; verFoto(idZona, URL.createObjectURL(f));
  };
  input.onchange = () => { usar(input.files[0]); input.value = ""; };
  zona.ondragover = (e) => { e.preventDefault(); zona.classList.add("over"); };
  zona.ondragleave = () => zona.classList.remove("over");
  zona.ondrop = (e) => { e.preventDefault(); zona.classList.remove("over"); usar(e.dataTransfer.files[0]); };
}

// ---------------------------------------------------------------- más fotos (además de frente y espalda)
function pintarExtras() {
  const g = $("extraGrilla"); if (!g) return;
  g.innerHTML = extras.map((x, i) => `<div class="extra-item"><img src="${esc(x.ver)}" alt="Foto ${i + 3}"><button type="button" class="quitar-foto" data-quitar-extra="${i}" title="Quitar esta foto">✕</button></div>`).join("")
    + `<label class="extra-sumar" id="extraSumar"><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden><span><b>+</b>SUMAR FOTOS</span></label>`;
  g.querySelectorAll("[data-quitar-extra]").forEach((b) => b.onclick = (e) => { e.preventDefault(); extras.splice(Number(b.dataset.quitarExtra), 1); pintarExtras(); });
  const zona = $("extraSumar"); if (!zona) return;
  const input = zona.querySelector("input");
  const usar = (lista) => {
    const fotosOk = Array.from(lista || []).filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (lista && lista.length && !fotosOk.length) { toast("Usá fotos JPG, PNG o WEBP"); return; }
    fotosOk.forEach((f) => extras.push({ archivo: f, ver: URL.createObjectURL(f) }));
    pintarExtras();
  };
  input.onchange = () => { usar(input.files); input.value = ""; };
  zona.ondragover = (e) => { e.preventDefault(); zona.classList.add("over"); };
  zona.ondragleave = () => zona.classList.remove("over");
  zona.ondrop = (e) => { e.preventDefault(); zona.classList.remove("over"); usar(e.dataTransfer.files); };
}

function limpiarForm() {
  $("formPrenda").reset();
  verFoto("dropFrente", ""); verFoto("dropEspalda", "");
  archivos.frente = archivos.espalda = null; espaldaQuitada = false;
  extras = []; pintarExtras();
  elegido.talle = ""; pintarChipsTalle();
  $("formError").textContent = "";
  if (elegido.categoria === "OTRA") elegido.categoria = TIPOS[0] ? TIPOS[0].id : "remeras";
  pintarChipsCategoria();
  ponerMedidasSugeridas(elegido.categoria);
}
const numero = (v) => { const n = parseInt(String(v).replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : null; };

// ---------------------------------------------------------------- editar una prenda ya cargada
function empezarEdicion(p) {
  limpiarForm();
  editando = p;
  $("formTitulo").textContent = "Editar prenda";
  $("avisoEditar").hidden = false;
  $("bloqueForm").classList.add("editando");
  $("btnEnviar").textContent = "GUARDAR CAMBIOS";
  $("btnCancelarEdicion").hidden = false;

  $("marca").value = p.marca || "";
  $("modelo").value = p.modelo || "";
  if (p.categoria && !TIPOS.some((t) => t.id === p.categoria)) TIPOS.push({ id: p.categoria, label: p.categoria });
  elegido.categoria = p.categoria || (TIPOS[0] && TIPOS[0].id);
  pintarChipsCategoria();
  if (TALLES.includes(p.talle)) elegido.talle = p.talle;
  else { elegido.talle = "OTRO"; $("talleOtro").value = p.talle || ""; }
  pintarChipsTalle();
  $("precio").value = p.precio ? Number(p.precio).toLocaleString("es-AR") : "";
  $("estado").value = p.estado || "";
  $("detalle").value = p.detalle || "";
  if (p.estado || p.detalle) document.querySelector("details.extra").open = true;

  let medidas = Array.isArray(p.medidas) ? p.medidas : [];
  if (!medidas.length) medidas = [p.ancho && { n: "Ancho (axila a axila)", v: String(p.ancho) }, p.largo && { n: "Largo", v: String(p.largo) }].filter(Boolean);
  ponerMedidas(medidas);
  if (!medidas.length) filaMedida();

  const fotos = p.fotos || [];
  verFoto("dropFrente", rutaFoto(fotos[0]));
  verFoto("dropEspalda", rutaFoto(fotos[1]));
  extras = fotos.slice(2).map((src) => ({ src, ver: rutaFoto(src) }));
  pintarExtras();
  $("bloqueForm").scrollIntoView({ behavior: "smooth", block: "start" });
}
function terminarEdicion() {
  editando = null;
  $("formTitulo").textContent = "Cargar prenda nueva";
  $("avisoEditar").hidden = true;
  $("bloqueForm").classList.remove("editando");
  $("btnEnviar").textContent = "AGREGAR PRENDA";
  $("btnCancelarEdicion").hidden = true;
  limpiarForm();
}

// ---------------------------------------------------------------- guardar (nueva o editada)
async function enviarPrenda(e) {
  e.preventDefault();
  const marca = $("marca").value.trim();
  const talle = elegido.talle === "OTRO" ? $("talleOtro").value.trim() : elegido.talle;
  const precio = numero($("precio").value);
  let categoria = elegido.categoria;
  if (categoria === "OTRA") {
    if (!$("catOtra").value.trim()) categoria = "";
    else { categoria = await sumarTipo($("catOtra").value); if (!categoria) return; }
  }
  const fotosAntes = editando ? (editando.fotos || []) : [];
  const faltan = [];
  if (!categoria) faltan.push("el tipo de prenda");
  if (!archivos.frente && !fotosAntes[0]) faltan.push("la foto de frente");
  if (!marca) faltan.push("la marca");
  if (!talle) faltan.push("el talle");
  if (!precio) faltan.push("el precio");
  if (faltan.length) { $("formError").textContent = "Falta " + faltan.join(", ") + "."; return; }
  $("formError").textContent = "";

  const medidas = leerMedidas();
  const nombre = [marca, $("modelo").value.trim()].filter(Boolean).join(" · ");
  const textoMedidas = medidas.length ? " · " + medidas.map((m) => `${m.n} ${m.v} cm`).join(", ") : "";
  const ok = await confirmar(editando ? {
    titulo: "¿Guardar los cambios?",
    texto: `${nombre} · ${etiquetaTipo(categoria)} · Talle ${talle} · ${ars.format(precio)}${textoMedidas}. La tienda se actualiza al toque.`,
    ok: "GUARDAR", tipo: "verde", foto: archivos.frente ? URL.createObjectURL(archivos.frente) : rutaFoto(fotosAntes[0]),
  } : {
    titulo: "¿Agregar esta prenda?",
    texto: `${nombre} · Talle ${talle} · ${ars.format(precio)}${textoMedidas}. Va a aparecer en la tienda apenas la agregues.`,
    ok: "AGREGAR", tipo: "verde", foto: URL.createObjectURL(archivos.frente),
  });
  if (!ok) return;

  const boton = $("btnEnviar");
  const textoBoton = boton.textContent;
  boton.disabled = true; boton.textContent = editando ? "GUARDANDO…" : "SUBIENDO…";
  try {
    const fotos = [archivos.frente ? await subirFoto(archivos.frente) : fotosAntes[0]];
    if (archivos.espalda) fotos.push(await subirFoto(archivos.espalda));
    else if (fotosAntes[1] && !espaldaQuitada) fotos.push(fotosAntes[1]);
    for (const x of extras) fotos.push(x.archivo ? await subirFoto(x.archivo) : x.src);
    const datos = {
      marca, modelo: $("modelo").value.trim(), categoria, talle, precio,
      estado: $("estado").value.trim(), detalle: $("detalle").value.trim(), medidas, fotos,
    };
    if (editando) {
      try { await rpc("admin_editar", { p_id: editando.id, p: datos }); }
      catch (err) { throw new Error(err.message === "No se pudo conectar con la base" ? "falta correr la actualización 2 de la base (ver GUIA_PANEL_ADMIN.md)" : err.message); }
      terminarEdicion(); toast("¡Cambios guardados! 🤙");
    } else {
      await rpc("admin_agregar", { p: datos });
      limpiarForm(); toast("¡Prenda agregada! 🤙");
    }
    await cargar();
  } catch (err) {
    $("formError").textContent = "No se pudo guardar: " + err.message;
  } finally {
    boton.disabled = false; boton.textContent = editando ? "GUARDAR CAMBIOS" : (textoBoton === "GUARDAR CAMBIOS" ? "AGREGAR PRENDA" : textoBoton);
  }
}

// ---------------------------------------------------------------- catálogo y archivadas
// Las fotos de la web (img/...) están una carpeta más arriba que el panel
const rutaFoto = (f) => (!f ? "" : /^(https?:|data:|blob:)/.test(f) ? f : "../" + f);
const nombreDe = (p) => [p.marca, p.modelo].filter(Boolean).join(" · ");
const medidasDe = (p) => {
  const m = Array.isArray(p.medidas) && p.medidas.length ? p.medidas
    : [p.ancho && { n: "Ancho", v: p.ancho }, p.largo && { n: "Largo", v: p.largo }].filter(Boolean);
  return m.map((x) => `${x.n} ${x.v}`).join(" · ");
};

async function cargar() {
  prendas = await rpc("admin_listar"); // la base ya borra sola lo vendido hace más de 48 h
  sumarTiposEnUso(); pintarChipsCategoria();
  $("listaMarcas").innerHTML = [...new Set(prendas.map((p) => p.marca))].sort().map((m) => `<option value="${esc(m)}">`).join("");
  pintar();
  if ($("descPrendas")) pintarDescForm();
}

function tarjeta(p, archivada) {
  const foto = rutaFoto((p.fotos || [])[0]);
  const medidas = medidasDe(p);
  if (archivada) {
    const resta = Math.max(0, new Date(p.vendida_at).getTime() + HORAS_VENDIDA * 3600000 - Date.now());
    const h = Math.floor(resta / 3600000), m = Math.floor((resta % 3600000) / 60000);
    return `<article class="item archivada" data-id="${p.id}">
      <div class="item-foto"><img src="${esc(foto)}" alt="" loading="lazy"></div>
      <div class="item-info">
        <span class="reloj">Se borra en ${h} h ${m} min</span>
        <span class="item-nombre">${esc(nombreDe(p))}</span>
        <span class="item-meta">TALLE ${esc(p.talle)} · ${ars.format(p.precio)}</span>
        <div class="item-acts">
          <button class="btn btn-verde" data-accion="restaurar">VOLVER A LA VENTA</button>
          <button class="btn btn-rojo" data-accion="eliminar">ELIMINAR YA</button>
        </div>
      </div></article>`;
  }
  return `<article class="item" data-id="${p.id}">
    <div class="item-foto"><img src="${esc(foto)}" alt="" loading="lazy"></div>
    <div class="item-info">
      <span class="item-nombre">${esc(nombreDe(p))}</span>
      <span class="item-meta">${esc(etiquetaTipo(p.categoria)).toUpperCase()} · TALLE ${esc(p.talle)}</span>
      ${(() => { const d = descuentoActivo(p); return d ? `<span class="item-desc"><span class="badge-pct">-${d.pct}%</span> <span class="tachado">${ars.format(p.precio)}</span><b class="precio-nuevo">${ars.format(precioConDesc(p.precio, d.pct))}</b> · hasta ${fechaLinda(d.hasta)}</span>` : ""; })()}
      ${medidas ? `<span class="item-medidas">📏 ${esc(medidas)} cm</span>` : `<span class="item-medidas muted">Sin medidas cargadas</span>`}
      <div class="item-precio-fila">
        <label class="item-precio"><span>$</span><input value="${p.precio}" inputmode="numeric" aria-label="Precio de ${esc(nombreDe(p))}" data-precio></label>
        <button class="btn btn-borde btn-mini" data-accion="precio">GUARDAR</button>
      </div>
      <div class="item-acts">
        <button class="btn btn-negro" data-accion="editar">✎ EDITAR</button>
        <button class="btn btn-rojo" data-accion="vender">VENDIDA</button>
      </div>
    </div></article>`;
}

function pintar() {
  const q = $("buscar").value.trim().toLowerCase();
  const enVenta = prendas.filter((p) => !p.vendida_at).filter((p) => !q || `${nombreDe(p)} ${p.talle} ${etiquetaTipo(p.categoria)}`.toLowerCase().includes(q));
  const archivo = prendas.filter((p) => p.vendida_at);
  $("cuentaCatalogo").textContent = prendas.filter((p) => !p.vendida_at).length;
  $("cuentaArchivo").textContent = archivo.length;
  $("grillaCatalogo").innerHTML = enVenta.length ? enVenta.map((p) => tarjeta(p, false)).join("") : `<p class="vacio">${q ? "No hay prendas que coincidan." : "Todavía no cargaste prendas."}</p>`;
  $("grillaArchivo").innerHTML = archivo.length ? archivo.map((p) => tarjeta(p, true)).join("") : `<p class="vacio">No hay ropa archivada.</p>`;
}

async function accion(e) {
  const b = e.target.closest("[data-accion]"); if (!b) return;
  const id = b.closest("[data-id]").dataset.id;
  const p = prendas.find((x) => x.id === id); if (!p) return;
  const foto = rutaFoto((p.fotos || [])[0]);
  if (b.dataset.accion === "editar") { empezarEdicion(p); return; }
  try {
    if (b.dataset.accion === "precio") {
      const nuevo = numero(b.closest(".item").querySelector("[data-precio]").value);
      if (!nuevo) { toast("Escribí un precio válido"); return; }
      if (nuevo === p.precio) { toast("El precio no cambió"); return; }
      if (!(await confirmar({ titulo: "¿Cambiar el precio?", texto: `${nombreDe(p)}: de ${ars.format(p.precio)} a ${ars.format(nuevo)}.`, ok: "GUARDAR", tipo: "verde", foto }))) return;
      await rpc("admin_precio", { p_id: id, p_precio: nuevo });
      toast("Precio actualizado");
    }
    if (b.dataset.accion === "vender") {
      if (!(await confirmar({ titulo: "¿Marcar como vendida?", texto: `${nombreDe(p)} va a aparecer 48 h en la tienda con el sello «VENDIDA» y después se borra. Mientras tanto la podés recuperar desde «Ropa archivada».`, ok: "ELIMINAR", tipo: "rojo", foto }))) return;
      await rpc("admin_vendida", { p_id: id, p_vendida: true });
      if (editando && editando.id === id) terminarEdicion();
      toast("Movida a ropa archivada");
    }
    if (b.dataset.accion === "restaurar") {
      if (!(await confirmar({ titulo: "¿Volver a ponerla a la venta?", texto: `${nombreDe(p)} vuelve al catálogo y a la tienda como disponible.`, ok: "AGREGAR", tipo: "verde", foto }))) return;
      await rpc("admin_vendida", { p_id: id, p_vendida: false });
      toast("De nuevo a la venta 🤙");
    }
    if (b.dataset.accion === "eliminar") {
      if (!(await confirmar({ titulo: "¿Eliminar para siempre?", texto: `${nombreDe(p)} se borra de la tienda y del panel, con sus fotos. No se puede deshacer.`, ok: "ELIMINAR", tipo: "rojo", foto }))) return;
      await rpc("admin_eliminar", { p_id: id });
      toast("Prenda eliminada");
    }
    await cargar();
  } catch (err) { toast("Error: " + err.message); }
}

// ---------------------------------------------------------------- arranque
async function entrar() {
  await cargar();
  await cargarTipos();
  await cargarDescuentos();
  migrarFotosViejas();
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!SUPABASE_LISTO) { mostrar("vistaSinConfig"); return; }
  armarChips(); prepararMedidas(); prepararDescuentos();
  prepararDrop("dropFrente", "frente"); prepararDrop("dropEspalda", "espalda"); pintarExtras();
  $("quitarEspalda").onclick = (e) => {
    e.preventDefault(); e.stopPropagation(); // que no abra el selector de archivos
    archivos.espalda = null; espaldaQuitada = true; verFoto("dropEspalda", "");
    toast("Se sacó la foto de espalda");
  };
  $("formPrenda").addEventListener("submit", enviarPrenda);
  $("btnCancelarEdicion").onclick = () => { terminarEdicion(); toast("No se cambió nada"); };
  $("grillaCatalogo").addEventListener("click", accion);
  $("grillaArchivo").addEventListener("click", accion);
  $("buscar").addEventListener("input", pintar);
  $("btnSalir").onclick = salir;
  $("precio").addEventListener("input", (e) => { const n = numero(e.target.value); e.target.value = n ? n.toLocaleString("es-AR") : ""; });

  $("verPass").onclick = () => {
    const i = $("loginPass"); i.type = i.type === "password" ? "text" : "password";
    $("verPass").textContent = i.type === "password" ? "VER" : "OCULTAR";
  };

  $("formLogin").addEventListener("submit", async (e) => {
    e.preventDefault(); $("loginError").textContent = ""; $("btnLogin").disabled = true;
    clave = $("loginPass").value.trim().toUpperCase(); // da igual si la escribe en mayúscula o minúscula
    try {
      await entrar();
      try { localStorage.setItem("recover_clave", clave); } catch (err) {}
      mostrar("vistaPanel");
    } catch (err) {
      // Se puede volver a intentar todas las veces que haga falta: nunca se bloquea
      $("loginError").textContent = err.message === "Contraseña incorrecta" ? "Contraseña incorrecta. Probá de nuevo." : err.message;
      $("loginPass").focus();
    }
    finally { $("btnLogin").disabled = false; }
  });

  setInterval(() => { if (!$("vistaPanel").hidden) pintar(); }, 60000); // actualiza las cuentas regresivas

  // Si ya entró antes en este navegador, no le vuelve a pedir la contraseña
  try { clave = localStorage.getItem("recover_clave") || ""; } catch (e) {}
  if (clave) {
    try { await entrar(); mostrar("vistaPanel"); return; } catch (e) { /* pide la contraseña */ }
  }
  mostrar("vistaLogin");
});

// ---------------------------------------------------------------- descuentos
// Cada descuento: { id, pct, alcance: "todo" | "tipo" | "prendas", tipo, ids, desde: "AAAA-MM-DD", hasta: "AAAA-MM-DD" }
let DESCUENTOS = [];
let descEnBase = false;
const desc = { pct: 10, alcance: "todo", tipo: "", ids: new Set(), cond: "directo", n: 2, modo: "unidad", min: 50000 };
const PCTS = [5, 10, 15, 20];
const CANTIDADES = [1, 2, 5];
const MONTOS = [50000, 250000];
const ORDINALES = ["", "primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "séptima", "octava", "novena", "décima"];
const esPromoCarrito = (d) => d && (d.cond === "cantidad" || d.cond === "monto");
function textoCond(d) {
  if (d.cond === "monto") return `comprando desde ${ars.format(d.min)}, en toda la compra`;
  if (d.cond === "cantidad") {
    if (Number(d.n) <= 1) return "en cada prenda (desde 1 unidad)";
    return d.modo === "todo" ? `llevando ${d.n} prendas, en toda la compra` : `llevando ${d.n} prendas, en la ${ORDINALES[d.n] || d.n + "°"} unidad`;
  }
  return "";
}
const hoyISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const inicioDia = (f) => new Date(f + "T00:00:00-03:00").getTime();
const finDia = (f) => new Date(f + "T23:59:59-03:00").getTime();
const fechaLinda = (f) => { const [a, m, d] = f.split("-"); return `${d}/${m}/${a}`; };
const precioConDesc = (precio, pct) => Math.round(precio * (1 - pct / 100));
function estadoDesc(d) {
  const ahora = Date.now();
  if (ahora < inicioDia(d.desde)) return "programado";
  if (ahora > finDia(d.hasta)) return "terminado";
  return "activo";
}
function aplicaA(d, p) {
  if (d.alcance === "todo") return true;
  if (d.alcance === "tipo") return p.categoria === d.tipo;
  return (d.ids || []).includes(p.id);
}
// el mayor descuento activo que le toca a una prenda (o null)
function descuentoActivo(p) {
  let mejor = null;
  DESCUENTOS.forEach((d) => { if (!esPromoCarrito(d) && estadoDesc(d) === "activo" && aplicaA(d, p) && (!mejor || d.pct > mejor.pct)) mejor = d; });
  return mejor;
}
function textoAlcance(d) {
  if (d.alcance === "todo") return "toda la tienda";
  if (d.alcance === "tipo") return etiquetaTipo(d.tipo);
  const n = (d.ids || []).length; return n === 1 ? "1 prenda elegida" : `${n} prendas elegidas`;
}

async function cargarDescuentos() {
  try { DESCUENTOS = (await rpc("admin_descuentos")) || []; descEnBase = true; }
  catch (e) { if (e.message === "Contraseña incorrecta") throw e; DESCUENTOS = []; descEnBase = false; }
  $("descSinBase").hidden = descEnBase;
  pintarListaDesc(); pintarDescForm(); pintar();
}
async function guardarDescuentos() {
  if (!descEnBase) throw new Error("falta correr la actualización 3 de la base");
  await rpc("admin_descuentos_guardar", { p: DESCUENTOS });
}

function pctElegido() {
  if (desc.pct !== "OTRO") return desc.pct;
  const n = parseInt($("pctOtro").value.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}
function nElegido() {
  if (desc.n !== "OTRO") return desc.n;
  const n = parseInt(($("nOtro").value || "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : 0;
}
function minElegido() {
  if (desc.min !== "OTRO") return desc.min;
  const n = parseInt(($("minOtro").value || "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : 0;
}
function pintarCond() {
  $("chipsCond").querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.cond === desc.cond));
  $("condCantidad").hidden = desc.cond !== "cantidad";
  $("condMonto").hidden = desc.cond !== "monto";
  $("chipsN").innerHTML = [...CANTIDADES, "OTRO"].map((v) => `<button type="button" class="chip" data-n="${v}" aria-pressed="${desc.n === v}">${v === "OTRO" ? "Otro…" : v === 1 ? "1 prenda" : v + " prendas"}</button>`).join("");
  $("nOtroWrap").hidden = desc.n !== "OTRO";
  $("chipsModo").querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.modo === desc.modo));
  $("chipsMin").innerHTML = [...MONTOS, "OTRO"].map((v) => `<button type="button" class="chip" data-min="${v}" aria-pressed="${desc.min === v}">${v === "OTRO" ? "Otro…" : "Desde " + ars.format(v)}</button>`).join("");
  $("minOtroWrap").hidden = desc.min !== "OTRO";
}
function pintarDescForm() {
  pintarCond();
  $("chipsPct").innerHTML = [...PCTS, "OTRO"].map((v) => `<button type="button" class="chip" data-pct="${v}" aria-pressed="${desc.pct === v}">${v === "OTRO" ? "Otro…" : v + "%"}</button>`).join("");
  $("pctOtroWrap").hidden = desc.pct !== "OTRO";
  $("chipsAlcance").querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.alc === desc.alcance));
  $("alcTipo").hidden = desc.alcance !== "tipo";
  $("alcPrendas").hidden = desc.alcance !== "prendas";
  if (!desc.tipo && TIPOS[0]) desc.tipo = TIPOS[0].id;
  $("chipsDescTipo").innerHTML = TIPOS.map((t) => `<button type="button" class="chip" data-dtipo="${esc(t.id)}" aria-pressed="${t.id === desc.tipo}">${esc(t.label)}</button>`).join("");
  const enVenta = prendas.filter((p) => !p.vendida_at);
  $("descPrendas").innerHTML = enVenta.length ? enVenta.map((p) => `<button type="button" class="desc-prenda" data-did="${p.id}" aria-pressed="${desc.ids.has(p.id)}">
      <img src="${esc(rutaFoto((p.fotos || [])[0]))}" alt="" loading="lazy"><span>${esc(nombreDe(p))}<br><b>${ars.format(p.precio)}</b></span></button>`).join("")
    : `<p class="vacio">Todavía no hay prendas cargadas.</p>`;
  pintarPreview();
}
function prendasAlcanzadas() {
  const enVenta = prendas.filter((p) => !p.vendida_at);
  const d = { alcance: desc.alcance, tipo: desc.tipo, ids: [...desc.ids] };
  return enVenta.filter((p) => aplicaA(d, p));
}
function pintarPreview() {
  const pct = pctElegido();
  const lista = prendasAlcanzadas();
  let html = `<h4>Así queda ${pct ? `<span class="badge-pct">-${pct}%</span>` : ""}</h4>`;
  if (pct && desc.cond !== "directo") {
    const d = { cond: desc.cond, n: nElegido(), modo: desc.modo, min: minElegido() };
    html += `<p><b>-${pct}% ${esc(textoCond(d))}</b>${desc.alcance !== "todo" ? ` · ${esc(textoAlcance({ alcance: desc.alcance, tipo: desc.tipo, ids: [...desc.ids] }))}` : ""}.</p>`;
    if (desc.cond === "cantidad" && d.n > 1 && desc.modo !== "todo") html += `<p class="muted">Ejemplo: lleva 2 prendas de ${ars.format(30000)} y ${ars.format(20000)}: la más barata queda en <b class="precio-nuevo">${ars.format(precioConDesc(20000, pct))}</b>. Si lleva el doble, se repite.</p>`;
    else if (desc.cond === "cantidad") html += `<p class="muted">Ejemplo: llevando ${d.n || "N"} prendas, todo el carrito tiene ${pct}% menos.</p>`;
    else html += `<p class="muted">Ejemplo: un carrito de ${ars.format(Math.max(d.min, 1))} queda en <b class="precio-nuevo">${ars.format(precioConDesc(Math.max(d.min, 1), pct))}</b>.</p>`;
    html += `<p class="muted">En la tienda los precios no cambian: el descuento aparece en el carrito y en el mensaje de WhatsApp, y en Ropa se muestra el aviso de la promo.</p>`;
    const dd = $("descDesde").value, hh = $("descHasta").value;
    if (dd && hh) html += `<p class="muted" style="margin-top:.7rem">Del <b>${fechaLinda(dd)}</b> (00:00) al <b>${fechaLinda(hh)}</b> (23:59).</p>`;
    $("descPreview").innerHTML = html; return;
  }
  if (!pct) html += `<p class="muted">Elegí un porcentaje.</p>`;
  else if (!lista.length) html += `<p class="muted">Ejemplo: una prenda de ${ars.format(25000)} queda en <b class="precio-nuevo">${ars.format(precioConDesc(25000, pct))}</b>.</p>`;
  else {
    html += lista.slice(0, 6).map((p) => `<div class="desc-ej"><span>${esc(nombreDe(p))}</span><span><span class="tachado">${ars.format(p.precio)}</span><b class="precio-nuevo">${ars.format(precioConDesc(p.precio, pct))}</b></span></div>`).join("");
    if (lista.length > 6) html += `<p class="muted">…y ${lista.length - 6} prendas más.</p>`;
  }
  const dd = $("descDesde").value, hh = $("descHasta").value;
  if (dd && hh) html += `<p class="muted" style="margin-top:.7rem">Del <b>${fechaLinda(dd)}</b> (00:00) al <b>${fechaLinda(hh)}</b> (23:59).</p>`;
  $("descPreview").innerHTML = html;
}
function pintarListaDesc() {
  if (!DESCUENTOS.length) { $("listaDesc").innerHTML = `<p class="vacio">No hay descuentos cargados.</p>`; return; }
  const orden = { activo: 0, programado: 1, terminado: 2 };
  const lista = [...DESCUENTOS].sort((a, b) => orden[estadoDesc(a)] - orden[estadoDesc(b)] || a.desde.localeCompare(b.desde));
  $("listaDesc").innerHTML = lista.map((d) => {
    const est = estadoDesc(d);
    return `<div class="desc-item" data-desc="${d.id}">
      <span class="desc-estado ${est}">${est.toUpperCase()}</span>
      <div class="desc-info"><b>-${d.pct}%</b> ${esPromoCarrito(d) ? esc(textoCond(d)) + " · " : "en "}${esc(textoAlcance(d))}<br><span class="muted">Del ${fechaLinda(d.desde)} al ${fechaLinda(d.hasta)}</span></div>
      <button class="btn btn-rojo btn-mini" data-borrar-desc="${d.id}">ELIMINAR</button>
    </div>`;
  }).join("");
}

async function guardarNuevoDesc() {
  const pct = pctElegido();
  const desde = $("descDesde").value, hasta = $("descHasta").value;
  const err = [];
  if (!pct || pct < 1 || pct > 90) err.push("un porcentaje entre 1 y 90");
  if (!desde) err.push("el día que empieza");
  if (!hasta) err.push("el día que termina");
  if (desc.alcance === "prendas" && !desc.ids.size) err.push("al menos una prenda");
  if (desc.cond === "cantidad" && !(nElegido() >= 1 && nElegido() <= 50)) err.push("cuántas prendas (de 1 a 50)");
  if (desc.cond === "monto" && !(minElegido() >= 1000)) err.push("el monto mínimo (desde $1.000)");
  if (err.length) { $("descError").textContent = "Falta " + err.join(", ") + "."; return; }
  if (hasta < desde) { $("descError").textContent = "El día que termina tiene que ser igual o después del que empieza."; return; }
  if (finDia(hasta) < Date.now()) { $("descError").textContent = "Esa fecha de fin ya pasó."; return; }
  $("descError").textContent = "";
  const nuevo = { id: "d" + Date.now(), pct, alcance: desc.alcance, tipo: desc.alcance === "tipo" ? desc.tipo : "", ids: desc.alcance === "prendas" ? [...desc.ids] : [], desde, hasta, cond: desc.cond };
  if (desc.cond === "cantidad") { nuevo.n = nElegido(); nuevo.modo = desc.modo; }
  if (desc.cond === "monto") nuevo.min = minElegido();
  const n = prendasAlcanzadas().length;
  if (!(await confirmar({ titulo: "¿Guardar este descuento?", texto: esPromoCarrito(nuevo)
    ? `-${pct}% ${textoCond(nuevo)} (${textoAlcance(nuevo)}), del ${fechaLinda(desde)} al ${fechaLinda(hasta)}. Se calcula solo en el carrito y en Ropa aparece el aviso de la promo.`
    : `-${pct}% en ${textoAlcance(nuevo)}${desc.alcance !== "todo" ? ` (${n} ${n === 1 ? "prenda" : "prendas"})` : ""}, del ${fechaLinda(desde)} al ${fechaLinda(hasta)}. La tienda muestra el precio nuevo automáticamente en esas fechas.`, ok: "GUARDAR", tipo: "verde" }))) return;
  DESCUENTOS.push(nuevo);
  try { await guardarDescuentos(); }
  catch (e) { DESCUENTOS.pop(); $("descError").textContent = "No se pudo guardar: " + e.message; return; }
  desc.ids.clear(); pintarDescForm(); pintarListaDesc(); pintar();
  toast(`Descuento del ${pct}% guardado 🤙`);
  desc.cond = "directo"; pintarCond(); pintarPreview();
}
async function borrarDesc(id) {
  const d = DESCUENTOS.find((x) => x.id === id); if (!d) return;
  if (!(await confirmar({ titulo: "¿Eliminar este descuento?", texto: `-${d.pct}% ${esPromoCarrito(d) ? textoCond(d) + " · " : "en "}${textoAlcance(d)} (del ${fechaLinda(d.desde)} al ${fechaLinda(d.hasta)}). ${esPromoCarrito(d) ? "La promo deja de aplicarse." : "Las prendas vuelven a su precio normal."} Si te equivocaste, después tocá DESHACER.`, ok: "ELIMINAR", tipo: "rojo" }))) return;
  const pos = DESCUENTOS.indexOf(d);
  DESCUENTOS.splice(pos, 1);
  try { await guardarDescuentos(); } catch (e) { DESCUENTOS.splice(pos, 0, d); toast("Error: " + e.message); return; }
  pintarListaDesc(); pintar();
  toast("Descuento eliminado", async () => {
    DESCUENTOS.splice(Math.min(pos, DESCUENTOS.length), 0, d);
    try { await guardarDescuentos(); pintarListaDesc(); pintar(); toast("Descuento recuperado"); } catch (e) { toast("Error: " + e.message); }
  });
}
function prepararDescuentos() {
  $("descDesde").value = hoyISO(); $("descDesde").min = hoyISO();
  const fin = new Date(); fin.setDate(fin.getDate() + 7);
  $("descHasta").value = new Date(fin.getTime() - fin.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  // Temporada de la promo "la 2da con off": del 09/12/2026 al 15/01/2027 (viene ya puesta para no equivocarse)
  if (hoyISO() <= "2027-01-15") $("descHasta").value = "2027-01-15";
  $("chipsPct").onclick = (e) => { const b = e.target.closest("[data-pct]"); if (!b) return; desc.pct = b.dataset.pct === "OTRO" ? "OTRO" : Number(b.dataset.pct); pintarDescForm(); if (desc.pct === "OTRO") $("pctOtro").focus(); };
  $("pctOtro").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 2); pintarPreview(); });
  $("chipsCond").onclick = (e) => { const b = e.target.closest("[data-cond]"); if (!b) return; desc.cond = b.dataset.cond; pintarCond(); pintarPreview(); };
  $("chipsN").onclick = (e) => { const b = e.target.closest("[data-n]"); if (!b) return; desc.n = b.dataset.n === "OTRO" ? "OTRO" : Number(b.dataset.n); pintarCond(); pintarPreview(); if (desc.n === "OTRO") $("nOtro").focus(); };
  $("chipsModo").onclick = (e) => { const b = e.target.closest("[data-modo]"); if (!b) return; desc.modo = b.dataset.modo; pintarCond(); pintarPreview(); };
  $("chipsMin").onclick = (e) => { const b = e.target.closest("[data-min]"); if (!b) return; desc.min = b.dataset.min === "OTRO" ? "OTRO" : Number(b.dataset.min); pintarCond(); pintarPreview(); if (desc.min === "OTRO") $("minOtro").focus(); };
  $("nOtro").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 2); pintarPreview(); });
  $("minOtro").addEventListener("input", (e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 9); e.target.value = v ? Number(v).toLocaleString("es-AR") : ""; pintarPreview(); });
  $("chipsAlcance").onclick = (e) => { const b = e.target.closest("[data-alc]"); if (!b) return; desc.alcance = b.dataset.alc; pintarDescForm(); };
  $("chipsDescTipo").onclick = (e) => { const b = e.target.closest("[data-dtipo]"); if (!b) return; desc.tipo = b.dataset.dtipo; pintarDescForm(); };
  $("descPrendas").onclick = (e) => { const b = e.target.closest("[data-did]"); if (!b) return; const id = b.dataset.did; desc.ids.has(id) ? desc.ids.delete(id) : desc.ids.add(id); b.setAttribute("aria-pressed", desc.ids.has(id)); pintarPreview(); };
  ["descDesde", "descHasta"].forEach((i) => $(i).addEventListener("change", () => { if ($("descHasta").value < $("descDesde").value) $("descHasta").value = $("descDesde").value; $("descHasta").min = $("descDesde").value; pintarPreview(); }));
  $("btnGuardarDesc").onclick = guardarNuevoDesc;
  $("listaDesc").onclick = (e) => { const b = e.target.closest("[data-borrar-desc]"); if (b) borrarDesc(b.dataset.borrarDesc); };
  pintarDescForm();
}
