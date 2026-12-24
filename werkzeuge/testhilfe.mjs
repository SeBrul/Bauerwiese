// Gemeinsames für die Browsertests: Testserver mit nachgebauter GitHub-Schnittstelle und ferngesteuertes Chromium (Wegwerf-Profil).
import http from "node:http"; import { spawn } from "node:child_process"; import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs"; import { createHash } from "node:crypto"; import { tmpdir } from "node:os"; import { join, extname, normalize } from "node:path"; import { fileURLToPath } from "node:url";
export const warte = ms => new Promise(r => setTimeout(r, ms)), APP = fileURLToPath(new URL("../app/", import.meta.url));
const TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const sha = x => createHash("sha1").update(x).digest("hex");

/** verzug: so viele ms hinkt die veröffentlichte Seite dem Repository hinterher (wie GitHub Pages). */
export function server(port, { verzug = 0 } = {}) {
  const blobs = new Map(), baeume = new Map([["t0", {}]]), commits = new Map([["c0", { tree: "t0", parents: [] }]]), verlauf = [["c0", 0]], ruf = []; let kopf = "c0", stoer = null;
  const s = http.createServer(async (q, a) => {
    const u = new URL(q.url, "http://x"), teile = []; for await (const t of q) teile.push(t); const koerper = Buffer.concat(teile), j = (c, o) => { a.writeHead(c, { "Content-Type": "application/json" }); a.end(JSON.stringify(o)); };
    if (u.pathname.startsWith("/api-test/")) {
      const w = u.pathname.slice(9), k = (q.headers.authorization || "").replace("Bearer ", ""), schreibt = q.method !== "GET"; ruf.push(q.method + " " + w);
      if (!["gut", "lesend"].includes(k)) return j(401, { message: "Bad credentials" }); if (!w.startsWith("/repos/test/wiese")) return j(404, {}); if (schreibt && k === "lesend") return j(403, {});
      const r = w.slice(17), d = koerper.length ? JSON.parse(koerper) : null;
      if (r === "") return j(200, { default_branch: "main", permissions: { push: k === "gut" } });
      if (r === "/git/ref/heads/main") return j(200, { object: { sha: kopf } });
      if (r.startsWith("/git/commits/")) { const c = commits.get(r.slice(13)); return c ? j(200, { tree: { sha: c.tree } }) : j(404, {}); }
      if (r.startsWith("/contents/")) { const b = baeume.get(commits.get(u.searchParams.get("ref")).tree)[r.slice(10)]; if (!b) return j(404, {}); a.writeHead(200, { "Content-Type": "application/vnd.github.raw+json" }); return a.end(blobs.get(b)); }
      if (r === "/git/blobs") { const b = Buffer.from(d.content, d.encoding === "base64" ? "base64" : "utf8"), h = sha(b); blobs.set(h, b); return j(201, { sha: h }); }
      if (r === "/git/trees") { const n = { ...baeume.get(d.base_tree) }; for (const e of d.tree) { if (e.content != null) { const h = sha(e.content); blobs.set(h, Buffer.from(e.content)); n[e.path] = h; } else if (e.sha === null) { if (!n[e.path]) return j(422, { message: "GitRPC::BadObjectState" }); delete n[e.path]; } else { if (!blobs.has(e.sha)) return j(422, {}); n[e.path] = e.sha; } } const h = sha(JSON.stringify(n)); baeume.set(h, n); return j(201, { sha: h }); }
      if (r === "/git/commits") { const h = sha(JSON.stringify(d) + commits.size); commits.set(h, d); return j(201, { sha: h }); }
      if (r === "/git/refs/heads/main" && q.method === "PATCH") { if (stoer) { const f = stoer; stoer = null; f(); } if (!commits.get(d.sha).parents.includes(kopf)) return j(422, { message: "Update is not a fast forward" }); kopf = d.sha; verlauf.push([kopf, Date.now()]); return j(200, { object: { sha: kopf } }); }
      return j(404, {});
    }
    if (!u.pathname.startsWith("/wiese/")) { a.writeHead(404); return a.end(); }
    const p = decodeURIComponent(u.pathname.slice(6)).replace(/\/$/, "/index.html").slice(1), sichtbar = verlauf.filter(([, t]) => Date.now() - t >= verzug || t === 0).at(-1)[0];
    if (p.startsWith("gemeinsam/")) { const h = baeume.get(commits.get(sichtbar).tree)[p]; if (!h) { a.writeHead(404); return a.end(); } a.writeHead(200, { "Content-Type": TYP[extname(p)] }); return a.end(blobs.get(h)); }
    const f = normalize(join(APP, p)); if (!f.startsWith(APP) || !existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { "Content-Type": TYP[extname(f)] || "application/octet-stream" }); a.end(readFileSync(f));
  });
  return new Promise(ok => s.listen(port, "127.0.0.1", () => ok({
    stopp: () => { s.closeAllConnections(); s.close(); }, ruf, commits: () => verlauf.length - 1, dateien: () => Object.keys(baeume.get(commits.get(kopf).tree)), stand: () => { const h = baeume.get(commits.get(kopf).tree)["gemeinsam/stand.json"]; return h ? JSON.parse(blobs.get(h)) : null; },
    /** Beim nächsten Hochladen drängelt sich ein fremder Commit dazwischen. */
    draengle: () => { stoer = () => { const alt = baeume.get(commits.get(kopf).tree), st = alt["gemeinsam/stand.json"] ? JSON.parse(blobs.get(alt["gemeinsam/stand.json"])) : { version: 0, baeume: {}, fotos: {} }; st.version++; st.baeume["1-1"] = { id: "1-1", notiz: "vom Dritten", geaendert: new Date().toISOString() }; const t = JSON.stringify(st), h = sha(t); blobs.set(h, Buffer.from(t)); const n = { ...alt, "gemeinsam/stand.json": h }, th = sha(JSON.stringify(n)); baeume.set(th, n); commits.set("fremd", { tree: th, parents: [kopf] }); kopf = "fremd"; verlauf.push([kopf, Date.now()]); }; }
  })));
}

