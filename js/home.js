/* =====================================================================
   EcoBio AI — الرئيسية بعد مشهد النزول (descent.js)
   - «شنو عندك الآن؟»: يختار الزائر ما بين يديه فتترتب له الخطوات.
   - «الآن فوق صلاح الدين»: صورة القمر اليومية وآخر عشرة أيام، والهواء والريح
     وتصريف دجلة ومرور الأقمار. كل سطر من مصدره، وإن غاب المصدر قيل ذلك.
   - «كل خط سنة»: حرارة تكريت منذ 1940 تُقرأ بالمؤشر أو الإصبع أو الأسهم.
   - مشاهد المنصة، وآخر ما فتحه المستخدم على جهازه.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, L = ECO.live, K = ECO.earth, $ = id => document.getElementById(id), body = document.body;
  const reduced = U.reduced, onHome = () => body.dataset.view === "home", ico = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const T = () => ECO.TOOLS || {}, secOf = t => (ECO.SECTIONS || []).find(s => s.tools.includes(t)), hue = t => (secOf(t) || {}).hue || "var(--river)";
  const has = t => T()[t] && $("view-" + t);

  /* ---------- أدوات كل فصل من النزول ---------- */
  function chapterTools() {
    document.querySelectorAll("#ds [data-tools]").forEach(ul => { ul.innerHTML = ul.dataset.tools.split(" ").filter(has).map(t => `<li><a href="#${t}">${ico(T()[t].icon)}${U.esc(T()[t].label)}</a></li>`).join(""); });
    const n = $("st-tools"); if (n) n.textContent = Object.keys(T()).filter(t => !T()[t].hidden && has(t)).length;
  }

  /* ---------- ما عندك الآن؟ ---------- */
  const ASK = [
    { id: "water", icon: "i-drop", label: "عيّنة ماء", lead: "من لحظة أخذها إلى حكمك على جودتها:",
      s: [["samples", "سجّل موقعها على الخريطة وتاريخها"], ["qc", "تأكّد أن النتائج متوازنة وقابلة للنشر"], ["water", "احسب WQI وHPI وقارن بالمواصفة العراقية"], ["reports", "اطبع تقريراً بالجداول والمراجع"]] },
    { id: "table", icon: "i-table", label: "جدول نتائج", lead: "الصق الجدول أو صوّره، ثم:",
      s: [["analyzer", "شغّل الاختبار الإحصائي المناسب لبياناتك"], ["sources", "اعرف مصدر كل ملوّث بتحليل PCA"], ["trend", "افحص هل يزداد مع السنين أم ينقص"], ["reports", "صدّر الرسوم والجداول للرسالة"]] },
    { id: "photo", icon: "i-camera", label: "صورة مجهر أو ماء", lead: "من الصورة إلى اسم وعدد:",
      s: [["vision", "تعرّف على ما في الصورة وعُدّه"], ["palmer", "احسب دليل بالمر للتلوث العضوي من الطحالب"], ["water", "اربط النتيجة بجودة الماء"]] },
    { id: "place", icon: "i-pin", label: "مكان على دجلة", lead: "تعرّف على موقعك قبل أن تصله:",
      s: [["districts", "افتح سجل القضاء اليومي وتوقّع الغد"], ["space", "اقرأ عكورة النهر وطحالبه من الفضاء"], ["swipe", "قارن المكان بين سنتين منذ 1984"], ["earth", "شاهده اليوم من القمر الصناعي"]] },
    { id: "sorb", icon: "i-flask", label: "مادة أو نبات للمعالجة", lead: "صمّم التجربة قبل أن تدخل المختبر:",
      s: [["exp", "وزّع العوامل على أقل عدد من التجارب"], ["lab", "جرّبها أولاً في المختبر الافتراضي"], ["sorb", "طابق نتائجك مع لانغموير وفرندليش والحركية"], ["plant", "ضعها في محطة كاملة واحسب كفاءتها"]] },
    { id: "idea", icon: "i-book", label: "فكرة بحث فقط", lead: "ابدأ مما لم يُدرس بعد:",
      s: [["gaps", "اعرف المواقع والملوثات غير المدروسة"], ["research", "راجع بحوث جامعة تكريت على الخريطة"], ["scholar", "ابحث في الأدبيات العالمية"], ["learn", "اختر مساراً جاهزاً لنوع بحثك"]] }
  ];
  function ask() {
    const o = $("ask-opts"), out = $("ask-out"); if (!o || !out) return;
    o.innerHTML = ASK.map((a, i) => `<button type="button" role="radio" aria-checked="${!i}" tabindex="${i ? -1 : 0}" data-ask="${i}"><span class="px-ic">${ico(a.icon)}</span>${a.label}</button>`).join("");
    const pick = (i, focus) => {
      const a = ASK[i];
      o.querySelectorAll("button").forEach((b, j) => { b.setAttribute("aria-checked", j === i); b.tabIndex = j === i ? 0 : -1; if (focus && j === i) b.focus({ preventScroll: true }); });
      out.innerHTML = `<p>${a.lead}</p><ol>${a.s.filter(x => has(x[0])).map(([t, w], n) => `<li style="--hue:${hue(t)};--n:${n}"><a href="#${t}"><i></i><span><b>${U.esc(w)}</b><small>${U.esc(T()[t].label)}</small></span>${ico("i-chev")}</a></li>`).join("")}</ol>`;
    };
    o.addEventListener("click", e => { const b = e.target.closest("[data-ask]"); if (b) pick(+b.dataset.ask); });
    o.addEventListener("keydown", e => { const d = { ArrowDown: 1, ArrowLeft: 1, ArrowUp: -1, ArrowRight: -1 }[e.key]; if (!d) return; e.preventDefault(); const c = +o.querySelector('[aria-checked="true"]').dataset.ask; pick((c + d + ASK.length) % ASK.length, true); });
    pick(0);
  }

  /* ---------- الآن فوق صلاح الدين ---------- */
  const BB = [38.5, 29.5, 49, 38], W = 1000, H = 810, pos = (lat, lon) => [(lon - BB[0]) / (BB[2] - BB[0]), (BB[3] - lat) / (BB[3] - BB[1])];
  const R = { air: null, wind: null, q: null, pass: null };
  const DIR = ["الشمال", "الشمال الشرقي", "الشرق", "الجنوب الشرقي", "الجنوب", "الجنوب الغربي", "الغرب", "الشمال الغربي"];
  function rows() {
    const box = $("now-rows"); if (!box) return;
    const row = (href, name, val, unit, note, st) => `<a class="nr${st ? " is-" + st : ""}" href="#${href}"><span class="nr-n">${name}</span><span class="nr-v">${val == null ? `<em>${st === "wait" ? "جارٍ الجلب" : "غير متاح الآن"}</em>` : `<b>${val}</b> <small>${unit}</small>`}</span><span class="nr-t">${note || ""}</span></a>`;
    const c = R.air, st = v => v === null ? "wait" : v === false ? "off" : "", a = c && c[ECO.AQI_HEAD];
    box.innerHTML = [
      row("monitor", "الغبار الدقيق PM2.5", c ? U.fmt(c.pm2_5, 0) : null, "µg/m³", c && U.isNum(a) ? `الهواء في تكريت: ${U.aqiBand(a).label}` : "", st(c)),
      row("wind", "الريح", R.wind ? U.fmt(R.wind.v, 0) : null, "كم/س", R.wind ? `تهب من ${DIR[Math.round(R.wind.d / 45) % 8]}، والحرارة <bdi dir="ltr">${U.fmt(R.wind.t, 0)}°</bdi>` : "", st(R.wind)),
      row("twin", "تصريف دجلة", R.q ? U.fmt(R.q.v, 0) : null, "م³/ث", R.q ? (Math.abs(R.q.p) < 3 ? "قريب من الأسبوع الماضي" : `${R.q.p > 0 ? "أعلى" : "أقل"} من الأسبوع الماضي بـ ${Math.abs(Math.round(R.q.p))}%`) : "", st(R.q)),
      row("sats", "المرور القادم لقمر يصوّر", R.pass ? R.pass.when : null, "", R.pass ? U.esc(R.pass.name) : "", st(R.pass))
    ].join("");
    const n = $("now-note"); if (n) n.textContent = c && c.time ? `الهواء تقدير نموذج Copernicus CAMS لساعة ${U.fmtTime(c.time)} بتوقيت بغداد بدقة نحو 45 كم، والتصريف من نموذج GloFAS، وليسا قياس محطة أرضية.` : "";
  }
  async function readings() {
    const s = ECO.STATIONS[0], j = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };
    rows();
    j(`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}&current=temperature_2m,wind_speed_10m,wind_direction_10m`).then(d => { R.wind = { v: d.current.wind_speed_10m, d: d.current.wind_direction_10m, t: d.current.temperature_2m }; }).catch(() => { R.wind = false; }).then(rows);
