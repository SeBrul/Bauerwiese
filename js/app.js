import { kandidaten, abstand, imZeitraum, achse, dekadeVon, unterschied, aehnliche, nachReife } from "./rechnen.js";
import * as speicher from "./speicher.js";
import { ortung } from "./ortung.js";
import { Karte } from "./karte.js";
import { el, melde, metern, sichereUrl, ladeHerunter } from "./hilfen.js";
import { qrSvg } from "./qr.js";
import { ausAdresse, lies, verschmelze, Github } from "./abgleich.js";

const inhalt = document.getElementById("inhalt"), param = new URLSearchParams(location.search);
const heute = param.get("datum") ? new Date(param.get("datum") + "T12:00") : new Date(), JETZT = dekadeVon(heute);
const FELDER = ["sorte", "obstart", "synonyme", "herkunft", "pflueckreife", "genussreife", "geschmack", "verwendung", "besonderheiten", "quellen", "unsicher", "bild", "mehrdeutig", "tafel", "quer", "kachel", "gruppen"];
const ART = { "Apfel": "apfel", "Birne": "birne", "Pflaume": "pflaume", "Süßkirsche": "kirsche", "Sauerkirsche": "kirsche", "Pfirsich": "andere", "Quitte": "andere", "Walnuss": "andere", "Esskastanie": "andere", "Mispel": "andere", "Speierling": "andere" };
let daten, basis = new Map(), baeume = [], entfernte = [], karte, urls = [], platzieren = null, aufraeumen = null, sorteOffen = null;

/* ---------- Daten ---------- */
/** Kennung "4-2a": steht zwischen 4-2 und 5-2. Platz 0: links außen, neben Platz 1. */
const stelle = b => b.nord ? `Nördlich der Hütte, Baum ${b.platz}` : b.block ? `Block rechts, Baum ${b.platz}` : b.zwischen ? `${b.platz ? "" : "links außen, "}zwischen Reihe ${b.reihe} und ${b.reihe + 1}${b.platz ? `, Platz ${b.platz}` : ""}` : `Reihe ${b.reihe}, ${b.platz ? `Platz ${b.platz}` : "links außen"}`;
function zusammen(b, e = {}) {
  const r = { gelistet: false, obstart: "unbekannt", ...b, e };
  if (e.lat != null) { r.lat = e.lat; r.lon = e.lon; r.verschoben = true; }
  if (e.sorteVon || e.sorteFrei) {
    const q = e.sorteVon ? basis.get(e.sorteVon) : { sorte: e.sorteFrei, obstart: e.obstart || "unbekannt" };
    for (const f of FELDER) r[f] = q?.[f];
    r.geaendert = true; delete r.zuordnung_grund;
  }
  r.benannt = !!r.sorte; r.titel = r.sorte || r.titel_ohne_sorte || "Sorte unbekannt"; r.art = ART[r.obstart] || "offen";
  r.kurz = b?.gelistet ? r.id : "?"; r.platzText = b?.gelistet ? stelle(r) : e.neu ? "selbst eingetragen" : "nicht auf der Liste";
  return r;
}
async function ladeBaeume() {
  const e = new Map((await speicher.aenderungen()).map(x => [x.id, x]));
  const alle = daten.baeume.map(b => zusammen(b, e.get(b.id)));
  for (const x of e.values()) if (x.neu && !basis.has(x.id) && x.lat != null) alle.push(zusammen({ id: x.id, lat: x.lat, lon: x.lon }, x));
  baeume = alle.filter(b => !b.e.entfernt); entfernte = alle.filter(b => b.e.entfernt);
  karte?.setzeBaeume(baeume);
}
/** Einmalig je Gerät nach der Korrektur vom 24.12.2026: Als neue Bäume eingetragene Kirschen gehen in 1-2 und 1-4 auf (samt Stelle, Notiz, Fotos),
    und der versehentlich entfernte Baum aus Spalte 4 kommt zurück, sofern es genau einer ist. */
async function korrigiereEinmal() {
  if (merke.get("korrektur1224")) return; const sagt = [];
  for (const id of ["1-2", "1-4"]) {
    const e = await speicher.aenderungen(), alt = e.find(x => x.id === id) || {}, n = e.filter(x => x.neu && !x.entfernt && x.sorteVon === id && x.lat != null && abstand(x, basis.get(id)) < 8); if (n.length !== 1) continue;
    const [k] = n, stelle = alt.lat == null ? { lat: k.lat, lon: k.lon, gps: k.gps ?? null } : {};
    await speicher.aendere(id, { ...stelle, notiz: [alt.notiz, k.notiz].filter(Boolean).join("\n") || null, entfernt: null });
    for (const f of await speicher.alleFotos()) if (f.baum === k.id) await speicher.fotoSpeichern({ ...f, baum: id });
    await speicher.aendere(k.id, { entfernt: true }); sagt.push(`${id} steht jetzt an deiner Stelle.`);
  }
  const weg = (await speicher.aenderungen()).filter(e => e.entfernt && /^\d-4$/.test(e.id) && e.geaendert < "2026-12-24T14:40");
  if (weg.length === 1) { await speicher.aendere(weg[0].id, { entfernt: null }); sagt.push(`${basis.get(weg[0].id).sorte} ist wieder da.`); }
  if (sagt.length) { await ladeBaeume(); melde(sagt.join(" ")); } merke.set("korrektur1224", "1");
}
/** Kennungen der Bäume, die auf der ersten Liste fehlten, seit der neuen Liste vom 24.12.2026 */
const UMZUG = { X1: "4-0", X2: "5-0", X3: "6-3a", X4: "5-5a", X5: "6-5a", X6: "6-2a", X7: "9-4", X8: "5-6", X9: "9-3", X10: "9-5", X11: "5-3a", X12: "4-6", X13: "3-1a", X14: "9-2", X15: "3-0a", X16: "8-2", X17: "8-4",
  Nmy2t96n6: "4-1", Nmy2wif7w: "N1", Nmy2wldj7: "N2", Nmy2wnww9: "N3" }; // am 25.12.2026 vor Ort als neue Bäume eingetragen
