/* NET GEX FONDEO NQ · ESTADÍSTICA SEGÚN NOTICIAS DE ALTO IMPACTO (EE. UU., por la mañana) */
(()=>{
  // Calendario de noticias de alto impacto. am = datos de las 8:30 ET · diez = datos de las 10:00 ET
  // Fuentes: calendarios oficiales BLS, BEA, Census, ISM. Ampliar cada mes.
  const NEWS = {
    "2026-08-25":["diez","Confianza del consumidor"],
    "2026-08-26":["am","PIB + PCE"],
    "2026-08-28":["diez","Warsh (Jackson Hole)"],
    "2026-09-01":["diez","ISM manufacturero + JOLTS"],
    "2026-09-03":["diez","ISM servicios"],
    "2026-09-04":["am","NFP"],
    "2026-09-10":["am","PPI"],
    "2026-09-11":["am","CPI"],
    "2026-09-16":["am","Ventas minoristas"],
    "2026-09-29":["diez","JOLTS + Confianza del consumidor"],
    "2026-09-30":["am","PCE + PIB"],
    "2026-10-01":["diez","ISM manufacturero"],
    "2026-10-02":["am","NFP"],
    "2026-10-05":["diez","ISM servicios"],
    "2026-10-14":["am","CPI"],
    "2026-10-15":["am","PPI + Ventas minoristas"],
    "2026-10-27":["diez","Confianza del consumidor"],
    "2026-10-29":["am","PIB adelantado + PCE"],
    "2026-10-30":["am","ECI"],
    "2026-11-02":["diez","ISM manufacturero"],
    "2026-11-03":["diez","JOLTS"],
    "2026-11-04":["diez","ISM servicios"],
    "2026-11-06":["am","NFP"],
    "2026-11-10":["am","CPI"],
    "2026-11-13":["am","PPI"],
    "2026-11-17":["am","Ventas minoristas"],
    "2026-11-24":["diez","Confianza del consumidor"],
    "2026-11-25":["am","PIB + PCE"],
    "2026-12-01":["diez","ISM manufacturero + JOLTS"],
    "2026-12-03":["diez","ISM servicios"],
    "2026-12-04":["am","NFP"],
    "2026-12-10":["am","CPI"],
    "2026-12-15":["am","PPI"],
    "2026-12-16":["am","Ventas minoristas"],
    "2026-12-23":["am","PIB"]
  };
  const KEY = "strikeWallTradesV1";
  const GROUPS = [
    ["none","Sin noticia","var(--muted,#9aa4b2)"],
    ["am","Datos 8:30 (NFP, CPI, PPI, PIB/PCE, ventas)","#4fb3ff"],
    ["diez","Datos 10:00 (ISM, JOLTS, confianza)","#f2bd55"]
  ];

  const anchor = document.querySelector(".strategy-card.netgex");
  if (!anchor) return;
  const box = document.createElement("div");
  box.id = "ngxNewsPanel";
  box.style.cssText = "grid-column:1/-1;margin-top:14px;padding:14px 16px;border:1px solid #8C6531;border-radius:12px;background:rgba(90,63,31,.35)";
  const host = anchor.parentElement;
  host.insertAdjacentElement("afterend", box);

  const money = n => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
  const todayNY = () => new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date());

  let last = null;
  function render(){
    let raw = "[]";
    try { raw = localStorage.getItem(KEY) || "[]"; } catch(e) {}
    if (raw === last) return;
    last = raw;
    let trades = [];
    try { trades = JSON.parse(raw).filter(t => t && t.strategy === "NGX"); } catch(e) {}

    const rows = GROUPS.map(([k,label,col]) => {
      const g = trades.filter(t => ((NEWS[t.date]||[])[0] || "none") === k);
      const w = g.filter(t => (+t.pnl) > 0).length, l = g.filter(t => (+t.pnl) < 0).length;
      const net = g.reduce((s,t) => s + (+t.pnl || 0), 0);
      return {label,col,n:g.length,w,l,net,rate:g.length ? w/g.length*100 : NaN,avg:g.length ? net/g.length : NaN};
    });

    const td = "padding:6px 8px;text-align:right;white-space:nowrap";
    const body = rows.map(r => `<tr>
      <td style="padding:6px 8px;color:${r.col};font-weight:700">${r.label}</td>
      <td style="${td}">${r.n}</td>
      <td style="${td}">${r.w} / ${r.l}</td>
      <td style="${td};font-weight:800">${isNaN(r.rate) ? "—" : r.rate.toFixed(1).replace(".",",") + "%"}</td>
      <td style="${td};color:${r.net >= 0 ? "#38d39f" : "#ff5d5d"}">${money(r.net)}</td>
      <td style="${td}">${isNaN(r.avg) ? "—" : money(r.avg)}</td></tr>`).join("");

    const t = todayNY();
    const next = Object.keys(NEWS).filter(k => k >= t).sort()[0];
    let hoy;
    if (NEWS[t]) {
      hoy = NEWS[t][0] === "diez"
        ? `<b style="color:#f2bd55">Hoy: ${NEWS[t][1]} (10:00 ET)</b> · grupo con peor acierto: riesgo reducido o no operar`
        : `<b style="color:#4fb3ff">Hoy: ${NEWS[t][1]} (8:30 ET)</b> · el dato sale antes de la ventana de la señal`;
    } else {
      hoy = `Hoy sin noticia de alto impacto` + (next ? ` · próxima: ${NEWS[next][1]} (${next.slice(8,10)}/${next.slice(5,7)}, ${NEWS[next][0] === "diez" ? "10:00" : "8:30"} ET)` : "");
    }

    box.innerHTML = `
      <div style="font-weight:800;letter-spacing:.5px;margin-bottom:8px">NET GEX FONDEO NQ · SEGÚN NOTICIAS DE LA MAÑANA</div>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px">
        <thead><tr style="opacity:.75">
          <th style="padding:6px 8px;text-align:left">Tipo de día</th>
          <th style="${td}">Señales</th><th style="${td}">G / P</th><th style="${td}">Win rate</th>
          <th style="${td}">Neto</th><th style="${td}">Promedio</th></tr></thead>
        <tbody>${body}</tbody></table></div>
      <div style="margin-top:10px;font-size:13px">${hoy}</div>
      <div style="margin-top:4px;font-size:12px;opacity:.7">Se clasifica sola por la fecha de cada operación NGX. Noticias de EE. UU. de alto impacto por la mañana (BLS, BEA, Census, ISM).</div>`;
  }
  render();
  setInterval(render, 3000);
})();
