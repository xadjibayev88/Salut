// Yuqori paneldagi 3D belgilar: tanga, olov, baliqcha, chaqmoq. Ranglar MOTION.md palitrasidan (Voilà).
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const C = { gold: '#FFC53D', goldD: '#D98F00', violet: '#5A3FF0', violetHi: '#A594FF', pink: '#FF6FA8', pinkHi: '#FF9EC4', ink: '#1A1240', white: '#FFFFFF', pale: '#E9E4FF' };
export const FRAMES = 28;
const S = 360;
const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(S, S); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05;
document.body.appendChild(r.domElement);
const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
const mat = (o) => new T.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, ...o });

function tint(geo, stops) { // pastdan tepaga (yoki dx bo'yicha) rang o'tishi
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox; const p = geo.attributes.position; const col = new Float32Array(p.count * 3);
  const cs = stops.c.map((x) => new T.Color(x));
  for (let i = 0; i < p.count; i++) {
    const t0 = stops.x ? (p.getX(i) - min.x) / (max.x - min.x) : (p.getY(i) - min.y) / (max.y - min.y);
    const f = Math.min(0.9999, Math.max(0, t0)) * (cs.length - 1); const k = Math.floor(f);
    const c = cs[k].clone().lerp(cs[k + 1], f - k); c.toArray(col, i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); return geo;
}
const puff = (shape, depth, bevel, seg = 10) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 40 }); g.translate(0, 0, -depth / 2); return g; };
const ell = (x, y, a, b, rot = 0) => { const s = new T.Shape(); s.absellipse(x, y, a, b, 0, Math.PI * 2, false, rot); return s; };

function coin() {
  const g = new T.Group();
  const pts = [[0, -0.1], [0.8, -0.1], [0.84, -0.17], [0.96, -0.17], [1.02, -0.1], [1.02, 0.1], [0.96, 0.17], [0.84, 0.17], [0.8, 0.1], [0, 0.1]];
  // Har burchak oldidan va keyin nuqta: qirralar aniq, aylana esa silliq.
  const prof = pts.flatMap((a, i) => { const near = (b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.min(0.3, 0.012 / d); return new T.Vector2(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); }; return i === 0 || i === pts.length - 1 ? [new T.Vector2(...a)] : [near(pts[i - 1]), near(pts[i + 1])]; });
  const lathe = new T.LatheGeometry(prof, 128); lathe.rotateX(Math.PI / 2);
  g.add(new T.Mesh(lathe, new T.MeshPhysicalMaterial({ color: C.gold, metalness: 0.3, roughness: 0.28, emissive: C.goldD, emissiveIntensity: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 })));
  const face = new T.Group();
  const add = (sh, d, z, color, b = 0.02) => { const m = new T.Mesh(puff(sh, d, b, 4), mat({ color, roughness: 0.35 })); m.position.z = z; face.add(m); };
  const ear = (s, k) => { const e = new T.Shape(); e.moveTo(s * (0.4 - 0.26 * k), 0.4); e.quadraticCurveTo(s * 0.4, 0.46 + 0.34 * k, s * (0.42 + 0.07 * k), 0.44 + 0.34 * k); e.quadraticCurveTo(s * (0.44 + 0.2 * k), 0.5, s * (0.42 + 0.18 * k), 0.1); e.closePath(); return e; };
  for (const s of [-1, 1]) {
    add(ear(s, 1), 0.05, 0.12, C.white, 0.03);
    add(ear(s, 0.5), 0.03, 0.18, C.pinkHi, 0.015);
    add(ell(s * 0.65, -0.03, 0.13, 0.2), 0.1, 0.16, C.violet, 0.05);
    add(ell(s * 0.235, -0.03, 0.105, 0.125), 0.03, 0.235, C.ink);
    add(ell(s * 0.205, 0.025, 0.036, 0.04), 0.02, 0.275, C.white, 0.005);
    add(ell(s * 0.42, -0.2, 0.075, 0.042), 0.015, 0.22, C.pinkHi, 0.01);
  }
  add(ell(0, -0.04, 0.6, 0.47), 0.07, 0.15, C.white, 0.04);
  add(ell(0, -0.18, 0.055, 0.036), 0.03, 0.24, C.pink, 0.015);
  face.scale.setScalar(1.14); face.scale.z = 1; g.add(face); const back = face.clone(); back.rotation.y = Math.PI; g.add(back);
  return { obj: g, zoom: 1.2, at: (t) => { const e = 1 - Math.pow(1 - t, 3); g.rotation.set(0.1, -0.32 + e * Math.PI * 2, 0); } };
}

