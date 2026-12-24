// Offline: erst aus dem Speicher, im Hintergrund auffrischen. Bei Änderungen VERSION hochzählen.
const VERSION = "bauerwiese-debc6f8198", FOTOS = "bauerwiese-fotos";
const DATEIEN = ["./", "index.html", "style.css", "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png", "js/abgleich.js", "js/app.js", "js/hilfen.js", "js/karte.js", "js/ortung.js", "js/qr.js", "js/rechnen.js", "js/speicher.js", "daten/baeume.json", "daten/luftbild.jpg"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(async c => {
  const frisch = l => l.map(u => new Request(u, { cache: "reload" })); await c.addAll(frisch(DATEIEN)); const d = await (await c.match("daten/baeume.json")).json(), bilder = [...new Set(d.baeume.map(b => b.bild?.datei).filter(Boolean))], alle = new Set(bilder.flatMap(b => [b, b.replace(".jpg", "_k.jpg")]).concat(d.baeume.flatMap(b => [b.quer?.datei, b.kachel]).filter(Boolean))); // jede Datei nur einmal, sonst scheitert addAll
  await c.addAll(frisch([...alle]));
}).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("bauerwiese-") && x !== VERSION && x !== FOTOS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin || !e.request.url.startsWith(registration.scope) || e.request.url.includes("/api-test/")) return;
  if (e.request.url.includes("/gemeinsam/")) { // Stand: erst Netz. Fotos ändern sich nie: erst Speicher.
    const pfad = new URL(e.request.url).pathname, netz = async c => { const r = await fetch(e.request); if (r.ok) c.put(pfad, r.clone()); return r; };
    return e.respondWith(caches.open(FOTOS).then(async c => pfad.endsWith(".json") ? netz(c).catch(async () => await c.match(pfad) || Response.error()) : await c.match(pfad) || netz(c)));
  }
  e.respondWith(caches.open(VERSION).then(async c => {
    const alt = await c.match(e.request, { ignoreSearch: true });
    const neu = fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) c.put(new URL(e.request.url).pathname, r.clone()); return r; });
    if (alt) { e.waitUntil(neu.catch(() => {})); return alt; } return neu;
  }));
});
