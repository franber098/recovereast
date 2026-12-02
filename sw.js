// ==========================================================================
// RECOVER EAST · Service worker (hace que la web se pueda instalar como app)
// - Páginas: primero internet (siempre lo último), si no hay conexión usa la copia guardada.
// - CSS y JS: igual que las páginas. Imágenes: se guardan para que cargue más rápido.
// - El catálogo y los descuentos (Supabase) nunca se guardan: siempre en vivo.
// Para forzar que todos los celulares tomen una versión nueva, cambiá VERSION.
// ==========================================================================
const VERSION = "recover-v2";
const BASICOS = ["./", "./index.html", "./tienda.html", "./como-comprar.html", "./sobre-nosotros.html", "./producto.html",
  "./css/estilos.css", "./js/main.js", "./js/datos.js", "./js/config.js", "./js/productos.js", "./img/app/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASICOS).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;                 // Supabase, fuentes, WhatsApp: directo
  if (url.pathname.toUpperCase().includes("/ADMINCATALOGO")) return; // el panel nunca se guarda
  // Páginas, CSS y JS: primero internet (así los cambios se ven al toque), sin conexión usa la copia
  if (req.mode === "navigate" || ["document", "script", "style", "manifest"].includes(req.destination)) {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); return r; })
      .catch(() => caches.match(req).then((r) => r || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
    return;
  }
  if (req.destination === "video") return;                    // la intro se pide normal (rangos)
  e.respondWith(caches.match(req).then((hit) => {
    const red = fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || red;
  }));
});
