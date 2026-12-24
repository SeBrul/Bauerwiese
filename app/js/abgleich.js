// Gemeinsamer Stand über GitHub. Lesen: gemeinsam/stand.json neben der Seite (für alle, ohne Anmeldung).
// Schreiben: ein Commit über die GitHub-API, nur auf Geräten mit hinterlegtem Zugangsschlüssel.
// Der untere Teil (verschmelze, naechsterStand) ist rein und in werkzeuge/test.mjs geprüft.

const FOTO = ["id", "baum", "datum", "text", "art", "titel", "geaendert"], BAUM = ["id", "sorteVon", "sorteFrei", "obstart", "bestaetigt", "lat", "lon", "gps", "notiz", "neu", "entfernt", "geaendert"];
const nur = (o, f) => Object.fromEntries(f.filter(k => o[k] != null && o[k] !== false).map(k => [k, o[k]]));
const neuer = (a, b) => (a?.geaendert || "") > (b?.geaendert || "");
export const leererStand = () => ({ version: 0, baeume: {}, fotos: {} });
export const gueltig = s => !!s && Number.isInteger(s.version) && typeof s.baeume === "object" && typeof s.fotos === "object" && !Object.keys(s.fotos).some(k => !/^[a-z0-9]+$/i.test(k));

/** Was muss auf dem Gerät geändert werden? oben = auf GitHub angekommen. */
export function verschmelze(stand, baeume, fotos) {
  const b = new Map(baeume.map(x => [x.id, x])), f = new Map(fotos.map(x => [x.id, x])), aus = { baeume: [], fotos: [], fotosWeg: [] };
  for (const [id, r] of Object.entries(stand.baeume)) if (!b.has(id) || neuer(r, b.get(id))) aus.baeume.push({ ...nur(r, BAUM), id, oben: true });
  for (const [id, r] of Object.entries(stand.fotos)) {
    const l = f.get(id); if (l?.geloescht && !l.oben) continue;
    if (!l || neuer(r, l)) aus.fotos.push({ ...(l?.blob ? { blob: l.blob, klein: l.klein } : {}), ...nur(r, FOTO), id, oben: true });
  }
  for (const l of fotos) if (l.oben && !stand.fotos[l.id]) aus.fotosWeg.push(l.id);
  return aus;
}
/** Neuer gemeinsamer Stand aus dem auf GitHub und den offenen Änderungen dieses Geräts; bei Bäumen gewinnt die neuere Änderung. */
export function naechsterStand(stand, baeume, fotos) {
  const n = { version: stand.version + 1, baeume: { ...stand.baeume }, fotos: { ...stand.fotos } }, bilder = [], weg = [];
  for (const b of baeume) if (!b.oben && !neuer(n.baeume[b.id], b)) n.baeume[b.id] = nur(b, BAUM);
  for (const f of fotos) {
    if (f.oben) continue;
    if (f.geloescht) { if (n.fotos[f.id]) { delete n.fotos[f.id]; weg.push(f.id); } continue; }
    if (!stand.fotos[f.id]) { if (!f.blob) continue; bilder.push(f); }
    if (!neuer(n.fotos[f.id], f)) n.fotos[f.id] = nur(f, FOTO);
  }
  return { stand: n, bilder, weg };
}

/** owner/repo aus der Adresse: https://owner.github.io/repo/ */
export function ausAdresse(ort = location) {
  const p = new URLSearchParams(ort.search), lokal = /^(localhost|127\.0\.0\.1)$/.test(ort.hostname);
  if (lokal && p.get("repo")) return { repo: p.get("repo"), api: ort.origin + "/api-test" };
  const m = ort.hostname.match(/^([a-z0-9-]+)\.github\.io$/i); if (!m) return null;
  return { repo: `${m[1]}/${ort.pathname.split("/")[1] || ort.hostname}`, api: "https://api.github.com" };
}