export async function chromium(dbg) {
  const prof = mkdtempSync(join(tmpdir(), "bw-")), p = spawn(process.env.CHROME || "/Applications/Chromium.app/Contents/MacOS/Chromium", ["--headless=new", "--remote-debugging-port=" + dbg, "--user-data-dir=" + prof, "--no-first-run", "about:blank"], { stdio: "ignore" });
  let v; for (let i = 0; i < 80 && !v; i++) { await warte(100); try { v = await (await fetch(`http://127.0.0.1:${dbg}/json/version`)).json(); } catch {} } if (!v) throw new Error("Chromium startet nicht");
  const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const auf = new Map(), fehler = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown") fehler.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.method === "Log.entryAdded" && d.params.entry.source === "security") fehler.push(d.params.entry.text); auf.get(d.id)?.(d); };
  const cdp = (method, params = {}, sessionId) => new Promise((ok, nein) => { const id = ++n; auf.set(id, d => { auf.delete(id); d.error ? nein(new Error(method + ": " + d.error.message)) : ok(d.result); }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return {
    fehler, stopp: async () => { p.kill(); await warte(500); rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); },
    /** Eigenes Gerät: getrennter Speicher */
    async geraet({ breit = 390, hoch = 844 } = {}) {
      const { browserContextId } = await cdp("Target.createBrowserContext"), { targetId } = await cdp("Target.createTarget", { url: "about:blank", browserContextId }), { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true }), c = (m, x) => cdp(m, x, sessionId);
      await c("Page.enable"); await c("Runtime.enable"); await c("Log.enable"); await c("Emulation.setDeviceMetricsOverride", { width: breit, height: hoch, deviceScaleFactor: 2, mobile: breit < 600 });
      const js = async e => { const r = await c("Runtime.evaluate", { expression: `(async()=>{${/^\s*(return|const|let|await|for)\b/.test(e) ? e : "return " + e}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "JS-Fehler"); return r.result.value; };
      const bis = async (e, ms = 6000) => { const t = Date.now(); for (;;) { let r; try { r = await js(e); } catch (x) { if (Date.now() - t > ms) throw x; } if (r) return r; if (Date.now() - t > ms) return false; await warte(80); } };
      return { cdp: c, js, bis, geh: async u => { await c("Page.navigate", { url: u }); await warte(250); }, bild: async f => writeFileSync(f, Buffer.from((await c("Page.captureScreenshot", { format: "png" })).data, "base64")), pdf: async f => writeFileSync(f, Buffer.from((await c("Page.printToPDF", { printBackground: true, paperWidth: 8.27, paperHeight: 11.69 })).data, "base64")),
        ort: async (lat, lon, acc) => { await cdp("Browser.grantPermissions", { permissions: ["geolocation"], browserContextId }); await c("Emulation.setGeolocationOverride", { latitude: lat, longitude: lon, accuracy: acc }); } };
    }
  };
}
export function pruefer() { let schlecht = 0; const f = (n, ok, x = "") => { console.log(ok ? "ok" : "FEHLER", n, x === "" ? "" : `(${x})`); if (!ok) { schlecht++; throw new Error("erster Fehler: " + n); } return ok; }; f.ende = () => { console.log(schlecht ? `${schlecht} FEHLER` : "alles bestanden"); return schlecht ? 1 : 0; }; return f; }
/** Im Browser: ein Testfoto in das n-te Dateifeld legen */
export const FOTO = (n, farbe) => `const k=document.createElement("canvas");k.width=2400;k.height=1800;const x=k.getContext("2d");x.fillStyle="${farbe}";x.fillRect(0,0,2400,1800);x.fillStyle="#fff";x.fillRect(900,600,600,600);const t=new DataTransfer();t.items.add(new File([await new Promise(o=>k.toBlob(o,"image/png"))],"t.png",{type:"image/png"}));const i=document.querySelectorAll("input[type=file]")[${n}];i.files=t.files;i.dispatchEvent(new Event("change"));return true`;
