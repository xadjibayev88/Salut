// Poyga yo'li: perspektivadagi yo'l, uch rangli darvoza va yo'l chetidagi narsalar (oldindan chizilgan 3D rasmlar). Faqat canvas 2D.
export interface RoadLook { gates: HTMLImageElement[]; props: HTMLImageElement[]; c: Record<'sky0' | 'sky1' | 'land' | 'road' | 'road2' | 'line', string> }

const img = (src: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(i); i.src = src; });
let cache: Promise<RoadLook> | null = null;
export function loadSprites(): Promise<RoadLook> {
  return (cache ??= Promise.all(['gate-0', 'gate-1', 'gate-2', 'prop-0', 'prop-1'].map((n) => img(`./arcade/${n}.webp`))).then((a) => {
    const el = document.querySelector('.ar-lanes') ?? document.documentElement;
    const v = (k: string) => getComputedStyle(el).getPropertyValue(`--ar-${k}`).trim();
    return { gates: a.slice(0, 3), props: a.slice(3), c: { sky0: v('sky0'), sky1: v('sky1'), land: v('land'), road: v('road'), road2: v('road2'), line: v('line') } };
  }));
}

const HORIZON = 0.4, NEAR = 0.86, FAR = 7;
/** z: 1 — ufqda, 0 — maskot oldida. Ekrandagi masshtab: 1 yaqinda, 1/FAR uzoqda. */
export const scaleAt = (z: number) => 1 / (1 + Math.max(-0.12, z) * (FAR - 1));

export function drawRoad(g: CanvasRenderingContext2D, travel: number, z: number, look: RoadLook | null, reveal: number) {
  const { width: w, height: h } = g.canvas;
  if (!look || !w) return;
  const { c } = look;
  const hy = h * HORIZON, ny = h * NEAR, lane = Math.min(w * 0.3, h * 0.2);
  const yAt = (s: number) => hy + (ny - hy) * s;
  const sky = g.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, c.sky0); sky.addColorStop(1, c.sky1);
  g.fillStyle = sky; g.fillRect(0, 0, w, hy + 1);
  g.fillStyle = c.land; g.fillRect(0, hy, w, h - hy);
  const quad = (x0: number, x1: number, s0: number, s1: number, fill: string) => {
    g.fillStyle = fill; g.beginPath();
    g.moveTo(w / 2 + x0 * s0, yAt(s0)); g.lineTo(w / 2 + x1 * s0, yAt(s0)); g.lineTo(w / 2 + x1 * s1, yAt(s1)); g.lineTo(w / 2 + x0 * s1, yAt(s1)); g.fill();
  };
  const S0 = 0.02, S1 = 1.7, R = lane * 1.56;
  quad(-R - lane * 0.12, R + lane * 0.12, S0, S1, c.line);
  quad(-R, R, S0, S1, c.road);
  quad(-lane / 2, lane / 2, S0, S1, c.road2);
  // Yo'lak chiziqlari oldinga oqib keladi.
  const N = 9, off = travel % 1;
  for (let i = N; i >= 0; i--) {
    const a = scaleAt((i + 1 - off) / N - 0.1), b = scaleAt((i + 0.45 - off) / N - 0.1);
    for (const sx of [-0.5, 0.5]) quad(lane * sx - lane * 0.025, lane * sx + lane * 0.025, a, b, c.line);
  }
  const put = (im: HTMLImageElement, x: number, zz: number, size: number, alpha = 1) => {
    if (!im.naturalWidth) return;
    const s = scaleAt(zz), d = size * s;
    g.globalAlpha = alpha * Math.min(1, (1 - zz) * 7);
    g.drawImage(im, w / 2 + x * s - d / 2, yAt(s) - d * 0.94, d, d);
    g.globalAlpha = 1;
  };
  const gates = () => { if (z < 1 && z > -0.1) for (let i = 0; i < 3; i++) put(look.gates[i], (i - 1) * lane, z, lane * 1.02, reveal >= 0 && reveal !== i ? 0.35 : 1); };
  let drawn = false;
  const P = 5, o2 = (travel * 0.62) % 1;
  for (let i = P - 1; i >= 0; i--) {
    const pz = (i + 1 - o2) / P;
    if (!drawn && pz < z) { gates(); drawn = true; }
    const k = Math.floor(travel * 0.62) + i;
    put(look.props[k % 2], -R - lane * 0.62, pz, lane * 1.05);
    put(look.props[(k + 1) % 2], R + lane * 0.62, pz, lane * 1.05);
  }
  if (!drawn) gates();
}