function flame(on) {
  const g = new T.Group();
  // Uch tilli alanga: yonmagan holatda ham tomchiga o'xshab qolmasin.
  const o = new T.Shape(); o.moveTo(0.1, 1.12); o.bezierCurveTo(0.12, 0.7, 0.5, 0.52, 0.56, 0.1); o.bezierCurveTo(0.66, 0.2, 0.7, 0.32, 0.7, 0.5); o.bezierCurveTo(0.9, 0.22, 0.98, -0.06, 0.94, -0.36); o.bezierCurveTo(0.88, -0.82, 0.46, -1.05, 0, -1.05); o.bezierCurveTo(-0.5, -1.05, -0.92, -0.8, -0.94, -0.3); o.bezierCurveTo(-0.95, 0.02, -0.82, 0.28, -0.6, 0.58); o.bezierCurveTo(-0.58, 0.34, -0.52, 0.2, -0.38, 0.1); o.bezierCurveTo(-0.38, 0.5, -0.24, 0.86, 0.1, 1.12);
  const i = new T.Shape(); i.moveTo(0.04, 0.12); i.bezierCurveTo(0.12, -0.16, 0.4, -0.3, 0.4, -0.6); i.bezierCurveTo(0.4, -0.84, 0.2, -0.94, 0, -0.94); i.bezierCurveTo(-0.2, -0.94, -0.4, -0.84, -0.4, -0.6); i.bezierCurveTo(-0.4, -0.36, -0.08, -0.22, 0.04, 0.12);
  const og = tint(puff(o, 0.16, 0.13, 12), { c: on ? ['#FFD766', C.gold, '#FF9A5C', '#FF6FA8'] : ['#B9B0E0', '#A89DD8', '#9A8ED0'] });
  const ig = tint(puff(i, 0.1, 0.1, 10), { c: on ? ['#FFFFFF', '#FFF0B0', C.gold] : ['#DCD6F3', '#CFC8EC', '#C3BBE8'] });
  const a = new T.Mesh(og, mat({ vertexColors: true, roughness: 0.32, emissive: on ? '#FF9A3D' : '#000', emissiveIntensity: on ? 0.16 : 0 }));
  const b = new T.Mesh(ig, mat({ vertexColors: true, roughness: 0.3, emissive: on ? C.gold : '#000', emissiveIntensity: on ? 0.35 : 0 })); b.position.z = 0.24;
  g.add(a, b);
  const pa = og.attributes.position, pb = ig.attributes.position; const a0 = pa.array.slice(), b0 = pb.array.slice();
  const bend = (p, src, amp, ph, t) => { for (let k = 0; k < p.count; k++) { const y = src[k * 3 + 1]; const h = Math.max(0, (y + 1.05) / 2.2); p.setX(k, src[k * 3] + Math.sin(ph + y * 2.2) * amp * h * h); p.setY(k, y + t * h * 0.09); } p.needsUpdate = true; };
  return { obj: g, zoom: 1.42, at: (t) => { const f = Math.sin(Math.PI * t); g.position.y = -0.09; bend(pa, a0, 0.2 * f, t * Math.PI * 6, f * Math.sin(t * Math.PI * 4)); bend(pb, b0, 0.16 * f, t * Math.PI * 6 + 0.8, f * Math.sin(t * Math.PI * 4 + 1)); og.computeVertexNormals(); ig.computeVertexNormals(); g.rotation.set(0.02, -0.28 + f * 0.3, 0); } };
}

