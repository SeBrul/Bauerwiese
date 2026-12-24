// Alles, was Nutzer hinzufügen, liegt zuerst in IndexedDB auf dem Gerät. abgleich.js trägt es zu GitHub und zurück.
// oben: true = Stand ist auf GitHub angekommen.
let db;
function warte(req) { return new Promise((ok, nein) => { req.onsuccess = () => ok(req.result); req.onerror = () => nein(req.error); }); }
export async function oeffne() {
  if (db) return db;
  const r = indexedDB.open("bauerwiese", 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore("fotos", { keyPath: "id" }).createIndex("baum", "baum");
    r.result.createObjectStore("baeume", { keyPath: "id" });
  };
  db = await warte(r);
  db.onversionchange = () => { db.close(); db = null; };
  return db;
}
async function tx(store, modus, f) {
  const t = (await oeffne()).transaction(store, modus), fertig = new Promise((ok, nein) => { t.oncomplete = ok; t.onerror = t.onabort = () => nein(t.error); });
  const e = await warte(f(t.objectStore(store))); await fertig; return e;
}
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const aenderungen = () => tx("baeume", "readonly", s => s.getAll());
export async function aendere(id, felder) {
  const alt = await tx("baeume", "readonly", s => s.get(id)) || { id };
  const neu = { ...alt, ...felder, geaendert: new Date().toISOString(), oben: false };
  for (const k in neu) if (neu[k] === null) delete neu[k];
  await tx("baeume", "readwrite", s => s.put(neu)); return neu;
}

export const alleFotosRoh = () => tx("fotos", "readonly", s => s.getAll());
export const alleFotos = async () => (await alleFotosRoh()).filter(f => !f.geloescht);
export async function fotosVon(baum) {
  return (await tx("fotos", "readonly", s => s.index("baum").getAll(baum))).filter(f => !f.geloescht).sort((a, b) => b.datum.localeCompare(a.datum));
}
/** art: "baum", "frucht" oder "anderes" */
export async function fotoDazu(baum, datei, art = "baum") {
  const [blob, klein] = await verkleinere(datei, [1400, 240]);
  const f = { id: neueId(), baum, art, datum: new Date(datei.lastModified || Date.now()).toISOString(), text: "", blob, klein, geaendert: new Date().toISOString(), oben: false };
  await tx("fotos", "readwrite", s => s.put(f));
  navigator.storage?.persist?.().catch(() => {});
  return f;
}
export const fotoSpeichern = f => tx("fotos", "readwrite", s => s.put({ ...f, geaendert: new Date().toISOString(), oben: false }));
/** Löscht sofort hier; der Eintrag bleibt als Merker, bis das Löschen auch auf GitHub angekommen ist. */
export const fotoLoeschen = f => tx("fotos", "readwrite", s => s.put({ id: f.id, baum: f.baum, geloescht: true, oben: false, geaendert: new Date().toISOString() }));
/** Schreibt Ergebnisse des Abgleichs unverändert zurück. */
export async function uebernimm({ baeume = [], fotos = [], fotosWeg = [] }) {
  for (const b of baeume) await tx("baeume", "readwrite", s => s.put(b)); for (const f of fotos) await tx("fotos", "readwrite", s => s.put(f)); for (const id of fotosWeg) await tx("fotos", "readwrite", s => s.delete(id));
}

/** Kopien mit den Kantenlängen in groessen. Neu kodiert, damit fallen auch EXIF-Daten wie der Aufnahmeort weg. */
async function verkleinere(datei, groessen) {
  const url = URL.createObjectURL(datei);
  try {
    const bild = new Image(); bild.src = url;
    await bild.decode().catch(() => { throw new Error("Dieses Bildformat kann der Browser nicht lesen."); });
    const aus = [];
    for (const g of groessen) {
      const f = Math.min(1, g / Math.max(bild.naturalWidth, bild.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(bild.naturalWidth * f); c.height = Math.round(bild.naturalHeight * f);
      const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(bild, 0, 0, c.width, c.height);
      const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.8)); if (!b) throw new Error("Bild konnte nicht verarbeitet werden."); aus.push(b);
    }
    return aus;
  } finally { URL.revokeObjectURL(url); }
}
const alsText = b => new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => nein(r.error); r.readAsDataURL(b); });

export async function sichere() {
  const fotos = [];
  for (const f of await alleFotos()) if (f.blob) fotos.push({ id: f.id, baum: f.baum, art: f.art, datum: f.datum, text: f.text, titel: !!f.titel, daten: await alsText(f.blob) });
  return new Blob([JSON.stringify({ app: "bauerwiese", version: 1, erstellt: new Date().toISOString(), baeume: await aenderungen(), fotos })], { type: "application/json" });
}
/** Spielt eine Sicherung ein. Bei Bäumen gewinnt die neuere Änderung, vorhandene Fotos bleiben. */
export async function spieleEin(datei) {
  let d; try { d = JSON.parse(await datei.text()); } catch { throw new Error("Die Datei ist keine gültige Sicherung."); }
  if (d?.app !== "bauerwiese" || !Array.isArray(d.baeume) || !Array.isArray(d.fotos)) throw new Error("Die Datei ist keine Bauerwiese-Sicherung.");
  const alt = new Map((await aenderungen()).map(b => [b.id, b])), da = new Set((await alleFotosRoh()).map(f => f.id)); let nb = 0, nf = 0;
  for (const b of d.baeume) if (typeof b.id === "string" && (!alt.has(b.id) || (alt.get(b.id).geaendert || "") < (b.geaendert || ""))) { await tx("baeume", "readwrite", s => s.put({ ...b, oben: false })); nb++; }
  for (const f of d.fotos) {
    if (da.has(f.id) || !/^[a-z0-9]+$/i.test(f.id) || typeof f.daten !== "string" || !f.daten.startsWith("data:image/")) continue;
    const [kopf, inhalt] = f.daten.split(","), roh = Uint8Array.from(atob(inhalt), c => c.charCodeAt(0));
    const [klein] = await verkleinere(new Blob([roh], { type: kopf.slice(5).split(";")[0] }), [240]);
    await tx("fotos", "readwrite", s => s.put({ id: f.id, baum: f.baum, art: f.art || "baum", datum: f.datum, text: f.text || "", titel: !!f.titel, geaendert: d.erstellt, oben: false, klein, blob: new Blob([roh], { type: "image/jpeg" }) })); nf++;
  }
  return { baeume: nb, fotos: nf };
}
