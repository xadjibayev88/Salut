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

const MAKE = { coin: () => coin(), flame: () => flame(true), 'flame-off': () => flame(false), fish: () => fish(true), 'fish-off': () => fish(false), bolt: () => bolt() };
window.shoot = (name, n) => {
  const it = MAKE[name](); const sc = new T.Scene(); sc.environment = env; sc.environmentIntensity = 0.75; sc.add(it.obj);
  const key = new T.DirectionalLight('#fff', 2.4); key.position.set(-2, 3.4, 4); sc.add(key);
  const rim = new T.DirectionalLight(C.pinkHi, 1.4); rim.position.set(3, -1, -2); sc.add(rim);
  const cam = new T.PerspectiveCamera(24, 1, 0.1, 50); cam.position.z = it.zoom / Math.tan((12 * Math.PI) / 180);
  const out = []; for (let k = 0; k < n; k++) { it.at(n === 1 ? 0 : k / (n - 1)); r.render(sc, cam); out.push(r.domElement.toDataURL('image/png')); } return out;
};
window.ready = true;
