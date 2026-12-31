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
        if (M.e) m = new THREE.MeshBasicMaterial({ color: c.multiplyScalar(M.s), side: THREE.DoubleSide });
        else if (M.g || M.t) m = noLights(new THREE.MeshStandardMaterial({ color: M.g ? 0x0a1012 : c, transparent: true, opacity: M.g ? U.clamp(1.04 - (M.c[0] + M.c[1] + M.c[2]) / 3, 0.1, 0.75) : 0.6, roughness: 0.04, metalness: 0, envMap: out ? eOut : eIn, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, lightMap: lm[g], lightMapIntensity: k }));
        else m = noLights(new THREE.MeshStandardMaterial({ color: c, map: M.map ? map(M, name) : null, roughness: M.r, metalness: M.m > 0.5 ? 0.9 : 0, envMap: out ? eOut : eIn, envMapIntensity: M.m > 0.5 ? 1.5 : 0.75, lightMap: lm[g], lightMapIntensity: k, side: M.a || /^x\d|leaf|sign|plate/i.test(name) ? THREE.DoubleSide : THREE.FrontSide, alphaTest: M.a ? 0.4 : 0 }));
        return (MC[id] = m);
      };
      const add = [];
      H.parts.forEach(p => {
        const g = new THREE.BufferGeometry(), nm = new Int8Array(buf, B0 + p.o[1], p.n * 3), no = new Float32Array(p.n * 3); for (let i = 0; i < nm.length; i++) no[i] = nm[i] / 127;
        g.setAttribute("position", dq(p.o[0], p.n, 3, p.mn, p.sc)); g.setAttribute("normal", new THREE.BufferAttribute(no, 3)); g.setAttribute("uv", dq(p.o[2], p.n, 2, p.un, p.us)); g.setAttribute("uv2", dq(p.o[3], p.n, 2, [0, 0], [1, 1]));
        g.setIndex(new THREE.BufferAttribute(p.b ? new Uint32Array(buf, B0 + p.o[4], p.i) : new Uint16Array(buf, B0 + p.o[4], p.i), 1)); g.computeBoundingSphere();
        const M = mat(H.mats[p.m], p.g), m = new THREE.Mesh(g, M); m.matrixAutoUpdate = false; if (M.transparent) m.renderOrder = 2; m.raycast = () => {};
        const lay = layers && (layers[p.l] || (p.g === "OUT" && !p.l ? layers.site : layers[p.mn[1] > D.fh - 0.1 ? "s1" : "s0"])); add.push([lay || scene, m]);
      });
      const tm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color().setScalar(D.leaf || 1) });
      H.trees.forEach(p => {
        const g = new THREE.BufferGeometry(), a = new Uint8Array(buf, B0 + p.o[1], p.n * 3), c = new Float32Array(p.n * 3); for (let i = 0; i < a.length; i++) c[i] = Math.pow(a[i] / 255, 2.2);
        g.setAttribute("position", dq(p.o[0], p.n, 3, p.mn, p.sc)); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, B0 + p.o[2], p.i), 1));
        const im = new THREE.InstancedMesh(g, tm, p.t.length), q = new THREE.Object3D(); p.t.forEach((t, i) => { q.position.set(t[0], t[1], t[2]); q.rotation.set(0, t[3], 0); q.scale.setScalar(t[4]); q.updateMatrix(); im.setMatrixAt(i, q.matrix); });
        im.frustumCulled = false; im.raycast = () => {}; add.push([/^posy/.test(p.k) && layers ? layers.s1 : (layers && layers.site) || scene, im]);
      });
      // عشب حقيقي قرب المشاهد فقط، يتبعه وهو يمشي
      if (H.grass && H.grass.length) {
        const nb = small ? 60 : 95, N = Math.min(H.grass.length, small ? 260 : 620), pv = [], cv = [], r = U.rng ? U.rng("grass") : Math.random;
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
      if (D.exp) { const tk = st.tick; let ex = 1; st.tick = (dt, tt) => { tk && tk(dt, tt); const c = st.camera.position, l = c.y > D.fh + 0.4 ? 1 : 0; let w = 1; if (c.y < 2 * D.fh) for (const q of D.exp) if (q[0] === l && c.x >= q[1] && c.x <= q[2] && c.z >= q[3] && c.z <= q[4]) { w = q[5]; break; } ex += (w - ex) * Math.min(1, dt * 3); R.toneMappingExposure = ex; }; }
      stage.classList.add("is-baked"); note.remove(); ECO.baked.ready[kind] = true; return true;
    } catch (e) { console.warn("baked", e); note.remove(); return false; }
  }
  ECO.baked = { apply, ready: {} };
})();
