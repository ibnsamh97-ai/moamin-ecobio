/* =====================================================================
   EcoBio AI — قاعدة بيانات أقضية دجلة في صلاح الدين
   قاعدة SQLite حقيقية تُبنى وتُحدَّث كل يوم آلياً على GitHub Actions
   (مجلد etl/)، وتُقرأ هنا كاملة داخل المتصفح بمحرك sql.js،
   وتُحفظ نسخة منها في الجهاز للعمل دون إنترنت.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util;
  if (!document.getElementById("view-districts")) return;

  // ملفات القاعدة على الخادم المشترك (js/server.js)
  const RAW = ECO.DB_BASE || "https://ecobioai.moaminbio.workers.dev/v1/db/";
  const CACHE = "ecobio-db-v2";
  // نسخة القاعدة المحفوظة من الرابط القديم على GitHub لم تعد تُستعمل
  try { if ("caches" in window) caches.delete("ecobio-db-v1"); } catch (e) { /* */ }
  const esc = s => U.esc(s == null ? "" : String(s));
  const ico = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const N = (v, d = "auto") => `<bdi class="db-n">${U.fmt(v, d)}</bdi>`;
  const NU = (v, d, u) => `<bdi class="db-n" dir="ltr">${U.fmt(v, d)} ${u}</bdi>`; // رقم ووحدته كتلة واحدة داخل النص العربي
  const LTR = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
  const dayF = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const monF = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: "long", year: "numeric", timeZone: "UTC" });
  const stampF = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Baghdad" });
  const fD = iso => iso ? dayF.format(new Date(String(iso).slice(0, 10) + "T12:00:00Z")) : "—";
  const fM = ym => ym ? monF.format(new Date(String(ym).slice(0, 7) + "-15T12:00:00Z")) : "—";
  const fStamp = s => { try { return stampF.format(new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z")); } catch (e) { return s || "—"; } };
  const MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
  const today = () => U.isoDate(new Date());

  /* ------------------------------------------------------------------
     مسميات ثابتة
  ------------------------------------------------------------------ */
  const DCOL = { shirqat: ECO.COL.violet, baiji: ECO.COL.rust, tikrit: ECO.COL.river, dour: ECO.COL.chloro, samarra: ECO.COL.silt, balad: "#f08fb8" };
  const MODEL = { persistence: "الاستمرارية (خط الأساس)", ridge: "انحدار Ridge", random_forest: "الغابة العشوائية", gradient_boosting: "التعزيز التدرّجي", mlp: "شبكة عصبية MLP", cams: "توقّع CAMS" };
  const KIND = {
    refinery: ["مصفاة نفط", ECO.COL.crimson], oil_facility: ["منشأة نفطية", ECO.COL.rust], power_plant: ["محطة كهرباء", ECO.COL.silt],
    wastewater: ["محطة معالجة مياه صرف", ECO.COL.river], landfill: ["مكبّ نفايات", ECO.COL.violet], oil_well: ["بئر نفط", "#c98b5a"],
    oil_storage: ["خزّان نفط", "#f2b27a"], quarry: ["مقلع", "#9aa7a4"], works: ["معمل", ECO.COL.olive], industrial: ["منطقة صناعية", ECO.COL.slate]
  };
  /* عمود كل معيار في جداول القاعدة: [الجدول، العمود، شهري؟] */
  const COLS = {
    pm2_5: ["air_daily", "pm2_5"], pm10: ["air_daily", "pm10"], dust: ["air_daily", "dust"], no2: ["air_daily", "no2"], so2: ["air_daily", "so2"],
    o3: ["air_daily", "o3_max"], co: ["air_daily", "co"], aqi_pm25: ["air_daily", "aqi_pm25"],
    t_max: ["weather_daily", "t_max"], t_max_adj: ["v_weather_corrected", "t_max_adj"], t_min_adj: ["v_weather_corrected", "t_min_adj"], t_mean: ["weather_daily", "t_mean"], precip: ["weather_daily", "precip"], wind_max: ["weather_daily", "wind_max"],
    rh_mean: ["weather_daily", "rh_mean"], et0: ["weather_daily", "et0"],
    discharge: ["river_daily", "discharge"],
    ndti: ["water_rs_monthly", "ndti", true], ndci: ["water_rs_monthly", "ndci", true]
  };
  const CAT = { air: "الهواء (CAMS)", weather: "الطقس (ERA5)", river: "النهر (GloFAS)", water_rs: "الماء من الفضاء (Sentinel-2)" };
  const SRC_NOTE = {
    air: "قيم CAMS العالمية: نموذج يدمج قياسات الأقمار الصناعية بدقة ≈45 كم، فهي تمثّل هواء المنطقة المحيطة بالقضاء وليست قراءة محطة أرضية، ولا تفصل دخان منشأة واحدة مثل مصفى بيجي. أوقات وقوع القضاء تحت مسار دخان المنشآت محسوبة بنموذج انتشار منفصل في تبويب «المقاس فعلاً».",
    weather: "ERA5 إعادة تحليل بدقة ≈25 كم. آخر أيام قليلة من نموذج التنبؤ لأن أرشيف ERA5 يتأخر نحو 5 أيام.",
    river: "تصريف GloFAS v4 محسوب بنموذج هيدرولوجي لخلية النهر عند القضاء (≈5 كم)، وليس قراءة محطة قياس. النموذج يحسب السدود بقواعد تشغيل قياسية والسحب للري والتبخر تقديراً، فلا يطابق إطلاقات سد الموصل الفعلية ولا السحب غير المرخّص، وقد يبتعد عن الواقع أكثر في الصيف.",
    water_rs: "مؤشرات نسبية من انعكاس الماء في أصفى مشهد Sentinel-2 كل شهر (بكسلات الماء فقط): كلما زادت دلّت على عكورة أو كلوروفيل أعلى، وليست تراكيز بالملغم/لتر."
  };
  const FEAT = {
    pm10_lag0: "PM10 اليوم", dust_lag0: "الغبار اليوم", no2_lag0: "NO₂ اليوم", co_lag0: "CO اليوم", o3_lag0: "O₃ اليوم",
    pm25_ma7: "متوسط PM2.5 لآخر أسبوع", pm25_ma30: "متوسط PM2.5 لآخر شهر", wind_lag0: "أقوى رياح اليوم",
    t_max_target: "حرارة يوم التوقّع", wind_max_target: "رياح يوم التوقّع", precip_target: "أمطار يوم التوقّع", rh_mean_target: "رطوبة يوم التوقّع",
    doy_sin: "الموسم (جيب)", doy_cos: "الموسم (جيب تمام)"
  };
  const featLabel = f => {
    const m = /^pm25_lag(\d)$/.exec(f);
    if (m) return m[1] === "0" ? "PM2.5 اليوم" : `PM2.5 قبل ${m[1] === "1" ? "يوم" : m[1] === "2" ? "يومين" : m[1] + " أيام"}`;
    return FEAT[f] || f;
  };
  const PNAME = { pm2_5: "PM2.5", pm10: "PM10", dust: "الغبار", no2: "NO₂", so2: "SO₂", o3: "O₃", co: "CO" };
  const tone = (v, lim) => !U.isNum(v) ? "none" : !lim ? "info" : (r => r < 0.5 ? "good" : r < 1 ? "fair" : r < 2 ? "warn" : r < 3 ? "bad" : r < 5 ? "severe" : "hazard")(v / lim);
  const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

  /* ------------------------------------------------------------------
     الحالة
  ------------------------------------------------------------------ */
  const S = { db: null, gz: null, meta: null, from: "", D: [], P: {}, d: null, tab: "overview", task: "pm25_d1",
    ts: { p: "pm2_5", span: 365, cmp: "" }, cmpP: "pm2_5", map: null, mapG: null, tigris: null, sqlLast: null, painted: {} };
  const TABS = [["overview", "لوحة القضاء", "i-home"], ["ground", "المقاس فعلاً", "i-pin"], ["sat", "من الفضاء", "i-sat"], ["series", "السلاسل الزمنية", "i-layers"], ["ai", "الذكاء الاصطناعي", "i-brain"],
    ["plan", "خطة العينات", "i-gps"], ["compare", "مقارنة الأقضية", "i-table"], ["ask", "اسأل البيانات", "i-chat"], ["studies", "البحوث ومصادر التلوث", "i-book"]];
  const DIST_TABS = new Set(["overview", "ground", "sat", "series", "ai", "plan", "studies"]);

  /* ------------------------------------------------------------------
     الاستعلام
  ------------------------------------------------------------------ */
  function q(sql, params) {
    const st = S.db.prepare(sql);
    try { if (params) st.bind(params); const out = []; while (st.step()) out.push(st.getAsObject()); return out; }
    finally { st.free(); }
  }
  const q1 = (sql, p) => q(sql, p)[0] || null;
  const dist = () => S.D.find(d => d.id === S.d) || S.D[0];
  const hasT = n => { try { return !!q1("SELECT 1 x FROM sqlite_master WHERE name = ?", [n]); } catch (e) { return false; } };

  /* ------------------------------------------------------------------
     التحميل: البيانات الوصفية ← النسخة المحفوظة أو التنزيل ← فك الضغط ← sql.js
  ------------------------------------------------------------------ */
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[data-src="${src}"]`)) return res();
      const s = document.createElement("script"); s.src = src; s.dataset.src = src; s.async = true;
      s.onload = res; s.onerror = () => rej(new Error("تعذّر تحميل " + src)); document.head.appendChild(s);
    });
  }
  let SQLp = null;
  const initSQL = () => SQLp || (SQLp = loadScript("vendor/sqljs/sql-wasm.js").then(() => window.initSqlJs({ locateFile: f => "vendor/sqljs/" + f })).catch(e => { SQLp = null; throw e; }));

  async function fetchMeta() {
    try {
      const r = await fetch(RAW + "ecobio-meta.json?t=" + Math.floor(Date.now() / 300000), { cache: "no-store" });
      if (r.ok) return await r.json();
      if (r.status === 404) return { missing: true };
    } catch (e) { /* دون اتصال */ }
    return null;
  }
  async function openCache() { try { return "caches" in window ? await caches.open(CACHE) : null; } catch (e) { return null; } }
  async function getGz(meta, prog) {
    const cache = await openCache(), key = RAW + "ecobio.db.gz";
    const stamp = U.store.get("dbStamp", null);
    if (cache) {
      const hit = await cache.match(key);
      if (hit && (!meta || meta.missing || stamp === meta.updated_at)) return { buf: await hit.arrayBuffer(), from: meta && !meta.missing ? "cache" : "offline" };
    }
    if (meta && meta.missing) { const e = new Error("missing"); e.code = 404; throw e; }
    try {
      const r = await fetch(key + "?v=" + encodeURIComponent(meta ? meta.updated_at : Date.now()));
      if (!r.ok) { const e = new Error("HTTP " + r.status); e.code = r.status; throw e; }
      const total = +r.headers.get("content-length") || (meta && meta.bytes_gz) || 0;
      let buf;
      if (r.body && r.body.getReader) {
        const rd = r.body.getReader(), parts = []; let got = 0;
        for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) prog(Math.min(1, got / total)); }
        buf = new Uint8Array(got); let o = 0; parts.forEach(p => { buf.set(p, o); o += p.length; }); buf = buf.buffer;
      } else buf = await r.arrayBuffer();
      if (cache) { try { await cache.put(key, new Response(buf.slice(0))); U.store.set("dbStamp", meta ? meta.updated_at : null); } catch (e) { /* لا مساحة */ } }
      return { buf, from: "net" };
    } catch (e) {
      if (cache) { const hit = await cache.match(key); if (hit) return { buf: await hit.arrayBuffer(), from: "offline" }; }
      throw e;
    }
  }
  async function gunzip(buf) {
    if (!("DecompressionStream" in window)) throw new Error("متصفحك قديم ولا يدعم فك الضغط. حدّثه أو افتح المنصة في Chrome.");
    return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }

  function setLoad(text, f) {
    const t = U.$("#db-load-t"), b = U.$("#db-prog-bar");
    if (t) t.textContent = text;
    if (b && f != null) b.style.transform = `scaleX(${U.clamp(f, 0, 1)})`;
  }
  let loadP = null;
  function load(force) {
    if (loadP && !force) return loadP;
    U.$("#db-load").hidden = false; U.$("#db-app").hidden = true;
    U.$("#db-load").innerHTML = `<div class="db-load-box"><span class="db-load-ic">${ico("i-db")}</span><b id="db-load-t">جارٍ التحقق من آخر تحديث…</b><div class="db-prog" role="progressbar" aria-label="تحميل قاعدة البيانات"><i id="db-prog-bar"></i></div><small>القاعدة كاملة تنزل مرة واحدة (بضعة ميغابايت) وتُحفظ في جهازك، فتعمل بعدها حتى دون إنترنت.</small></div>`;
    loadP = (async () => {
      const meta = await fetchMeta();
      setLoad("جارٍ التحضير…", 0.04);
      const sqlP = initSQL();
      const got = await getGz(meta, f => setLoad(`جارٍ تنزيل قاعدة البيانات… ${Math.round(f * 100)}%`, 0.06 + f * 0.84));
      setLoad("جارٍ فك الضغط وفتح القاعدة…", 0.94);
      const raw = await gunzip(got.buf);
      const SQL = await sqlP;
      if (S.db) try { S.db.close(); } catch (e) { /* */ }
      S.db = new SQL.Database(raw); S.gz = got.buf; S.from = got.from; S.bytes = raw.length;
      const m = q1("SELECT value FROM meta WHERE key = 'summary'");
      S.meta = m ? JSON.parse(m.value) : (meta && !meta.missing ? meta : {});
      S.painted = {};
      boot();
    })();
    loadP.catch(e => { loadP = null; showError(e); });
    return loadP;
  }
  function showError(e) {
    console.error(e);
    const first = e && e.code === 404;
    U.$("#db-load").innerHTML = `<div class="db-load-box">${ico(first ? "i-refresh" : "i-info")}
      <b>${first ? "قاعدة البيانات تُبنى الآن لأول مرة" : "تعذّر فتح قاعدة البيانات"}</b>
      <p class="muted">${first ? "البناء الأول يجلب سجلاً كاملاً منذ عام 2000 ويدرّب نماذج الذكاء الاصطناعي، ويستغرق نحو ساعة. ارجع بعد قليل." : esc(e && e.message || e) + "<br>تأكد من اتصالك بالإنترنت ثم أعد المحاولة."}</p>
      <button type="button" class="btn btn-primary" data-db-retry>${ico("i-refresh")}أعد المحاولة</button></div>`;
  }

  /* ------------------------------------------------------------------
     الهيكل بعد التحميل
  ------------------------------------------------------------------ */
  function boot() {
    S.P = {}; q("SELECT * FROM parameters").forEach(p => { S.P[p.code] = p; });
    S.D = q("SELECT * FROM districts ORDER BY ord");
    S.ground = hasT("station_daily") && !!q1("SELECT 1 x FROM station_daily LIMIT 1");
    S.dustM = hasT("dust_prob") && !!q1("SELECT 1 x FROM dust_prob LIMIT 1");
    if (S.ground) {   // الحرارة بعد تصحيح خطأ ERA5 بالقياس الأرضي
      S.P.t_max_adj = { code: "t_max_adj", name_ar: "أعلى درجة حرارة (مصححة بالقياس)", unit: "°C", category: "weather" };
      S.P.t_min_adj = { code: "t_min_adj", name_ar: "أدنى درجة حرارة (مصححة بالقياس)", unit: "°C", category: "weather" };
    }
    readHash();
    if (!S.D.find(d => d.id === S.d)) S.d = U.store.get("dbDistrict", "tikrit");
    if (!S.D.find(d => d.id === S.d)) S.d = S.D[0] && S.D[0].id;
    U.$("#db-load").hidden = true; U.$("#db-app").hidden = false;
    renderStatus(); renderRibbon(); renderTabs(); paint();
    requestAnimationFrame(centerPressed);
  }

  function renderStatus() {
    const m = S.meta || {}, from = { net: "نُزّلت الآن", cache: "محفوظة في جهازك", offline: "نسخة محفوظة (دون اتصال)" }[S.from] || "";
    U.$("#db-status").innerHTML = `<span class="chip ${S.from === "offline" ? "tone-warn" : "tone-good"}">${ico(S.from === "offline" ? "i-info" : "i-check")}${from}</span>
      <span class="updated">آخر تحديث: ${esc(fStamp(m.updated_at))} · ${U.fileSize(S.bytes || 0)}</span>
      <button type="button" class="btn btn-ghost btn-sm" data-db-reload title="أعد التحقق من وجود تحديث">${ico("i-refresh")}تحديث</button>`;
  }

  function renderRibbon() {
    const last = {};
    q(`SELECT a.district_id id, a.pm2_5 v FROM air_daily a JOIN (SELECT district_id, MAX(date) m FROM air_daily GROUP BY district_id) l
       ON l.district_id = a.district_id AND l.m = a.date`).forEach(r => { last[r.id] = r.v; });
    U.$("#db-ribbon").innerHTML = `<span class="rb-end">شمال</span>
      <ol>${S.D.map(d => `<li><button type="button" data-d="${d.id}" aria-pressed="${d.id === S.d}" style="--dc:${DCOL[d.id] || "var(--river)"}">
        <i class="rb-dot" aria-hidden="true"></i><b>${esc(d.name_ar)}</b>
        <span class="chip tone-${tone(last[d.id], 15)}" title="متوسط PM2.5 لآخر يوم مكتمل (µg/m³)">${U.isNum(last[d.id]) ? N(last[d.id], 0) : "—"}</span></button></li>`).join("")}</ol>
      <span class="rb-end">جنوب</span>
      <button type="button" class="btn btn-ghost btn-sm rb-near" data-db-near>${ico("i-gps")}أقرب قضاء لي</button>`;
  }

  function renderTabs() {
    U.$("#db-tabs").innerHTML = TABS.map(([id, label, ic]) => `<button type="button" role="tab" id="db-t-${id}" aria-controls="db-p-${id}" aria-selected="${id === S.tab}" data-tab="${id}">${ico(ic)}${label}</button>`).join("");
    U.$$("#db-panels > .an-panel").forEach(p => { p.hidden = p.id !== "db-p-" + S.tab; });
    U.$("#view-districts").classList.toggle("db-no-dist", !DIST_TABS.has(S.tab));
  }

  /* يرسم التبويب الحالي إن تغيّر القضاء منذ آخر رسم */
  function paint() {
    const key = DIST_TABS.has(S.tab) ? S.d + (S.tab === "ai" ? ":" + S.task : "") : "all";
    const el = U.$("#db-p-" + S.tab);
    if (S.painted[S.tab] === key) { if (S.tab === "overview" && S.map) setTimeout(() => S.map.invalidateSize(), 50); return; }
    S.painted[S.tab] = key;
    try { ({ overview: rOverview, ground: rGround, sat: rSat, plan: rPlan, series: rSeries, ai: rAI, compare: rCompare, ask: rAsk, studies: rStudies })[S.tab](el); }
    catch (e) { console.error(e); el.innerHTML = `<div class="notice warn">${ico("i-info")}<span>تعذّر عرض هذا القسم: ${esc(e.message)}</span></div>`; }
    writeHash();
  }

  function readHash() {
    const h = decodeURIComponent(location.hash.slice(1)).split("&").slice(1);
    h.forEach(kv => { const [k, v] = kv.split("="); if (k === "d" && /^[a-z_]{2,24}$/.test(v || "") && (!S.D || S.D.some(d => d.id === v))) S.d = v; if (k === "t" && TABS.some(t => t[0] === v)) S.tab = v; });
  }
  function writeHash() {
    const h = `#districts&d=${S.d}&t=${S.tab}`;
    if (location.hash !== h && ECO.router && ECO.router.current() === "districts") history.replaceState(null, "", h);
  }

  function centerPressed() {
    const b = U.$('#db-ribbon [aria-pressed="true"]'), r = U.$("#db-ribbon");
    if (b && r && r.scrollWidth > r.clientWidth + 4) { const bb = b.getBoundingClientRect(), rb = r.getBoundingClientRect(); r.scrollBy({ left: (bb.left + bb.width / 2) - (rb.left + rb.width / 2), behavior: "instant" in r ? "instant" : "auto" }); }
  }
  function setDistrict(id) {
    if (!S.D.find(d => d.id === id) || id === S.d) return;
    S.d = id; U.store.set("dbDistrict", id);
    U.$$("#db-ribbon [data-d]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.d === id)));
    centerPressed();
    paint();
  }
  function setTab(id) {
    S.tab = id; renderTabs(); paint();
    const t = U.$("#db-t-" + id); if (t) t.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /* ------------------------------------------------------------------
     الرسوم
  ------------------------------------------------------------------ */
  const CH = {};
  function chart(panel, canvas, cfg) { const c = U.chart(canvas, cfg); if (c) (CH[panel] = CH[panel] || []).push(c); return c; }
  function clearCharts(panel) { (CH[panel] || []).forEach(c => { try { c.destroy(); } catch (e) { /* */ } }); CH[panel] = []; }
  const limitLine = (labels, v, text) => ({ type: "line", label: text, data: labels.map(() => v), borderColor: ECO.tint("crimson", 0.75), borderDash: [6, 5], borderWidth: 1.2, pointRadius: 0, fill: false, tension: 0, order: 9 });
  const xTicks = { maxTicksLimit: 8, maxRotation: 0, autoSkip: true };

  /* ------------------------------------------------------------------
     1) لوحة القضاء
  ------------------------------------------------------------------ */
  function rOverview(el) {
    clearCharts("overview");
    if (!el.dataset.built) {
      el.innerHTML = `<div class="db-ov"><div class="db-ov-main" id="db-ov-main"></div>
        <aside class="db-ov-side"><div class="panel db-map-panel"><div class="panel-h"><h3>الموقع ومصادر التلوث</h3><span class="sub">OpenStreetMap</span></div><div class="db-map" id="db-map" role="img" aria-label="خريطة القضاء ونهر دجلة ومصادر التلوث"></div><div class="db-map-leg" id="db-map-leg"></div></div>
        <div class="panel" id="db-ov-facts"></div></aside></div>`;
      el.dataset.built = "1";
    }
    const d = dist();
    const air = q1("SELECT * FROM air_daily WHERE district_id = ? ORDER BY date DESC LIMIT 1", [d.id]);
    const y = air ? q1(`SELECT COUNT(pm2_5) n, AVG(pm2_5) m, SUM(pm2_5 > 15) o, SUM(pm10 > 45) o10, MAX(pm2_5) mx FROM air_daily WHERE district_id = ? AND date > date(?, '-365 day')`, [d.id, air.date]) : null;
    const fcs = air ? q("SELECT * FROM forecasts WHERE district_id = ? AND target = 'pm2_5' AND for_date > ? ORDER BY for_date", [d.id, air.date]) : [];
    const FC = {}; fcs.forEach(f => { const o = FC[f.for_date] = FC[f.for_date] || {}; if (f.model === "cams") o.cams = f; else o.best = f; });
    const fDates = Object.keys(FC).sort();
    const riv = q1("SELECT date, discharge FROM river_daily WHERE district_id = ? ORDER BY date DESC LIMIT 1", [d.id]);
    const rp = riv ? q1("SELECT 100.0 * SUM(discharge < ?) / COUNT(*) pct, AVG(discharge) avg, MIN(substr(date,1,4)) y0 FROM river_daily WHERE district_id = ? AND substr(date,6,2) = substr(?,6,2)", [riv.discharge, d.id, riv.date]) : null;
    const rs = q1("SELECT * FROM water_rs_monthly WHERE district_id = ? AND ndti IS NOT NULL ORDER BY month DESC LIMIT 1", [d.id]);
    const rsAvg = q1("SELECT AVG(ndti) a, COUNT(*) n FROM water_rs_monthly WHERE district_id = ? AND ndti IS NOT NULL", [d.id]);
    const reg = q1("SELECT r.label_ar l, a.date FROM air_regime_daily a JOIN regimes r ON r.cluster = a.cluster WHERE a.district_id = ? ORDER BY a.date DESC LIMIT 1", [d.id]);
    const wx = air ? q1(S.ground ? "SELECT * FROM v_weather_corrected WHERE district_id = ? AND date = ?" : "SELECT * FROM weather_daily WHERE district_id = ? AND date = ?", [d.id, air.date]) : null;
    const gn = S.ground ? groundNow(d) : null;
    /* هل أكّد الرصد الأرضي غبار ذلك اليوم؟ */
    const gd = S.ground && air ? q1(`SELECT s.name_ar, x.dust_hours, x.haze_hours, x.vis_min FROM district_stations ds JOIN stations s ON s.id = ds.station_id
      JOIN station_daily x ON x.station_id = s.id AND x.date = ? WHERE ds.district_id = ? AND ds.role = 'now'`, [air.date, d.id]) : null;
    const dp = S.dustM ? q1("SELECT * FROM dust_prob WHERE district_id = ? AND date >= ? ORDER BY date LIMIT 1", [d.id, today()]) || q1("SELECT * FROM dust_prob WHERE district_id = ? ORDER BY date DESC LIMIT 1", [d.id]) : null;
    const camsHigh = air && ((U.isNum(air.dust) && air.dust >= 100) || (U.isNum(air.pm2_5) && air.pm2_5 >= 75));
    const unconfirmed = camsHigh && gd && gd.dust_hours === 0 && U.isNum(gd.vis_min) && gd.vis_min >= 8;

    const kpi = (k, v, sub, t, extra = "") => `<div class="db-kpi${t ? " tone-b-" + t : ""}"><span class="k">${k}</span><span class="v">${v}</span><span class="d">${sub}</span>${extra}</div>`;
    const f1 = fDates[0] && FC[fDates[0]];
    const ratio = air && U.isNum(air.pm2_5) ? air.pm2_5 / 15 : NaN;
    const kpis = [
      air ? kpi("PM2.5 آخر يوم مكتمل", `${N(air.pm2_5, 1)}<small>µg/m³</small>`, `تقدير نموذج CAMS${unconfirmed ? " (لم يؤكده الرصد الأرضي)" : gd && gd.dust_hours > 0 ? " · الرصد الأرضي أكّد غباراً" : ""} · ${fD(air.date)} · ${ratio >= 1 ? `${N(ratio, 1)} ضعف حد الصحة العالمية` : "ضمن حد الصحة العالمية (15)"}`, tone(air.pm2_5, 15)) : kpi("PM2.5", "—", "لا بيانات"),
      gn ? kpi("مقاس فعلاً · آخر رصد", `${N(gn.t, 0)}<small>°C</small>`, `${esc(gn.name_ar)} على بعد ${N(gn.dist_km, 0)} كم · ${esc(gn.ago)}${gn.wxText ? " · " + esc(gn.wxText) : gn.vis != null ? " · رؤية " + esc(visKm(gn.vis)) : ""}`, gn.dust ? "warn" : "info",
        `<button type="button" class="linkbtn db-kpi-go" data-tab-go="ground">التفاصيل والمقارنة</button>`) : "",
      dp ? kpi(`احتمال غبار فعلي · ${fD(dp.date)}`, `${N(100 * dp.prob, 0)}<small>%</small>`, `نموذجنا المتعلَّم من الرصد الأرضي${U.isNum(dp.cams_dust) ? ` · CAMS يقدّر ${N(dp.cams_dust, 0)} µg/m³` : ""}`, dustTone(dp.prob),
        `<button type="button" class="linkbtn db-kpi-go" data-tab-go="ground">كيف نحسبه ودقته</button>`) : "",
      f1 && f1.best ? kpi(`توقّع ${fD(fDates[0])}`, `${N(f1.best.value, 1)}<small>µg/m³</small>`, `${esc(MODEL[f1.best.model] || f1.best.model)} · المدى المرجّح ${N(f1.best.lo, 0)}–${N(f1.best.hi, 0)}${f1.cams ? ` · CAMS: ${N(f1.cams.value, 1)}` : ""}`, tone(f1.best.value, 15))
        : f1 && f1.cams ? kpi(`توقّع ${fD(fDates[0])}`, `${N(f1.cams.value, 1)}<small>µg/m³</small>`, "توقّع CAMS (نموذجنا لم يُدرَّب بعد)", tone(f1.cams.value, 15)) : kpi("توقّع الغد", "—", "لا توقّع بعد"),
      y && y.n ? kpi("أيام فوق حد الصحة العالمية", `${N(100 * y.o / y.n, 0)}<small>%</small>`, `${N(y.o, 0)} يوماً من آخر ${N(y.n, 0)} يوماً تجاوز فيها PM2.5 الحد 15`, y.o / y.n > 0.5 ? "bad" : y.o / y.n > 0.2 ? "warn" : "fair") : kpi("أيام فوق الحد", "—", ""),
      riv ? kpi("تصريف دجلة", `${N(riv.discharge, 0)}<small>m³/s</small>`, `${fD(riv.date)} · ${rp && U.isNum(rp.pct) ? (rp.pct < 50 ? `أقل من ${N(100 - rp.pct, 0)}% من أيام ${MONTHS[+riv.date.slice(5, 7) - 1]} منذ ${rp.y0}` : `أعلى من ${N(rp.pct, 0)}% من أيام ${MONTHS[+riv.date.slice(5, 7) - 1]} منذ ${rp.y0}`) : ""}`, rp && rp.pct < 15 ? "warn" : "info") : kpi("تصريف دجلة", "—", "لا بيانات"),
      rs ? kpi("عكورة الماء NDTI", N(rs.ndti, 3), `${fM(rs.month)} · ${rsAvg && rs.ndti > rsAvg.a ? "أعكر" : "أصفى"} من متوسط القضاء (${N(rsAvg.a, 3)})`, rsAvg && rs.ndti > rsAvg.a + 0.03 ? "warn" : "info") : kpi("عكورة الماء NDTI", "—", "لا مشهد صافٍ بعد"),
      reg ? kpi("نمط الهواء", `<span class="db-kpi-t">${esc(reg.l)}</span>`, `${fD(reg.date)} · تصنيف K-Means`, "info") : kpi("نمط الهواء", "—", "")
    ];

    // الخلاصة بلغة بسيطة
    const say = [];
    if (unconfirmed) say.push(`<b>تنبيه:</b> نموذج CAMS يقدّر غباراً وجسيمات عالية في ${fD(air.date)}، لكن محطة ${esc(gd.name_ar)} لم ترصد أي غبار ذلك اليوم وكانت الرؤية ${N(gd.vis_min, 0)} كم فأكثر، فالرقم على الأرجح مبالغ فيه. قياساتنا تبيّن أن CAMS يقدّر غباراً في كثير من الأيام التي لا يُرصد فيها غبار فعلاً.`);
    if (dp) say.push(`احتمال أن يُرصد غبار فعلاً في ${fD(dp.date)}: ${N(100 * dp.prob, 0)}% (${dustWord(dp.prob)}) حسب نموذجنا المتعلَّم من أرصاد المطارات.`);
    if (air) say.push(`في آخر يوم مكتمل (${fD(air.date)}) كان متوسط الجسيمات الدقيقة PM2.5 في ${esc(d.name_ar)} ${NU(air.pm2_5, 1, "µg/m³")}${ratio >= 1 ? `، أي ${N(ratio, 1)} ضعف حد منظمة الصحة العالمية` : "، ضمن حد منظمة الصحة العالمية"}${U.isNum(air.dust) && air.dust > 100 ? `، مع غبار مرتفع (${NU(air.dust, 0, "µg/m³")})` : ""}.`);
    if (y && y.n) say.push(`خلال آخر سنة تجاوز PM2.5 الحد في ${N(100 * y.o / y.n, 0)}% من الأيام، وبلغ أعلاه ${NU(y.mx, 0, "µg/m³")}.`);
    if (f1 && f1.best) say.push(`يتوقّع نموذج ${esc(MODEL[f1.best.model] || f1.best.model)} ليوم ${fD(fDates[0])} قيمة ${N(f1.best.value, 0)} (بين ${N(f1.best.lo, 0)} و${N(f1.best.hi, 0)})${f1.cams ? `، ويتوقّع CAMS ${N(f1.cams.value, 0)}` : ""}.`);
    if (riv && rp) say.push(`تصريف دجلة عند القضاء ${N(riv.discharge, 0)} م³/ثا، ${rp.pct < 50 ? `وهو أقل من المعتاد لهذا الشهر` : `وهو أعلى من المعتاد لهذا الشهر`} (متوسط الشهر منذ ${rp.y0}: ${N(rp.avg, 0)}).`);
    if (wx && U.isNum(wx.t_max_adj)) say.push(`الحرارة العظمى نحو ${N(wx.t_max_adj, 0)}° بعد تصحيح خطأ النموذج بالقياس الأرضي (النموذج وحده: ${N(wx.t_max, 0)}°).`);
    else if (wx && U.isNum(wx.t_max)) say.push(`الحرارة العظمى ${N(wx.t_max, 0)}° حسب نموذج ERA5${U.isNum(wx.wind_max) ? ` وأقوى رياح ${N(wx.wind_max, 0)} كم/ساعة` : ""}.`);
    if (gn) say.push(`آخر قياس حقيقي من ${esc(gn.name_ar)} (${esc(gn.ago)}): ${N(gn.t, 0)}°${gn.wxText ? "، " + esc(gn.wxText) : ""}.`);

    U.$("#db-ov-main").innerHTML = `<div class="db-kpis">${kpis.filter(Boolean).join("")}</div>
      <div class="panel db-say"><h3>${ico("i-spark")}الخلاصة بلغة بسيطة</h3><p>${say.join(" ") || "لا تتوفر بيانات كافية بعد."}</p></div>
      <div class="panel"><div class="panel-h"><h3>PM2.5 في آخر 120 يوماً والتوقّع القادم</h3><span class="sub">µg/m³ · المتوسط اليومي</span></div><div class="chart-box"><canvas id="db-ov-c"></canvas></div>
        <p class="db-cap">${esc(SRC_NOTE.air)}</p></div>
      ${anomBlock(d.id, 4, "آخر الأيام الشاذة")}`;

    // الرسم
    if (air) {
      const hist = q("SELECT date, pm2_5 FROM air_daily WHERE district_id = ? AND date > date(?, '-120 day') ORDER BY date", [d.id, air.date]);
      const labels = hist.map(r => r.date).concat(fDates);
      const pad = a => hist.map(() => null).concat(a);
      chart("overview", U.$("#db-ov-c"), {
        type: "line",
        data: { labels, datasets: [
          { label: "تقدير CAMS (نموذج)", data: hist.map(r => r.pm2_5).concat(fDates.map(() => null)), borderColor: ECO.COL.river, backgroundColor: ECO.tint("river", 0.12), fill: true, borderWidth: 1.6 },
          { label: "توقّع نموذجنا", data: pad(fDates.map(x => FC[x].best ? FC[x].best.value : null)), borderColor: ECO.COL.chloro, pointRadius: 4, pointBackgroundColor: ECO.COL.chloro, showLine: false },
          { label: "مدى التوقّع 80%", data: pad(fDates.map(x => FC[x].best ? FC[x].best.hi : null)), borderColor: ECO.tint("chloro", 0.35), pointRadius: 2, pointStyle: "line", showLine: false },
          { label: " ", data: pad(fDates.map(x => FC[x].best ? FC[x].best.lo : null)), borderColor: ECO.tint("chloro", 0.35), pointRadius: 2, pointStyle: "line", showLine: false },
          { label: "توقّع CAMS", data: pad(fDates.map(x => FC[x].cams ? FC[x].cams.value : null)), borderColor: ECO.COL.silt, pointRadius: 4, pointStyle: "rectRot", pointBackgroundColor: ECO.COL.silt, showLine: false },
          limitLine(labels, 15, "حد الصحة العالمية 15")
        ] },
        options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: xTicks }, y: { beginAtZero: true } },
          plugins: { legend: { labels: { filter: i => i.text.trim() } } } }
      });
    }

    // الحقائق
    const nSrc = q1("SELECT COUNT(*) n FROM pollution_sources WHERE district_id = ?", [d.id]).n;
    const nSt = q1("SELECT COUNT(*) n FROM study_districts WHERE district_id = ?", [d.id]).n;
    const ranges = q1(`SELECT (SELECT MIN(date) FROM air_daily WHERE district_id = :d) a0, (SELECT MIN(date) FROM weather_daily WHERE district_id = :d) w0,
      (SELECT MIN(date) FROM river_daily WHERE district_id = :d) r0, (SELECT COUNT(*) FROM water_rs_monthly WHERE district_id = :d AND ndti IS NOT NULL) rsn`, { ":d": d.id });
    U.$("#db-ov-facts").innerHTML = `<div class="panel-h"><h3>بطاقة ${esc(d.name_ar)}</h3><span class="sub">${esc(d.name_en)}</span></div>
      <dl class="kv">
        <dt>مركز القضاء</dt><dd>${LTR(d.lat.toFixed(4) + ", " + d.lon.toFixed(4))}</dd>
        <dt>أقرب نقطة على دجلة</dt><dd>${d.river_lat != null ? `${LTR(d.river_lat.toFixed(4) + ", " + d.river_lon.toFixed(4))} · ${N(d.river_dist_km, 1)} كم` : "—"}</dd>
        <dt>خلية تصريف GloFAS</dt><dd>${d.glofas_lat != null ? LTR(d.glofas_lat.toFixed(3) + ", " + d.glofas_lon.toFixed(3)) : "—"}</dd>
        <dt>السجل</dt><dd>هواء منذ ${fD(ranges.a0)} · طقس منذ ${fD(ranges.w0)} · تصريف منذ ${fD(ranges.r0)} · ${N(ranges.rsn, 0)} شهراً من Sentinel-2</dd>
        <dt>مصادر تلوث مرسومة</dt><dd>${N(nSrc, 0)} <button type="button" class="linkbtn" data-tab-go="studies">عرض القائمة</button></dd>
        <dt>بحوث الجامعة</dt><dd>${N(nSt, 0)} ${nSt ? `<button type="button" class="linkbtn" data-tab-go="studies">عرض البحوث</button>` : ""}</dd>
      </dl>
      <div class="db-rep"><label for="db-rep-m" class="lbl">التقرير الشهري للقضاء</label><div class="row"><select id="db-rep-m" class="input">${q("SELECT DISTINCT substr(date,1,7) m FROM air_daily WHERE district_id = ? ORDER BY m DESC LIMIT 24", [d.id]).map(r => `<option value="${r.m}">${fM(r.m)}</option>`).join("")}</select>
        <button type="button" class="btn btn-sm" id="db-rep-go">${ico("i-file")}PDF</button></div></div>`;
    U.$("#db-rep-go").onclick = () => monthlyReport(d, U.$("#db-rep-m").value);
    drawMap(d);
  }


  /* ------------------------------------------------------------------
     التقرير الشهري للقضاء (PDF): كل الأرقام من القاعدة لذلك الشهر
  ------------------------------------------------------------------ */
  function monthlyReport(d, ym) {
    if (!ym || !ECO.report) return;
    const has = t => hasT(t);
    const A = q1("SELECT COUNT(pm2_5) n, AVG(pm2_5) m, MAX(pm2_5) mx, SUM(pm2_5 > 15) o, AVG(dust) du, AVG(no2) no2 FROM air_daily WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]);
    const W = q1("SELECT AVG(t_max) tx, MAX(t_max) txm, AVG(t_min) tn, SUM(precip) pr, MAX(wind_max) wm FROM weather_daily WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) || {};
    if (S.ground) { const c = q1("SELECT AVG(t_max_adj) txa FROM v_weather_corrected WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]); W.txa = c && c.txa; }
    const Rv = q1("SELECT AVG(discharge) q FROM river_daily WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]);
    const Rc = q1("SELECT AVG(discharge) q FROM river_daily WHERE district_id = ? AND substr(date,6,2) = ? AND substr(date,1,7) < ?", [d.id, ym.slice(5), ym]);
    const Ws = q1("SELECT ndti, ndci FROM water_rs_monthly WHERE district_id = ? AND month = ?", [d.id, ym]);
    const st = S.ground ? q1(`SELECT s.name_ar, ds.dist_km, COUNT(x.date) n, SUM(x.dust_hours > 0) dd, AVG(x.t_max) tx, MIN(x.vis_min) vm FROM district_stations ds JOIN stations s ON s.id = ds.station_id
      LEFT JOIN station_daily x ON x.station_id = s.id AND substr(x.date,1,7) = ? WHERE ds.district_id = ? AND ds.role = 'now'`, [ym, d.id]) : null;
    const dp = has("dust_prob") ? q1("SELECT AVG(prob) p, SUM(prob >= 0.2) n FROM dust_prob WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) : null;
    const fi = has("fire_pixels") ? q1("SELECT COUNT(*) n, SUM(near_kind IS NOT NULL) nf FROM fire_pixels WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) : null;
    const gs = has("s5p_daily") ? q("SELECT gas, AVG(value) v, COUNT(*) n FROM s5p_daily WHERE district_id = ? AND substr(date,1,7) = ? GROUP BY gas", [d.id, ym]) : [];
    const nd = has("ndvi_16d") ? q1("SELECT AVG(ndvi) v FROM ndvi_16d WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) : null;
    const f = (v, k = 1) => U.isNum(v) ? U.fmt(v, k) : "—";
    const daily = has("dust_prob") ? q("SELECT a.date, a.pm2_5, p.prob FROM air_daily a LEFT JOIN dust_prob p ON p.district_id = a.district_id AND p.date = a.date WHERE a.district_id = ? AND substr(a.date,1,7) = ? ORDER BY a.date", [d.id, ym])
      : q("SELECT date, pm2_5, NULL prob FROM air_daily WHERE district_id = ? AND substr(date,1,7) = ? ORDER BY date", [d.id, ym]);
    const qd = q("SELECT date, discharge FROM river_daily WHERE district_id = ? AND substr(date,1,7) = ? ORDER BY date", [d.id, ym]);
    const ch1 = ECO.report.chartImage({ type: "line", data: { labels: daily.map(r => r.date.slice(8)), datasets: [{ label: "PM2.5 (تقدير CAMS) µg/m³", data: daily.map(r => r.pm2_5), borderColor: "#127d8f", borderWidth: 2, pointRadius: 2 }, { label: "حد الصحة العالمية 15", data: daily.map(() => 15), borderColor: "#c0392b", borderDash: [6, 4], pointRadius: 0 }].concat(has("dust_prob") ? [{ label: "احتمال غبار فعلي %", data: daily.map(r => r.prob == null ? null : 100 * r.prob), borderColor: "#b77b13", borderWidth: 1.5, pointRadius: 0, yAxisID: "y2" }] : []) },
      options: { scales: { y: { beginAtZero: true }, y2: { position: "left", min: 0, max: 100, grid: { display: false } } } } }, 680, 260);
    const ch2 = qd.length ? ECO.report.chartImage({ type: "line", data: { labels: qd.map(r => r.date.slice(8)), datasets: [{ label: "تصريف دجلة m³/s", data: qd.map(r => r.discharge), borderColor: "#127d8f", borderWidth: 2, pointRadius: 0 }, { label: `متوسط ${MONTHS[+ym.slice(5) - 1]} في السنوات السابقة`, data: qd.map(() => Rc && Rc.q), borderColor: "#7a8c90", borderDash: [5, 4], pointRadius: 0 }] }, options: { scales: { y: { beginAtZero: true } } } }, 680, 220) : null;
    const pct = Rv && Rc && Rc.q ? 100 * (Rv.q - Rc.q) / Rc.q : NaN;
    const GN = { no2: "NO₂", so2: "SO₂", co: "CO" };
    ECO.report.run({
      title: `التقرير البيئي الشهري: ${d.name_ar}`, subtitle: fM(ym), file: `تقرير-${d.id}-${ym}`,
      blocks: [
        { type: "text", html: `ملخص بيئي لقضاء ${U.esc(d.name_ar)} على نهر دجلة لشهر ${fM(ym)}، مولَّد آلياً من قاعدة بيانات EcoBio AI. يميّز التقرير بين <b>القياس الحقيقي</b> (محطات الأرصاد في المطارات والأقمار الصناعية) و<b>تقدير النماذج</b> (CAMS وERA5 وGloFAS).` },
        { type: "h", text: "الهواء" },
        { type: "kv", items: [["متوسط PM2.5 (تقدير CAMS)", `${f(A && A.m)} µg/m³ · أعلى يوم ${f(A && A.mx, 0)}`], ["أيام فوق حد الصحة العالمية (15)", A && A.n ? `${A.o} من ${A.n} يوماً` : "—"],
          ...(dp && dp.p != null ? [["احتمال الغبار الفعلي (نموذجنا)", `متوسط ${f(100 * dp.p, 0)}% · ${dp.n} أيام مرجّحة`]] : []),
          ...(st && st.n ? [[`الرصد الأرضي في ${st.name_ar} (${f(st.dist_km, 0)} كم)`, `غبار مرصود في ${st.dd || 0} أيام · أقل رؤية ${f(st.vm)} كم`]] : []),
          ...gs.map(g => [`${GN[g.gas]} من Sentinel-5P`, `${f(g.v, 1)} µmol/m² (${g.n} يوماً)`]),
          ...(fi && fi.n ? [["حرائق رصدها القمر (MODIS)", `${fi.n} رصد، منها ${fi.nf || 0} قرب منشآت نفطية أو صناعية`]] : [])] },
        ch1 ? { type: "chart", src: ch1, caption: "PM2.5 اليومي واحتمال الغبار الفعلي" } : null,
        { type: "h", text: "الطقس" },
        { type: "kv", items: [["متوسط العظمى", `${f(W && (W.txa ?? W.tx))}°م${W && U.isNum(W.txa) ? " (مصحّحة بالقياس الأرضي)" : ""} · أعلى ${f(W && W.txm, 0)}°م`], ["متوسط الصغرى", `${f(W && W.tn)}°م`], ["مجموع الأمطار", `${f(W && W.pr)} مم`], ["أقوى رياح", `${f(W && W.wm, 0)} كم/ساعة`], ...(st && st.n ? [[`العظمى المقاسة في ${st.name_ar}`, `${f(st.tx)}°م`]] : [])] },
        { type: "h", text: "النهر والماء" },
        { type: "kv", items: [["متوسط تصريف دجلة (GloFAS)", `${f(Rv && Rv.q, 0)} m³/s${U.isNum(pct) ? ` · ${pct >= 0 ? "أعلى" : "أقل"} من معدل الشهر بـ ${f(Math.abs(pct), 0)}%` : ""}`], ["عكورة الماء NDTI (Sentinel-2)", Ws && U.isNum(Ws.ndti) ? f(Ws.ndti, 3) : "لا مشهد صافٍ"], ["مؤشر الكلوروفيل NDCI", Ws && U.isNum(Ws.ndci) ? f(Ws.ndci, 3) : "—"], ...(nd && U.isNum(nd.v) ? [["الغطاء النباتي NDVI ضمن 10 كم", f(nd.v, 3)]] : [])] },
        ch2 ? { type: "chart", src: ch2, caption: "تصريف دجلة اليومي مقابل معدل الشهر" } : null,
        { type: "refs", items: ["Copernicus CAMS, ERA5, GloFAS عبر Open-Meteo.", "Iowa Environmental Mesonet – METAR (القياس الأرضي).", "ESA Sentinel-2 وSentinel-5P، NASA MODIS، USGS Landsat عبر Microsoft Planetary Computer.", "WHO (2021) Global Air Quality Guidelines."] }
      ].filter(Boolean)
    }, "pdf");
  }

  function anomBlock(did, limit, title) {
    const rows = q(`SELECT an.*, a.pm2_5, a.pm10, a.dust, a.no2, a.so2, a.o3, a.co FROM anomalies an LEFT JOIN air_daily a ON a.district_id = an.district_id AND a.date = an.date
      WHERE an.district_id = ? ORDER BY an.date DESC LIMIT ?`, [did, limit]);
    if (!rows.length) return "";
    const col = { pm2_5: "pm2_5", pm10: "pm10", dust: "dust", no2: "no2", so2: "so2", o3: "o3", co: "co" };
    return `<div class="panel"><div class="panel-h"><h3>${title}</h3><span class="sub">Isolation Forest</span></div><div class="anom-list">${rows.map(r =>
      `<div class="anom"><span class="z">${r.top_z > 0 ? "+" : ""}${U.fmt(r.top_z, 1)}σ</span><div><b>${fD(r.date)}</b><br><span class="muted">أبعد معيار عن المعتاد: ${esc(PNAME[r.top_param] || r.top_param)} = ${NU(r[col[r.top_param]], 1, "µg/m³")} (${r.top_z > 0 ? "أعلى" : "أقل"} من الوسيط بـ ${U.fmt(Math.abs(r.top_z), 1)} انحراف قوي)</span></div></div>`).join("")}</div></div>`;
  }

  async function drawMap(d) {
    if (!window.L) return;
    const box = U.$("#db-map");
    if (!S.map) {
      S.map = L.map(box, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      const b = ECO.BASEMAPS.find(x => x.id === "esri") || ECO.BASEMAPS[0];
      L.tileLayer(b.url, { maxNativeZoom: b.max, maxZoom: 18, attribution: b.attr, crossOrigin: true }).addTo(S.map);
      if (U.labelLayers) { const lab = U.labelLayers(); if (lab) lab.addTo(S.map); }
      S.mapG = L.layerGroup().addTo(S.map);
      S.riverG = L.layerGroup().addTo(S.map);
    }
    S.mapG.clearLayers();
    const src = q("SELECT * FROM pollution_sources WHERE district_id = ? AND lat IS NOT NULL", [d.id]);
    src.forEach(s => {
      const k = KIND[s.kind] || [s.kind, ECO.COL.slate];
      L.circleMarker([s.lat, s.lon], { radius: 5, color: ECO.COLD.ink0, weight: 1, fillColor: k[1], fillOpacity: 0.95 })
        .bindTooltip(`${esc(k[0])}${s.name ? " · " + esc(s.name) : ""}${U.isNum(s.dist_river_km) ? ` · ${U.fmt(s.dist_river_km, 1)} كم عن النهر` : ""}`).addTo(S.mapG);
    });
    L.circleMarker([d.lat, d.lon], { radius: 8, color: "#fff", weight: 2, fillColor: DCOL[d.id] || ECO.COL.river, fillOpacity: 1 }).bindTooltip("مركز " + esc(d.name_ar), { permanent: true, direction: "top", className: "db-tip" }).addTo(S.mapG);
    if (d.river_lat != null) L.circleMarker([d.river_lat, d.river_lon], { radius: 5, color: ECO.COL.river, weight: 2, fillColor: ECO.COLD.ink0, fillOpacity: 1 }).bindTooltip("نقطة النهر المعتمدة للقضاء").addTo(S.mapG);
    const pts = [[d.lat, d.lon]].concat(d.river_lat != null ? [[d.river_lat, d.river_lon]] : []);
    S.map.fitBounds(L.latLngBounds(pts).pad(0.5), { maxZoom: 12 });
    if (S.map.getZoom() > 12) S.map.setZoom(12);
    if (S.map.getZoom() < 10) S.map.setView([d.lat, d.lon], 11);
    const kinds = {}; src.forEach(s => { kinds[s.kind] = (kinds[s.kind] || 0) + 1; });
    U.$("#db-map-leg").innerHTML = Object.keys(kinds).length ? Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, c]) => `<span><i style="background:${(KIND[k] || [0, ECO.COL.slate])[1]}"></i>${esc((KIND[k] || [k])[0])} ${N(c, 0)}</span>`).join("")
      : `<span class="muted">لا توجد مصادر تلوث مرسومة في OpenStreetMap ضمن 30 كم.</span>`;
    setTimeout(() => S.map.invalidateSize(), 60);
    if (!S.tigris) {
      try {
        const c = await openCache(), key = RAW + "tigris.json";
        let r = c && await c.match(key);
        if (!r) { r = await fetch(key); if (r.ok && c) c.put(key, r.clone()); }
        if (r && r.ok !== false) S.tigris = await r.json();
      } catch (e) { S.tigris = []; }
      if (S.tigris && S.tigris.length) S.tigris.forEach(ln => L.polyline(ln, { color: ECO.COL.river, weight: 3, opacity: 0.85 }).addTo(S.riverG));
    }
  }


  /* ------------------------------------------------------------------
     1ب) المقاس فعلاً: أرصاد المطارات الحقيقية مقابل النماذج
  ------------------------------------------------------------------ */
  const dustWord = p => p >= 0.4 ? "مرجّح جداً" : p >= 0.2 ? "مرجّح" : p >= 0.1 ? "ممكن" : "ضعيف";
  const dustTone = p => p >= 0.4 ? "bad" : p >= 0.2 ? "warn" : p >= 0.1 ? "fair" : "good";
  const visKm = v => !U.isNum(v) ? "—" : v >= 10 ? "10 كم فأكثر" : `${U.fmt(v, v < 1 ? 1 : 0)} كم`;
  const SNAME = id => (q1("SELECT name_ar FROM stations WHERE id = ?", [id]) || {}).name_ar || id;
  function agoText(ms) {
    const m = Math.round((Date.now() - ms) / 60000);
    return m < 1 ? "الآن" : m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : `قبل ${Math.round(m / 1440)} يوم`;
  }
  /* آخر رصد لأقرب محطة تبث: من القاعدة، ثم يُستبدل بالرصد الحي إن كان أحدث */
  function groundNow(d) {
    const st = q1("SELECT s.*, ds.dist_km FROM district_stations ds JOIN stations s ON s.id = ds.station_id WHERE ds.district_id = ? AND ds.role = 'now'", [d.id]);
    if (!st) return null;
    const h = q1("SELECT * FROM station_hourly WHERE station_id = ? AND t IS NOT NULL ORDER BY valid DESC LIMIT 1", [st.id]);
    let o = h ? { t: h.t, rh: h.rh, wind: h.wind, vis: h.vis, ms: Date.parse(h.valid.replace(" ", "T") + ":00+03:00"), raw: h.metar, wx: h.wx } : null;
    const G = ECO.ground, live = G && G.state === "ok" && (G.stations || []).find(x => x.id === st.icao);
    if (live && live.last && (!o || live.last.time * 1000 > o.ms) && U.isNum(live.last.temp)) {
      const L = live.last;
      o = { t: L.temp, rh: null, wind: L.wind ? L.wind.kmh : null, vis: U.isNum(L.vis) ? L.vis / 1000 : null, ms: L.time * 1000, raw: L.raw, live: true };
    }
    if (!o) return null;
    const P = o.raw && G && G.parse ? G.parse(o.raw) : null;
    return Object.assign(o, { id: st.id, icao: st.icao, name_ar: st.name_ar, dist_km: st.dist_km, ago: agoText(o.ms),
      wxText: P && P.wxText && P.wxText.length ? P.wxText.join("، ") : "", dust: !!(P && P.dust) });
  }


  /* أين يتجه دخان المنشآت الكبيرة: نموذج الانتشار الغاوسي (Pasquill–Gifford، معاملات Briggs للمناطق المفتوحة)
     برياح Open-Meteo الساعية الحقيقية عند كل منشأة. لا نعرف كميات الانبعاث، فنحسب متى يقع القضاء تحت مسار الدخان لا التركيز. */
  function stab(u, sw, cc) {
    const day = sw > 10;
    if (day) { const k = sw > 600 ? 0 : sw > 300 ? 1 : 2; const T = [["A", "A", "B"], ["A", "B", "C"], ["B", "B", "C"], ["C", "C", "D"], ["C", "D", "D"]]; return T[u < 2 ? 0 : u < 3 ? 1 : u < 5 ? 2 : u < 6 ? 3 : 4][k]; }
    const cl = cc >= 50 ? 0 : 1; const T = [["E", "F"], ["E", "F"], ["D", "E"], ["D", "D"], ["D", "D"]]; return T[u < 2 ? 0 : u < 3 ? 1 : u < 5 ? 2 : u < 6 ? 3 : 4][cl];
  }
  const BRIGGS = { A: [0.22, x => 0.20 * x], B: [0.16, x => 0.12 * x], C: [0.11, x => 0.08 * x / Math.sqrt(1 + 0.0002 * x)], D: [0.08, x => 0.06 * x / Math.sqrt(1 + 0.0015 * x)], E: [0.06, x => 0.03 * x / (1 + 0.0003 * x)], F: [0.04, x => 0.016 * x / (1 + 0.0003 * x)] };
  async function plume(d) {
    const box = U.$("#db-g-plume"); if (!box) return;
    let src = q("SELECT kind, name, lat, lon FROM pollution_sources WHERE kind IN ('refinery','power_plant') AND lat IS NOT NULL").filter(s => !/سد/.test(s.name || "") && km(d.lat, d.lon, s.lat, s.lon) <= 80);
    if (hasT("fire_hotspots")) q("SELECT lat, lon, days_365, near_name FROM fire_hotspots WHERE days_365 >= 60").forEach(h => { if (km(d.lat, d.lon, h.lat, h.lon) <= 80) src.push({ kind: "flare", name: h.near_name ? "شعلة غاز – " + h.near_name : "شعلة غاز دائمة", lat: h.lat, lon: h.lon }); });
    const S2 = []; src.forEach(s => { if (!S2.some(x => km(x.lat, x.lon, s.lat, s.lon) < 3)) S2.push(s); }); src = S2.slice(0, 10);
    if (!src.length) { box.innerHTML = `<div class="panel-h"><h3>اتجاه دخان المنشآت الكبيرة</h3></div><p class="empty">لا منشآت كبيرة مرسومة ضمن 80 كم.</p>`; return; }
    box.innerHTML = `<div class="panel-h"><h3>هل يصل دخان المنشآت الكبيرة إلى ${esc(d.name_ar)} خلال 24 ساعة؟</h3><span class="sub">رياح Open-Meteo الساعية</span></div><p class="muted">جارٍ جلب الرياح…</p>`;
    let J;
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${src.map(s => s.lat.toFixed(3)).join(",")}&longitude=${src.map(s => s.lon.toFixed(3)).join(",")}&hourly=wind_speed_10m,wind_direction_10m,shortwave_radiation,cloud_cover&wind_speed_unit=ms&forecast_days=2&timezone=Asia%2FBaghdad`;
      const r = await fetch(u); J = await r.json(); if (!Array.isArray(J)) J = [J];
    } catch (e) { box.querySelector("p").textContent = "تعذّر جلب الرياح الآن (يحتاج اتصالاً بالإنترنت)."; return; }
    const now = Date.now(), H = 60;   // ارتفاع انبعاث فعّال مفترض 60 م
    const res = src.map((s, i) => {
      const h = J[i] && J[i].hourly; if (!h) return null;
      const dx = km(s.lat, s.lon, s.lat, d.lon) * Math.sign(d.lon - s.lon), dy = km(s.lat, s.lon, d.lat, s.lon) * Math.sign(d.lat - s.lat), D = Math.hypot(dx, dy);
      const hrs = [];
      h.time.forEach((t, k) => {
        const ms = Date.parse(t + ":00+03:00"); if (ms < now - 3600e3 || ms > now + 24 * 3600e3) return;
        const uu = Math.max(1, h.wind_speed_10m[k]), to = (h.wind_direction_10m[k] + 180) * Math.PI / 180, ux = Math.sin(to), uy = Math.cos(to);
        const x = (dx * ux + dy * uy) * 1000, y = (-dx * uy + dy * ux) * 1000; if (x <= 100) return;
        const st = stab(uu, h.shortwave_radiation[k], h.cloud_cover[k]), B = BRIGGS[st], sy = B[0] * x / Math.sqrt(1 + 0.0001 * x), sz = B[1](x);
        if (Math.abs(y) < 2 * sy) hrs.push({ t, st, rel: Math.exp(-y * y / (2 * sy * sy)) * Math.exp(-H * H / (2 * sz * sz)) / (Math.PI * sy * sz * uu) });
      });
      return { s, D, hrs };
    }).filter(Boolean).sort((a, b) => b.hrs.length - a.hrs.length || a.D - b.D);
    const hit = res.filter(r => r.hrs.length);
    const lbl = s => s.kind === "flare" ? s.name : `${(KIND[s.kind] || [s.kind])[0]}${s.name ? " «" + s.name + "»" : ""}`;
    const hh = t => t.slice(11, 16);
    box.innerHTML = `<div class="panel-h"><h3>هل يصل دخان المنشآت الكبيرة إلى ${esc(d.name_ar)} خلال 24 ساعة؟</h3><span class="sub">رياح Open-Meteo الساعية · نموذج غاوسي</span></div>
      ${hit.length ? `<ul class="db-st-list">${hit.map(r => { const pk = r.hrs.slice().sort((a, b) => b.rel - a.rel)[0];
        return `<li><b>${esc(lbl(r.s))}</b><span>على بعد ${N(r.D, 0)} كم · ${esc(d.name_ar)} تحت مسار دخانها <b>${N(r.hrs.length, 0)} ساعات</b>: ${r.hrs.map(x => hh(x.t)).join("، ")} · أشد تأثير متوقع الساعة ${hh(pk.t)} (استقرار جوي ${pk.st})</span></li>`; }).join("")}</ul>`
        : `<p class="db-cap"><b>لا يتجه دخان أي منشأة كبيرة نحو ${esc(d.name_ar)} خلال الـ 24 ساعة القادمة</b> حسب توقع الرياح.</p>`}
      <p class="db-cap">حُسب لـ ${N(res.length, 0)} منشآت (مصافٍ ومحطات كهرباء وشعلات غاز دائمة رصدها القمر) ضمن 80 كم، برياح كل منشأة الساعية وفئة الاستقرار الجوي (باسكويل–غيفورد) من سرعة الرياح والإشعاع الشمسي والغيوم. «تحت المسار» = داخل عرض العمود (±2σy). لا تتوفر كميات انبعاث رسمية، فالنتيجة اتجاه وتوقيت وليست تركيزاً. الساعات الليلية الهادئة (استقرار E أو F) يبقى فيها الدخان قريباً من الأرض.</p>`;
  }

  function rGround(el) {
    clearCharts("ground");
    const d = dist();
    if (!S.ground) {
      el.innerHTML = `<div class="notice info">${ico("i-info")}<span>القياسات الأرضية الحقيقية أضيفت حديثاً، وتظهر هنا بعد تحديث القاعدة القادم (يتم يومياً آلياً).</span></div>`;
      return;
    }
    const now = q1("SELECT s.*, ds.dist_km FROM district_stations ds JOIN stations s ON s.id = ds.station_id WHERE ds.district_id = ? AND ds.role = 'now'", [d.id]);
    const cal = q1("SELECT s.*, ds.dist_km FROM district_stations ds JOIN stations s ON s.id = ds.station_id WHERE ds.district_id = ? AND ds.role = 'calib'", [d.id]);
    el.innerHTML = `
      <div class="notice info">${ico("i-info")}<span>كل الأرقام في هذا القسم <b>قياسات أجهزة حقيقية</b> من محطات الأرصاد الرسمية في المطارات (تقارير METAR)، وليست نموذجاً. لا توجد اليوم محطة رسمية تبث من داخل ${esc(d.name_ar)}، فنعرض أقرب محطة تبث، ونستعمل أرشيف المحطات التي كانت داخل الأقضية لمعرفة خطأ النموذج وتصحيحه.</span></div>
      <div class="grid g-2 db-g2">
        <div class="panel" id="db-g-now"></div>
        <div class="panel" id="db-g-adj"></div>
      </div>
      <div class="panel"><div class="panel-h"><h3 id="db-g-st-h"></h3><span class="sub">نفس المكان ونفس الأيام · °C</span></div><div class="chart-box"><canvas id="db-g-st"></canvas></div><p class="db-cap" id="db-g-st-cap"></p></div>
      <div class="grid g-2 db-g2">
        <div class="panel"><div class="panel-h"><h3 id="db-g-bias-h"></h3><span class="sub">المقاس − النموذج · °C</span></div><div class="chart-box sm"><canvas id="db-g-bias"></canvas></div><p class="db-cap" id="db-g-bias-cap"></p></div>
        <div class="panel" id="db-g-plume"></div>
        <div class="panel" id="db-g-dm"></div>
        <div class="panel"><div class="panel-h"><h3 id="db-g-dust-h"></h3><span class="sub">أيام في الشهر</span></div><div class="chart-box sm"><canvas id="db-g-dust"></canvas></div><p class="db-cap" id="db-g-dust-cap"></p></div>
      </div>
      <div class="panel"><div class="panel-h"><h3>محطات القياس المستعملة</h3><span class="sub">أرشيف Iowa Environmental Mesonet لتقارير METAR</span></div><div id="db-g-list"></div></div>`;

    // 1) الآن
    const paintNow = () => {
      const g = groundNow(d), box = U.$("#db-g-now"); if (!box) return;
      box.innerHTML = !g ? `<div class="panel-h"><h3>المقاس الآن</h3></div><p class="empty">لا يوجد رصد حديث.</p>` : `
        <div class="panel-h"><h3>المقاس الآن في ${esc(g.name_ar)}</h3><span class="sub">${g.live ? "رصد حي" : "من آخر تحديث للقاعدة"} · ${esc(g.ago)}</span></div>
        <div class="db-gnow">
          <div><span class="k">الحرارة</span><b>${NU(g.t, 0, "°C")}</b></div>
          ${U.isNum(g.rh) ? `<div><span class="k">الرطوبة</span><b>${NU(g.rh, 0, "%")}</b></div>` : ""}
          <div><span class="k">الرياح</span><b>${U.isNum(g.wind) ? NU(g.wind, 0, "km/h") : "—"}</b></div>
          <div><span class="k">مدى الرؤية</span><b>${esc(visKm(g.vis))}</b></div>
        </div>
        <p class="db-cap">${g.wxText ? `<b>الظواهر:</b> ${esc(g.wxText)}. ` : "لا ظواهر جوية مسجلة (لا غبار ولا مطر). "}المحطة على بعد ${N(g.dist_km, 0)} كم من مركز ${esc(d.name_ar)}.${g.raw ? `<br><bdi dir="ltr" class="db-metar">${esc(g.raw)}</bdi>` : ""}</p>`;
    };
    paintNow();
    if (ECO.ground && ECO.ground.load) ECO.ground.load().then(paintNow).catch(() => {});

    // 2) الحرارة المصححة للقضاء
    const adj = q(`SELECT date, src, t_max, t_min, t_max_adj, t_min_adj, t_max_bias FROM v_weather_corrected WHERE district_id = ? AND date >= ? ORDER BY date LIMIT 4`, [d.id, today()]);
    U.$("#db-g-adj").innerHTML = `<div class="panel-h"><h3>حرارة ${esc(d.name_ar)} بعد التصحيح</h3><span class="sub">${cal ? `محطة التصحيح: ${esc(cal.name_ar)} (${N(cal.dist_km, 0)} كم)` : ""}</span></div>
      ${adj.length && adj.some(r => U.isNum(r.t_max_adj)) ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th class="num">النموذج</th><th class="num">بعد التصحيح</th></tr></thead><tbody>
        ${adj.map(r => `<tr><td>${fD(r.date).replace(/\s*\d{4}$/, "")}</td><td class="num">${U.fmt(r.t_max, 0)}° / ${U.fmt(r.t_min, 0)}°</td><td class="num"><b>${U.fmt(r.t_max_adj, 0)}° / ${U.fmt(r.t_min_adj, 0)}°</b></td></tr>`).join("")}</tbody></table></div>
        <p class="db-cap">التصحيح = متوسط فرق القياس الحقيقي عن نموذج ERA5 في هذا الشهر من السنة، محسوب في ${cal ? esc(cal.name_ar) : "محطة التصحيح"} على ${N((q1("SELECT n FROM station_bias WHERE station_id = ? AND var = 't_max' AND month = ?", [cal && cal.id, +today().slice(5, 7)]) || {}).n, 0)} يوماً متطابقاً.</p>`
        : `<p class="empty">لا يتوفر تصحيح لهذا الشهر بعد.</p>`}`;

    // 3) المقاس مقابل ERA5 عند محطة القياس نفسها
    const vs = now ? q("SELECT date, t_max, era5_t_max, t_min, era5_t_min FROM station_daily WHERE station_id = ? AND t_max IS NOT NULL AND date > date((SELECT MAX(date) FROM station_daily WHERE station_id = ?), '-180 day') ORDER BY date", [now.id, now.id]) : [];
    U.$("#db-g-st-h").textContent = now ? `${now.name_ar}: الحرارة العظمى المقاسة مقابل نموذج ERA5 (آخر 6 أشهر)` : "المقاس مقابل النموذج";
    if (vs.length) {
      const pr = vs.filter(r => U.isNum(r.era5_t_max));
      const mae = pr.length ? U.mean(pr.map(r => Math.abs(r.t_max - r.era5_t_max))) : NaN, bias = pr.length ? U.mean(pr.map(r => r.t_max - r.era5_t_max)) : NaN;
      chart("ground", U.$("#db-g-st"), { type: "line", data: { labels: vs.map(r => r.date), datasets: [
        { label: "المقاس فعلاً (العظمى)", data: vs.map(r => r.t_max), borderColor: ECO.COL.crimson, borderWidth: 1.8, pointRadius: 0 },
        { label: "نموذج ERA5 (العظمى)", data: vs.map(r => r.era5_t_max), borderColor: ECO.COL.river, borderDash: [5, 4], borderWidth: 1.4, pointRadius: 0 },
        { label: "المقاس فعلاً (الصغرى)", data: vs.map(r => r.t_min), borderColor: ECO.COL.silt, borderWidth: 1.2, pointRadius: 0 },
        { label: "نموذج ERA5 (الصغرى)", data: vs.map(r => r.era5_t_min), borderColor: ECO.COL.indigo, borderDash: [5, 4], borderWidth: 1.2, pointRadius: 0 }] },
        options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: xTicks } } } });
      U.$("#db-g-st-cap").innerHTML = pr.length ? `على ${N(pr.length, 0)} يوماً: متوسط الخطأ المطلق للعظمى ${NU(mae, 1, "°C")}، و${bias > 0 ? `النموذج <b>أبرد</b> من الواقع بـ ${NU(bias, 1, "°C")} في المتوسط` : `النموذج <b>أحرّ</b> من الواقع بـ ${NU(-bias, 1, "°C")} في المتوسط`}. أرشيف ERA5 يتأخر نحو 5 أيام فتنقص الأيام الأخيرة من خطه.` : "";
    }

    // 4) خطأ النموذج شهرياً في محطة التصحيح
    if (cal) {
      const B = q("SELECT var, month, n, bias, mae FROM station_bias WHERE station_id = ? AND var IN ('t_max','t_min') ORDER BY month", [cal.id]);
      const bx = {}, bn = {}; B.forEach(r => { (r.var === "t_max" ? bx : bn)[r.month] = r; });
      U.$("#db-g-bias-h").textContent = `خطأ نموذج ERA5 في ${cal.name_ar} لكل شهر`;
      chart("ground", U.$("#db-g-bias"), { type: "bar", data: { labels: MONTHS, datasets: [
        { label: "العظمى", data: MONTHS.map((_, i) => bx[i + 1] ? bx[i + 1].bias : null), backgroundColor: ECO.tint("crimson", 0.75), borderRadius: 3 },
        { label: "الصغرى", data: MONTHS.map((_, i) => bn[i + 1] ? bn[i + 1].bias : null), backgroundColor: ECO.tint("indigo", 0.75), borderRadius: 3 }] },
        options: { scales: { x: { ticks: { maxRotation: 60, minRotation: 45, font: { size: 10 } } } } } });
      const worst = Object.values(bx).sort((a, b) => Math.abs(b.bias) - Math.abs(a.bias))[0];
      const nd = q1("SELECT COUNT(*) n, MIN(date) a, MAX(date) b FROM station_daily WHERE station_id = ? AND t_max IS NOT NULL AND era5_t_max IS NOT NULL", [cal.id]);
      U.$("#db-g-bias-cap").innerHTML = `${worst ? `أكبر خطأ في ${MONTHS[worst.month - 1]}: القياس الحقيقي ${worst.bias > 0 ? "أعلى" : "أقل"} من النموذج بـ ${NU(Math.abs(worst.bias), 1, "°C")} للعظمى. ` : ""}العمود فوق الصفر يعني أن النموذج أبرد من الواقع. محسوب على ${N(nd.n, 0)} يوماً من قياسات ${esc(cal.name_ar)} (${nd.a ? nd.a.slice(0, 4) : ""}–${nd.b ? nd.b.slice(0, 4) : ""}) مقابل ERA5 في الأيام نفسها.`;
    }

    // 5) هل يرى نموذج CAMS الغبار الذي رُصد فعلاً؟
    if (now) {
      const rows = q("SELECT substr(date,1,7) m, SUM(dust_hours > 0) obs, SUM(cams_dust >= 100) cams, SUM(dust_hours > 0 AND cams_dust >= 100) hit, SUM(dust_hours > 0 AND cams_dust IS NOT NULL) obsN, SUM(cams_dust >= 100 AND dust_hours = 0) fa FROM station_daily WHERE station_id = ? AND cams_dust IS NOT NULL GROUP BY m ORDER BY m DESC LIMIT 24", [now.id]).reverse();
      U.$("#db-g-dust-h").textContent = `الغبار في ${now.name_ar}: المرصود فعلاً مقابل نموذج CAMS`;
      if (rows.length) {
        chart("ground", U.$("#db-g-dust"), { type: "bar", data: { labels: rows.map(r => fM(r.m)), datasets: [
          { label: "أيام رُصد فيها غبار فعلاً", data: rows.map(r => r.obs), backgroundColor: ECO.tint("silt", 0.85), borderRadius: 3 },
          { label: "أيام قدّر فيها CAMS غباراً ≥ 100", data: rows.map(r => r.cams), backgroundColor: ECO.tint("river", 0.6), borderRadius: 3 }] },
          options: { scales: { x: { ticks: { maxRotation: 60, minRotation: 45, font: { size: 10 } } } } } });
        const T = q1("SELECT SUM(dust_hours > 0) obs, SUM(dust_hours > 0 AND cams_dust >= 100) hit, SUM(cams_dust >= 100) cams, SUM(cams_dust >= 100 AND dust_hours = 0) fa, COUNT(*) n FROM station_daily WHERE station_id = ? AND cams_dust IS NOT NULL AND dust_hours IS NOT NULL", [now.id]);
        U.$("#db-g-dust-cap").innerHTML = T && T.obs ? `منذ آب 2022: رصدت المحطة غباراً أو رمالاً في ${N(T.obs, 0)} يوماً من ${N(T.n, 0)}. قدّر النموذج غباراً عالياً في ${N(100 * T.hit / T.obs, 0)}% من هذه الأيام، وقدّره في ${N(T.fa, 0)} يوماً لم يُرصد فيها غبار. هذا يبيّن لماذا نعامل أرقام غبار CAMS كتقدير لا كقياس.` : "";
      }
    }

    plume(d);

    // 5ب) نموذجنا للغبار مقابل CAMS
    if (S.dustM) {
      const E = {}; q("SELECT * FROM dust_eval").forEach(r => { E[r.model] = r; });
      const P = q("SELECT date, prob, cams_dust, obs_dust, kind FROM dust_prob WHERE district_id = ? ORDER BY date DESC LIMIT 120", [d.id]).reverse();
      const L = E.logistic, C = E.cams_100, Pe = E.persistence;
      const row = (name, r) => r ? `<tr><td>${name}</td><td class="num">${U.fmt(100 * r.pod, 0)}%</td><td class="num">${U.fmt(100 * r.far, 0)}%</td><td class="num"><b>${U.fmt(r.csi, 2)}</b></td><td class="num">${U.fmt(r.auc, 2)}</td></tr>` : "";
      U.$("#db-g-dm").innerHTML = `<div class="panel-h"><h3>احتمال الغبار الفعلي في ${esc(d.name_ar)}</h3><span class="sub">انحدار لوجستي متعلَّم من أيام الغبار المرصودة في المطارات</span></div>
        <div class="chart-box sm"><canvas id="db-g-dm-c"></canvas></div>
        ${L ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطريقة</th><th class="num">كشف</th><th class="num">إنذار كاذب</th><th class="num">CSI</th><th class="num">AUC</th></tr></thead><tbody>
          ${row("نموذجنا", L)}${row("CAMS (غبار ≥ 100)", C)}${row("اليوم مثل أمس", Pe)}</tbody></table></div>
        <p class="db-cap">اختُبر على سنة لم يرها النموذج (${fD(L.test_from)} ← ${fD(L.test_to)}، ${N(L.n_test, 0)} يوماً فيها ${N(L.n_events, 0)} يوم غبار مرصود في بغداد وأربيل وكركوك). CSI مؤشر النجاح: 1 مثالي و0 فاشل. «كشف» = نسبة أيام الغبار الحقيقية التي نبّه عليها، و«إنذار كاذب» = نسبة تنبيهاته التي لم يُرصد فيها غبار. التوقع ليوم واحد صعب في كل العالم، والرقم المهم أن نموذجنا ${L.csi > (C ? C.csi : 0) ? `أدق من CAMS بنحو ${N(L.csi / Math.max(0.01, C.csi), 1)} مرة` : "لم يتفوق على CAMS بعد"}. يُطبَّق على ${esc(d.name_ar)} بقيم CAMS والطقس عند القضاء وبرصد أقرب محطة لليوم السابق.</p>` : ""}`;
      if (P.length) chart("ground", U.$("#db-g-dm-c"), { type: "line", data: { labels: P.map(r => r.date), datasets: [
        { label: "احتمال الغبار (نموذجنا) %", data: P.map(r => 100 * r.prob), borderColor: ECO.COL.silt, backgroundColor: ECO.tint("silt", 0.15), fill: true, borderWidth: 1.6, pointRadius: P.map(r => r.kind === "forecast" ? 4 : 0), yAxisID: "y" },
        { type: "bar", label: "رُصد غبار فعلاً في أقرب محطة", data: P.map(r => r.obs_dust === 1 ? 100 : null), backgroundColor: ECO.tint("crimson", 0.55), barPercentage: 1, categoryPercentage: 1, yAxisID: "y" },
        { label: "غبار CAMS µg/m³", data: P.map(r => r.cams_dust), borderColor: ECO.tint("river", 0.6), borderWidth: 1, pointRadius: 0, yAxisID: "y2" }] },
        options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: xTicks }, y: { position: "right", min: 0, max: 100, title: { display: true, text: "%" } }, y2: { position: "left", grid: { display: false }, beginAtZero: true } } } });
    }

    // 6) قائمة المحطات
    const L = q(`SELECT s.*, (SELECT COUNT(*) FROM station_daily x WHERE x.station_id = s.id) n,
      (SELECT dist_km FROM district_stations WHERE district_id = :d AND station_id = s.id LIMIT 1) dk FROM stations s ORDER BY s.kind, s.id`, { ":d": d.id });
    U.$("#db-g-list").innerHTML = `<ul class="db-st-list">${L.map(s => `<li><b>${esc(s.name_ar)}</b> <small class="muted">${LTR(s.icao || "")}</small>
        <span>${s.kind === "current" ? `<em class="db-live">تبث الآن</em>` : "أرشيف منتهٍ"} · ${U.fmt(km(d.lat, d.lon, s.lat, s.lon), 0)} كم عن ${esc(d.name_ar)} · ${s.first_date ? `${s.first_date.slice(0, 4)}–${s.last_date.slice(0, 4)}` : "—"} (${U.fmt(s.n, 0)} يوماً)</span></li>`).join("")}</ul>
      <p class="db-cap">${esc(SNAME(now ? now.id : ""))} هي أقرب محطة تبث إلى ${esc(d.name_ar)}. المحطات المؤرشفة داخل الأقضية (تكريت وبيجي وبلد) توقفت عن النشر العام، لكن سجلها الحقيقي يكشف خطأ النموذج في المكان نفسه.</p>`;
  }



  /* ------------------------------------------------------------------
     من الفضاء: غازات Sentinel-5P، حرائق MODIS وحرق الغاز، الغطاء النباتي، حرارة ماء دجلة
  ------------------------------------------------------------------ */
  const GASN = { no2: ["ثاني أكسيد النتروجين NO₂", "عمود التروبوسفير، من المصافي ومحطات الكهرباء والمرور", ECO.COL.rust], so2: ["ثاني أكسيد الكبريت SO₂", "العمود الكلي، من حرق النفط الثقيل والمصافي (قياسه ضعيف الدقة قرب الصفر)", ECO.COL.silt], co: ["أول أكسيد الكربون CO", "العمود الكلي، من الاحتراق غير الكامل", ECO.COL.violet] };
  function sen(xs, ys) {   // ميل ثيل–سن واختبار مان–كندال (ثابت أمام القيم الشاذة)
    const n = xs.length; if (n < 8) return null;
    const sl = []; let S0 = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { sl.push((ys[j] - ys[i]) / (xs[j] - xs[i])); S0 += Math.sign(ys[j] - ys[i]); }
    sl.sort((a, b) => a - b);
    const v = n * (n - 1) * (2 * n + 5) / 18, z = S0 > 0 ? (S0 - 1) / Math.sqrt(v) : S0 < 0 ? (S0 + 1) / Math.sqrt(v) : 0;
    return { slope: sl[sl.length >> 1], z, p: 2 * (1 - ECO.stats.pnorm(Math.abs(z))) };
  }
  function rSat(el) {
    clearCharts("sat"); clearCharts("sat-gas");
    const d = dist();
    const has = t => hasT(t) && !!q1(`SELECT 1 x FROM ${t} LIMIT 1`);
    if (!has("s5p_daily") && !has("fire_pixels") && !has("ndvi_16d") && !has("river_lst")) {
      el.innerHTML = `<div class="notice info">${ico("i-info")}<span>بيانات الأقمار الصناعية أضيفت حديثاً وتظهر بعد تحديث القاعدة القادم، ثم تكمل أرشيفها القديم تدريجياً كل يوم.</span></div>`; return;
    }
    el.innerHTML = `<div class="notice info">${ico("i-info")}<span>كل ما في هذا القسم <b>قياسات أقمار صناعية حقيقية</b>: Sentinel-5P للغازات، وMODIS للحرائق والنبات، وLandsat لحرارة الماء. يكتمل الأرشيف القديم تدريجياً مع كل تحديث يومي.</span></div>
      <div class="panel" id="db-s-gas"></div>
      <div class="grid g-2 db-g2"><div class="panel" id="db-s-fire"></div><div class="panel" id="db-s-flare"></div></div>
      <div class="grid g-2 db-g2"><div class="panel" id="db-s-ndvi"></div><div class="panel" id="db-s-lst"></div></div>`;

    // 1) الغازات
    const G = has("s5p_daily") ? q("SELECT gas, substr(date,1,7) m, AVG(value) v, COUNT(*) n FROM s5p_daily WHERE district_id = ? GROUP BY gas, m ORDER BY m", [d.id]) : [];
    if (G.length) {
      const gases = Object.keys(GASN).filter(g => G.some(r => r.gas === g));
      const months = Array.from(new Set(G.map(r => r.m))).sort();
      const last = q1("SELECT MIN(date) a, MAX(date) b, COUNT(DISTINCT date) n FROM s5p_daily WHERE district_id = ?", [d.id]);
      const cmp = q(`SELECT x.gas, x.district_id, AVG(x.value) v FROM s5p_daily x WHERE x.date > date((SELECT MAX(date) FROM s5p_daily), '-90 day') GROUP BY 1, 2`);
      U.$("#db-s-gas").innerHTML = `<div class="panel-h"><h3>غازات التلوث فوق ${esc(d.name_ar)} من القمر Sentinel-5P</h3><span class="sub">ضمن 15 كم من المركز · µmol/m² · ${N(last.n, 0)} يوماً (${fD(last.a)} ← ${fD(last.b)})</span></div>
        <div class="seg" id="db-s-gsel">${gases.map((g, i) => `<button type="button" data-g="${g}" class="${i ? "" : "on"}">${GASN[g][0].split(" ").pop()}</button>`).join("")}</div>
        <div class="chart-box"><canvas id="db-s-gc"></canvas></div><p class="db-cap" id="db-s-gcap"></p>`;
      const draw = g => {
        clearCharts("sat-gas");
        const R = {}; G.filter(r => r.gas === g).forEach(r => { R[r.m] = r; });
        const c = U.chart(U.$("#db-s-gc"), { type: "bar", data: { labels: months.map(fM), datasets: [{ label: GASN[g][0] + " (متوسط شهري)", data: months.map(m => R[m] ? R[m].v : null), backgroundColor: GASN[g][2] + "bb", borderRadius: 3 }] },
          options: { plugins: { legend: { display: false } }, scales: { x: { ticks: xTicks } } } });
        if (c) (CH["sat-gas"] = CH["sat-gas"] || []).push(c);
        const rk = cmp.filter(r => r.gas === g).sort((a, b) => b.v - a.v), me = rk.findIndex(r => r.district_id === d.id);
        U.$("#db-s-gcap").innerHTML = `${esc(GASN[g][1])}. ${me >= 0 ? `في آخر 90 يوماً ${esc(d.name_ar)} في المرتبة ${me + 1} من ${rk.length} أقضية (${rk.map(r => `${esc(S.D.find(x => x.id === r.district_id).name_ar)} ${U.fmt(r.v, 1)}`).join("، ")}).` : ""} القيمة عمود غاز فوق المنطقة وليست تركيزاً عند سطح الأرض، وتفيد للمقارنة بين الأماكن والأشهر.`;
      };
      U.$("#db-s-gsel").onclick = e => { const b = e.target.closest("[data-g]"); if (!b) return; U.$$("#db-s-gsel button").forEach(x => x.classList.toggle("on", x === b)); draw(b.dataset.g); };
      draw(gases[0]);
    } else U.$("#db-s-gas").innerHTML = `<div class="panel-h"><h3>غازات التلوث من Sentinel-5P</h3></div><p class="empty">قيد التنزيل؛ تظهر بعد التحديث القادم.</p>`;

    // 2) الحرائق
    if (has("fire_pixels")) {
      const F = q("SELECT substr(date,1,7) m, COUNT(*) n, SUM(near_kind IS NOT NULL) nf FROM fire_pixels WHERE district_id = ? GROUP BY m ORDER BY m", [d.id]);
      const T = q1("SELECT COUNT(*) n, MIN(date) a, MAX(date) b, SUM(near_kind IS NOT NULL) nf FROM fire_pixels WHERE district_id = ?", [d.id]);
      U.$("#db-s-fire").innerHTML = `<div class="panel-h"><h3>الحرائق المرصودة حول ${esc(d.name_ar)}</h3><span class="sub">MODIS Terra وAqua · بكسل 1 كم</span></div>
        ${F.length ? `<div class="chart-box sm"><canvas id="db-s-fc"></canvas></div><p class="db-cap">${N(T.n, 0)} رصد حريق ضمن 40 كم (${fD(T.a)} ← ${fD(T.b)})، منها ${N(T.nf, 0)} على بعد 2 كم أو أقل من منشأة نفطية أو صناعية مرسومة. الحرائق الصيفية المتفرقة غالباً حرق مخلفات زراعية أو نفايات.</p>` : `<p class="empty">لم تُرصد حرائق بعد في الأرشيف المعالَج.</p>`}`;
      if (F.length) chart("sat", U.$("#db-s-fc"), { type: "bar", data: { labels: F.map(r => fM(r.m)), datasets: [{ label: "قرب منشأة", data: F.map(r => r.nf), backgroundColor: ECO.tint("crimson", 0.8), stack: "a" }, { label: "حرائق أخرى", data: F.map(r => r.n - r.nf), backgroundColor: ECO.tint("silt", 0.7), stack: "a" }] },
        options: { scales: { x: { stacked: true, ticks: xTicks }, y: { stacked: true } } } });
      const H0 = q("SELECT * FROM fire_hotspots WHERE district_id = ? ORDER BY days_365 DESC", [d.id]), H = [];
      H0.forEach(h => { const c = H.find(x => km(x.lat, x.lon, h.lat, h.lon) <= 4); if (c) { c.n++; c.mx = Math.max(c.mx, h.days_365); if (!c.name && h.near_name) c.name = h.near_name; if (h.last_date > c.last) c.last = h.last_date; c.frp.push(h.mean_frp); } else H.push({ lat: h.lat, lon: h.lon, n: 1, mx: h.days_365, name: h.near_name, kind: h.near_kind, last: h.last_date, frp: [h.mean_frp] }); });
      U.$("#db-s-flare").innerHTML = `<div class="panel-h"><h3>مصادر حرارية دائمة (شعلات غاز ومنشآت)</h3><span class="sub">بكسل 1 كم يحترق 20 يوماً أو أكثر خلال سنة</span></div>
        ${H.length ? `<ul class="db-st-list">${H.slice(0, 8).map(h => `<li><b>${h.name ? esc(h.name) : h.kind ? esc((KIND[h.kind] || [h.kind])[0]) : "موقع غير مرسوم في الخرائط"}</b>
          <span>${N(h.n, 0)} ${h.n === 1 ? "بكسل" : "بكسلات"} مشتعلة بشكل دائم، أكثرها ${N(h.mx, 0)} يوماً في آخر سنة · متوسط القدرة ${NU(U.mean(h.frp.filter(U.isNum)), 0, "MW")} · آخر رصد ${fD(h.last)} · ${LTR(h.lat.toFixed(2) + ", " + h.lon.toFixed(2))}</span></li>`).join("")}</ul>
          <p class="db-cap">الاحتراق المستمر شبه اليومي في الموقع نفسه بصمة شعلات حرق الغاز المصاحب في الحقول والمصافي، وهي مصدر رئيسي لـ NO₂ والسخام وغازات الاحتباس.</p>`
        : `<p class="empty">لا مصادر حرارية دائمة ضمن 40 كم من ${esc(d.name_ar)} في الأرشيف المعالَج حتى الآن.</p>`}`;
    }

    // 3) الغطاء النباتي
    if (has("ndvi_16d")) {
      const V = q("SELECT substr(date,1,4) y, AVG(ndvi) v, AVG(pct_green) g, COUNT(*) n FROM ndvi_16d WHERE district_id = ? GROUP BY y HAVING n >= 15 ORDER BY y", [d.id]);
      const all = q("SELECT date, ndvi FROM ndvi_16d WHERE district_id = ? ORDER BY date", [d.id]);
      const tr = V.length >= 8 ? sen(V.map(r => +r.y), V.map(r => r.g)) : null;
      U.$("#db-s-ndvi").innerHTML = `<div class="panel-h"><h3>الغطاء النباتي حول ${esc(d.name_ar)}</h3><span class="sub">MODIS NDVI · 250 م · ضمن 10 كم</span></div>
        <div class="chart-box sm"><canvas id="db-s-nc"></canvas></div>
        <p class="db-cap">${tr ? `نسبة الأرض الخضراء (NDVI ≥ 0.3) ${tr.slope > 0 ? "تزداد" : "تتناقص"} بمعدل ${NU(Math.abs(tr.slope * 10), 1, "%")} كل عشر سنوات (ثيل–سن)، ${tr.p <= 0.05 ? `والاتجاه معنوي إحصائياً (مان–كندال p = ${U.fmt(tr.p, 3)}).` : `لكن الاتجاه غير معنوي إحصائياً (p = ${U.fmt(tr.p, 2)}).`} ` : `يحتاج الاتجاه 8 سنوات كاملة على الأقل؛ الأرشيف يكتمل تدريجياً (${N(all.length, 0)} صورة حتى الآن). `}تراجع الغطاء النباتي يزيد مصادر الغبار المحلية.</p>`;
      if (all.length) chart("sat", U.$("#db-s-nc"), { type: "line", data: { labels: all.map(r => r.date), datasets: [{ label: "NDVI", data: all.map(r => r.ndvi), borderColor: ECO.COL.chloro, borderWidth: 1.2, pointRadius: 0 }] },
        options: { plugins: { legend: { display: false } }, scales: { x: { ticks: xTicks } } } });
    }

    // 3ب) نماذج جودة الماء
    if (has("river_pred")) {
      const E = {}; q("SELECT * FROM river_eval").forEach(r => { E[r.task + ":" + r.model] = r; });
      const R = q("SELECT * FROM river_pred WHERE district_id = ? AND task = 'ndti' ORDER BY month", [d.id]);
      const A = q1("SELECT * FROM river_pred WHERE district_id = ? AND task = 'ndci_high' ORDER BY month DESC LIMIT 1", [d.id]);
      const h = E["ndti:hgb"], c = E["ndti:climatology"], la = E["ndci_high:logistic"], lc = E["ndci_high:climatology"];
      const box = document.createElement("div"); box.className = "panel";
      box.innerHTML = `<div class="panel-h"><h3>عكورة دجلة وطحالبها عند ${esc(d.name_ar)}: تقدير بالذكاء الاصطناعي</h3><span class="sub">من التصريف والطقس والموسم</span></div>
        <div class="chart-box sm"><canvas id="db-s-rq"></canvas></div>
        <p class="db-cap">النقاط = عكورة مرصودة من Sentinel-2، والخط = تقدير النموذج حتى للأشهر الغائمة والشهر الجاري${h && c ? `. على آخر سنتين لم يرهما: خطأ النموذج ${U.fmt(h.mae, 3)} مقابل ${U.fmt(c.mae, 3)} للمعدل الموسمي (أفضل بـ ${N(100 * h.skill, 0)}%)` : ""}.</p>
        ${A && la ? `<div class="db-gnow"><div><span class="k">احتمال شهر طحالب مرتفع (${fM(A.month)})</span><b>${N(100 * A.value, 0)}%</b></div><div><span class="k">دقة التنبؤ AUC</span><b>${U.fmt(la.auc, 2)}</b></div></div>
          <p class="db-cap">«مرتفع» = أعلى 20% من مؤشر الكلوروفيل NDCI في السجل. النموذج (AUC ${U.fmt(la.auc, 2)}) أفضل من المعدل الموسمي (${U.fmt(lc.auc, 2)}). تنبيه علمي: في الماء العكر قد يرتفع NDCI بسبب الطمي لا الطحالب وحدها، فأكّده بعيّنة.</p>` : ""}`;
      U.$("#db-s-ndvi").parentNode.after(box);
      if (R.length) chart("sat", U.$("#db-s-rq"), { type: "line", data: { labels: R.map(r => fM(r.month)), datasets: [
        { label: "تقدير النموذج", data: R.map(r => r.value), borderColor: ECO.COL.silt, borderWidth: 1.6, pointRadius: 0 },
        { label: "مدى 80%", data: R.map(r => r.hi), borderColor: ECO.tint("silt", 0.25), pointRadius: 0, borderWidth: 1, fill: "+1", backgroundColor: ECO.tint("silt", 0.1) },
        { label: " ", data: R.map(r => r.lo), borderColor: ECO.tint("silt", 0.25), pointRadius: 0, borderWidth: 1 },
        { label: "مرصود (Sentinel-2)", data: R.map(r => r.observed), borderColor: ECO.COL.river, backgroundColor: ECO.COL.river, showLine: false, pointRadius: 4 }] },
        options: { plugins: { legend: { labels: { filter: i => i.text.trim() } } }, scales: { x: { ticks: xTicks } } } });
    }

    // 4) حرارة ماء دجلة
    if (has("river_lst")) {
      const P = q("SELECT * FROM river_points WHERE district_id = ?", [d.id]);
      const main = P.find(p => p.kind === "district");
      const L = main ? q("SELECT date, lst_c FROM river_lst WHERE point_id = ? ORDER BY date", [main.id]) : [];
      const pp = P.filter(p => p.kind === "pp_up").map(u => { const dn = P.find(p => p.kind === "pp_down" && p.source_id === u.source_id);
        const r = dn ? q1(`SELECT COUNT(*) n, AVG(b.lst_c - a.lst_c) dt, MAX(b.lst_c - a.lst_c) mx FROM river_lst a JOIN river_lst b ON a.date = b.date WHERE a.point_id = ? AND b.point_id = ?`, [u.id, dn.id]) : null;
        return { u, dn, r }; }).filter(x => x.r && x.r.n);
      U.$("#db-s-lst").innerHTML = `<div class="panel-h"><h3>حرارة سطح ماء دجلة عند ${esc(d.name_ar)}</h3><span class="sub">Landsat 8/9 · 30 م · °C</span></div>
        ${L.length ? `<div class="chart-box sm"><canvas id="db-s-lc"></canvas></div>` : `<p class="empty">لا مشاهد صافية معالَجة بعد.</p>`}
        ${pp.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>محطة الكهرباء</th><th class="num">مشاهد</th><th class="num">فرق الحرارة بعدها</th><th class="num">أعلى فرق</th></tr></thead><tbody>
          ${pp.map(x => `<tr><td>${esc(x.u.label.replace(/^قبل /, "").replace(/ بـ 1 كم$/, ""))}</td><td class="num">${N(x.r.n, 0)}</td><td class="num"><b class="${x.r.dt >= 1 ? "bad" : ""}">${x.r.dt >= 0 ? "+" : ""}${U.fmt(x.r.dt, 1)}°</b></td><td class="num">${U.fmt(x.r.mx, 1)}°</td></tr>`).join("")}</tbody></table></div>
          <p class="db-cap">الفرق = حرارة الماء بعد المحطة بـ 1.5 كم ناقص قبلها بـ 1 كم في المشهد نفسه. فرق موجب مستمر يدل على تصريف مياه تبريد ساخنة (تلوث حراري) يقلّل الأكسجين المذاب.</p>` : ""}
        <p class="db-cap">حرارة السطح (أول مليمترات) من القمر وقت مروره نحو 10:30 صباحاً، وتختلف قليلاً عن حرارة عمق الماء.</p>`;
      if (L.length) chart("sat", U.$("#db-s-lc"), { type: "line", data: { labels: L.map(r => r.date), datasets: [{ label: "°C", data: L.map(r => r.lst_c), borderColor: ECO.COL.river, borderWidth: 1.2, pointRadius: 2 }] },
        options: { plugins: { legend: { display: false } }, scales: { x: { ticks: xTicks } } } });
    }
  }

  /* ------------------------------------------------------------------
     خطة أخذ العينات: مواقع حقيقية على مجرى دجلة حول مصادر التلوث المرسومة،
     ومواسم من سجل التصريف والحرارة، وعدد المكررات من معامل الاختلاف
  ------------------------------------------------------------------ */
  async function getTigris() {
    if (S.tigris) return S.tigris;
    try {
      const c = await openCache(), key = RAW + "tigris.json";
      let r = c && await c.match(key);
      if (!r) { r = await fetch(key); if (r.ok && c) c.put(key, r.clone()); }
      S.tigris = r && r.ok !== false ? await r.json() : [];
    } catch (e) { S.tigris = []; }
    return S.tigris;
  }
  function nearestOnRiver(lines, lat, lon) {
    let best = null;
    lines.forEach((ln, li) => ln.forEach((p, i) => { const dk = km(lat, lon, p[0], p[1]); if (!best || dk < best.dk) best = { li, i, dk }; }));
    return best;
  }
  /* السير على المجرى: dir = +1 مع التيار (نحو الجنوب في صلاح الدين)، −1 عكسه */
  function walk(ln, i, dir, dist) {
    const span = Math.min(30, ln.length - 1), a = ln[Math.max(0, i - span)], b = ln[Math.min(ln.length - 1, i + span)];
    const down = b[0] < a[0] ? 1 : -1;               // أي اتجاه في ترتيب النقاط يذهب جنوباً
    const step = dir * down; let acc = 0, j = i;
    while (acc < dist) { const k = j + step; if (k < 0 || k >= ln.length) break; acc += km(ln[j][0], ln[j][1], ln[k][0], ln[k][1]); j = k; }
    return { p: ln[j], ok: acc >= dist * 0.8 };
  }
  function tInv975(df) { let lo = 0, hi = 50; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (ECO.stats.pT2(m, df) > 0.05 ? (lo = m) : (hi = m)); } return (lo + hi) / 2; }
  function replicates(cv, e) {
    if (!(cv > 0 && e > 0)) return null;
    let n = Math.max(2, Math.ceil((1.96 * cv / e) ** 2));
    for (let it = 0; it < 20; it++) { const m = Math.max(2, Math.ceil((tInv975(n - 1) * cv / e) ** 2)); if (m === n) break; n = m; }
    return n;
  }
  const PRIO = { refinery: 1, wastewater: 2, oil_facility: 3, power_plant: 4, landfill: 5, industrial: 6, works: 7, oil_storage: 8, quarry: 9, oil_well: 10 };

  async function rPlan(el) {
    const d = dist();
    el.innerHTML = `<p class="muted">جارٍ تحميل مجرى النهر…</p>`;
    const lines = (await getTigris()) || [];
    if (dist().id !== d.id) return;
    // مصادر قريبة من النهر
    const src = q("SELECT * FROM pollution_sources WHERE district_id = ? AND lat IS NOT NULL AND dist_river_km IS NOT NULL AND dist_river_km <= 3 ORDER BY dist_river_km", [d.id])
      .sort((a, b) => (PRIO[a.kind] || 20) - (PRIO[b.kind] || 20) || a.dist_river_km - b.dist_river_km)
      .filter((x, i, arr) => !arr.slice(0, i).some(y => (x.name && y.name === x.name) || km(x.lat, x.lon, y.lat, y.lon) < 1)).slice(0, 3);
    const pts = [];
    const add = (p, kind, why) => { if (!p) return; const x = pts.find(x => km(x.lat, x.lon, p[0], p[1]) < 0.8); if (x) { if (x.n < 2) { x.why += "؛ " + why; x.n++; } return; } pts.push({ lat: +p[0].toFixed(5), lon: +p[1].toFixed(5), kind, why, n: 1 }); };
    const anchor = d.river_lat != null ? nearestOnRiver(lines, d.river_lat, d.river_lon) : null;
    const proj = src.map(s => ({ s, n: nearestOnRiver(lines, s.lat, s.lon) })).filter(x => x.n && x.n.dk < 4);
    if (lines.length && anchor) {
      const ln = lines[anchor.li];
      const onLine = proj.filter(x => x.n.li === anchor.li);
      // ترتيب المصادر مع التيار: الأبعد شمالاً أولاً
      onLine.sort((a, b) => ln[b.n.i][0] - ln[a.n.i][0]);
      const top = onLine.length ? onLine[0].n.i : anchor.i, bottom = onLine.length ? onLine[onLine.length - 1].n.i : anchor.i;
      const ref = walk(ln, top, -1, 5); add(ref.p, "ref", "موقع مرجعي قبل كل المصادر (5 كم عكس التيار)");
      onLine.forEach(({ s }) => { const k = (KIND[s.kind] || [s.kind])[0], nm = s.name ? ` «${s.name}»` : "", i = nearestOnRiver([ln], s.lat, s.lon).i;
        add(walk(ln, i, -1, 0.5).p, "up", `قبل ${k}${nm} بـ 500 م`); add(walk(ln, i, 1, 1).p, "down", `بعد ${k}${nm} بـ 1 كم (نقطة التأثير)`); });
      if (onLine.length) add(walk(ln, bottom, 1, 3).p, "mix", "بعد آخر مصدر بـ 3 كم (منطقة الاختلاط)");
      add(ln[anchor.i], "city", `عند مدينة ${d.name_ar}`);
      const end = walk(ln, bottom, 1, 5); add(end.p, "end", "نهاية القطاع (5 كم بعد آخر مصدر)");
    }
    pts.forEach((p, i) => { p.id = `${d.id.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(2, "0")}`; });
    // المواسم من السجل الحقيقي
    const qc = q("SELECT CAST(substr(date,6,2) AS INTEGER) m, AVG(discharge) v FROM river_daily WHERE district_id = ? GROUP BY m", [d.id]);
    const tc = q("SELECT CAST(substr(date,6,2) AS INTEGER) m, AVG(t_max) v FROM weather_daily WHERE district_id = ? AND src = 'era5' GROUP BY m", [d.id]);
    const hiQ = qc.slice().sort((a, b) => b.v - a.v)[0], loQ = qc.slice().sort((a, b) => a.v - b.v)[0], hot = tc.slice().sort((a, b) => b.v - a.v)[0], cold = tc.slice().sort((a, b) => a.v - b.v)[0];
    const occ = [hiQ && [hiQ.m, `أعلى تصريف (${N(hiQ.v, 0)} م³/ثا): تخفيف أعلى وعكورة من الجريان`], loQ && [loQ.m, `أدنى تصريف (${N(loQ.v, 0)} م³/ثا): أسوأ حالة لتركيز الملوثات`], hot && [hot.m, `أحر شهر (عظمى ${N(hot.v, 0)}°): أعلى نشاط بكتيري وطحلبي وأقل أكسجين`], cold && [cold.m, `أبرد شهر (عظمى ${N(cold.v, 0)}°)`]].filter(Boolean);
    const occU = []; occ.forEach(o => { const x = occU.find(y => y[0] === o[0]); if (x) x[1] += "؛ " + o[1]; else occU.push(o.slice()); });
    // معاملات الاختلاف من البحوث المنشورة للقضاء
    const cvs = q(`SELECT v.item, v.unit, GROUP_CONCAT(v.value) vals, s.title FROM study_values v JOIN studies s ON s.id = v.study_id JOIN study_districts sd ON sd.study_id = s.id
      WHERE sd.district_id = ? AND v.stat = 'value' GROUP BY v.study_id, v.item HAVING COUNT(*) >= 3`, [d.id]).map(r => { const v = r.vals.split(",").map(Number).filter(U.isNum); const m = U.mean(v), sd = U.std(v); return { item: r.item, cv: m > 0 ? 100 * sd / m : NaN, n: v.length, title: r.title }; }).filter(r => U.isNum(r.cv) && r.cv > 0).slice(0, 30);
    S.plan = { d, pts, occU };
    el.innerHTML = `<div class="notice info">${ico("i-info")}<span>خطة مقترحة لأخذ عينات مياه دجلة في ${esc(d.name_ar)}، مبنية على بيانات حقيقية: مجرى النهر من OpenStreetMap، ومصادر التلوث المرسومة ضمن 3 كم من النهر، ومواسم التصريف والحرارة من سجل القاعدة، وتباين القياسات المنشورة. راجعها مع مشرفك وتأكد من إمكانية الوصول والأمان في الموقع.</span></div>
      <div class="grid g-2 db-g2">
        <div class="panel"><div class="panel-h"><h3>مواقع أخذ العينات (${N(pts.length, 0)})</h3><div class="row"><button type="button" class="btn btn-ghost btn-sm" data-plan="csv">${ico("i-down")}CSV</button><button type="button" class="btn btn-ghost btn-sm" data-plan="gpx">${ico("i-gps")}GPX للهاتف</button></div></div>
          <div class="db-map" id="db-plan-map" role="img" aria-label="خريطة مواقع العينات المقترحة"></div>
          <ol class="db-plan-list">${pts.map(p => `<li><b>${p.id}</b> <span class="db-plan-k k-${p.kind}"></span>${esc(p.why)} <small class="muted">${LTR(p.lat + ", " + p.lon)}</small></li>`).join("") || `<li class="muted">لا يتوفر مجرى النهر لهذا القضاء.</li>`}</ol>
          ${!proj.length ? `<p class="db-cap">لا توجد مصادر تلوث مرسومة ضمن 3 كم من النهر في ${esc(d.name_ar)}، فاقتُرح موقع مرجعي وموقع المدينة ونهاية القطاع فقط.</p>` : ""}</div>
        <div>
          <div class="panel"><div class="panel-h"><h3>متى تأخذ العينات</h3><span class="sub">من سجل القضاء</span></div>
            <ul class="db-plan-occ">${occU.map(o => `<li><b>${MONTHS[o[0] - 1]}</b>: ${o[1]}</li>`).join("")}</ul>
            <p class="db-cap">${N(occU.length, 0)} مواعيد تغطي التباين الموسمي الحقيقي في القضاء، وتسمح بتحليل التباين حسب الموسم.</p></div>
          <div class="panel"><div class="panel-h"><h3>كم مكرراً في كل موقع</h3></div>
            <div class="db-ctrl">
              <div class="field"><label for="db-plan-cv">معامل الاختلاف CV%</label><select id="db-plan-cv" class="input">
                <option value="30">افتراضي 30%</option>${cvs.map(c => `<option value="${c.cv.toFixed(1)}">${esc(c.item)}: ${U.fmt(c.cv, 0)}% (بحث منشور، ${c.n} قيم)</option>`).join("")}<option value="custom">قيمة من تجربتك…</option></select></div>
              <div class="field" id="db-plan-cvc-f" hidden><label for="db-plan-cvc">CV% من تجربتك</label><input id="db-plan-cvc" class="input" type="number" min="1" step="1" value="25"></div>
              <div class="field"><label for="db-plan-e">الدقة المطلوبة للمتوسط</label><select id="db-plan-e" class="input"><option value="10">± 10%</option><option value="20" selected>± 20%</option><option value="30">± 30%</option></select></div>
            </div>
            <div id="db-plan-n"></div></div>
        </div>
      </div>`;
    const calcN = () => {
      const sel = U.$("#db-plan-cv").value, cust = sel === "custom"; U.$("#db-plan-cvc-f").hidden = !cust;
      const cv = cust ? +U.$("#db-plan-cvc").value : +sel, e = +U.$("#db-plan-e").value, nRep = replicates(cv, e);
      const tot = nRep ? nRep * pts.length * occU.length : null;
      U.$("#db-plan-n").innerHTML = nRep ? `<div class="db-gnow"><div><span class="k">مكررات لكل موقع وموعد</span><b>${N(nRep, 0)}</b></div><div><span class="k">مجموع العينات</span><b>${N(tot, 0)}</b></div></div>
        <p class="db-cap">n = (t × CV / E)² مع t من توزيع ستيودنت عند ثقة 95%، أي ${N(nRep, 0)} مكررات تقدّر المتوسط ضمن ±${e}% عندما يكون CV ${U.fmt(cv, 0)}%. المجموع = ${N(pts.length, 0)} مواقع × ${N(occU.length, 0)} مواعيد × ${N(nRep, 0)} مكررات. ${nRep > 10 ? "العدد كبير؛ خفّف الدقة المطلوبة أو قلّل المعايير، أو ركّز على مواقع التأثير." : ""}</p>` : "";
    };
    U.$("#db-plan-cv").onchange = calcN; U.$("#db-plan-e").onchange = calcN; U.$("#db-plan-cvc").oninput = calcN; calcN();
    if (window.L && pts.length) {
      const m = L.map(U.$("#db-plan-map"), { scrollWheelZoom: false }); const b = ECO.BASEMAPS.find(x => x.id === "esri") || ECO.BASEMAPS[0];
      L.tileLayer(b.url, { maxNativeZoom: b.max, maxZoom: 18, attribution: b.attr, crossOrigin: true }).addTo(m);
      lines.forEach(ln => L.polyline(ln, { color: ECO.COL.river, weight: 3, opacity: 0.8 }).addTo(m));
      proj.forEach(({ s }) => L.circleMarker([s.lat, s.lon], { radius: 5, color: ECO.COLD.ink0, weight: 1, fillColor: (KIND[s.kind] || [0, ECO.COLD.slate])[1], fillOpacity: 0.95 }).bindTooltip(esc((KIND[s.kind] || [s.kind])[0]) + (s.name ? " · " + esc(s.name) : "")).addTo(m));
      const COLK = { ref: ECO.COL.chloro, up: ECO.COL.river, down: ECO.COL.crimson, mix: ECO.COL.silt, city: ECO.COL.violet, end: ECO.COL.slate };
      pts.forEach(p => L.circleMarker([p.lat, p.lon], { radius: 7, color: "#fff", weight: 2, fillColor: COLK[p.kind], fillOpacity: 1 }).bindTooltip(`${p.id}: ${esc(p.why)}`).addTo(m));
      m.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lon])).pad(0.25));
      setTimeout(() => m.invalidateSize(), 80);
    }
    el.onclick = e => {
      const b = e.target.closest("[data-plan]"); if (!b || !S.plan) return;
      const P = S.plan;
      if (b.dataset.plan === "csv") save(new Blob([csvOf(["id", "lat", "lon", "purpose"], P.pts.map(p => [p.id, p.lat, p.lon, p.why]))], { type: "text/csv;charset=utf-8" }), `خطة-عينات-${P.d.id}.csv`);
      else {
        const x = s2 => String(s2).replace(/[<&>"]/g, c => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;", '"': "&quot;" })[c]);
        const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="EcoBio AI" xmlns="http://www.topografix.com/GPX/1/1">\n${P.pts.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${x(p.id)}</name><desc>${x(p.why)}</desc></wpt>`).join("\n")}\n</gpx>\n`;
        save(new Blob([gpx], { type: "application/gpx+xml" }), `خطة-عينات-${P.d.id}.gpx`);
      }
    };
  }

  /* ------------------------------------------------------------------
     2) السلاسل الزمنية
  ------------------------------------------------------------------ */
  function paramOptions(sel, only) {
    const groups = {};
    Object.keys(COLS).forEach(code => { const p = S.P[code]; if (!p || (only && !only.includes(code))) return; (groups[p.category] = groups[p.category] || []).push(p); });
    return Object.keys(groups).map(c => `<optgroup label="${esc(CAT[c] || c)}">${groups[c].map(p => `<option value="${p.code}"${p.code === sel ? " selected" : ""}>${esc(p.name_ar)}${p.unit ? ` (${esc(p.unit)})` : ""}</option>`).join("")}</optgroup>`).join("");
  }

  function getSeries(p, did, span) {
    const [t, c, monthly] = COLS[p];
    const kc = monthly ? "month" : "date";
    let where = `district_id = ? AND ${c} IS NOT NULL`; const args = [did];
    if (/weather/.test(t)) { where += " AND date <= ?"; args.push(today()); }
    const last = (q1(`SELECT MAX(${kc}) m FROM ${t} WHERE ${where}`, args) || {}).m;
    if (!last) return { pts: [], raw: [], agg: "day" };
    if (span) {
      if (monthly) { where += " AND month >= strftime('%Y-%m', date(?, ?))"; args.push(last + "-01", `-${span} day`); }
      else { where += " AND date > date(?, ?)"; args.push(last, `-${span} day`); }
    }
    const raw = q(`SELECT ${kc} x, ${c} y FROM ${t} WHERE ${where} ORDER BY x`, args);
    if (!monthly && raw.length > 1200) {
      return { agg: "month", raw, pts: q(`SELECT substr(date, 1, 7) x, AVG(${c}) y FROM ${t} WHERE ${where} GROUP BY x ORDER BY x`, args) };
    }
    return { agg: monthly ? "monthly" : "day", raw, pts: raw };
  }

  function rSeries(el) {
    if (!el.dataset.built) {
      el.innerHTML = `<div class="db-ctrl">
          <div class="field"><label for="db-ts-p">المعيار</label><select id="db-ts-p" class="input">${paramOptions(S.ts.p)}</select></div>
          <div class="field"><span class="lbl" id="db-ts-span-l">المدة</span><div class="seg" id="db-ts-span" role="group" aria-labelledby="db-ts-span-l">${[[90, "3 أشهر"], [365, "سنة"], [1095, "3 سنوات"], [0, "كل السجل"]].map(([v, l]) => `<button type="button" data-span="${v}" class="${v === S.ts.span ? "on" : ""}">${l}</button>`).join("")}</div></div>
          <div class="field"><label for="db-ts-cmp">قارن مع قضاء آخر</label><select id="db-ts-cmp" class="input"><option value="">بلا مقارنة</option>${S.D.map(d => `<option value="${d.id}">${esc(d.name_ar)}</option>`).join("")}</select></div>
        </div>
        <div class="panel"><div class="panel-h"><h3 id="db-ts-h"></h3><div class="row"><button type="button" class="btn btn-ghost btn-sm" data-db-csv>${ico("i-down")}CSV</button><button type="button" class="btn btn-ghost btn-sm" data-db-xlsx>${ico("i-table")}Excel للقضاء</button></div></div>
          <div class="chart-box lg"><canvas id="db-ts-c"></canvas></div><p class="db-cap" id="db-ts-cap"></p></div>
        <div class="db-stats" id="db-ts-stats"></div>
        <div class="grid g-2 db-g2">
          <div class="panel"><div class="panel-h"><h3>الدورة الموسمية</h3><span class="sub">متوسط كل شهر على كامل السجل</span></div><div class="chart-box sm"><canvas id="db-ts-clim"></canvas></div></div>
          <div class="panel"><div class="panel-h"><h3>حسب السنة</h3></div><div class="tbl-wrap db-years" id="db-ts-years"></div></div>
        </div>`;
      el.dataset.built = "1";
      U.$("#db-ts-p").onchange = e => { S.ts.p = e.target.value; drawSeries(); };
      U.$("#db-ts-cmp").onchange = e => { S.ts.cmp = e.target.value; drawSeries(); };
      U.$("#db-ts-span").onclick = e => { const b = e.target.closest("[data-span]"); if (!b) return; S.ts.span = +b.dataset.span; U.$$("#db-ts-span button").forEach(x => x.classList.toggle("on", x === b)); drawSeries(); };
    }
    U.$$("#db-ts-cmp option").forEach(o => { o.disabled = o.value === S.d; });
    if (S.ts.cmp === S.d) { S.ts.cmp = ""; U.$("#db-ts-cmp").value = ""; }
    drawSeries();
  }

  function drawSeries() {
    clearCharts("series");
    const d = dist(), p = S.ts.p, P = S.P[p] || {}, [t, c, monthly] = COLS[p], lim = P.limit_value;
    const A = getSeries(p, d.id, S.ts.span), B = S.ts.cmp ? getSeries(p, S.ts.cmp, S.ts.span) : null;
    const cmpD = B && S.D.find(x => x.id === S.ts.cmp);
    const unit = P.unit ? ` (${P.unit})` : "";
    U.$("#db-ts-h").textContent = `${P.name_ar || p} في ${d.name_ar}${cmpD ? " و" + cmpD.name_ar : ""}`;
    const labels = Array.from(new Set(A.pts.map(r => r.x).concat(B ? B.pts.map(r => r.x) : []))).sort();
    const map = arr => { const m = {}; arr.forEach(r => { m[r.x] = r.y; }); return labels.map(x => m[x] ?? null); };
    const ds = [{ label: d.name_ar + unit, data: map(A.pts), borderColor: DCOL[d.id], backgroundColor: DCOL[d.id] + "22", fill: !B, borderWidth: 1.5, pointRadius: monthly ? 3 : 0, spanGaps: monthly }];
    if (B) ds.push({ label: cmpD.name_ar + unit, data: map(B.pts), borderColor: DCOL[cmpD.id], borderWidth: 1.5, pointRadius: monthly ? 3 : 0, spanGaps: monthly });
    if (lim && (A.agg === "day" || p === "aqi_pm25")) ds.push(limitLine(labels, lim, `الحد: ${lim} (${P.limit_ref || ""})`));
    chart("series", U.$("#db-ts-c"), { type: "line", data: { labels, datasets: ds },
      options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: xTicks }, y: { beginAtZero: ["air", "river"].includes(P.category) } } } });
    const cat = P.category;
    U.$("#db-ts-cap").innerHTML = `${esc(SRC_NOTE[cat] || "")}${A.agg === "month" ? " المدة طويلة فعُرض المتوسط الشهري؛ الإحصاءات أدناه محسوبة على القيم اليومية." : ""}${p === "o3" ? " قيمة الأوزون هنا أعلى متوسط لثماني ساعات خلال اليوم، وهو ما يقارن به حد الصحة العالمية." : ""}`;

    const ys = A.raw.map(r => r.y).filter(U.isNum);
    const over = lim ? ys.filter(v => v > lim).length : null;
    const stat = (k, v, dd) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div>${dd ? `<div class="d">${dd}</div>` : ""}</div>`;
    U.$("#db-ts-stats").innerHTML = ys.length ? [
      stat("عدد القيم", N(ys.length, 0), `${A.raw.length ? (monthly ? fM(A.raw[0].x) : fD(A.raw[0].x)) : ""} ← ${A.raw.length ? (monthly ? fM(A.raw[A.raw.length - 1].x) : fD(A.raw[A.raw.length - 1].x)) : ""}`),
      stat("المتوسط", N(U.mean(ys)), "الوسيط " + U.fmt(U.median(ys), "auto")),
      stat("الأدنى", N(Math.min(...ys)), "الانحراف المعياري " + U.fmt(U.std(ys), "auto")),
      stat("الأعلى", N(Math.max(...ys)), monthly ? fM(A.raw.find(r => r.y === Math.max(...ys)).x) : fD(A.raw.find(r => r.y === Math.max(...ys)).x)),
      lim ? stat("فوق الحد", `${N(100 * over / ys.length, 0)}%`, `${N(over, 0)} ${monthly ? "شهراً" : "يوماً"} فوق ${lim}`) : ""
    ].join("") : `<p class="empty">لا توجد قيم لهذا المعيار في هذه المدة.</p>`;

    // الدورة الموسمية والسنوات (كامل السجل)
    const kc = monthly ? "month" : "date";
    const w = `district_id = ? AND ${c} IS NOT NULL${/weather/.test(t) ? " AND date <= ?" : ""}`, wa = /weather/.test(t) ? [d.id, today()] : [d.id];
    const clim = q(`SELECT CAST(substr(${kc}, 6, 2) AS INTEGER) m, AVG(${c}) y FROM ${t} WHERE ${w} GROUP BY m ORDER BY m`, wa);
    const cm = {}; clim.forEach(r => { cm[r.m] = r.y; });
    chart("series", U.$("#db-ts-clim"), { type: "bar", data: { labels: MONTHS, datasets: [{ label: (P.name_ar || p) + unit, data: MONTHS.map((_, i) => cm[i + 1] ?? null), backgroundColor: DCOL[d.id] + "aa", borderRadius: 4 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxRotation: 60, minRotation: 45, font: { size: 10 } } } } } });
    const yrs = q(`SELECT substr(${kc}, 1, 4) yr, COUNT(${c}) n, AVG(${c}) m, MIN(${c}) mn, MAX(${c}) mx${lim ? `, SUM(${c} > ${+lim}) o` : ""} FROM ${t} WHERE ${w} GROUP BY yr ORDER BY yr DESC`, wa);
    U.$("#db-ts-years").innerHTML = `<table class="tbl"><thead><tr><th>السنة</th><th class="num">${monthly ? "أشهر" : "أيام"}</th><th class="num">المتوسط</th><th class="num">الأدنى</th><th class="num">الأعلى</th>${lim ? `<th class="num">فوق ${lim}</th>` : ""}</tr></thead>
      <tbody>${yrs.map(r => `<tr><td>${esc(r.yr)}</td><td class="num">${U.fmt(r.n, 0)}</td><td class="num">${U.fmt(r.m, "auto")}</td><td class="num">${U.fmt(r.mn, "auto")}</td><td class="num">${U.fmt(r.mx, "auto")}</td>${lim ? `<td class="num">${U.fmt(r.o, 0)} <small class="muted">(${U.fmt(100 * r.o / r.n, 0)}%)</small></td>` : ""}</tr>`).join("")}</tbody></table>`;
    S.tsLast = { labels, ds: ds.filter(x => !String(x.label).startsWith("الحد")), name: `${p}_${d.id}${cmpD ? "_" + cmpD.id : ""}` };
  }

  function csvOf(header, rows) {
    const cell = v => v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
    return "﻿" + [header].concat(rows).map(r => r.map(cell).join(",")).join("\n");
  }
  function save(blob, name) { if (ECO.native && ECO.native.save) return ECO.native.save(blob, name); ECO.xlsx.download(blob, name); }

  function exportDistrictXlsx() {
    const d = dist();
    const sheet = (name, sql) => { const r = S.db.exec(sql, [d.id])[0]; return { name, rows: r ? [r.columns].concat(r.values) : [["لا بيانات"]] }; };
    const blob = ECO.xlsx.write([
      sheet("الهواء اليومي", "SELECT date, pm2_5, pm2_5_max, pm10, dust, no2, so2, o3, o3_max, co, aqi_pm25, aqi, hours FROM air_daily WHERE district_id = ? ORDER BY date"),
      sheet("الطقس اليومي", "SELECT date, t_max, t_min, t_mean, precip, wind_max, wind_dir, rh_mean, et0, radiation, src FROM weather_daily WHERE district_id = ? ORDER BY date"),
      sheet("تصريف دجلة", "SELECT date, discharge FROM river_daily WHERE district_id = ? ORDER BY date"),
      ...(S.ground ? [
        sheet("حرارة مصححة بالقياس", "SELECT date, t_max AS t_max_era5, t_max_adj, t_min AS t_min_era5, t_min_adj, calib_station FROM v_weather_corrected WHERE district_id = ? ORDER BY date"),
        sheet("قياس أقرب مطار", "SELECT s.name_ar AS station, x.date, x.t_max, x.t_min, x.t_mean, x.rh_mean, x.wind_mean, x.wind_max, x.vis_min, x.dust_hours, x.rain_hours, x.era5_t_max, x.cams_dust FROM station_daily x JOIN stations s ON s.id = x.station_id WHERE x.station_id = (SELECT station_id FROM district_stations WHERE district_id = ? AND role = 'now') ORDER BY x.date")] : []),
      sheet("Sentinel-2 شهري", "SELECT month, ndti, ndci, ndti_p90, ndci_p90, n_pixels, scene_date, cloud_pct, scene_id FROM water_rs_monthly WHERE district_id = ? ORDER BY month"),
      sheet("توقعات", "SELECT for_date, model, value, lo, hi, run_at FROM forecasts WHERE district_id = ? ORDER BY for_date, model"),
      { name: "المصادر", rows: [["المصدر", "المزوّد", "الدقة", "الترخيص", "المرجع"]].concat(q("SELECT * FROM sources").map(s => [s.name, s.provider, s.resolution, s.license, s.citation])) }
    ]);
    save(blob, `EcoBio-${d.id}-${today()}.xlsx`);
  }

  /* ------------------------------------------------------------------
     3) الذكاء الاصطناعي
  ------------------------------------------------------------------ */
  function rAI(el) {
    clearCharts("ai");
    const d = dist();
    const runAt = (q1("SELECT MAX(run_at) r FROM model_runs WHERE district_id = ?", [d.id]) || {}).r;
    const head = `<div class="db-ai-head"><div class="seg" id="db-ai-task" role="group" aria-label="أفق التوقّع"><button type="button" data-task="pm25_d1" class="${S.task === "pm25_d1" ? "on" : ""}">توقّع اليوم التالي</button><button type="button" data-task="pm25_d2" class="${S.task === "pm25_d2" ? "on" : ""}">توقّع بعد يومين</button></div>
      ${runAt ? `<span class="updated">آخر تدريب: ${esc(fStamp(runAt))}</span>` : ""}</div>`;
    if (!runAt) { el.innerHTML = head + `<p class="empty">لم تُدرَّب النماذج لهذا القضاء بعد (تحتاج 300 يوم بيانات على الأقل).</p>` + regimesBlock(d.id) + relBlock(d.id); afterAI(d); return; }
    const runs = q("SELECT * FROM model_runs WHERE district_id = ? AND run_at = ? AND task = ? ORDER BY rmse", [d.id, runAt, S.task]);
    const best = runs.find(r => r.is_best), pers = runs.find(r => r.model === "persistence");
    const h = S.task === "pm25_d2" ? 2 : 1;
    const fi = best ? q("SELECT * FROM feature_importance WHERE run_id = ? ORDER BY importance DESC LIMIT 12", [best.id]) : [];
    const hist = q("SELECT run_at, rmse, skill, model FROM model_runs WHERE district_id = ? AND task = ? AND is_best = 1 ORDER BY run_at", [d.id, S.task]);
    const r0 = runs[0] || {};

    el.innerHTML = head + `
      <div class="db-ai-grid">
        <div class="panel"><div class="panel-h"><h3>مقارنة خمسة نماذج على بيانات لم ترها</h3><span class="sub">${r0.test_from ? `اختبار: ${fD(r0.test_from)} ← ${fD(r0.test_to)} (${N(r0.n_test, 0)} يوماً) · تدريب على ${N(r0.n_train, 0)} يوماً قبلها` : ""}</span></div>
          <div class="tbl-wrap"><table class="tbl db-models"><thead><tr><th>النموذج</th><th class="num" title="متوسط الخطأ المطلق">MAE</th><th class="num" title="جذر متوسط مربع الخطأ">RMSE</th><th class="num" title="معامل التحديد">R²</th><th class="num" title="التحسّن على خط الأساس">المهارة</th></tr></thead>
          <tbody>${runs.map(r => `<tr class="${r.is_best ? "is-best" : ""}"><td>${esc(MODEL[r.model] || r.model)}${r.is_best ? ` <span class="chip tone-good">الأفضل</span>` : ""}</td><td class="num">${U.fmt(r.mae, 2)}</td><td class="num">${U.fmt(r.rmse, 2)}</td><td class="num">${U.fmt(r.r2, 3)}</td><td class="num">${r.model === "persistence" ? "—" : `${r.skill > 0 ? "+" : ""}${U.fmt(100 * r.skill, 1)}%`}</td></tr>`).join("")}</tbody></table></div>
          <p class="db-cap"><b>كيف تُقرأ:</b> MAE بكم µg/m³ يخطئ النموذج في المتوسط، وRMSE مثله لكنه يعاقب الأخطاء الكبيرة أكثر، وR² نسبة التغيّر التي يفسّرها النموذج (1 مثالي)، والمهارة هي التحسّن على خط الأساس «الغد مثل اليوم». ${best && best.model === "persistence" ? "<b>لم يتفوق أي نموذج على خط الأساس هنا، فاعتمدناه بصدق.</b>" : best && pers ? `أفضل نموذج قلّل الخطأ بـ ${U.fmt(100 * best.skill, 0)}% مقارنة بخط الأساس.` : ""}</p>
        </div>
        <div class="panel"><div class="panel-h"><h3>أهمية المتغيرات في ${esc(best ? MODEL[best.model] || best.model : "")}</h3><span class="sub">طريقة التبديل (Permutation)</span></div>
          ${fi.length ? `<div class="chart-box"><canvas id="db-ai-fi"></canvas></div><p class="db-cap">كل عمود: كم يزداد خطأ النموذج (RMSE) لو خلطنا قيم هذا المتغير عشوائياً. كلما طال كان المتغير أهم للتوقّع.</p>` : `<p class="empty">لا تُحسب الأهمية حين يكون خط الأساس هو الأفضل.</p>`}
        </div>
      </div>
      <div class="panel"><div class="panel-h"><h3>التوقّع مقابل الواقع في فترة الاختبار</h3><span class="sub">PM2.5 · µg/m³</span></div><div class="chart-box lg"><canvas id="db-ai-pred"></canvas></div>
        <p class="db-cap">أيام الاختبار لم يرها النموذج أثناء التدريب (تقسيم زمني: الماضي للتدريب والأحدث للاختبار، بلا خلط). المنحنى البرتقالي هو خط الأساس: قيمة اليوم نفسها توقّعاً لـ${h === 1 ? "الغد" : "بعد يومين"}.</p></div>
      ${hist.length >= 3 ? `<div class="panel"><div class="panel-h"><h3>ثبات الأداء عبر التحديثات اليومية</h3><span class="sub">RMSE لأفضل نموذج في كل تدريب</span></div><div class="chart-box sm"><canvas id="db-ai-hist"></canvas></div></div>` : ""}
      <div class="grid g-2 db-g2">${anomBlock(d.id, 10, "الأيام الشاذة في " + esc(d.name_ar)) || `<div class="panel"><p class="empty">لا أيام شاذة مسجلة.</p></div>`}${relBlock(d.id)}</div>
      ${regimesBlock(d.id)}
      <details class="panel db-method"><summary>${ico("i-info")}المنهجية بالتفصيل</summary><div class="prose">
        <p><b>الهدف:</b> متوسط PM2.5 اليومي بعد ${h === 1 ? "يوم" : "يومين"} لكل قضاء على حدة (استراتيجية مباشرة: نموذج مستقل لكل أفق).</p>
        <p><b>المدخلات (${N(fi.length ? q1("SELECT COUNT(*) n FROM feature_importance WHERE run_id = ?", [best.id]).n : 21, 0)} متغيراً):</b> قيم PM2.5 لآخر سبعة أيام، ومتوسطاها الأسبوعي والشهري، وPM10 والغبار وNO₂ وCO وO₃ اليوم، وأقوى رياح اليوم، وطقس يوم التوقّع من النموذج الجوي (الحرارة والرياح والأمطار والرطوبة)، والموسم بدالتي الجيب والجيب تمام ليوم السنة.</p>
        <p><b>النماذج:</b> الاستمرارية خط أساس، وRidge (α = 1)، والغابة العشوائية (300 شجرة)، والتعزيز التدرّجي (HistGradientBoosting، 400 تكرار)، وشبكة عصبية MLP (64 و32 عصبونة مع إيقاف مبكر). كلها تتعلم لوغاريتم القيمة (log1p) لأن توزيع الملوثات ملتوٍ.</p>
        <p><b>التقييم:</b> آخر 180 يوماً (أو 20% من السجل إن كان أقصر) للاختبار. يُختار النموذج الأقل RMSE، ولا يُعتمد إلا إذا تفوّق على خط الأساس. بعدها يُعاد تدريبه على كل البيانات ويُصدر التوقّع، ونطاق 80% من المئين العاشر والتسعين لأخطاء الاختبار.</p>
        <p><b>الشذوذ:</b> Isolation Forest على لوغاريتم الملوثات السبعة (نسبة متوقعة 2%)، ويُذكر المعيار الأبعد عن الوسيط بمقياس الانحراف المطلق الوسيط.</p>
        <p><b>الأنماط:</b> K-Means على كل أيام الأقضية معاً بعد التقييس، ويُختار عدد المجموعات (3–6) بأعلى معامل Silhouette، وتُسمّى المجموعات آلياً من مراكزها.</p>
        <p><b>إعادة الإنتاج:</b> كل الشيفرة في مجلد <bdi dir="ltr">etl/</bdi> في مستودع المنصة، والبذرة العشوائية ثابتة (42).</p></div></details>`;

    U.$("#db-ai-task").onclick = e => { const b = e.target.closest("[data-task]"); if (!b || b.dataset.task === S.task) return; S.task = b.dataset.task; paint(); };
    if (fi.length) {
      chart("ai", U.$("#db-ai-fi"), { type: "bar", data: { labels: fi.map(f => featLabel(f.feature)), datasets: [{ label: "زيادة RMSE", data: fi.map(f => Math.max(0, f.importance)), backgroundColor: ECO.COL.chloro + "bb", borderRadius: 3 }] },
        options: { indexAxis: "y", plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `+${U.fmt(fi[c.dataIndex].importance, 2)} ± ${U.fmt(fi[c.dataIndex].std, 2)} µg/m³` } } }, scales: { y: { position: "right", ticks: { font: { size: 10.5 } } } } } });
    }
    if (best) {
      const pred = q("SELECT date, actual, predicted FROM model_test_predictions WHERE run_id = ? ORDER BY date", [best.id]);
      if (pred.length) {
        const prev = {}; q("SELECT date, pm2_5 FROM air_daily WHERE district_id = ? AND date BETWEEN date(?, ?) AND ?", [d.id, pred[0].date, `-${h} day`, pred[pred.length - 1].date]).forEach(r => { prev[r.date] = r.pm2_5; });
        const back = x => { const t = new Date(x + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - h); return t.toISOString().slice(0, 10); };
        chart("ai", U.$("#db-ai-pred"), { type: "line", data: { labels: pred.map(r => r.date), datasets: [
          { label: "الواقع", data: pred.map(r => r.actual), borderColor: ECO.COL.text, borderWidth: 1.4 },
          { label: MODEL[best.model] || best.model, data: pred.map(r => r.predicted), borderColor: ECO.COL.chloro, borderWidth: 1.6 },
          ...(best.model !== "persistence" ? [{ label: "خط الأساس", data: pred.map(r => prev[back(r.date)] ?? null), borderColor: ECO.COL.silt + "aa", borderWidth: 1, borderDash: [4, 4] }] : [])
        ] }, options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: xTicks }, y: { beginAtZero: true } } } });
      }
    }
    if (hist.length >= 3) chart("ai", U.$("#db-ai-hist"), { type: "line", data: { labels: hist.map(r => r.run_at.slice(0, 10)), datasets: [{ label: "RMSE", data: hist.map(r => r.rmse), borderColor: ECO.COL.river, pointRadius: 2 }] }, options: { plugins: { legend: { display: false } }, scales: { x: { ticks: xTicks } } } });
    afterAI(d);
  }

  function relBlock(did) {
    const rel = q("SELECT * FROM relationships WHERE district_id = ? ORDER BY x, y", [did]);
    if (!rel.length) return `<div class="panel"><div class="panel-h"><h3>علاقات النهر والماء</h3></div><p class="empty">تحتاج 12 شهراً على الأقل من مشاهد Sentinel-2 الصافية.</p></div>`;
    const L = { discharge: "تصريف دجلة", ndti: "العكورة NDTI", ndci: "الكلوروفيل NDCI", t_mean: "متوسط الحرارة" };
    const strength = r => { const a = Math.abs(r); return a < 0.2 ? "ضعيفة جداً" : a < 0.4 ? "ضعيفة" : a < 0.6 ? "متوسطة" : a < 0.8 ? "قوية" : "قوية جداً"; };
    return `<div class="panel"><div class="panel-h"><h3>علاقات النهر والماء</h3><span class="sub">ارتباط سبيرمان الشهري</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>العلاقة</th><th class="num">ρ</th><th class="num">p</th><th class="num">أشهر</th><th>القراءة</th></tr></thead><tbody>${rel.map(r =>
        `<tr><td>${L[r.x] || r.x} و${L[r.y] || r.y}</td><td class="num">${U.fmt(r.coef, 2)}</td><td class="num">${r.p_value < 0.001 ? "&lt;0.001" : U.fmt(r.p_value, 3)}</td><td class="num">${U.fmt(r.n, 0)}</td>
        <td>${r.p_value < 0.05 ? `${r.coef > 0 ? "طردية" : "عكسية"} ${strength(r.coef)}، دالة إحصائياً` : "غير دالة إحصائياً"}</td></tr>`).join("")}</tbody></table></div></div>`;
  }

  function regimesBlock(did) {
    const R = q("SELECT * FROM regimes ORDER BY cluster");
    if (!R.length) return "";
    const share = {}; let tot = 0;
    q("SELECT cluster, COUNT(*) n FROM air_regime_daily WHERE district_id = ? AND date > date((SELECT MAX(date) FROM air_regime_daily), '-365 day') GROUP BY cluster", [did]).forEach(r => { share[r.cluster] = r.n; tot += r.n; });
    const pal = [ECO.COL.river, ECO.COL.silt, ECO.COL.chloro, ECO.COL.crimson, ECO.COL.violet, ECO.COL.slate];
    S.regPal = pal;
    return `<div class="panel"><div class="panel-h"><h3>أنماط الهواء اليومية</h3><span class="sub">K-Means على ${N(R.reduce((s, r) => s + r.n_days, 0), 0)} يوماً من كل الأقضية</span></div>
      <div class="db-regs">${R.map(r => { const c = JSON.parse(r.centroid_json || "{}"); return `<div class="db-reg" style="--rc:${pal[r.cluster % pal.length]}"><b><i></i>${esc(r.label_ar)}</b>
        <span class="muted">${N(share[r.cluster] || 0, 0)} يوماً في هذا القضاء خلال آخر سنة${tot ? ` (${U.fmt(100 * (share[r.cluster] || 0) / tot, 0)}%)` : ""}</span>
        <span class="db-reg-v"><span>PM2.5 ${N(c.pm2_5, 0)}</span><span>غبار ${N(c.dust, 0)}</span><span>NO₂ ${N(c.no2, 1)}</span><span>O₃ ${N(c.o3, 0)}</span></span></div>`; }).join("")}</div>
      <h4 class="db-h4">نمط كل يوم في آخر سنة</h4><div class="db-cal" id="db-cal" role="img" aria-label="تقويم أنماط الهواء لآخر سنة"></div></div>`;
  }

  function afterAI(d) {
    const cal = U.$("#db-cal"); if (!cal) return;
    const rows = q(`SELECT a.date, a.cluster, r.label_ar l FROM air_regime_daily a JOIN regimes r ON r.cluster = a.cluster WHERE a.district_id = ? AND a.date > date((SELECT MAX(date) FROM air_regime_daily), '-365 day') ORDER BY a.date`, [d.id]);
    cal.innerHTML = rows.map(r => `<i style="background:${S.regPal[r.cluster % S.regPal.length]}" title="${esc(r.date)}: ${esc(r.l)}"></i>`).join("");
  }

  /* ------------------------------------------------------------------
     اسأل البيانات بالعربي
     الذكاء الاصطناعي يحوّل السؤال إلى خيارات استعلام فقط (المعيار، الأقضية، المدة، العملية)،
     والمنصة تتحقق منها وتبني SQL بنفسها وتحسب من القاعدة، ويرى المستخدم كيف فُهم سؤاله قبل النتيجة.
  ------------------------------------------------------------------ */
  const OPS = { mean: "المتوسط", max: "أعلى قيمة", min: "أدنى قيمة", sum: "المجموع", above: "عدد الأيام فوق حد", below: "عدد الأيام تحت حد", top: "أعلى الأيام", bottom: "أدنى الأيام" };
  const BYS = { none: "قيمة واحدة", district: "لكل قضاء", year: "لكل سنة", month: "لكل شهر", moy: "حسب أشهر السنة" };
  const ASK_EX = ["شكد متوسط PM2.5 بتكريت بكل سنة؟", "أي قضاء أكثر غبار بصيف 2025؟", "كم يوم تجاوز PM2.5 حد منظمة الصحة ببيجي سنة 2024؟", "أعلى 10 أيام حرارة بسامراء", "شلون يتغير تصريف دجلة بالشرقاط حسب أشهر السنة؟"];
  const isoOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "";
  function askSpec(o) {
    o = o || {};
    const ids = S.D.map(d => d.id);
    let ds = Array.isArray(o.districts) ? o.districts.filter(x => ids.includes(x)) : [];
    if (!ds.length || (Array.isArray(o.districts) && o.districts.includes("all"))) ds = Array.isArray(o.districts) && o.districts.includes("all") ? ids.slice() : [S.d];
    const metric = COLS[o.metric] && S.P[o.metric] ? o.metric : "pm2_5";
    const op = OPS[o.op] ? o.op : "mean";
    let by = BYS[o.by] ? o.by : "none";
    if (op === "top" || op === "bottom") by = "none";
    let thr = o.threshold === "limit" ? (S.P[metric] || {}).limit_value : +o.threshold;
    if (!U.isNum(thr)) thr = null;
    const months = Array.from(new Set((Array.isArray(o.months) ? o.months : []).map(Number).filter(m => Number.isInteger(m) && m >= 1 && m <= 12))).sort((a, b) => a - b);
    let from = isoOk(o.from), to = isoOk(o.to); if (from && to && from > to) [from, to] = [to, from];
    return { metric, districts: ds, from, to, months, op, by, thr, n: Math.min(50, Math.max(1, Math.round(+o.n) || 10)) };
  }
  function askCompute(sp) {
    const [t, c, monthly] = COLS[sp.metric], k = monthly ? "month" : "date";
    const w = [`${c} IS NOT NULL`, `district_id IN (${sp.districts.map(() => "?").join(",")})`], a = sp.districts.slice();
    if (/weather/.test(t)) { w.push("date <= ?"); a.push(today()); }
    if (sp.from) { w.push(`${k} >= ?`); a.push(monthly ? sp.from.slice(0, 7) : sp.from); }
    if (sp.to) { w.push(`${k} <= ?`); a.push(monthly ? sp.to.slice(0, 7) : sp.to); }
    if (sp.months.length) w.push(`CAST(substr(${k}, 6, 2) AS INTEGER) IN (${sp.months.join(", ")})`);
    const W = w.join(" AND ");
    if (sp.op === "top" || sp.op === "bottom") {
      const sql = `SELECT district_id AS d, ${k} AS x, ${c} AS v FROM ${t} WHERE ${W} ORDER BY v ${sp.op === "top" ? "DESC" : "ASC"} LIMIT ${sp.n}`;
      return { sql, args: a, rows: q(sql, a), kind: "list", k };
    }
    if ((sp.op === "above" || sp.op === "below") && !U.isNum(sp.thr)) throw new Error("حدّد قيمة الحد لعدّ الأيام.");
    const agg = { mean: `AVG(${c})`, max: `MAX(${c})`, min: `MIN(${c})`, sum: `SUM(${c})`, above: `SUM(${c} > ?)`, below: `SUM(${c} < ?)` }[sp.op];
    const per = { year: `substr(${k}, 1, 4)`, month: `substr(${k}, 1, 7)`, moy: `CAST(substr(${k}, 6, 2) AS INTEGER)` }[sp.by] || null;
    const multi = sp.districts.length > 1 || sp.by === "district";
    const args = (sp.op === "above" || sp.op === "below" ? [sp.thr] : []).concat(a);
    const gb = [multi ? "d" : "", per ? "x" : ""].filter(Boolean);
    const sql = `SELECT ${multi ? "district_id" : "NULL"} AS d, ${per || "NULL"} AS x, ${agg} AS v, COUNT(${c}) AS n, MIN(${k}) AS a, MAX(${k}) AS b FROM ${t} WHERE ${W}${gb.length ? " GROUP BY " + gb.join(", ") : ""} ORDER BY ${per ? "x, " : ""}${multi ? "d" : "n"}`;
    const rows = q(sql, args).filter(r => r.n > 0);
    if (!per && multi) { const ord = S.D.map(d => d.id); rows.sort((x, y) => (U.isNum(y.v) ? y.v : -Infinity) - (U.isNum(x.v) ? x.v : -Infinity) || ord.indexOf(x.d) - ord.indexOf(y.d)); }
    if ((sp.op === "max" || sp.op === "min") && rows.length <= 80) rows.forEach(r => {
      const ww = [W], aa = a.slice();
      if (multi) { ww.push("district_id = ?"); aa.push(r.d); }
      if (per) { ww.push(`${per} = ?`); aa.push(r.x); }
      ww.push(`${c} = ?`); aa.push(r.v);
      const hit = q1(`SELECT ${k} AS x FROM ${t} WHERE ${ww.join(" AND ")} ORDER BY ${k} LIMIT 1`, aa); r.at = hit ? hit.x : null;
    });
    return { sql, args, rows, kind: per ? "per" : "one", multi, k, monthly };
  }
  const nmD = id => (S.D.find(d => d.id === id) || {}).name_ar || id;
  const perLabel = (by, x) => by === "moy" ? MONTHS[x - 1] : by === "month" ? fM(x) : String(x);
  function askSentence(sp) {
    const P = S.P[sp.metric] || {}, unit = P.unit ? ` (${P.unit})` : "";
    const opTxt = sp.op === "above" || sp.op === "below" ? `${OPS[sp.op]} ${U.fmt(sp.thr, "auto")}` : sp.op === "top" || sp.op === "bottom" ? `${OPS[sp.op]} (${sp.n})` : OPS[sp.op];
    const ds = sp.districts.length === S.D.length ? "كل الأقضية" : sp.districts.map(nmD).join(" و");
    const per = sp.from || sp.to ? `من ${sp.from ? fD(sp.from) : "بداية السجل"} إلى ${sp.to ? fD(sp.to) : "آخر قيمة"}` : "كامل السجل";
    const mo = sp.months.length ? ` · أشهر ${sp.months.map(m => MONTHS[m - 1]).join("، ")}` : "";
    return `${opTxt} · ${P.name_ar || sp.metric}${unit} · ${ds} · ${per}${mo}${sp.op === "top" || sp.op === "bottom" ? "" : " · " + BYS[sp.by]}`;
  }
  function askForm(sp) {
    return `<div class="ask-form">
      <div class="field"><label for="ask-m">المعيار</label><select id="ask-m" class="input">${paramOptions(sp.metric)}</select></div>
      <div class="field"><label for="ask-op">العملية</label><select id="ask-op" class="input">${Object.entries(OPS).map(([k, l]) => `<option value="${k}"${k === sp.op ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field ask-thr"${sp.op === "above" || sp.op === "below" ? "" : " hidden"}><label for="ask-thr">قيمة الحد</label><div class="row"><input id="ask-thr" class="input num" type="number" step="any" dir="ltr" value="${U.isNum(sp.thr) ? sp.thr : ""}"><button type="button" class="btn btn-ghost btn-sm" data-ask-lim>حد WHO</button></div></div>
      <div class="field ask-n"${sp.op === "top" || sp.op === "bottom" ? "" : " hidden"}><label for="ask-n">كم يوماً</label><input id="ask-n" class="input num" type="number" min="1" max="50" dir="ltr" value="${sp.n}"></div>
      <div class="field ask-by"${sp.op === "top" || sp.op === "bottom" ? " hidden" : ""}><label for="ask-by">التجميع</label><select id="ask-by" class="input">${Object.entries(BYS).map(([k, l]) => `<option value="${k}"${k === sp.by ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label for="ask-from">من</label><input id="ask-from" class="input" type="date" value="${sp.from}"></div>
      <div class="field"><label for="ask-to">إلى</label><input id="ask-to" class="input" type="date" value="${sp.to}"></div>
      <fieldset class="field ask-wide"><legend>الأقضية</legend><div class="ask-tg">${S.D.map(d => `<label class="ask-chip" style="--dc:${DCOL[d.id] || "var(--river)"}"><input type="checkbox" value="${d.id}"${sp.districts.includes(d.id) ? " checked" : ""}><span>${esc(d.name_ar)}</span></label>`).join("")}</div></fieldset>
      <fieldset class="field ask-wide"><legend>أشهر معيّنة فقط (اتركها فارغة لكل السنة)</legend><div class="ask-tg">${MONTHS.map((m, i) => `<label class="ask-chip sm"><input type="checkbox" data-mo value="${i + 1}"${sp.months.includes(i + 1) ? " checked" : ""}><span>${m}</span></label>`).join("")}</div></fieldset>
      <button type="button" class="btn btn-primary btn-sm ask-wide" id="ask-run">${ico("i-play")}احسب من القاعدة</button>
    </div>`;
  }
  function askRead(el) {
    const v = id => (el.querySelector("#" + id) || {}).value;
    return askSpec({ metric: v("ask-m"), op: v("ask-op"), threshold: v("ask-thr") === "" ? null : +v("ask-thr"), n: +v("ask-n"), by: v("ask-by"), from: v("ask-from"), to: v("ask-to"),
      districts: U.$$(".ask-tg input:not([data-mo]):checked", el).map(i => i.value), months: U.$$(".ask-tg input[data-mo]:checked", el).map(i => +i.value) });
  }
  function askShow(el, sp) {
    clearCharts("ask");
    const out = el.querySelector("#ask-out"), P = S.P[sp.metric] || {}, unit = P.unit || "";
    let R;
    try { R = askCompute(sp); } catch (e) { out.innerHTML = `<div class="notice warn">${ico("i-info")}<span>${esc(e.message)}</span></div>`; return; }
    S.askLast = { sp, R };
    const cnt = sp.op === "above" || sp.op === "below", dayW = R.monthly || COLS[sp.metric][2] ? "شهراً" : "يوماً";
    const val = (r) => cnt ? `${N(r.v, 0)} <small class="muted">من ${U.fmt(r.n, 0)} (${U.fmt(100 * r.v / r.n, 0)}%)</small>` : `${N(r.v, "auto")}${r.at ? ` <small class="muted">${COLS[sp.metric][2] ? fM(r.at) : fD(r.at)}</small>` : ""}`;
    let body = "";
    if (!R.rows.length) body = `<p class="empty">لا توجد قيم تطابق هذه الشروط في القاعدة.</p>`;
    else if (R.kind === "list") {
      body = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>القضاء</th><th>${COLS[sp.metric][2] ? "الشهر" : "اليوم"}</th><th class="num">${esc(P.name_ar || "")} ${esc(unit)}</th></tr></thead><tbody>${R.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(nmD(r.d))}</td><td>${COLS[sp.metric][2] ? fM(r.x) : fD(r.x)}</td><td class="num">${U.fmt(r.v, "auto")}</td></tr>`).join("")}</tbody></table></div>`;
    } else if (R.kind === "one" && !R.multi) {
      const r = R.rows[0];
      body = `<div class="ask-big"><b>${val(r)}</b><span>${cnt ? dayW : esc(unit)}</span><small class="muted">محسوبة من ${U.fmt(r.n, 0)} ${dayW} (${R.monthly || COLS[sp.metric][2] ? fM(r.a) : fD(r.a)} ← ${R.monthly || COLS[sp.metric][2] ? fM(r.b) : fD(r.b)})</small></div>`;
    } else {
      body = `<div class="chart-box"><canvas id="ask-c"></canvas></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr>${R.multi ? "<th>القضاء</th>" : ""}${R.kind === "per" ? "<th>الفترة</th>" : ""}<th class="num">${cnt ? "عدد " + (COLS[sp.metric][2] ? "الأشهر" : "الأيام") : OPS[sp.op] + (unit ? ` (${esc(unit)})` : "")}</th><th class="num">${COLS[sp.metric][2] ? "أشهر" : "أيام"} البيانات</th></tr></thead>
        <tbody>${R.rows.map(r => `<tr>${R.multi ? `<td>${esc(nmD(r.d))}</td>` : ""}${R.kind === "per" ? `<td>${esc(perLabel(sp.by, r.x))}</td>` : ""}<td class="num">${val(r)}</td><td class="num">${U.fmt(r.n, 0)}</td></tr>`).join("")}</tbody></table></div>`;
    }
    const shown = R.sql.replace(/\?/g, () => "%s");
    let ai = 0; const sqlTxt = shown.replace(/%s/g, () => { const v = R.args[ai++]; return typeof v === "number" ? String(v) : `'${String(v)}'`; });
    out.innerHTML = `<div class="ask-res panel">
        <div class="ask-understood">${ico("i-check")}<span><b>حُسب:</b> ${esc(askSentence(sp))}</span></div>
        ${body}
        <p class="db-cap">${esc(SRC_NOTE[P.category] || "")}${cnt ? ` العدّ على القيم اليومية${COLS[sp.metric][2] ? " (الشهرية لهذا المعيار)" : ""} الموجودة فعلاً، والنسبة من عدد ${dayW} المتوفرة.` : ""}</p>
        <div class="row"><button type="button" class="btn btn-ghost btn-sm" data-ask-csv>${ico("i-down")}CSV</button><button type="button" class="btn btn-ghost btn-sm" data-explain="districts">${ico("i-spark")}اشرح لي النتيجة</button></div>
        <details class="ask-sql"><summary>${ico("i-code")}الاستعلام الذي نُفّذ على القاعدة (SQL)</summary><pre dir="ltr">${esc(sqlTxt)}</pre></details>
      </div>`;
    if (R.rows.length && (R.kind === "per" || (R.kind === "one" && R.multi))) {
      const val2 = r => cnt ? r.v : r.v;
      let labels, ds;
      if (R.kind === "per") {
        labels = Array.from(new Set(R.rows.map(r => r.x))).sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
        const grp = R.multi ? Array.from(new Set(R.rows.map(r => r.d))) : [null];
        ds = grp.map(g => { const m = {}; R.rows.filter(r => r.d === g).forEach(r => { m[r.x] = val2(r); }); const col = g ? DCOL[g] : DCOL[sp.districts[0]] || ECO.COL.river;
          return { label: g ? nmD(g) : (P.name_ar || ""), data: labels.map(x => m[x] ?? null), borderColor: col, backgroundColor: col + "aa", borderRadius: 4, borderWidth: sp.by === "month" ? 1.6 : 1, pointRadius: sp.by === "month" ? 0 : 3, spanGaps: false }; });
        labels = labels.map(x => perLabel(sp.by, x));
      } else {
        labels = R.rows.map(r => nmD(r.d));
        ds = [{ label: P.name_ar || "", data: R.rows.map(val2), backgroundColor: R.rows.map(r => (DCOL[r.d] || ECO.COL.river) + "bb"), borderRadius: 5 }];
      }
      chart("ask", el.querySelector("#ask-c"), { type: R.kind === "per" && sp.by === "month" ? "line" : "bar", data: { labels, datasets: ds },
        options: { plugins: { legend: { display: ds.length > 1 } }, scales: { x: { ticks: xTicks }, y: { beginAtZero: cnt || ["air", "river"].includes(P.category) } } } });
    }
  }
  async function askAI(el) {
    const qtxt = el.querySelector("#ask-q").value.trim(); if (!qtxt) { el.querySelector("#ask-q").focus(); return; }
    const out = el.querySelector("#ask-out"), btn = el.querySelector("#ask-go");
    if (!ECO.gemini || !ECO.gemini.ready()) { out.innerHTML = `<div class="notice warn">${ico("i-info")}<span>فهم السؤال بالعربي يحتاج المساعد الذكي، وهو غير مفعّل الآن. اختر الخيارات من النموذج أدناه واضغط «احسب من القاعدة».</span></div>`; return; }
    btn.disabled = true; out.innerHTML = `<p class="typing"><i></i><i></i><i></i></p>`;
    const rng = {};
    Object.entries(COLS).forEach(([code, [t, c, mo]]) => { if (!rng[t + c]) { const k = mo ? "month" : "date"; rng[t + c] = q1(`SELECT MIN(${k}) a, MAX(${k}) b FROM ${t} WHERE ${c} IS NOT NULL${/weather/.test(t) ? ` AND date <= '${today()}'` : ""}`) || {}; } });
    const cat = Object.keys(COLS).filter(code => S.P[code]).map(code => { const P = S.P[code], [t, c, mo] = COLS[code], r = rng[t + c]; return `- ${code}: ${P.name_ar}${P.unit ? ` (${P.unit})` : ""}${mo ? "، قيمة شهرية" : "، قيمة يومية"}، متوفر ${r.a || "?"} إلى ${r.b || "?"}${U.isNum(P.limit_value) ? `، حد ${P.limit_value} (${P.limit_ref || ""})` : ""}`; }).join("\n");
    const prompt = `السؤال: «${qtxt}»
اليوم: ${today()}
المعايير المتاحة:
${cat}
الأقضية (من الشمال إلى الجنوب): ${S.D.map(d => `${d.id} = ${d.name_ar}`).join("، ")}
أعد JSON فقط بأحد الشكلين:
{"ok": true, "metric": "رمز المعيار", "districts": ["رمز القضاء"] أو ["all"], "from": "YYYY-MM-DD" أو "", "to": "YYYY-MM-DD" أو "", "months": [أرقام الأشهر 1-12] أو [], "op": "mean|max|min|sum|above|below|top|bottom", "threshold": رقم أو "limit" أو null, "by": "none|district|year|month|moy", "n": 10}
{"ok": false, "reason": "لماذا لا تجيب هذه البيانات عن السؤال", "suggest": "سؤال قريب تستطيع البيانات الإجابة عنه"}
القواعد:
- لا تجب عن السؤال ولا تكتب أي قيمة قياس؛ فقط حوّله إلى خيارات.
- «أي قضاء أكثر/أقل» أو مقارنة أقضية ← by = district. «بكل سنة/سنوياً» ← year. «بكل شهر» عبر الزمن ← month. «حسب أشهر السنة/موسمياً/أي شهر» ← moy.
- «كم يوم تجاوز/فوق» ← above، و«تحت/أقل من» ← below، مع threshold رقماً من السؤال أو "limit" إذا ذُكر حد منظمة الصحة أو الحد المسموح.
- «أعلى/أسوأ N أيام» أو «متى كان أعلى يوم» ← top (أو bottom للأدنى) مع n.
- «أعلى قيمة» لقيمة واحدة ← max، و«أدنى قيمة» ← min. المجموع (sum) للأمطار فقط.
- الصيف = 6،7،8؛ الشتاء = 12،1،2؛ الربيع = 3،4،5؛ الخريف = 9،10،11. «سنة 2024» ← from 2024-01-01 to 2024-12-31. «السنة الماضية» و«الشهر الماضي» بالنسبة لليوم.
- إذا لم يُذكر قضاء: اختر ["all"] للمقارنة وإلا ["${S.d}"]. إذا لم تُذكر مدة اترك from وto فارغين.
- الحرارة العظمى t_max والصغرى t_min_adj والمتوسطة t_mean؛ «الحرارة» وحدها ← t_max. «تلوث الهواء» وحده ← pm2_5. «الغبار» ← dust. «التصريف/مستوى النهر/الماء بدجلة» ← discharge. «العكورة» ← ndti و«الطحالب/الكلوروفيل» ← ndci.
- إذا طلب شيئاً غير موجود (مثل الفوسفات أو المعادن الثقيلة أو قضاء آخر أو توقّع المستقبل) فأعد ok = false.`;
    try {
      const txt = await ECO.gemini.generate({ json: true, temperature: 0, system: "أنت تحوّل أسئلة الباحثين بالعربية والعامية العراقية إلى خيارات استعلام لقاعدة بيانات بيئية. لا تخترع أي رقم.", contents: [{ role: "user", parts: [{ text: prompt }] }] });
      const j = JSON.parse(String(txt).replace(/^```json|```$/g, "").trim());
      if (!j.ok) { out.innerHTML = `<div class="notice warn">${ico("i-info")}<span>${esc(j.reason || "هذا السؤال خارج ما تحويه القاعدة.")}${j.suggest ? `<br>جرّب: <button type="button" class="linkbtn" data-ask-ex="${esc(j.suggest)}">${esc(j.suggest)}</button>` : ""}</span></div>`; btn.disabled = false; return; }
      const sp = askSpec(j);
      el.querySelector("#ask-form").innerHTML = askForm(sp);
      askShow(el, sp);
    } catch (e) {
      out.innerHTML = `<div class="notice warn">${ico("i-info")}<span>${esc(e && e.message && !/JSON|Unexpected/.test(e.message) ? e.message : "لم أفهم السؤال بشكل منظم؛ أعد صياغته أو اختر الخيارات من النموذج أدناه.")}</span></div>`;
    }
    btn.disabled = false;
  }
  function rAsk(el) {
    if (el.dataset.built) return;
    el.dataset.built = "1";
    const sp = askSpec({ metric: "pm2_5", districts: [S.d], op: "mean", by: "year" });
    el.innerHTML = `<div class="panel ask-box">
        <div class="panel-h"><h3>${ico("i-chat")}اسأل القاعدة بالعربي</h3><span class="sub">الذكاء الاصطناعي يفهم سؤالك فقط، والأرقام تُحسب من القاعدة نفسها</span></div>
        <div class="ask-in"><textarea id="ask-q" class="input" rows="2" placeholder="مثلاً: كم يوم تجاوز الغبار 100 بتكريت بصيف 2025؟"></textarea><button type="button" class="btn btn-primary" id="ask-go">${ico("i-send")}اسأل</button></div>
        <div class="ask-ex">${ASK_EX.map(x => `<button type="button" class="chip" data-ask-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div>
      </div>
      <div id="ask-out"></div>
      <details class="panel ask-adv" open><summary>${ico("i-gear")}خيارات السؤال (تتعبّأ من سؤالك، وتقدر تعدّلها وتعيد الحساب)</summary><div id="ask-form">${askForm(sp)}</div></details>`;
    el.addEventListener("click", e => {
      const ex = e.target.closest("[data-ask-ex]"); if (ex) { el.querySelector("#ask-q").value = ex.dataset.askEx; askAI(el); return; }
      if (e.target.closest("#ask-go")) { askAI(el); return; }
      if (e.target.closest("#ask-run")) { askShow(el, askRead(el)); return; }
      if (e.target.closest("[data-ask-lim]")) { const P = S.P[el.querySelector("#ask-m").value] || {}; if (U.isNum(P.limit_value)) el.querySelector("#ask-thr").value = P.limit_value; else U.toast("لا يوجد حد مرجعي لهذا المعيار"); return; }
      if (e.target.closest("[data-ask-csv]") && S.askLast) {
        const { sp: s2, R } = S.askLast;
        const head = R.kind === "list" ? ["district", "time", s2.metric] : ["district", "period", s2.op + "_" + s2.metric, "n", "first", "last"];
        const rows = R.rows.map(r => R.kind === "list" ? [nmD(r.d), r.x, r.v] : [r.d ? nmD(r.d) : s2.districts.map(nmD).join("+"), r.x == null ? "" : perLabel(s2.by, r.x), r.v, r.n, r.a, r.b]);
        save(new Blob([csvOf(head, rows)], { type: "text/csv;charset=utf-8" }), `ecobio-ask-${s2.metric}-${today()}.csv`);
      }
    });
    el.addEventListener("change", e => {
      if (e.target.id === "ask-op") { const op = e.target.value; el.querySelector(".ask-thr").hidden = !(op === "above" || op === "below"); el.querySelector(".ask-n").hidden = !(op === "top" || op === "bottom"); el.querySelector(".ask-by").hidden = op === "top" || op === "bottom"; }
    });
    el.querySelector("#ask-q").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); askAI(el); } });
  }

  /* ------------------------------------------------------------------
     4) مقارنة الأقضية
  ------------------------------------------------------------------ */
  function rCompare(el) {
    clearCharts("compare");
    const rows = q("SELECT * FROM v_district_summary");
    const best = (k, hi) => { const v = rows.map(r => r[k]).filter(U.isNum); return v.length ? (hi ? Math.max(...v) : Math.min(...v)) : null; };
    const mxPm = best("pm25_mean_365", true);
    const same = q(`SELECT a.district_id x, b.district_id y, AVG(ABS(a.pm2_5 - b.pm2_5)) dif, COUNT(*) n FROM air_daily a JOIN air_daily b ON a.date = b.date AND a.district_id < b.district_id
      WHERE a.date > date((SELECT MAX(date) FROM air_daily), '-365 day') GROUP BY x, y HAVING n > 30 AND dif < 0.05`);
    const nm = id => (S.D.find(d => d.id === id) || {}).name_ar || id;
    el.innerHTML = `<div class="panel"><div class="panel-h"><h3>الأقضية الستة في آخر سنة</h3><span class="sub">من أعلى النهر إلى أسفله</span></div>
        <div class="tbl-wrap"><table class="tbl db-cmp"><thead><tr><th>القضاء</th><th class="num">متوسط PM2.5</th><th class="num">أيام فوق حد WHO</th><th class="num">متوسط التصريف m³/s</th><th class="num">متوسط NDTI</th><th class="num">مصادر تلوث</th><th class="num">بحوث</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td><button type="button" class="linkbtn" data-d="${r.id}" style="--dc:${DCOL[r.id]}"><i class="rb-dot"></i>${esc(r.name_ar)}</button></td>
          <td class="num${r.pm25_mean_365 === mxPm ? " db-max" : ""}">${U.fmt(r.pm25_mean_365, 1)}</td><td class="num">${U.isNum(r.pct_days_over_who_365) ? U.fmt(r.pct_days_over_who_365, 0) + "%" : "—"}</td>
          <td class="num">${U.fmt(r.discharge_mean_365, 0)}</td><td class="num">${U.fmt(r.ndti_mean_365, 3)}</td><td class="num">${U.fmt(r.n_sources, 0)}</td><td class="num">${U.fmt(r.n_studies, 0)}</td></tr>`).join("")}</tbody></table></div>
        ${same.length ? `<div class="notice info">${ico("i-info")}<span>قيم الهواء متطابقة تقريباً بين ${same.map(s => `${esc(nm(s.x))} و${esc(nm(s.y))}`).join("، ")}، لأن الأقضية المتجاورة تقع في الخلية نفسها من شبكة CAMS (≈45 كم). هذا حد في دقة المصدر وليس خطأ في القاعدة؛ للتمييز بينها تلزم محطات رصد أرضية.</span></div>` : ""}
      </div>
      <div class="panel"><div class="panel-h"><h3>المتوسط الشهري لكل الأقضية</h3><div class="field db-inline"><label for="db-cmp-p" class="sr-only">المعيار</label><select id="db-cmp-p" class="input">${paramOptions(S.cmpP, ["pm2_5", "pm10", "dust", "no2", "so2", "o3", "co", "t_max", "precip", "discharge", "ndti", "ndci"])}</select></div></div>
        <div class="chart-box lg"><canvas id="db-cmp-c"></canvas></div><p class="db-cap" id="db-cmp-cap"></p></div>
      <div class="panel db-bul"><div class="panel-h"><h3>${ico("i-file")}النشرة البيئية الشهرية لصلاح الدين</h3><span class="sub">الأقضية الستة في ملف واحد</span></div>
        <p class="db-cap">جدول مقارنة للأقضية، وأبرز أحداث الشهر، ومقارنة كل قضاء بنفس الشهر في السنوات السابقة. كل رقم محسوب من القاعدة، ومصدر كل قيمة مكتوب داخل النشرة.</p>
        <div class="row"><label for="db-bul-m" class="sr-only">الشهر</label><select id="db-bul-m" class="input">${q("SELECT DISTINCT substr(date,1,7) m FROM air_daily ORDER BY m DESC LIMIT 24").map(r => `<option value="${r.m}">${fM(r.m)}</option>`).join("")}</select>
          <button type="button" class="btn btn-primary btn-sm" id="db-bul-go">${ico("i-file")}النشرة PDF</button><button type="button" class="btn btn-ghost btn-sm" id="db-bul-x">${ico("i-table")}Excel</button></div></div>
      <div class="panel" id="db-api"><div class="panel-h"><h3>البيانات المفتوحة للباحثين</h3><span class="sub">CSV وJSON تتحدّث يومياً</span></div><p class="muted">جارٍ تحميل الفهرس…</p></div>`;
    U.$("#db-cmp-p").onchange = e => { S.cmpP = e.target.value; drawCompare(); };
    U.$("#db-bul-go").onclick = () => bulletin(U.$("#db-bul-m").value, "pdf");
    U.$("#db-bul-x").onclick = () => bulletin(U.$("#db-bul-m").value, "xlsx");
    drawCompare();
    renderApi();
  }
  async function renderApi() {
    const box = U.$("#db-api"); if (!box) return;
    let I = null;
    try { const r = await fetch(RAW + "api/index.json?t=" + Math.floor(Date.now() / 3600000), { cache: "no-store" }); if (r.ok) I = await r.json(); } catch (e) { /* دون اتصال */ }
    if (!I) { box.querySelector("p").textContent = "الفهرس غير متاح الآن (يُنشر مع تحديث القاعدة القادم، أو أنك دون اتصال)."; return; }
    const base = RAW + "api/", ds = Object.entries(I.datasets), L = (p, t) => `<a href="${base}${p}" target="_blank" rel="noopener" download>${t}</a>`;
    box.innerHTML = `<div class="panel-h"><h3>البيانات المفتوحة للباحثين</h3><span class="sub">آخر تحديث ${fD(I.updated_at)}</span></div>
      <p class="db-cap">كل جداول القاعدة متاحة كروابط ثابتة تتحدّث يومياً، يسحبها Excel وPython وR مباشرة. اذكر المنصة والمصدر الأصلي لكل جدول عند الاستعمال في بحثك.</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>القضاء</th>${ds.map(([k, v]) => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>
        ${I.districts.map(d => `<tr><td>${esc(d.name_ar)}</td>${ds.map(([k, v]) => `<td>${v.files[d.id] ? L(v.files[d.id].path, `CSV <small class="muted">(${U.fmt(v.files[d.id].rows, 0)})</small>`) : "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="db-cap">${ds.map(([k, v]) => `<b>${esc(k)}</b>: ${esc(v.description)}`).join(" · ")}</p>
      <p class="db-cap"><b>محطات الرصد الأرضي:</b> ${I.stations.map(s => L(s.path, esc(s.name_ar))).join("، ")}. الفهرس الكامل بالأعمدة والمصادر: ${L("index.json", "index.json")}.</p>
      <details class="db-method"><summary>${ico("i-code")}مثال: قراءة البيانات في Python وR وExcel</summary><pre class="db-code" dir="ltr">import pandas as pd
df = pd.read_csv("${base}tikrit/air.csv", parse_dates=["date"])

# R
df &lt;- read.csv("${base}tikrit/air.csv")

# Excel: Data → From Web → الصق الرابط</pre></details>`;
  }

  /* النشرة الشهرية للمحافظة: كل الأرقام من القاعدة، والجمل مبنية من الأرقام نفسها */
  function bulletinData(ym) {
    const mm = ym.slice(5), has = t => hasT(t);
    const rows = S.D.map(d => {
      const A = q1("SELECT COUNT(pm2_5) n, AVG(pm2_5) m, MAX(pm2_5) mx, SUM(pm2_5 > 15) o, AVG(dust) du, MAX(dust) dmx FROM air_daily WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) || {};
      const Ac = q1("SELECT AVG(pm2_5) m, COUNT(DISTINCT substr(date,1,4)) y FROM air_daily WHERE district_id = ? AND substr(date,6,2) = ? AND substr(date,1,7) < ?", [d.id, mm, ym]) || {};
      const W = q1("SELECT AVG(t_max) tx, MAX(t_max) txm, SUM(precip) pr FROM weather_daily WHERE district_id = ? AND substr(date,1,7) = ? AND date <= ?", [d.id, ym, today()]) || {};
      const Wc = q1("SELECT AVG(t_max) tx, COUNT(DISTINCT substr(date,1,4)) y FROM weather_daily WHERE district_id = ? AND substr(date,6,2) = ? AND substr(date,1,7) < ? AND src = 'era5'", [d.id, mm, ym]) || {};
      const R = q1("SELECT AVG(discharge) q FROM river_daily WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) || {};
      const Rc = q1("SELECT AVG(discharge) q, COUNT(DISTINCT substr(date,1,4)) y FROM river_daily WHERE district_id = ? AND substr(date,6,2) = ? AND substr(date,1,7) < ?", [d.id, mm, ym]) || {};
      const Ws = q1("SELECT ndti, ndci FROM water_rs_monthly WHERE district_id = ? AND month = ?", [d.id, ym]) || {};
      const fi = has("fire_pixels") ? q1("SELECT COUNT(*) n FROM fire_pixels WHERE district_id = ? AND substr(date,1,7) = ?", [d.id, ym]) : null;
      const hot = q1("SELECT date, t_max FROM weather_daily WHERE district_id = ? AND substr(date,1,7) = ? AND date <= ? ORDER BY t_max DESC LIMIT 1", [d.id, ym, today()]);
      const bad = q1("SELECT date, pm2_5 FROM air_daily WHERE district_id = ? AND substr(date,1,7) = ? ORDER BY pm2_5 DESC LIMIT 1", [d.id, ym]);
      return { d, A, Ac, W, Wc, R, Rc, Ws, fi, hot, bad };
    });
    return rows;
  }
  function bulletin(ym, mode) {
    if (!ym) return;
    const B = bulletinData(ym), f = (v, k = 1) => U.isNum(v) ? U.fmt(v, k) : "—";
    const pc = (a, b) => U.isNum(a) && U.isNum(b) && b ? 100 * (a - b) / b : NaN;
    const sg = v => !U.isNum(v) ? "" : `${v >= 0 ? "+" : "−"}${U.fmt(Math.abs(v), 0)}%`;
    const head = ["القضاء", "متوسط PM2.5 µg/m³", "أيام فوق 15", "عن معدل الشهر", "متوسط الغبار µg/m³", "متوسط العظمى °م", "الأمطار مم", "التصريف m³/s", "التصريف عن معدله", "NDTI", "رصد حرائق"];
    const rows = B.map(r => [r.d.name_ar, f(r.A.m), r.A.n ? `${r.A.o}/${r.A.n}` : "—", sg(pc(r.A.m, r.Ac.m)), f(r.A.du, 0), f(r.W.tx), f(r.W.pr), f(r.R.q, 0), sg(pc(r.R.q, r.Rc.q)), U.isNum(r.Ws.ndti) ? f(r.Ws.ndti, 3) : "—", r.fi ? String(r.fi.n) : "—"]);
    if (mode === "xlsx") {
      save(ECO.xlsx.write([{ name: "النشرة " + ym, rows: [head].concat(B.map(r => [r.d.name_ar, r.A.m, r.A.o, r.A.n, pc(r.A.m, r.Ac.m), r.A.du, r.W.tx, r.W.pr, r.R.q, pc(r.R.q, r.Rc.q), r.Ws.ndti, r.fi ? r.fi.n : null].map(v => U.isNum(v) ? +(+v).toFixed(3) : v))) }].map(sh => { sh.rows[0] = ["القضاء", "PM2.5 mean", "days>15", "days", "PM2.5 vs month normal %", "dust mean", "Tmax mean", "precip mm", "discharge m3/s", "discharge vs normal %", "NDTI", "fire detections"]; return sh; })), `نشرة-صلاح-الدين-${ym}.xlsx`);
      return;
    }
    if (!ECO.report) return;
    const ok = B.filter(r => U.isNum(r.A.m));
    const hi = [];
    if (ok.length) {
      const mx = Math.max(...ok.map(r => r.A.m)), mn = Math.min(...ok.map(r => r.A.m));
      const nm = v => ok.filter(r => Math.abs(r.A.m - v) < 0.05).map(r => r.d.name_ar).join(" و");
      hi.push(`أعلى متوسط PM2.5 في ${nm(mx)} (${f(mx)} µg/m³) وأدناه في ${nm(mn)} (${f(mn)}). حد منظمة الصحة العالمية اليومي 15 µg/m³ (WHO 2021). الأقضية المتجاورة قد تتساوى لأنها في خلية CAMS نفسها.`);
      const tot = ok.reduce((s, r) => s + (r.A.o || 0), 0), tn = ok.reduce((s, r) => s + (r.A.n || 0), 0);
      hi.push(`تجاوز PM2.5 حد 15 في ${tot} من ${tn} يوم-قضاء (${f(100 * tot / tn, 0)}%).`);
      const wb = ok.filter(r => r.bad).sort((a, b) => b.bad.pm2_5 - a.bad.pm2_5)[0]; if (wb) hi.push(`أسوأ يوم هواء: ${fD(wb.bad.date)} في ${wb.d.name_ar} بمتوسط ${f(wb.bad.pm2_5, 0)} µg/m³.`);
      const an = ok.filter(r => U.isNum(r.Ac.m) && r.Ac.y >= 2).map(r => ({ r, p: pc(r.A.m, r.Ac.m) }));
      if (an.length) { const m = U.mean(an.map(x => x.p)); hi.push(`مقارنة بنفس الشهر في السنوات السابقة (${an[0].r.Ac.y} سنوات): PM2.5 ${m >= 0 ? "أعلى" : "أقل"} بمتوسط ${f(Math.abs(m), 0)}% عبر الأقضية.`); }
    }
    const ht = B.filter(r => r.hot).sort((a, b) => b.hot.t_max - a.hot.t_max)[0]; if (ht) hi.push(`أعلى حرارة عظمى: ${f(ht.hot.t_max)}°م في ${ht.d.name_ar} يوم ${fD(ht.hot.date)} (ERA5).`);
    const rq = B.filter(r => U.isNum(r.R.q) && U.isNum(r.Rc.q) && r.Rc.y >= 3); if (rq.length) { const m = U.mean(rq.map(r => pc(r.R.q, r.Rc.q))); hi.push(`تصريف دجلة ${m >= 0 ? "أعلى" : "أقل"} من معدل هذا الشهر بنحو ${f(Math.abs(m), 0)}% (GloFAS، معدل ${rq[0].Rc.y} سنة).`); }
    const nf = B.reduce((s, r) => s + (r.fi ? r.fi.n : 0), 0); if (B.some(r => r.fi)) hi.push(`رصدت أقمار MODIS ${nf} بكسل حريق أو شعلة ضمن 40 كم من مراكز الأقضية.`);
    const daily = q("SELECT district_id id, date, pm2_5 FROM air_daily WHERE substr(date,1,7) = ? ORDER BY date", [ym]);
    const days = Array.from(new Set(daily.map(r => r.date))).sort(), by = {}; daily.forEach(r => { (by[r.id] = by[r.id] || {})[r.date] = r.pm2_5; });
    const pal = S.D.map(d => (DCOL[d.id] || "#127d8f").replace(ECO.COL.river, "#127d8f").replace(ECO.COL.chloro, "#3f9a35").replace(ECO.COL.silt, "#b77b13"));
    const ch1 = ECO.report.chartImage({ type: "line", data: { labels: days.map(x => x.slice(8)), datasets: S.D.map((d, i) => ({ label: d.name_ar, data: days.map(x => (by[d.id] || {})[x] ?? null), borderColor: pal[i], borderWidth: 1.6, pointRadius: 0 })).concat([{ label: "حد WHO 15", data: days.map(() => 15), borderColor: "#c0392b", borderDash: [6, 4], pointRadius: 0 }]) }, options: { scales: { y: { beginAtZero: true } } } }, 680, 260);
    const ch2 = ECO.report.chartImage({ type: "bar", data: { labels: B.map(r => r.d.name_ar), datasets: [{ label: "هذا الشهر", data: B.map(r => r.A.m), backgroundColor: "#127d8f" }, { label: "معدل نفس الشهر سابقاً", data: B.map(r => r.Ac.m), backgroundColor: "#9fb3b6" }] }, options: { scales: { y: { beginAtZero: true } } } }, 680, 230);
    ECO.report.run({
      title: "النشرة البيئية الشهرية لمحافظة صلاح الدين", subtitle: `${fM(ym)} · أقضية دجلة الستة`, file: `نشرة-صلاح-الدين-${ym}`,
      blocks: [
        { type: "text", html: `نشرة مولّدة آلياً من قاعدة بيانات EcoBio AI لأقضية دجلة في صلاح الدين (${B.map(r => U.esc(r.d.name_ar)).join("، ")}). قيم الهواء تقديرات نموذج CAMS (دقة ≈45 كم)، والطقس من ERA5، والتصريف من GloFAS، والعكورة من Sentinel-2؛ وهي تقديرات نماذج وأقمار وليست قياسات محطات أرضية.` },
        { type: "h", text: "أبرز ما في الشهر" },
        { type: "text", html: hi.length ? "<ul>" + hi.map(x => `<li>${U.esc(x)}</li>`).join("") + "</ul>" : "لا توجد بيانات كافية لهذا الشهر." },
        { type: "table", caption: "مقارنة الأقضية", head, rows },
        ch1 ? { type: "chart", src: ch1, caption: "PM2.5 اليومي في الأقضية" } : null,
        ch2 ? { type: "chart", src: ch2, caption: "متوسط PM2.5 مقابل معدل نفس الشهر في السنوات السابقة" } : null,
        { type: "text", html: "«عن معدل الشهر» = الفرق بين قيمة هذا الشهر ومتوسط الشهر نفسه في السنوات السابقة المتوفرة في القاعدة. «رصد حرائق» = بكسلات MODIS الحرارية ضمن 40 كم من مركز القضاء، وتشمل شعلات الغاز الدائمة." },
        { type: "refs", items: ["Copernicus CAMS, ERA5, GloFAS عبر Open-Meteo.", "ESA Sentinel-2 وNASA MODIS عبر Microsoft Planetary Computer.", "WHO (2021) Global Air Quality Guidelines."] },
        { type: "sign" }
      ].filter(Boolean)
    }, "pdf");
  }

  function drawCompare() {
    const p = S.cmpP, [t, c, monthly] = COLS[p], P = S.P[p] || {};
    const kc = monthly ? "month" : "date";
    const rows = q(`SELECT district_id id, substr(${kc}, 1, 7) m, AVG(${c}) y FROM ${t} WHERE ${c} IS NOT NULL AND ${kc} >= strftime('%Y-%m', date('now', '-36 months'))${t === "weather_daily" ? ` AND date <= '${today()}'` : ""} GROUP BY id, m ORDER BY m`);
    const labels = Array.from(new Set(rows.map(r => r.m))).sort();
    const by = {}; rows.forEach(r => { (by[r.id] = by[r.id] || {})[r.m] = r.y; });
    chart("compare", U.$("#db-cmp-c"), { type: "line", data: { labels, datasets: S.D.map(d => ({ label: d.name_ar, data: labels.map(m => (by[d.id] || {})[m] ?? null), borderColor: DCOL[d.id], borderWidth: 1.6, pointRadius: monthly ? 2 : 0, spanGaps: true })) },
      options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: xTicks } } } });
    U.$("#db-cmp-cap").textContent = `${P.name_ar || p}${P.unit ? " (" + P.unit + ")" : ""}، متوسط كل شهر لآخر 36 شهراً. ${SRC_NOTE[P.category] || ""}`;
  }

  /* ------------------------------------------------------------------
     5) البحوث ومصادر التلوث
  ------------------------------------------------------------------ */
  /* المخاطر الصحية لشرب الماء من القيم المنشورة (US EPA: HQ = CDI / RfD) */
  const RFD = { Pb: [0.0035, "WHO PTWI 25 µg/kg/أسبوع"], Cd: [0.0005, "US EPA IRIS"], Cr: [0.003, "US EPA IRIS (Cr VI)"], Ni: [0.02, "US EPA IRIS"], Cu: [0.04, "US EPA HEAST"], Zn: [0.3, "US EPA IRIS"], Fe: [0.7, "US EPA PPRTV"], As: [0.0003, "US EPA IRIS"] };
  const METAL = [[/الرصاص|\bPb\b/, "Pb", "الرصاص"], [/الكادميوم|\bCd\b/, "Cd", "الكادميوم"], [/الكروم|\bCr\b/, "Cr", "الكروم"], [/النيكل|\bNi\b/, "Ni", "النيكل"], [/النحاس|\bCu\b/, "Cu", "النحاس"], [/الزنك|\bZn\b/, "Zn", "الزنك"], [/الحديد|\bFe\b/, "Fe", "الحديد"], [/الزرنيخ|\bAs\b/, "As", "الزرنيخ"]];
  function healthBlock(s) {
    if (!/مياه\s*(آبار|نهر|شرب)/.test(s.medium || "") || /صرف/.test(s.medium || "")) return "";
    const M = {};
    q("SELECT item, value, unit FROM study_values WHERE study_id = ?", [s.id]).forEach(v => {
      if (/–|أوراق|جذور|سيقان|رواسب|تربة/.test(v.item) || !U.isNum(v.value)) return;
      if (v.unit && !/mg\/L|ppm|ملغم\/لتر/i.test(v.unit) && !/\((ppm|mg\/L)\)/i.test(v.item)) return;
      const m = METAL.find(([re]) => re.test(v.item)); if (!m) return;
      (M[m[1]] = M[m[1]] || { name: m[2], v: [] }).v.push(v.value);
    });
    const ks = Object.keys(M); if (!ks.length) return "";
    const hq = (c, ir, bw, k) => c * ir / (bw * RFD[k][0]);
    let HIa = 0, HIc = 0;
    const rows = ks.map(k => { const c = Math.max(...M[k].v), a = hq(c, 2, 70, k), ch = hq(c, 1, 15, k); HIa += a; HIc += ch;
      return `<tr><td>${esc(M[k].name)} <small class="muted">${k}</small></td><td class="num">${U.fmt(c, "auto")}</td><td class="num"><b class="${a >= 1 ? "bad" : "ok"}">${U.fmt(a, 2)}</b></td><td class="num"><b class="${ch >= 1 ? "bad" : "ok"}">${U.fmt(ch, 2)}</b></td><td><small>${esc(RFD[k][1])}</small></td></tr>`; }).join("");
    return `<div class="db-health"><h5>المخاطر الصحية لو شُرب هذا الماء يومياً</h5>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>العنصر</th><th class="num">أعلى تركيز mg/L</th><th class="num">HQ بالغ</th><th class="num">HQ طفل</th><th>مرجع RfD</th></tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><td colspan="2"><b>مؤشر الخطورة HI</b></td><td class="num"><b class="${HIa >= 1 ? "bad" : "ok"}">${U.fmt(HIa, 2)}</b></td><td class="num"><b class="${HIc >= 1 ? "bad" : "ok"}">${U.fmt(HIc, 2)}</b></td><td></td></tr></tfoot></table></div>
      <p class="db-cap">محسوب بنموذج US EPA لمياه الشرب: بالغ يشرب 2 لتر يومياً ووزنه 70 كغم، وطفل يشرب لتراً ووزنه 15 كغم، على أعلى تركيز منشور في البحث (أسوأ حالة). HQ أكبر من 1 يعني احتمال أثر صحي مزمن مع الشرب المستمر. ${HIc >= 1 ? "<b>النتيجة: هذا الماء غير آمن للشرب المستمر، خصوصاً للأطفال، بحسب القيم المنشورة.</b>" : ""} لحساب عيّنتك أنت استعمل <a href="#calc">حاسبة المخاطر الصحية</a>.</p></div>`;
  }

  function studyCard(s) {
    const vals = q("SELECT table_id, item, col, stat, value, unit, note FROM study_values WHERE study_id = ? ORDER BY id", [s.id]);
    const nAll = q1("SELECT COUNT(*) n FROM study_values WHERE study_id = ?", [s.id]).n;
    const ST = { min: "أدنى", max: "أعلى", value: "قيمة" };
    return `<article class="db-study"><h4>${esc(s.title)}</h4>
      <p class="muted">${esc(s.authors || "")}${s.journal ? ` · <i>${esc(s.journal)}</i>` : ""}${s.volume ? ` ${esc(s.volume)}` : ""}${s.year ? ` · ${esc(s.year)}` : ""}</p>
      ${s.summary ? `<p>${esc(s.summary)}</p>` : ""}
      <p class="db-study-m">${s.place ? `<span>${ico("i-pin")}${esc(s.place)}</span>` : ""}${s.medium ? `<span>${ico("i-drop")}${esc(s.medium)}</span>` : ""}${s.period ? `<span>${ico("i-layers")}${esc(s.period)}</span>` : ""}
        ${s.doi ? `<a href="https://doi.org/${encodeURI(s.doi)}" target="_blank" rel="noopener">${ico("i-ext")}DOI</a>` : s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${ico("i-ext")}رابط البحث</a>` : ""}</p>
      ${vals.length ? `<details><summary>القيم المنشورة في القاعدة (${N(nAll, 0)})</summary><div class="tbl-wrap"><table class="tbl"><thead><tr><th>المعيار أو الصف</th><th>العمود</th><th>النوع</th><th class="num">القيمة</th><th>الوحدة</th></tr></thead><tbody>${vals.map(v =>
        `<tr><td>${esc(v.item)}</td><td>${esc(v.col || "—")}</td><td>${ST[v.stat] || esc(v.stat)}</td><td class="num">${U.fmt(v.value, "auto")}</td><td><bdi>${esc(v.unit || "")}</bdi></td></tr>`).join("")}</tbody></table></div>
</details>` : ""}${healthBlock(s)}</article>`;
  }
  function rStudies(el) {
    const d = dist();
    const st = q("SELECT s.* FROM studies s JOIN study_districts sd ON sd.study_id = s.id WHERE sd.district_id = ? ORDER BY s.year DESC", [d.id]);
    const gov = q("SELECT * FROM studies WHERE id NOT IN (SELECT study_id FROM study_districts) ORDER BY year DESC");
    const src = q("SELECT * FROM pollution_sources WHERE district_id = ? ORDER BY dist_river_km IS NULL, dist_river_km", [d.id]);
    const kinds = {}; src.forEach(s => { kinds[s.kind] = (kinds[s.kind] || 0) + 1; });
    el.innerHTML = `<div class="grid db-st-grid">
      <section class="panel"><div class="panel-h"><h3>بحوث جامعة تكريت في ${esc(d.name_ar)}</h3><a class="linkbtn" href="#research">كل البحوث على الخريطة</a></div>
        ${st.length ? st.map(studyCard).join("") : `<p class="empty">لا يوجد بحث منشور مرتبط بهذا القضاء في المنصة بعد. هذه فجوة بحثية: <a href="#gaps">اقترح عنواناً</a>.</p>`}
        ${gov.length ? `<h4 class="db-h4">بحوث على مستوى المحافظة</h4>${gov.map(studyCard).join("")}` : ""}</section>
      <section class="panel"><div class="panel-h"><h3>مصادر التلوث المرسومة حول ${esc(d.name_ar)}</h3><span class="sub">OpenStreetMap · ضمن 30 كم</span></div>
        ${src.length ? `<div class="db-kinds">${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, c]) => `<span class="chip" style="--kc:${(KIND[k] || [0, ECO.COL.slate])[1]}"><i></i>${esc((KIND[k] || [k])[0])} ${N(c, 0)}</span>`).join("")}</div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>النوع</th><th>الاسم</th><th class="num">عن النهر</th><th class="num">عن المركز</th><th></th></tr></thead><tbody>${src.map(s =>
          `<tr><td><i class="db-kdot" style="background:${(KIND[s.kind] || [0, ECO.COL.slate])[1]}"></i>${esc((KIND[s.kind] || [s.kind])[0])}</td><td>${esc(s.name || "بلا اسم في الخريطة")}</td>
          <td class="num">${U.isNum(s.dist_river_km) ? U.fmt(s.dist_river_km, 1) + " كم" : "—"}</td><td class="num">${U.isNum(s.lat) ? U.fmt(km(d.lat, d.lon, s.lat, s.lon), 1) + " كم" : "—"}</td>
          <td><a href="https://www.openstreetmap.org/${esc(s.id)}" target="_blank" rel="noopener" aria-label="افتح في OpenStreetMap">${ico("i-ext")}</a></td></tr>`).join("")}</tbody></table></div>
        <p class="db-cap">القائمة بقدر ما رسمه متطوعو OpenStreetMap؛ قد تنقصها منشآت غير مرسومة. ساهم بإضافتها في الخريطة لتظهر هنا بعد أسبوع.</p>`
        : `<p class="empty">لا توجد منشآت ملوِّثة مرسومة في OpenStreetMap ضمن 30 كم من مركز القضاء.</p>`}</section></div>`;
  }

  /* ------------------------------------------------------------------
     أقرب قضاء
  ------------------------------------------------------------------ */
  function nearest() {
    const done = (lat, lon) => {
      const best = S.D.map(d => [d, km(lat, lon, d.lat, d.lon)]).sort((a, b) => a[1] - b[1])[0];
      if (!best) return;
      setDistrict(best[0].id);
      U.toast(best[1] > 60 ? `أنت على بعد ${Math.round(best[1])} كم من أقرب قضاء (${best[0].name_ar}).` : `أقرب قضاء إليك: ${best[0].name_ar} (${Math.round(best[1])} كم).`);
    };
    if (ECO.native && ECO.native.locate) { ECO.native.locate().then(p => done(p.lat, p.lon)).catch(() => U.toast("تعذّر تحديد موقعك.")); return; }
    if (!navigator.geolocation) { U.toast("جهازك لا يدعم تحديد الموقع."); return; }
    navigator.geolocation.getCurrentPosition(p => done(p.coords.latitude, p.coords.longitude), () => U.toast("لم يُسمح بتحديد الموقع أو تعذّر."), { timeout: 12000, maximumAge: 600000 });
  }

  /* ------------------------------------------------------------------
     الأحداث
  ------------------------------------------------------------------ */
  function wire() {
    const v = U.$("#view-districts");
    v.addEventListener("click", e => {
      if (e.target.closest("[data-db-retry]")) { load(true); return; }
      if (e.target.closest("[data-db-reload]")) { load(true); return; }
      if (e.target.closest("[data-db-near]")) { nearest(); return; }
      if (e.target.closest("[data-db-csv]") && S.tsLast) { const L = S.tsLast; save(new Blob([csvOf(["x"].concat(L.ds.map(d => d.label)), L.labels.map((x, i) => [x].concat(L.ds.map(d => d.data[i]))))], { type: "text/csv;charset=utf-8" }), `ecobio-${L.name}.csv`); return; }
      if (e.target.closest("[data-db-xlsx]")) { exportDistrictXlsx(); return; }
      const dB = e.target.closest("[data-d]"); if (dB) { setDistrict(dB.dataset.d); if (dB.closest(".db-cmp")) setTab("overview"); return; }
      const t = e.target.closest("[data-tab]"); if (t) { setTab(t.dataset.tab); return; }
      const tg = e.target.closest("[data-tab-go]"); if (tg) { setTab(tg.dataset.tabGo); return; }
    });
    U.$("#db-tabs").addEventListener("keydown", e => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      const ids = TABS.map(t => t[0]); let i = ids.indexOf(S.tab);
      i = e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : (i + (e.key === "ArrowLeft" ? 1 : -1) + ids.length) % ids.length; // RTL
      e.preventDefault(); setTab(ids[i]); U.$("#db-t-" + ids[i]).focus();
    });
    window.addEventListener("hashchange", () => {
      if (!S.db || !ECO.router || ECO.router.current() !== "districts") return;
      const d0 = S.d, t0 = S.tab; readHash();
      if (S.tab !== t0) renderTabs();
      if (S.d !== d0) U.$$("#db-ribbon [data-d]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.d === S.d)));
      if (S.d !== d0 || S.tab !== t0) paint();
    });
  }

  /* واجهة للأدوات الأخرى والتطبيق (الإشعار اليومي): ملخص قضاء */
  ECO.districtsDB = {
    ready: () => !!S.db,
    load: () => load(),
    summary(id) {
      if (!S.db) return null;
      const d = S.D.find(x => x.id === id); if (!d) return null;
      const air = q1("SELECT date, pm2_5, dust FROM air_daily WHERE district_id = ? ORDER BY date DESC LIMIT 1", [id]);
      const fc = air ? q1("SELECT for_date, value, lo, hi, model FROM forecasts WHERE district_id = ? AND target = 'pm2_5' AND model != 'cams' AND for_date > ? ORDER BY for_date LIMIT 1", [id, air.date]) : null;
      return { district: d, air, forecast: fc };
    }
  };

  ECO.views.districts = {
    init() { wire(); load(); },
    show() {
      if (S.db) { const d0 = S.d, t0 = S.tab; readHash(); if (S.tab !== t0) renderTabs(); if (S.d !== d0) renderRibbon(); paint(); writeHash(); }
      if (S.map) setTimeout(() => S.map.invalidateSize(), 80);
    }
  };
})();