/** Einträge dieses Geräts an die neue Liste anpassen. Läuft bei jedem Start und nach jedem Abgleich, denn alte Kennungen können von anderen Geräten nachkommen. */
async function zieheUm() {
  const leer = { sorteVon: null, sorteFrei: null, obstart: null, bestaetigt: null }, dazu = (...n) => [...new Set(n.filter(Boolean))].join("\n") || null; let e = await speicher.aenderungen(), n = 0;
  if (!merke.get("liste2")) { // Verweise auf Sorten, die jetzt an einem anderen Platz stehen
    const VON = { "8-1": { sorteVon: "8-6" }, "8-6": { sorteVon: "8-1" }, "2-5": { sorteVon: "6-4" }, "3-4": { sorteVon: null, sorteFrei: "Seestermüher Zitronenapfel", obstart: "Apfel" }, "4-1": { sorteVon: null, sorteFrei: "Große Grüne Reneklode", obstart: "Pflaume" } };
    for (const x of e) if (VON[x.sorteVon]) { await speicher.aendere(x.id, VON[x.sorteVon]); n++; }
    e = await speicher.aenderungen();
    for (const x of e) { // eigene Eintragung stimmt jetzt mit der Liste überein, oder die Bestätigung galt der alten Sorte
      const name = x.sorteFrei || basis.get(x.sorteVon)?.sorte, da = basis.get(x.id); if (!da) continue;
      if (name && name === da.sorte) { await speicher.aendere(x.id, { ...leer, bestaetigt: x.bestaetigt ?? null }); n++; }
      else if (!name && x.bestaetigt && ["2-5", "3-4", "4-1", "8-1", "8-6", "5-2", "6-2", "7-2", "8-2", "6-4", "7-4", "8-4"].includes(x.id)) { await speicher.aendere(x.id, { bestaetigt: null }); n++; }
    }
    merke.set("liste2", "1"); e = await speicher.aenderungen();
  }
  const r = e.find(x => x.id === "2-5" && x.sorteFrei === "Alzenauer Rambur"); // derselbe Apfel, kürzer geschrieben: sonst fehlen die Infos zur Sorte
  if (r) { await speicher.aendere(r.id, { ...leer, bestaetigt: r.bestaetigt ?? null }); n++; }
  const fotos = (await speicher.alleFotos()).filter(f => UMZUG[f.baum]);
  for (const f of fotos) { await speicher.fotoSpeichern({ ...f, baum: UMZUG[f.baum] }); n++; }
  for (const x of e) {
    const id = UMZUG[x.id]; if (!id || !["lat", "notiz", "sorteVon", "sorteFrei", "bestaetigt", "entfernt"].some(k => x[k])) continue;
    const alt = e.find(y => y.id === id) || {}, da = basis.get(id), name = x.sorteFrei || basis.get(x.sorteVon)?.sorte, passt = !name || name === da.sorte || (x.neu && name === da.listenname);
    const woanders = alt.lat == null && x.lat != null && !x.neu; // neu eingetragene Bäume (4-1, N1 bis N3) stehen schon richtig in den Daten, die alte Stelle auf dem Gerät ist überholt
    const selbst = !x.neu ? {} : x.entfernt ? (id[0] === "N" ? { entfernt: true } : {}) : { entfernt: null, bestaetigt: x.bestaetigt && (name === da.sorte || da.zuordnung !== "unsicher") ? x.bestaetigt : null, ...(passt ? {} : { sorteVon: x.sorteVon ?? null, sorteFrei: x.sorteFrei ?? null, obstart: x.obstart ?? null }) };
    await speicher.aendere(id, { ...(woanders ? { lat: x.lat, lon: x.lon, gps: x.gps ?? null } : {}), ...selbst, notiz: dazu(alt.notiz, x.notiz, !passt && !x.neu && `Vorher eingetragen: ${name}`) });
    await speicher.aendere(x.id, { ...leer, lat: null, lon: null, gps: null, notiz: null, entfernt: null, neu: null }); n++;
  }
  if (n) { await ladeBaeume(); spaeterAbgleichen(); } return n;
}
const baum = id => baeume.find(b => b.id === id), selbeSorte = b => b.benannt ? baeume.filter(x => x.titel === b.titel && x.obstart === b.obstart) : [b];
const fotoUrl = (f, klein) => { const b = klein ? f.klein || f.blob : f.blob; if (!b) return `gemeinsam/fotos/${f.id}${klein ? "_k" : ""}.jpg`; const u = URL.createObjectURL(b); urls.push(u); return u; };
const artVon = f => f.art || "baum", bestes = (fotos, art) => { const l = fotos.filter(f => artVon(f) === art); return l.find(f => f.titel) || l[0]; };

