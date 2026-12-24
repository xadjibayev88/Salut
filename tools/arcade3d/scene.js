// O'yin kartalari va o'yin ichidagi 3D narsalar. Ranglar palette.json dan (har ilovada o'ziniki). Rasmga olish: render.cjs, yig'ish: pack.py.
// Har sahna { back, front }: maskot ikkalasining orasiga qo'yiladi.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const P = await (await fetch('/palette.json')).json();
const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.08;
r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
document.body.appendChild(r.domElement);
const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
const M = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.14, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const a = new T.Mesh(g, typeof m === 'string' ? M(m) : m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; return a; };
const box = (w, h, d, rad, c, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 8, rad), c, x, y, z);
const ball = (s, c, x, y, z) => mesh(new T.SphereGeometry(s, 48, 32), c, x, y, z);
const cyl = (a, b, h, c, x, y, z) => mesh(new T.CylinderGeometry(a, b, h, 56), c, x, y, z);
const tube = (pts, rad, c, closed = false) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), closed, 'catmullrom', 0.5), 90, rad, 24, closed), c);
const group = (...a) => { const g = new T.Group(); a.flat().forEach((x) => x && g.add(x)); return g; };
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const puff = (shape, depth, bevel) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 10, curveSegments: 40 }); g.translate(0, 0, -depth / 2); return g; };

