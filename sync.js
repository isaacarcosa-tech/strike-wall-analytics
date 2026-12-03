/* SINCRONIZACIÓN DE OPERACIONES ENTRE APARATOS (gist secreto de GitHub) */
(()=>{
  const KEY = "strikeWallTradesV1";
  const TOK = "swSyncToken", GID = "swSyncGist", SNAP = "swSyncSnap", DEL = "swSyncDeleted";
  const FILE = "strikewall_sync.json";
  const API = "https://api.github.com";
  const ls = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch(e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch(e) {} },
    del: k => { try { localStorage.removeItem(k); } catch(e) {} }
  };
  const readTrades = () => { try { const a = JSON.parse(ls.get(KEY, "[]")); return Array.isArray(a) ? a : []; } catch(e) { return []; } };

  /* ---------- interfaz ---------- */
  const badge = document.createElement("div");
  badge.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:9999;font:600 12px system-ui,sans-serif;padding:7px 11px;border-radius:999px;background:#1b2230;color:#cfd6e2;border:1px solid #33405a;cursor:pointer;box-shadow:0 4px 14px #0006";
  document.body.appendChild(badge);
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;right:12px;bottom:52px;z-index:9999;width:min(330px,calc(100vw - 24px));font:13px/1.45 system-ui,sans-serif;padding:14px;border-radius:12px;background:#141a24;color:#e6ebf2;border:1px solid #33405a;box-shadow:0 8px 28px #0008;display:none";
  document.body.appendChild(panel);
  badge.onclick = () => { panel.style.display = panel.style.display === "none" ? "block" : "none"; drawPanel(); };

  let status = "", busy = false;
  function setBadge(txt, col){ status = txt; badge.textContent = "☁ " + txt; badge.style.borderColor = col || "#33405a"; }
  function drawPanel(){
    const on = !!ls.get(TOK, "");
    panel.innerHTML = on ? `
      <b>Sincronización activada</b>
      <div style="margin:6px 0 10px;opacity:.8">Tus operaciones se guardan en un gist secreto de tu GitHub y se comparten entre todos los aparatos donde actives esto.</div>
      <div style="opacity:.8">Estado: ${status}</div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button id="swSyncNow" style="flex:1;padding:7px;border-radius:8px;border:0;background:#2f6fed;color:#fff;font-weight:700">Sincronizar ahora</button>
        <button id="swSyncOff" style="padding:7px 10px;border-radius:8px;border:1px solid #444;background:transparent;color:#ccc">Desactivar</button>
      </div>` : `
      <b>Sincronizar Mac ↔ iPhone</b>
      <div style="margin:6px 0 8px;opacity:.85">1. Crea un token de GitHub con permiso <b>gist</b> (sin caducidad):<br>
      <a href="https://github.com/settings/tokens/new?scopes=gist&description=Strike%20Wall%20sync" target="_blank" style="color:#6fb1ff">abrir GitHub para crear el token</a><br>
      2. Pégalo aquí. Haz lo mismo una vez en cada aparato.</div>
      <input id="swSyncTok" type="password" placeholder="ghp_..." autocomplete="off" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #33405a;background:#0d1219;color:#fff">
      <button id="swSyncGo" style="width:100%;margin-top:8px;padding:8px;border-radius:8px;border:0;background:#2f6fed;color:#fff;font-weight:700">Activar sincronización</button>
      <div id="swSyncMsg" style="margin-top:6px;color:#ff8a8a"></div>`;
    const $ = id => panel.querySelector("#" + id);
    if (on) {
      $("swSyncNow").onclick = () => sync(true);
      $("swSyncOff").onclick = () => { [TOK, GID, SNAP, DEL].forEach(ls.del); setBadge("sin sincronizar", "#555"); drawPanel(); };
    } else {
      $("swSyncGo").onclick = async () => {
        const t = $("swSyncTok").value.trim();
        if (!t) return;
        $("swSyncMsg").textContent = "Conectando...";
        try {
          await gh("GET", "/user", null, t);
          ls.set(TOK, t);
          await sync(true);
          drawPanel();
        } catch(e) {
          $("swSyncMsg").textContent = "Token no válido o sin permiso gist.";
        }
      };
    }
  }

  /* ---------- GitHub ---------- */
  async function gh(method, path, body, token){
    const r = await fetch(API + path, {
      method,
      headers: { Authorization: "Bearer " + (token || ls.get(TOK, "")), Accept: "application/vnd.github+json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store"
    });
    if (!r.ok) throw new Error(method + " " + path + " " + r.status);
    return r.status === 204 ? null : r.json();
  }
  async function findGist(){
    let id = ls.get(GID, "");
    if (id) return id;
    for (let page = 1; page <= 5 && !id; page++) {
      const list = await gh("GET", "/gists?per_page=100&page=" + page);
      const g = list.find(x => x.files && x.files[FILE]);
      if (g) id = g.id;
      if (list.length < 100) break;
    }
    if (!id) {
      const g = await gh("POST", "/gists", { description: "Strike Wall Analytics · operaciones (privado)", public: false,
        files: { [FILE]: { content: JSON.stringify({ trades: [], deleted: [], updated: null }) } } });
      id = g.id;
    }
    ls.set(GID, id);
    return id;
  }
  async function readRemote(id){
    const g = await gh("GET", "/gists/" + id);
    const f = g.files[FILE];
    let txt = f.content;
    if (f.truncated) txt = await (await fetch(f.raw_url, { cache: "no-store" })).text();
    try { const d = JSON.parse(txt); return { trades: d.trades || [], deleted: d.deleted || [] }; }
    catch(e) { return { trades: [], deleted: [] }; }
  }

  /* ---------- mezcla ---------- */
  function merge(local, remote){
    let snap = {}; try { snap = JSON.parse(ls.get(SNAP, "{}")); } catch(e) {}
    let dels = new Set(); try { JSON.parse(ls.get(DEL, "[]")).forEach(x => dels.add(x)); } catch(e) {}
    remote.deleted.forEach(x => dels.add(x));
    const L = new Map(local.map(t => [t.id, t])), R = new Map(remote.trades.map(t => [t.id, t]));
    // borrados hechos en este aparato desde la última sincronización
    Object.keys(snap).forEach(id => { if (!L.has(id)) dels.add(id); });
    const out = [], seen = new Set();
    const ids = [...local.map(t => t.id), ...remote.trades.map(t => t.id)];
    for (const id of ids) {
      if (seen.has(id)) continue; seen.add(id);
      if (dels.has(id)) continue;
      const l = L.get(id), r = R.get(id);
      if (l && r) {
        const changedHere = snap[id] !== undefined && JSON.stringify(l) !== snap[id]; // sin historial: manda la nube
        out.push(changedHere ? l : r);
      } else if (l) {
        out.push(l);                       // nuevo en este aparato
      } else if (r) {
        if (snap[id] !== undefined) continue; // existía aquí, ya sincronizado, y otro aparato lo borró
        out.push(r);                       // nuevo de otro aparato
      }
    }
    return { trades: out, deleted: [...dels].slice(-2000) };
  }

  /* ---------- sincronizar ---------- */
  let lastLocal = ls.get(KEY, "[]"), lastPushed = null;
  async function sync(force){
    if (!ls.get(TOK, "") || busy) return;
    busy = true; setBadge("sincronizando...", "#2f6fed");
    try {
      const id = await findGist();
      const remote = await readRemote(id);
      const before = ls.get(KEY, "[]");
      const m = merge(readTrades(), remote);
      const merged = JSON.stringify(m.trades);
      if (merged !== before) {
        ls.set(KEY, merged);
        try { if (typeof loadTrades === "function") loadTrades(); if (typeof renderTrades === "function") renderTrades(); } catch(e) {}
      }
      const now = ls.get(KEY, "[]");
      const payload = JSON.stringify({ trades: JSON.parse(now), deleted: m.deleted, updated: new Date().toISOString() });
      const remoteSame = JSON.stringify(remote.trades) === now && remote.deleted.length === m.deleted.length;
      if (!remoteSame || force) {
        if (payload !== lastPushed) await gh("PATCH", "/gists/" + id, { files: { [FILE]: { content: payload } } });
        lastPushed = payload;
      }
      const snap = {}; JSON.parse(now).forEach(t => snap[t.id] = JSON.stringify(t));
      ls.set(SNAP, JSON.stringify(snap)); ls.set(DEL, JSON.stringify(m.deleted));
      lastLocal = now;
      const n = JSON.parse(now).length;
      setBadge("sincronizado · " + n + " ops · " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }), "#2a8f5a");
    } catch(e) {
      setBadge("error de sincronización", "#b33");
    }
    busy = false;
    if (panel.style.display !== "none") drawPanel();
  }

  if (ls.get(TOK, "")) { setBadge("conectando...", "#2f6fed"); sync(); } else setBadge("sin sincronizar", "#555");
  // cambios en este aparato: subir a los pocos segundos
  setInterval(() => { const cur = ls.get(KEY, "[]"); if (cur !== lastLocal && ls.get(TOK, "")) sync(); }, 3000);
  // cambios de otros aparatos: cada minuto y al volver a la página
  setInterval(() => sync(), 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
  window.addEventListener("focus", () => sync());
})();
