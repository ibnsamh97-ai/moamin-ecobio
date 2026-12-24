/* =====================================================================
   EcoBio AI — «عن المشروع»
   1) قصة الفكرة على مجرى دجلة الحقيقي: عيّنة واحدة ← القمر يقرأ النهر كله ←
      المختبر يثبّت المعنى ← المعالجة. مئات المربّعات تتلوّن وتستدير مع التمرير.
   2) «من أين تأتي البيانات»: كل مصدر وما يصل منه إلى كل أداة، مع نداء حقيقي
      لخوادم المصادر من جهاز الزائر وقياس زمن ردّها الآن.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, L = ECO.live, view = document.getElementById("view-about"); if (!view) return;
  const $ = s => view.querySelector(s), esc = U.esc, ico = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`, reduced = U.reduced;
  const ss = (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, hex = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16));

  /* ---------- 1) القصة على النهر ---------- */
  const ST = { on: false, raf: 0, p: 0, tp: 0, cells: null };
  function layout(cv) {
    const w = cv.clientWidth, h = cv.clientHeight, sm = w < 900, dpr = Math.min(devicePixelRatio || 1, 2); cv.width = w * dpr; cv.height = h * dpr; ST.w = w; ST.h = h; ST.dpr = dpr; ST.sm = sm;
    // مقطع دجلة من بيجي إلى جنوب سامراء، على الشمال أعلى الشاشة
    const T = ECO.TIGRIS, P = []; for (let i = 0; i < T.length - 1; i++) { const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)]; for (let k = 0; k < 24; k++) { const t = k / 24, q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); P.push([q(0), q(1)]); } }
    const R = P.filter(p => p[0] < 35.25 && p[0] > 33.7), la = R.map(p => p[0]), lo = R.map(p => p[1] * Math.cos(34.5 * Math.PI / 180)), y0 = Math.min(...la), y1 = Math.max(...la), x0 = Math.min(...lo), x1 = Math.max(...lo);
    const H = sm ? h * 0.5 : h * 0.78, sc = H / (y1 - y0), cxp = sm ? w * 0.5 : w * 0.27, top = sm ? h * 0.1 : h * 0.13, X = v => cxp + (v - (x0 + x1) / 2) * sc, Y = v => top + (y1 - v) * sc;
    ST.path = R.map((p, i) => [X(lo[i]), Y(la[i])]); ST.g = sm ? 9 : 13; const g = ST.g, seen = new Map(), rnd = U.rng("river-story");
    ST.path.forEach(([x, y], i) => { const f = i / ST.path.length; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const cx = Math.round(x / g) + a, cy = Math.round(y / g) + b, d = Math.hypot(cx * g - x, cy * g - y) / g; if (d > 3.1) continue; const k = cx + "," + cy, o = seen.get(k); if (!o || d < o.d) seen.set(k, { x: cx * g, y: cy * g, d, f, r: rnd(), r2: rnd() }); } });
    ST.cells = [...seen.values()];
    ST.sta = [["بيجي", 34.93, 43.49], ["تكريت", 34.607, 43.69], ["الدور", 34.46, 43.80], ["سامراء", 34.198, 43.885]].map(s => ({ n: s[0], x: X(s[2] * Math.cos(34.5 * Math.PI / 180)), y: Y(s[1]) }));
    ST.sta.forEach(s => { let b = null, bd = 1e9; ST.path.forEach(p => { const d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < bd) { bd = d; b = p; } }); s.x = Math.round(b[0] / g) * g; s.y = Math.round(b[1] / g) * g; });
  }
  function draw(now) {
    const cv = $("#ab-canvas"), c = cv.getContext("2d"), p = ST.p, g = ST.g, C = ECO.COLD, W = hex("#86a9ff"), A = hex("#ecbb55"), G = hex("#35bd88"), B = [30, 52, 110];
    c.setTransform(ST.dpr, 0, 0, ST.dpr, 0, 0); c.clearRect(0, 0, ST.w, ST.h);
    // المجرى خطاً رفيعاً دائماً
    c.beginPath(); ST.path.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.strokeStyle = "rgba(134,169,255,.4)"; c.lineWidth = 1.5; c.stroke();
    const scan = ss(0.4, 1.35, p) * 1.12, lab = ss(1.45, 2, p), tr = ss(2.3, 2.95, p);
    ST.cells.forEach(o => {
      const a = U.clamp((scan - o.f) * 12, 0, 1); if (!a) return; const wat = o.d < 1.05, hot = o.d < 1.9 && Math.sin(o.f * 19) + o.r * 0.7 > 0.86, t = U.clamp(tr * 1.6 - o.r2 * 0.6, 0, 1);
      let col = wat ? W : B; if (hot) { const y = t > 0 ? A.map((v, i) => v + (G[i] - v) * t) : A; col = y; }
      const sz = g * (hot ? 0.92 : wat ? 0.86 : 0.62) * a, rr = hot ? sz / 2 * t : 0, al = wat || hot ? 0.95 : 0.5 * (1 - lab * 0.35);
      c.globalAlpha = a * al; c.fillStyle = `rgb(${col.map(Math.round).join(",")})`; c.beginPath(); if (c.roundRect) c.roundRect(o.x - sz / 2, o.y - sz / 2, sz, sz, rr); else c.rect(o.x - sz / 2, o.y - sz / 2, sz, sz); c.fill();
    });
    c.globalAlpha = 1; if (scan > 0 && scan < 1.1) { const q = ST.path[Math.min(ST.path.length - 1, Math.floor(scan / 1.12 * ST.path.length))]; c.fillStyle = "rgba(134,169,255,.16)"; c.fillRect(0, q[1] - 26, ST.sm ? ST.w : ST.w * 0.54, 26); c.fillStyle = "#dfe8ff"; c.fillRect(0, q[1], ST.sm ? ST.w : ST.w * 0.54, 1.5); }
    ST.sta.forEach((s, i) => { const a = i === 1 ? ss(-0.3, 0.1, p) : lab; if (!a) return; const pu = reduced ? 0 : (now / 1700 + i * 0.2) % 1, r = ST.sm ? 6 : 8; c.globalAlpha = a * (1 - pu) * 0.8; c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath(); c.arc(s.x, s.y, r + pu * 22, 0, 7); c.stroke(); c.globalAlpha = a; c.fillStyle = "#fff"; c.beginPath(); c.arc(s.x, s.y, r, 0, 7); c.fill(); c.fillStyle = "#0a1740"; c.beginPath(); c.arc(s.x, s.y, r * 0.42, 0, 7); c.fill(); c.fillStyle = "#eaf0ff"; c.font = `600 ${ST.sm ? 14 : 17}px "Alexandria", sans-serif`; c.textAlign = "left"; c.direction = "rtl"; c.lineWidth = 5; c.strokeStyle = "#070d20"; c.lineJoin = "round"; c.strokeText(s.n, s.x + g * 3.4, s.y + 6); c.fillText(s.n, s.x + g * 3.4, s.y + 6); }); c.globalAlpha = 1;
  }
  function loop(now) { if (!ST.on || document.hidden) { ST.raf = 0; return; } ST.raf = requestAnimationFrame(loop); ST.p += (ST.tp - ST.p) * (reduced ? 1 : 0.12); draw(now); }
  function scroll() {
    if (document.body.dataset.view !== "about") { ST.on = false; return; } const sec = $("#ab-story"), r = sec.getBoundingClientRect(), mid = innerHeight / 2, st = [...sec.querySelectorAll(".ab-step")].map(e => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; });
    let p = 0; if (st[0] <= mid) { p = st.length - 1; for (let i = 0; i < st.length - 1; i++) if (st[i + 1] > mid) { p = i + (mid - st[i]) / (st[i + 1] - st[i]); break; } } ST.tp = p; ST.on = r.bottom > 0 && r.top < innerHeight; if (ST.on && !ST.raf) ST.raf = requestAnimationFrame(loop);
  }

  /* ---------- 2) خريطة البيانات ---------- */
  const om = "latitude=34.6&longitude=43.68";
  const SRC = [
    { id: "gibs", n: "NASA GIBS", w: "صور يومية للأرض وغازاتها وحرارتها", t: ["earth", "monitor"], img: () => ECO.earth.gibs("VIIRS_NOAA20_CorrectedReflectance_TrueColor", ECO.earth.day(2), { bbox: [43, 34, 44, 35], w: 16, h: 16 }) },
    { id: "s2", n: "Sentinel-2 وLandsat", w: "نطاقات الطيف بدقة 10 و30 م منذ 1984", t: ["space", "twin", "swipe", "districts"], u: "https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-2-l2a", via: "Microsoft Planetary Computer" },
    { id: "cams", n: "Copernicus CAMS", w: "الجسيمات والغازات والغبار كل ساعة", t: ["monitor", "wind", "districts", "analysis"], u: `https://air-quality-api.open-meteo.com/v1/air-quality?${om}&current=pm2_5`, via: "Open-Meteo" },
    { id: "ecmwf", n: "ECMWF", w: "الريح والحرارة، والأرشيف منذ 1940", t: ["wind", "stripes", "districts"], u: `https://api.open-meteo.com/v1/forecast?${om}&current=temperature_2m`, via: "Open-Meteo" },
    { id: "glofas", n: "GloFAS", w: "تصريف دجلة بالمتر المكعب في الثانية", t: ["twin", "districts", "trend"], u: `https://flood-api.open-meteo.com/v1/flood?latitude=34.575&longitude=43.675&daily=river_discharge&forecast_days=1`, via: "Open-Meteo" },
    { id: "tle", n: "CelesTrak", w: "مدارات الأقمار، نسخة كل يوم", t: ["sats", "earth"], file: "tle.json", key: "fetched" },
    { id: "modis", n: "NASA MODIS", w: "الحرائق وشعلات الغاز", t: ["flares", "districts"], file: "flares.json", key: "generated" },
    { id: "eonet", n: "NASA EONET", w: "العواصف والبراكين والحرائق الجارية", t: ["earth"], u: "https://eonet.gsfc.nasa.gov/api/v3/categories" },
    { id: "gbif", n: "GBIF", w: "سجلات الأنواع الحية بصورها", t: ["life"], u: "https://api.gbif.org/v1/species/212" },
    { id: "openalex", n: "OpenAlex", w: "البحوث العالمية واستشهاداتها", t: ["scholar"], u: "https://api.openalex.org/works?per-page=1&select=id" },
    { id: "tu", n: "بحوث جامعة تكريت", w: "دراسات منشورة عن دجلة والمحافظة", t: ["research", "gaps"], own: "محفوظة داخل المنصة" },
    { id: "you", n: "عيّناتك أنت", w: "نتائج مختبرك وصورك", t: ["water", "analyzer", "sorb", "qc", "vision"], own: "تبقى في جهازك" }
  ];
  const PG = {}; let pinged = false;
  function flow() {
    const TT = ECO.TOOLS, tools = [...new Set(SRC.flatMap(s => s.t))].filter(t => TT[t]), hue = t => ((ECO.SECTIONS || []).find(s => s.tools.includes(t)) || {}).hue || "var(--river)";
    $("#ab-src").innerHTML = SRC.map(s => `<li><button type="button" data-s="${s.id}" aria-pressed="false"><b>${s.n}</b><span>${s.w}${s.via ? `، عبر ${s.via}` : ""}</span><small id="pg-${s.id}">${s.own || "لم يُفحص بعد"}</small></button></li>`).join("");
    $("#ab-tools").innerHTML = tools.map(t => `<li><a href="#${t}" data-t="${t}" style="--hue:${hue(t)}">${ico(TT[t].icon)}${esc(TT[t].label)}</a></li>`).join("");
    const wrap = $("#ab-flow"), svg = $("#ab-wires");
    const wires = () => { if (innerWidth < 1000) { svg.innerHTML = ""; return; } const r = wrap.getBoundingClientRect(); svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`); let h = ""; SRC.forEach((s, i) => { const a = $(`[data-s="${s.id}"]`).getBoundingClientRect(); s.t.forEach((t, j) => { const e = $(`[data-t="${t}"]`); if (!e) return; const b = e.getBoundingClientRect(), x1 = a.left - r.left, y1 = a.top + a.height / 2 - r.top, x2 = b.right - r.left + 6, y2 = b.top + b.height / 2 - r.top, m = (x1 + x2) / 2, d = `M${x1.toFixed(1)} ${y1.toFixed(1)}C${m.toFixed(1)} ${y1.toFixed(1)} ${m.toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`; h += `<g data-w="${s.id} ${t}"><path class="wr" d="${d}"/><path class="wp" pathLength="100" style="--d:${((i * 0.37 + j * 0.61) % 3.4).toFixed(2)}s;--h:${hue(t)}" d="${d}"/></g>`; }); }); svg.innerHTML = h; };
    wires(); if (window.ResizeObserver) new ResizeObserver(wires).observe(wrap);
    const lit = (s, t) => { const on = s || t, S = SRC.find(x => x.id === s); wrap.classList.toggle("has-lit", !!on); wrap.querySelectorAll("[data-w]").forEach(g => { const [a, b] = g.dataset.w.split(" "); g.classList.toggle("lit", a === s || b === t); }); wrap.querySelectorAll("[data-s]").forEach(b => { const x = b.dataset.s === s || (t && SRC.find(q => q.id === b.dataset.s).t.includes(t)); b.classList.toggle("lit", !!x); b.setAttribute("aria-pressed", b.dataset.s === s); }); wrap.querySelectorAll("[data-t]").forEach(a => a.classList.toggle("lit", a.dataset.t === t || !!(S && S.t.includes(a.dataset.t)))); };
    let pin = null; wrap.addEventListener("pointerover", e => { if (e.pointerType === "touch") return; const s = e.target.closest("[data-s]"), t = e.target.closest("[data-t]"); if (s) lit(s.dataset.s); else if (t) lit(null, t.dataset.t); }); wrap.addEventListener("pointerleave", () => lit(pin)); wrap.addEventListener("click", e => { const s = e.target.closest("[data-s]"); if (!s) return; pin = pin === s.dataset.s ? null : s.dataset.s; lit(pin); });
    $("#ab-ping").addEventListener("click", ping);
  }
  async function ping() {
    const b = $("#ab-ping"); b.disabled = true; let ok = 0, n = 0; const set = (s, t, c) => { const e = $("#pg-" + s.id); e.textContent = t; e.className = c || ""; };
    await Promise.all(SRC.filter(s => !s.own).map(async s => {
      n++; set(s, "نسأله الآن…", "wait"); const t0 = performance.now();
      try {
        if (s.file) { const d = await L.get(s.file), h = Math.max(0, Math.round((Date.now() - new Date(d[s.key])) / 36e5)); set(s, h < 48 ? `آخر نسخة قبل ${h < 1 ? "أقل من ساعة" : `${h} ساعة`}` : `آخر نسخة قبل ${Math.round(h / 24)} أيام`, "ok"); }
        else { if (s.img) await ECO.earth.image(s.img(), 15000); else { const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); const r = await fetch(s.u, { signal: c.signal, cache: "no-store" }); clearTimeout(t); if (!r.ok) throw 0; } set(s, ((ms) => ms < 100 ? "يعمل، ردّ فوراً" : `يعمل، ردّ خلال ${U.fmt(ms / 1000, 1)} ثانية`)(performance.now() - t0), "ok"); } ok++;
      } catch (e) { set(s, "لا يردّ الآن", "bad"); }
    }));
    $("#ab-ping-t").textContent = `${ok} من ${n} مصادر خارجية تعمل، فُحصت من جهازك الساعة ${new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Baghdad" }).format(new Date())}.`; b.disabled = false;
  }

  ECO.views.about = {
    init() {
      const cv = $("#ab-canvas"), re = () => { if (cv.clientWidth) { layout(cv); if (!ST.raf) draw(0); } }; re(); if (window.ResizeObserver) new ResizeObserver(re).observe(cv); if (document.fonts) document.fonts.ready.then(re);
      let tk = false; addEventListener("scroll", () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; scroll(); }); } }, { passive: true }); document.addEventListener("visibilitychange", () => { if (!document.hidden) scroll(); });
      flow(); const f = $("#ab-flow"), go = () => { if (!pinged) { pinged = true; ping(); } }; if (window.IntersectionObserver) { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); go(); } }); o.observe(f); } else go();
    },
    show() { setTimeout(scroll, 30); }, hide() { ST.on = false; }
  };
})();
