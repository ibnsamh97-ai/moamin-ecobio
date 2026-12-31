// أثاث أدق للرندر: وسائد مدوّرة بانتفاخ خفيف، قواعد نجمية بعجلات، مساند معدنية. يحلّ محل دوال الأثاث البسيطة وقت التصدير فقط
const RB = (w, h, d, mat, x = 0, y = 0, z = 0, r = 0.04, puff = 0.012, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], R = Math.min(r, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], f = [n.getX(i), n.getY(i), n.getZ(i)], t = q.map((v, k) => Math.round(v / H[k] * 2));
    const s = t.map((v, k) => Math.abs(v) === 2 ? Math.sign(v) * H[k] : Math.abs(v) === 1 ? Math.sign(v) * (H[k] - 0.62 * R) : 0), inn = s.map((v, k) => Math.max(-(H[k] - R), Math.min(H[k] - R, v))), dv = s.map((v, k) => v - inn[k]), l = Math.hypot(...dv) || 1;
    const nn = dv.map(v => v / l), o = inn.map((v, k) => v + nn[k] * R), u = o.map((v, k) => v / H[k]); let pf = puff; f.forEach((v, k) => { if (Math.abs(v) < 0.5) pf *= Math.max(0, 1 - u[k] * u[k]); });
    p.setXYZ(i, o[0] + f[0] * pf, o[1] + f[1] * pf, o[2] + f[2] * pf); n.setXYZ(i, nn[0], nn[1], nn[2]);
  }
  return mm(g, mat, x, y + h / 2, z, rx, ry, rz);
};
const TB = (a, b, r, mat, seg = 8) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b), L = A.distanceTo(D), g = new THREE.CylinderGeometry(r, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().sub(A).normalize())); return mm(g, mat, (A.x + D.x) / 2, (A.y + D.y) / 2, (A.z + D.z) / 2); };
const starBase = (H = 0.4) => { const p = [C(0.028, H - 0.1, MAT.chrome, 0, 0.09, 0, 12), C(0.045, 0.13, MAT.black, 0, 0.08, 0, 14), RB(0.3, 0.05, 0.3, MAT.black, 0, H - 0.04, 0, 0.02, 0)]; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3, c = Math.cos(a), s = Math.sin(a); p.push(TB([c * 0.03, 0.12, s * 0.03], [c * 0.3, 0.075, s * 0.3], 0.017, MAT.chrome), mm(new THREE.CylinderGeometry(0.03, 0.03, 0.045, 10), MAT.black, c * 0.3, 0.032, s * 0.3, 0, -a, Math.PI / 2)); } return p; };
const execChair = (mat, tall = 0.8, w = 0.56) => {
  const p = starBase(0.42), a = -0.13, n = tall > 0.7 ? 4 : 3, ph = tall / n;
  p.push(RB(w, 0.13, 0.55, mat, 0, 0.42, 0.03, 0.055, 0.022));
  for (let i = 0; i < n; i++) p.push(RB(w * (i === n - 1 ? 0.84 : 0.97), ph * 0.985, 0.13, mat, 0, 0.55 + i * ph, -0.235 - i * ph * 0.13, 0.05, 0.022, a));
  p.push(RB(w * 0.9, tall * 0.9, 0.05, mat, 0, 0.56, -0.29 - tall * 0.05, 0.022, 0, a));
  [-1, 1].forEach(s => p.push(RB(0.085, 0.055, 0.36, mat, s * (w / 2 + 0.035), 0.67, 0.02, 0.025, 0.004), TB([s * (w / 2 + 0.035), 0.68, 0.14], [s * (w / 2 - 0.02), 0.46, 0.17], 0.013, MAT.chrome), TB([s * (w / 2 + 0.035), 0.68, -0.12], [s * (w / 2 - 0.02), 0.46, -0.16], 0.013, MAT.chrome)));
  return p;
};
const guestChair = (mat, fr) => { const p = [RB(0.52, 0.11, 0.5, mat, 0, 0.41, 0.01, 0.045, 0.016), RB(0.5, 0.46, 0.09, mat, 0, 0.54, -0.23, 0.04, 0.018, -0.14)]; [-1, 1].forEach(s => { const x = s * 0.27; p.push(TB([x, 0.02, 0.24], [x, 0.65, 0.2], 0.014, fr), TB([x, 0.02, -0.24], [x, 0.65, -0.22], 0.014, fr), TB([x, 0.02, 0.24], [x, 0.02, -0.24], 0.014, fr), RB(0.05, 0.035, 0.46, fr, x, 0.645, -0.01, 0.016, 0)); }); p.push(TB([-0.27, 0.39, 0.2], [0.27, 0.39, 0.2], 0.012, fr), TB([-0.27, 0.39, -0.2], [0.27, 0.39, -0.2], 0.012, fr)); return p; };
const sofaNew = (n, mat, arm, tuft) => {
  const w = n * 0.68 + 0.32, am = arm || mat, iw = w - 0.36, cw = iw / n, p = [RB(w - 0.08, 0.13, 0.78, arm ? arm : MAT.black, 0, 0.07, 0, 0.02, 0), RB(iw + 0.06, 0.13, 0.76, mat, 0, 0.18, 0.02, 0.03, 0), RB(w - 0.12, 0.6, 0.14, mat, 0, 0.18, -0.37, 0.05, 0, -0.06)];
  [-1, 1].forEach(s => { p.push(arm ? RB(0.17, 0.5, 0.86, am, s * (w / 2 - 0.085), 0.1, 0, 0.022, 0.003) : RB(0.18, 0.5, 0.86, am, s * (w / 2 - 0.09), 0.1, 0, 0.075, 0.012)); [-0.34, 0.34].forEach(z => p.push(C(0.022, 0.08, MAT.chrome, s * (w / 2 - 0.12), 0, z, 10))); });
  for (let i = 0; i < n; i++) { const x = -iw / 2 + cw * (i + 0.5); p.push(RB(cw * 0.99, 0.16, 0.64, mat, x, 0.29, 0.08, 0.05, 0.026), RB(cw * 0.985, 0.42, 0.17, mat, x, 0.43, -0.23, 0.07, 0.034, -0.2)); if (tuft) for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) p.push(mm(new THREE.SphereGeometry(0.011, 6, 5), MAT.black, x + (a - 1) * cw * 0.28, 0.57 + b * 0.14, -0.135 - b * 0.03)); }
  return p;
};