function fish(on) {
  const g = new T.Group();
  const col = on ? ['#5A3FF0', '#4B6BFF', '#7BA2FF'] : ['#C9C2EA', '#D9D4F0', C.pale];
  const body = new T.SphereGeometry(1, 72, 48); body.scale(0.84, 0.62, 0.5);
  { const p = body.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k); const n = Math.min(1, Math.max(0, (0.84 - (-x)) / 1.0)); const s = 0.42 + 0.58 * Math.pow(n, 0.6); p.setY(k, p.getY(k) * s); p.setZ(k, p.getZ(k) * s); } body.computeVertexNormals(); }
  const bm = new T.Mesh(tint(body, { x: 1, c: col }), mat({ vertexColors: true, roughness: 0.26 })); bm.position.x = 0.22;
  const ts = new T.Shape(); ts.moveTo(0.1, 0); ts.bezierCurveTo(-0.1, 0.12, -0.28, 0.58, -0.56, 0.56); ts.bezierCurveTo(-0.66, 0.4, -0.5, 0.16, -0.42, 0); ts.bezierCurveTo(-0.5, -0.16, -0.66, -0.4, -0.56, -0.56); ts.bezierCurveTo(-0.28, -0.58, -0.1, -0.12, 0.1, 0);
  const fin = (sh, d = 0.05, b = 0.07) => new T.Mesh(puff(sh, d, b, 8), mat({ color: on ? '#6A45F5' : '#BDB5E2', roughness: 0.28 }));
  const tail = new T.Group(); tail.add(fin(ts)); tail.position.x = -0.56;
  const ds = new T.Shape(); ds.moveTo(-0.3, 0); ds.bezierCurveTo(-0.26, 0.26, 0, 0.38, 0.14, 0.32); ds.bezierCurveTo(0.12, 0.2, 0.24, 0.1, 0.34, 0); ds.lineTo(-0.3, 0);
  const top = fin(ds); top.position.set(0.16, 0.52, 0);
  const ps = new T.Shape(); ps.moveTo(0, 0); ps.bezierCurveTo(-0.12, 0.1, -0.36, 0.06, -0.38, -0.08); ps.bezierCurveTo(-0.3, -0.24, -0.08, -0.16, 0, 0);
  const side = new T.Group(); const sm = new T.Mesh(puff(ps, 0.03, 0.05, 6), mat({ color: on ? C.pinkHi : '#F3F1FB', roughness: 0.28 })); side.add(sm); side.position.set(0.2, -0.12, 0.5); side.rotation.y = -0.35;
  const ball = (x, y, z, s, c) => { const m = new T.Mesh(new T.SphereGeometry(s, 32, 24), mat({ color: c, roughness: 0.15 })); m.position.set(x, y, z); return m; };
  const eye = new T.Group();
  for (const s of [1, -1]) eye.add(ball(0.62, 0.1, s * 0.31, 0.19, C.white), ball(0.68, 0.1, s * 0.42, 0.115, C.ink), ball(0.72, 0.16, s * 0.51, 0.04, C.white));
  g.add(bm, tail, top, side, eye);
  return { obj: g, zoom: 1.24, at: (t) => { const f = Math.sin(Math.PI * t); const w = Math.sin(t * Math.PI * 6); tail.rotation.y = f * w * 0.75; side.rotation.z = f * w * 0.4; g.rotation.set(0.06 + f * 0.1 * Math.sin(t * Math.PI * 2), -0.42 + f * 0.22 * Math.sin(t * Math.PI * 6 + 1), f * 0.12 * Math.sin(t * Math.PI * 2)); g.position.y = f * 0.07 * Math.sin(t * Math.PI * 2); } };
}

function bolt() {
  const s = new T.Shape(); [[0.2, 1.02], [-0.62, -0.16], [-0.08, -0.16], [-0.24, -1.02], [0.62, 0.22], [0.06, 0.22]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  const g = new T.Group(); g.add(new T.Mesh(tint(puff(s, 0.18, 0.13, 10), { c: ['#FFB52E', C.gold, '#FFE98A'] }), mat({ vertexColors: true, roughness: 0.25 })));
  return { obj: g, zoom: 1.36, at: (t) => { const e = 1 - Math.pow(1 - t, 3); g.rotation.set(0.05, -0.35 + e * Math.PI * 2, 0); } };
}

// ——— Sahifalardagi buyumlar: soyabon, kubok, nishon, quloqchin, kitob, kino, yulduz, harflar (egasi 2026-12-23) ———
const M = (geo, o) => new T.Mesh(geo, mat(o));
const tube = (pts, rad, seg = 80) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg, rad, 24);
const still = (g, zoom, rot) => { g.rotation.set(...rot); return { obj: g, zoom, at: () => {} }; };
const rbox = (w, h, d, rad, bevel = 0.05) => { const s = new T.Shape(); const x = -w / 2 + bevel, y = -h / 2 + bevel, W = w - bevel * 2, H = h - bevel * 2, R = Math.max(0.01, rad - bevel); s.moveTo(x + R, y); s.lineTo(x + W - R, y); s.quadraticCurveTo(x + W, y, x + W, y + R); s.lineTo(x + W, y + H - R); s.quadraticCurveTo(x + W, y + H, x + W - R, y + H); s.lineTo(x + R, y + H); s.quadraticCurveTo(x, y + H, x, y + H - R); s.lineTo(x, y + R); s.quadraticCurveTo(x, y, x + R, y); return puff(s, Math.max(0.01, d - bevel * 2), bevel, 8); };