/* ---------- Gemeinsamer Stand über GitHub ---------- */
const ort = ausAdresse(), merke = { get: k => { try { return localStorage.getItem("bauerwiese-" + k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem("bauerwiese-" + k) : localStorage.setItem("bauerwiese-" + k, v); } catch {} } };
const netz = { laeuft: false, fehler: "", zuletzt: null, uhr: 0 }, offene = async () => (await speicher.aenderungen()).filter(b => !b.oben).length + (await speicher.alleFotosRoh()).filter(f => !f.oben).length;
async function abgleichen(sofortMelden = false) {
  if (!ort || netz.laeuft) return; netz.laeuft = true; netz.fehler = "";
  const einarbeiten = async s => { if (s.version < Number(merke.get("version") || 0)) return; await speicher.uebernimm(verschmelze(s, await speicher.aenderungen(), await speicher.alleFotosRoh())); merke.set("version", s.version); };
  try {
    await einarbeiten(await lies());
    const k = merke.get("schluessel");
    if (k && await offene()) {
      const b = (await speicher.aenderungen()).filter(x => !x.oben), f = (await speicher.alleFotosRoh()).filter(x => !x.oben);
      const stand = await new Github(ort, k).schiebe(b, f, merke.get("zweig") || "main");
      // Nur als angekommen merken, was sich währenddessen nicht noch einmal geändert hat.
      const jetztB = new Map((await speicher.aenderungen()).map(x => [x.id, x])), jetztF = new Map((await speicher.alleFotosRoh()).map(x => [x.id, x])), gleich = (x, m) => m.get(x.id)?.geaendert === x.geaendert;
      await speicher.uebernimm({ baeume: b.filter(x => gleich(x, jetztB)).map(x => ({ ...x, oben: true })), fotos: f.filter(x => !x.geloescht && gleich(x, jetztF)).map(x => ({ ...x, oben: true })), fotosWeg: f.filter(x => x.geloescht).map(x => x.id) });
      merke.set("hoch", Date.now()); await einarbeiten(stand); if (sofortMelden) melde("Hochgeladen. Für andere in etwa zwei bis zehn Minuten sichtbar.");
    } else if (sofortMelden) melde("Alles auf dem neuesten Stand");
    netz.zuletzt = new Date(); await ladeBaeume(); await zieheUm(); if (["ort", "liste"].includes(document.body.dataset.ansicht) && !platzieren && !document.activeElement?.matches("input,textarea")) zeige();
  } catch (e) { netz.fehler = e.message; if (sofortMelden) melde(e.message); else console.warn("Abgleich:", e.message); } finally { netz.laeuft = false; }
}
/** Kurz sammeln, dann in einem Schwung hochladen. Danach 7 Minuten Pause: GitHub Pages baut die Seite höchstens etwa zehnmal pro Stunde neu. */
function spaeterAbgleichen() {
  clearTimeout(netz.uhr); if (!ort || !merke.get("schluessel")) return; const pause = Number(param.get("pause") ?? 420) * 1000, seit = Date.now() - Number(merke.get("hoch") || 0);
  netz.uhr = setTimeout(() => abgleichen(), Math.max(Number(param.get("warte") || 25) * 1000, seit >= 0 && seit < pause ? pause - seit : 0));
}

/* ---------- Vor Ort ---------- */
function ansichtOrt() {
  karte ??= new Karte(daten.karte, { beiBaum: id => { if (!platzieren) location.hash = "#/baum/" + id; } });
  karte.setzeBaeume(baeume);
  const tafel = el("section", { class: "tafel", "aria-label": "Baum finden" });
  inhalt.replaceChildren(el("div", { class: "ort" }, karte.el, tafel));
  karte.kreuz.hidden = !platzieren;
  if (platzieren) { const z = () => karte.setzeIch(ortung.pos, ortung.kurs); z(); ortung.addEventListener("neu", z); tafel.append(tafelPlatzieren()); return () => ortung.removeEventListener("neu", z); }

  const status = el("p", { class: "status" }), knopf = el("button", { type: "button", class: "gross", onclick: async () => { ortung.start(); await ortung.kompass(); } });
  const hinweis = el("p", { class: "leise" }), karten = [0, 1, 2].map(i => {
    const nr = el("span", { class: "nr" }), name = el("strong"), info = el("small"), pfeil = el("i", { class: "pfeil", "aria-hidden": "true" }), weit = el("span", { class: "weit" }, pfeil, el("span"));
    const a = el("a", { class: "treffer" + (i ? "" : " erster") }, nr, el("span", { class: "text" }, name, info), weit); return { a, nr, name, info, pfeil, weit: weit.lastChild };
  });
  const liste = el("div", { class: "trefferliste" }, karten.map(k => k.a));
  const nochmal = el("button", { type: "button", class: "schlicht", onclick: () => karte.zeige(ortung.pos, 1.3) }, "Zu mir");
  const neu = el("button", { type: "button", class: "schlicht", onclick: () => { platzieren = {}; zeige(); } }, "Baum fehlt? Hier eintragen");
  tafel.append(el("div", { class: "kopf" }, status, karte.sprung, nochmal), knopf, liste, el("div", { class: "fuss" }, hinweis, neu));
  let ersteMal = true;
  const setze = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const zeichne = () => {
    const { pos, zustand, fehler, kurs, demo, abgleich } = ortung; karte.setzeIch(pos, kurs);
    nochmal.hidden = liste.hidden = !pos; knopf.hidden = !!pos || zustand === "sucht"; setze(knopf, zustand === "fehler" ? "Noch einmal versuchen" : "Vor welchem Baum stehe ich?");
    if (!pos) {
      setze(status, zustand === "sucht" ? "Suche Standort …" : zustand === "fehler" ? "Kein Standort" : "Baum finden");
      setze(hinweis, fehler || (zustand === "sucht" ? "Kurz stehen bleiben, dann wird es genauer." : "Oder tippe auf der Karte auf einen Baum.")); karte.hebeHervor([]); return;
    }
    const k = kandidaten(baeume, pos, kurs), nah = k[0].m <= 40;
    const naechster = k.reduce((a, b) => a.m < b.m ? a : b);
    if (!nah) {
      liste.hidden = true; karte.hebeHervor([]); setze(status, `${metern(naechster.m)} bis zur Wiese`); setze(hinweis, "Vorschläge gibt es, sobald du auf der Wiese stehst. Bis dahin: Baum auf der Karte antippen.");
      if (ersteMal) { ersteMal = false; nochmal.hidden = true; } nochmal.hidden = true; return;
    }
    if (ersteMal) { ersteMal = false; karte.zeige(pos, 1.3); }
    setze(status, k[0].p >= .75 ? "Wahrscheinlich dieser Baum" : "Einer dieser Bäume");
    setze(hinweis, `${demo ? "Demo-Standort" : "GPS"} auf etwa ${Math.max(1, Math.round(pos.acc))} m genau${abgleich ? ", abgeglichen an Baum " + (baum(abgleich.baum)?.kurz ?? "") : ""}${kurs == null ? "" : ", Kompass an"}.`);
    karten.forEach((c, i) => {
      const { baum: b, m, grad } = k[i], ziel = "#/baum/" + b.id; if (c.a.getAttribute("href") !== ziel) c.a.setAttribute("href", ziel);
      const art = "nr " + b.art; if (c.nr.className !== art) c.nr.className = art;
      setze(c.nr, b.kurz); setze(c.name, b.titel); setze(c.info, kurzinfo(b)); setze(c.weit, metern(m)); c.pfeil.hidden = kurs == null; c.pfeil.style.transform = `rotate(${grad - (kurs || 0)}deg)`;
    });
    karte.hebeHervor(k.slice(0, 3).map(x => x.baum.id));
  };
  const neuZeichnen = () => { zeichne(); karte.sprung.hidden = !nochmal.hidden || !karte.block.length; }; // teilt sich den Platz mit „Zu mir“
  ortung.addEventListener("neu", neuZeichnen); neuZeichnen();
  return () => ortung.removeEventListener("neu", neuZeichnen);
}
const kurzinfo = b => imZeitraum(b.pflueckreife, JETZT) ? "Jetzt pflückreif" : b.pflueckreife ? "Pflücken: " + b.pflueckreife.text : b.obstart === "unbekannt" ? b.platzText : b.obstart;

function tafelPlatzieren() {
  const p = platzieren, neu = !p.id, status = el("p", { class: "leise", role: "status" }, "Stell dich an den Stamm und miss, oder schiebe die Karte, bis das Kreuz auf dem Stamm liegt."); let halt = false;
  const ende = z => { halt = true; platzieren = null; location.hash === z ? zeige() : location.hash = z; };
  const messen = el("button", { type: "button", onclick: async () => {
    messen.disabled = true; p.gps = null;
    try {
      const m = await ortung.messe(Number(param.get("messzeit") || 10), (rest, pos) => { if (halt) return false; status.textContent = pos ? `Bleib stehen, noch ${rest} s. Bisher auf etwa ${Math.round(pos.acc)} m genau.` : "Suche Standort …"; if (pos && nah(pos)) karte.zeige(pos, 2.2); return true; });
      if (halt || !m) return;
      if (!nah(m)) status.textContent = `Du bist ${metern(abstand(m, daten.mitte))} von der Wiese entfernt. Setze das Kreuz von Hand.`;
      else { karte.zeige(m, 2.2); p.gps = m; status.textContent = `Gemessen, auf etwa ${Math.round(m.acc)} m genau. Liegt das Kreuz daneben, schiebe die Karte.`; }
    } catch (x) { status.textContent = x.message; } finally { messen.disabled = false; messen.textContent = "Noch einmal messen"; }
  } }, "GPS-Position messen");
  const nah = x => abstand(x, daten.mitte) < 150;
  const setzen = el("button", { type: "button", class: "gross", onclick: async () => {
    const m = karte.zentrum(), id = p.id || "N" + Date.now().toString(36), eng = baeume.filter(b => b.id !== p.id && b.lat != null).map(b => [abstand(m, b), b]).sort((a, b) => a[0] - b[0])[0];
    if (eng && eng[0] < 2.5 && !setzen.dataset.sicher) { setzen.dataset.sicher = 1; setzen.textContent = "Trotzdem setzen"; status.textContent = `Hier steht schon ${eng[1].titel} (${eng[1].kurz}), ${metern(eng[0])} entfernt.`; return; }
    await speicher.aendere(id, { lat: m.lat, lon: m.lon, gps: p.gps && abstand(p.gps, m) < .5 ? Math.round(p.gps.acc) : null, ...(neu ? { neu: true } : {}) });
    await ladeBaeume(); spaeterAbgleichen(); melde(neu ? "Baum eingetragen" : "Position gespeichert"); if (neu) sorteOffen = id; ende("#/baum/" + id);
  } }, "Hier setzen");
  if (neu && ortung.pos && nah(ortung.pos)) setTimeout(() => messen.click());
  return el("div", { class: "platzieren" }, el("p", { class: "status" }, neu ? "Neuen Baum eintragen" : `${baum(p.id).titel} ${baum(p.id).lat == null ? "eintragen" : "verschieben"}`), status,
    el("div", { class: "knoepfe" }, setzen, messen, el("button", { type: "button", onclick: () => ende(neu ? "#/ort" : "#/baum/" + p.id) }, "Abbrechen")));
}

/* ---------- Liste ---------- */
const filter = { text: "", art: "alle" };
const CHIPS = [["alle", "Alle"], ["pfluecken", "Jetzt pflücken"], ["essen", "Jetzt genussreif"], ["frueh", "Frühe Äpfel"], ["lager", "Lageräpfel"], ["most", "Most"], ["apfel", "Äpfel"], ["birne", "Birnen"], ["kirsche", "Kirschen"], ["pflaume", "Pflaumen"], ["andere", "Weitere"], ["offen", "Ohne Sorte"]];
const GRUPPEN = { frueh: "Ab der Ernte essreif, müssen nicht lagern.", lager: "Halten gelagert bis Februar oder länger.", most: "In den Quellen für Most oder Apfelwein genannt." };
const LISTENWAHL = [["", "Liste"], ["pflueckreife", "Pflückreife"], ["genussreife", "Genussreife"]];
const listenwahl = jetzt => el("nav", { class: "wahl", "aria-label": "Ansicht" }, LISTENWAHL.map(([k, t]) => el("a", { href: "#/liste" + (k && "/" + k), "aria-current": k === jetzt ? "page" : null }, t)));
/** Reifekalender: je Sorte eine Zeile mit Balken von Juni bis Mai */
function ansichtReife(feld) {
  const pf = feld === "pflueckreife", l = nachReife(baeume, feld), jetzt = l.filter(b => imZeitraum(b[feld], JETZT)).length, ohne = baeume.length - l.length;
  const heute = () => el("i", { class: "strich", style: `left:${((JETZT - 15 + 36) % 36 + .5) / .36}%` });
  inhalt.replaceChildren(el("div", { class: "seite reifeplan " + (pf ? "pf" : "ge") }, el("h1", {}, pf ? "Wann pflücken?" : "Wann genießen?"), listenwahl(feld),
    el("p", { class: "leise", role: "status" }, `${jetzt ? `Gerade ${pf ? "pflückreif" : "genussreif"}: ${jetzt} ${jetzt === 1 ? "Baum" : "Bäume"}.` : `Gerade ist nichts ${pf ? "pflückreif" : "genussreif"}.`} Der Strich ist heute.`),
    el("div", { class: "plankopf", "aria-hidden": "true" }, el("span", { class: "zweimonate" }, ["Jun", "Aug", "Okt", "Dez", "Feb", "Apr"].map(m => el("span", {}, m)), heute())),
    el("ul", { class: "plan" }, l.map(b => { const z = b[feld]; return el("li", {}, el("a", { href: "#/baum/" + b.id }, el("span", { class: "nr " + b.art }, b.kurz), el("span", { class: "name" }, trennbar(b.titel)),
      el("span", { class: "bahn", role: "img", "aria-label": z.text }, heute(), achse(z).map(([a, n]) => el("i", { class: "balken" + (a === 0 ? " links" : "") + (a + n === 36 ? " rechts" : ""), style: `left:${a / .36}%;width:${n / .36}%` })), !(z.von && z.bis) && el("small", {}, z.text)))); })),
    el("p", { class: "leise" }, `Die Zeiten sind Richtwerte und verschieben sich mit Wetter und Lage.${pf ? "" : " Viele späte Äpfel schmecken erst nach einigen Wochen im Lager."}`),
    ohne > 0 && el("p", { class: "leise" }, `${ohne} Bäume fehlen hier, weil ihre Sorte nicht bekannt ist.`)));
}
function ansichtListe(art) {
  if (art === "pflueckreife" || art === "genussreife") return ansichtReife(art);
  const ul = el("ul", { class: "baumliste" }), zahl = el("p", { class: "leise", role: "status" });
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const fuelle = () => {
    const t = norm(filter.text.trim()), l = baeume.filter(b => {
      const a = filter.art, passt = a === "alle" || (a === "pfluecken" ? imZeitraum(b.pflueckreife, JETZT) : a === "essen" ? imZeitraum(b.genussreife, JETZT) : GRUPPEN[a] ? b.gruppen?.includes(a) : a === b.art);
      return passt && (!t || norm([b.id, b.titel, b.listenname, b.obstart, ...(b.synonyme || [])].join(" ")).includes(t));
    });
    zahl.textContent = l.length === 1 ? "1 Baum" : l.length ? `${l.length} Bäume` : filter.art === "pfluecken" ? "Gerade ist nichts pflückreif." : "Kein Baum passt dazu."; if (l.length && GRUPPEN[filter.art]) zahl.textContent += ". " + GRUPPEN[filter.art];
    ul.replaceChildren(...l.map(b => {
      return el("li", {}, el("a", { href: "#/baum/" + b.id }, el("span", { class: "nr " + b.art }, b.kurz), el("span", { class: "text" }, el("strong", {}, b.titel), el("small", {}, ["frueh", "lager"].includes(filter.art) ? "Genussreif: " + b.genussreife.text : kurzinfo(b))), b.bild && el("img", { src: b.bild.datei.replace(".jpg", "_k.jpg"), alt: "", loading: "lazy", width: 46, height: 46 })));
    }));
  };
  const chips = el("div", { class: "chips", role: "group", "aria-label": "Filter" }, CHIPS.map(([k, t]) => el("button", { type: "button", "aria-pressed": String(filter.art === k), onclick: e => { filter.art = k; for (const c of chips.children) c.setAttribute("aria-pressed", String(c === e.currentTarget)); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); fuelle(); } }, t)));
  inhalt.replaceChildren(el("div", { class: "seite" }, el("h1", {}, "Alle Bäume"), listenwahl(""),
    el("input", { type: "search", value: filter.text, placeholder: "Sorte oder Nummer, z. B. Boskoop", "aria-label": "Baum suchen", oninput: e => { filter.text = e.target.value; fuelle(); } }), chips, zahl, ul));
  fuelle();
}