function label(text, color, h = 0.5, weight = 800) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 256;
  g.font = `${weight} 170px "Unbounded","Noto Sans CJK KR","Noto Sans CJK JP",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 256, 136, 480);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.Mesh(new T.PlaneGeometry(h * 2, h), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
}
function arch(c, w = 1.5, h = 1.9, rad = 0.2) {
  const a = w / 2, k = h - a, pts = [[-a, 0, 0], [-a, k * 0.5, 0], [-a, k, 0]];
  for (let i = 1; i < 12; i++) { const t = Math.PI - (Math.PI * i) / 12; pts.push([Math.cos(t) * a, k + Math.sin(t) * a, 0]); }
  pts.push([a, k, 0], [a, k * 0.5, 0], [a, 0, 0]);
  return group(tube(pts, rad, c), cyl(rad * 1.5, rad * 1.7, 0.16, c, -a, 0.06, 0), cyl(rad * 1.5, rad * 1.7, 0.16, c, a, 0.06, 0));
}
function bubble(text, c, ink, flip = 1, w = 1.5, h = 0.94) {
  const s = new T.Shape(), a = w / 2, b = h / 2, q = 0.3;
  s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q);
  s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b - 0.02, -a - 0.12, -b - 0.16); s.quadraticCurveTo(-a + 0.12, -b - 0.12, -a + q, -b);
  const m = mesh(puff(s, 0.14, 0.09), c); m.scale.x = flip;
  const t = label(text, ink, h * 0.86); t.position.z = 0.18;
  return group(m, t);
}
function cloud(c) {
  const parts = [[0, 0, 0, 0.95], [-0.95, -0.2, 0, 0.7], [0.98, -0.22, 0, 0.72], [-0.45, 0.45, -0.1, 0.72], [0.5, 0.42, -0.1, 0.66], [-1.55, -0.42, 0, 0.44], [1.6, -0.44, 0, 0.44], [0, -0.35, 0.2, 0.8]];
  const m = M(c, { roughness: 0.55, clearcoat: 0.35 });
  const g = group(parts.map(([x, y, z, s]) => mesh(new T.SphereGeometry(s, 56, 40), m, x, y, z)));
  for (const s of [-1, 1]) g.add(tube([[s * 0.52 - 0.2, 0.06, 0.93], [s * 0.52, -0.06, 0.99], [s * 0.52 + 0.2, 0.06, 0.93]].map(([x, y, z]) => [x, y, z + 0.05]), 0.045, P.ink), mesh(new T.SphereGeometry(0.13, 32, 20).scale(1.25, 0.8, 0.35), M(P.bHi, { roughness: 0.6 }), s * 0.82, -0.2, 0.96));
  g.add(mesh(new T.SphereGeometry(0.1, 32, 20).scale(1, 1.1, 0.5), P.ink, 0, -0.27, 1.02));
  return g;
}
const pawn = (c) => { const pts = [[0, 0], [0.42, 0], [0.44, 0.08], [0.34, 0.2], [0.2, 0.5], [0.16, 0.72], [0.27, 0.78], [0.27, 0.84], [0, 0.86]].map((p) => new T.Vector2(...p)); return group(mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(60), 64), c), ball(0.29, c, 0, 1.06, 0)); };
const tree = ([a, b]) => group(cyl(0.12, 0.16, 0.7, P.pale, 0, 0.35, 0), ball(0.62, a, 0, 1.15, 0), ball(0.42, b, -0.4, 0.86, 0.2), ball(0.4, b, 0.42, 0.95, 0.12), ball(0.34, a, 0.05, 1.68, 0.05));
const lamp = ([a, b]) => group(cyl(0.3, 0.36, 0.14, a, 0, 0.07, 0), cyl(0.07, 0.09, 1.6, a, 0, 0.85, 0), ball(0.36, M(b, { emissive: b, emissiveIntensity: 0.35 }), 0, 1.85, 0), cyl(0.2, 0.2, 0.1, a, 0, 1.52, 0));
function dieFace(n) { const o = 0.27; return { 1: [[0, 0]], 2: [[-o, -o], [o, o]], 3: [[-o, -o], [0, 0], [o, o]], 4: [[-o, -o], [o, o], [-o, o], [o, -o]], 5: [[-o, -o], [o, o], [-o, o], [o, -o], [0, 0]], 6: [[-o, -o], [-o, 0], [-o, o], [o, -o], [o, 0], [o, o]] }[n]; }
function die(c, dot) {
  const g = group(box(1.2, 1.2, 1.2, 0.24, c, 0, 0, 0)), geo = new T.SphereGeometry(0.115, 28, 18).scale(1, 1, 0.35);
  const put = (n, rx, ry) => { const f = new T.Group(); dieFace(n).forEach(([x, y]) => f.add(mesh(geo, dot, x, y, 0.6))); f.rotation.set(rx, ry, 0); g.add(f); };
  put(5, 0, 0); put(3, 0, Math.PI / 2); put(6, -Math.PI / 2, 0); put(2, 0, -Math.PI / 2); return g;
}

const S = {
  lanes: () => ({
    back: group(at(box(5.6, 0.36, 4.4, 0.18, P.a, 0, 0, 0), 0, -0.2, -0.2), at(box(1.7, 0.05, 4.2, 0.02, P.aHi, 0, 0, 0), 0, 0, -0.2), [-0.87, 0.87].flatMap((x) => [-1.9, -0.95, 0, 0.95].map((z) => box(0.1, 0.05, 0.56, 0.02, P.white, x, 0.02, z + 0.2))),
      P.gates.map((c, i) => at(arch(c), (i - 1) * 1.74, 0, -1.4))),
    front: group([[-2.5, 0.75, 0.9, 1], [-2.75, 0.45, 0.7, 0.8], [-2.45, 0.18, 0.5, 0.6]].map(([x, y, z, w]) => at(mesh(new T.CapsuleGeometry(0.06, w, 12, 24), P.white), x, y + 0.2, z + 0.6, 0, 0, Math.PI / 2))),
  }),
  rain: () => ({
    back: group(at(bubble(P.glyphs[0], P.white, P.ink), -1.9, 2.35, -0.6, 0, 0.18, 0.12), at(bubble(P.glyphs[1], P.a, P.white, -1), 1.75, 2.75, -0.8, 0, -0.2, -0.1), at(bubble(P.glyphs[3], P.c, P.ink, -1), 2.15, 1.15, -0.1, 0, -0.24, 0.1)),
    front: group(at(bubble(P.glyphs[2], P.b, P.white), -2.2, 0.62, 0.7, 0, 0.2, -0.08)),
  }),
  wheel: () => {
    const win = [P.bHi, P.white, P.aHi], items = [ball(0.3, P.b, 0, 0, 0), box(0.46, 0.46, 0.3, 0.12, P.a, 0, 0, 0), mesh(new T.TorusGeometry(0.22, 0.09, 24, 48), P.a)];
    return {
      back: group(box(3.7, 2.7, 1.2, 0.42, P.a, 0.5, 1.42, -0.6), box(3.2, 1.32, 0.3, 0.2, P.night, 0.5, 1.6, 0), win.map((c, i) => group(box(0.9, 1.08, 0.2, 0.14, c, 0.5 + (i - 1) * 1.0, 1.6, 0.12), at(items[i], 0.5 + (i - 1) * 1.0, 1.6, 0.36))), box(2.4, 0.3, 0.3, 0.14, P.b, 0.5, 0.5, 0.05), box(4.1, 0.34, 1.6, 0.16, P.aHi, 0.5, 0.05, -0.5), cyl(0.09, 0.09, 1.3, P.white, 2.6, 1.75, -0.4), ball(0.29, P.b, 2.6, 2.5, -0.4), box(0.5, 0.5, 0.5, 0.18, P.aHi, 2.45, 1.1, -0.4)),
      front: group(),
    };
  },
  cloud: () => ({ back: group(at(cloud(P.aHi), 0.55, 2.35, -0.6, 0.06, -0.16, 0), at(label('z', P.bHi, 0.9), 2.55, 3.25, 0, 0, 0, 0.2), at(label('z', P.white, 0.62), 3.0, 3.75, 0, 0, 0, -0.1)), front: group() }),
  spar: () => ({
    back: group(box(5.6, 0.4, 3.4, 0.18, P.night, 0, 0, -0.4), box(5.0, 0.08, 2.9, 0.04, P.white, 0, 0.23, -0.4), [-2.5, 2.5].map((x) => cyl(0.13, 0.13, 2.0, P.b, x, 1.1, -1.8)), [0.75, 1.2, 1.65].map((y, i) => tube([[-2.5, y, -1.8], [0, y - 0.05, -1.8], [2.5, y, -1.8]], 0.05, [P.white, P.aHi, P.white][i])), at(bubble('?!', P.a, P.white, -1), 1.75, 2.35, -0.3, 0, -0.2, 0.08)),
    front: group(at(bubble('!', P.c, P.ink, 1), -1.95, 1.55, 0.6, 0, 0.24, -0.1)),
  }),
  ludo: () => ({ back: group(box(4.6, 0.3, 3.4, 0.14, P.white, 0, 0, 0), [[P.a, -1.4, -0.85], [P.b, 1.4, -0.85], [P.c, -1.4, 0.85], [P.d, 1.4, 0.85]].map(([c, x, z]) => group(box(1.4, 0.1, 1.3, 0.05, c, x, 0.17, z), at(pawn(c), x, 0.24, z)))), front: group(at(die(P.white, P.ink), 0.1, 1.15, 1.3, 0.35, 0.6, 0.12)) }),
  duel: () => {
    const b = new T.Shape(); [[0.25, 1.3], [-0.75, -0.12], [-0.1, -0.12], [-0.3, -1.3], [0.75, 0.24], [0.1, 0.24]].forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
    return { back: group(at(bubble(P.glyphs[0], P.a, P.white), -1.6, 1.9, -0.2, 0, 0.3, 0.1), at(bubble(P.glyphs[1], P.c, P.ink, -1), 1.6, 1.15, -0.2, 0, -0.3, -0.08)), front: group(at(mesh(puff(b, 0.2, 0.1), P.white), 0, 1.5, 0.7, 0, -0.2, 0)) };
  },
  geo: () => {
    const g = group(ball(1.45, P.c, 0, 1.6, 0)), land = [[-0.75, 0.62, 0.36], [-0.45, 0.45, 0.34], [-0.62, 0.2, 0.26], [-0.4, 0.05, 0.16], [-0.28, -0.3, 0.27], [-0.2, -0.62, 0.24], [-0.24, -0.9, 0.14], [0.55, 0.78, 0.3], [0.85, 0.5, 0.34], [0.5, 0.35, 0.2], [0.62, 0.02, 0.3], [0.72, -0.3, 0.22], [0.98, -0.72, 0.2]];
    land.forEach(([x, y, s]) => { const v = new T.Vector3(x, y, Math.sqrt(Math.max(0.05, 1.96 - x * x - y * y))).normalize(); const m = mesh(new T.SphereGeometry(s, 40, 24).scale(1, 1, 0.18), M(P.white, { roughness: 0.5 })); m.position.copy(v.clone().multiplyScalar(1.4)).add(new T.Vector3(0, 1.6, 0)); m.lookAt(v.multiplyScalar(4).add(new T.Vector3(0, 1.6, 0))); g.add(m); });
    const pin = group(ball(0.4, P.d, 0, 0.9, 0), mesh(new T.ConeGeometry(0.33, 0.85, 48).rotateX(Math.PI), P.d, 0, 0.36, 0), ball(0.17, P.white, 0, 0.94, 0.3));
    return { back: group(at(mesh(new T.TorusGeometry(1.95, 0.06, 20, 120), P.white), 0, 1.6, 0, 1.25, 0.3, 0), g), front: group(at(pin, 0.55, 2.2, 1.3, 0.15, 0, -0.18)) };
  },
  spy: () => ({ back: group([P.bHi, P.bHi, P.c, P.bHi].map((c, i) => at(pawn(c), -2.0 + i * 1.33, 0, -0.4)).map((o) => (o.scale.setScalar(1.35), o))), front: group(at(group(mesh(new T.TorusGeometry(0.72, 0.13, 24, 80), P.white), mesh(new T.CircleGeometry(0.68, 64), new T.MeshPhysicalMaterial({ color: P.aHi, transparent: true, opacity: 0.28, roughness: 0.05 })), at(mesh(new T.CapsuleGeometry(0.13, 0.95, 12, 32), P.a), 0.86, -0.95, 0, 0, 0, 0.74)), 0.75, 1.35, 1.1, 0, -0.15, 0)) }),
  liar: () => ({ back: group([[-1.7, P.white, P.ink, 'O', 0.2], [0, P.b, P.white, '?', 0], [1.7, P.white, P.ink, 'O', -0.2]].map(([x, c, ink, t, ry], i) => { const l = label(t, ink, 1.15); l.position.z = 0.16; return at(group(box(1.45, 2.0, 0.26, 0.2, c, 0, 0, 0), l), x, i === 1 ? 1.75 : 1.3, i === 1 ? 0.5 : -0.2, 0, ry, i === 1 ? 0.08 : (i - 1) * -0.1); })), front: group() }),
};
const SPRITES = {
  'gate-0': () => arch(P.gates[0], 1.7, 2.0, 0.21), 'gate-1': () => arch(P.gates[1], 1.7, 2.0, 0.21), 'gate-2': () => arch(P.gates[2], 1.7, 2.0, 0.21),
  'prop-0': () => tree(P.propA), 'prop-1': () => lamp(P.propB), 'sleep-cloud': () => at(cloud(P.aHi), 0, 1.0, 0),
};
export const names = { scenes: Object.keys(S), sprites: Object.keys(SPRITES) };

function shoot(obj, w, h, cam) {
  r.setSize(w, h, false); r.setClearColor(0, 0);
  const s = new T.Scene(); s.environment = env; s.environmentIntensity = 0.62; s.add(obj);
  const k = new T.DirectionalLight('#ffffff', 2.1); k.position.set(-3.5, 7, 6); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 7; k.shadow.normalBias = 0.03;
  Object.assign(k.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); s.add(k);
  const c = new T.PerspectiveCamera(cam.fov, w / h, 0.1, 60); c.position.set(...cam.pos); c.lookAt(...cam.to);
  r.render(s, c); return r.domElement.toDataURL('image/png');
}
window.shoot = (n) => {
  if (S[n]) { const o = S[n](), cam = { fov: 24, pos: [0, 3.6, 11.4], to: [0, 1.5, 0] }; return [shoot(o.back, 1200, 900, cam), shoot(o.front, 1200, 900, cam)]; }
  return [shoot(SPRITES[n](), n === 'sleep-cloud' ? 900 : 480, n === 'sleep-cloud' ? 620 : 480, n === 'sleep-cloud' ? { fov: 22, pos: [0, 1.4, 11.2], to: [0, 1.05, 0] } : { fov: 20, pos: [0, 1.6, 7.3], to: [0, 1.1, 0] })];
};
window.names = names; window.ready = true;