// خلية مجرى دجلة في شبكة GloFAS قرب تكريت (إحداثية المدينة نفسها تقع في خلية يابسة)
    j(`https://flood-api.open-meteo.com/v1/flood?latitude=34.575&longitude=43.675&daily=river_discharge&past_days=8&forecast_days=1`).then(d => { const q = d.daily.river_discharge.filter(U.isNum), v = q[q.length - 1], w = q[Math.max(0, q.length - 8)]; if (!(v > 20) || !(w > 20)) throw 0; R.q = { v, p: (v - w) / w * 100 }; }).catch(() => { R.q = false; }).then(rows);
    try {
      const S = (await K.sats()).filter(x => /Sentinel-2|Landsat/.test(x.name)); let b = null;
      for (const x of S) { const n = await K.nextPass(x, s.lat, s.lon, 10); if (n && (!b || n.t < b.t)) b = { t: n.t, name: x.name }; }
      R.pass = b ? { when: new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Baghdad" }).format(new Date(b.t)), name: b.name } : false;
    } catch (e) { R.pass = false; }
    rows();
  }
  let dayTok = 0;
  function dayImage(n) {
    const im = $("now-pic"), wait = $("now-wait"), lab = $("now-date"), d = K.day(n), tok = ++dayTok; if (!im) return;
    lab.textContent = L.dayY(d); wait.hidden = false; wait.textContent = "جارٍ تحميل صورة القمر من NASA…"; im.style.opacity = im.src ? .35 : 0;
    const url = K.gibs("VIIRS_NOAA20_CorrectedReflectance_TrueColor", d, { bbox: BB, w: 1200, h: 972 });
    K.image(url, 40000).then(() => { if (tok !== dayTok) return; im.src = url; im.alt = `صورة فضائية للعراق يوم ${L.dayY(d)}`; im.style.opacity = 1; wait.hidden = true; }).catch(() => { if (tok !== dayTok) return; im.style.opacity = 0; wait.textContent = "صورة هذا اليوم غير متاحة من NASA الآن. جرّب يوماً آخر."; });
  }
  function now() {
    const sec = $("hm-now"); if (!sec || !K) return;
    const pt = p => { const [x, y] = pos(p[0], p[1]); return `${(x * W).toFixed(1)} ${(y * H).toFixed(1)}`; };
    const curve = a => { const P = a.map(p => { const [x, y] = pos(p[0], p[1]); return [x * W, y * H]; }); let d = `M${P[0].map(v => v.toFixed(1)).join(" ")}`; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2; d += `C${[p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(v => v.toFixed(1)).join(" ")}`; } return d; };
    $("now-svg").innerHTML = `<path class="nb" d="M${ECO.IRAQ.map(p => pt([p[1], p[0]])).join("L")}Z"/><path class="nt" d="${curve(ECO.TIGRIS)}"/>`;
    $("now-pins").innerHTML = ECO.STATIONS.filter(s => ["tikrit", "mosul", "baghdad"].includes(s.id)).map(s => { const [x, y] = pos(s.lat, s.lon); return `<span class="${s.id === "tikrit" ? "home" : ""}" style="left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%"><i></i>${U.esc(s.name)}</span>`; }).join("");
    const r = $("now-day"); let t = 0; r.addEventListener("input", () => { clearTimeout(t); $("now-date").textContent = L.dayY(K.day(11 - r.value)); t = setTimeout(() => dayImage(11 - r.value), 220); });
    $("now-date").textContent = L.dayY(K.day(1)); rows();
    let went = false; const go = () => { if (went) return; went = true; dayImage(1); readings(); };
    if (window.IntersectionObserver) { const ob = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); go(); } }, { rootMargin: "500px" }); ob.observe(sec); } else go();
    ECO.bus.on("current", cur => { const c = cur && cur[ECO.DEFAULT_STATION]; R.air = c && c.time ? c : false; rows(); });
    ECO.bus.on("mode", m => { if (m === "offline" && !R.air) { R.air = false; rows(); } });
    const c = ECO._lastCurrent && ECO._lastCurrent[ECO.DEFAULT_STATION]; if (c && c.time) R.air = c;
  }

  /* ---------- حرارة تكريت منذ 1940 ---------- */
  async function heat() {
    const box = $("lvh-stripes"), read = $("heat-read"); if (!box) return;
    let D; try { D = await L.get("climate-tikrit.json"); } catch (e) { read.textContent = "تعذّر تحميل سجل الحرارة الآن."; return; }
    const Y = D.years, b = Y.filter(r => r.y >= 1961 && r.y <= 1990), mu = U.mean(b.map(r => r.tmean)), sd = U.std(b.map(r => r.tmean));
    const PAL = ["#08306b", "#1f6bb2", "#5aa3d3", "#a9cfe8", "#e3eef6", "#fbe3d8", "#f8ae90", "#ee6a4c", "#c91f24", "#7a0510"], col = a => PAL[Math.round(U.clamp((a / (2.6 * sd) + 1) / 2, 0, 1) * (PAL.length - 1))];
    box.innerHTML = Y.map((r, i) => `<i style="--c:${col(r.tmean - mu)};--n:${i}"></i>`).join("") + `<b class="heat-cur"></b>`;
    const cur = box.querySelector(".heat-cur"), els = box.querySelectorAll("i"); let at = Y.length - 1;
    const set = i => { at = U.clamp(i, 0, Y.length - 1); const r = Y[at], d = r.tmean - mu; cur.style.setProperty("--x", ((at + .5) / Y.length * 100).toFixed(3) + "%"); els.forEach((e, j) => e.classList.toggle("on", j === at)); box.setAttribute("aria-valuenow", r.y); box.setAttribute("aria-valuetext", `${r.y}، ${U.fmt(r.tmean, 1)} درجة`);
      read.innerHTML = `<b>${r.y}</b><span>المعدل السنوي <strong><bdi dir="ltr">${U.fmt(r.tmean, 1)}°</bdi></strong>، ${Math.abs(d) < .05 ? "بقدر معدل 1961–1990" : `${d > 0 ? "أحرّ" : "أبرد"} من المعدل بـ <strong><bdi dir="ltr">${U.fmt(Math.abs(d), 1)}°</bdi></strong>`}. بلغت الحرارة 45° أو أكثر في <strong>${r.d45}</strong> يوماً، وأعلاها <strong><bdi dir="ltr">${U.fmt(r.hot, 1)}°</bdi></strong>.</span>`; };
    box.setAttribute("aria-valuemin", Y[0].y); box.setAttribute("aria-valuemax", Y[Y.length - 1].y);
    // الزمن هنا من اليسار إلى اليمين كما في الخطوط الأصلية لـ Ed Hawkins
    const mv = e => { const r = box.getBoundingClientRect(); set(Math.floor((e.clientX - r.left) / r.width * Y.length)); };
    box.addEventListener("pointermove", mv); box.addEventListener("pointerdown", mv);
    box.addEventListener("keydown", e => { const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key]; if (d) { e.preventDefault(); set(at + d); } });
    set(Y.length - 1);
    const get = n => L.get(n).catch(() => null), [fl, wc] = await Promise.all([get("flares.json"), get("water-change.json")]), F = [];
    const d10 = U.mean(Y.slice(-10).map(r => r.tmean)) - mu; F.push(["stripes", `<bdi dir="ltr">+${U.fmt(d10, 1)}°</bdi>`, "زادت حرارة تكريت في آخر عشر سنوات عن معدل 1961–1990"]);
    const th = wc && wc.regions ? wc.regions.find(r => r.id === "tharthar") : null; if (th) F.push(["waterloss", `${U.fmt(th.lost_km2 + th.perm_to_seasonal_km2, 0)} كم²`, "من ماء الثرثار ضاعت أو صارت تجفّ بين 1984 و2021"]);
    const site = fl && fl.sites ? fl.sites.filter(s => s.in_prov).sort((a, b) => b.days - a.days)[0] : null; if (site) F.push(["flares", `${site.days} يوماً`, `رأت فيها الأقمار ناراً في ${site.name || "موقع نفطي"} خلال سنة`]);
    $("lvh-facts").innerHTML = F.map(([h, v, t]) => `<a href="#${h}"><b>${v}</b><span>${U.esc(t)}</span></a>`).join("");
  }

  /* ---------- مشاهد المنصة ---------- */
  const SHOTS = [["lab", "المختبر الافتراضي", "عاير وامزج وقِس قبل أن تلمس الزجاج"], ["river", "كيف تنظّف البكتيريا النهر", "التحلل الحيوي خطوة بخطوة"], ["micro", "الأحياء المجهرية", "شكل كل نوع وعمله في الماء"], ["molecules", "الملوثات جزيئاً جزيئاً", "دوّر الجزيء واعرف أين يُكسر"], ["campus", "قسم علوم الحياة", "الطابقان والمختبرات والأجهزة"], ["deanery", "عمادة الكلية", "المدخل والشعب وقاعة المجلس"]];
  function shots() {
    const row = $("shots-row"); if (!row) return;
    row.innerHTML = SHOTS.filter(x => has(x[0])).map(([t, h, p]) => `<a href="#${t}"><img src="assets/shots/${t}.webp" width="1200" height="750" loading="lazy" decoding="async" alt=""><b>${h}</b><span>${p}</span></a>`).join("");
  }

  /* ---------- آخر ما فتحت ---------- */
  function recent() {
    const sec = $("recent"), box = $("rc-list"); if (!sec || !box || !ECO.recent) return;
    const list = ECO.recent().slice(0, 5); sec.hidden = !list.length;
    box.innerHTML = list.map(t => `<a href="#${t}" style="--hue:${hue(t)}">${ico(T()[t].icon)}${U.esc(T()[t].label)}</a>`).join("");
  }

  function illustrate(root) {
    if (!ECO.illus) return;
    (root || document).querySelectorAll("[data-illus]:not([data-done])").forEach(el => { el.innerHTML = ECO.illus(el.dataset.illus); el.setAttribute("data-done", ""); });
    if (ECO.illusWatch) ECO.illusWatch(document);
  }

  /* ---------- الشريط العلوي: يختفي عند النزول ويعود عند الصعود ---------- */
  function header() {
    let lastY = window.scrollY, tick = false;
    const update = () => {
      tick = false; const y = window.scrollY; body.classList.toggle("hdr-solid", y > 8);
      if (!reduced) { const down = y > lastY + 4, up = y < lastY - 4; if (y < 200 || up) body.classList.remove("hdr-hide"); else if (down && !document.querySelector(".nav-group:hover, .nav-group:focus-within")) body.classList.add("hdr-hide"); }
      lastY = y;
    };
    window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("hashchange", () => { body.classList.remove("hdr-hide"); requestAnimationFrame(update); });
    document.addEventListener("focusin", e => { if (e.target.closest && e.target.closest(".topbar")) body.classList.remove("hdr-hide"); });
    update();
  }

  let filled = false;
  function fill() { if (filled || !onHome()) return; filled = true; shots(); now(); heat(); }
  function start() {
    chapterTools(); ask(); recent(); header(); illustrate();
    document.addEventListener("click", e => { if (e.target.closest("[data-clear-recent]")) { if (ECO.recentClear) ECO.recentClear(); recent(); } });
    window.addEventListener("hashchange", () => { if (onHome()) { recent(); fill(); } setTimeout(() => illustrate(), 30); });
    setTimeout(fill, 0);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