/* ---------- Geschmackstafel ---------- */
const SPALTEN = [["süß", s => s < 3], ["süß-sauer", s => s === 3], ["sauer", s => s > 3]];
const ZEILEN = [["knackig", "oder sehr fest", f => f === 4], ["fest", "", f => f === 3], ["weicher", "locker, mürbe oder schmelzend", f => f === 1 || f === 2], ["Festigkeit unbekannt", "", f => !f]];
const TAFELCHIPS = [["alle", "Alle"], ["essen", "Jetzt genussreif"], ["apfel", "Äpfel"], ["birne", "Birnen"], ["stein", "Steinobst"]];
const trennbar = t => t.split(" ").flatMap((w, i) => [i ? " " : "", el("span", {}, w.replace(/([a-zäöüß]{4})(apfel|birne|kirsche|pflaume|renette|rambur|kalvill)\b/g, "$1\u00ad$2"))]); // erst vor dem Wort umbrechen, trennen nur an der Wortfuge
const gross = t => t[0].toUpperCase() + t.slice(1);
let tafelArt = "alle";
function ansichtGeschmack(wahl) {
  const raster = el("div", { class: "raster" }), bogen = el("dialog", { class: "bogen", "aria-labelledby": "bogentitel" });
  const passt = b => b.tafel && (tafelArt === "alle" || (tafelArt === "essen" ? imZeitraum(b.genussreife, JETZT) : tafelArt === "stein" ? ["kirsche", "pflaume"].includes(b.art) || b.obstart === "Pfirsich" : b.art === tafelArt));
  const merkeWahl = id => { history.replaceState(null, "", "#/geschmack" + (id ? "/" + id : "")); vorher = location.hash; };
  const kachel = b => el("button", { type: "button", class: "kachel " + b.art, "data-id": b.id, onclick: () => oeffne(b.id) }, el("span", { class: "bild" }, b.kachel ? el("img", { src: b.kachel, alt: "", width: 264, height: 132, loading: "lazy" }) : el("i", {}, "kein Bild"), el("b", {}, selbeSorte(b).map(x => x.kurz).join(" · "))), el("span", { class: "name" }, trennbar(b.titel)));
  const male = () => {
    const l = baeume.filter(b => passt(b) && selbeSorte(b)[0] === b).sort((x, y) => x.tafel.s - y.tafel.s || (y.tafel.f || 0) - (x.tafel.f || 0) || x.id.localeCompare(y.id));
    raster.replaceChildren(...ZEILEN.map(([name, dazu, f]) => {
      const z = l.filter(b => f(b.tafel.f)); if (!z.length) return null;
      return el("section", { "aria-label": gross(name) }, el("h2", {}, gross(name), dazu && el("small", {}, " " + dazu)), el("div", { class: "zeile" }, SPALTEN.map(([sp, s]) => el("div", { class: "zelle", role: "group", "aria-label": `${name}, ${sp}` }, z.filter(b => s(b.tafel.s)).map(kachel)))));
    }).filter(Boolean)); if (!l.length) raster.replaceChildren(el("p", { class: "leise" }, "Gerade passt kein Baum dazu."));
  };
  const nachbar = (x, von) => { const b = x.baum, d = unterschied(von, b.tafel); return el("li", {}, el("button", { type: "button", class: "nachbar", onclick: () => oeffne(b.id) }, el("span", { class: "kopfzeile" }, el("span", { class: "nr " + b.art }, b.kurz), el("span", { class: "text" }, el("strong", {}, b.titel), el("small", { class: "lang" }, d ? gross(d) : "Gleich eingeordnet"), imZeitraum(b.genussreife, JETZT) && el("small", { class: "jetzt" }, "Jetzt genussreif")), !b.quer && b.kachel && el("img", { class: "klein", src: b.kachel, alt: "", width: 92, height: 46 })), b.quer && querBild(b, true))); };
  function oeffne(id) {
    const b = baum(id), t = b.tafel, gleich = selbeSorte(b), nah = aehnliche(baeume, t, b.art).filter(({ baum: x }) => !gleich.includes(x) && x.art === b.art && selbeSorte(x)[0] === x).slice(0, 6); merkeWahl(id);
    bogen.replaceChildren(el("div", { class: "bogenkopf" }, el("h2", { id: "bogentitel" }, b.titel), el("button", { type: "button", class: "zu", "aria-label": "Schließen", onclick: () => bogen.close() }, "×")),
      ...[b.quer ? querBild(b, true) : b.bild && el("img", { class: "streifen frucht", src: b.bild.datei, alt: "" }), el("p", { class: "worte" }, gross([t.s_wort, t.f_wort || "Festigkeit nicht beschrieben"].join(" · "))), el("p", {}, b.geschmack), t.hinweis && el("p", { class: "leise" }, t.hinweis),
        b.genussreife?.text && el("p", { class: "leise" }, `Genussreif: ${b.genussreife.text}`), gleich.map(x => el("a", { class: "knopf gross", href: "#/baum/" + x.id }, `Zum Baum ${x.kurz === "?" ? "" : x.kurz}`)),
        nah.length > 0 && [el("h3", {}, "Schmeckt ähnlich"), el("ul", { class: "nachbarn" }, nah.map(x => nachbar(x, t)))]].flat(2).filter(Boolean));
    if (!bogen.open) bogen.showModal(); bogen.scrollTop = 0;
  }
  bogen.addEventListener("close", () => { if (bogen.isConnected) merkeWahl(null); });
  bogen.addEventListener("click", e => { if (e.target === bogen) bogen.close(); });
  const chips = el("div", { class: "chips", role: "group", "aria-label": "Filter" }, TAFELCHIPS.map(([k, t]) => el("button", { type: "button", "aria-pressed": String(tafelArt === k), onclick: e => { tafelArt = k; for (const c of chips.children) c.setAttribute("aria-pressed", String(c === e.currentTarget)); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); male(); } }, t)));
  const ohne = baeume.filter(b => !b.tafel).length;
  inhalt.replaceChildren(el("div", { class: "seite geschmack" }, el("h1", {}, "Was schmeckt dir?"), el("p", {}, "Tippe auf eine Sorte, um sie mit ähnlichen zu vergleichen."), chips,
    el("div", { class: "tafelkopf", "aria-hidden": "true" }, SPALTEN.map(([n]) => el("span", {}, gross(n)))), raster,
    el("details", {}, el("summary", {}, "Wie genau ist das?"), el("p", {}, "Die Plätze sind eine grobe Einordnung nach den Worten der Quellen, keine Messwerte. In jedem Feld stehen die süßeren Sorten weiter oben."), el("p", {}, "Gemeint ist reifes, frisches Obst. Beim Lagern werden viele Äpfel milder und mürber, und Standort und Wetter machen auch etwas aus."), el("p", {}, `Schnittbilder: ${[...new Set(baeume.filter(b => b.quer?.urheber).map(b => `${b.quer.urheber} (${b.quer.lizenz})`))].join("; ")}. Auf der Tafel siehst du Ausschnitte, das ganze Bild und der Nachweis stehen auf der Baumseite.`), ohne > 0 && el("p", {}, `${ohne} Bäume fehlen, weil sie nicht in diese Einteilung passen oder ihre Sorte nicht bekannt ist.`))), bogen);
  male();
  if (wahl && baum(wahl)?.tafel) { oeffne(wahl); requestAnimationFrame(() => raster.querySelector(`[data-id="${CSS.escape(selbeSorte(baum(wahl))[0].id)}"]`)?.scrollIntoView({ block: "center" })); } else if (wahl) merkeWahl(null);
}

