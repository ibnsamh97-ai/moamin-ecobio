/* =====================================================================
   عدّاد CountUp من React Bits منقول إلى JavaScript عادي (المنصة لا تستعمل React)
   ---------------------------------------------------------------------
   Ported from React Bits — https://github.com/DavidHDev/react-bits
   Copyright (c) 2026 David Haz. MIT + Commons Clause License Condition v1.0:
   used and modified as part of this website/application; the components
   themselves are not sold, sublicensed or redistributed on their own.
   The above copyright notice and this permission notice shall be included in
   all copies or substantial portions of the Software.
   ---------------------------------------------------------------------
   الاختلاف عن الأصل: الحركة تُدار بـ GSAP بدل motion/react، ويعود النص الأصلي حرفياً بعد العد.
   ===================================================================== */
(function () {
  "use strict";
  const RB = (window.ECO = window.ECO || {}).rb = {};

  /* ------------------------------------------------------------------
     CountUp (وضع count) — يعدّ الرقم من الصفر إلى قيمته بتباطؤ easeOut
     ثم يعيد النص الأصلي حرفاً بحرف، فلا يتغيّر أي رقم معروض.
  ------------------------------------------------------------------ */
  const firstNumberNode = el => {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/\d/.test(n.nodeValue)) return n;
    return null;
  };
  const NUM = /([-−]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?/g;
  // نعدّ رقماً واحداً واضحاً فقط؛ التواريخ والأوقات والمديات تبقى كما هي
  RB.countable = el => {
    const node = firstNumberNode(el); if (!node) return null;
    const t = node.nodeValue;
    if (/\d\s*[-–/:]\s*\d/.test(t) || (t.match(NUM) || []).length !== 1) return null;
    return node;
  };
  RB.countUp = (el, o = {}) => {
    // easeOut الأصلي في React Bits هو cubic-bezier(0.33, 1, 0.68, 1) = power3.out في GSAP
    const opt = Object.assign({ duration: 2, delay: 0, from: 0, easing: "power3.out" }, o);
    const node = RB.countable(el); if (!node || !window.gsap) return null;
    const original = node.nodeValue;
    NUM.lastIndex = 0;
    const m = NUM.exec(original); if (!m) return null;
    const sep = m[2].includes(",") ? "," : "", decimals = m[3] ? m[3].length : 0;
    const target = parseFloat(m[2].replace(/,/g, "") + (m[3] ? "." + m[3] : ""));
    if (!isFinite(target) || target === 0) return null;
    const before = original.slice(0, m.index), after = original.slice(m.index + m[0].length), minus = m[1];
    const fmt = v => {
      const [i, f] = Math.abs(v).toFixed(decimals).split(".");
      return before + minus + (sep ? i.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : i) + (f ? "." + f : "") + after;
    };
    // داخل منطقة تُقرأ آلياً (aria-live) نؤجّل الإعلان حتى تنتهي الأرقام
    const live = el.closest("[aria-live]");
    if (live) live.setAttribute("aria-busy", "true");
    const obj = { v: Math.min(Math.abs(opt.from) || 0, target) };
    node.nodeValue = fmt(obj.v);
    const done = () => { node.nodeValue = original; if (live) live.removeAttribute("aria-busy"); };
    return gsap.to(obj, { v: target, duration: opt.duration, delay: opt.delay, ease: opt.easing,
      onUpdate: () => { node.nodeValue = fmt(obj.v); }, onComplete: done, onInterrupt: done });
  };
})();
