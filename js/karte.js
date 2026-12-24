import { zuPixel, vonPixel } from "./rechnen.js";
import { el } from "./hilfen.js";

/** Kleine Luftbildkarte: schieben, zoomen, Bäume antippen. */
export class Karte {
  constructor(k, { beiBaum }) {
    this.k = k; this.beiBaum = beiBaum; this.z = 0; this.x = 0; this.y = 0; this.zeiger = new Map(); this.marken = [];
    this.bild = el("img", { src: k.bild, alt: "", draggable: false, width: k.breite, height: k.hoehe });
    this.kreis = el("div", { class: "genau", hidden: true }); this.ich = el("div", { class: "ich", hidden: true }, el("i"));
    this.lage = el("div", { class: "marken" }); this.kreuz = el("div", { class: "kreuz", hidden: true });
    this.el = el("div", { class: "karte", role: "group", "aria-label": "Luftbild der Wiese mit allen Bäumen" }, this.bild, this.kreis, this.lage, this.ich, this.kreuz,
      el("div", { class: "zoom" },
        el("button", { type: "button", "aria-label": "Näher", onclick: () => this.zoome(1.6) }, "+"),
        el("button", { type: "button", "aria-label": "Weiter weg", onclick: () => this.zoome(1 / 1.6) }, "−")),
      el("small", { class: "bildquelle" }, "Luftbild: © HVBG, bearbeitet"));
    this.el.addEventListener("pointerdown", e => this.#runter(e)); this.el.addEventListener("pointermove", e => this.#zieh(e));
    for (const t of ["pointerup", "pointercancel"]) this.el.addEventListener(t, e => this.zeiger.delete(e.pointerId));
    this.el.addEventListener("wheel", e => { e.preventDefault(); const r = this.el.getBoundingClientRect(); this.zoome(Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    this.el.addEventListener("click", e => { if (this.gezogen) { e.stopPropagation(); e.preventDefault(); this.gezogen = false; } }, true);
    this.beobachter = new ResizeObserver(() => this.#passe()); this.beobachter.observe(this.el);
  }
  weg() { this.beobachter.disconnect(); }
  #passe() {
    const b = this.el.clientWidth, h = this.el.clientHeight; if (!b || !h) return;
    this.min = Math.min(b / 760, h / 960); // Ausschnitt mit allen Bäumen
    if (this.wunsch) { this.mitte = this.wunsch.m; this.z = this.wunsch.z; this.wunsch = null; this.bewegt = true; }
    else if (!this.bewegt) { this.z = this.min; this.mitte = [510, 645]; }
    this.#ausMitte();
  }
  #ausMitte() { this.x = this.el.clientWidth / 2 - this.mitte[0] * this.z; this.y = this.el.clientHeight / 2 - this.mitte[1] * this.z; this.male(); }
  #halte() {
    const m = [(this.el.clientWidth / 2 - this.x) / this.z, (this.el.clientHeight / 2 - this.y) / this.z];
    this.mitte = [Math.min(this.k.breite, Math.max(0, m[0])), Math.min(this.k.hoehe, Math.max(0, m[1]))]; this.bewegt = true; this.#ausMitte();
  }
  zoome(f, cx = this.el.clientWidth / 2, cy = this.el.clientHeight / 2) {
    const z = Math.min(4, Math.max(this.min, this.z * f)), q = z / this.z; this.x = cx - (cx - this.x) * q; this.y = cy - (cy - this.y) * q; this.z = z; this.#halte();
  }
  zeige(p, z) { const m = zuPixel(this.k, p); if (!this.z) { this.wunsch = { m, z: z || 1 }; return; } this.bewegt = true; this.mitte = m; if (z) this.z = Math.max(this.min, z); this.#ausMitte(); }
  zentrum() { return vonPixel(this.k, ...this.mitte); }
  #runter(e) { if (e.target.closest(".zoom")) return; this.zeiger.set(e.pointerId, [e.clientX, e.clientY]); if (this.zeiger.size === 1) { this.gezogen = false; this.start = [e.clientX, e.clientY]; } }
  #zieh(e) {
    const alt = this.zeiger.get(e.pointerId); if (!alt) return;
    const andere = [...this.zeiger].find(([i]) => i !== e.pointerId)?.[1], neu = [e.clientX, e.clientY];
    if (!this.gezogen && !andere && Math.hypot(neu[0] - this.start[0], neu[1] - this.start[1]) < 7) return;
    if (!this.gezogen) { this.gezogen = true; try { this.el.setPointerCapture(e.pointerId); } catch {} }
    this.zeiger.set(e.pointerId, neu); this.x += (neu[0] - alt[0]) / (andere ? 2 : 1); this.y += (neu[1] - alt[1]) / (andere ? 2 : 1);
    if (andere) {
      const r = this.el.getBoundingClientRect(), d = p => Math.hypot(p[0] - andere[0], p[1] - andere[1]);
      this.zoome(d(neu) / Math.max(d(alt), 1), (neu[0] + andere[0]) / 2 - r.left, (neu[1] + andere[1]) / 2 - r.top);
    } else this.#halte();
  }
  setzeBaeume(liste) {
    this.marken = liste.map(b => {
      const m = el("button", { type: "button", class: `marke ${b.art}${b.benannt ? "" : " offen"}`, "aria-label": `${b.titel}, ${b.platzText}`, onclick: () => this.beiBaum(b.id) }, el("b", {}, b.kurz), el("span", {}, b.titel));
      return { b, m, p: zuPixel(this.k, b) };
    });
    this.lage.replaceChildren(...this.marken.map(m => m.m)); this.male();
  }
  hebeHervor(ids) { for (const { b, m } of this.marken) { const i = ids.indexOf(b.id); m.classList.toggle("treffer", i >= 0); m.classList.toggle("erster", i === 0); } }
  setzeIch(pos, kurs) { this.pos = pos; this.kurs = kurs; this.male(); }
  male() {
    if (!this.z) return;
    this.bild.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.z})`;
    this.lage.classList.toggle("nah", this.z > 1.15); this.lage.classList.toggle("fern", this.z < 0.42);
    for (const { m, p } of this.marken) m.style.transform = `translate(${p[0] * this.z + this.x}px,${p[1] * this.z + this.y}px) translate(-50%,-50%)`;
    this.ich.hidden = this.kreis.hidden = !this.pos;
    if (this.pos) {
      const [a, b] = zuPixel(this.k, this.pos), t = `translate(${a * this.z + this.x}px,${b * this.z + this.y}px)`, r = this.pos.acc / this.k.m_pro_px * this.z;
      this.ich.style.transform = t; this.ich.classList.toggle("kurs", this.kurs != null); this.ich.firstChild.style.transform = `rotate(${this.kurs || 0}deg)`;
      this.kreis.style.transform = t; this.kreis.style.width = this.kreis.style.height = 2 * r + "px"; this.kreis.style.margin = `${-r}px`;
    }
  }
}
