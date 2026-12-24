import { Glaettung, kursAusLage, versatz, verschiebe, abstand } from "./rechnen.js";

/** GPS + Kompass. Meldet "neu" bei jeder Änderung. */
class Ortung extends EventTarget {
  zustand = "aus"; roh = null; pos = null; kurs = null; fehler = ""; abgleich = null; demo = false;
  #wache = null; #glatt = new Glaettung(); #kompassAn = false; #letzterKurs = 0;

  start() {
    if (this.#wache != null || this.demo) return;
    if (!window.isSecureContext) return this.#setze("fehler", "Der Standort geht nur über https. Öffne die Seite über eine https-Adresse.");
    if (!navigator.geolocation) return this.#setze("fehler", "Dieses Gerät gibt keinen Standort her.");
    this.#setze("sucht");
    this.#wache = navigator.geolocation.watchPosition(
      p => this.#messung({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }, p.timestamp || Date.now()),
      e => {
        if (e.code === 1) { this.stopp(); this.#setze("fehler", "Standort ist für diese Seite gesperrt. Erlaube ihn in den Browser-Einstellungen und versuche es noch einmal."); }
        else if (!this.pos) this.#setze("sucht", "Noch kein GPS-Signal. Unter dichten Kronen hilft ein Schritt ins Freie.");
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  }
  stopp() { if (this.#wache != null) navigator.geolocation.clearWatch(this.#wache); this.#wache = null; this.#glatt = new Glaettung(); this.pos = this.roh = null; this.demo = false; this.#setze("aus"); }

  /** iOS verlangt dafür einen Fingertipp */
  async kompass() {
    if (this.#kompassAn) return true;
    const D = window.DeviceOrientationEvent; if (!D) return false;
    if (D.requestPermission) { try { if (await D.requestPermission() !== "granted") return false; } catch { return false; } }
    const f = e => {
      let k = null;
      if (typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0) k = e.webkitCompassHeading;
      else if ((e.absolute || e.type === "deviceorientationabsolute") && e.alpha != null) k = kursAusLage(e.alpha, e.beta || 0, e.gamma || 0);
      if (k == null) return;
      const d = ((k - (this.kurs ?? k) + 540) % 360) - 180; this.kurs = ((this.kurs ?? k) + d * 0.25 + 360) % 360;
      if (Date.now() - this.#letzterKurs > 250) { this.#letzterKurs = Date.now(); this.#melde(); }
    };
    addEventListener("deviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", f);
    return this.#kompassAn = true;
  }

  demoAn(p) {
    if (this.#wache != null) navigator.geolocation.clearWatch(this.#wache);
    this.#wache = null; this.demo = true; this.abgleich = null; this.roh = this.pos = { acc: 5, ...p }; this.#setze("da");
  }

  /** Misst im Stand: mittelt sek Sekunden ab dem ersten Signal. meldung(rest, pos) gibt false zurück, um abzubrechen. */
  async messe(sek, meldung) {
    this.start(); let ab = 0;
    for (;;) {
      if (this.zustand === "fehler") throw new Error(this.fehler);
      if (this.pos && !ab) ab = Date.now(); const rest = ab ? Math.ceil(sek - (Date.now() - ab) / 1000) : sek;
      if (!meldung(Math.max(0, rest), this.pos)) return null; if (ab && rest <= 0) return { ...this.pos };
      await new Promise(r => setTimeout(r, 250));
    }
  }

  /** "Ich stehe an diesem Baum": der Restfehler gilt für die ganze Wiese und wird 20 Minuten lang abgezogen. */
  gleicheAb(baum) {
    if (!this.roh || abstand(this.roh, baum) > 30) return false;
    const v = versatz(this.roh, baum); this.abgleich = { ...v, bis: Date.now() + 20 * 60e3, baum: baum.id }; this.#rechne(); return true;
  }
  abgleichWeg() { this.abgleich = null; this.#rechne(); }

  #messung(p, t) { this.roh = this.#glatt.dazu(p, t); this.zustand = "da"; this.fehler = ""; this.#rechne(); }
  #rechne() {
    if (this.abgleich && Date.now() > this.abgleich.bis) this.abgleich = null;
    // Nach dem Abgleich bleibt vor allem das Rauschen: Genauigkeit vorsichtig halbieren, nie unter 3 m.
    if (this.roh) this.pos = this.abgleich ? { ...verschiebe(this.roh, this.abgleich.o, this.abgleich.n), acc: Math.max(3, this.roh.acc / 2) } : this.roh;
    this.#melde();
  }
  #setze(z, f = "") { this.zustand = z; this.fehler = f; this.#melde(); }
  #melde() { this.dispatchEvent(new Event("neu")); }
}
export const ortung = new Ortung();