/* ---------- Baum ---------- */
const MONATE = ["J", "J", "A", "S", "O", "N", "D", "J", "F", "M", "A", "M"];
function kalender(b) {
  const spur = (z, k) => achse(z).map(([a, n]) => el("i", { class: k, style: `left:${a / .36}%;width:${n / .36}%` }));
  return el("div", { class: "kalender", role: "img", "aria-label": `Kalender von Juni bis Mai. Pflückreife ${b.pflueckreife?.text ?? "unbekannt"}, Genussreife ${b.genussreife?.text ?? "unbekannt"}` },
    el("div", { class: "monate" }, MONATE.map(m => el("span", {}, m))), el("div", { class: "spur" }, spur(b.pflueckreife, "pf")), el("div", { class: "spur" }, spur(b.genussreife, "ge")),
    el("i", { class: "heute", style: `left:${((JETZT - 15 + 36) % 36 + .5) / .36}%` }));
}
const BELEGT = { sorte: "Sortenname", synonyme: "andere Namen", mehrdeutig: "Mehrdeutigkeit", herkunft: "Herkunft", pflueckreife: "Pflückreife", genussreife: "Genussreife", geschmack: "Geschmack", verwendung: "Verwendung", besonderheiten: "Besonderheiten", obstart: "Obstart", tafel: "Platz auf der Geschmackstafel" };
async function ansichtBaum(id) {
  if (!baum(id) && UMZUG[id]) id = UMZUG[id];
  const b = baum(id);
  if (!b) { inhalt.replaceChildren(el("div", { class: "seite" }, el("h1", {}, "Diesen Baum gibt es nicht"), el("p", {}, el("a", { href: "#/liste" }, "Zur Liste aller Bäume")))); return; }
  const fotos = await speicher.fotosVon(id), neuLaden = () => ansichtBaum(id);
  const reif = imZeitraum(b.pflueckreife, JETZT) ? "Jetzt pflückreif" : imZeitraum(b.genussreife, JETZT) ? "Jetzt genussreif" : "";
  const zeile = (t, z) => z && el("div", {}, el("dt", {}, t), el("dd", {}, z));
  const vomBaum = [zeile("Gepflanzt", b.gepflanzt && new Date(b.gepflanzt + "T12:00").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })), zeile("Woher", b.mitgebracht), zeile("Pflege", b.pflege && b.pflege + " (laut Liste)")];
  const allergie = b.besonderheiten?.some(x => /allerg/i.test(x));
  inhalt.replaceChildren(el("article", { class: "baum", "data-id": b.id },
    el("header", { class: "schild " + b.art + (b.kurz.length > 3 ? " lang" : "") },
      el("a", { class: "zurueck", href: "#/ort", onclick: e => { if (history.length > 1 && vorher) { e.preventDefault(); history.back(); } } }, "‹ Zurück"),
      el("p", { class: "grossnr" }, b.kurz), el("h1", {}, trennbar(b.titel)), b.synonyme?.length > 0 && el("p", { class: "auch" }, "auch: " + b.synonyme.join(", ")),
      el("p", {}, [b.obstart === "unbekannt" || b.obstart === b.titel ? null : b.obstart, b.platzText].filter(Boolean).join(" · ")), reif && el("p", { class: "reif" }, reif)),
    bilderStreifen(b, fotos, neuLaden),
    el("div", { class: "seite" },
      b.mehrdeutig?.length > 0 && el("section", { class: "mehrdeutig" }, el("h2", {}, b.mehrdeutig.length > 1 ? "Mehrdeutige Namen" : "Mehrdeutiger Name"), el("ul", {}, b.mehrdeutig.map(m => el("li", {}, el("strong", {}, `„${m.name}“`), " ", m.text)))),
      b.benannt ? [
        (b.pflueckreife || b.genussreife) && el("section", {}, el("dl", { class: "reife" }, el("div", { class: "pf" }, el("dt", {}, "Pflückreife"), el("dd", {}, b.pflueckreife?.text || "keine Angabe gefunden")), el("div", { class: "ge" }, el("dt", {}, "Genussreife"), el("dd", {}, b.genussreife?.text || "keine Angabe gefunden"))), kalender(b)),
        el("dl", { class: "fakten" }, zeile("Geschmack", b.geschmack && [b.geschmack, b.tafel && el("a", { class: "aehnlich", href: "#/geschmack/" + b.id }, "Was schmeckt ähnlich?")]), zeile("Gut für", b.verwendung?.join(", ")), zeile("Herkunft", b.herkunft), vomBaum), querBereich(b),
        b.besonderheiten?.length > 0 && el("section", {}, el("h2", {}, "Besonderheiten"), el("ul", {}, b.besonderheiten.map(x => el("li", {}, x))), allergie && el("p", { class: "leise" }, "Angaben zu Allergien stammen aus Erfahrungsberichten und sind keine medizinische Auskunft.")),
        !b.geschmack && !b.pflueckreife && el("p", {}, "Zu dieser Sorte sind noch keine Infos hinterlegt.")
      ] : [el("p", {}, b.hinweis_ohne_sorte ? b.hinweis_ohne_sorte : b.gelistet ? "Auf der Liste steht dieser Baum ohne Sortenname." : "Dieser Baum steht nicht auf der Sortenliste.", " Wenn du die Sorte kennst, trag sie unten ein."), el("dl", { class: "fakten" }, vomBaum)],
      fotoBereich(b, fotos, neuLaden), notizBereich(b), pruefBereich(b, neuLaden),
      b.quellen?.length > 0 && el("details", {}, el("summary", {}, "Quellen und offene Punkte"),
        el("ul", { class: "quellen" }, b.quellen.map(q => { const u = sichereUrl(q.url); return el("li", {}, u ? el("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, q.titel || u) : q.titel, q.felder?.length > 0 && el("small", {}, "Belegt: " + q.felder.map(f => BELEGT[f] || f).join(", "))); })),
        b.unsicher?.length > 0 && [el("p", {}, "Unsicher oder widersprüchlich:"), el("ul", {}, b.unsicher.map(x => el("li", {}, x)))]))));
}

const bildnachweis = (q, vor) => { if (!q.urheber) return null; const u = sichereUrl(q.seite), l = sichereUrl(q.lizenzUrl), a = (h, t) => h ? el("a", { href: h, target: "_blank", rel: "noopener noreferrer" }, t) : t; return el("small", {}, vor, a(u, q.urheber), ", ", a(l, q.lizenz), q.bearbeitet && ", " + q.bearbeitet); };
/** Querschnitt: überall dieselben sechs Ansichten (Seite, Kelch, Längsschnitt; Seite, Stiel, Querschnitt). streifen = nur die obere Reihe. */
const querBild = (b, streifen) => el("img", { src: b.quer.datei, class: streifen ? "streifen" + (b.quer.ganz ? " ganz" : "") : null, alt: `${b.titel}: Früchte von außen${streifen && !b.quer.ganz ? " und im Längsschnitt" : `, ${b.quer.schnitt || "längs und quer"} aufgeschnitten`}`, loading: "lazy", width: b.quer.b, height: b.quer.h });
function querBereich(b) {
  return b.quer && b.quer.datei !== b.bild?.datei && el("section", { class: "quer" }, el("h2", {}, "Aufgeschnitten"), el("figure", {}, querBild(b), el("figcaption", {}, (b.quer.hinweis || b.quer.massstab) && el("span", {}, [b.quer.hinweis, b.quer.massstab].filter(Boolean).join(" ")), bildnachweis(b.quer, "Bild: "))), b.tafel && el("a", { class: "aehnlich", href: "#/geschmack/" + b.id }, "Mit anderen Sorten vergleichen"));
}
/** Oben: Frucht (eigenes Foto, sonst freies Bild der Sorte) und, sobald vorhanden, der Baum. */
function bilderStreifen(b, fotos, neuLaden) {
  const frucht = bestes(fotos, "frucht"), bm = bestes(fotos, "baum"), eigen = (f, t) => el("figure", {}, el("button", { type: "button", "aria-label": t + " vergrößern", onclick: () => fotoDialog(f, fotos, neuLaden) }, el("img", { src: fotoUrl(f), alt: f.text || `${t} von ${b.titel}` })), el("figcaption", {}, el("strong", {}, t), " ", new Date(f.datum).toLocaleDateString("de-DE")));
  const q = b.bild;
  const frei = q && el("figure", {}, el("img", { src: q.datei, alt: `${q.gemalt ? "Zeichnung" : "Foto"}: Frucht der Sorte ${b.titel}`, class: q.gemalt ? "ganz" : null, style: `--v:${Math.min(2, Math.max(1.2, q.b / q.h)).toFixed(3)}` }),
    el("figcaption", {}, el("strong", {}, q.gemalt ? "Frucht (Zeichnung)" : "Frucht"), q.hinweis && ` ${q.hinweis}`, bildnachweis(q, "Bild: ")));
  const teile = [frucht ? eigen(frucht, "Frucht") : frei, bm && eigen(bm, "Baum")].filter(Boolean);
  if (b.benannt && !frucht && !q) return el("div", {}, bm && el("div", { class: "bilder" }, teile), el("p", { class: "keinbild" }, "Von dieser Sorte gibt es noch kein frei nutzbares Bild. ", b.fotolink && [el("a", { href: b.fotolink.url, target: "_blank", rel: "noopener noreferrer" }, b.fotolink.text), ". "], "Fotografiere eine Frucht, dann erscheint sie hier."));
  return teile.length ? el("div", { class: "bilder" + (teile.length > 1 ? " zwei" : "") }, teile) : null;
}

function fotoBereich(b, fotos, neuLaden) {
  const nimm = art => async e => {
    const d = [...e.target.files]; e.target.value = ""; if (!d.length) return; melde(d.length > 1 ? `${d.length} Fotos werden gespeichert …` : "Foto wird gespeichert …"); let ok = 0, fehler = "";
    for (const f of d) try { await speicher.fotoDazu(b.id, f, art); ok++; } catch (x) { fehler = x.name === "QuotaExceededError" ? "Der Speicher auf dem Gerät ist voll." : x.message; }
    melde(fehler ? `${ok} von ${d.length} gespeichert. ${fehler}` : ok > 1 ? `${ok} Fotos gespeichert` : "Foto gespeichert"); spaeterAbgleichen(); neuLaden();
  };
  const wahl = (t, a, k, art) => el("label", { class: "knopf " + k }, t, el("input", { type: "file", accept: "image/*", onchange: nimm(art), ...a }));
  return el("section", {}, el("h2", {}, "Fotos"),
    fotos.length > 0 && el("div", { class: "fotos" }, fotos.map(f => el("button", { type: "button", "aria-label": `Foto vom ${new Date(f.datum).toLocaleDateString("de-DE")} öffnen`, onclick: () => fotoDialog(f, fotos, neuLaden) }, el("img", { src: fotoUrl(f, true), alt: f.text || "" })))),
    el("div", { class: "knoepfe" }, wahl("Baum fotografieren", { capture: "environment" }, "gross", "baum"), wahl("Frucht fotografieren", { capture: "environment" }, "gross", "frucht"), wahl("Aus der Galerie", { multiple: true }, "", "baum")),
    el("p", { class: "leise" }, ort && merke.get("schluessel") ? "Fotos werden automatisch hochgeladen und sind dann für alle sichtbar. Bitte keine Menschen fotografieren." : ort ? "Neue Fotos liegen erst nur auf diesem Gerät. Zum Teilen unter „Mehr“ das Hochladen freischalten." : "Fotos bleiben auf diesem Gerät. Unter „Mehr“ kannst du sie sichern und weitergeben."));
}
function fotoDialog(f, fotos, neuLaden) {
  const text = el("input", { type: "text", value: f.text || "", maxlength: 200, placeholder: "z. B. Früchte Anfang Oktober", "aria-label": "Bildunterschrift" });
  const art = el("select", { "aria-label": "Was zeigt das Foto?" }, [["baum", "Zeigt den Baum"], ["frucht", "Zeigt die Frucht"], ["anderes", "Zeigt etwas anderes"]].map(([k, n]) => el("option", { value: k, selected: k === artVon(f) }, n)));
  let geloescht = false, titel = !!f.titel;
  const weg = el("button", { type: "button", class: "gefahr", onclick: async () => { if (!weg.dataset.sicher) { weg.dataset.sicher = 1; weg.textContent = "Wirklich löschen?"; return; } await speicher.fotoLoeschen(f); geloescht = true; d.close(); melde("Foto gelöscht"); } }, "Löschen");
  const d = el("dialog", { class: "foto", onclose: async () => {
    d.remove(); if (!geloescht && (text.value !== (f.text || "") || art.value !== artVon(f) || titel !== !!f.titel)) {
      if (titel) for (const x of fotos) if (x.id !== f.id && x.titel && artVon(x) === art.value) await speicher.fotoSpeichern({ ...x, titel: false });
      await speicher.fotoSpeichern({ ...f, text: text.value, art: art.value, titel });
    } spaeterAbgleichen(); neuLaden(); } },
    el("img", { src: fotoUrl(f), alt: f.text || "Foto" }), el("p", {}, new Date(f.datum).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })), el("div", { class: "felder" }, text, art),
    el("div", { class: "knoepfe" }, el("button", { type: "button", class: "gross", onclick: () => d.close() }, "Fertig"), el("button", { type: "button", onclick: () => { titel = true; d.close(); melde("Wird oben gezeigt"); } }, "Oben zeigen"), weg));
  document.body.append(d); d.showModal();
}
function notizBereich(b) {
  let uhr; const sichern = async t => { clearTimeout(uhr); b.e = await speicher.aendere(b.id, { notiz: t.value.trim() || null }); spaeterAbgleichen(); };
  return el("section", {}, el("h2", {}, el("label", { for: "notiz" }, "Notizen")), el("textarea", { id: "notiz", rows: 3, value: b.e.notiz || "", placeholder: "Schnitt, Ertrag, Krankheiten …", oninput: e => { clearTimeout(uhr); const t = e.target; uhr = setTimeout(() => sichern(t), 600); }, onchange: e => sichern(e.target) }));
}
function pruefBereich(b, neuLaden) {
  const s = async f => { await speicher.aendere(b.id, f); await ladeBaeume(); spaeterAbgleichen(); neuLaden(); }, wahl = el("div", { hidden: sorteOffen !== b.id }); sorteOffen = null;
  const pos = ortung.pos, ohneStelle = b.lat == null, da = pos && !ohneStelle && abstand(pos, b) < 30;
  const sorten = [...basis.values()].filter(x => x.sorte).sort((a, c) => a.sorte.localeCompare(c.sorte, "de"));
  const aus = el("select", { "aria-label": "Sorte aus der Liste" }, el("option", { value: "" }, "Sorte von der Liste wählen"), sorten.map(x => el("option", { value: x.id, selected: b.e.sorteVon === x.id }, `${x.sorte} (${x.id})`)));
  const frei = el("input", { type: "text", maxlength: 80, value: b.e.sorteFrei || "", placeholder: "oder anderen Namen eintragen", "aria-label": "Anderer Sortenname" });
  const art = el("select", { "aria-label": "Obstart" }, ["Apfel", "Birne", "Pflaume", "Süßkirsche", "Sauerkirsche", "Pfirsich", "Quitte", "Walnuss", "Esskastanie", "Mispel", "Speierling", "unbekannt"].map(a => el("option", { selected: a === (b.e.obstart || "Apfel") }, a)));
  wahl.append(el("div", { class: "felder" }, aus, frei, art), el("div", { class: "knoepfe" }, el("button", { type: "button", class: "gross", onclick: () => {
    const n = frei.value.trim(); if (!n && !aus.value) return melde("Wähle eine Sorte oder trage einen Namen ein.");
    s(n ? { sorteFrei: n, obstart: art.value, sorteVon: null, bestaetigt: new Date().toISOString() } : { sorteVon: aus.value, sorteFrei: null, obstart: null, bestaetigt: new Date().toISOString() }); melde("Sorte gespeichert");
  } }, "Sorte speichern")));
  const ok = b.e.bestaetigt && b.benannt;
  const satz = ohneStelle ? "Wo dieser Baum steht, ist noch nicht eingetragen. Geh hin und tippe auf „Stelle eintragen“." : ok ? `Vor Ort geprüft am ${new Date(b.e.bestaetigt).toLocaleDateString("de-DE")}.` : !b.benannt ? "Sorte noch nicht bekannt." : b.zuordnung === "unsicher" ? `Noch nicht vor Ort geprüft, und hier besonders unsicher: ${b.zuordnung_grund}.` : b.nord ? "Vor Ort eingetragen, steht nicht auf der Liste." : "Noch nicht vor Ort geprüft. Der Platz ist aus Liste und Luftbild abgeleitet.";
  return el("section", { class: "pruefen" + (ok ? " ok" : "") }, el("h2", {}, ohneStelle ? "Stelle fehlt noch" : "Steht hier wirklich dieser Baum?"), el("p", {}, satz, b.geaendert && b.listenname ? ` ${b.nord ? "Eingetragen war hier" : "Auf der Liste steht hier"} „${b.listenname}“.` : ""),
    el("div", { class: "knoepfe" },
      !ok && !ohneStelle && b.benannt && el("button", { type: "button", onclick: () => { s({ bestaetigt: new Date().toISOString() }); melde("Danke, als geprüft gemerkt"); } }, "Ja, stimmt"),
      el("button", { type: "button", onclick: () => { wahl.hidden = !wahl.hidden; } }, b.benannt ? "Andere Sorte" : "Sorte eintragen"),
      el("button", { type: "button", onclick: () => { platzieren = { id: b.id }; location.hash = "#/ort"; setTimeout(() => ohneStelle ? karte.zeigeBlock() : karte.zeige(b, 2)); } }, ohneStelle ? "Stelle eintragen" : "Position ändern"),
      da && el("button", { type: "button", onclick: () => melde(ortung.gleicheAb(b) ? "GPS für 20 Minuten abgeglichen" : "Dafür bist du zu weit weg") }, "Ich stehe hier: GPS abgleichen"),
      (b.geaendert || b.verschoben) && !b.e.neu && zurueckKnopf(b), entfernKnopf(b)), wahl,
    b.e.gps && el("p", { class: "leise" }, `Position per GPS gemessen, auf etwa ${b.e.gps} m genau.`));
}
function entfernKnopf(b) {
  const k = el("button", { type: "button", class: "gefahr", onclick: async () => {
    if (!k.dataset.sicher) { k.dataset.sicher = 1; k.textContent = "Wirklich entfernen?"; return; }
    await speicher.aendere(b.id, { entfernt: true }); await ladeBaeume(); spaeterAbgleichen(); melde("Entfernt. Unter „Mehr“ kannst du ihn zurückholen."); location.hash = "#/ort";
  } }, "Baum entfernen"); return k;
}
function zurueckKnopf(b) {
  const k = el("button", { type: "button", class: "gefahr", onclick: async () => {
    if (!k.dataset.sicher) { k.dataset.sicher = 1; k.textContent = "Wirklich zurücksetzen?"; return; }
    await speicher.aendere(b.id, { sorteVon: null, sorteFrei: null, obstart: null, lat: null, lon: null, gps: null, bestaetigt: null }); await ladeBaeume(); spaeterAbgleichen(); zeige();
  } }, "Auf Liste zurücksetzen"); return k;
}

/* ---------- Mehr ---------- */
async function ansichtMehr() {
  const fotos = await speicher.alleFotos(), geprueft = baeume.filter(b => b.e.bestaetigt).length;
  const datei = el("input", { type: "file", accept: "application/json,.json", onchange: async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const r = await speicher.spieleEin(f); await ladeBaeume(); melde(`Eingespielt: ${r.baeume} Bäume, ${r.fotos} Fotos`); ansichtMehr(); } catch (x) { melde(x.message); } } });
  inhalt.replaceChildren(el("div", { class: "seite" }, el("h1", {}, "Mehr"),
    el("section", {}, el("h2", {}, "Deine Daten"), el("p", {}, `${fotos.length} Fotos, ${geprueft} von ${baeume.length} Bäumen vor Ort geprüft. ${ort && merke.get("schluessel") ? "Hochgeladenes bleibt auf GitHub erhalten." : "Deine Änderungen liegen nur auf diesem Gerät. Sichere sie nach jedem Besuch, denn der Browser kann sie löschen, wenn du die Seite länger nicht nutzt."}`),
      el("div", { class: "knoepfe" }, el("button", { type: "button", class: "gross", onclick: async () => { ladeHerunter(await speicher.sichere(), `bauerwiese-${new Date().toISOString().slice(0, 10)}.json`); melde("Sicherung erstellt"); } }, "Sicherung speichern"), el("label", { class: "knopf" }, "Sicherung einspielen", datei))),
    gemeinsamBereich(await offene()),
    entfernte.length > 0 && el("section", {}, el("h2", {}, "Entfernte Bäume"), el("ul", { class: "entfernt" }, entfernte.map(b => el("li", {}, el("span", {}, `${b.titel} (${b.gelistet ? b.kurz : b.id})`), el("button", { type: "button", onclick: async () => { await speicher.aendere(b.id, { entfernt: null }); await ladeBaeume(); spaeterAbgleichen(); melde("Wieder da"); ansichtMehr(); } }, "Zurückholen"))))),
    el("section", {}, el("h2", {}, "Schilder mit QR-Code"), el("p", {}, "Am sichersten erkennt man einen Baum an einem Schild. Der Code öffnet direkt die richtige Seite."), el("a", { class: "knopf", href: "#/schilder" }, "Schilder drucken")),
    el("section", {}, el("h2", {}, "Zu Hause ausprobieren"), el("p", {}, ortung.demo ? "Der Demo-Standort ist an." : "Tu so, als stündest du auf der Wiese."),
      el("button", { type: "button", onclick: () => { if (ortung.demo) { ortung.stopp(); ansichtMehr(); } else { const l = baeume.filter(x => x.lat != null), b = l[Math.floor(Math.random() * l.length)]; ortung.demoAn({ lat: b.lat + 1.5e-5, lon: b.lon - 1e-5, acc: 5 }); location.hash = "#/ort"; } } }, ortung.demo ? "Demo beenden" : "Demo-Standort einschalten")),
    el("section", {}, el("h2", {}, "Aufs Handy legen"), el("p", {}, "iPhone: Teilen, dann „Zum Home-Bildschirm“. Android: Menü, dann „App installieren“. Nach dem ersten Öffnen läuft die Seite auch ohne Netz.")),
    ortung.abgleich && el("section", {}, el("h2", {}, "GPS-Abgleich"), el("button", { type: "button", onclick: () => { ortung.abgleichWeg(); ansichtMehr(); } }, "Abgleich verwerfen")),
    el("p", { class: "leise" }, `Karte: ${daten.karte.quelle}. Datenstand ${new Date(daten.stand).toLocaleDateString("de-DE")}.`)));
}
function gemeinsamBereich(offen) {
  const k = merke.get("schluessel"), h = el("h2", {}, "Fotos für alle"); if (!ort) return el("section", {}, h, el("p", {}, "Sobald die Seite auf GitHub Pages liegt, sehen alle Besucher die hochgeladenen Fotos."));
  if (k) return el("section", {}, h, el("p", {}, `Hochladen ist auf diesem Gerät freigeschaltet. ${offen ? `${offen} Änderungen warten.` : "Nichts wartet."}`), netz.fehler && el("p", { class: "fehler" }, netz.fehler),
    el("div", { class: "knoepfe" }, el("button", { type: "button", class: "gross", onclick: async () => { melde("Gleiche ab …"); await abgleichen(true); ansichtMehr(); } }, "Jetzt abgleichen"), el("button", { type: "button", onclick: () => { merke.set("schluessel", null); melde("Schlüssel von diesem Gerät entfernt"); ansichtMehr(); } }, "Schlüssel entfernen")));
  const feld = el("input", { type: "password", autocomplete: "off", placeholder: "github_pat_…", "aria-label": "Zugangsschlüssel" }), [wer, was] = ort.repo.split("/");
  const link = "https://github.com/settings/personal-access-tokens/new?" + new URLSearchParams({ name: "Bauerwiese Fotos", description: `Fotos und Änderungen in ${ort.repo} speichern`, target_name: wer, expires_in: "366", contents: "write" });
  return el("section", {}, h, el("p", {}, "Du siehst alle gemeinsamen Fotos. Zum Hochladen braucht dieses Gerät einmalig einen Zugangsschlüssel von GitHub."),
    el("ol", {}, el("li", {}, el("a", { href: link, target: "_blank", rel: "noopener noreferrer" }, "Schlüssel bei GitHub anlegen")), el("li", {}, `Dort „Only select repositories“ und nur „${was}“ wählen.`), el("li", {}, "Schlüssel kopieren und hier einfügen.")),
    el("div", { class: "felder" }, feld, el("button", { type: "button", class: "gross", onclick: async () => {
      const s = feld.value.trim(); if (!s) return melde("Füge zuerst den Schlüssel ein."); melde("Prüfe Schlüssel …");
      try { merke.set("zweig", await new Github(ort, s).pruefe()); merke.set("schluessel", s); await abgleichen(true); ansichtMehr(); } catch (x) { melde(x.message); } } }, "Hochladen freischalten")),
    el("p", { class: "leise" }, "Fotos, Notizen und Korrekturen von diesem Gerät sind danach für jeden sichtbar, der die Seite öffnet. Der Schlüssel bleibt auf diesem Gerät und gilt nur für dieses eine Repository."));
}
function ansichtSchilder() {
  const lokal = /^(localhost|127\.|\[::1\])/.test(location.host), start = lokal ? "" : location.origin + location.pathname, blatt = el("div", { class: "blatt" }), warn = el("p", { class: "leise" });
  const male = u => {
    const ok = /^https:\/\/.+/.test(u); warn.textContent = ok ? "" : "Trage erst die https-Adresse ein, unter der die Seite später erreichbar ist. Sonst führen die Codes ins Leere.";
    druck.disabled = !ok; blatt.replaceChildren(...(ok ? baeume.map(b => { const q = el("div", { class: "qr" }); q.innerHTML = qrSvg(u.split("#")[0] + "#/baum/" + b.id); return el("div", { class: "etikett " + b.art }, q, el("div", {}, el("b", {}, b.kurz === "?" ? b.id : b.kurz), el("strong", {}, b.titel), el("small", {}, b.obstart === "unbekannt" ? "" : b.obstart))); }) : []));
  };
  const druck = el("button", { type: "button", class: "gross", onclick: () => print() }, "Drucken");
  inhalt.replaceChildren(el("div", { class: "seite schilder" }, el("div", { class: "nichtdrucken" }, el("p", {}, el("a", { href: "#/mehr" }, "‹ Zurück")), el("h1", {}, "Schilder drucken"),
    el("label", {}, "Adresse der Seite", el("input", { type: "url", value: start, placeholder: "https://…", oninput: e => male(e.target.value.trim()) })), warn, druck), blatt)); male(start);
}