export async function lies() {
  const r = await fetch("gemeinsam/stand.json", { cache: "no-store" }); if (r.status === 404) return leererStand();
  if (!r.ok) throw new Error("Gemeinsamer Stand nicht erreichbar (HTTP " + r.status + ")");
  const s = await r.json(); if (!gueltig(s)) throw new Error("Der gemeinsame Stand ist beschädigt."); return s;
}
const base64 = async blob => { const b = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };

export class Github {
  constructor({ repo, api }, schluessel) { this.wer = repo.split("/")[0]; this.basis = `${api}/repos/${repo}`; this.schluessel = schluessel; }
  async #ruf(weg, methode = "GET", daten, art = "application/vnd.github+json") {
    let r; try { r = await fetch(this.basis + weg, { method: methode, cache: "no-store", headers: { Accept: art, Authorization: "Bearer " + this.schluessel, "X-GitHub-Api-Version": "2022-11-28", ...(daten ? { "Content-Type": "application/json" } : {}) }, body: daten ? JSON.stringify(daten) : undefined }); }
    catch { throw Object.assign(new Error("Kein Netz. Es wird später hochgeladen."), { netz: true }); }
    if (!r.ok) throw Object.assign(new Error(r.status === 401 ? "Der Zugangsschlüssel ist ungültig oder abgelaufen." : r.status === 403 || r.status === 404 ? "Der Zugangsschlüssel darf in diesem Repository nicht schreiben." : `GitHub meldet Fehler ${r.status}.`), { status: r.status });
    return r;
  }
  async pruefe() { const r = await (await this.#ruf("")).json(); if (!r.permissions?.push) throw new Error("Der Zugangsschlüssel darf in diesem Repository nicht schreiben."); return r.default_branch; }
  /** Lädt alles Offene in einem Commit hoch. Gibt den neuen Stand zurück oder null, wenn nichts zu tun war. */
  async schiebe(baeume, fotos, zweig = "main") {
    const hochgeladen = new Map();
    for (let versuch = 0; ; versuch++) {
      const kopf = (await (await this.#ruf(`/git/ref/heads/${zweig}`)).json()).object.sha, commit = await (await this.#ruf(`/git/commits/${kopf}`)).json();
      const alt = await this.#ruf(`/contents/gemeinsam/stand.json?ref=${kopf}`, "GET", null, "application/vnd.github.raw+json").then(r => r.json(), e => { if (e.status === 404) return leererStand(); throw e; });
      if (!gueltig(alt)) throw new Error("Der gemeinsame Stand auf GitHub ist beschädigt.");
      const { stand, bilder, weg } = naechsterStand(alt, baeume, fotos);
      if (JSON.stringify([stand.baeume, stand.fotos]) === JSON.stringify([alt.baeume, alt.fotos])) return alt;
      const baum = [{ path: "gemeinsam/stand.json", mode: "100644", type: "blob", content: JSON.stringify(stand, null, 1) }];
      for (const f of bilder) for (const [name, b] of [[f.id, f.blob], [f.id + "_k", f.klein || f.blob]]) {
        if (!hochgeladen.has(name)) hochgeladen.set(name, (await (await this.#ruf("/git/blobs", "POST", { content: await base64(b), encoding: "base64" })).json()).sha);
        baum.push({ path: `gemeinsam/fotos/${name}.jpg`, mode: "100644", type: "blob", sha: hochgeladen.get(name) });
      }
      for (const id of weg) for (const name of [id, id + "_k"]) baum.push({ path: `gemeinsam/fotos/${name}.jpg`, mode: "100644", type: "blob", sha: null });
      const t = await (await this.#ruf("/git/trees", "POST", { base_tree: commit.tree.sha, tree: baum })).json();
      const c = await (await this.#ruf("/git/commits", "POST", { message: `Wiese: ${bilder.length} neue Fotos, Stand ${stand.version}`, tree: t.sha, parents: [kopf], author: { name: this.wer, email: this.wer + "@users.noreply.github.com" } })).json();
      try { await this.#ruf(`/git/refs/heads/${zweig}`, "PATCH", { sha: c.sha, force: false }); return stand; }
      catch (e) { if (![409, 422].includes(e.status) || versuch >= 3) throw e; } // jemand anderes war schneller: neu aufsetzen
    }
  }
}
