/* =====================================================================
   EcoBio AI — واجهة الرئيسية: الأرض من المدار، تنزل مع التمرير إلى تكريت
   البداية كما كانت: الكرة والأقمار والبحث وقراءة الهواء. ومع التمرير تقترب
   الكاميرا من العراق ثم دجلة ثم المدينة، وبعدها تكمل الصفحة عادية.
   كل ما في المشهد حقيقي:
   - سطح الأرض: NASA Blue Marble محلياً، وفوقه صورة الأمس من القمر NOAA-20 (GIBS).
   - الليل والنهار: موضع الشمس في اللحظة نفسها.
   - الأقمار ومداراتها: عناصر CelesTrak اليومية بنموذج SGP4.
   - تكريت من قرب: Sentinel-2 cloudless من EOX، بثلاث درجات من الدقة.
   وإن لم تصل صور القرب يتوقف النزول على الارتفاع الذي تكفيه الصورة المتاحة.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, K = ECO.earth, T = window.THREE;
  const hero = document.getElementById("hx"); if (!hero) return;
  const $ = s => document.getElementById(s), body = document.body, canvas = $("globe-canvas"), labels = $("globe-labels");
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const C = U.clamp, L = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = C((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TIK = [34.6071, 43.6782], AIM = [34.606, 43.690], RE = 6371, D2R = Math.PI / 180;
  let G = null, dead = false, P = 0, p = 0, on = false, wide = true, cyPx = 0;

  /* ---------- موضع التمرير ---------- */
  function measure() {
    const r = hero.getBoundingClientRect(), H = window.innerHeight; wide = window.innerWidth > 1100;
    P = reduced || dead ? 0 : C(-r.top / Math.max(1, r.height - H), 0, 1);
    if (!wide) { const c = hero.querySelector(".hx-copy").getBoundingClientRect(); cyPx = c.bottom + Math.min(150, window.innerWidth * .37); }
    const vis = body.dataset.view === "home" && r.bottom > 0 && r.top < H; if (vis !== on) { on = vis; if (on) run(); }
  }

  /* ---------- رقعة من بلاطات Mercator على سطح الكرة ---------- */
  const tx = (lon, z) => (lon + 180) / 360 * 2 ** z, ty = (lat, z) => (1 - Math.log(Math.tan(lat * D2R) + 1 / Math.cos(lat * D2R)) / Math.PI) / 2 * 2 ** z, tlat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / D2R, tlon = (x, z) => x / 2 ** z * 360 - 180;
  function tiles(z, nx, ny, order) {
    const x0 = Math.round(tx(AIM[1], z) - nx / 2), y0 = Math.round(ty(AIM[0], z) - ny / 2), cv = document.createElement("canvas"), o = { ok: false, mesh: null, asked: false };
    o.load = () => {
      if (o.asked) return; o.asked = true; cv.width = nx * 256; cv.height = ny * 256; const c = cv.getContext("2d"), jobs = []; let got = 0, esri = 0;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const X = x0 + i, Y = y0 + j, put = u => K.image(u, 25000).then(im => { c.drawImage(im, i * 256, j * 256, 256, 256); got++; });
        jobs.push(put(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/${z}/${Y}/${X}.jpg`).catch(() => put(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${Y}/${X}`).then(() => { esri++; })).catch(() => { }));
      }
      Promise.all(jobs).then(() => {
        if (got < nx * ny * 0.75) return; const t = new T.CanvasTexture(cv); t.anisotropy = 8;
        const m = K.patch(t, [tlon(x0, z), 0, tlon(x0 + nx, z), 1], 1), pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
        for (let n = 0; n < pos.count; n++) { const v = K.ll2v(tlat(y0 + (1 - uv.getY(n)) * ny, z), tlon(x0 + uv.getX(n) * nx, z), 1); pos.setXYZ(n, v.x, v.y, v.z); }
        pos.needsUpdate = true; m.geometry.computeBoundingSphere(); m.frustumCulled = false; m.material.depthTest = false; m.material.uniforms.cut.value = 0; m.renderOrder = order; m.visible = false;
        G.scene.add(m); o.mesh = m; o.ok = true; credit(esri > got / 2);
      });
    };
    return o;
  }

  // سطر المصدر يذكر الجهة التي وصلت منها الصور فعلاً
  function credit(esri) {
    const c = $("hx-credit"), t = $("hx-src"); if (!c) return; c.hidden = false;
    c.innerHTML = esri ? "صور تكريت: Esri World Imagery" : `صور تكريت: <a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless</a> من EOX، بيانات Copernicus Sentinel معدّلة 2023`;
    if (t) t.textContent = esri ? "من صور Sentinel-2، بدقة 10 أمتار، تتابع المنصة عكورة النهر وطحالبه، ومنها تعرف أين تأخذ عيّنتك." : "بهذه الصور من Sentinel-2، بدقة 10 أمتار، تتابع المنصة عكورة النهر وطحالبه، ومنها تعرف أين تأخذ عيّنتك.";
  }

  /* ---------- المشهد ---------- */
  function build() {
    if (G || dead) return;
    try { if (!T || !K) throw 0; G = { R: new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }) }; }
    catch (e) { dead = true; hero.classList.add("is-still", "no-gl"); return; }
    const scene = G.scene = new T.Scene(), cam = G.cam = new T.PerspectiveCamera(30, 1, 0.01, 80), sm = K.small(); scene.background = new T.Color("#050a0c");
    const E = G.E = K.make(1); scene.add(E.group, G.stars = K.stars(sm ? 500 : 1200, 40)); E.goLive(K.day(1)).catch(() => { });
    scene.add(new T.AmbientLight(0xffffff, 0.7)); const sun = new T.DirectionalLight(0xffffff, 1.1); sun.position.set(10, 8, 12); scene.add(sun);
    // حدود العراق ودجلة
    G.iraq = K.line(ECO.IRAQ.concat([ECO.IRAQ[0]]).map(q => K.ll2v(q[1], q[0], 1.0015)), "#93dd8a", 0.85);
    G.riv = K.line(new T.CatmullRomCurve3(ECO.TIGRIS.map(q => K.ll2v(q[0], q[1], 1.0018))).getPoints(240), "#7fe3f2", 0.95); G.iraq.renderOrder = G.riv.renderOrder = 8; scene.add(G.iraq, G.riv);
    // المحطات: ارتفاع العمود ولونه من مؤشر الهواء الآن
    const add = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
    G.st = ECO.STATIONS.map((s, i) => {
      const g = new T.Group(), v = K.ll2v(s.lat, s.lon, 1.001); g.position.copy(v); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize());
      const col = new T.Color(ECO.TONES.info), beam = new T.Mesh(new T.CylinderGeometry(0.012, 0.03, 1, 8, 1, true), new T.MeshBasicMaterial({ color: col, opacity: 0.85, ...add })), ring = new T.Mesh(new T.RingGeometry(0.05, 0.075, 32), new T.MeshBasicMaterial({ color: col, opacity: 0.9, side: T.DoubleSide, ...add })), dot = new T.Mesh(new T.SphereGeometry(0.03, 12, 12), new T.MeshBasicMaterial({ color: col, transparent: true }));
      beam.scale.y = 0.5; beam.position.y = 0.25; ring.rotation.x = -Math.PI / 2; g.add(beam, ring, dot); [beam, ring, dot].forEach(m => { m.renderOrder = 9; }); scene.add(g);
      const el = ["tikrit", "mosul", "baghdad", "samarra", "baiji"].includes(s.id) ? tag(s.name, s.id === "tikrit" ? "is-home" : "is-st") : null; return { s, g, beam, ring, dot, el, v, ph: i };
    });
    // الأقمار: مجسمات صغيرة في مواقعها الآن
    G.sats = [];
    K.sats().then(list => {
      const now = Date.now(), bm = new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.7, roughness: 0.35, emissive: 0x3a2a08 }), pm = new T.MeshStandardMaterial({ color: 0x1d4f8a, metalness: 0.4, roughness: 0.4, emissive: 0x0b2440, side: T.DoubleSide });
      list.forEach(s => {
        const pts = K.orbit(s, 1, now); if (pts.length < 10) return; const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: 0x4fc8dc, dashSize: 0.024, gapSize: 0.032, transparent: true, opacity: 0.3, depthWrite: false })); line.computeLineDistances();
        const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.24), bm), a1 = new T.Mesh(new T.PlaneGeometry(0.5, 0.16), pm), a2 = a1.clone(); a1.position.x = 0.36; a2.position.x = -0.36; g.add(b, a1, a2);
        const cone = new T.Mesh(new T.ConeGeometry(0.15, 1, 36, 1, true), new T.MeshBasicMaterial({ color: 0x4fc8dc, opacity: 0.1, side: T.DoubleSide, ...add })); scene.add(line, g, cone); G.sats.push({ s, line, g, cone, el: tag(U.esc(s.name), "is-sat"), v: new T.Vector3() });
      });
    }).catch(() => { });
    // الصور كلما اقتربنا
    const BB = [38.5, 29.5, 49, 38], TC = "VIIRS_NOAA20_CorrectedReflectance_TrueColor"; let asked = false;
    G.askIraq = () => { if (asked) return; asked = true; const im = n => K.texture(K.gibs(TC, K.day(n), { bbox: BB, w: 1536, h: 1244 }), 40000); im(1).catch(() => im(2)).then(t => { const m = K.patch(t, BB, 1); m.material.depthTest = false; m.frustumCulled = false; m.renderOrder = 1; m.visible = false; scene.add(m); G.pI = m; }).catch(() => { }); };
    G.t9 = tiles(9, 4, 4, 2); G.t12 = tiles(12, 5, 5, 3); G.t14 = sm ? tiles(14, 5, 8, 4) : tiles(14, 8, 6, 4);
    G.floor = Math.log(0.2); size(); if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener("resize", size); drag(); updateStations(ECO._lastCurrent);
    // أول درجة من صور القرب تُجلب بهدوء قبل أن يبدأ الزائر بالنزول، إلا مع توفير البيانات
    const net = navigator.connection || {}; if (!reduced && !net.saveData && !/2g/.test(net.effectiveType || "")) setTimeout(() => { if (on) G.t9.load(); }, 3500);
  }
  const tag = (txt, cls) => { const e = document.createElement("span"); e.className = "ds-tag " + cls; e.innerHTML = cls === "is-sat" ? txt : `<i></i>${txt}`; labels.appendChild(e); return e; };
  function size() { if (!G) return; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; G.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, K.small() ? 1.6 : 1.8)); G.R.setSize(w, h, false); G.w = w; G.h = h; }
  function drag() {
    let x = null; G.off = 0;
    canvas.addEventListener("pointerdown", e => { x = e.clientX; }); window.addEventListener("pointerup", () => { x = null; }); window.addEventListener("pointercancel", () => { x = null; });
    window.addEventListener("pointermove", e => { if (x == null || p > .3) return; G.off = C(G.off - (e.clientX - x) * 0.22, -170, 170); x = e.clientX; G.user = G.t; });
  }

  const v3 = T ? [0, 1, 2, 3, 4, 5].map(() => new T.Vector3()) : [];
  function occluded(v, c) { const d = v3[5].copy(v).sub(c), l = d.length(); d.divideScalar(l); const b = c.dot(d), q = b * b - (c.lengthSq() - 0.996); if (q < 0) return false; const h = -b - Math.sqrt(q); return h > 0 && h < l - 0.004; }
  let lastAlt = "";
  function frame(now) {
    if (!on || document.hidden || !G) { if (G) G.raf = 0; return; } G.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (G.last || now)) / 1000); G.last = now; G.t = (G.t || 0) + dt; const w = G.w, h = G.h, E = G.E, cam = G.cam; if (!w) return;
    p += (P - p) * (reduced ? 1 : Math.min(1, dt * 7)); if (Math.abs(P - p) < 0.0004) p = P;
    const k = ss(0.02, wide ? 0.86 : 0.74, p), D0 = wide ? 5.5 : 11.5;
    if (p > 0.03) { G.askIraq(); G.t9.load(); } if (p > 0.12) { G.t12.load(); pass(); } if (p > 0.22) G.t14.load();
    // أدنى ارتفاع تسمح به الصور التي وصلت فعلاً
    const fl = Math.log(G.t14.ok ? (wide ? 0.0033 : 0.0040) : G.t12.ok ? 0.0105 : G.t9.ok ? 0.075 : 0.2); G.floor += (fl - G.floor) * Math.min(1, dt * 1.8);
    const alt = Math.exp(Math.max(L(Math.log(D0 - 1), Math.log(wide ? 0.0033 : 0.0040), k), G.floor * k + Math.log(D0 - 1) * (1 - k)));
    // المسار: من فوق المنطقة إلى فوق المدينة، مع ميل خفيف في الوسط يُظهر الأفق
    if (G.off && G.t - (G.user || 0) > 4) G.off *= Math.exp(-dt * 0.5);
    const intro = reduced ? 0 : -78 * Math.pow(1 - C(G.t / 3.2, 0, 1), 3), drift = reduced ? 0 : Math.sin(G.t * 0.09) * 9, sp = (1 - ss(0, 0.45, k)) * 1;
    const lat = L(27, AIM[0], ss(0, 0.5, k)), lon = L(44, AIM[1], ss(0, 0.4, k)) + (intro + drift + G.off) * sp, tilt = 44 * D2R * ss(0.34, 0.6, k) * (1 - ss(0.72, 0.97, k));
    const up = v3[0].copy(K.ll2v(lat, lon, 1)), south = v3[1].set(0, -1, 0).addScaledVector(up, up.y).normalize();
    cam.position.copy(up).multiplyScalar(1 + alt * Math.cos(tilt)).addScaledVector(south, alt * Math.sin(tilt)); cam.up.copy(south).negate(); cam.near = Math.max(1e-4, alt * 0.12); cam.far = 90;
    cam.lookAt(v3[2].copy(up).multiplyScalar(ss(3.2, 0.7, alt) || 1e-6));
    // أين يقع مركز المشهد: يسار النص على الحاسبة، وتحته على الهاتف ثم يصعد مع التمرير
    const fx = wide ? 0.31 : 0.5, fy = wide ? 0.5 : C(Math.max(cyPx / h, L(0.4, 0.3, ss(0.6, 1, p))), 0, 1.4);
    cam.aspect = w / h; cam.setViewOffset(w, h, (0.5 - fx) * w, (0.5 - fy) * h, w, h); cam.updateMatrixWorld();
    E.tick(dt); if ((G.sec = (G.sec || 0) + dt) > 20) { G.sec = 0; E.setSun(new Date()); } E.u.amb.value = L(0.3, 0.75, ss(1.6, 0.25, alt)); E.air.visible = alt > 0.02;
    const set = (m, a) => { if (!m) return; const u = m.material.uniforms.k; u.value += (a - u.value) * Math.min(1, dt * 5); m.visible = u.value > 0.01; };
    set(G.pI, alt < 1.3 ? 1 : 0); set(G.t9.mesh, ss(0.17, 0.10, alt)); set(G.t12.mesh, ss(0.032, 0.020, alt)); set(G.t14.mesh, ss(0.0125, 0.0082, alt));
    G.iraq.material.opacity = 0.85 * ss(0.09, 0.28, alt); G.riv.material.opacity = 0.95 * ss(0.06, 0.14, alt); G.iraq.visible = G.iraq.material.opacity > 0.01; G.riv.visible = G.riv.material.opacity > 0.01;
    const sc = 0.2 * C(alt / 3.4, 0.0011, wide ? 1.1 : 1.9), nearK = ss(0.02, 0.05, alt);
    G.st.forEach(o => { const q = reduced ? 0.4 : (Math.sin(G.t * 2.2 + o.ph) + 1) / 2, home = o.s.id === "tikrit"; o.g.visible = home || alt < 2.6; o.g.scale.setScalar(sc); o.beam.visible = alt > 0.16; o.dot.visible = o.ring.visible = home || nearK > 0.02; o.ring.scale.setScalar(1 + q * 1.6); o.ring.material.opacity = 0.9 * (1 - q); });
    // الأقمار
    const t = new Date(), sv = ss(0.10, 0.5, alt); G.sats.forEach(o => {
      const g = K.geo(o.s.rec, t); o.g.visible = o.cone.visible = o.line.visible = sv > 0.01; if (!g || sv <= 0.01) { o.el.style.opacity = 0; return; }
      const H = g.h / RE, d = v3[3].copy(K.ll2v(g.lat, g.lon, 1)); o.v.copy(d).multiplyScalar(1 + H); o.g.position.copy(o.v); o.g.lookAt(0, 0, 0); o.g.scale.setScalar((wide ? 0.17 : 0.3) * C(alt / 3, 0.12, 1)); o.line.material.opacity = 0.3 * sv;
      o.cone.position.copy(d).multiplyScalar(1 + H / 2); o.cone.scale.set(1, H, 1); o.cone.quaternion.setFromUnitVectors(v3[4].set(0, 1, 0), d); const near = ss(0.90, 0.985, d.dot(G.st[0].v)); o.cone.material.opacity = (0.09 + 0.2 * near) * sv; o.cone.material.color.set(near > 0.2 ? 0x93dd8a : 0x4fc8dc);
      put(o.el, o.v, wide && alt > 0.5 && k < 0.6);
    });
    G.st.forEach(o => { if (o.el) put(o.el, o.v, o.s.id === "tikrit" ? alt < 2.4 : alt < 0.62 && alt > 0.035); });
    // ارتفاع الكاميرا
    const km = alt * RE, a = $("hx-alt"), tx_ = `${km >= 1000 ? (Math.round(km / 50) * 50).toLocaleString("en-US") : km >= 100 ? Math.round(km / 5) * 5 : Math.round(km)} km`; if (a) { a.style.opacity = k > 0.012 ? 1 : 0; if (tx_ !== lastAlt) { lastAlt = tx_; a.lastElementChild.textContent = tx_; } }
    const dn = $("hx-down"); if (dn) dn.classList.toggle("gone", p > 0.02);
    G.R.render(G.scene, cam);
  }
  function put(el, v, show) {
    const s = v3[4].copy(v).project(G.cam), x = (s.x + 1) / 2 * G.w, y = (1 - s.y) / 2 * G.h, hid = !show || s.z > 1 || x < 6 || x > (wide ? G.w * 0.53 : G.w - 40) || y < (wide ? 76 : 70) || y > G.h - (wide ? 60 : 20) || occluded(v, G.cam.position) || (!wide && y < hero.querySelector(".hx-copy").getBoundingClientRect().bottom);
    el.style.opacity = hid ? 0 : 1; if (!hid) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  function run() { build(); if (G && !G.raf) { G.last = 0; G.raf = requestAnimationFrame(frame); } }

  /* ---------- المرور القادم لقمر يصوّر تكريت ---------- */
  let passed = false;
  async function pass() {
    if (passed) return; passed = true; const el = $("hx-pass"); if (!el) return;
    try {
      const S = (await K.sats()).filter(x => /Sentinel-2|Landsat/.test(x.name)); let b = null;
      for (const x of S) { const n = await K.nextPass(x, TIK[0], TIK[1], 10); if (n && (!b || n.t < b.t)) b = { t: n.t, name: x.name }; } if (!b) return;
      const upd = () => { let m = Math.max(0, Math.round((b.t - Date.now()) / 6e4)); const d = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60); m %= 60; el.innerHTML = `<svg aria-hidden="true"><use href="#i-sat"/></svg><span><b>${U.esc(b.name)}</b> يصوّرها من جديد بعد <b>${d ? (d === 1 ? "يوم و" : d === 2 ? "يومين و" : d + " أيام و") : ""}${hh} س ${m} د</b></span>`; el.hidden = false; };
      upd(); setInterval(upd, 30000);
    } catch (e) { /* يبقى السطر مخفياً */ }
  }

  /* ---------- القراءات الحية ---------- */
  function updateStations(cur) {
    if (!cur || !G || !G.st) return;
    G.st.forEach(o => { const a = (cur[o.s.id] || {})[ECO.AQI_HEAD], col = new T.Color(ECO.TONES[U.toneFor(ECO.AQI_HEAD, a)] || ECO.TONES.info); [o.beam, o.ring, o.dot].forEach(m => m.material.color.copy(col)); const hg = U.isNum(a) ? 0.25 + Math.min(a, 300) / 300 * 1.1 : 0.5; o.beam.scale.y = hg; o.beam.position.y = hg / 2; });
  }
  function renderLive(cur) {
    const box = U.$("#hero-live"); if (!box) return;
    const c = (cur && cur[ECO.DEFAULT_STATION]) || {};
    const items = [
      { k: ECO.AQI_HEAD, label: "مؤشر الهواء الصحي (PM2.5) – تكريت", unit: "AQI" },
      { k: "pm2_5", label: "PM2.5", unit: "µg/m³" },
      { k: "dust", label: "الغبار", unit: "µg/m³" },
      { k: "nitrogen_dioxide", label: "NO₂", unit: "µg/m³" }
    ];
    // إذا خالفت أرصاد المطارات تقدير النموذج نضع تنبيهاً على بطاقات الغبار
    const v = ECO.ground ? ECO.ground.verdict(c) : { kind: "none" };
    const doubt = v.kind === "over";
    const head = `<div class="hl-head"><span>الهواء في تكريت الآن</span><a href="#monitor">كل المحطات<svg aria-hidden="true"><use href="#i-chev"/></svg></a></div>`;
    if (!c.time) {
      // لا نعرض أرقاماً بديلة: إما انتظار أول جلب، أو رسالة واضحة عند انقطاع الاتصال
      box.innerHTML = head + (ECO.state.mode === "offline"
        ? `<p class="hl-empty">القراءات الحية غير متاحة الآن، ولا تعرض المنصة أرقاماً تقديرية بدلها.</p><button type="button" class="btn btn-sm" data-refresh-all><svg aria-hidden="true"><use href="#i-refresh"/></svg>إعادة المحاولة</button>`
        : `<div class="hl-skel" aria-hidden="true"><i></i><i></i><i></i></div><p class="hl-empty">جارٍ جلب القراءات من Copernicus CAMS…</p>`);
      box.classList.toggle("is-empty", true);
    } else {
      const a = items[0], av = c[a.k], at = U.toneFor(a.k, av);
      const rest = items.slice(1).map(it => {
        const val = c[it.k], tone = U.toneFor(it.k, val);
        const flag = doubt && it.k !== "nitrogen_dioxide";
        return `<div class="hl-stat${flag ? " is-doubt" : ""}"><span class="k">${it.label}</span><b class="num tone-t-${tone}">${U.fmt(val, 1)}</b><small>${it.unit}</small>${flag ? `<em>لا يؤكده الرصد الأرضي</em>` : ""}</div>`;
      }).join("");
      box.innerHTML = head + `<div class="hl-main"><b class="num">${U.aqiText(av)}</b><span><span class="chip tone-${at}">${U.isNum(av) ? U.aqiBand(av).label : U.toneLabel[at]}</span><small>مؤشر الهواء الصحي (PM2.5)</small></span></div><div class="hl-row">${rest}</div>`;
      box.classList.toggle("is-empty", false);
    }
    const up = U.$("#hero-updated");
    if (up) up.textContent = c.time ? `تقدير نموذج Copernicus CAMS لساعة ${U.fmtTime(c.time)} بتوقيت بغداد، بدقة نحو 45 كم، وليس قياس محطة أرضية في تكريت.` : "";
    if (ECO.ground) ECO.ground.render();
  }

  ECO.bus.on("current", cur => { ECO._lastCurrent = cur; updateStations(cur); renderLive(cur); });
  ECO.bus.on("ground", () => { if (ECO._lastCurrent) renderLive(ECO._lastCurrent); });
  ECO.bus.on("mode", () => renderLive(ECO._lastCurrent));

  ECO.views.home = { init() { }, show() { renderLive(ECO._lastCurrent); setTimeout(measure, 20); }, hide() { on = false; } };
  function start() {
    if (reduced) hero.classList.add("is-still"); let tk = false; const go = () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; measure(); }); } };
    window.addEventListener("scroll", go, { passive: true }); window.addEventListener("resize", go); window.addEventListener("hashchange", () => setTimeout(measure, 30)); document.addEventListener("visibilitychange", () => { if (!document.hidden && on) run(); });
    const b = $("hx-down"); if (b) b.addEventListener("click", () => { const y = hero.offsetTop + hero.offsetHeight - window.innerHeight; if (ECO.motion && ECO.motion.lenis) ECO.motion.lenis.scrollTo(y, { duration: 5, easing: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 }); else window.scrollTo({ top: y, behavior: "smooth" }); });
    measure(); p = P;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0)); else setTimeout(start, 0);
})();
