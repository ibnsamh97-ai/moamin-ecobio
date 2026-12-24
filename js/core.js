/* =====================================================================
   EcoBio AI — النواة: أدوات مشتركة، جلب البيانات، التنقل، Gemini، التحكم بالكاميرا
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO;

  /* ------------------------------------------------------------------
     أدوات عامة
  ------------------------------------------------------------------ */
  const U = ECO.util = {};
  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  U.el = (tag, attrs = {}, html) => {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "style") e.style.cssText = attrs[k];
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    if (html != null) e.innerHTML = html;
    return e;
  };
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  U.isNum = v => typeof v === "number" && isFinite(v);
  U.fmt = (v, d = 1) => {
    if (!U.isNum(v)) return "—";
    const a = Math.abs(v);
    if (d === "auto") d = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
    return v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 });
  };
  U.mean = a => { const f = a.filter(U.isNum); return f.length ? f.reduce((s, x) => s + x, 0) / f.length : NaN; };
  U.median = a => { const f = a.filter(U.isNum).sort((x, y) => x - y); if (!f.length) return NaN; const m = f.length >> 1; return f.length % 2 ? f[m] : (f[m - 1] + f[m]) / 2; };
  U.std = a => { const m = U.mean(a), f = a.filter(U.isNum); return Math.sqrt(f.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, f.length - 1)); };
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.rng = seed => { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  U.reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const dtf = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { timeZone: "Asia/Baghdad", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const dtDay = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { timeZone: "Asia/Baghdad", day: "numeric", month: "short" });
  const dtHour = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit" });
  U.fmtTime = t => dtf.format(new Date(t * 1000));
  U.fmtDay = t => dtDay.format(new Date(t * 1000));
  U.fmtHour = t => dtHour.format(new Date(t * 1000));
  U.isoDate = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };

  U.store = {
    get(k, def) { try { const v = localStorage.getItem("ecobio:" + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem("ecobio:" + k, JSON.stringify(v)); } catch (e) { /* التخزين غير متاح */ } },
    del(k) { try { localStorage.removeItem("ecobio:" + k); } catch (e) { /* */ } }
  };

  let toastT;
  U.toast = msg => {
    let t = U.$("#eco-toast");
    if (!t) { t = U.el("div", { id: "eco-toast", class: "toast", role: "status" }); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200);
  };

  /* الألوان الدلالية بقيم ثابتة (للرسوم والـ WebGL) */
  ECO.TONES = { good: ECO.COL.chloro, fair: ECO.COL.olive, warn: ECO.COL.silt, bad: ECO.COL.rust, severe: ECO.COL.crimson, hazard: ECO.COL.violet, none: ECO.COL.faint, info: ECO.COL.river };
  /* ألوان الرسوم ECO.COL وECO.TONES من نظام الهوية في js/config.js */

  U.aqiBand = v => ECO.AQI_BANDS.find(b => v <= b.max) || ECO.AQI_BANDS[ECO.AQI_BANDS.length - 1];
  /* نص AQI للعرض: المقياس الأمريكي ينتهي عند 500، فما فوقه يُكتب «500+» */
  //  (علامة LRM غير المرئية تُبقي «+» بعد الرقم داخل النص العربي)
  U.aqiText = v => !U.isNum(v) ? "—" : v > 500 ? "500+\u200E" : String(Math.round(v));
  U.aqiCap = v => U.isNum(v) ? Math.min(v, 500) : v;

  /* روابط Google Maps الرسمية: فتح النقطة، أو الملاحة إليها من موقعك (تفتح تطبيق الخرائط في الهاتف) */
  U.gmaps = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
  U.gdir = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
  /* أسماء الطرق والمدن فوق صور الأقمار الصناعية (مثل العرض المختلط في Google) */
  U.labelLayers = () => window.L ? L.layerGroup([
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, opacity: 0.9, crossOrigin: true }),
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, opacity: 0.9, crossOrigin: true, attribution: "Labels © Esri" })
  ]) : null;

  /* نغمة الخطورة لكل ملوث بالنسبة إلى حدّه */
  U.toneFor = (key, v) => {
    if (!U.isNum(v)) return "none";
    if (key === "us_aqi" || key === "us_aqi_pm2_5") return U.aqiBand(v).tone;
    if (key === "aerosol_optical_depth") return v < 0.2 ? "good" : v < 0.4 ? "fair" : v < 0.7 ? "warn" : v < 1 ? "bad" : "severe";
    if (key === "uv_index") return v < 3 ? "good" : v < 6 ? "fair" : v < 8 ? "warn" : v < 11 ? "bad" : "hazard";
    if (key === "dust") return v < 50 ? "good" : v < 100 ? "fair" : v < 200 ? "warn" : v < 500 ? "bad" : "severe";
    const m = ECO.AIR.find(a => a.key === key);
    if (!m || !m.who) return "info";
    const r = v / m.who;
    return r < 0.5 ? "good" : r < 1 ? "fair" : r < 2 ? "warn" : r < 3 ? "bad" : r < 5 ? "severe" : "hazard";
  };
  U.toneLabel = { good: "جيد", fair: "مقبول", warn: "مرتفع", bad: "مرتفع جداً", severe: "خطر", hazard: "خطر شديد", none: "لا بيانات", info: "مرجعي" };

  /* مقياس نصف دائري */
  U.gauge = ({ value, max, tone = "info", big, label, sub }) => {
    const v = U.isNum(value) ? U.clamp(value / max, 0, 1) : 0;
    const R = 90, cx = 110, cy = 110, a0 = Math.PI, a1 = Math.PI + v * Math.PI;
    const pt = a => [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1), [xe, ye] = pt(2 * Math.PI);
    const col = ECO.TONES[tone] || ECO.COL.river;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => { const a = Math.PI + t * Math.PI; const [ax, ay] = [cx + (R + 12) * Math.cos(a), cy + (R + 12) * Math.sin(a)]; return `<text x="${ax}" y="${ay}" fill="${ECO.COL.faint}" font-size="9" font-family="IBM Plex Mono, monospace" text-anchor="middle" dominant-baseline="middle">${Math.round(t * max)}</text>`; }).join("");
    return `<svg viewBox="0 0 220 132" role="img" aria-label="${U.esc(label || "")} ${U.isNum(value) ? Math.round(value) : ""}">
      <path d="M${x0} ${y0} A${R} ${R} 0 0 1 ${xe} ${ye}" fill="none" stroke="${ECO.COL.grid}" stroke-width="14" stroke-linecap="round"/>
      ${v > 0.001 ? `<path d="M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" style="filter:drop-shadow(0 0 6px ${col}66)"/>` : ""}
      ${ticks}
      <text x="${cx}" y="${cy - 14}" fill="${ECO.COL.text}" font-size="38" font-weight="700" font-family="IBM Plex Mono, monospace" text-anchor="middle">${big != null ? big : U.isNum(value) ? Math.round(value) : "—"}</text>
    </svg><div class="lbl" style="color:${col}">${U.esc(label || "")}</div>${sub ? `<div class="faint" style="font-size:.75rem">${sub}</div>` : ""}`;
  };

  /* حساب US AQI من التراكيز (يُستخدم في وضع البيانات التجريبية) */
  const BP = {
    pm2_5: [[0, 9, 0, 50], [9.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 125.4, 151, 200], [125.5, 225.4, 201, 300], [225.5, 325.4, 301, 500]],
    pm10: [[0, 54, 0, 50], [55, 154, 51, 100], [155, 254, 101, 150], [255, 354, 151, 200], [355, 424, 201, 300], [425, 604, 301, 500]]
  };
  U.aqiFrom = (key, c) => {
    const t = BP[key]; if (!t || !U.isNum(c)) return NaN;
    for (const [cl, ch, il, ih] of t) if (c <= ch) return Math.round((ih - il) / (ch - cl) * (Math.max(c, cl) - cl) + il);
    return 500;
  };

  /* Markdown آمن */
  U.md = text => {
    try {
      const html = window.marked ? window.marked.parse(text || "", { breaks: true }) : U.esc(text).replace(/\n/g, "<br>");
      return window.DOMPurify ? window.DOMPurify.sanitize(html) : html;
    } catch (e) { return U.esc(text); }
  };

  /* إعدادات Chart.js العامة */
  if (window.Chart) {
    Chart.defaults.color = ECO.COL.muted;
    Chart.defaults.borderColor = ECO.COL.grid;
    Chart.defaults.locale = "en-US"; // أرقام لاتينية في الرسوم مثل بقية المنصة
    Chart.defaults.font.family = '"IBM Plex Sans Arabic", Tahoma, sans-serif';
    Chart.defaults.font.size = 11;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation.duration = U.reduced ? 0 : 600;
    Chart.defaults.plugins.legend.rtl = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.plugins.tooltip.rtl = true;
    Chart.defaults.plugins.tooltip.backgroundColor = "rgba(10,23,64,0.96)";
    Chart.defaults.plugins.tooltip.titleColor = "#eaf0ff";
    Chart.defaults.plugins.tooltip.bodyColor = "#cdd8f3";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.borderColor = "rgba(158,182,246,0.3)";
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.titleFont = { family: '"IBM Plex Mono", monospace', size: 11 };
    Chart.defaults.elements.point.radius = 0;
    Chart.defaults.elements.line.tension = 0.3;
  }
  U.chart = (canvas, cfg) => {
    if (!window.Chart || !canvas) return null;
    const old = Chart.getChart(canvas); if (old) old.destroy();
    return new Chart(canvas, cfg);
  };

  /* ------------------------------------------------------------------
     ناقل أحداث بسيط
  ------------------------------------------------------------------ */
  const handlers = {};
  ECO.bus = {
    on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); },
    emit(ev, data) { (handlers[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); }
  };

  /* ------------------------------------------------------------------
     طبقة البيانات (Open-Meteo / CAMS) مع وضع تجريبي عند تعذّر الاتصال
  ------------------------------------------------------------------ */
  const D = ECO.data = {};
  ECO.state = { station: U.store.get("station", ECO.DEFAULT_STATION), mode: "loading", lastUpdate: null };
  const cache = {};
  const TTL = 30 * 60 * 1000;
  D.station = id => ECO.STATIONS.find(s => s.id === id) || ECO.STATIONS[0];

  async function fetchJSON(url, ms = 15000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  const AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
  const WX_URL = "https://api.open-meteo.com/v1/forecast";
  const WX_VARS = ["temperature_2m", "relative_humidity_2m", "wind_speed_10m", "wind_direction_10m"];

  function setMode(mode) {
    if (ECO.state.mode === mode) return;
    ECO.state.mode = mode;
    ECO.bus.emit("mode", mode);
  }

  /* السلسلة الساعية لمحطة واحدة */
  D.air = async (id, past = 7, fc = 3, force = false) => {
    const key = `air:${id}:${past}:${fc}`;
    if (!force && cache[key] && Date.now() - cache[key].at < TTL) return cache[key].v;
    const s = D.station(id);
    const url = `${AIR_URL}?latitude=${s.lat}&longitude=${s.lon}&hourly=${ECO.AIR_VARS.join(",")}&current=${ECO.AIR_VARS.join(",")}&timezone=Asia%2FBaghdad&timeformat=unixtime&past_days=${past}&forecast_days=${fc}&domains=cams_global`;
    let v;
    try {
      const j = await fetchJSON(url);
      v = normalizeAir(j); setMode("live");
    } catch (e) {
      console.warn("Air API unavailable:", e.message);
      setMode("offline"); return null;
    }
    cache[key] = { at: Date.now(), v };
    return v;
  };

  /* القراءات الحالية لكل المحطات بطلب واحد */
  D.current = async (force = false) => {
    const key = "current";
    if (!force && cache[key] && Date.now() - cache[key].at < TTL) return cache[key].v;
    const lat = ECO.STATIONS.map(s => s.lat).join(","), lon = ECO.STATIONS.map(s => s.lon).join(",");
    const url = `${AIR_URL}?latitude=${lat}&longitude=${lon}&current=${ECO.AIR_VARS.join(",")}&timezone=Asia%2FBaghdad&timeformat=unixtime&domains=cams_global`;
    let out = {};
    try {
      const j = await fetchJSON(url);
      const arr = Array.isArray(j) ? j : [j];
      ECO.STATIONS.forEach((s, i) => { out[s.id] = arr[i] && arr[i].current ? arr[i].current : {}; });
      setMode("live");
    } catch (e) {
      console.warn("Current API unavailable:", e.message);
      setMode("offline"); out = {};
      ECO.bus.emit("current", out);
      return out;
    }
    ECO.state.lastUpdate = Date.now();
    cache[key] = { at: Date.now(), v: out };
    ECO.bus.emit("current", out);
    return out;
  };

  /* الأحوال الجوية لنموذج التعلم الآلي */
  D.weather = async (id, past = 30, fc = 3) => {
    const key = `wx:${id}:${past}:${fc}`;
    if (cache[key] && Date.now() - cache[key].at < TTL) return cache[key].v;
    const s = D.station(id);
    const url = `${WX_URL}?latitude=${s.lat}&longitude=${s.lon}&hourly=${WX_VARS.join(",")}&timezone=Asia%2FBaghdad&timeformat=unixtime&past_days=${past}&forecast_days=${fc}`;
    let v;
    try { const j = await fetchJSON(url); v = { time: j.hourly.time, ...pick(j.hourly, WX_VARS) }; }
    catch (e) { console.warn("Weather API unavailable:", e.message); return null; }
    cache[key] = { at: Date.now(), v };
    return v;
  };

  function pick(h, vars) { const o = {}; vars.forEach(k => { o[k] = (h[k] || []).map(x => (x == null ? NaN : x)); }); return o; }

  function normalizeAir(j) {
    const h = j.hourly || {};
    const v = { time: h.time || [], ...pick(h, ECO.AIR_VARS), current: j.current || {} };
    const now = Date.now() / 1000;
    v.nowIdx = v.time.findIndex(t => t > now) - 1;
    if (v.nowIdx < 0) v.nowIdx = v.time.length - 1;
    return v;
  }

  /* تحديث تلقائي كل 30 دقيقة */
  let refreshTimer = null;
  D.startAutoRefresh = () => {
    D.stopAutoRefresh();
    refreshTimer = setInterval(() => { D.refreshAll(); }, TTL);
  };
  D.stopAutoRefresh = () => { if (refreshTimer) clearInterval(refreshTimer); refreshTimer = null; };
  D.refreshAll = async () => {
    await D.current(true);
    await D.air(ECO.state.station, 7, 3, true);
    ECO.bus.emit("refresh");
  };

  /* ------------------------------------------------------------------
     Gemini API
  ------------------------------------------------------------------ */
  U.fileSize = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / 1048576).toFixed(1) + " MB";
  const G = ECO.gemini = {};
  G.key = () => U.store.get("gemini_key", "");
  /* رابط الخادم المشترك (js/server.js): يجعل المساعد يعمل لكل الزوار دون كشف المفتاح */
  G.proxy = () => String(ECO.GEMINI_PROXY || "").trim().replace(/\/+$/, "");
  /* personal = مفتاح المستخدم في متصفحه، shared = الخادم المشترك، "" = غير مفعّل */
  G.mode = () => G.key() ? "personal" : (G.proxy() ? "shared" : "");
  /* الخادم المشترك يقبل نماذج Flash فقط؛ من اختار نموذجاً آخر بلا مفتاح شخصي يُعاد إلى الافتراضي */
  G.model = () => {
    let m = U.store.get("gemini_model", ECO.GEMINI_DEFAULT_MODEL) || ECO.GEMINI_DEFAULT_MODEL;
    if (m === "gemini-flash-latest") m = ECO.GEMINI_DEFAULT_MODEL;   // الاسم المستعار العالق سابقاً
    return !G.key() && !/flash/i.test(m) ? ECO.GEMINI_DEFAULT_MODEL : m;
  };
  G.ready = () => !!G.mode();
  G.label = () => G.mode() === "shared" ? "متاح للجميع · Gemini" : G.mode() === "personal" ? "مفتاحك · " + G.model() : "غير مفعّل";
  const API = "https://generativelanguage.googleapis.com/v1beta";
  function endpoint(path, key, query = "") {
    if (key) return `${API}${path}?${query ? query + "&" : ""}key=${encodeURIComponent(key)}`;
    return `${G.proxy()}/v1beta${path}${query ? "?" + query : ""}`;
  }

  const NET_ERR = "تعذّر الوصول إلى خادم Gemini. تأكد من اتصال الإنترنت وافتح الموقع من رابطه على GitHub Pages (بعض صفحات المعاينة تمنع الاتصال الخارجي).";
  const NET_ERR_SHARED = "تعذّر الوصول إلى خادم المساعد. تأكد من اتصال الإنترنت ثم أعد المحاولة. (لصاحب الموقع: تحقق من الرابط في js/server.js)";
  async function gfetch(url, opts, shared) {
    try { return await fetch(url, opts); }
    catch (e) { if (e.name === "AbortError") throw e; throw new Error(shared ? NET_ERR_SHARED : NET_ERR); }
  }
  /* key فارغ = جلب النماذج عبر الخادم المشترك */
  G.listModels = async key => {
    if (!key && !G.proxy()) throw new Error("أدخل المفتاح أولاً.");
    const r = await gfetch(endpoint("/models", key, key ? "pageSize=200" : ""), undefined, !key);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(geminiError(r.status, j, !key));
    return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => m.name.replace(/^models\//, ""))
      .filter(n => /gemini/i.test(n) && !/(image|tts|audio|embedding|vision|live)/i.test(n));
  };

  function geminiError(status, j, shared) {
    const e = (j && j.error) || {}, msg = e.message || "", code = e.status || "";
    if (status === 413) return "الملف المرفق كبير جداً. الحد الأقصى نحو 9 ميغابايت.";
    if (/location is not supported/i.test(msg)) return "خدمة Gemini غير متاحة من موقع الخادم الحالي.";
    if (shared) {
      if (code === "ORIGIN_NOT_ALLOWED") return location.protocol === "file:"
        ? "المساعد المشترك لا يعمل عند فتح الموقع من ملف على الجهاز. افتح الموقع من رابطه على GitHub Pages."
        : `خادم المساعد لا يقبل الطلبات من هذا الرابط: ${location.origin} (لصاحب الموقع: أضف هذا الرابط إلى ALLOWED_ORIGINS في إعدادات الـ Worker)`;
      if (code === "GEMINI_KEY_MISSING") return "خادم المساعد يعمل لكن مفتاح Gemini لم يُضَف إليه بعد (GEMINI_KEY).";
      if (code === "VISITOR_RATE_LIMIT") return "أرسلت طلبات كثيرة في وقت قصير. انتظر قليلاً ثم أعد المحاولة.";
      if (code === "MODEL_NOT_ALLOWED") return "الخادم المشترك يعمل بنماذج Gemini Flash فقط. اختر نموذج Flash من الإعدادات، أو أضف مفتاحك الشخصي لاستعمال غيره.";
      if (status === 429) return "استُهلكت الحصة المجانية للمساعد مؤقتاً بسبب كثرة الاستخدام. حاول بعد قليل، أو أضف مفتاحك المجاني الخاص من الإعدادات ليعمل عندك فوراً.";
      if (status === 400 && /API key/i.test(msg)) return "مفتاح Gemini المحفوظ في الخادم غير صالح. (لصاحب الموقع: حدّث GEMINI_KEY في Cloudflare)";
      if (status === 403) return "مفتاح الخادم لا يملك صلاحية استخدام Gemini API.";
      if (status === 404) return "النموذج المطلوب غير متاح على خادم المساعد.";
      if (STALL.includes(status)) return "خوادم Gemini مزدحمة الآن ولم ترد في الوقت المناسب. أعد إرسال سؤالك بعد قليل.";
      return `خطأ من خادم المساعد (${status}): ${msg || "تعذّر الاتصال"}`;
    }
    if (status === 400 && /API key/i.test(msg)) return "المفتاح غير صالح. انسخه مجدداً من Google AI Studio.";
    if (status === 403) return "المفتاح لا يملك صلاحية استخدام Gemini API، أو أن الخدمة غير متاحة لحسابك.";
    if (status === 404) return "النموذج المحدد غير متاح. افتح الإعدادات واضغط «جلب النماذج المتاحة» ثم اختر نموذجاً.";
    if (status === 429) return "تجاوزت حد الاستخدام المجاني مؤقتاً. انتظر دقيقة ثم أعد المحاولة.";
    return `خطأ من Gemini (${status}): ${msg || "تعذّر الاتصال"}`;
  }

  /* توليد نص متدفق: contents = [{role:'user'|'model', parts:[{text}]}] */
  /* إذا لم يبدأ النموذج بالرد خلال هذه المدة نعدّه عالقاً وننتقل إلى البديل السريع
     (Cloudflare يقطع الطلب بخطأ 524 بعد 100 ثانية، فلا ينتظر الزائر كل هذا) */
  const FIRST_BYTE_MS = 30000;
  const STALL = [502, 503, 504, 520, 522, 524];
  G.generate = async ({ contents, system = ECO.SYSTEM_PROMPT, onText, signal, temperature = 0.6, json = false }) => {
    const mode = G.mode();
    if (!mode) throw new Error("NO_KEY");
    const key = mode === "personal" ? G.key() : "", shared = !key;
    const body = { contents, generationConfig: { temperature, maxOutputTokens: 4096 } };
    if (json) body.generationConfig.responseMimeType = "application/json";
    if (system) body.system_instruction = { parts: [{ text: system }] };
    const payload = JSON.stringify(body);
    const first = G.model(), alt = ECO.GEMINI_FALLBACK_MODEL;
    const models = alt && alt !== first ? [first, alt] : [first];
    let r = null, used = first;
    for (let i = 0; i < models.length; i++) {
      used = models[i];
      const last = i === models.length - 1;
      const url = endpoint(`/models/${encodeURIComponent(used)}:streamGenerateContent`, key, "alt=sse");
      // مهلة لبداية الرد فقط؛ بعد وصول أول بايت يكمل التدفق مهما طال
      const ac = new AbortController();
      const relay = () => ac.abort();
      if (signal) { if (signal.aborted) ac.abort(); else signal.addEventListener("abort", relay, { once: true }); }
      const timer = last ? 0 : setTimeout(() => { ac.timedOut = true; ac.abort(); }, FIRST_BYTE_MS);
      try {
        r = await gfetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: ac.signal }, shared);
      } catch (e) {
        if (ac.timedOut && !last) continue;
        throw e;
      } finally {
        clearTimeout(timer);
      }
      if (!r.ok && !last && STALL.includes(r.status)) { try { await r.body.cancel(); } catch (e) { /* */ } continue; }
      break;
    }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(geminiError(r.status, j, shared)); }
    G.lastModel = r.headers.get("X-EcoBio-Model") || used;
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = "", full = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        try {
          const j = JSON.parse(line.slice(5));
          const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
          const txt = parts.filter(p => !p.thought).map(p => p.text || "").join("");
          if (txt) { full += txt; onText && onText(full); }
          if (j.promptFeedback && j.promptFeedback.blockReason) throw new Error("رفض Gemini الطلب: " + j.promptFeedback.blockReason);
        } catch (e) { if (e.message && e.message.startsWith("رفض")) throw e; }
      }
    }
    if (!full) throw new Error("لم يُرجع Gemini نصاً. جرّب نموذجاً آخر من الإعدادات.");
    return full;
  };

  /* تشغيل Gemini داخل عنصر وعرض النتيجة بتنسيق Markdown */
  G.renderInto = async (target, prompt, opts = {}) => {
    if (!G.ready()) {
      target.innerHTML = `<div class="notice info"><span>لتفعيل التحليل الذكي أضف مفتاح Gemini المجاني من الإعدادات.</span><button class="btn btn-sm" type="button">الإعدادات</button></div>`;
      target.querySelector("button").onclick = () => ECO.openSettings();
      return;
    }
    target.innerHTML = `<p class="typing"><i></i><i></i><i></i></p>`;
    try {
      await G.generate({ contents: [{ role: "user", parts: [{ text: prompt }] }], onText: t => { target.innerHTML = U.md(t); }, ...opts });
    } catch (e) {
      target.innerHTML = `<div class="notice warn">${U.esc(e.message)}</div>`;
    }
  };

  /* نافذة الإعدادات */
  function sharedBox() {
    const box = U.$("#set-shared"); if (!box) return;
    if (G.proxy()) {
      box.className = "notice ok";
      box.innerHTML = `<span><b>المساعد مفعّل لجميع زوار الموقع.</b> لا يحتاج أحد إلى مفتاح. ${G.key() ? "أنت تستخدم الآن مفتاحك الشخصي على هذا المتصفح؛ احذفه للعودة إلى الخادم المشترك." : "إضافة مفتاح شخصي أدناه اختيارية، وتفيد فقط إذا نفدت الحصة المشتركة."}</span><button class="btn btn-sm" type="button" id="set-test">اختبار الخادم</button>`;
      U.$("#set-test").onclick = async () => {
        const st = U.$("#set-status"); st.textContent = "جارٍ اختبار الخادم المشترك…";
        try { const l = await G.listModels(""); st.innerHTML = `<span class="ok">الخادم المشترك يعمل (${l.length} نموذجاً متاحاً).</span>`; }
        catch (e) { st.innerHTML = `<span class="bad">${U.esc(e.message)}</span>`; }
      };
    } else {
      box.className = "notice info";
      box.innerHTML = `<span>المساعد غير مفعّل للزوار بعد. لتشغيله عند الجميع ينشئ صاحب الموقع «الخادم المشترك» مرة واحدة (الخطوات في ملف README). ويمكنك الآن إضافة مفتاحك الشخصي ليعمل على هذا المتصفح فقط.</span>`;
    }
    U.$("#set-key-label").textContent = G.proxy() ? "مفتاح Gemini شخصي (اختياري)" : "مفتاح Gemini API";
  }
  ECO.openSettings = () => {
    const m = U.$("#settings");
    U.$("#set-key").value = G.key();
    U.$("#set-model").value = G.model();
    U.$("#set-status").textContent = "";
    sharedBox();
    m.hidden = false;
    if (!G.proxy() && window.matchMedia && matchMedia("(pointer: fine)").matches) setTimeout(() => U.$("#set-key").focus(), 50);
  };
  function initSettings() {
    const m = U.$("#settings"), st = U.$("#set-status");
    const close = () => { m.hidden = true; };
    U.$("#set-close").onclick = close;
    m.addEventListener("click", e => { if (e.target === m) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !m.hidden) close(); });
    U.$("#open-settings").onclick = ECO.openSettings;
    U.$("#set-show").onclick = () => { const k = U.$("#set-key"); k.type = k.type === "password" ? "text" : "password"; U.$("#set-show").textContent = k.type === "password" ? "إظهار" : "إخفاء"; };
    const fill = list => { U.$("#model-list").innerHTML = list.map(n => `<option value="${U.esc(n)}">`).join(""); };
    U.$("#set-fetch").onclick = async () => {
      const key = U.$("#set-key").value.trim();
      if (!key && !G.proxy()) { st.innerHTML = `<span class="warnc">أدخل المفتاح أولاً.</span>`; return; }
      st.textContent = "جارٍ جلب النماذج…";
      try { const l = await G.listModels(key); fill(l); st.innerHTML = `<span class="ok">وُجد ${l.length} نموذجاً. اختر من القائمة في حقل النموذج.</span>`; }
      catch (e) { st.innerHTML = `<span class="bad">${U.esc(e.message)}</span>`; }
    };
    U.$("#set-save").onclick = async () => {
      const key = U.$("#set-key").value.trim(), model = U.$("#set-model").value.trim() || ECO.GEMINI_DEFAULT_MODEL;
      if (!key && !G.proxy()) { st.innerHTML = `<span class="warnc">أدخل المفتاح أولاً.</span>`; return; }
      st.textContent = "جارٍ اختبار الاتصال…";
      try {
        const l = await G.listModels(key); fill(l);
        if (key) U.store.set("gemini_key", key); else U.store.del("gemini_key");
        U.store.set("gemini_model", model);
        const okModel = l.includes(model), who = key ? "بمفتاحك الشخصي" : "عبر الخادم المشترك";
        st.innerHTML = okModel ? `<span class="ok">تم الحفظ، والمساعد يعمل ${who}. النموذج: ${U.esc(model)}</span>` : `<span class="warnc">تم الحفظ ${who}، لكن النموذج «${U.esc(model)}» غير موجود في القائمة. اختر واحداً منها.</span>`;
        sharedBox(); ECO.bus.emit("gemini");
      } catch (e) { st.innerHTML = `<span class="bad">${U.esc(e.message)}</span>`; }
    };
    U.$("#set-remove").onclick = () => { U.store.del("gemini_key"); U.$("#set-key").value = ""; st.textContent = G.proxy() ? "حُذف مفتاحك الشخصي. المساعد يعمل الآن عبر الخادم المشترك." : "حُذف المفتاح من هذا المتصفح."; sharedBox(); ECO.bus.emit("gemini"); };
  }

  /* ------------------------------------------------------------------
     التحكم المداري بالكاميرا (سحب، عجلة، قرص بإصبعين)
  ------------------------------------------------------------------ */
  ECO.Orbit = class {
    constructor(camera, dom, o = {}) {
      this.cam = camera; this.dom = dom;
      this.target = o.target || new THREE.Vector3();
      this.r = o.radius || 10; this.theta = o.theta || 0; this.phi = o.phi || 1.1;
      this.minR = o.minR || 2; this.maxR = o.maxR || 50; this.minPhi = o.minPhi ?? 0.15; this.maxPhi = o.maxPhi ?? Math.PI - 0.15;
      this.auto = o.auto ?? 0.15; this.vt = 0; this.vp = 0; this.idle = 99; this.ptrs = new Map(); this.pinch = 0;
      this.tr = this.r;
      dom.addEventListener("pointerdown", e => { dom.setPointerCapture && dom.setPointerCapture(e.pointerId); this.ptrs.set(e.pointerId, [e.clientX, e.clientY]); this.idle = 0; });
      dom.addEventListener("pointermove", e => {
        if (!this.ptrs.has(e.pointerId)) return;
        const [px, py] = this.ptrs.get(e.pointerId);
        if (this.ptrs.size === 1) {
          this.vt = -(e.clientX - px) * 0.006; this.vp = -(e.clientY - py) * 0.005;
        } else if (this.ptrs.size === 2) {
          this.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
          const [a, b] = [...this.ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (this.pinch) this.tr = U.clamp(this.tr * this.pinch / d, this.minR, this.maxR);
          this.pinch = d; return;
        }
        this.ptrs.set(e.pointerId, [e.clientX, e.clientY]); this.idle = 0;
      });
      const up = e => { this.ptrs.delete(e.pointerId); if (this.ptrs.size < 2) this.pinch = 0; };
      dom.addEventListener("pointerup", up); dom.addEventListener("pointercancel", up);
      dom.addEventListener("wheel", e => { e.preventDefault(); this.tr = U.clamp(this.tr * (1 + Math.sign(e.deltaY) * 0.1), this.minR, this.maxR); this.idle = 0; }, { passive: false });
      this.update(0);
    }
    update(dt) {
      this.idle += dt;
      this.theta += this.vt; this.phi = U.clamp(this.phi + this.vp, this.minPhi, this.maxPhi);
      this.vt *= 0.9; this.vp *= 0.9;
      if (this.idle > 2.5 && !U.reduced) this.theta += this.auto * dt;
      this.r += (this.tr - this.r) * Math.min(1, dt * 8);
      const s = Math.sin(this.phi);
      this.cam.position.set(this.target.x + this.r * s * Math.sin(this.theta), this.target.y + this.r * Math.cos(this.phi), this.target.z + this.r * s * Math.cos(this.theta));
      this.cam.lookAt(this.target);
    }
  };

  /* مساعد لإنشاء مسرح Three.js قابل للإيقاف عند إخفاء القسم */
  ECO.makeStage = (canvas, { fov = 50, near = 0.1, far = 500, clear = 0x03090c, alpha = false } = {}) => {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha }); }
    catch (e) {
      const p = canvas.parentElement; p.insertAdjacentHTML("beforeend", `<div class="notice warn" style="position:absolute;inset:auto 12px 12px 12px;z-index:5">متصفحك لا يدعم WebGL، لذلك لا يمكن عرض المشهد ثلاثي الأبعاد.</div>`);
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (!alpha) renderer.setClearColor(clear, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, 1, near, far);
    const st = { renderer, scene, camera, running: false, raf: 0, last: 0, tick: null };
    st.resize = () => {
      const w = canvas.clientWidth || canvas.parentElement.clientWidth, h = canvas.clientHeight || canvas.parentElement.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    const loop = t => {
      if (!st.running) return;
      const dt = Math.min(0.05, (t - (st.last || t)) / 1000); st.last = t;
      st.tick && st.tick(dt, t / 1000);
      renderer.render(scene, camera);
      st.raf = requestAnimationFrame(loop);
    };
    st.start = () => { if (st.running) return; st.running = true; st.last = 0; st.resize(); st.raf = requestAnimationFrame(loop); };
    st.stop = () => { st.running = false; cancelAnimationFrame(st.raf); };
    if (window.ResizeObserver) new ResizeObserver(() => st.resize()).observe(canvas);
    else window.addEventListener("resize", st.resize);
    return st;
  };

  /* التنقل والموجّه في js/nav.js */
  ECO.views = {};

  /* ------------------------------------------------------------------
     أزرار وبطاقات ثلاثية الأبعاد: ميلان مع المؤشر + تموّج عند الضغط
  ------------------------------------------------------------------ */
  function init3DButtons() {
    const fine = window.matchMedia && matchMedia("(pointer: fine)").matches && !U.reduced;
    const SEL = ".btn, .tile3d, .reading, .station, .calc-card, .study-card";
    if (fine) {
      document.addEventListener("pointermove", e => {
        const el = e.target.closest && e.target.closest(SEL); if (!el) return;
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        const k = el.classList.contains("btn") ? 5 : 4;
        el.style.setProperty("--ry", (x * k).toFixed(2) + "deg"); el.style.setProperty("--rx", (-y * k).toFixed(2) + "deg");
        el.style.setProperty("--mx", ((x + 0.5) * 100).toFixed(1) + "%"); el.style.setProperty("--my", ((y + 0.5) * 100).toFixed(1) + "%");
      }, { passive: true });
      document.addEventListener("pointerout", e => {
        const el = e.target.closest && e.target.closest(SEL); if (!el || el.contains(e.relatedTarget)) return;
        el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg");
      }, { passive: true });
    }
    document.addEventListener("pointerdown", e => {
      const el = e.target.closest && e.target.closest(".btn, .nav-btn, .bottombar a, .bottombar button"); if (!el) return;
      const r = el.getBoundingClientRect(), rp = document.createElement("span");
      rp.className = "ripple"; rp.style.left = (e.clientX - r.left) + "px"; rp.style.top = (e.clientY - r.top) + "px";
      el.appendChild(rp); setTimeout(() => rp.remove(), 650);
    }, { passive: true });
  }

  /* الملف التعريفي (اسم المختبر والطالب والمشرف) قابل للتعديل من صفحة التقارير */
  ECO.profile = () => Object.assign({}, ECO.PROJECT, U.store.get("profile", {}));


  /* آخر قراءات الهواء: يقرأها المساعد والتقارير والتحقق الأرضي */
  ECO.bus.on("current", cur => { ECO._lastCurrent = cur; });

  /* المظهر الفاتح أو الداكن: ألوان الرسوم والمشاهد تُحسب مرة عند التحميل، لذلك نعيد فتح الصفحة نفسها */
  document.addEventListener("click", e => {
    if (!e.target.closest || !e.target.closest("#theme-btn, [data-theme-toggle]")) return;
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    U.store.set("theme", next); document.documentElement.dataset.theme = next;
    try { sessionStorage.setItem("ecobio:y", String(Math.round(window.scrollY))); } catch (x) { /* */ }
    location.reload();
  });

  /* حالة البيانات في الشريط العلوي */
  ECO.bus.on("mode", mode => {
    const d = U.$("#live-dot"); if (!d) return;
    d.classList.toggle("demo", mode === "offline");
    U.$("#live-text").textContent = mode === "offline" ? "غير متصل" : "بيانات حية";
    d.title = mode === "offline" ? "تعذّر الوصول لخوادم البيانات" : "متصل بخدمة Copernicus CAMS";
  });
  ECO.offlineNotice = () => ECO.state.mode === "offline"
    ? `<div class="notice warn" style="margin-bottom:16px"><span>تعذّر الاتصال بخدمة بيانات الأقمار الصناعية الآن، لذلك لا تُعرض أي أرقام (لا نعرض بيانات وهمية). تأكد من الإنترنت ثم اضغط «إعادة المحاولة».</span><button class="btn btn-sm" type="button" data-refresh-all>إعادة المحاولة</button></div>`
    : "";
  ECO.demoNotice = ECO.offlineNotice;
  /* زر «إعادة المحاولة» في رسائل انقطاع البيانات (بلا onclick داخلي حتى تعمل سياسة أمان المحتوى) */
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-refresh-all]") && ECO.data && ECO.data.refreshAll) ECO.data.refreshAll(); });

  ECO.initCore = () => { initSettings(); init3DButtons(); };
})();
