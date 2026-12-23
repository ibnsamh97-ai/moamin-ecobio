/* =====================================================================
   EcoBio AI — «النزول»: الرئيسية تشرح المنصة بالمقياس
   كلما نزل الزائر تنزل الكاميرا: الأرض الآن ← مدار الأقمار (786 كم) ← بكسل
   Sentinel-2 (10 م) ← قنينة العيّنة (25 سم) ← البكتيريا (2 µm) ← ورقة البحث.
   أربعة مشاهد WebGL على لوحة واحدة، والانتقال بينها بخلايا تبدأ مربّعة مثل
   البكسل وتستدير حتى تصير خلية: فكرة الشعار نفسها.
   صور الأرض والأقمار ومواقعها حقيقية (NASA GIBS وSentinel-2 وCelesTrak)، أما
   القنينة والبكتيريا فرسم توضيحي.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, K = ECO.earth, T = window.THREE;
  const root = document.getElementById("ds"); if (!root) return;
  const $ = s => root.querySelector(s), body = document.body, reduced = U.reduced;
  const canvas = $("#ds-canvas"), labels = $("#ds-labels"), chs = [...root.querySelectorAll(".ds-ch")];
  const TIK = [34.6071, 43.6782];
  const L = (a, b, t) => a + (b - a) * t, C = U.clamp, ss = (a, b, x) => { const t = C((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- المقياس ---------- */
  const SCALE = [12.742e6, 786e3, 10, 0.25, 2e-6, 0.297], LMAX = 7.4, LMIN = -6.2;
  const fmtLen = m => {
    const f = v => v >= 100 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? String(Math.round(v)) : String(+v.toPrecision(2));
    return m >= 1000 ? [f(m / 1000), "كم"] : m >= 1 ? [f(m), "م"] : m >= 0.01 ? [String(+(m * 100).toFixed(m < 0.1 ? 1 : 1)), "سم"] : m >= 0.001 ? [f(m * 1000), "مم"] : [f(m * 1e6), "µm"];
  };
  const mark = $(".ds-mark"), num = $(".ds-num b"), unit = $(".ds-num span"), what = $(".ds-what");
  const WHAT = ["قطر الأرض", "ارتفاع القمر Sentinel-2", "بكسل واحد من صورته", "قنينة العيّنة", "طول بكتيريا واحدة", "طول ورقة البحث"];
  let lastW = -1;
  function rail(s) {
    const i = C(Math.floor(s), 0, 4), f = ss(0.12, 0.88, C(s - i, 0, 1));
    const lg = L(Math.log10(SCALE[i]), Math.log10(SCALE[i + 1]), f), [v, un] = fmtLen(Math.pow(10, lg));
    mark.style.setProperty("--p", ((LMAX - lg) / (LMAX - LMIN)).toFixed(4));
    num.textContent = v; unit.textContent = un;
    const w = Math.round(s), near = Math.abs(s - w) < 0.36 ? w : -2;
    if (near !== lastW) { lastW = near; what.textContent = near >= 0 ? WHAT[near] : ""; }
  }

  /* المرحلة الحالية من مواضع الفصول (بلا قفل للتمرير) */
  let target = 0, stage = 0, vis = false;
  function measure() {
    const mid = window.innerHeight * 0.5, cs = chs.map(c => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; });
    let s = 0;
    if (cs[0] <= mid) { s = cs.length - 1; for (let i = 0; i < cs.length - 1; i++) if (cs[i + 1] > mid) { s = i + (mid - cs[i]) / (cs[i + 1] - cs[i]); break; } }
    target = s;
    const r = root.getBoundingClientRect(), on = r.bottom > 0 && r.top < window.innerHeight && body.dataset.view === "home";
    if (on !== vis) { vis = on; if (on) run(); }
    header();
  }
  function header() {
    const tb = document.getElementById("topbar"); if (!tb) return;
    const home = body.dataset.view === "home", r = root.getBoundingClientRect(), over = home && r.bottom > 80, lite = target >= 2.5;
    tb.classList.toggle("on-dark", over && !lite); tb.classList.toggle("on-light", over && lite && target < 4.55); tb.classList.toggle("over", over);
    root.classList.toggle("lite", lite && target < 4.55 || (lite && !dark)); root.classList.toggle("end", target > 4.6);
  }
  const dark = document.documentElement.dataset.theme === "dark";

  /* ---------- WebGL ---------- */
  let G = null, failed = false;
  function init() {
    if (G || failed) return;
    let R;
    try { if (!T || !K) throw 0; R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
    catch (e) { failed = true; root.classList.add("no-gl"); return; }
    R.autoClear = true;
    G = { R, w: 0, h: 0, t: 0, last: 0, pr: 1 };
    G.rt = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }));
    if (R.capabilities.isWebGL2) G.rt.forEach(r => { r.samples = K.small() ? 0 : 4; });
    G.scenes = [earthScene(), groundScene(), bottleScene(), cellScene()];
    // التركيب: خلايا تنمو من المركز، مربّعة ثم مستديرة
    G.comp = { cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene: new T.Scene(), u: { a: { value: null }, b: { value: null }, t: { value: 0 }, cell: { value: 30 }, rdn: { value: 0 }, res: { value: new T.Vector2() }, flat: { value: 0 }, bg: { value: new T.Color("#f2f5f9") } } };
    G.comp.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: G.comp.u, depthTest: false, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `precision highp float; uniform sampler2D a, b; uniform float t, cell, rdn, flat_; uniform vec2 res; uniform vec3 bg;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){ vec2 px = gl_FragCoord.xy, id = floor(px / cell), q = fract(px / cell) - 0.5, c = (id + 0.5) * cell / res;
          float order = (1.0 - c.y) * 0.45 + h(id) * 0.55; float k = clamp((t * 1.7 - order) / 0.7, 0.0, 1.0);
          float sz = k * mix(0.5, 0.74, rdn); vec2 d = abs(q) - sz + sz * rdn; float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - sz * rdn;
          float m = 1.0 - smoothstep(-0.7 / cell, 0.7 / cell, dist); m = k >= 1.0 ? 1.0 : (k <= 0.0 ? 0.0 : m);
          vec3 A = texture2D(a, px / res).rgb, B = flat_ > 0.5 ? bg : texture2D(b, px / res).rgb; gl_FragColor = vec4(mix(A, B, m), 1.0); }` })));
    G.comp.u.flat_ = G.comp.u.flat;
    size(); if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener("resize", size);
  }
  function size() {
    if (!G) return; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const sm = w < 760; G.pr = Math.min(window.devicePixelRatio || 1, sm ? 1.6 : 1.8);
    G.R.setPixelRatio(G.pr); G.R.setSize(w, h, false); G.w = w; G.h = h; G.sm = sm;
    G.rt.forEach(r => r.setSize(Math.round(w * G.pr), Math.round(h * G.pr)));
    G.comp.u.res.value.set(w * G.pr, h * G.pr); G.comp.u.cell.value = (sm ? 24 : 34) * G.pr;
    G.scenes.forEach(s => s.size(w, h, sm));
  }
  const shift = (cam, w, h, sm, fx, fy) => { cam.aspect = w / h; cam.setViewOffset(w, h, sm ? 0 : w * fx, sm ? h * fy : 0, w, h); cam.updateProjectionMatrix(); };
  const grad = (a, b) => { const c = document.createElement("canvas"); c.width = 4; c.height = 256; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 4, 256); return new T.CanvasTexture(c); };

  /* ===== 1) الأرض الآن والأقمار ===== */
  function earthScene() {
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.01, 60); scene.background = new T.Color("#050b1c");
    const E = K.make(1); scene.add(E.group, K.stars(K.small() ? 500 : 1100, 30));
    // دجلة ومحطات الرصد
    const riv = K.line(new T.CatmullRomCurve3(ECO.TIGRIS.map(p => K.ll2v(p[0], p[1], 1.0016))).getPoints(220), "#8fb8ff", 0); scene.add(riv);
    const S = [], tags = [];
    const tag = (txt, cls) => { const e = document.createElement("span"); e.className = "ds-tag " + cls; e.innerHTML = txt; labels.appendChild(e); return e; };
    ECO.STATIONS.filter(s => ["tikrit", "mosul", "baghdad"].includes(s.id)).forEach(s => tags.push({ el: tag(`<i></i>${U.esc(s.name)}`, s.id === "tikrit" ? "is-home" : "is-st"), v: K.ll2v(s.lat, s.lon, 1.002), id: s.id }));
    K.sats().then(list => {
      const now = Date.now(), dot = new T.SphereGeometry(0.0085, 12, 8);
      list.forEach(s => {
        const o = K.orbit(s, 1, now); if (o.length < 10) return;
        const ln = K.line(o, "#8fb0ff", 0.26), m = new T.Mesh(dot, new T.MeshBasicMaterial({ color: "#ffd67a" }));
        scene.add(ln, m); S.push({ s, ln, m, el: tag(U.esc(s.name), "is-sat"), v: new T.Vector3() });
      });
    }).catch(() => { });
    E.ready.then(() => { root.classList.add("ready"); });
    E.goLive(K.day(1)).then(() => { const c = $("#ds-live"); if (c) { c.hidden = false; c.innerHTML = `سطح الأرض هنا صورة <b>${U.esc(ECO.live.day(K.day(1)))}</b> من القمر NOAA-20، والإضاءة إضاءة هذه اللحظة`; } }).catch(() => { });
    // العراق بدقة أعلى حين نقترب
    const BB = [38.5, 29.5, 49, 38]; let pat = null, asked = false;
    const askPatch = () => {
      if (asked) return; asked = true;
      const im = n => K.texture(K.gibs("VIIRS_NOAA20_CorrectedReflectance_TrueColor", K.day(n), { bbox: BB, w: 1536, h: 1244 }), 40000);
      im(1).catch(() => im(2)).then(t => { pat = K.patch(t, BB, 1.0008); scene.add(pat); }).catch(() => { });
    };
    const P0 = new T.Vector3(), P1 = new T.Vector3(), A0 = new T.Vector3(), A1 = K.ll2v(TIK[0], TIK[1], 1), tmp = new T.Vector3(); let sec = 0;
    return {
      scene, cam, size(w, h, sm) { this.sm = sm; this.w = w; this.h = h; shift(cam, w, h, sm, 0.215, 0.215); },
      tick(dt, t, s) {
        E.tick(dt); if (s > 0.25) askPatch();
        if ((sec += dt) > 20) { sec = 0; E.setSun(new Date()); }
        const drift = reduced ? 0 : Math.sin(t * 0.07) * 7;
        const k = ss(0.05, 0.95, s), z = ss(1.05, 1.62, s);
        P0.copy(K.ll2v(16, 33 + drift, this.sm ? 6.3 : 4.35)); A0.set(0, 0, 0);
        P1.copy(K.ll2v(L(17, 33.5, z), L(47, 43.75, z), L(this.sm ? 1.78 : 1.6, 1.035, z)));
        // المسار يمر على الكرة لا داخلها
        const r = L(P0.length(), P1.length(), k); cam.position.copy(P0).normalize().lerp(tmp.copy(P1).normalize(), k).normalize().multiplyScalar(r);
        cam.up.set(0, 1, 0); cam.lookAt(tmp.copy(A0).lerp(A1, ss(0.1, 0.9, s)));
        riv.material.opacity = ss(0.55, 0.95, s) * 0.95; if (pat) pat.material.uniforms.k.value += ((s > 0.35 ? 1 : 0) - pat.material.uniforms.k.value) * Math.min(1, dt * 2);
        E.u.amb.value = L(0.27, 0.46, ss(0.5, 1, s));
        const now = new Date();
        S.forEach(o => { const g = K.geo(o.s.rec, now); if (!g) return; o.v.copy(K.ll2v(g.lat, g.lon, 1 + g.h / K.RE)); o.m.position.copy(o.v); o.m.scale.setScalar(L(1, 0.42, k)); o.ln.material.opacity = L(0.24, 0.4, k) * (1 - z); });
        // الأسماء فوق المشهد
        const show = s < 1.4, put = (el, v, on) => {
          tmp.copy(v).project(cam); const hid = !on || !show || tmp.z > 1 || Math.abs(tmp.x) > 1.02 || (1 - tmp.y) / 2 * this.h < (this.sm ? 120 : 84) || tmp.y < (this.sm ? .12 : -1.02) || occluded(v, cam.position);
          el.style.opacity = hid ? 0 : 1; if (!hid) el.style.transform = `translate(${((tmp.x + 1) / 2 * this.w).toFixed(1)}px, ${((1 - tmp.y) / 2 * this.h).toFixed(1)}px)`;
        };
        S.forEach(o => put(o.el, o.v, s < 1.25)); tags.forEach(o => put(o.el, o.v, o.id === "tikrit" ? s > 0.3 : s > 0.7));
      },
      off() { S.concat(tags).forEach(o => { o.el.style.opacity = 0; }); }
    };
  }
  const _d = T && new T.Vector3();
  function occluded(v, c) { _d.copy(v).sub(c); const l = _d.length(); _d.divideScalar(l); const b = c.dot(_d), q = b * b - (c.lengthSq() - 0.996); if (q < 0) return false; const h = -b - Math.sqrt(q); return h > 0 && h < l - 0.004; }

  /* ===== 2) الأرض من فوق تكريت: من 16 كم إلى البكسل ===== */
  function groundScene() {
    const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const Z = 14, NX = 8, NY = 6, x0 = Math.floor((43.69 + 180) / 360 * 2 ** Z), la = TIK[0] * Math.PI / 180, y0 = Math.floor((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * 2 ** Z);
    const cv = document.createElement("canvas"); cv.width = NX * 256; cv.height = NY * 256; const x = cv.getContext("2d"); x.fillStyle = "#6d6248"; x.fillRect(0, 0, cv.width, cv.height);
    const tex = new T.CanvasTexture(cv); tex.magFilter = T.NearestFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 4;
    const u = { map: { value: tex }, asp: { value: 1 }, zoom: { value: 1 }, ctr: { value: new T.Vector2(0.5, 0.5) }, n: { value: new T.Vector2(cv.width, cv.height) }, sm: { value: 0 }, grid: { value: 0 }, t: { value: 0 }, k: { value: 0 } };
    scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, depthTest: false, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.0,1.0); }",
      fragmentShader: `precision highp float; uniform sampler2D map; uniform float asp, zoom, sm, grid, t, k; uniform vec2 ctr, n; varying vec2 v;
        void main(){ vec2 foc = sm > 0.5 ? vec2(0.5, 0.70) : vec2(0.30, 0.5); vec2 p = (v - foc) * vec2(asp * n.y / n.x, 1.0) / zoom + ctr; p = clamp(p, 0.001, 0.999);
          vec3 c = texture2D(map, p).rgb; c = mix(c, c * c * 1.5, 0.35) * 1.12;
          vec2 g = p * n, f = abs(fract(g) - 0.5), w = fwidth(g); float ln = max(smoothstep(0.5 - w.x * 1.2, 0.5, f.x), smoothstep(0.5 - w.y * 1.2, 0.5, f.y)); c = mix(c, c * 0.72, ln * grid);
          vec2 cell = floor(g), hc = floor(ctr * n); float me = step(length(cell - hc), 0.1); vec2 e = abs(fract(g) - 0.5); float b = step(0.40, max(e.x, e.y)) * me; c = mix(c, vec3(1.0, 0.82, 0.36), b * grid);
          float sc = sm > 0.5 ? smoothstep(0.62, 0.36, v.y) : smoothstep(0.46, 0.68, v.x); c = mix(c, vec3(0.020, 0.043, 0.11), sc * 0.965);
          c *= 0.9 + 0.1 * smoothstep(1.2, 0.3, length(v - foc)); gl_FragColor = vec4(c, 1.0); }` })));
    let asked = false;
    const tile = (url, i, j) => K.image(url, 25000).then(im => { x.drawImage(im, i * 256, j * 256, 256, 256); dirty = true; return 1; });
    let dirty = false, got = 0;
    function load() {
      if (asked) return; asked = true; const jobs = [];
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const X = x0 - 3 + i, Y = y0 - 3 + j;
        jobs.push(tile(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/${Z}/${Y}/${X}.jpg`, i, j).catch(() => tile(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${Y}/${X}`, i, j)).then(() => { got++; }).catch(() => { }));
      }
      Promise.all(jobs).then(() => { const a = $("#ds-attr"); if (a) a.textContent = got ? "الصورة: Sentinel-2 cloudless 2023 من EOX (s2maps.eu)، بيانات Copernicus Sentinel معدّلة" : "تعذّر تحميل صورة القمر. تحقّق من الاتصال."; });
    }
    // مركز التقريب: مجرى دجلة شرق المدينة
    const fx = (43.7005 + 180) / 360 * 2 ** Z - (x0 - 3), fl = 34.603 * Math.PI / 180, fy = (1 - Math.log(Math.tan(fl) + 1 / Math.cos(fl)) / Math.PI) / 2 * 2 ** Z - (y0 - 3);
    u.ctr.value.set(fx / NX, 1 - fy / NY);
    return { scene, cam, load, size(w, h, sm) { u.asp.value = w / h; u.sm.value = sm ? 1 : 0; this.h = h; },
      tick(dt, t, s) { load(); if (dirty) { dirty = false; tex.needsUpdate = true; } const z = ss(1.35, 2.12, s); u.zoom.value = Math.exp(L(Math.log(1.12), Math.log(this.h ? cv.height * 26 / this.h : 40), z)); u.grid.value = ss(1.8, 2.05, s); u.t.value = t; }, off() { } };
  }

  /* ===== 3) قنينة العيّنة ===== */
  function bottleScene() {
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 60); scene.background = grad("#dfe8f7", "#f6f8fc");
    scene.add(new T.HemisphereLight("#ffffff", "#b9c8ea", 0.95)); const dl = new T.DirectionalLight("#ffffff", 0.8); dl.position.set(3, 5, 4); scene.add(dl);
    const g = new T.Group(); scene.add(g);
    const prof = (k, top) => { const a = [[0, -2], [0.8 * k, -2]]; for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2; a.push([(0.8 + 0.16 * Math.sin(t)) * k, -1.84 - 0.16 * Math.cos(t)]); } a.push([0.96 * k, 0.62]); for (let i = 1; i <= 22; i++) { const t = i / 22, e = t * t * (3 - 2 * t); a.push([(0.96 - 0.55 * Math.pow(e, 1.15)) * k, 0.62 + 0.92 * Math.sin(t * Math.PI / 2)]); } a.push([0.4 * k, top]); return a.map(p => new T.Vector2(p[0], p[1])); };
    const GV = "varying vec3 n; varying vec3 e; varying vec3 p; void main(){ vec4 m = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); p = position; gl_Position = projectionMatrix * m; }";
    const glass = side => new T.ShaderMaterial({ transparent: true, depthWrite: false, side, vertexShader: GV, uniforms: {},
      fragmentShader: "precision highp float; varying vec3 n; varying vec3 e; varying vec3 p; void main(){ float d = abs(dot(normalize(n), e)); float f = pow(1.0 - d, 2.2); float s = smoothstep(0.955, 0.99, dot(normalize(n), normalize(vec3(-0.62, 0.32, 0.72)))) + 0.45 * smoothstep(0.96, 0.985, dot(normalize(n), normalize(vec3(0.72, 0.2, 0.66)))); vec3 c = mix(vec3(0.80,0.88,1.0), vec3(0.24,0.38,0.78), f); gl_FragColor = vec4(mix(c, vec3(1.0), clamp(s, 0.0, 1.0)), clamp(0.05 + f * 0.62 + s * 0.8, 0.0, 0.95)); }" });
    const GL = new T.LatheGeometry(prof(1, 1.85), 72), back = new T.Mesh(GL, glass(T.BackSide)), front = new T.Mesh(GL, glass(T.FrontSide)); back.renderOrder = 1; front.renderOrder = 6;
    const wp = prof(0.94, 1.0).slice(0, 12); wp.forEach(p => { p.y = Math.max(p.y, -1.95); }); wp[11].y = 0.6; wp.push(new T.Vector2(0, 0.62));
    const wu = { t: { value: 0 } };
    const water = new T.Mesh(new T.LatheGeometry(wp, 72), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: wu, vertexShader: GV,
      fragmentShader: "precision highp float; varying vec3 n; varying vec3 e; varying vec3 p; uniform float t; void main(){ float d = abs(dot(normalize(n), e)); float y = clamp((p.y + 1.95) / 2.57, 0.0, 1.0); vec3 c = mix(vec3(0.42,0.42,0.30), vec3(0.24,0.50,0.66), smoothstep(0.0, 0.9, y)); c = mix(c, vec3(0.70,0.86,0.96), step(0.6185, p.y) * 0.7); gl_FragColor = vec4(c, 0.30 + 0.30 * (1.0 - d)); }" })); water.renderOrder = 2;
    const cap = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.42, 48, 1), new T.MeshStandardMaterial({ color: "#1c46d0", roughness: 0.42 })); cap.position.y = 1.98;
    const ribs = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.38, 0.03), new T.MeshStandardMaterial({ color: "#173bb4", roughness: 0.5 }), 40), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; q.setFromAxisAngle(up, a); M.compose(new T.Vector3(Math.sin(a) * 0.505, 1.98, Math.cos(a) * 0.505), q, new T.Vector3(1, 1, 1)); ribs.setMatrixAt(i, M); }
    g.add(back, water, front, cap, ribs);
    // الملصق
    const lc = document.createElement("canvas"); lc.width = 768; lc.height = 448; const lt = new T.CanvasTexture(lc); lt.anisotropy = 4;
    const label = () => { const x = lc.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 768, 448); x.fillStyle = "#1c46d0"; x.fillRect(0, 0, 768, 96); x.direction = "rtl"; x.textAlign = "right"; x.fillStyle = "#fff"; x.font = '600 50px "Alexandria", sans-serif'; x.fillText("عيّنة ماء", 726, 66); x.fillStyle = "#0a1740"; x.font = '500 40px "IBM Plex Sans Arabic", sans-serif'; ["المكان", "التاريخ", "الجامع"].forEach((s, i) => { x.fillText(s, 726, 178 + i * 92); x.fillRect(48, 186 + i * 92, 500, 3); }); lt.needsUpdate = true; };
    label(); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('600 50px "Alexandria"', "عيّنة"), document.fonts.load('500 40px "IBM Plex Sans Arabic"', "المكان")]).then(label).catch(() => { });
    const lab = new T.Mesh(new T.CylinderGeometry(0.972, 0.972, 1.02, 48, 1, true, -0.92, 1.84), new T.MeshStandardMaterial({ map: lt, roughness: 0.85 })); lab.position.y = -0.62; lab.renderOrder = 7; g.add(lab);
    // العوالق: ذهبي = ملوثات
    const N = 420, pp = new Float32Array(N * 3), pc = new Float32Array(N * 3), sd = new Float32Array(N), rnd = U.rng("bottle"), cA = new T.Color("#b87a0c"), cB = new T.Color("#5e4a1c"), cC = new T.Color("#1fa876");
    for (let i = 0; i < N; i++) { const r = Math.sqrt(rnd()) * 0.84, a = rnd() * 6.283; pp.set([r * Math.cos(a), -1.9 + rnd() * 2.45, r * Math.sin(a)], i * 3); const c = i % 9 === 0 ? cC : i % 3 ? cA : cB; pc.set([c.r, c.g, c.b], i * 3); sd[i] = rnd(); }
    const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(pp, 3)); pg.setAttribute("color", new T.BufferAttribute(pc, 3)); pg.setAttribute("sd", new T.BufferAttribute(sd, 1));
    const pu = { t: { value: 0 }, px: { value: 1 } };
    const pts = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, uniforms: pu, vertexShader: "attribute float sd; uniform float t, px; varying vec3 c; void main(){ vec3 p = position; p.x += sin(t * 0.35 + sd * 40.0) * 0.05; p.z += cos(t * 0.3 + sd * 31.0) * 0.05; p.y = -1.9 + mod(p.y + 1.9 - t * (0.02 + sd * 0.05), 2.45); c = color; vec4 m = modelViewMatrix * vec4(p,1.0); gl_PointSize = px * (1.6 + sd * 4.2) / -m.z; gl_Position = projectionMatrix * m; }",
      fragmentShader: "varying vec3 c; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(c, 0.85); }" })); pts.renderOrder = 4; g.add(pts);
    // الظل
    const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d"), sg = sx.createRadialGradient(64, 64, 6, 64, 64, 64); sg.addColorStop(0, "rgba(16,34,92,.42)"); sg.addColorStop(1, "rgba(16,34,92,0)"); sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    const sh = new T.Mesh(new T.PlaneGeometry(4.6, 3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -2.02; scene.add(sh);
    return { scene, cam, size(w, h, sm) { this.sm = sm; pu.px.value = h * G.pr / 60; shift(cam, w, h, sm, 0.2, 0.2); },
      tick(dt, t, s) { wu.t.value = pu.t.value = reduced ? 0 : t; const k = s - 3, z = ss(0.08, 0.6, k); g.rotation.y = -0.32 + (reduced ? 0 : Math.sin(t * 0.35) * 0.12) + C(k, -1, 1) * 0.7; cam.position.set(0, L(0.5, -0.2, z), L(this.sm ? 15 : 11.6, 2.6, z)); cam.lookAt(0, L(-0.05, -0.2, z), 0); }, off() { } };
  }

  /* ===== 4) تحت المجهر ===== */
  function cellScene() {
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 60); const rnd = U.rng("cells"); scene.background = new T.Color("#eef2fb");
    const NB = K.small() ? 26 : 40, NP = K.small() ? 130 : 220, B = [], P = [], W = 7.2, H = 4.6;
    const bg = new T.CapsuleGeometry(0.2, 0.72, 8, 20); bg.rotateZ(Math.PI / 2);
    const bm = new T.ShaderMaterial({ transparent: true, uniforms: {}, vertexShader: "varying vec3 n; varying vec3 e; varying vec3 p; void main(){ vec4 m = modelViewMatrix * instanceMatrix * vec4(position,1.0); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = normalize(-m.xyz); p = position; gl_Position = projectionMatrix * m; }",
      fragmentShader: "precision highp float; varying vec3 n; varying vec3 e; varying vec3 p; void main(){ float d = max(dot(normalize(n), e), 0.0); float f = pow(1.0 - d, 1.5); vec3 c = mix(vec3(0.50,0.62,0.98), vec3(0.09,0.20,0.62), f); float nu = smoothstep(0.42, 0.10, abs(p.x)) * (0.72 + 0.28 * sin(p.x * 34.0 + p.y * 18.0)); c = mix(c, vec3(0.16,0.27,0.72), nu * 0.55 * d); c += pow(max(dot(normalize(n), normalize(vec3(-0.4,0.6,0.7))), 0.0), 24.0) * 0.5; gl_FragColor = vec4(c, 0.80 + f * 0.2); }" });
    const cells = new T.InstancedMesh(bg, bm, NB); cells.frustumCulled = false;
    // السوط: شريط يتموّج
    const tg = new T.PlaneGeometry(1.25, 0.034, 26, 1); tg.translate(-1.14, 0, 0); const ph = new Float32Array(NB); for (let i = 0; i < NB; i++) ph[i] = rnd() * 6.28; tg.setAttribute("ph", new T.InstancedBufferAttribute(ph, 1)); const tu = { t: { value: 0 } };
    const tails = new T.InstancedMesh(tg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: tu, vertexShader: "attribute float ph; uniform float t; varying float k; void main(){ vec3 p = position; k = clamp((-p.x - 0.5) / 1.25, 0.0, 1.0); p.y += sin(p.x * 9.0 + t * 15.0 + ph) * 0.11 * k; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p,1.0); }", fragmentShader: "varying float k; void main(){ gl_FragColor = vec4(0.12,0.24,0.68, 0.62 * (1.0 - k * 0.75)); }" }), NB); tails.frustumCulled = false;
    const pm = new T.InstancedMesh(new T.SphereGeometry(0.075, 14, 10), new T.MeshStandardMaterial({ roughness: 0.35 }), NP); pm.frustumCulled = false;
    scene.add(tails, cells, pm, new T.HemisphereLight("#ffffff", "#c8d4f0", 1.05)); const dl = new T.DirectionalLight("#fff", 0.55); dl.position.set(-3, 4, 6); scene.add(dl);
    for (let i = 0; i < NB; i++) B.push({ x: (rnd() - 0.5) * W * 2, y: (rnd() - 0.5) * H * 2, z: (rnd() - 0.5) * 2.4, a: rnd() * 6.28, v: 0.35 + rnd() * 0.5, w: 0, s: 0.75 + rnd() * 0.5, tm: rnd() * 3 });
    for (let i = 0; i < NP; i++) P.push({ x: (rnd() - 0.5) * W * 2.1, y: (rnd() - 0.5) * H * 2.1, z: (rnd() - 0.5) * 2, k: 0, d: rnd() * 6.28 });
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S3 = new T.Vector3(), ax = new T.Vector3(0, 0, 1), cG = new T.Color("#d99a1f"), cL = new T.Color("#1fa876"), cc = new T.Color(); let eaten = 0; const out = $("#ds-eat");
    return { scene, cam, size(w, h, sm) { this.sm = sm; shift(cam, w, h, sm, 0.12, 0.14); },
      tick(dt, t, s) {
        if (reduced) dt = 0; tu.t.value = t;
        B.forEach((b, i) => {
          b.tm -= dt; if (b.tm < 0) { b.w = (Math.random() - 0.5) * 2.6; b.tm = 0.6 + Math.random() * 2.2; }
          b.a += b.w * dt; b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt;
          if (b.x > W) b.x = -W; if (b.x < -W) b.x = W; if (b.y > H) b.y = -H; if (b.y < -H) b.y = H;
          Q.setFromAxisAngle(ax, b.a); M.compose(V.set(b.x, b.y, b.z), Q, S3.setScalar(b.s)); cells.setMatrixAt(i, M); tails.setMatrixAt(i, M);
        });
        P.forEach((p, i) => {
          p.x += Math.sin(t * 0.4 + p.d) * 0.05 * dt; p.y += Math.cos(t * 0.33 + p.d) * 0.05 * dt;
          if (!p.k) { for (const b of B) { const dx = p.x - b.x - Math.cos(b.a) * 0.4, dy = p.y - b.y - Math.sin(b.a) * 0.4; if (dx * dx + dy * dy < 0.09 * b.s && Math.abs(p.z - b.z) < 0.7) { p.k = 0.001; eaten++; break; } } }
          else { p.k += dt * 0.55; p.y += dt * 0.35; if (p.k >= 1) { p.k = 0; p.x = (Math.random() - 0.5) * W * 2; p.y = (Math.random() - 0.5) * H * 2; } }
          const z = p.k ? (p.k < 0.2 ? 1 + p.k * 3 : 1.6 * (1 - (p.k - 0.2) / 0.8)) : 1; M.compose(V.set(p.x, p.y, p.z), Q.identity(), S3.setScalar(Math.max(0.001, z))); pm.setMatrixAt(i, M); pm.setColorAt(i, cc.copy(cG).lerp(cL, ss(0, 0.15, p.k)));
        });
        cells.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = pm.instanceMatrix.needsUpdate = true; if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
        cam.position.set(0, 0, L(this.sm ? 13 : 8.4, this.sm ? 14 : 10, ss(4, 4.6, s)) - (1 - ss(3.4, 4, s)) * 3); cam.lookAt(0, 0, 0);
      }, off() { } };
  }

  /* ---------- الحلقة ---------- */
  const CUT = [[1.36, 1.66], [2.38, 2.66], [3.36, 3.64], [4.4, 4.72]], ROUND = [0, 0.35, 1, 1];
  function frame(now) {
    if (!vis || document.hidden) { G.raf = 0; return; }
    G.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (G.last || now)) / 1000); G.last = now; G.t += dt;
    stage += (target - stage) * (reduced ? 1 : Math.min(1, dt * 7)); if (Math.abs(target - stage) < 0.0008) stage = target;
    rail(stage); const s = stage;
    let i = 0; while (i < 4 && s > CUT[i][1]) i++;
    const tr = i < 4 && s > CUT[i][0] ? (s - CUT[i][0]) / (CUT[i][1] - CUT[i][0]) : 0;
    G.scenes.forEach((x, j) => { if (j !== i && !(tr && j === i + 1) && x.on) { x.on = false; x.off(); } });
    if (i > 3) { if (!G.blank) { G.blank = true; G.R.setRenderTarget(null); G.R.setClearColor(pageBg(), 1); G.R.clear(); } return; }
    G.blank = false;
    const A = G.scenes[i], Bn = G.scenes[i + 1]; A.on = true; A.tick(dt, G.t, s);
    if (!tr) { G.R.setRenderTarget(null); G.R.render(A.scene, A.cam); if (i === 0 && s > 0.5) G.scenes[1].load(); return; }
    G.R.setRenderTarget(G.rt[0]); G.R.render(A.scene, A.cam);
    if (Bn) { Bn.on = true; Bn.tick(dt, G.t, s); G.R.setRenderTarget(G.rt[1]); G.R.render(Bn.scene, Bn.cam); }
    const u = G.comp.u; u.a.value = G.rt[0].texture; u.b.value = G.rt[1].texture; u.flat.value = Bn ? 0 : 1; u.bg.value.set(pageBg()); u.t.value = tr; u.rdn.value = ROUND[i];
    G.R.setRenderTarget(null); G.R.render(G.comp.scene, G.comp.cam);
  }
  const pageBg = () => ECO.COL.ink0;
  function run() { init(); if (G && !G.raf) { G.last = 0; G.blank = false; G.raf = requestAnimationFrame(frame); } if (failed) { rail(target); } }

  /* ---------- نصوص حية داخل الفصول ---------- */
  async function facts() {
    const p = $("#ds-pass"); if (!p) return;
    try {
      const list = await K.sats(); let best = null;
      for (const s of list.filter(x => /Sentinel-2|Landsat/.test(x.name))) { const n = await K.nextPass(s, TIK[0], TIK[1], 10); if (n && (!best || n.t < best.t)) best = { t: n.t, name: s.name }; }
      if (!best) return;
      const upd = () => { let m = Math.max(0, Math.round((best.t - Date.now()) / 6e4)); const d = Math.floor(m / 1440); m -= d * 1440; const h = Math.floor(m / 60); m -= h * 60; p.innerHTML = `${ico("i-sat")}<span><b>${U.esc(best.name)}</b> يصوّر تكريت بعد <b class="num">${d ? (d === 1 ? "يوم و" : d === 2 ? "يومين و" : d + " أيام و") : ""}${h} س ${m} د</b></span>`; p.hidden = false; };
      upd(); setInterval(upd, 30000);
    } catch (e) { p.hidden = true; }
  }
  const ico = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

  function start() {
    let tick = false; const on = () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; measure(); if (failed) rail(target); }); } };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); window.addEventListener("hashchange", () => setTimeout(measure, 30));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && vis) run(); });
    measure(); stage = target; setTimeout(facts, 2500);
    root.addEventListener("click", e => { const b = e.target.closest("[data-ds-go]"); if (!b) return; const el = chs[+b.dataset.dsGo]; if (el) { if (ECO.motion && ECO.motion.lenis) ECO.motion.lenis.scrollTo(el.getBoundingClientRect().top + window.scrollY + el.offsetHeight / 2 - innerHeight / 2, { duration: 1.8 }); else el.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" }); } });
  }
  ECO.descent = { measure };
  ECO.views.home = { init() { }, show() { setTimeout(measure, 20); }, hide() { vis = false; header(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0)); else setTimeout(start, 0);
})();
