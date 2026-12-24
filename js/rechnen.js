// Reine Rechenfunktionen, ohne Browser testbar (werkzeuge/test.mjs).
const R = 6371008.8, rad = Math.PI / 180;

/** Versatz von a nach b in Metern: o = Osten, n = Norden */
export function versatz(a, b) {
  return { o: (b.lon - a.lon) * rad * R * Math.cos(a.lat * rad), n: (b.lat - a.lat) * rad * R };
}
export function abstand(a, b) { const v = versatz(a, b); return Math.hypot(v.o, v.n); }
export function richtung(a, b) { const v = versatz(a, b); return (Math.atan2(v.o, v.n) / rad + 360) % 360; }
export function verschiebe(p, o, n) {
  return { ...p, lat: p.lat + n / R / rad, lon: p.lon + o / (R * Math.cos(p.lat * rad)) / rad };
}

export function zuPixel(k, p) {
  const x = p.lon - k.lon0, y = p.lat - k.lat0;
  return [k.ax[0] * x + k.ax[1] * y + k.ax[2], k.ay[0] * x + k.ay[1] * y + k.ay[2]];
}
export function vonPixel(k, px, py) {
  const [a, b, c] = k.ax, [d, e, f] = k.ay, det = a * e - b * d, u = px - c, v = py - f;
  return { lon: k.lon0 + (e * u - b * v) / det, lat: k.lat0 + (a * v - d * u) / det };
}

/**
 * Bäume nach Wahrscheinlichkeit sortiert. pos: {lat, lon, acc}, kurs: Blickrichtung in Grad oder null.
 * Mit Kurs wird 2,5 m vor der Person gesucht, denn man steht vor dem Baum und nicht im Stamm.
 */
export function kandidaten(baeume, pos, kurs = null) {
  const ziel = kurs == null ? pos : verschiebe(pos, 2.5 * Math.sin(kurs * rad), 2.5 * Math.cos(kurs * rad));
  const s2 = (Math.max(pos.acc || 5, 2) / 1.51) ** 2 + 1 + (kurs == null ? 1.5 : 0.5);
  const l = baeume.filter(b => b.lat != null).map(b => ({ baum: b, m: abstand(pos, b), grad: richtung(pos, b), w: Math.exp(-(abstand(ziel, b) ** 2) / (2 * s2)) }));
  const summe = l.reduce((s, k) => s + k.w, 0);
  for (const k of l) k.p = summe > 1e-12 ? k.w / summe : 0;
  return l.sort((a, b) => b.w - a.w || a.m - b.m);
}

/** Gleitender, genauigkeitsgewichteter Mittelwert; springt neu an, sobald man weitergeht. */
export class Glaettung {
  constructor(fensterMs = 12000) { this.fenster = fensterMs; this.werte = []; }
  dazu(p, t) {
    this.werte = this.werte.filter(w => t - w.t < this.fenster);
    const m = this.mittel();
    if (m && abstand(m, p) > Math.max(4, Math.min(p.acc, 12) * 0.8)) this.werte = [];
    this.werte.push({ ...p, t });
    return this.mittel();
  }
  mittel() {
    if (!this.werte.length) return null;
    let g = 0, lat = 0, lon = 0, acc = Infinity;
    const o = this.werte[0];
    for (const w of this.werte) { const q = 1 / Math.max(w.acc, 1) ** 2; g += q; lat += q * (w.lat - o.lat); lon += q * (w.lon - o.lon); acc = Math.min(acc, w.acc); }
    return { lat: o.lat + lat / g, lon: o.lon + lon / g, acc };
  }
}

/** Blickrichtung aus alpha/beta/gamma (Android, absolut). Klappt flach gehalten und aufrecht. */
export function kursAusLage(alpha, beta, gamma) {
  const a = alpha * rad, b = beta * rad, g = gamma * rad;
  const oben = [-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b)];
  const kamera = [-(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g)), -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g))];
  return (Math.atan2(oben[0] + kamera[0], oben[1] + kamera[1]) / rad + 360) % 360;
}

// Zeitcodes "MM-D": D = 1 Anfang, 2 Mitte, 3 Ende. Dekade 0..35.
export const dekade = c => (parseInt(c.slice(0, 2), 10) - 1) * 3 + parseInt(c.slice(3), 10) - 1;
export const dekadeVon = d => d.getMonth() * 3 + Math.min(2, Math.floor((d.getDate() - 1) / 10));
export function imZeitraum(z, d) {
  if (!z || !z.von || !z.bis) return false;
  const a = dekade(z.von), b = dekade(z.bis);
  return a <= b ? d >= a && d <= b : d >= a || d <= b;
}
/** Abschnitte [start, länge] auf einer Achse von Juni bis Mai (0..36) */
export function achse(z) {
  if (!z || !z.von || !z.bis) return [];
  const a = (dekade(z.von) - 15 + 36) % 36, n = (dekade(z.bis) - dekade(z.von) + 36) % 36 + 1;
  return a + n <= 36 ? [[a, n]] : [[a, 36 - a], [0, a + n - 36]];
}

/** Bäume mit Angabe zu feld ("pflueckreife" oder "genussreife"), nach Beginn ab Juni sortiert. Ohne Beginn zählt das Ende. */
export function nachReife(baeume, feld) {
  const auf = c => (dekade(c) - 15 + 36) % 36, l = baeume.filter(b => b[feld]?.von || b[feld]?.bis).map(b => { const z = b[feld], a = auf(z.von || z.bis); return { b, a, n: z.von && z.bis ? achse(z).reduce((s, x) => s + x[1], 0) : 0 }; });
  return l.sort((x, y) => x.a - y.a || x.n - y.n || x.b.id.localeCompare(y.b.id)).map(x => x.b);
}

/* ---------- Geschmackstafel: s 1 süß … 5 sauer, f 1 weich … 4 knackig, f fehlt = nicht beschrieben ---------- */
export function unterschied(von, zu) {
  const wie = (d, mehr, weniger) => d ? `${Math.abs(d) > 1 ? "deutlich" : "etwas"} ${d > 0 ? mehr : weniger}` : "";
  const t = [wie(zu.s - von.s, "saurer", "süßer"), von.f && zu.f ? wie(zu.f - von.f, "fester", "weicher") : ""].filter(Boolean);
  if (von.f && !zu.f) t.push("Festigkeit nicht beschrieben");
  return t.join(", ");
}
/** Bäume nach Nähe zum Ziel, höchstens zwei Stufen entfernt. Andere Obstarten rücken nach hinten, unbekannte Festigkeit zählt eine Stufe. */
export function aehnliche(baeume, ziel, art = null) {
  return baeume.filter(b => b.tafel).map(b => {
    const t = b.tafel, stufen = Math.abs(t.s - ziel.s) + (!ziel.f && !t.f ? 0 : !ziel.f || !t.f ? 1 : Math.abs(t.f - ziel.f));
    return { baum: b, stufen, rang: stufen + (art && b.art !== art ? 1.5 : 0) };
  }).filter(x => x.stufen <= 2).sort((a, b) => a.rang - b.rang || a.baum.id.localeCompare(b.baum.id));
}
