/* =====================================================================
   EcoBio AI — عدّة الأرض: كرة أرضية واقعية مشتركة بين واجهة الرئيسية (dive.js) و«الأرض الآن»
   - سطح الأرض: NASA Blue Marble محلياً، وفوقه صورة الأمس الحقيقية من GIBS.
   - الليل والنهار: اتجاه الشمس محسوب للحظة نفسها، وأضواء المدن ليلاً.
   - الأقمار: عناصر مداراتها اليومية (data/live/tle.json) بنموذج SGP4.
   الإحداثيات: x = cos φ sin λ، y = sin φ، z = cos φ cos λ (الأرض ثابتة).
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, D2R = Math.PI / 180, RE = 6371;
  if (!window.THREE) return;
  const T = window.THREE;
  const K = ECO.earth = { RE };
  const small = () => Math.min(window.innerWidth, window.innerHeight) < 620;
  K.small = small;

  K.ll2v = (lat, lon, r = 1) => new T.Vector3(r * Math.cos(lat * D2R) * Math.sin(lon * D2R), r * Math.sin(lat * D2R), r * Math.cos(lat * D2R) * Math.cos(lon * D2R));

  /* موضع الشمس (ميل الشمس وخط الطول العمودي) بخوارزمية NOAA المبسطة */
  K.sun = (t = new Date()) => {
    const d = t.getTime() / 864e5 + 2440587.5 - 2451545.0, g = (357.529 + 0.98560028 * d) * D2R, q = 280.459 + 0.98564736 * d;
    const Lm = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R, e = (23.439 - 0.00000036 * d) * D2R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(Lm), Math.cos(Lm)) / D2R, dec = Math.asin(Math.sin(e) * Math.sin(Lm)) / D2R;
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24) * 15;
    let lon = ra - gmst; lon = ((lon + 540) % 360 + 360) % 360 - 180;
    return { lat: dec, lon };
  };
  K.sunElev = (t, lat, lon) => { const s = K.sun(t); return Math.asin(K.ll2v(lat, lon).dot(K.ll2v(s.lat, s.lon))) / D2R; };

  /* ---------- NASA GIBS (WMS) ---------- */
  K.day = n => { const d = new Date(Date.now() - n * 864e5); return d.toISOString().slice(0, 10); };
  K.gibs = (layer, date, { bbox = [-180, -90, 180, 90], w = 2048, h = 1024, png = false } = {}) =>
    `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326&STYLES=&LAYERS=${layer}&BBOX=${bbox.join(",")}&WIDTH=${w}&HEIGHT=${h}&FORMAT=image/${png ? "png&TRANSPARENT=true" : "jpeg"}${date ? `&TIME=${date}` : ""}`;

  const cache = new Map();
  K.image = (url, ms = 30000) => {
    if (!cache.has(url)) {
      const p = new Promise((ok, no) => {
        const im = new Image(); im.crossOrigin = "anonymous";
        const t = setTimeout(() => { im.src = ""; no(new Error("timeout")); }, ms);
        im.onload = () => { clearTimeout(t); ok(im); }; im.onerror = () => { clearTimeout(t); no(new Error("image")); };
        im.src = url;
      });
      p.catch(() => cache.delete(url)); cache.set(url, p);
      if (cache.size > 60) cache.delete(cache.keys().next().value);
    }
    return cache.get(url);
  };
  K.texture = async (url, ms) => { const im = await K.image(url, ms), t = new T.Texture(im); t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };

  /* ---------- الأقمار ---------- */
  K.nice = n => n.replace(/^SENTINEL-/, "Sentinel-").replace(/^LANDSAT /, "Landsat ").replace(/^AQUA/, "Aqua").replace(/^TERRA/, "Terra");
  K.geo = (rec, t) => {
    const S = window.satellite; if (!S) return null;
    const pv = S.propagate(rec, t); if (!pv || !pv.position) return null;
    const g = S.eciToGeodetic(pv.position, S.gstime(t));
    return { lat: S.degreesLat(g.latitude), lon: S.degreesLong(g.longitude), h: g.height };
  };
  K.dist = (a1, o1, a2, o2) => { const p1 = a1 * D2R, p2 = a2 * D2R, dp = p2 - p1, dl = (o2 - o1) * D2R; return 2 * RE * Math.asin(Math.sqrt(Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };
  let satsP = null;
  K.sats = () => satsP || (satsP = ECO.live.get("tle.json").then(D => D.sats.map(o => {
    let rec = null; try { rec = window.satellite.json2satrec(o); } catch (e) { rec = null; }
    return rec ? { name: K.nice(o.OBJECT_NAME), rec, swath: o.SWATH_KM || 290, epoch: o.EPOCH } : null;
  }).filter(Boolean)).catch(e => { satsP = null; throw e; }));
  /* أول مرور نهاري يقع فيه المكان داخل عرض مسح القمر */
  K.nextPass = async (sat, lat, lon, days = 12) => {
    const half = sat.swath / 2, step = 60e3, from = Date.now(), end = from + days * 864e5; let a = null, b = null, n = 0;
    for (let t = from; t < end; t += step) {
      const g = K.geo(sat.rec, new Date(t)); if (!g) return null;
      const d = K.dist(g.lat, g.lon, lat, lon);
      if (a && b && a.d < b.d && a.d <= d && a.d < half + 400) {
        let best = a;
        for (let u = a.t - step; u <= a.t + step; u += 5e3) { const h = K.geo(sat.rec, new Date(u)), x = h && K.dist(h.lat, h.lon, lat, lon); if (x != null && x < best.d) best = { t: u, d: x }; }
        if (best.d <= half && K.sunElev(new Date(best.t), lat, lon) > 5) return best;
      }
      b = a; a = { t, d };
      if (++n % 1500 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return null;
  };

  /* ---------- الأرض ---------- */
  const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FS = `precision highp float;
    uniform sampler2D day, night, water, live, over; uniform float liveK, overK, dim, amb; uniform vec3 sun;
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
      float w = texture2D(water, vUv).r;
      vec3 d = pow(texture2D(day, vUv).rgb, vec3(1.12));
      d = mix(d, vec3(0.012, 0.11, 0.15) + d * vec3(0.22, 0.42, 0.50), w * 0.66);
      vec3 L = texture2D(live, vUv).rgb; float lm = max(L.r, max(L.g, L.b));
      d = mix(d, L * 1.04, liveK * smoothstep(0.03, 0.12, lm));
      float ndl = dot(N, sun), lit = smoothstep(-0.10, 0.30, ndl);
      vec3 nt = texture2D(night, vUv).rgb; float nl = dot(nt, vec3(0.3, 0.5, 0.2));
      vec3 col = d * mix(amb, 1.06, lit) * mix(vec3(0.50, 0.88, 1.02), vec3(1.0), lit);
      col += vec3(1.0, 0.76, 0.42) * pow(nl, 1.25) * 2.1 * (1.0 - lit);
      col += vec3(1.0, 0.92, 0.8) * w * pow(max(dot(reflect(-sun, N), V), 0.0), 42.0) * 0.4 * (1.0 - liveK * 0.7);
      col *= mix(1.0, dim, overK);
      vec4 o = texture2D(over, vUv); col = mix(col, o.rgb, o.a * overK);
      float f = pow(1.0 - max(dot(N, V), 0.0), 3.2);
      col += vec3(0.22, 0.72, 0.82) * f * (0.22 + 0.75 * lit);
      gl_FragColor = vec4(col, 1.0);
    }`;
  const AVS = `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const AFS = `precision highp float; uniform vec3 sun; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 V = normalize(cameraPosition - vW); float r = max(dot(-normalize(vN), V), 0.0);
      float a = pow(r * 1.55, 3.4); float lit = smoothstep(-0.45, 0.55, dot(normalize(vN), sun));
      gl_FragColor = vec4(mix(vec3(0.05,0.30,0.38), vec3(0.36,0.82,0.90), lit), clamp(a, 0.0, 1.0) * (0.25 + 0.75 * lit)); }`;

  const px = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, T.RGBAFormat); t.needsUpdate = true; return t; };
  K.make = (R = 1) => {
    const g = new T.Group(), sm = small(), blank = px(0, 0, 0, 0), seg = sm ? 72 : 112;
    const u = { day: { value: px(12, 48, 58, 255) }, night: { value: blank }, water: { value: blank }, live: { value: blank }, over: { value: blank },
      liveK: { value: 0 }, overK: { value: 0 }, dim: { value: 0.5 }, amb: { value: 0.16 }, sun: { value: new T.Vector3(0, 0, 1) } };
    const geom = new T.SphereGeometry(R, seg, seg / 2); geom.rotateY(-Math.PI / 2);
    const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS });
    const ball = new T.Mesh(geom, mat); g.add(ball);
    const air = new T.Mesh(new T.SphereGeometry(R * 1.16, 64, 48), new T.ShaderMaterial({ uniforms: { sun: u.sun }, vertexShader: AVS, fragmentShader: AFS, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    g.add(air);
    const put = (k, url) => K.texture(url).then(t => { u[k].value = t; }).catch(() => { /* تبقى الأرض بلونها الأساسي */ });
    const A = "assets/earth/";
    const ready = put("day", A + "day-2k.webp");
    put("night", A + "night-2k.webp"); put("water", A + "water-1k.webp");
    if (!sm) ready.then(() => K.texture(A + "day-4k.webp").then(t => { u.day.value = t; }).catch(() => { }));
    const E = { group: g, ball, air, u, R, ready,
      setSun(t) { const s = K.sun(t); u.sun.value.copy(K.ll2v(s.lat, s.lon)); return s; },
      /* صورة الأمس الحقيقية بالألوان الطبيعية */
      async goLive(date, layer = "VIIRS_NOAA20_CorrectedReflectance_TrueColor") {
        const s = small(), t = await K.texture(K.gibs(layer, date, { w: s ? 1536 : 2560, h: s ? 768 : 1280 }), 45000);
        u.live.value = t; E.liveTo = 1; return t;
      },
      tick(dt) { if (E.liveTo != null) u.liveK.value += (E.liveTo - u.liveK.value) * Math.min(1, dt * 1.6); if (E.overTo != null) u.overK.value += (E.overTo - u.overK.value) * Math.min(1, dt * 4); }
    };
    E.setSun(new Date());
    return E;
  };

  /* رقعة منحنية لمنطقة (صورة عالية الدقة فوق الكرة) بحواف تتلاشى */
  K.patch = (tex, [w, s, e, n], R) => {
    const NX = 40, NY = 40, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const v = K.ll2v(s + (n - s) * j / NY, w + (e - w) * i / NX, R); pos.push(v.x, v.y, v.z); uv.push(i / NX, j / NY); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex }, k: { value: 0 }, feather: { value: 0.08 }, gain: { value: 1.05 }, cut: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "precision highp float; uniform sampler2D map; uniform float k, feather, gain, cut; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); vec2 e = smoothstep(vec2(0.0), vec2(feather), vUv) * smoothstep(vec2(0.0), vec2(feather), 1.0 - vUv); float z = mix(1.0, smoothstep(0.02, 0.08, max(c.r, max(c.g, c.b))), cut); gl_FragColor = vec4(c.rgb * gain, c.a * e.x * e.y * k * z); }" });
    return new T.Mesh(g, m);
  };
  K.line = (pts, color, opacity = 1) => new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  K.stars = (n, r) => {
    const p = [], s = []; const rnd = ECO.util.rng("orbit");
    for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - z * z); p.push(r * q * Math.cos(a), r * z, r * q * Math.sin(a)); s.push(0.6 + rnd() * rnd() * 2.2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("s", new T.Float32BufferAttribute(s, 1));
    return new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { pr: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: "attribute float s; uniform float pr; varying float a; void main(){ a = s; gl_PointSize = max(1.0, s * pr); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying float a; void main(){ gl_FragColor = vec4(0.78,0.93,0.91, clamp(a * 0.34, 0.1, 0.85)); }" }));
  };
  /* مدار القمر على مدى دورة كاملة (بالإحداثيات الثابتة مع الأرض) */
  K.orbit = (sat, R, t0 = Date.now(), min = 99) => {
    const pts = []; for (let m = -min / 2; m <= min / 2; m += 0.75) { const g = K.geo(sat.rec, new Date(t0 + m * 60e3)); if (g) pts.push(K.ll2v(g.lat, g.lon, R * (1 + g.h / RE))); }
    return pts;
  };
})();
