// Aufruf: node werkzeuge/test.mjs   Prüft Rechenkern und Daten.
import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import * as r from "../app/js/rechnen.js"; import { qrMatrix } from "../app/js/qr.js";
const d = JSON.parse(readFileSync(new URL("../app/daten/baeume.json", import.meta.url))), B = d.baeume, k = d.karte; let n = 0; const t = (name, f) => { f(); n++; console.log("ok", name); };
t("58 Bäume, 41 gelistet, IDs eindeutig", () => { assert.equal(B.length, 58); assert.equal(B.filter(b => b.gelistet).length, 41); assert.equal(new Set(B.map(b => b.id)).size, 58); });
t("Reihen laufen in jeder Spalte von Nord nach Süd, unter 8-2 und 8-4 steht je ein Baum ohne Liste", () => { const v = id => B.find(b => b.id === id); for (let p = 1; p <= 6; p++) { const l = B.filter(b => b.platz === p).sort((a, b) => a.reihe - b.reihe); assert.ok(l.every((b, i) => !i || b.lat < l[i - 1].lat), "Spalte " + p); } for (const [a, x] of [["8-2", "X16"], ["8-4", "X17"]]) { const m = r.abstand(v(a), v(x)); assert.ok(v(x).lat < v(a).lat && m > 8 && m < 14 && !v(x).gelistet, x); } });
t("Früh, Lager, Most: nur passende Sorten, früh und Lager schließen sich aus", () => {
  const g = n => B.filter(b => b.gruppen?.includes(n)).map(b => b.id), f = g("frueh"), l = g("lager"), m = g("most"), v = id => B.find(b => b.id === id);
  assert.deepEqual(f, ["5-1", "5-5", "6-2", "7-1", "7-2", "8-1", "8-2", "8-5"]); assert.equal(l.length, 21); assert.ok(!f.some(x => l.includes(x))); assert.ok([...f, ...l].every(x => v(x).obstart === "Apfel"));
  for (const x of l) assert.ok(/^0[2-6]-/.test(v(x).genussreife.bis) || x === "8-6", x); for (const x of f) assert.ok(/^0[7-9]-/.test(v(x).genussreife.von), x);
  assert.deepEqual(m, B.filter(b => b.verwendung?.some(w => /\bmost\b|apfelwein/i.test(w))).map(b => b.id)); assert.equal(m.length, 10);
});
t("Koordinate ↔ Kartenpixel stimmt für jeden Baum (< 0,1 m)", () => { for (const b of B) { const [x, y] = r.zuPixel(k, b); assert.ok(Math.hypot(x - b.px[0], y - b.px[1]) * k.m_pro_px < .1); const z = r.vonPixel(k, x, y); assert.ok(r.abstand(z, b) < .01); } });
t("Genau am Stamm: jeder Baum ist Vorschlag 1", () => { for (const b of B) assert.equal(r.kandidaten(B, { lat: b.lat, lon: b.lon, acc: 4 })[0].baum.id, b.id); });
t("Kompass hilft: zwischen zwei Bäumen entscheidet die Blickrichtung", () => { const a = B.find(b => b.id === "3-3"), c = B.find(b => b.id === "3-4"), m = { lat: (a.lat + c.lat) / 2, lon: (a.lon + c.lon) / 2, acc: 4 }; assert.equal(r.kandidaten(B, m, r.richtung(m, a))[0].baum.id, "3-3"); assert.equal(r.kandidaten(B, m, r.richtung(m, c))[0].baum.id, "3-4"); });
t("Weit weg: keine Division durch null", () => { const l = r.kandidaten(B, { lat: 52, lon: 13, acc: 10 }); assert.ok(l.every(x => x.p === 0 && x.m > 1000)); });
t("Kurs flach und aufrecht", () => { const nah = (a, b) => assert.ok(Math.abs((a - b + 540) % 360 - 180) < 1e-6, `${a} ${b}`); nah(r.kursAusLage(0, 0, 0), 0); nah(r.kursAusLage(270, 0, 0), 90); nah(r.kursAusLage(0, 90, 0), 0); nah(r.kursAusLage(270, 60, 0), 90); nah(r.kursAusLage(180, 80, 0), 180); });
t("Glättung mittelt im Stand und springt beim Gehen", () => { const g = new r.Glaettung(), p = { lat: 50.32, lon: 9.35, acc: 5 }; g.dazu(p, 0); let m = g.dazu(r.verschiebe(p, 2, 0), 1000); assert.ok(Math.abs(r.versatz(p, m).o - 1) < .01); m = g.dazu(r.verschiebe(p, 20, 0), 2000); assert.ok(Math.abs(r.versatz(p, m).o - 20) < .01); });
t("Zeiträume über den Jahreswechsel", () => { const z = { von: "11-1", bis: "03-3" }; assert.ok(r.imZeitraum(z, r.dekadeVon(new Date(2026, 11, 24)))); assert.ok(r.imZeitraum(z, 0)); assert.ok(!r.imZeitraum(z, r.dekadeVon(new Date(2026, 6, 1)))); assert.deepEqual(r.achse(z), [[15, 15]]); assert.deepEqual(r.achse({ von: null, bis: "12-3" }), []); });
t("Kalender bleibt auf der Achse, jede Sorte hat Quelle", () => { for (const b of B.filter(b => b.gelistet)) { assert.ok(b.quellen?.length, b.id); for (const z of [b.pflueckreife, b.genussreife]) for (const [a, l] of r.achse(z)) assert.ok(a >= 0 && a + l <= 36 && l <= 27, b.id); } });
t("QR-Größen", () => { assert.equal(qrMatrix("a").length, 21); assert.throws(() => qrMatrix("x".repeat(400))); });

