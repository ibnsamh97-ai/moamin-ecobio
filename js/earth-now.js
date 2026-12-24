/* =====================================================================
   EcoBio AI — «الأرض الآن»
   كرة أرضية تلبس كل يوم صور الأقمار الحقيقية من NASA GIBS: ألوان طبيعية،
   وغازات Sentinel-5P، والهباء، والغبار، وحرارة السطح، والمطر، والنبات، والليل.
   - اضغط أي نقطة: نقرأ قيمتها من لون بكسلها بعكس مقياس NASA الرسمي (gibs-maps.js).
   - سلسلة 30 يوماً فوق أي محطة على دجلة تُستخرج بالطريقة نفسها داخل المتصفح.
   - صور تكريت ودجلة بدقة 30 م (HLS: Sentinel-2 وLandsat) لكل يوم توجد فيه صورة.
   - الأحداث الطبيعية المفتوحة من NASA EONET، ومواقع الأقمار بنموذج SGP4.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, L = ECO.live, K = ECO.earth, T = window.THREE, view = document.getElementById("view-earth");
  if (!view) return;
  const { ico, esc } = L, $ = s => view.querySelector(s), D2R = Math.PI / 180, reduced = U.reduced;
  const TC = "VIIRS_NOAA20_CorrectedReflectance_TrueColor";
  const LAYERS = [
    { id: "true", icon: "i-camera", name: "كما تراها العين", sat: "VIIRS على NOAA-20", layer: TC, lag: 1, base: true, note: "الأبيض غيوم، والأصفر الباهت فوق العراق غبار، والخطوط السوداء فراغ بين مدارين." },
    { id: "no2", icon: "i-flame", name: "غاز NO₂", sat: "TROPOMI على Sentinel-5P", layer: "TROPOMI_L2_Nitrogen_Dioxide_Tropospheric_Column", lag: 1, map: "no2", unit: "×10¹⁵ جزيء/سم²", max: 20, dg: 1, note: "ناتج الاحتراق: السيارات ومحطات الكهرباء والمصافي وشعلات الغاز. كلما احمرّ زاد." },
    { id: "so2", icon: "i-warn", name: "غاز SO₂", sat: "TROPOMI على Sentinel-5P", layer: "TROPOMI_L2_Sulfur_Dioxide_Total_Vertical_Column", lag: 1, map: "so2", unit: "وحدة دوبسون", max: 32, dg: 1, note: "من البراكين وحرق الوقود الكبريتي. المقياس يبدأ من 2، وما دونه ضجيج قياس." },
    { id: "ai", icon: "i-wind", name: "الغبار والدخان", sat: "OMPS على NOAA-20", layer: "OMPS_NOAA20_NadirMapper_AerosolIndex_380", lag: 1, map: "ai", unit: "", max: 5, dg: 1, note: "مؤشر الهباء الماص للأشعة. فوق 1 يعني غباراً أو دخاناً مرتفعاً، حتى فوق الغيوم." },
    { id: "aod", icon: "i-layers", name: "كثافة العوالق AOD", sat: "MODIS على Aqua وTerra", layer: "MODIS_Combined_Value_Added_AOD", lag: 2, map: "aod", unit: "", max: 2, dg: 2, note: "كم يحجب الهباء من ضوء الشمس. 0.1 هواء صافٍ، وفوق 1 لا ترى الأفق." },
    { id: "lst", icon: "i-thermo", name: "حرارة سطح الأرض", sat: "VIIRS على NOAA-20", layer: "VIIRS_NOAA20_Land_Surface_Temp_Day", lag: 1, map: "lst", unit: "°م", min: -10, max: 60, dg: 0, note: "حرارة التراب والأسفلت نهاراً، وهي أعلى من حرارة الهواء. الفراغات غيوم." },
    { id: "rain", icon: "i-drop", name: "المطر", sat: "كوكبة GPM (IMERG)", layer: "IMERG_Precipitation_Rate", lag: 2, map: "rain", unit: "مم/ساعة", max: 50, dg: 1, log: true, note: "شدة الهطول المقدّرة من عدة أقمار. الأزرق والبنفسجي ثلج." },
    { id: "ndvi", icon: "i-leaf", name: "الغطاء النباتي", sat: "VIIRS على NOAA-20", layer: "VIIRS_NOAA20_NDVI_8Day", lag: 3, map: "ndvi", unit: "", max: 1, dg: 2, note: "مؤشر NDVI لثمانية أيام متحركة. تحت 0.1 تربة جرداء، وفوق 0.4 زرع كثيف." },
    { id: "sm", icon: "i-plant", name: "رطوبة التربة", sat: "SMAP مع نموذج NASA", layer: "SMAP_L4_Analyzed_Surface_Soil_Moisture", lag: 5, map: "sm", unit: "% حجماً", max: 60, dg: 0, note: "رطوبة أعلى 5 سم من التربة. نموذج يستوعب قياسات القمر SMAP." },
    { id: "fire", icon: "i-flame", name: "الحرائق والشعلات", sat: "VIIRS على NOAA-20", layer: "VIIRS_NOAA20_Thermal_Anomalies_375m_All", lag: 1, note: "كل نقطة مصدر حرارة رصده القمر. نقاط شمال العراق وجنوبه الثابتة شعلات غاز. قرّب لتراها." },
    { id: "night", icon: "i-moon", name: "الأرض ليلاً", sat: "VIIRS على NOAA-20", layer: "VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance", lag: 1, note: "ضوء الليل كما قاسه القمر: المدن وشعلات الغاز، والقمر البدر ينير الغيوم." }
  ];
  const GO = [["world", "العالم", 22, 40, 3.9], ["me", "الشرق الأوسط", 29, 45, 2.05], ["iq", "العراق", 33.2, 43.9, 1.32], ["sd", "صلاح الدين", 34.55, 43.7, 1.095]];
  const CAT = { wildfires: ["حرائق", "#ff8a4c"], severeStorms: ["عواصف", "#86a9ff"], volcanoes: ["براكين", "#ff5d6c"], seaLakeIce: ["جليد بحري", "#d6f0ff"], dustHaze: ["غبار", "#ecbb55"], floods: ["فيضانات", "#5fd0e6"], drought: ["جفاف", "#d9a066"], landslides: ["انزلاقات", "#c8a37a"], earthquakes: ["زلازل", "#dc9ccf"], snow: ["ثلوج", "#ffffff"], tempExtremes: ["حرارة متطرفة", "#ff7a59"], waterColor: ["لون ماء غير معتاد", "#5bd3a1"], manmade: ["من صنع الإنسان", "#b9c5e2"] };
  const HP = [["تكريت", 34.61, 43.70], ["بيجي", 34.96, 43.47], ["سامراء", 34.22, 43.84], ["بحيرة الثرثار", 34.0, 43.28], ["بلد والدجيل", 33.95, 44.15], ["سد العظيم", 34.57, 44.52]];
  const S = { layer: LAYERS[0], n: 1, lat: 34.6071, lon: 43.6782, name: "تكريت", play: 0, sats: true, events: false, hp: 0 };

  /* ---------- قراءة القيمة من اللون ---------- */
  const DEC = {};
  const dec = id => DEC[id] || (DEC[id] = (() => { const m = ECO.GIBS_MAPS[id], n = m.v.length, rgb = []; const ex = new Map(); for (let i = 0; i < n; i++) { const h = parseInt(m.c.substr(i * 6, 6), 16); rgb.push([h >> 16, h >> 8 & 255, h & 255]); if (!ex.has(h)) ex.set(h, m.v[i]); } return { rgb, v: m.v, ex }; })());
  function decode(d, r, g, b) { const h = (r << 16) | (g << 8) | b, e = d.ex.get(h); if (e !== undefined) return e; let bi = -1, bd = 90; d.rgb.forEach((c, i) => { const x = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (x < bd) { bd = x; bi = i; } }); return bi < 0 ? null : d.v[bi]; }
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true }), memo = new Map();
  /* متوسط مربع ضلعه نحو 20 كم حول النقطة، ويلزم أن يكون ربع بكسلاته صالحاً */
  async function sample(L0, date, lat, lon) {
    const key = [L0.id, date, lat.toFixed(2), lon.toFixed(2)].join(); if (memo.has(key)) return memo.get(key);
    const p = (async () => {
      const px = 0.017578125, w = Math.floor((lon - 0.1055 + 180) / px) * px - 180, s = Math.floor((lat - 0.1055 + 90) / px) * px - 90, N = 12;
      const im = await K.image(K.gibs(L0.layer, date, { bbox: [w, s, w + N * px, s + N * px].map(v => +v.toFixed(9)), w: N, h: N, png: true }), 25000);
      cv.width = cv.height = N; cx.clearRect(0, 0, N, N); cx.drawImage(im, 0, 0); const a = cx.getImageData(0, 0, N, N).data, d = dec(L0.map), v = [];
      for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200) { const x = decode(d, a[i], a[i + 1], a[i + 2]); if (x != null) v.push(x); }
      return v.length >= N * N / 4 ? { v: U.mean(v), n: v.length / (N * N) } : { v: null, n: v.length / (N * N) };
    })();
    p.catch(() => memo.delete(key)); memo.set(key, p); return p;
  }
  const pool = async (jobs, k, fn) => { let i = 0; const run = async () => { while (i < jobs.length) { const j = i++; await fn(jobs[j], j); } }; await Promise.all(Array.from({ length: k }, run)); };
  const num = (v, l) => v == null ? "—" : U.fmt(v, l.dg);

  /* ---------- المشهد ---------- */
  let G = null, dead = false;
  const cam = { lat: 26, lon: 44, r: 3.9, tLat: 26, tLon: 44, tR: 3.9 };
  function init3d() {
    const canvas = $("#en-canvas");
    try { G = { R: new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }) }; } catch (e) { dead = true; $("#en-stage").classList.add("no-gl"); $("#en-msg").textContent = "متصفحك لا يدعم العرض ثلاثي الأبعاد. القراءات والصور أسفل الصفحة تعمل."; return; }
    G.scene = new T.Scene(); G.scene.background = new T.Color("#050b1c"); G.cam = new T.PerspectiveCamera(34, 1, 0.01, 60);
    G.E = K.make(1); G.E.u.amb.value = 0.5; G.scene.add(G.E.group, K.stars(K.small() ? 400 : 900, 30));
    G.scene.add(G.riv = K.line(new T.CatmullRomCurve3(ECO.TIGRIS.map(p => K.ll2v(p[0], p[1], 1.0014))).getPoints(220), "#a9c8ff", 0.9));
    G.pin = new T.Mesh(new T.RingGeometry(0.72, 1, 32), new T.MeshBasicMaterial({ color: "#ecbb55", side: T.DoubleSide, transparent: true, depthTest: false })); G.scene.add(G.pin); setPin();
    G.sg = new T.Group(); G.eg = new T.Group(); G.eg.visible = false; G.scene.add(G.sg, G.eg);
    const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; G.R.setPixelRatio(Math.min(devicePixelRatio || 1, K.small() ? 1.6 : 1.8)); G.R.setSize(w, h, false); G.w = w; G.h = h; G.cam.aspect = w / h; const sm = w < 900; G.cam.setViewOffset(w, h, sm ? 0 : w * 0.075, sm ? 0 : h * 0.03, w, h); G.cam.updateProjectionMatrix(); };
    size(); if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else addEventListener("resize", size);
    controls(canvas); satellites();
  }
  const setPin = () => { if (!G || dead) return; const v = K.ll2v(S.lat, S.lon, 1.0022); G.pin.position.copy(v); G.pin.lookAt(v.clone().multiplyScalar(2)); };
  async function satellites() {
    try {
      const list = await K.sats(), now = Date.now(); G.sats = list.map(s => { const m = new T.Mesh(new T.SphereGeometry(0.008, 12, 8), new T.MeshBasicMaterial({ color: "#ffd67a" })), o = K.orbit(s, 1, now), l = o.length > 9 ? K.line(o, "#8fb0ff", 0.22) : null; G.sg.add(m); if (l) G.sg.add(l); const e = document.createElement("span"); e.className = "ds-tag is-sat"; e.textContent = s.name; $("#en-labels").appendChild(e); return { s, m, e }; });
    } catch (e) { G.sats = []; }
  }
  function controls(c) {
    const P = new Map(); let moved = 0, pinch = 0;
    c.addEventListener("pointerdown", e => { P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; try { c.setPointerCapture(e.pointerId); } catch (x) { /* */ } G.user = performance.now(); });
    c.addEventListener("pointermove", e => {
      const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); G.user = performance.now();
      if (P.size > 1) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; }
      const k = (cam.tR - 1) * 0.105 + 0.0015; cam.tLon -= dx * k / Math.max(0.3, Math.cos(cam.tLat * D2R)); cam.tLat = U.clamp(cam.tLat + dy * k, -84, 84);
    });
    const up = e => { const one = P.size === 1; P.delete(e.pointerId); if (P.size < 2) pinch = 0; if (e.type === "pointerup" && one && moved < 7) pick(e); settle(); };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    // العجلة تقرّب فقط مع Ctrl أو بعد الضغط على المشهد، حتى لا تحبس تمرير الصفحة
    c.addEventListener("wheel", e => { if (!e.ctrlKey && document.activeElement !== c) return; e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0011)); settle(); }, { passive: false });
    c.addEventListener("keydown", e => { const s = (cam.tR - 1) * 9 + 0.4, m = { ArrowLeft: [0, -s], ArrowRight: [0, s], ArrowUp: [s, 0], ArrowDown: [-s, 0] }[e.key]; if (m) { e.preventDefault(); cam.tLat = U.clamp(cam.tLat + m[0], -84, 84); cam.tLon += m[1]; settle(); } else if (e.key === "+" || e.key === "=") { zoom(0.8); settle(); } else if (e.key === "-") { zoom(1.25); settle(); } });
  }
  const zoom = f => { cam.tR = 1 + U.clamp((cam.tR - 1) * f, 0.045, 3.4); };
  const fly = (lat, lon, r) => { let d = ((lon - cam.tLon + 540) % 360 + 360) % 360 - 180; cam.tLat = lat; cam.tLon += d; cam.tR = K.small() && r > 3 ? r * 1.35 : r; settle(1200); };
  function pick(e) {
    const r = e.target.getBoundingClientRect(), m = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), rc = new T.Raycaster(); rc.setFromCamera(m, G.cam);
    if (G.eg.visible) { const h = rc.intersectObjects(G.eg.children)[0]; if (h && h.distance < G.cam.position.length()) { showEvent(h.object.userData); return; } }
    const h = rc.intersectObject(G.E.ball)[0]; if (!h) return; const p = h.point.normalize(); S.lat = Math.asin(p.y) / D2R; S.lon = Math.atan2(p.x, p.z) / D2R; S.name = null; setPin(); reading();
  }

  /* رقعة أدق للمنطقة الظاهرة حين نقترب */
  let settleT = 0, ptok = 0;
  function settle(ms = 450) { clearTimeout(settleT); settleT = setTimeout(patch, ms); }
  async function patch() {
    if (!G || dead) return; const tok = ++ptok, l = S.layer, date = K.day(S.n);
    if (cam.tR > 2.3) { fade(); return; }
    const hh = U.clamp((cam.tR - 1) * 34, 1.1, 26), ww = hh * 1.5 / Math.cos(cam.tLat * D2R), bb = [cam.tLon - ww, U.clamp(cam.tLat - hh, -89, 89), cam.tLon + ww, U.clamp(cam.tLat + hh, -89, 89)].map(v => +v.toFixed(3));
    if (bb[0] < -180 || bb[2] > 180) { fade(); return; }
    const W = K.small() ? 1100 : 1600, H = Math.round(W * (bb[3] - bb[1]) / (bb[2] - bb[0])), jobs = [K.texture(K.gibs(TC, l.base ? date : K.day(Math.max(1, S.n)), { bbox: bb, w: W, h: H }), 40000)];
    if (!l.base) jobs.push(K.texture(K.gibs(l.layer, date, { bbox: bb, w: W, h: H, png: true }), 40000));
    try {
      const tx = await Promise.all(jobs); if (tok !== ptok) return; const grp = new T.Group();
      tx.forEach((t, i) => { const m = K.patch(t, bb, 1.0006 + i * 0.0003); if (i) { m.material.uniforms.gain.value = 1; m.material.uniforms.cut.value = 0; m.renderOrder = 2; } else { m.renderOrder = 1; if (!l.base) m.material.uniforms.gain.value = 0.62; } grp.add(m); });
      fade(); G.patch = grp; G.scene.add(grp);
    } catch (e) { /* تبقى صورة العالم */ }
  }
  function fade() { if (G.patch) { const o = G.patch; G.old = (G.old || []).concat(o); G.patch = null; } }

  function frame(now) {
    if (!S.on || document.hidden || !G || dead) { if (G) G.raf = 0; return; } G.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (G.last || now)) / 1000); G.last = now; const k = reduced ? 1 : Math.min(1, dt * 3.4);
    if (!reduced && cam.tR > 3 && !(now - (G.user || -1e9) < 9000)) cam.tLon += dt * 1.1;
    cam.lat += (cam.tLat - cam.lat) * k; cam.lon += (cam.tLon - cam.lon) * k; cam.r = 1 + (cam.r - 1) * Math.pow((cam.tR - 1) / (cam.r - 1), k);
    const tilt = U.clamp((2.2 - cam.r) * 26, 0, 24), look = K.ll2v(cam.lat, cam.lon, 1), pos = K.ll2v(U.clamp(cam.lat - tilt * Math.min(1, cam.r - 1), -88, 88), cam.lon, cam.r); G.cam.position.copy(pos); G.cam.up.set(0, 1, 0); G.cam.lookAt(look.multiplyScalar(cam.r > 2.2 ? 0 : 1 - (cam.r - 1) / 1.2));
    G.E.tick(dt); if (!(G.sec = (G.sec || 0) + dt) || G.sec > 30) { G.sec = 0; G.E.setSun(new Date()); }
    G.pin.scale.setScalar((cam.r - 1) * 0.013 * (1 + (reduced ? 0 : Math.sin(now * 0.004) * 0.12)) + 0.0004);
    if (G.patch) G.patch.children.forEach(m => { m.material.uniforms.k.value = Math.min(1, m.material.uniforms.k.value + dt * 2.2); });
    if (G.old) { G.old = G.old.filter(g => { let a = 0; g.children.forEach(m => { const v = m.material.uniforms.k.value = Math.max(0, m.material.uniforms.k.value - dt * 1.6); a = Math.max(a, v); }); if (!a) { G.scene.remove(g); g.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); } return a > 0; }); }
    G.sg.visible = S.sats; const t = new Date(), v = new T.Vector3();
    (G.sats || []).forEach(o => { let hid = !S.sats; if (S.sats) { const g = K.geo(o.s.rec, t); if (g) { o.m.position.copy(K.ll2v(g.lat, g.lon, 1 + g.h / K.RE)); o.m.scale.setScalar(U.clamp((cam.r - 1) / 2.6, 0.25, 1)); v.copy(o.m.position).project(G.cam); const d = o.m.position.clone().sub(G.cam.position), l = d.length(), b = G.cam.position.dot(d.divideScalar(l)), q = b * b - (G.cam.position.lengthSq() - 1); hid = v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || (q > 0 && -b - Math.sqrt(q) < l && -b - Math.sqrt(q) > 0); if (!hid) o.e.style.transform = `translate(${((v.x + 1) / 2 * G.w).toFixed(1)}px, ${((1 - v.y) / 2 * G.h).toFixed(1)}px)`; } } o.e.style.opacity = hid ? 0 : 1; });
    if (G.eg.visible) { const s = U.clamp((cam.r - 1) * 0.0055, 0.0009, 0.016); G.eg.children.forEach(m => m.scale.setScalar(s)); }
    G.R.render(G.scene, G.cam);
  }

  /* ---------- الطبقة واليوم ---------- */
  let ltok = 0;
  async function show(quiet) {
    const l = S.layer, date = K.day(S.n), tok = ++ltok, msg = $("#en-msg"); $("#en-date").textContent = L.dayY(date); $("#en-day").value = 32 - S.n;
    if (G && !dead) {
      if (!quiet) msg.textContent = "جارٍ تحميل صورة القمر من NASA…"; const s = K.small(), W = s ? 1536 : 2048;
      try {
        if (l.base) { await G.E.goLive(date, l.layer); if (tok !== ltok) return; G.E.overTo = 0; G.E.u.amb.value = 0.5; }
        else { const t = await K.texture(K.gibs(l.layer, date, { w: W, h: W / 2, png: true }), 45000); if (tok !== ltok) return; G.E.u.over.value = t; G.E.u.dim.value = l.id === "night" ? 0.05 : 0.6; G.E.overTo = 1; G.E.u.amb.value = 0.72; }
        msg.textContent = "";
      } catch (e) { if (tok !== ltok) return; msg.textContent = "تعذّر تحميل هذه الصورة من NASA الآن. جرّب يوماً آخر أو تحقّق من الاتصال."; if (!l.base) G.E.overTo = 0; }
      patch();
    }
    return tok === ltok;
  }
  function legend() {
    const l = S.layer, box = $("#en-legend"); $("#en-name").textContent = l.name; $("#en-sat").textContent = l.sat; $("#en-note").textContent = l.note;
    if (!l.map) { box.hidden = true; return; } box.hidden = false;
    const d = dec(l.map), lo = l.min != null ? l.min : l.map === "so2" ? 2 : 0, hi = l.max, at = x => { let b = 0, bd = 1e9; d.v.forEach((v, i) => { const e = Math.abs(v - x); if (e < bd) { bd = e; b = i; } }); return d.rgb[b]; };
    const f = t => l.log ? 0.1 * Math.pow(hi / 0.1, t) : lo + (hi - lo) * t, stops = Array.from({ length: 25 }, (_, i) => `rgb(${at(f(i / 24)).join(" ")}) ${(i / 24 * 100).toFixed(1)}%`);
    box.innerHTML = `<i style="background:linear-gradient(90deg, ${stops.join(",")})"></i><span>${[0, .5, 1].map(t => `<b>${U.fmt(f(t), hi <= 5 || (l.log && t < .9) ? 1 : 0)}${t === 1 && l.id !== "ndvi" ? "+" : ""}</b>`).join("")}</span>`;
  }
  let rtok = 0;
  async function reading() {
    const box = $("#en-read"), l = S.layer, tok = ++rtok, where = S.name ? esc(S.name) : `<bdi dir="ltr">${U.fmt(Math.abs(S.lat), 1)}°${S.lat < 0 ? "S" : "N"} ${U.fmt(Math.abs(S.lon), 1)}°${S.lon < 0 ? "W" : "E"}</bdi>`;
    if (!l.map) { box.innerHTML = `<span>${where}</span><small>هذه الطبقة صورة، ولا تُقرأ منها قيمة. اختر غازاً أو حرارة لتقرأ رقم أي نقطة.</small>`; return; }
    box.innerHTML = `<span>${where}</span><b>…</b>`; let r = null, off = false; try { r = await sample(l, K.day(S.n), S.lat, S.lon); } catch (e) { off = true; } if (tok !== rtok) return;
    box.innerHTML = `<span>${where}</span>${r && r.v != null ? `<b><bdi dir="ltr">${num(r.v, l)}</bdi></b><small>${l.unit || "بلا وحدة"}، متوسط مربع 20 كم</small>` : `<b class="na">لا قراءة</b><small>${off ? "تعذّر الاتصال بـ NASA الآن." : l.id === "rain" ? "لم يُرصد مطر فوق 0.1 مم/ساعة." : l.id === "so2" ? "أقل من 2 وحدة دوبسون، أو لا قياس." : "غيوم أو فراغ بين مدارين في هذا اليوم."}</small>`}`;
  }
  function pickLayer(id) {
    S.layer = LAYERS.find(l => l.id === id) || LAYERS[0]; S.n = Math.max(S.n, S.layer.lag); if (S.n === 1 && S.layer.lag > 1) S.n = S.layer.lag;
    view.querySelectorAll("[data-layer]").forEach(b => { const on = b.dataset.layer === S.layer.id; b.setAttribute("aria-pressed", on); if (on && K.small()) b.scrollIntoView({ inline: "center", block: "nearest" }); });
    legend(); show(); reading(); if (S.seen) series();
  }
  async function play() {
    const b = $("#en-play"), set = on => { S.play = on; b.innerHTML = ico(on ? "i-pause" : "i-play"); b.setAttribute("aria-label", on ? "إيقاف" : "تشغيل الأيام"); };
    if (S.play) { set(0); return; } set(1); if (S.n <= S.layer.lag) S.n = 14;
    while (S.play && S.on && S.n > S.layer.lag) { S.n--; for (let i = 1; i < 3; i++) if (S.n - i >= S.layer.lag) K.image(K.gibs(S.layer.layer, K.day(S.n - i), S.layer.base ? { w: K.small() ? 1536 : 2560, h: K.small() ? 768 : 1280 } : { w: K.small() ? 1536 : 2048, h: K.small() ? 768 : 1024, png: true }), 45000).catch(() => { }); await show(); reading(); await new Promise(r => setTimeout(r, 900)); }
    set(0);
  }

  /* ---------- الأحداث الطبيعية ---------- */
  let EV = null;
  async function events() {
    const box = $("#en-events"); if (EV) return EV;
    try {
      const r = await fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=45&limit=400"); if (!r.ok) throw 0; const j = await r.json();
      EV = j.events.filter(e => !/^Prescribed Fire/i.test(e.title)).map(e => { const g = e.geometry[e.geometry.length - 1], c = g.type === "Point" ? g.coordinates : g.coordinates[0][0], k = e.categories[0].id; return { t: e.title, k, date: g.date, lon: c[0], lat: c[1], url: (e.sources[0] || {}).url || e.link, m: g.magnitudeValue, mu: g.magnitudeUnit, km: K.dist(33.3, 43.8, c[1], c[0]) }; });
    } catch (e) { box.innerHTML = `<p class="faint">تعذّر الاتصال بخدمة الأحداث الطبيعية في NASA الآن.</p>`; return null; }
    const by = {}; EV.forEach(e => { by[e.k] = (by[e.k] || 0) + 1; }); const near = [...EV].sort((a, b) => a.km - b.km).slice(0, 6);
    const pic = [...EV].filter(e => e.k !== "wildfires").sort((a, b) => a.date < b.date ? 1 : -1).filter(e => !near.includes(e)).slice(0, 6);
    const item = (e, i) => `<li><button type="button" data-ev="${EV.indexOf(e)}"><i style="background:${(CAT[e.k] || ["", "#fff"])[1]}"></i><span><b dir="ltr">${esc(e.t)}</b><small>${(CAT[e.k] || [e.k])[0]}، ${L.day(e.date.slice(0, 10))}، على بعد ${U.fmt(e.km, 0)} كم من العراق</small></span></button></li>`;
    box.innerHTML = `<p class="en-cats">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span><i style="background:${(CAT[k] || ["", "#fff"])[1]}"></i><b>${n}</b> ${(CAT[k] || [k])[0]}</span>`).join("")}</p><div class="en-evs"><div><h3>أقربها إلى العراق</h3><ul>${near.map(item).join("")}</ul></div>${pic.length ? `<div><h3>أحدثها في العالم</h3><ul>${pic.map(item).join("")}</ul></div>` : ""}</div>`;
    if (G && !dead) { const geo = new T.OctahedronGeometry(1, 0); EV.forEach(e => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: (CAT[e.k] || ["", "#ffffff"])[1] })); m.position.copy(K.ll2v(e.lat, e.lon, 1.004)); m.userData = e; G.eg.add(m); }); }
    return EV;
  }
  function showEvent(e) { S.events = true; tog(); fly(e.lat, e.lon, 1.7); const b = $("#en-ev"); b.hidden = false; b.innerHTML = `<b dir="ltr">${esc(e.t)}</b><small>${(CAT[e.k] || [e.k])[0]}، ${L.dayY(e.date.slice(0, 10))}${U.isNum(e.m) ? `، <bdi dir="ltr">${U.fmt(e.m, 0)} ${esc(e.mu || "")}</bdi>` : ""}</small>${/^https:/.test(e.url) ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">المصدر${ico("i-ext")}</a>` : ""}<button type="button" aria-label="إغلاق" data-evx>${ico("i-close")}</button>`; }
  const tog = () => { view.querySelectorAll("[data-tog]").forEach(b => b.setAttribute("aria-pressed", !!S[b.dataset.tog])); if (G && !dead) G.eg.visible = S.events; };

  /* ---------- سلسلة 30 يوماً ---------- */
  let chart = null, stok = 0;
  async function series() {
    const l0 = S.layer.map && S.layer.id !== "rain" ? S.layer : LAYERS[1], tok = ++stok, st = ECO.STATIONS.find(s => s.id === ($("#en-st").value || "tikrit")), N = 30, info = $("#en-series-t"), out = Array(N).fill(null); let done = 0, bad = 0;
    $("#en-series-h").textContent = `${l0.name} فوق ${st.name}: آخر 30 يوماً`; info.textContent = "تُقرأ القيم الآن من صور الأقمار، صورة لكل يوم…";
    const lab = Array.from({ length: N }, (_, i) => K.day(l0.lag + N - 1 - i));
    if (chart) chart.destroy(); chart = new Chart($("#en-chart"), { type: "line", data: { labels: lab.map(L.day), datasets: [{ data: out, borderColor: ECO.COL.river, backgroundColor: ECO.COL.river, borderWidth: 2, pointRadius: 3.5, pointStyle: "rect", spanGaps: true, tension: 0 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${U.fmt(c.parsed.y, l0.dg + 1)} ${l0.unit}` } } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } }, y: { title: { display: true, text: `${l0.name}${l0.unit ? ` (${l0.unit})` : ""}` }, beginAtZero: !["lst"].includes(l0.id) } } } });
    await pool(lab.map((d, i) => i).reverse(), 5, async i => { if (tok !== stok) return; try { const r = await sample(l0, lab[i], st.lat, st.lon); out[i] = r.v; } catch (e) { bad++; } done++; if (tok === stok && done % 5 === 0) chart.update("none"); });
    if (tok !== stok) return; chart.update("none"); const ok = out.filter(U.isNum), csv = $("#en-csv"); S.csv = [["date", l0.layer, "unit"], ...lab.map((d, i) => [d, out[i], l0.unit])]; csv.hidden = !ok.length;
    info.innerHTML = bad === N ? "تعذّر الاتصال بـ NASA GIBS الآن، فلا نعرض أرقاماً." : ok.length < 3 ? `قرأت الأقمار ${ok.length} من ${N} يوماً فقط، والباقي غيوم أو فراغات.` : `قراءات صالحة في <b>${ok.length}</b> يوماً من ${N}. الوسيط <b><bdi dir="ltr">${U.fmt(U.median ? U.median(ok) : ok.slice().sort((a, b) => a - b)[ok.length >> 1], l0.dg)}</bdi></b> ${l0.unit}، والأعلى <b><bdi dir="ltr">${U.fmt(Math.max(...ok), l0.dg)}</bdi></b> يوم ${L.day(lab[out.indexOf(Math.max(...ok))])}.`;
  }

  /* ---------- دقة 30 متراً ---------- */
  const HL = [["HLS_S30_Nadir_BRDF_Adjusted_Reflectance", "Sentinel-2"], ["HLS_L30_Nadir_BRDF_Adjusted_Reflectance", "Landsat"]], hbb = p => [p[2] - 0.25, p[1] - 0.18, p[2] + 0.25, p[1] + 0.18].map(v => +v.toFixed(3));
  let htok = 0, H = [];
  async function hls() {
    const p = HP[S.hp], bb = hbb(p), tok = ++htok, strip = $("#hl-strip"), big = $("#hl-pic"), st = $("#hl-msg"); H = []; strip.innerHTML = ""; big.removeAttribute("src"); $("#hl-water").removeAttribute("src"); st.textContent = `نبحث عن أيام صوّرت فيها الأقمار ${p[0]}…`;
    const jobs = []; for (let n = 3; n <= 45; n++) HL.forEach((h, k) => jobs.push([n, k])); let bad = 0;
    await pool(jobs, 8, async ([n, k]) => {
      if (tok !== htok || H.length >= 12) return; let im; const url = K.gibs(HL[k][0], K.day(n), { bbox: bb, w: 116, h: 100, png: true });
      try { im = await K.image(url, 25000); } catch (e) { bad++; return; } if (tok !== htok) return;
      cv.width = 116; cv.height = 100; cx.clearRect(0, 0, 116, 100); cx.drawImage(im, 0, 0); const a = cx.getImageData(0, 0, 116, 100).data; let ok = 0, wh = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200 && a[i] + a[i + 1] + a[i + 2] > 12) { ok++; if (Math.min(a[i], a[i + 1], a[i + 2]) > 205) wh++; }
      if (ok < 11600 * 0.7) return; H.push({ n, k, url, cloud: wh / ok }); H.sort((x, y) => x.n - y.n);
      strip.innerHTML = H.map((h, i) => `<button type="button" data-h="${h.n}-${h.k}"><img src="${esc(h.url)}" alt="" width="116" height="100"><b>${L.day(K.day(h.n))}</b><small>${HL[h.k][1]}</small></button>`).join("");
      if (H.length === 1) hbig(H[0]);
    });
    if (tok !== htok) return; if (!H.length) { st.textContent = bad > 20 ? "تعذّر الاتصال بـ NASA GIBS الآن." : `لا صورة كاملة لـ${p[0]} في آخر 45 يوماً.`; return; }
    const best = H.filter(h => h.cloud < 0.12)[0] || H[0]; if (!S.hPick) hbig(best);
  }
  function hbig(h) {
    S.h = h; const p = HP[S.hp], bb = hbb(p), im = $("#hl-pic"), w = $("#hl-water"), url = K.gibs(HL[h.k][0], K.day(h.n), { bbox: bb, w: 1400, h: 1224 }); view.querySelectorAll("[data-h]").forEach(b => b.setAttribute("aria-pressed", b.dataset.h === `${h.n}-${h.k}`));
    $("#hl-msg").textContent = "جارٍ تحميل الصورة بدقتها الكاملة…"; im.onload = () => { $("#hl-msg").textContent = `${p[0]}، ${L.dayY(K.day(h.n))}، القمر ${HL[h.k][1]}، بدقة 30 متراً`; }; im.onerror = () => { $("#hl-msg").textContent = "تعذّر تحميل هذه الصورة."; }; im.alt = `صورة فضائية لـ${p[0]} يوم ${L.dayY(K.day(h.n))}`; im.src = url;
    w.src = K.gibs("OPERA_L3_Dynamic_Surface_Water_Extent-HLS", K.day(h.n), { bbox: bb, w: 1400, h: 1224, png: true });
  }

  /* ---------- الواجهة ---------- */
  function build() {
    $("#en-root").innerHTML = `
      <div class="en-stage on-dark" id="en-stage">
        <canvas id="en-canvas" tabindex="0" aria-label="كرة أرضية تفاعلية. اسحب للتدوير، واضغط نقطة لقراءة قيمتها، والأسهم للتحريك وزرا زائد وناقص للتقريب"></canvas><div class="ds-labels" id="en-labels" aria-hidden="true"></div>
        <div class="en-layers" role="group" aria-label="الطبقات">${LAYERS.map(l => `<button type="button" data-layer="${l.id}" aria-pressed="${l === S.layer}"><i></i>${l.name}</button>`).join("")}</div>
        <div class="en-info"><h3 id="en-name"></h3><p class="en-sat" id="en-sat"></p><div class="en-read" id="en-read" aria-live="polite"></div><div class="en-legend" id="en-legend"></div><p class="en-note" id="en-note"></p></div>
        <div class="en-ev" id="en-ev" hidden></div>
        <div class="en-bar">
          <div class="en-go" role="group" aria-label="انتقل إلى">${GO.map(g => `<button type="button" data-go="${g[0]}">${g[1]}</button>`).join("")}<button type="button" data-z="0.7" aria-label="تقريب">+</button><button type="button" data-z="1.4" aria-label="إبعاد">−</button><button type="button" data-tog="sats" aria-pressed="true">${ico("i-orbit")}الأقمار</button><button type="button" data-tog="events" aria-pressed="false">${ico("i-flame")}الأحداث</button></div>
          <div class="en-time"><button type="button" class="en-pl" id="en-play" aria-label="تشغيل الأيام">${ico("i-play")}</button><b id="en-date"></b><input type="range" id="en-day" min="1" max="31" step="1" aria-label="اليوم"><span id="en-msg" role="status"></span></div>
        </div>
      </div>
      <div class="wrap en-below">
        <section class="en-sec"><header><h2 id="en-series-h">آخر 30 يوماً</h2><label class="en-pick">المكان<select class="input" id="en-st">${ECO.STATIONS.map(s => `<option value="${s.id}">${s.name}</option>`).join("")}</select></label></header>
          <p id="en-series-t" class="en-p"></p><div class="en-chart"><canvas id="en-chart" aria-label="رسم القيم اليومية"></canvas></div>
          <p class="en-src">كل قيمة متوسط مربع ضلعه نحو 20 كم، قُرئت من لون بكسلات صورة NASA GIBS بعكس مقياسها الرسمي، فدقتها بقدر درجة اللون. للأرقام المرجعية استعمل ملفات المنتج الأصلية. <button type="button" class="link-btn" id="en-csv" hidden>نزّل الجدول CSV</button></p></section>
        <section class="en-sec" id="en-hls"><header><h2>دجلة بدقة 30 متراً، صورة بعد صورة</h2><div class="en-hp" role="group" aria-label="المكان">${HP.map((p, i) => `<button type="button" data-hp="${i}" aria-pressed="${!i}">${p[0]}</button>`).join("")}</div></header>
          <div class="hl-view"><img id="hl-pic" alt=""><img id="hl-water" alt="" class="off" aria-hidden="true"></div><div class="hl-cap"><p id="hl-msg" role="status"></p><button type="button" class="btn btn-sm" id="hl-w" aria-pressed="false">${ico("i-drop")}أظهر الماء الذي رصده القمر</button></div><div class="hl-strip" id="hl-strip"></div>
          <p class="en-src">مشروع HLS من NASA يوحّد صور Sentinel-2 وLandsat 8 و9. طبقة الماء من منتج OPERA DSWx: الأزرق ماء مفتوح، والأفتح ماء جزئي.</p></section>
        <section class="en-sec"><header><h2>أحداث طبيعية مفتوحة الآن</h2></header><div id="en-events"><p class="en-p">جارٍ جلب القائمة من NASA EONET…</p></div></section>
      </div>`;
    view.addEventListener("click", e => {
      const q = s => e.target.closest(s); let b;
      if ((b = q("[data-layer]"))) pickLayer(b.dataset.layer);
      else if ((b = q("[data-go]"))) { const g = GO.find(x => x[0] === b.dataset.go); fly(g[2], g[3], g[4]); if (G) G.user = performance.now(); }
      else if ((b = q("[data-z]"))) { zoom(+b.dataset.z); settle(); if (G) G.user = performance.now(); }
      else if ((b = q("[data-tog]"))) { S[b.dataset.tog] = !S[b.dataset.tog]; tog(); if (S.events) events().then(tog); }
      else if (q("#en-play")) play();
      else if (q("[data-evx]")) $("#en-ev").hidden = true;
      else if ((b = q("[data-ev]"))) { showEvent(EV[+b.dataset.ev]); $("#en-stage").scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" }); }
      else if ((b = q("[data-hp]"))) { S.hp = +b.dataset.hp; S.hPick = false; view.querySelectorAll("[data-hp]").forEach(x => x.setAttribute("aria-pressed", x === b)); hls(); }
      else if ((b = q("[data-h]"))) { S.hPick = true; const [n, k] = b.dataset.h.split("-").map(Number); hbig(H.find(h => h.n === n && h.k === k)); }
      else if ((b = q("#hl-w"))) { const on = $("#hl-water").classList.toggle("off"); b.setAttribute("aria-pressed", !on); }
      else if (q("#en-csv")) L.csv(`ecobio-${S.csv[0][1]}.csv`, S.csv);
    });
    let dt = 0; $("#en-day").addEventListener("input", e => { S.play = 0; S.n = Math.max(S.layer.lag, 32 - e.target.value); $("#en-date").textContent = L.dayY(K.day(S.n)); clearTimeout(dt); dt = setTimeout(() => { show(); reading(); }, 260); });
    $("#en-st").addEventListener("change", series);
    const near = (el, fn) => { if (!window.IntersectionObserver) { fn(); return; } const o = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { o.disconnect(); fn(); } }, { rootMargin: "300px" }); o.observe(el); };
    near($("#en-chart"), () => { S.seen = true; series(); }); near($("#en-hls"), hls); near($("#en-events"), events);
  }
  ECO.views.earth = {
    init() { build(); init3d(); legend(); show(); reading(); },
    show() { S.on = true; if (G && !dead && !G.raf) { G.last = 0; G.raf = requestAnimationFrame(frame); } },
    hide() { S.on = false; S.play = 0; }
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && S.on && G && !dead && !G.raf) { G.last = 0; G.raf = requestAnimationFrame(frame); } });
})();
