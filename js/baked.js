/* =====================================================================
   EcoBio AI — الجولة الواقعية: ضوء Blender Cycles على النموذج الذي تمشي فيه
   ملف الهندسة (assets/real/<مبنى>.mesh.gz) وصور الضوء والخامات مولّدة من
   tools/blender/bake.py وmats.py. الهندسة القديمة تبقى مخفية للاصطدام
   والضغط على الأجهزة، والمعروض هو النسخة المخبوزة الضوء.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, BASE = "assets/real/";
  let chunk = false;
  function agx() {
    if (chunk) return; chunk = true;
    THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", `
      vec3 agxCurve( vec3 x ) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232; }
      vec3 CustomToneMapping( vec3 color ) {
        color = mat3( 0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956 ) * ( color * toneMappingExposure );
        color = mat3( 0.856627, 0.137319, 0.111898, 0.095121, 0.761242, 0.076799, 0.048252, 0.101439, 0.811302 ) * color;
        color = clamp( ( log2( max( color, 1e-10 ) ) + 12.47393 ) / 16.5, 0.0, 1.0 );
        color = agxCurve( color );
        float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = l + ( pow( max( color, 0.0 ), vec3( 1.22 ) ) * 1.09 - l ) * 1.12;
        color = mat3( 1.127101, -0.141330, -0.141330, -0.110607, 1.157824, -0.110607, -0.016494, -0.016494, 1.251936 ) * color;
        color = pow( max( color, 0.0 ), vec3( 2.2 ) );
        return clamp( mat3( 1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187 ) * color, 0.0, 1.0 );
      }`);
  }
  async function unzip(url, onp) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status);
    const buf = new Uint8Array(await r.arrayBuffer()); onp && onp();
    if (buf[0] !== 0x1f || buf[1] !== 0x8b) return buf.buffer;           // فكّه المتصفح تلقائياً
    if (!window.DecompressionStream) throw new Error("no gzip");
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  /* لا أضواء حية على السطوح المخبوزة: ضوؤها من صورة الضوء، ولمعانها من صورة 360 مخفّفاً حيث الظل */
  function noLights(m) {
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader
        .replace("#include <lights_fragment_begin>", `GeometricContext geometry; geometry.position = - vViewPosition; geometry.normal = normal; geometry.viewDir = normalize( vViewPosition );
          vec3 iblIrradiance = vec3( 0.0 ), irradiance = vec3( 0.0 ), radiance = vec3( 0.0 ), clearcoatRadiance = vec3( 0.0 );`)
        .replace("#include <lights_fragment_maps>", `#ifdef USE_LIGHTMAP
          irradiance += texture2D( lightMap, vUv2 ).rgb * lightMapIntensity * PI;
          #endif
          #ifdef USE_ENVMAP
          radiance += getIBLRadiance( geometry.viewDir, geometry.normal, material.roughness ) * clamp( dot( irradiance, vec3( 0.28 ) ), 0.03, 1.4 );
          #endif`);
    };
    m.customProgramCacheKey = () => "baked1"; return m;
  }

  /* ---------------------------------------------------------------
     إسقاط صور Blender على الهندسة: كل سطح يأخذ لونه من أقرب صورتي 360
     تراه فعلاً (بفحص عمق)، وما لا تراه أي صورة يبقى على ضوئه المخبوز.
     فيرى الزائر الصورة المرندرة نفسها وهو يتحرك داخلها بحرية.
  --------------------------------------------------------------- */
  const PJ = { uPA: { value: null }, uPB: { value: null }, uDA: { value: null }, uDB: { value: null }, uCA: { value: null }, uCB: { value: null }, uW: { value: null } };
  function project(m, lit) {
    if (!PJ.uCA.value) { PJ.uCA.value = new THREE.Vector3(); PJ.uCB.value = new THREE.Vector3(); PJ.uW.value = new THREE.Vector2(); }
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = s => {
      prev && prev.call(m, s); Object.assign(s.uniforms, PJ);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
        .replace("#include <project_vertex>", "#include <project_vertex>\n#ifdef USE_INSTANCING\nvWP = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;\n#else\nvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n#endif\n" + (lit ? "vWN = mat3( modelMatrix ) * normal;" : "vWN = vec3( 0.0 );"));
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform sampler2D uPA, uPB; uniform samplerCube uDA, uDB; uniform vec3 uCA, uCB; uniform vec2 uW;
        vec2 pjUv( vec3 d ) { return vec2( atan( d.x, - d.z ) * 0.15915494 + 0.5, asin( clamp( d.y, - 1.0, 1.0 ) ) * 0.31830989 + 0.5 ); }
        float pjVis( samplerCube c, vec3 v, vec3 n ) { float l = length( v ); float s = textureCube( c, v ).r; float f = dot( n, n ) > 0.1 ? smoothstep( 0.02, 0.16, abs( dot( normalize( n ), v / l ) ) ) : 1.0; return ( 1.0 - smoothstep( s * 1.008 + 0.018, s * 1.015 + 0.048, l ) ) * f; }`)
        .replace("#include <encodings_fragment>", `#include <encodings_fragment>
        { vec3 a = vWP - uCA, b = vWP - uCB; float wa = uW.x > 0.0 ? uW.x * pjVis( uDA, a, vWN ) : 0.0, wb = uW.y > 0.0 ? uW.y * pjVis( uDB, b, vWN ) : 0.0, w = wa + wb;
          if ( w > 0.0 ) { vec3 c = ( texture2D( uPA, pjUv( normalize( a ) ) ).rgb * wa + texture2D( uPB, pjUv( normalize( b ) ) ).rgb * wb ) / w; gl_FragColor.rgb = mix( gl_FragColor.rgb, c, smoothstep( 0.0, 0.12, w ) ); } }`);
    };
    const k = m.customProgramCacheKey; m.customProgramCacheKey = () => "pj2" + (lit ? "L" : "B") + (m.isMeshStandardMaterial ? "S" : "b"); return m;
  }
  function projector(D, st, scene, hide, V, small, vis) {
    const R = st.renderer, L = new THREE.TextureLoader(), C = new Map(), busy = new Set(), blk = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blk.needsUpdate = true;
    const e0 = new THREE.WebGLCubeRenderTarget(1); PJ.uPA.value = PJ.uPB.value = blk; PJ.uDA.value = PJ.uDB.value = e0.texture; PJ.uW.value.set(0, 0);
    const dm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Vector3() } }, vertexShader: "varying vec3 w; void main() { vec4 p = vec4( position, 1.0 );\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\np = modelMatrix * p; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader: "varying vec3 w; uniform vec3 c; void main() { gl_FragColor = vec4( distance( w, c ), 0.0, 0.0, 1.0 ); }" });
    // خريطة العمق تُرسم وجهاً في كل إطار حتى لا يتوقف المشي عند تبديل الصور
    const jobs = [], back = new THREE.Mesh(new THREE.SphereGeometry(250, 16, 12), dm), cl = new THREE.Color();
    const depthStep = () => {
      const j = jobs[0]; if (!j) return; const cc = j.cc, hs = [];
      hide().forEach(o => { if (o.visible) { o.visible = false; hs.push(o); } }); const undo = vis.forDepth(cc.position), fog = scene.fog, ca = R.getClearAlpha(); R.getClearColor(cl); R.setClearColor(0xffffff, 1);
      back.position.copy(cc.position); scene.add(back); dm.uniforms.c.value.copy(cc.position); scene.overrideMaterial = dm; scene.fog = null;
      R.setRenderTarget(j.rt, j.i); R.clear(); R.render(scene, cc.children[j.i]); R.setRenderTarget(null);
      scene.overrideMaterial = null; scene.fog = fog; R.setClearColor(cl, ca); scene.remove(back); undo(); hs.forEach(o => (o.visible = true));
      if (++j.i === 6) { jobs.shift(); j.done(j.rt); }
    };
    const depth = (p, done) => { const rt = new THREE.WebGLCubeRenderTarget(small ? 384 : 768, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), cc = new THREE.CubeCamera(0.04, 260, rt); cc.position.set(p.p[0], p.p[1], p.p[2]); cc.updateMatrixWorld(true); jobs.push({ rt, cc, i: 0, done }); };
    // فكّ الصورة خارج الخيط الرئيسي حيث يدعمه المتصفح
    const picture = (url, ok, no) => {
      const plain = () => L.load(url, ok, undefined, no); if (!window.createImageBitmap || !window.fetch) return plain();
      fetch(url).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" })).then(b => { const x = new THREE.Texture(b); x.flipY = false; x.needsUpdate = true; ok(x); }).catch(plain);
    };
    const get = p => {
      if (C.has(p.id)) { const c = C.get(p.id); c.t = performance.now(); return c; }
      if (busy.has(p.id) || busy.size > 1) return null; busy.add(p.id);
      picture(BASE + p.img + (small ? "-s" : "") + ".webp" + V, t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; R.initTexture(t); depth(p, rt => { C.set(p.id, { tex: t, rt, t: performance.now() }); busy.delete(p.id);
        while (C.size > (small ? 4 : 7)) { let o = null; C.forEach((c, k) => { if (k !== A && k !== B && (!o || c.t < C.get(o).t)) o = k; }); if (!o) break; const c = C.get(o); c.tex.dispose(); if (c.tex.image && c.tex.image.close) c.tex.image.close(); c.rt.dispose(); C.delete(o); } }); }, () => setTimeout(() => busy.delete(p.id), 4000)); return null;
    };
    let A = null, B = null, wa = 0, wb = 0; const by = id => D.panos.find(p => p.id === id);
    const room = c => { const l = c.y > D.fh + 0.4 ? 1 : 0; if (c.y < 2 * D.fh) for (const q of D.exp) if (q[0] === l && c.x >= q[1] && c.x <= q[2] && c.z >= q[3] && c.z <= q[4]) return q; return null; };
    return dt => {
      depthStep(); const c = st.camera.position, r = room(c), lv = c.y > D.fh + 0.4 ? 1 : 0;
      const rank = D.panos.map(p => { const d = Math.hypot(p.p[0] - c.x, (p.p[1] - c.y) * 2, p.p[2] - c.z), pr = p.r || (p.r = room({ x: p.p[0], y: p.p[1], z: p.p[2] }) || 1); return [d + (Math.abs(p.p[1] - c.y) > 2.2 ? 60 : 0) + (pr !== (r || 1) ? 4 : 0), p, d]; }).sort((x, y) => x[0] - y[0]);
      const got = rank.slice(0, 4).filter(q => q[0] < 40).map(q => [get(q[1]), q[1], q[2]]).filter(q => q[0]).slice(0, 2);
      if (rank[4] && rank[4][0] < 14) get(rank[4][1]);
      const set = (s, q) => { PJ["uP" + s].value = q[0].tex; PJ["uD" + s].value = q[0].rt.texture; PJ["uC" + s].value.fromArray(q[1].p); };
      const off = s => { PJ["uP" + s].value = blk; PJ["uD" + s].value = e0.texture; };
      // كل خانة تحتفظ بصورتها ما دامت مختارة، والوزن ينتقل بنعومة فلا يقفز اللون
      const want = got.map(q => q[1].id); let tA = 0, tB = 0; const W = d => 1 / (d * d + 0.12);
      if (!want.includes(A) && wa < 0.01) { const n = got.find(q => q[1].id !== B); A = n ? n[1].id : null; n ? set("A", n) : off("A"); }
      if (!want.includes(B) && wb < 0.01) { const n = got.find(q => q[1].id !== A); B = n ? n[1].id : null; n ? set("B", n) : off("B"); }
      const ga = got.find(q => q[1].id === A), gb = got.find(q => q[1].id === B); if (ga) tA = W(ga[2]); if (gb) tB = W(gb[2]); const s = tA + tB || 1; tA /= s; tB /= s;
      const k = Math.min(1, dt * 6); wa += (tA - wa) * k; wb += (tB - wb) * k; if (wa < 0.004) wa = 0; if (wb < 0.004) wb = 0; PJ.uW.value.set(ECO.baked.off ? 0 : wa, ECO.baked.off ? 0 : wb);
      ECO.baked.dbg = { A, B, wa, wb, loaded: [...C.keys()] };
    };
  }

  async function apply(kind, o) {
    const { st, scene, layers, stage } = o, D = (ECO.BAKED || {})[kind]; if (!D || !st) return false;
    const old = [], sky = []; let owner = null;
    scene.traverse(m => { if (m.userData && m.userData.device === "owner") owner = m; });
    scene.traverse(m => { if (!m.isMesh) return; let p = m; while (p) { if (p === owner && owner) return; p = p.parent; } m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); (m.material.side === THREE.BackSide && m.geometry.boundingSphere.radius > 200 ? sky : old).push(m); });
    const note = document.createElement("div"); note.className = "bk-load"; note.setAttribute("role", "status"); note.innerHTML = "<i></i><span>تُحمَّل الإضاءة الواقعية</span>"; stage.appendChild(note);
    const lbl = note.querySelector("span");
    try {
      agx();
      const small = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) <= 4 || st.renderer.capabilities.maxTextureSize < 4096, V = "?v=" + D.v;
      const L = new THREE.TextureLoader(), mg = new THREE.LoadingManager(), L2 = new THREE.TextureLoader(mg), aniso = Math.min(8, st.renderer.capabilities.getMaxAnisotropy());
      const load = (n, srgb = true) => new Promise((ok, no) => L.load(BASE + n + V, t => { if (srgb) t.encoding = THREE.sRGBEncoding; ok(t); }, undefined, no));
      let done = 0; const step = () => { lbl.textContent = "تُحمَّل الإضاءة الواقعية " + Math.round(++done / 7 * 100) + "٪"; };
      const lm = {}, G = Object.keys(D.lm);
      const [buf, envIn, envOut, skyT] = await Promise.all([unzip(BASE + D.mesh + V, step), load(D.envIn).then(t => (step(), t)), load(D.envOut).then(t => (step(), t)), load(D.sky).then(t => (step(), t)),
        ...G.map(g => load(D.lm[g].img + (small ? "-s" : "") + ".webp").then(t => { t.flipY = true; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; lm[g] = t; step(); }))]);
      const pm = new THREE.PMREMGenerator(st.renderer), pmr = t => { t.mapping = THREE.EquirectangularReflectionMapping; const r = pm.fromEquirectangular(t).texture; t.dispose(); return r; };
      const eIn = pmr(envIn), eOut = pmr(envOut); pm.dispose();
      const dv = new DataView(buf), hl = dv.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), B0 = 4 + hl;
      const dq = (off, n, k, mn, sc) => { const a = new Uint16Array(buf, B0 + off, n * k), r = new Float32Array(n * k); for (let i = 0; i < a.length; i++) r[i] = a[i] / 65535 * sc[i % k] + mn[i % k]; return new THREE.BufferAttribute(r, k); };
      const tex = {}, MC = {};
      const map = (M, k) => {
        const key = M.map + "|" + (M.mir || 0) + "|" + JSON.stringify(M.rep || M.tile || ""); if (tex[key]) return tex[key];
        const t = L2.load(BASE + M.map + V); t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso; const w = M.mir ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; t.wrapS = t.wrapT = w;
        if (M.tile) t.repeat.set(1 / (M.tile[0] || M.tile), 1 / (M.tile[1] || M.tile));
        else if (Array.isArray(M.rep)) { t.offset.set(M.rep[0][0], M.rep[0][1]); t.repeat.set(M.rep[1][0], M.rep[1][1]); }
        return (tex[key] = t);
      };
      const mat = (name, g) => {
        const id = name + "|" + g; if (MC[id]) return MC[id]; const M = D.mats[name] || { c: [0.7, 0.7, 0.7], r: 0.6, m: 0 }, out = g === "OUT", k = D.lm[g].k, c = new THREE.Color(1, 1, 1); if (M.c) c.setRGB(M.c[0], M.c[1], M.c[2]);
        let m;
        if (M.e) m = project(new THREE.MeshBasicMaterial({ color: c.multiplyScalar(M.s), side: THREE.DoubleSide }), false);
        else if (M.g || M.t) m = noLights(new THREE.MeshStandardMaterial({ color: M.g ? 0x0a1012 : c, transparent: true, opacity: M.g ? U.clamp(1.04 - (M.c[0] + M.c[1] + M.c[2]) / 3, 0.1, 0.75) : 0.6, roughness: 0.04, metalness: 0, envMap: out ? eOut : eIn, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, lightMap: lm[g], lightMapIntensity: k }));
        else if (small && !(M.m > 0.5)) m = project(new THREE.MeshBasicMaterial({ color: c, map: M.map ? map(M, name) : null, lightMap: lm[g], lightMapIntensity: k * Math.PI, side: M.a || /^x\d|leaf|sign|plate/i.test(name) ? THREE.DoubleSide : THREE.FrontSide, alphaTest: M.a ? 0.4 : 0 }), true);
        else m = project(noLights(new THREE.MeshStandardMaterial({ color: c, map: M.map ? map(M, name) : null, roughness: M.r, metalness: M.m > 0.5 ? 0.9 : 0, envMap: out ? eOut : eIn, envMapIntensity: M.m > 0.5 ? 1.5 : 0.75, lightMap: lm[g], lightMapIntensity: k, side: M.a || /^x\d|leaf|sign|plate/i.test(name) ? THREE.DoubleSide : THREE.FrontSide, alphaTest: M.a ? 0.4 : 0 })), true);
        return (MC[id] = m);
      };
      const add = [], glassy = [], chunks = [], trees = [];
      /* كل خامة تُقسم مربعات، وتُفصل القطع الصغيرة (الأثاث وتفاصيله) عن الجدران:
         لا يُرسم إلا ما هو قريب أو أمام النظر */
      const regOf = (x, y, z, l) => { for (let i = 0; i < D.exp.length; i++) { const q = D.exp[i]; if (q[0] === l && x >= q[1] - 0.1 && x <= q[2] + 0.1 && z >= q[3] - 0.1 && z <= q[4] + 0.1) return i; } return -1; };
      H.parts.forEach(p => {
        const nm = new Int8Array(buf, B0 + p.o[1], p.n * 3), no = new Int8Array(p.n * 4); for (let i = 0; i < p.n; i++) { no[i * 4] = nm[i * 3]; no[i * 4 + 1] = nm[i * 3 + 1]; no[i * 4 + 2] = nm[i * 3 + 2]; }
        const pos = dq(p.o[0], p.n, 3, p.mn, p.sc), nor = new THREE.BufferAttribute(no, 4, true), uv = dq(p.o[2], p.n, 2, p.un, p.us), uv2 = new THREE.BufferAttribute(new Uint16Array(buf, B0 + p.o[3], p.n * 2), 2, true), P = pos.array;
        const I = p.b ? new Uint32Array(buf, B0 + p.o[4], p.i) : new Uint16Array(buf, B0 + p.o[4], p.i), M = mat(H.mats[p.m], p.g), bk = new Map();
        for (let i = 0; i < I.length; i += 3) {
          const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
          const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
          const cs = p.g === "OUT" ? (ar < 0.09 ? 20 : 34) : ar < 0.09 ? 9 : 18, key = Math.floor(x / cs) + "," + Math.floor(z / cs) + (ar < 0.09 ? "d" : "w"); let e = bk.get(key); if (!e) bk.set(key, (e = { ix: [], d: ar < 0.09 })); e.ix.push(I[i], I[i + 1], I[i + 2]);
        }
        const lay = (layers && (layers[p.l] || (p.g === "OUT" && !p.l ? layers.site : layers[p.mn[1] > D.fh - 0.1 ? "s1" : "s0"]))) || scene;
        bk.forEach(e => {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", pos); g.setAttribute("normal", nor); g.setAttribute("uv", uv); g.setAttribute("uv2", uv2); g.setIndex(new THREE.BufferAttribute(p.b ? new Uint32Array(e.ix) : new Uint16Array(e.ix), 1));
          const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; e.ix.forEach(i => { for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } });
          g.boundingSphere = new THREE.Sphere(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 0.01);
          const m = new THREE.Mesh(g, M); m.matrixAutoUpdate = false; m.raycast = () => {}; if (M.transparent) { m.renderOrder = 2; glassy.push(m); } add.push([lay, m]); chunks.push({ m, c: g.boundingSphere.center, r: g.boundingSphere.radius, d: e.d, g: p.g });
        });
      });
      const vis = {
        at: null, all: false,
        update(c, force) {
          const top = c.y > 2 * D.fh + 0.6; if (!force && this.at && this.all === top && this.at.distanceToSquared(c) < 0.16) return; this.at = (this.at || new THREE.Vector3()).copy(c); this.all = top;
          const lv = c.y > D.fh + 0.4 ? "L1" : "L0", inn = regOf(c.x, c.y, c.z, lv === "L1" ? 1 : 0) >= 0, R1 = small ? 8 : 12;
          chunks.forEach(k => { const s = c.distanceTo(k.c) - k.r; k.m.visible = top || (k.g === "OUT" ? !k.d || s < (small ? 26 : 45) : k.g !== lv && inn ? s < 4.5 : !k.d || s < (inn ? R1 : 9)); });
          trees.forEach(k => { const s = c.distanceTo(k.m.position), f = (small ? 0.5 : 0.85) * (s < 14 ? 1 : s < 28 ? 0.6 : 0.32) * (inn ? 0.6 : 1); k.m.visible = s < (inn ? 45 : 90); k.m.geometry.setDrawRange(0, Infinity); k.n = k.b + Math.floor((k.t - k.b) * f / 3) * 3; });
        },
        forDepth(c) { const s = []; const inn = c.y > 0.9 && regOf(c.x, c.y, c.z, c.y > D.fh + 0.4 ? 1 : 0) >= 0, set = (m, v) => { if (m.visible !== v) { s.push([m, m.visible]); m.visible = v; } }; chunks.forEach(k => set(k.m, c.distanceTo(k.c) - k.r < (k.d ? 14 : 60))); trees.forEach(k => { if (inn) set(k.m, false); }); return () => s.forEach(q => (q[0].visible = q[1])); }
      };
      const tm = project(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color().setScalar(D.leaf || 1) }), false);
      H.trees.forEach(p => {
        const g = new THREE.BufferGeometry(), a = new Uint8Array(buf, B0 + p.o[1], p.n * 3), c = new Float32Array(p.n * 3); for (let i = 0; i < a.length; i++) c[i] = Math.pow(a[i] / 255, 2.2);
        g.setAttribute("position", dq(p.o[0], p.n, 3, p.mn, p.sc)); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, B0 + p.o[2], p.i), 1));
        // الجذع أولاً ثم الأوراق، فتقليل المدى يخفف الأوراق البعيدة فقط
        const ix = g.index.array, green = i => c[i * 3 + 1] > c[i * 3] * 1.05 || c[i * 3] > c[i * 3 + 1] * 1.6; let bark = 0; while (bark < ix.length && !green(ix[bark])) bark += 3;
        g.computeBoundingSphere(); p.t.forEach(q => { const m = new THREE.Mesh(g, tm), k = { m, b: bark, t: ix.length, n: ix.length }; m.position.set(q[0], q[1], q[2]); m.rotation.y = q[3]; m.scale.setScalar(q[4]); m.raycast = () => {}; m.onBeforeRender = () => g.setDrawRange(0, k.n); add.push([/^posy/.test(p.k) && layers ? layers.s1 : (layers && layers.site) || scene, m]); if (!/^posy/.test(p.k)) trees.push(k); });
      });
      // عشب حقيقي قرب المشاهد فقط، يتبعه وهو يمشي
      if (H.grass && H.grass.length) {
        const nb = small ? 40 : 95, N = Math.min(H.grass.length, small ? 150 : 520), pv = [], cv = [], r = U.rng ? U.rng("grass") : Math.random;
        for (let i = 0; i < nb; i++) { const x = r() * 0.5, z = -r() * 0.5, a = r() * 6.28, h = 0.035 + r() * 0.05, w = 0.004, dx = Math.cos(a) * w, dz = Math.sin(a) * w, b = h * (0.2 + r() * 0.5), g = 0.75 + r() * 0.5; pv.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a + 1.4) * b, h, z + Math.sin(a + 1.4) * b); cv.push(0.05 * g, 0.085 * g, 0.02 * g, 0.05 * g, 0.085 * g, 0.02 * g, 0.2 * g, 0.3 * g, 0.075 * g); }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pv, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cv, 3));
        const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), N), M4 = new THREE.Matrix4(), lit = new THREE.Color(1.15, 1.12, 1), dark = new THREE.Color(0.3, 0.36, 0.42); im.frustumCulled = false; im.raycast = () => {}; im.count = 0;
        let lx = 1e9, lz = 1e9; im.onBeforeRender = (R, S, cam) => {
          const c = cam.position; if (Math.hypot(c.x - lx, c.z - lz) < 1.2) return; lx = c.x; lz = c.z;
          const near = H.grass.map(q => [(q[0] - lx) ** 2 + (q[2] - lz) ** 2, q]).filter(q => q[0] < 200).sort((a, b) => a[0] - b[0]).slice(0, N); im.count = near.length;
          near.forEach(([, q], i) => { im.setMatrixAt(i, M4.makeTranslation(q[0], q[1], q[2])); im.setColorAt(i, q[3] ? lit : dark); }); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        };
        im.count = 1; im.setMatrixAt(0, M4.makeTranslation(0, -50, 0)); im.setColorAt(0, lit); add.push([(layers && layers.site) || scene, im]);
      }
      // التبديل دفعة واحدة
      const hid = {}, H0 = s => hid[s] || (hid[s] = new THREE.MeshBasicMaterial({ visible: false, side: s }));
      old.forEach(m => { const a = Array.isArray(m.material) ? m.material[0] : m.material; m.material = H0(a.side); });
      add.forEach(([p, m]) => p.add(m));
      sky.forEach(m => { m.material = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }); m.scale.x = -1; m.rotation.y = Math.PI / 2; m.renderOrder = -1; });
      const R = st.renderer; R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 1;
      if (scene.fog) { scene.fog.color.setRGB(0.42, 0.55, 0.68); scene.fog.near = 90; scene.fog.far = 420; }
      if (owner) owner.traverse(m => { if (m.isMesh) [].concat(m.material).forEach(a => { if (a._bk) return; a._bk = 1; a.color && a.color.convertSRGBToLinear(); if (a.map) a.map.encoding = THREE.sRGBEncoding; a.toneMapped = false; a.needsUpdate = true; }); });
      // العين تتكيّف: تعريض كل غرفة من متوسط ضوئها، وينتقل بنعومة
      const pj = D.panos && D.panos.length ? projector(D, st, scene, () => glassy.concat(sky, owner ? [owner] : [], scene.children.filter(m => m.isSprite || (m.isMesh && m.geometry.type === "RingGeometry"))), V, small, vis) : null;
      /* الدقة تتبع سرعة الجهاز: تنزل إذا بطأ وترتفع إذا ارتاح، والمشهد الساكن يُرسم أقل فلا يسخن الهاتف */
      const cap = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.75); let ratio = Math.min(cap, small ? 1.25 : 1.5), lt = 0, sum = 0, cnt = 0, hold = 0, still = 0, skip = 0; const lq = new THREE.Quaternion(), lp = new THREE.Vector3(); R.setPixelRatio(ratio); st.resize();
      const pace = c => {
        const n = performance.now(), d = n - lt; lt = n; const w = PJ.uW.value, key = w.x + w.y * 7, same = lp.distanceToSquared(c) < 1e-8 && 1 - Math.abs(lq.dot(st.camera.quaternion)) < 1e-9 && pace.k === key; lp.copy(c); lq.copy(st.camera.quaternion); pace.k = key; still = same ? still + 1 : 0; st.skip = still > 70 && ++skip % 5 !== 0;
        if (still > 2 || d > 140) return; sum += d; if (++cnt < 40) return; const a = sum / cnt; sum = cnt = 0; let r = ratio;
        if (a > 25) { r = Math.max(small ? 0.75 : 0.8, ratio * (a > 40 ? 0.72 : 0.86)); hold = n + 12000; } else if (a < 17.5 && n > hold) r = Math.min(cap, ratio * 1.12);
        if (Math.abs(r - ratio) > 0.02) { ratio = r; R.setPixelRatio(r); st.resize(); }
        ECO.baked.perf = { ms: +a.toFixed(1), ratio: +ratio.toFixed(2) };
      };
      vis.update(st.camera.position, true); ECO.baked.vis = vis;
      if (D.exp) { const tk = st.tick; let ex = D.eo || 1; st.tick = (dt, tt) => { tk && tk(dt, tt); const c = st.camera.position, l = c.y > D.fh + 0.4 ? 1 : 0; let w = D.eo || 1; if (c.y < 2 * D.fh) for (const q of D.exp) if (q[0] === l && c.x >= q[1] && c.x <= q[2] && c.z >= q[3] && c.z <= q[4]) { w = q[5]; break; } ex += (w - ex) * Math.min(1, dt * 3); R.toneMappingExposure = ex; vis.update(c); if (pj) pj(dt); pace(c); }; }
      stage.classList.add("is-baked"); note.remove(); ECO.baked.ready[kind] = true; return true;
    } catch (e) { console.warn("baked", e); note.remove(); return false; }
  }
  ECO.baked = { apply, ready: {} };
})();
