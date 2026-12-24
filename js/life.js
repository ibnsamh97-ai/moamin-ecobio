/* =====================================================================
   EcoBio AI — «الحياة المسجّلة»: أنواع صلاح الدين ودجلة من سجلات GBIF
   المرفق العالمي لمعلومات التنوع الحيوي (GBIF) يجمع سجلات المتاحف والباحثين
   ومنصات الرصد مثل iNaturalist وeBird. نسأله عن مستطيل يغطي المحافظة.
   الصور بأسماء مصوّريها ورخصها كما وردت في السجل.
   ===================================================================== */
(function () {
  "use strict";
  const ECO = window.ECO, U = ECO.util, L = ECO.live, view = document.getElementById("view-life"); if (!view) return;
  const { ico, esc } = L, $ = s => view.querySelector(s), API = "https://api.gbif.org/v1", BOX = [42.5, 33.6, 44.8, 35.8];
  const POLY = `POLYGON((${BOX[0]} ${BOX[1]},${BOX[2]} ${BOX[1]},${BOX[2]} ${BOX[3]},${BOX[0]} ${BOX[3]},${BOX[0]} ${BOX[1]}))`;
  const CLS = { Aves: "طيور", Mammalia: "ثدييات", Squamata: "سحالٍ وأفاعٍ", Reptilia: "زواحف", Testudines: "سلاحف", Insecta: "حشرات", Magnoliopsida: "نباتات ثنائية الفلقة", Liliopsida: "نباتات أحادية الفلقة", Arachnida: "عنكبيات", Amphibia: "برمائيات", Actinopterygii: "أسماك", Teleostei: "أسماك", Gastropoda: "قواقع", Bivalvia: "محار", Agaricomycetes: "فطريات", Malacostraca: "قشريات", Pinopsida: "صنوبريات", Polypodiopsida: "سرخسيات", Trematoda: "ديدان مثقوبة", Glomeromycetes: "فطريات جذرية", Lecanoromycetes: "أشنات", Cestoda: "ديدان شريطية", Nematoda: "ديدان خيطية", Bryopsida: "حزازيات" };
  const IUCN = { LC: ["غير مهدد", "ok"], NT: ["قريب من التهديد", "warn"], VU: ["مهدد: معرّض للخطر", "warn"], EN: ["مهدد بالانقراض", "bad"], CR: ["مهدد بشدة", "bad"], DD: ["بيانات ناقصة", "none"] };
  // أسماء عربية ثابتة لأنواع شائعة ينقصها اسم عربي في GBIF أو اسمها الإنكليزي فيه خاطئ
  const AR = { "Phragmites australis": "القصب", "Passer domesticus": "العصفور الدوري", "Columba livia": "الحمام الجبلي", "Pelophylax ridibundus": "ضفدع المستنقعات" };
  const MON = ["ك2", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "ت1", "ت2", "ك1"];
  // الصور من iNaturalist وحدها: حقلية، وبحجم صغير يناسب الهاتف، وبرخصة واضحة
  const INAT = "50c9509d-22c7-4a22-a47d-8c48425ef4a7";
  const S = { cls: "", sp: null, map: null, lay: null, tok: 0 };
  const cache = new Map();
  /* أربعة طلبات معاً على الأكثر، ومحاولة ثانية بعد مهلة: GBIF يرفض الطلبات الكثيرة دفعة واحدة */
  const Q = []; let busy = 0;
  const pump = () => { while (busy < 4 && Q.length) { busy++; const [u, ok, no] = Q.shift(); const go = left => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { if (left) return new Promise(w => setTimeout(w, 1200)).then(() => go(left - 1)); throw e; }); go(2).then(ok, no).finally(() => { busy--; pump(); }); } };
  const get = (path, p = {}) => { const q = new URLSearchParams(p), u = `${API}${path}?${q}`; if (!cache.has(u)) { const x = new Promise((ok, no) => { Q.push([u, ok, no]); pump(); }); x.catch(() => cache.delete(u)); cache.set(u, x); } return cache.get(u); };
  const occ = p => get("/occurrence/search", Object.assign({ geometry: POLY, limit: 0 }, p));
  const facet = (j, f) => ((j.facets || []).find(x => x.field === f) || { counts: [] }).counts;

  async function head() {
    const j = await occ({ facet: "classKey", facetLimit: 14 }), sp = await occ({ facet: "speciesKey", facetLimit: 2000 }), y = await occ({ facet: "year", facetLimit: 400 }).catch(() => null);
    const ys = y ? facet(y, "YEAR").map(c => +c.name).filter(v => v > 1500) : [], n = facet(sp, "SPECIES_KEY").length;
    $("#lf-sum").innerHTML = `<b class="num">${U.fmt(j.count, 0)}</b> سجلاً لـ <b class="num">${U.fmt(n, 0)}</b> نوعاً${ys.length ? `، أقدمها سنة <b class="num">${Math.min(...ys)}</b>` : ""}`;
    const cl = await Promise.all(facet(j, "CLASS_KEY").slice(0, 12).map(async c => { const s = await get("/species/" + c.name).catch(() => null); return s && { key: c.name, n: c.count, name: CLS[s.canonicalName] || s.canonicalName }; }));
    const seen = {}; cl.filter(Boolean).forEach(c => { (seen[c.name] = seen[c.name] || { name: c.name, keys: [], n: 0 }).keys.push(c.key); seen[c.name].n += c.n; });
    $("#lf-cls").innerHTML = [{ name: "الكل", keys: [""], n: j.count }, ...Object.values(seen)].map((c, i) => `<button type="button" data-c="${c.keys.join(",")}" aria-pressed="${!i}">${esc(c.name)}<small>${U.fmt(c.n, 0)}</small></button>`).join("");
  }
  async function list() {
    const tok = ++S.tok, box = $("#lf-grid"), p = { mediaType: "StillImage", datasetKey: INAT, facet: "speciesKey", facetLimit: 24 }; if (S.cls) p.classKey = S.cls.split(",")[0];
    box.innerHTML = Array.from({ length: 8 }, () => `<div class="lf-c is-wait"><i></i></div>`).join("");
    let j; try { j = await occ(p); } catch (e) { if (tok === S.tok) box.innerHTML = `<p class="lf-off">تعذّر الاتصال بـ GBIF الآن، فلا نعرض قائمة بديلة. حاول بعد قليل.</p>`; return; } if (tok !== S.tok) return;
    const keys = facet(j, "SPECIES_KEY"); if (!keys.length) { box.innerHTML = `<p class="lf-off">لا صور حقلية لهذه المجموعة هنا بعد. قد تكون صورتك أول سجل مصوّر لها.</p>`; return; }
    box.innerHTML = keys.map(k => `<button type="button" class="lf-c is-wait" data-sp="${k.name}"><i></i></button>`).join("");
    await Promise.all(keys.map(async k => {
      const el = box.querySelector(`[data-sp="${k.name}"]`); try { const [o, v] = await Promise.all([occ({ speciesKey: k.name, mediaType: "StillImage", datasetKey: INAT, limit: 1 }), get(`/species/${k.name}/vernacularNames`, { limit: 200 }).catch(() => ({ results: [] }))]); if (tok !== S.tok) return;
        const r = o.results[0], m = (r.media || []).find(x => x.identifier) || {}, ar = AR[o.results[0].species] ? { vernacularName: AR[o.results[0].species] } : v.results.find(x => x.language === "ara"), en = v.results.find(x => x.language === "eng"), st = IUCN[r.iucnRedListCategory], src = String(m.identifier || "").replace(/\/original\./, "/medium.");
        el.classList.remove("is-wait"); el.innerHTML = `<img src="${/^https:/.test(src) ? esc(src) : ""}" alt="" loading="lazy" decoding="async"><b>${ar ? esc(ar.vernacularName) : `<bdi dir="ltr">${esc(en ? en.vernacularName : r.species)}</bdi>`}</b><em dir="ltr">${esc(r.species)}</em>${st && st[1] !== "ok" ? `<span class="chip tone-${st[1]}">${st[0]}</span>` : ""}<small>تصوير ${esc(m.rightsHolder || m.creator || r.recordedBy || "غير مذكور")}${/by-nc/.test(m.license || "") ? "، CC BY-NC" : /by-sa/.test(m.license || "") ? "، CC BY-SA" : /\/by\//.test(m.license || "") ? "، CC BY" : /zero|cc0/i.test(m.license || "") ? "، CC0" : ""}</small>`; el.dataset.name = ar ? ar.vernacularName : en ? en.vernacularName : r.species; el.dataset.sci = r.species;
      } catch (e) { el.remove(); }
    }));
  }
  async function species(key, name, sci) {
    S.sp = key; view.querySelectorAll("[data-sp]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sp === String(key)));
    $("#lf-name").innerHTML = key ? `${esc(name)} <em dir="ltr">${esc(sci || "")}</em>` : "كل الأنواع"; map(key);
    const p = { facet: "month", facetLimit: 12 }; if (key) p.speciesKey = key; else if (S.cls) p.classKey = S.cls.split(",")[0]; let j; try { j = await occ(p); } catch (e) { $("#lf-mon").innerHTML = `<p class="faint">تعذّر جلب الأشهر الآن.</p>`; return; } if (S.sp !== key) return;
    const v = Array(12).fill(0); facet(j, "MONTH").forEach(c => { v[+c.name - 1] = c.count; }); const mx = Math.max(...v, 1);
    $("#lf-mon").innerHTML = v.map((x, i) => `<div title="${MON[i]}: ${x}"><i style="height:${(x / mx * 100).toFixed(1)}%"></i><span>${MON[i]}</span></div>`).join(""); const pk = v.indexOf(Math.max(...v));
    $("#lf-mt").innerHTML = j.count ? `<b class="num">${U.fmt(j.count, 0)}</b> سجلاً هنا، وأكثرها في ${["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"][pk]}.${key ? ` <a href="https://www.gbif.org/species/${key}" target="_blank" rel="noopener">صفحته في GBIF${ico("i-ext")}</a>` : ""}` : "لا سجلات.";
  }
  function map(key) {
    if (!window.L) return; if (!S.map) { S.map = window.L.map($("#lf-map"), { scrollWheelZoom: false, attributionControl: true }).fitBounds([[BOX[1], BOX[0]], [BOX[3], BOX[2]]]); window.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Esri" }).addTo(S.map); window.L.rectangle([[BOX[1], BOX[0]], [BOX[3], BOX[2]]], { color: "#e6ae4f", weight: 1.5, fill: false, dashArray: "3 5" }).addTo(S.map); }
    if (S.lay) S.lay.remove(); const t = key || (S.cls ? S.cls.split(",")[0] : ""); S.lay = window.L.tileLayer(`https://api.gbif.org/v2/map/occurrence/density/{z}/{x}/{y}@1x.png?srs=EPSG:3857&bin=hex&hexPerTile=70&style=classic.poly${t ? `&taxonKey=${t}` : ""}`, { tileSize: 512, zoomOffset: -1, minZoom: 1, opacity: .85, attribution: "GBIF.org" }).addTo(S.map);
  }
  ECO.views.life = {
    init() {
      $("#lf-root").innerHTML = `<p class="lf-sum" id="lf-sum">جارٍ سؤال GBIF…</p><div class="lf-cls" id="lf-cls" role="group" aria-label="المجموعة"></div><div class="lf-in"><div class="lf-grid" id="lf-grid"></div><aside class="lf-side"><h3 id="lf-name">كل الأنواع</h3><p id="lf-mt"></p><div class="lf-mon" id="lf-mon" role="img" aria-label="عدد السجلات في كل شهر"></div><div id="lf-map" class="lf-map" role="application" aria-label="خريطة أماكن التسجيل"></div><p class="en-src">الأعداد تقول أين رصد الناس، لا كم يوجد من النوع: الأماكن القريبة من الطرق والمدن أكثر سجلات. وغياب السجل لا يعني غياب النوع.</p></aside></div>
      <p class="en-src">المصدر: GBIF.org Occurrence API، للمستطيل بين 33.6 و35.8 شمالاً و42.5 و44.8 شرقاً. الاستشهاد في الرسالة يكون برابط تنزيل من موقع GBIF يعطيك رقم DOI خاصاً باستعلامك. تريد أن تضيف رصدك؟ صوّر النوع وارفعه على iNaturalist فيصل إلى GBIF بعد التحقق.</p>`;
      view.addEventListener("click", e => { let b; if ((b = e.target.closest("[data-c]"))) { S.cls = b.dataset.c; view.querySelectorAll("[data-c]").forEach(x => x.setAttribute("aria-pressed", x === b)); list(); species(null); } else if ((b = e.target.closest("[data-sp]")) && !b.classList.contains("is-wait")) { species(b.dataset.sp, b.dataset.name, b.dataset.sci); if (innerWidth < 1000) $(".lf-side").scrollIntoView({ behavior: U.reduced ? "auto" : "smooth" }); } });
      head().catch(() => { $("#lf-sum").textContent = "تعذّر الاتصال بـ GBIF الآن."; }); list(); species(null);
    },
    show() { if (S.map) setTimeout(() => S.map.invalidateSize(), 80); }
  };
})();