/* ---------- Start ---------- */
let vorher = "", lauf = 0;
async function zeige() {
  const nr = ++lauf; aufraeumen?.(); aufraeumen = null; for (const u of urls.splice(0)) URL.revokeObjectURL(u);
  const [, ort = "ort", id] = (location.hash || "#/ort").split("/"); if (ort !== "ort") platzieren = null;
  document.body.dataset.ansicht = ort;
  for (const a of document.querySelectorAll("#leiste a")) a.toggleAttribute("aria-current", a.getAttribute("href") === "#/" + ort);
  const f = { ort: ansichtOrt, liste: () => ansichtListe(id), geschmack: () => ansichtGeschmack(decodeURIComponent(id || "")), baum: () => ansichtBaum(decodeURIComponent(id || "")), mehr: ansichtMehr, schilder: ansichtSchilder }[ort] || ansichtOrt;
  const r = await f(); if (typeof r === "function") { if (nr === lauf) aufraeumen = r; else r(); }
  if (ort !== "ort") scrollTo(0, 0); vorher = location.hash;
}
async function start() {
  try {
    const a = await fetch("daten/baeume.json"); if (!a.ok) throw new Error("HTTP " + a.status); daten = await a.json();
    basis = new Map(daten.baeume.map(b => [b.id, b])); daten.mitte = { lat: daten.karte.lat0, lon: daten.karte.lon0 }; await ladeBaeume(); await korrigiereEinmal(); if (await zieheUm()) melde("Deine Einträge sind an die neue Baumliste angepasst.");
    if (param.get("demo")) { const [lat, lon, acc] = param.get("demo").split(",").map(Number); if (isFinite(lat) && isFinite(lon)) ortung.demoAn({ lat, lon, acc: acc || 5 }); }
    addEventListener("hashchange", zeige); await zeige(); addEventListener("online", () => abgleichen()); abgleichen();
  } catch (x) { console.error(x); inhalt.replaceChildren(el("div", { class: "seite" }, el("h1", {}, "Die Seite konnte nicht laden"), el("p", {}, "Prüfe die Verbindung und lade neu. Im privaten Modus sperren manche Browser den Speicher, dann hilft ein normales Fenster."))); }
}
start();
const lokal = /^(localhost|127\.)/.test(location.hostname);
if ("serviceWorker" in navigator && (!lokal || param.has("sw"))) navigator.serviceWorker.register("sw.js").catch(e => console.warn("Offline-Modus nicht verfügbar:", e.message));
