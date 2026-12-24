/* =====================================================================
   EcoBio AI — «صلاح الدين الحية»: أدوات مشتركة لصفحات القسم
   البيانات الثابتة (حرارة 1940، المدارات، تغيّر الماء) ملفات JSON صغيرة
   في data/live/ يحسبها GitHub Actions (etl/live/build.py)، والحية
   (الريح والغبار) تُجلب من Open-Meteo مباشرة.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util;
  const cache = new Map();

  const L = ECO.live = {
    /* ملف من data/live مع ذاكرة داخل الصفحة */
    get(name) {
      if (!cache.has(name)) {
        const p = fetch("data/live/" + name, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
        p.catch(() => cache.delete(name));
        cache.set(name, p);
      }
      return cache.get(name);
    },
    ico: (id, cls) => `<svg${cls ? ` class="${cls}"` : ""} aria-hidden="true"><use href="#${id}"/></svg>`,
    esc: s => U.esc(s == null ? "" : String(s)),
    save(blob, name) {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    },
    csv(name, rows) {
      const q = c => { const s = c == null || (typeof c === "number" && !isFinite(c)) ? "" : String(c); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      L.save(new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }), name);
    },
    /* رسالة خطأ موحّدة داخل الصفحة */
    fail(box, msg) { if (box) box.innerHTML = `<div class="panel lv-fail">${L.ico("i-info")}<p>${L.esc(msg)}</p></div>`; },
    /* تاريخ عربي بأرقام لاتينية */
    day: iso => new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z")),
    dayY: iso => new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z")),
    /* خلية مجرى النهر في شبكة GloFAS (0.05°): من تسع خلايا حول النقطة نأخذ الأعلى تصريفاً،
       لأن أقرب خلية لإحداثية على الضفة كثيراً ما تكون يابسة وتصريفها صفر. مثل etl/geo.py */
    async river(lat, lon) {
      const o = [-0.05, 0, 0.05], c = o.flatMap(a => o.map(b => [+(lat + a).toFixed(3), +(lon + b).toFixed(3)]));
      const r = await fetch(`https://flood-api.open-meteo.com/v1/flood?latitude=${c.map(x => x[0]).join()}&longitude=${c.map(x => x[1]).join()}&daily=river_discharge&past_days=8&forecast_days=3`);
      if (!r.ok) throw new Error("FLOOD"); const j = await r.json(); let best = null;
      (Array.isArray(j) ? j : [j]).forEach((x, i) => { const q = x.daily.river_discharge.filter(U.isNum); if (!q.length) return; const m = U.mean(q); if (!best || m > best.m) best = { m, lat: c[i][0], lon: c[i][1], time: x.daily.time, q: x.daily.river_discharge }; });
      if (!best || best.m < 20) throw new Error("NO_RIVER_CELL"); return best;
    },
    signed: (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + U.fmt(Math.abs(v), d)
  };
})();
