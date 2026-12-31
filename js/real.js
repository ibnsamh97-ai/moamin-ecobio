/* =====================================================================
   EcoBio AI — المباني بالرندر الواقعي (Blender Cycles)
   خريطة طابق مرفوعة السقف تُضغط غرفها، وصورة 360 من داخل كل غرفة.
   النقاط والغرف وأسماؤها في js/real-data.js، والصور في assets/real.
   المحاور في الصور: وسط الصورة شمال، ويمينه شرق.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, D = ECO.REAL;
  if (!D) return;
  const BASE = "assets/real/", RAD = Math.PI / 180, esc = U.esc;
  const ic = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

  function mount(kind) {
    const root = document.getElementById("rl-" + kind), B = D[kind];
    if (!root || !B) return null;
    const outs = B.points.filter(p => p.out);
    root.innerHTML = `
      <div class="rl-bar"><div class="seg rl-tabs" role="group" aria-label="اختر الطابق">${outs.length ? `<button type="button" data-t="out">من الخارج</button>` : ""}${B.floors.map((f, i) => `<button type="button" data-t="${i}">${f.name}</button>`).join("")}</div></div>
      <div class="rl-stage" data-mode="plan">
        <div class="rl-plan"></div>
        <canvas class="rl-c" aria-label="صورة 360 درجة: اسحب للالتفات"></canvas>
        <div class="rl-hots"></div>
        <div class="rl-top"><button type="button" class="btn btn-sm rl-back">${ic("layers")}خريطة الطابق</button><strong class="rl-name" aria-live="polite"></strong><button type="button" class="btn icon-btn rl-full" aria-label="ملء الشاشة" title="ملء الشاشة">${ic("expand")}</button></div>
        <div class="rl-load" hidden><i></i><span>تُحمَّل الصورة</span></div>
        <div class="rl-hint" hidden>اسحب لتلتفت، واضغط على اسم الغرفة لتنتقل إليها</div>
      </div>
      <p class="rl-note faint">${B.note}</p>`;
    const q = s => root.querySelector(s), stage = q(".rl-stage"), plan = q(".rl-plan"), cv = q(".rl-c"), hots = q(".rl-hots"), load = q(".rl-load");
    const P = id => B.points.find(p => p.id === id);
    let floor = 0, cur = null, st = null, meshes = [], yaw = 0, pitch = 0, vy = 0, vp = 0, fov = 80, tFov = 80, fade = 1, token = 0, touched = false;
    const cache = new Map();

    /* ---------- الخريطة ---------- */
    function showPlan(i) {
      floor = i; cur = null; token++; stage.dataset.mode = "plan"; load.hidden = true; if (st) st.stop();
      const F = B.floors[i]; stage.style.setProperty("--ar", F.w + "/" + F.h);
      const box = r => { const xs = r.p.map(a => a[0]), ys = r.p.map(a => a[1]); return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2 }; };
      const has = F.rooms.filter(r => P(r.id));
      plan.innerHTML = `<div class="rl-pan"><div class="rl-img" style="aspect-ratio:${F.w}/${F.h}"><img src="${BASE + F.img}" width="${F.w}" height="${F.h}" alt="${esc(F.alt)}" decoding="async">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${has.map(r => `<polygon data-r="${r.id}" points="${r.p.map(a => a.join(",")).join(" ")}"/>`).join("")}</svg>
        ${has.map(r => { const c = box(r); return `<button type="button" class="rl-pin" data-r="${r.id}" style="left:${c.cx.toFixed(1)}%;top:${c.cy.toFixed(1)}%">${esc(r.short)}</button>`; }).join("")}</div></div>`;
      tabs(String(i));
      const pan = plan.firstElementChild; requestAnimationFrame(() => { pan.scrollLeft = (pan.scrollWidth - pan.clientWidth) / 2 * (getComputedStyle(pan).direction === "rtl" ? -1 : 1); });
    }
    const tabs = t => root.querySelectorAll(".rl-tabs button").forEach(b => { const on = b.dataset.t === t; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    plan.addEventListener("click", e => { const r = e.target.closest("[data-r]"); if (r) enter(r.dataset.r); });
    plan.addEventListener("pointerover", e => { const r = e.target.closest("[data-r]"), id = r && r.dataset.r; plan.querySelectorAll("[data-r]").forEach(x => x.classList.toggle("hov", x.dataset.r === id)); });

    /* ---------- صورة 360 ---------- */
    function ready() {
      if (st) return true;
      st = ECO.makeStage(cv, { fov, near: 0.1, far: 50, clear: 0x0a1a1f }); if (!st) return false;
      const geo = new THREE.SphereGeometry(10, 64, 40); geo.scale(-1, 1, 1); geo.rotateY(-Math.PI / 2);
      meshes = [0, 1].map(i => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false })); m.renderOrder = i; m.visible = false; st.scene.add(m); return m; });
      st.tick = tick; return true;
    }
    function tex(id) {
      if (cache.has(id)) return cache.get(id);
      const pr = new Promise((ok, no) => new THREE.TextureLoader().load(BASE + P(id).img, t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; ok(t); }, undefined, no));
      cache.set(id, pr); pr.catch(() => cache.delete(id));
      if (cache.size > 4) { const k = [...cache.keys()].find(x => x !== id && x !== cur); if (k) { cache.get(k).then(t => t.dispose()).catch(() => {}); cache.delete(k); } }
      return pr;
    }
    async function enter(id) {
      const p = P(id); if (!p || !ready()) return;
      const my = ++token, from = cur && P(cur); load.hidden = false; stage.classList.add("rl-busy");
      let t; try { t = await tex(id); } catch (e) { if (my !== token) return; load.hidden = true; stage.classList.remove("rl-busy"); U.toast && U.toast("تعذّر تحميل الصورة، تأكد من الإنترنت وحاول ثانيةً"); return; }
      if (my !== token) return;
      load.hidden = true; stage.classList.remove("rl-busy"); cur = id;
      // من غرفة لأخرى يبقى اتجاه النظر باتجاه الحركة؛ ومن الخريطة نبدأ بالاتجاه الأجمل للغرفة
      if (!from || p.keep === false || p.out !== from.out) { yaw = (90 - p.a) * RAD; pitch = 0; } else yaw = Math.atan2(p.x - from.x, p.y - from.y);
      meshes.reverse(); const [a, b] = meshes; b.renderOrder = 0; a.renderOrder = 1; a.material.map = t; a.material.needsUpdate = true; a.visible = true; a.material.opacity = 0; fade = 0;
      if (stage.dataset.mode === "plan") { b.visible = false; fov = 100; } else fov = tFov + 10; tFov = innerWidth < 700 ? 84 : 74;
      stage.dataset.mode = "pano"; q(".rl-name").textContent = p.name; tabs(p.out ? "out" : String(p.lvl)); if (!p.out) floor = p.lvl;
      hots.innerHTML = p.to.filter(P).map(k => `<button type="button" data-r="${k}">${esc(P(k).short)}</button>`).join("");
      q(".rl-hint").hidden = touched; st.start(); vy = U.reduced || touched ? 0 : 0.0016;
      p.to.filter(P).slice(0, 2).forEach(k => { const c = navigator.connection || {}; if (!c.saveData) setTimeout(() => { if (cur === id) tex(k).catch(() => {}); }, 1500); });
    }
    const v3 = window.THREE && new THREE.Vector3();
    function tick(dt) {
      yaw += vy; pitch = U.clamp(pitch + vp, -1.35, 1.35); if (touched) { vy *= 0.92; } vp *= 0.9;
      fov += (tFov - fov) * Math.min(1, dt * 5); const c = st.camera; c.fov = c.aspect < 0.8 ? U.clamp(fov, 30, 100) : fov; c.updateProjectionMatrix();
      c.lookAt(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      if (fade < 1) { fade = U.reduced ? 1 : Math.min(1, fade + dt * 1.8); meshes[0].material.opacity = fade; if (fade === 1) meshes[1].visible = false; }
      const p = P(cur); if (!p) return; const W = cv.clientWidth, H = cv.clientHeight; c.updateMatrixWorld();
      const used = [];
      [...hots.children].forEach(el => {
        const o = P(el.dataset.r); const d = Math.hypot(o.x - p.x, o.y - p.y) || 1, via = p.dir && p.dir[o.id];
        if (via != null) v3.set(Math.cos(via * RAD) * 5, -0.9, -Math.sin(via * RAD) * 5); else v3.set((o.x - p.x) / d * 5, -0.75, -(o.y - p.y) / d * 5);
        v3.applyMatrix4(c.matrixWorldInverse); const vis = v3.z < -0.4; v3.applyMatrix4(c.projectionMatrix);
        const x = (v3.x + 1) / 2 * W; let y = (1 - v3.y) / 2 * H; if (vis) { while (used.some(u => Math.abs(u[0] - x) < 90 && Math.abs(u[1] - y) < 40)) y += 42; used.push([x, y]); }
        el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; el.style.visibility = vis && x > -40 && x < W + 40 ? "visible" : "hidden";
      });
    }
    hots.addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (b) enter(b.dataset.r); });
    const ptr = new Map(); let pinch = 0;
    cv.addEventListener("pointerdown", e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (!touched) { touched = true; q(".rl-hint").hidden = true; } vy = vp = 0; pinch = 0; });
    cv.addEventListener("pointermove", e => {
      const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) tFov = fov = U.clamp(fov * pinch / d, 32, 98); pinch = d; return; }
      const k = fov * RAD / cv.clientHeight; yaw -= dx * k; pitch = U.clamp(pitch + dy * k, -1.35, 1.35); vy = -dx * k * 0.6; vp = dy * k * 0.4;
    });
    const up = e => { ptr.delete(e.pointerId); pinch = 0; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", e => { e.preventDefault(); touched = true; vy = 0; tFov = U.clamp(tFov + e.deltaY * 0.04, 32, 98); }, { passive: false });
    cv.tabIndex = 0; cv.addEventListener("keydown", e => { const m = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (m) { e.preventDefault(); touched = true; vy = 0; yaw += m[0]; pitch = U.clamp(pitch + m[1], -1.35, 1.35); } });

    /* ---------- الأزرار ---------- */
    q(".rl-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; b.dataset.t === "out" ? enter(outs[0].id) : showPlan(+b.dataset.t); });
    q(".rl-back").addEventListener("click", () => showPlan(floor));
    const full = on => { stage.classList.toggle("full", on); document.body.classList.toggle("tour-lock", on); if (st) setTimeout(st.resize, 60); };
    q(".rl-full").addEventListener("click", () => full(!stage.classList.contains("full")));
    addEventListener("keydown", e => { if (e.key === "Escape" && stage.classList.contains("full")) full(false); });
    let shown = false;
    return {
      show(id) { if (id) { shown = true; enter(id); } else if (!shown) { shown = true; showPlan(0); } else if (cur && st) st.start(); },
      hide() { if (st) st.stop(); full(false); }, enter, state: () => ({ cur, floor, mode: stage.dataset.mode })
    };
  }

  const inst = {};
  ["campus", "deanery"].forEach(k => {
    const V = ECO.views[k]; if (!V || !document.getElementById("rl-" + k)) return;
    const s = V.show, h = V.hide; let want = null;
    V.show = function () { s && s.apply(this, arguments); inst[k] = inst[k] || mount(k); inst[k] && inst[k].show(want); want = null; };
    V.hide = function () { h && h.apply(this, arguments); inst[k] && inst[k].hide(); };
    inst["_" + k] = id => { want = id; };
  });
  /* رابط من أي صفحة: data-real="campus:g-env" */
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-real]"); if (!a) return; const [k, id] = a.dataset.real.split(":");
    if (inst["_" + k]) inst["_" + k](id);
  });
  ECO.real = inst;
})();