function umbrella() {
  const g = new T.Group(); const N = 8, U = 160, V = 40; const pos = [], idx = [], col = []; const a = new T.Color(C.violet), b = new T.Color(C.violetHi);
  for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
    const th = (u / U) * Math.PI * 2, k = v / V; const seg = (u / U) * N, f = seg - Math.floor(seg); const arch = Math.sin(Math.PI * f);
    const ph = k * Math.PI * 0.47; const rr = Math.sin(ph) * (1 + 0.035 * arch * k); const y = Math.cos(ph) * 0.86 + 0.13 * arch * Math.pow(k, 5);
    pos.push(Math.sin(th) * rr, y, Math.cos(th) * rr); const c = Math.floor(seg) % 2 ? a : b; col.push(c.r, c.g, c.b);
  }
  for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const i = v * (U + 1) + u; idx.push(i, i + U + 1, i + 1, i + 1, i + U + 1, i + U + 2); }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); cg.setIndex(idx); cg.computeVertexNormals();
  g.add(M(cg, { vertexColors: true, side: T.DoubleSide, roughness: 0.28 }));
  g.add(M(new T.SphereGeometry(0.085, 32, 24).translate(0, 0.92, 0), { color: C.gold }));
  g.add(M(tube([[0, 0.8, 0], [0, 0, 0], [0, -0.62, 0], [0.05, -0.86, 0], [0.2, -0.95, 0], [0.35, -0.86, 0], [0.39, -0.7, 0]], 0.062), { color: C.gold, metalness: 0.3 }));
  g.add(M(new T.SphereGeometry(0.062, 24, 16).translate(0.39, -0.7, 0), { color: C.gold, metalness: 0.3 }));
  g.children.forEach((m) => m.position.set(0, 0.06, 0)); return still(g, 1.2, [0.3, 0.2, -0.3]);
}
function trophy() {
  const g = new T.Group(); const gold = { color: C.gold, metalness: 0.3, roughness: 0.24, emissive: C.goldD, emissiveIntensity: 0.2 };
  const cup = [[0, -0.28], [0.12, -0.28], [0.34, -0.16], [0.52, 0.1], [0.6, 0.44], [0.62, 0.8], [0.68, 0.84], [0.68, 0.92], [0.6, 0.94], [0.54, 0.88], [0.5, 0.5], [0.4, 0.14], [0, -0.06]].map((p) => new T.Vector2(...p));
  g.add(M(new T.LatheGeometry(new T.SplineCurve(cup).getPoints(120), 96), { ...gold, side: T.DoubleSide }));
  const stem = [[0, -0.66], [0.3, -0.66], [0.3, -0.6], [0.13, -0.5], [0.09, -0.4], [0.14, -0.28], [0, -0.22]].map((p) => new T.Vector2(...p)); g.add(M(new T.LatheGeometry(new T.SplineCurve(stem).getPoints(60), 64), gold));
  g.add(M(rbox(0.94, 0.32, 0.62, 0.12, 0.06).translate(0, -0.82, 0), { color: C.violet }));
  for (const s of [-1, 1]) g.add(M(tube([[s * 0.56, 0.7, 0], [s * 0.86, 0.72, 0], [s * 0.95, 0.46, 0], [s * 0.8, 0.18, 0], [s * 0.46, 0.06, 0]], 0.075), gold));
  const st = new T.Shape(); for (let i = 0; i < 10; i++) { const r0 = i % 2 ? 0.12 : 0.26, t = Math.PI / 2 + (i * Math.PI) / 5; (i ? st.lineTo : st.moveTo).call(st, Math.cos(t) * r0, Math.sin(t) * r0); } st.closePath();
  const star = M(puff(st, 0.05, 0.035, 6), { color: C.white }); star.position.set(0, 0.42, 0.61); star.rotation.x = 0.12; g.add(star);
  return still(g, 1.22, [0.14, -0.3, 0]);
}
/** Choksiz disk: ellipsdan cho'zilganda chetida kemtik qoladi. */
const disc = (rad, d, b) => { const p = [[0, -d / 2]]; for (let i = 0; i <= 10; i++) { const t = -Math.PI / 2 + (i / 10) * (Math.PI / 2); p.push([rad - b + Math.cos(t) * b, -d / 2 + b + Math.sin(t) * b]); } for (let i = 0; i <= 10; i++) { const t = (i / 10) * (Math.PI / 2); p.push([rad - b + Math.cos(t) * b, d / 2 - b + Math.sin(t) * b]); } p.push([0, d / 2]); const g = new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), 128); g.rotateX(Math.PI / 2); return g; };
function target() {
  const g = new T.Group(); [[1, C.violet, 0], [0.76, C.white, 0.07], [0.52, C.violetHi, 0.14], [0.27, C.white, 0.21]].forEach(([rad, color, z]) => { const m = M(disc(rad, 0.2, 0.05), { color }); m.position.z = z; g.add(m); });
  const ar = new T.Group(); ar.add(M(new T.CylinderGeometry(0.055, 0.055, 1.15, 24).translate(0, 0.66, 0), { color: C.gold, metalness: 0.3 })); ar.add(M(new T.ConeGeometry(0.12, 0.26, 32).rotateX(Math.PI).translate(0, 0.08, 0), { color: C.gold, metalness: 0.3 }));
  for (let i = 0; i < 3; i++) { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0.22, 0.14); s.lineTo(0.22, 0.42); s.lineTo(0, 0.3); const f = M(puff(s, 0.02, 0.025, 4), { color: C.pinkHi }); f.position.y = 0.92; f.rotation.y = (i * Math.PI * 2) / 3; ar.add(f); }
  ar.position.z = 0.24; ar.rotation.set(1.05, 0, -0.75); g.add(ar); g.position.set(-0.08, -0.08, 0); const w = new T.Group(); w.add(g); return still(w, 1.24, [0.1, -0.42, 0]);
}
function headphones() {
  const g = new T.Group(); const arc = []; for (let i = 0; i <= 24; i++) { const t = Math.PI * (i / 24); arc.push([Math.cos(t) * 0.8, Math.sin(t) * 0.86 - 0.06, 0]); }
  g.add(M(tube(arc, 0.1, 120), { color: C.violet })); const soft = arc.slice(6, 19).map(([x, y]) => [x * 0.9, y * 0.9 - 0.005, 0]); g.add(M(tube(soft, 0.085, 80), { color: C.pale, roughness: 0.6, clearcoat: 0.2 }));
  for (const s of [-1, 1]) { const c = new T.Group(); const part = (rad, d, x, o) => { const m = M(disc(rad, d + 0.16, 0.08).scale(0.82, 1, 1), o); m.rotation.y = Math.PI / 2; m.position.x = x; c.add(m); };
    part(0.46, 0.16, 0.13, { color: C.violet }); part(0.4, 0.12, -0.1, { color: C.pale, roughness: 0.6, clearcoat: 0.2 }); part(0.27, 0.03, 0.26, { color: C.gold, metalness: 0.3 }); c.scale.x = s; c.position.set(s * 0.78, -0.4, 0); g.add(c); }
  g.position.y = -0.03; const w = new T.Group(); w.add(g); w.position.y = 0; return still(w, 1.16, [0.12, -0.5, 0]);
}
function book() {
  const g = new T.Group(); g.add(M(rbox(1.36, 1.72, 0.12, 0.14, 0.05).translate(0, 0, 0.22), { color: C.violet }), M(rbox(1.36, 1.72, 0.12, 0.14, 0.05).translate(0, 0, -0.22), { color: C.violet }));
  g.add(M(rbox(1.22, 1.56, 0.36, 0.06, 0.02).translate(0.02, 0, 0), { color: '#FFFFFF', roughness: 0.7, clearcoat: 0 })); g.add(M(new T.CapsuleGeometry(0.28, 1.16, 16, 40).scale(0.55, 1, 1).translate(-0.6, 0, 0), { color: C.violet }));
  const mk = new T.Shape(); mk.moveTo(0, 0); mk.lineTo(0.26, 0); mk.lineTo(0.26, -0.72); mk.lineTo(0.13, -0.58); mk.lineTo(0, -0.72); mk.closePath(); g.add(M(puff(mk, 0.02, 0.02, 4).translate(0.22, 0.84, 0.31), { color: C.gold }));
  g.add(M(rbox(0.6, 0.13, 0.06, 0.06, 0.025).translate(-0.12, -0.2, 0.3), { color: C.violetHi }), M(rbox(0.4, 0.13, 0.06, 0.06, 0.025).translate(-0.22, -0.44, 0.3), { color: C.violetHi }));
  return still(g, 1.16, [0.16, 0.5, -0.12]);
}
function film() {
  const g = new T.Group(); g.add(M(rbox(1.8, 1.1, 0.34, 0.16, 0.06).translate(0, -0.28, 0), { color: C.violet }));
  const bar = (w) => { const b = new T.Group(); b.add(M(rbox(w, 0.3, 0.34, 0.08, 0.05).translate(w / 2, 0, 0), { color: C.ink })); for (let i = 0; i < 4; i++) { const s = new T.Shape(); const x = 0.16 + i * 0.44; s.moveTo(x, -0.1); s.lineTo(x + 0.18, -0.1); s.lineTo(x + 0.3, 0.1); s.lineTo(x + 0.12, 0.1); s.closePath(); b.add(M(puff(s, 0.36, 0.01, 2), { color: C.white })); } return b; };
  const lo = bar(1.8); lo.position.set(-0.9, 0.36, 0); const up = bar(1.8); up.position.set(-0.86, 0.62, 0); up.rotation.z = 0.3; g.add(lo, up);
  const p = new T.Shape(); p.moveTo(-0.18, -0.26); p.lineTo(0.28, 0); p.lineTo(-0.18, 0.26); p.closePath(); g.add(M(puff(p, 0.05, 0.05, 6).translate(0, -0.32, 0.22), { color: C.gold })); g.position.y = -0.1;
  const w = new T.Group(); w.add(g); return still(w, 1.32, [0.16, -0.42, 0]);
}
function star() { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const r0 = i % 2 ? 0.5 : 0.92, t = Math.PI / 2 + (i * Math.PI) / 5; (i ? s.lineTo : s.moveTo).call(s, Math.cos(t) * r0, Math.sin(t) * r0); } s.closePath(); const g = new T.Group(); g.add(M(tint(puff(s, 0.12, 0.16, 14), { c: ['#FFB52E', C.gold, '#FFE98A'] }), { vertexColors: true, roughness: 0.25 })); return still(g, 1.3, [0.08, -0.36, 0.08]); }
const flat = (g, zoom = 1.24, ry = -0.36) => { const w = new T.Group(); w.add(g); return still(w, zoom, [0.12, ry, 0]); };
const on = (g, m, z) => { m.position.z = z; g.add(m); return m; };
const tick = (k) => { const s = new T.Shape(), p = [[-0.4, 0.02], [-0.27, 0.15], [-0.1, -0.03], [0.28, 0.35], [0.41, 0.22], [-0.1, -0.3]]; p.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); s.closePath(); return puff(s, 0.05, 0.045, 6); };
function shield() {
  const sh = (k) => { const s = new T.Shape(); s.moveTo(0, 0.96 * k); s.bezierCurveTo(0.26 * k, 0.78 * k, 0.5 * k, 0.7 * k, 0.78 * k, 0.68 * k); s.bezierCurveTo(0.86 * k, 0.0, 0.62 * k, -0.6 * k, 0, -0.94 * k); s.bezierCurveTo(-0.62 * k, -0.6 * k, -0.86 * k, 0, -0.78 * k, 0.68 * k); s.bezierCurveTo(-0.5 * k, 0.7 * k, -0.26 * k, 0.78 * k, 0, 0.96 * k); return s; };
  const g = new T.Group(); on(g, M(puff(sh(0.94), 0.14, 0.1), { color: C.violet }), 0); on(g, M(puff(sh(0.7), 0.06, 0.05), { color: C.violetHi }), 0.17); on(g, M(tick(1.05), { color: C.white }), 0.29); return flat(g);
}
function check() { const g = new T.Group(); on(g, M(disc(0.96, 0.34, 0.14), { color: C.violet }), 0); on(g, M(disc(0.74, 0.1, 0.05), { color: C.violetHi }), 0.16); on(g, M(tick(1.3), { color: C.white }), 0.26); return flat(g); }
function medal() {
  const g = new T.Group(); for (const s of [-1, 1]) { const m = M(rbox(0.42, 1.1, 0.08, 0.05, 0.03), { color: s < 0 ? C.violet : C.violetHi }); m.position.set(s * 0.27, 0.52, s * 0.05 - 0.05); m.rotation.z = -s * 0.42; g.add(m); }
  const o = { color: C.gold, metalness: 0.3, roughness: 0.25, emissive: C.goldD, emissiveIntensity: 0.2 }, d = new T.Group(); on(d, M(disc(0.62, 0.24, 0.09), o), 0); on(d, M(disc(0.46, 0.08, 0.04), { ...o, emissiveIntensity: 0.45 }), 0.11);
  const st = new T.Shape(); for (let i = 0; i < 10; i++) { const r0 = i % 2 ? 0.13 : 0.28, t = Math.PI / 2 + (i * Math.PI) / 5; (i ? st.lineTo : st.moveTo).call(st, Math.cos(t) * r0, Math.sin(t) * r0); } st.closePath(); on(d, M(puff(st, 0.05, 0.03, 6), { color: C.white }), 0.19); d.position.set(0, -0.36, 0.14); g.add(d); return flat(g);
}
function chat() {
  const g = new T.Group(); const back = M(rbox(1.2, 0.86, 0.26, 0.34, 0.09), { color: C.violetHi }); back.position.set(0.36, 0.36, -0.24); g.add(back);
  const s = new T.Shape(); s.moveTo(-0.44, -0.52); s.lineTo(-0.5, -0.9); s.lineTo(-0.02, -0.5); s.closePath(); const f = new T.Group(); f.add(M(rbox(1.46, 1.02, 0.28, 0.4, 0.1), { color: C.violet }), M(puff(s, 0.12, 0.08, 8).translate(0, 0.1, 0), { color: C.violet }));
  for (let i = -1; i < 2; i++) f.add(M(new T.SphereGeometry(0.105, 32, 24).scale(1, 1, 0.55).translate(i * 0.33, 0, 0.17), { color: C.white })); f.position.set(-0.16, -0.12, 0.12); g.add(f); return flat(g, 1.24, -0.32);
}
function compass() {
  const g = new T.Group(); on(g, M(disc(0.96, 0.32, 0.13), { color: C.violet }), 0); on(g, M(disc(0.74, 0.08, 0.04), { color: C.white }), 0.15);
  for (let i = 0; i < 4; i++) { const m = M(rbox(0.09, 0.17, 0.05, 0.04, 0.02), { color: C.violetHi }); const t = new T.Group(); m.position.set(0, 0.57, 0.21); t.add(m); t.rotation.z = (i * Math.PI) / 2; g.add(t); }
  const nd = new T.Group(); for (const s of [1, -1]) { const q = new T.Shape(); q.moveTo(-0.14, 0); q.lineTo(0.14, 0); q.lineTo(0, 0.5 * s); q.closePath(); nd.add(M(puff(q, 0.05, 0.03, 5), { color: s > 0 ? C.gold : C.violet })); } nd.rotation.z = -0.7; nd.position.z = 0.27; g.add(nd); on(g, M(new T.SphereGeometry(0.085, 24, 16), { color: C.white }), 0.34); return flat(g);
}
function calendar() {
  const g = new T.Group(); g.add(M(rbox(1.62, 1.5, 0.3, 0.24, 0.08).translate(0, -0.08, 0), { color: C.white })); g.add(M(rbox(1.66, 0.5, 0.34, 0.2, 0.08).translate(0, 0.5, 0), { color: C.violet }));
  for (const s of [-1, 1]) g.add(M(new T.CapsuleGeometry(0.075, 0.26, 12, 24).translate(s * 0.42, 0.8, 0.05), { color: C.gold, metalness: 0.3 }));
  for (let r0 = 0; r0 < 2; r0++) for (let c = 0; c < 3; c++) g.add(M(rbox(0.28, 0.25, 0.06, 0.08, 0.025).translate((c - 1) * 0.44, -0.13 - r0 * 0.4, 0.17), { color: r0 && c === 2 ? C.gold : C.violetHi })); return flat(g, 1.26);
}
/** Sovg'a qutisi. Shakl va nisbatlar Tripo modelidan (binafsha quti, oltin lenta); korpus ichi bo'sh, qopqoq orqa qirrasidan ochiladi. */
const rsq = (w, rad, P = T.Shape) => { const s = new P(), h = w / 2; s.moveTo(-h + rad, -h); s.lineTo(h - rad, -h); s.quadraticCurveTo(h, -h, h, -h + rad); s.lineTo(h, h - rad); s.quadraticCurveTo(h, h, h - rad, h); s.lineTo(-h + rad, h); s.quadraticCurveTo(-h, h, -h, h - rad); s.lineTo(-h, -h + rad); s.quadraticCurveTo(-h, -h, -h + rad, -h); return s; };
const up = (g) => g.rotateX(-Math.PI / 2);
function gift({ open = 0, zoom, y, seq = false }) {
  const box = { color: C.violet, roughness: 0.32 }, rib = { color: C.gold, metalness: 0.22, roughness: 0.26, emissive: C.goldD, emissiveIntensity: 0.16 };
  const g = new T.Group(), W = 1.36, H = 1.0;
  const ring = rsq(W - 0.1, 0.13); ring.holes.push(rsq(W - 0.24, 0.1, T.Path));
  g.add(M(up(puff(ring, H - 0.1, 0.05, 6)), box)); const floor = M(up(puff(rsq(W - 0.14, 0.13), 0.04, 0.04, 6)), box); floor.position.y = -H / 2 + 0.07; g.add(floor);
  const glow = new T.Mesh(up(new T.ShapeGeometry(rsq(W - 0.2, 0.1))), new T.MeshBasicMaterial({ color: '#FFE9A8', toneMapped: false })); glow.position.y = H / 2 - 0.3; g.add(glow);
  for (let i = 0; i < 4; i++) { const s = M(rbox(0.3, H - 0.02, 0.09, 0.04, 0.03), rib), t = new T.Group(); s.position.z = W / 2 - 0.005; t.add(s); t.rotation.y = (i * Math.PI) / 2; g.add(t); }
  const lid = new T.Group(), L = W + 0.14, h = 0.4; lid.add(M(up(puff(rsq(L - 0.14, 0.13), h - 0.14, 0.07, 10)), box));
  for (const a of [0, Math.PI / 2]) { const s = M(rbox(L + 0.06, h + 0.06, 0.3, 0.1, 0.035), rib); s.rotation.y = a; lid.add(s); }
  const loop = () => { const s = new T.Shape(); s.moveTo(0, -0.05); s.bezierCurveTo(0.2, -0.16, 0.66, -0.12, 0.7, 0.2); s.bezierCurveTo(0.72, 0.5, 0.34, 0.5, 0, 0.09); const q = new T.Path(); q.moveTo(0.17, 0.05); q.bezierCurveTo(0.3, -0.01, 0.55, 0, 0.57, 0.2); q.bezierCurveTo(0.57, 0.36, 0.36, 0.3, 0.17, 0.12); s.holes.push(q); return puff(s, 0.2, 0.05, 8); };
  const inner = M(up(puff(rsq(L - 0.2, 0.12), 0.02, 0.03, 4)), { color: C.violetHi, roughness: 0.6, clearcoat: 0.2 }); inner.position.y = -h / 2 - 0.02; lid.add(inner);
  const bow = new T.Group(); for (const s of [0, 1]) { const m = M(loop(), rib), t = new T.Group(); m.rotation.z = 0.12; t.add(m); t.rotation.y = s * Math.PI; bow.add(t); }
  for (const s of [-1, 1]) { const m = M(rbox(0.62, 0.075, 0.2, 0.03, 0.03).translate(0.32, 0, 0), rib), t = new T.Group(); m.rotation.z = -0.1; t.add(m); t.rotation.y = s * 0.62 - Math.PI / 2; t.position.y = 0.03; bow.add(t); }
  const knot = M(new T.SphereGeometry(0.17, 40, 28).scale(1, 0.86, 1.05), rib); knot.position.y = 0.1; bow.add(knot); bow.position.y = h / 2 + 0.03; bow.rotation.y = 0.3; lid.add(bow);
  const hinge = new T.Group(); hinge.position.set(0, H / 2 - 0.12, -L / 2 + 0.05); lid.position.set(0, h / 2, L / 2 - 0.05); hinge.add(lid); g.add(hinge);
  const w = new T.Group(); w.add(g); g.position.y = y; g.rotation.y = -0.5; w.rotation.x = 0.36;
  // Avval bir oz bosiladi, keyin qopqoq tez ko'tarilib, sekin to'xtaydi (ease-out, sakramaydi).
  const set = (t) => { const a = t < 0.12 ? 0 : 1 - Math.pow(2, -9 * ((t - 0.12) / 0.88)); const k = Math.min(1, a * 1.002); hinge.rotation.x = -1.92 * k; const q = t < 0.24 ? Math.sin((t / 0.24) * Math.PI) * 0.05 : 0; g.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5); glow.visible = k > 0; };
  set(open); return { obj: w, zoom, size: seq ? 400 : S, at: seq ? set : () => {} };
}
const ITEMS = { gift: () => gift({ zoom: 1.2, y: -0.28 }), 'gift-opened': () => gift({ open: 1, zoom: 1.62, y: -0.5 }), 'gift-open': () => gift({ zoom: 1.72, y: -0.5, seq: true }),  umbrella, trophy, target, headphones, book, film, star, shield, check, medal, chat, compass, calendar };

const MAKE = { ...ITEMS,  coin: () => coin(), flame: () => flame(true), 'flame-off': () => flame(false), fish: () => fish(true), 'fish-off': () => fish(false), bolt: () => bolt() };
window.shoot = (name, n) => {
  const it = MAKE[name](); const px = it.size ?? S; r.setSize(px, px); const sc = new T.Scene(); sc.environment = env; sc.environmentIntensity = 0.75; sc.add(it.obj);
  const key = new T.DirectionalLight('#fff', 2.4); key.position.set(-2, 3.4, 4); sc.add(key);
  const rim = new T.DirectionalLight(C.pinkHi, 1.4); rim.position.set(3, -1, -2); sc.add(rim);
  const cam = new T.PerspectiveCamera(24, 1, 0.1, 50); cam.position.z = it.zoom / Math.tan((12 * Math.PI) / 180);
  const out = []; for (let k = 0; k < n; k++) { it.at(n === 1 ? 0 : k / (n - 1)); r.render(sc, cam); out.push(r.domElement.toDataURL('image/png')); } return out;
};
window.ready = true;
