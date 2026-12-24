/** Baut ein Element. Texte werden immer als Text eingesetzt, nie als HTML. */
export function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "hidden" || k === "disabled" || k === "checked" || k === "value" || k === "selected") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kinder.flat(3).filter(k => k != null && k !== false)); return e;
}
let uhr;
export function melde(text) { const m = document.getElementById("meldung"); m.textContent = text; m.classList.add("da"); clearTimeout(uhr); uhr = setTimeout(() => m.classList.remove("da"), 3500); }
export const metern = m => m < 10 ? `${m.toFixed(0)} m` : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 1e4 ? 1 : 0).replace(".", ",")} km`;
export function sichereUrl(u) { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } }
export function ladeHerunter(blob, name) { const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