/* ---------- Abgleich über GitHub ---------- */
import { verschmelze, naechsterStand, leererStand, ausAdresse, gueltig } from "../app/js/abgleich.js";
const T = n => `2026-10-0${n}T10:00:00.000Z`, bild = { size: 1 };
t("Abgleich: neuere Änderung gewinnt, ältere überschreibt nichts", () => {
  const stand = { version: 4, baeume: { a: { id: "a", notiz: "alt", geaendert: T(1) }, b: { id: "b", notiz: "neu", geaendert: T(5) } }, fotos: {} };
  const v = verschmelze(stand, [{ id: "a", notiz: "meins", geaendert: T(2), oben: false }, { id: "b", notiz: "meins", geaendert: T(2), oben: false }], []);
  assert.deepEqual(v.baeume.map(x => [x.id, x.notiz, x.oben]), [["b", "neu", true]]);
  const n = naechsterStand(stand, [{ id: "a", notiz: "meins", geaendert: T(2), oben: false }, { id: "b", notiz: "meins", geaendert: T(2), oben: false }], []);
  assert.equal(n.stand.version, 5); assert.equal(n.stand.baeume.a.notiz, "meins"); assert.equal(n.stand.baeume.b.notiz, "neu"); assert.equal(stand.baeume.a.notiz, "alt");
});
t("Abgleich: offene Fotos bleiben, anderswo gelöschte verschwinden, eigene Löschung kommt nicht zurück", () => {
  const stand = { version: 1, baeume: {}, fotos: { x: { id: "x", baum: "1-1", geaendert: T(1) } } };
  const v = verschmelze(stand, [], [{ id: "offen", oben: false, blob: bild }, { id: "weg", oben: true, blob: bild }, { id: "x", oben: false, geloescht: true, geaendert: T(2) }]);
  assert.deepEqual(v, { baeume: [], fotos: [], fotosWeg: ["weg"] });
  const n = naechsterStand(stand, [], [{ id: "offen", baum: "1-1", oben: false, blob: bild, klein: bild, geaendert: T(2) }, { id: "x", oben: false, geloescht: true, geaendert: T(2) }]);
  assert.deepEqual(Object.keys(n.stand.fotos), ["offen"]); assert.deepEqual(n.weg, ["x"]); assert.equal(n.bilder.length, 1); assert.ok(!("blob" in n.stand.fotos.offen));
});
t("Abgleich: Bildunterschrift ändern lädt das Bild nicht noch einmal hoch und behält das lokale Bild", () => {
  const stand = { version: 1, baeume: {}, fotos: { x: { id: "x", baum: "1-1", text: "neu", geaendert: T(3) } } };
  assert.equal(naechsterStand(stand, [], [{ id: "x", baum: "1-1", text: "neuer", oben: false, geaendert: T(4) }]).bilder.length, 0);
  assert.equal(verschmelze(stand, [], [{ id: "x", oben: true, blob: bild, geaendert: T(1) }]).fotos[0].blob, bild);
});
t("Abgleich: Repository aus der Adresse, Prüfung des Standes", () => {
  const o = u => { const x = new URL(u); return ausAdresse({ hostname: x.hostname, pathname: x.pathname, search: x.search, origin: x.origin }); };
  assert.deepEqual(o("https://wer.github.io/bauerwiese/"), { repo: "wer/bauerwiese", api: "https://api.github.com" }); assert.equal(o("https://wer.github.io/").repo, "wer/wer.github.io");
  assert.equal(o("https://example.org/bauerwiese/?repo=a/b"), null); assert.equal(o("http://localhost:8765/"), null);
  assert.ok(gueltig(leererStand())); assert.ok(!gueltig({})); assert.ok(!gueltig({ version: 1, baeume: {}, fotos: { "../x": {} } }));
});
t("Andere Namen und Mehrdeutigkeiten sind belegt, Verweise auf Bäume stimmen", () => {
  for (const b of B.filter(b => b.gelistet)) {
    const hat = f => b.quellen.some(q => q.felder.includes(f)); if (b.synonyme?.length) assert.ok(hat("synonyme"), b.id + " Namen ohne Quelle"); if (b.mehrdeutig) assert.ok(hat("mehrdeutig"), b.id + " Mehrdeutigkeit ohne Quelle");
    assert.ok(!(b.synonyme || []).includes(b.sorte), b.id); for (const m of b.mehrdeutig || []) for (const [, id] of m.text.matchAll(/(\d-\d)/g)) assert.ok(id !== b.id && B.some(x => x.id === id && x.gelistet), b.id + " verweist auf " + id);
  }
});
t("Geschmackstafel: jede gelistete Sorte eingeordnet und belegt", () => {
  for (const b of B) { if (!b.gelistet) { assert.ok(!b.tafel, b.id); continue; } const f = b.tafel; assert.ok(f && f.s >= 1 && f.s <= 5 && f.s_wort, b.id); assert.ok(f.f === undefined ? !f.f_wort : f.f >= 1 && f.f <= 4 && f.f_wort, b.id); assert.ok(b.quellen.some(q => q.felder.includes("tafel")), b.id + " ohne Quelle"); }
});
t("Ähnliche Bäume: Nähe, Obstart, unbekannte Festigkeit", () => {
  const x = (id, s, f, art = "apfel") => ({ id, art, tafel: { s, f } }), l = [x("a", 3, 3), x("b", 4, 3), x("c", 3, 3, "birne"), x("d", 3), x("e", 5, 4), { id: "f", art: "offen" }];
  assert.deepEqual(r.aehnliche(l, { s: 3, f: 3 }, "apfel").map(y => [y.baum.id, y.stufen]), [["a", 0], ["b", 1], ["d", 1], ["c", 0]]);
  assert.deepEqual(r.aehnliche(l, { s: 3 }).map(y => [y.baum.id, y.stufen]), [["d", 0], ["a", 1], ["c", 1], ["b", 2]]);
  assert.equal(r.unterschied({ s: 3, f: 3 }, { s: 4, f: 1 }), "etwas saurer, deutlich weicher"); assert.equal(r.unterschied({ s: 4, f: 2 }, { s: 2 }), "deutlich süßer, Festigkeit nicht beschrieben"); assert.equal(r.unterschied({ s: 2, f: 2 }, { s: 2, f: 2 }), "");
});
const VOM_NUTZER = ["1-2", "1-4", "4-1", "5-2"]; // auf Wunsch ohne Herkunftsangabe
t("Reifekalender: nach Beginn ab Juni sortiert, jede gelistete Sorte in beiden Ansichten", () => {
  for (const f of ["pflueckreife", "genussreife"]) { const l = r.nachReife(B, f), auf = b => (r.dekade(b[f].von || b[f].bis) + 21) % 36; assert.deepEqual(l.map(b => b.id).sort(), B.filter(b => b.gelistet).map(b => b.id).sort(), f); l.forEach((b, i) => assert.ok(!i || auf(l[i - 1]) <= auf(b), f + b.id)); }
  assert.deepEqual(r.nachReife([{ id: "a", x: { von: "01-1", bis: "04-1" } }, { id: "b", x: { von: "11-1", bis: "02-3" } }, { id: "c", x: { von: null, bis: "12-3" } }, { id: "d", x: { von: "07-1", bis: "07-2" } }, { id: "e" }, { id: "f", x: {} }], "x").map(b => b.id), ["d", "b", "c", "a"]);
});
t("Fremde Bilder: Urheber, Lizenz und Fundstelle bei jedem Bild (außer den vier vom Nutzer), Datei vorhanden", () => {
  for (const b of B) for (const q of [b.bild, b.quer].filter(Boolean)) { if (VOM_NUTZER.includes(b.id)) assert.ok(!q.urheber && !q.seite, b.id); else assert.ok(q.urheber && q.lizenz && (/^https:\/\//.test(q.lizenzUrl) || q.lizenz === "gemeinfrei") && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(q.seite), b.id); assert.ok(readFileSync(new URL("../app/" + q.datei, import.meta.url)).length > 5000, q.datei); }
  assert.deepEqual(B.filter(b => b.quer).map(b => b.id).sort(), Object.keys(JSON.parse(readFileSync(new URL("../recherche/querschnitte.json", import.meta.url)))).sort());
});
console.log(n, "Tests bestanden");
