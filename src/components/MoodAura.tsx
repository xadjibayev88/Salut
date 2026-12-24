// Tuyg'u aurasi: katta maskot ortidagi jonli shakl. Har gapning tuyg'usida shakli, rangi va belgilari o'zgaradi (yurak, alanga, savol…),
// ustoz gapirsa — uning ovozi bilan, o'quvchi gapirsa — mikrofoni bilan to'lqinlanadi. Shakldan shaklga oqib o'tadi, almashib qolmaydi.
// Daraja shinadan o'qiladi (React qayta chizmaydi). Rang faqat CSS'dan: --m1, --m2, --m-ink. Uch ilovada bir xil fayl.
import { useEffect, useRef } from 'react';
import { reducedMotion } from '../engine/reduce-motion';
import { voiceLevel } from '../engine/voice/level';
import type { ViviCue, ViviCueFace } from '../shared/vivi-cue';

export type AuraMode = 'tutor' | 'user' | 'think' | 'calm';
type Sign = 'spark' | 'star' | 'heart' | 'ask' | 'bang' | 'drop' | 'dots' | 'ring';
/** move: float — sekin suzadi, rise — ko'tariladi, fall — tushadi, orbit — atrofda aylanadi, grow — ichkaridan kengayadi. */
type Look = { base: Float32Array; lobes: number; amp: number; speed: number; flame?: number; signs?: { kind: Sign; n: number; move: 'float' | 'rise' | 'fall' | 'orbit' | 'grow'; size: number } };

const N = 160, TAU = Math.PI * 2;
/** Burchak tepadan soat yo'nalishida: 0 — tepa. */
const shape = (f: (a: number) => number) => {
  const r = Float32Array.from({ length: N }, (_, i) => f((i / N) * TAU));
  const mean = r.reduce((s, v) => s + v, 0) / N;
  return r.map((v) => v / mean);
};
const round = shape(() => 1);
/** Kvadratsimon: n katta — burchakliroq, sx/sy — cho'zilishi. */
const pill = (n: number, sx: number, sy: number, turn = 0) => shape((a) => 1 / (Math.abs(Math.sin(a - turn) / sx) ** n + Math.abs(Math.cos(a - turn) / sy) ** n) ** (1 / n));
const petals = (k: number, d: number, turn = 0) => shape((a) => 1 + d * Math.cos(k * (a - turn)));
/** Uchlari yumaloq yulduz. */
const star = (k: number, d: number) => shape((a) => 1 + d * (Math.asin(Math.cos(k * a) * 0.94) / 1.22));
const heart = (() => {
  const r = new Float32Array(N);
  for (let j = 0; j < 1440; j++) {
    const t = (j / 1440) * TAU, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.5;
    const i = Math.round((((Math.atan2(x, y) + TAU) % TAU) / TAU) * N) % N;
    r[i] = Math.max(r[i], Math.hypot(x, y));
  }
  // Tepadagi o'yiq yumshatiladi: maskot boshi ortida ham yurak ekani bilinib tursin.
  return shape((a) => { const i = Math.round((a / TAU) * N) % N; return (r[(i + N - 1) % N] + r[i] + r[(i + 1) % N]) / 3; }).map((v) => v * 0.93);
})();

const LOOKS: Record<ViviCueFace, Look> = {
  neutral: { base: round, lobes: 3, amp: 0.022, speed: 0.7 },
  happy: { base: petals(6, 0.045), lobes: 6, amp: 0.02, speed: 0.9, signs: { kind: 'spark', n: 3, move: 'float', size: 0.1 } },
  amused: { base: petals(8, 0.05), lobes: 4, amp: 0.045, speed: 2.4, signs: { kind: 'spark', n: 4, move: 'rise', size: 0.085 } },
  curious: { base: pill(2.3, 0.95, 1.06, 0.32), lobes: 2, amp: 0.03, speed: 1.1, signs: { kind: 'ask', n: 1, move: 'float', size: 0.2 } },
  confused: { base: shape((a) => 1 + 0.06 * Math.sin(2 * a + 0.6) + 0.055 * Math.cos(3 * a) + 0.03 * Math.sin(5 * a)), lobes: 3, amp: 0.05, speed: 1.3, signs: { kind: 'ask', n: 3, move: 'orbit', size: 0.15 } },
  surprised: { base: star(12, 0.1), lobes: 12, amp: 0.02, speed: 1.2, signs: { kind: 'bang', n: 2, move: 'float', size: 0.18 } },
  supportive: { base: heart, lobes: 2, amp: 0.018, speed: 1.4, signs: { kind: 'heart', n: 4, move: 'rise', size: 0.12 } },
  proud: { base: petals(12, 0.055), lobes: 12, amp: 0.012, speed: 0.6, signs: { kind: 'star', n: 3, move: 'orbit', size: 0.13 } },
  excited: { base: star(8, 0.15), lobes: 4, amp: 0.045, speed: 2.8, signs: { kind: 'star', n: 5, move: 'orbit', size: 0.12 } },
  skeptical: { base: pill(3.4, 1, 0.94, 0.2), lobes: 2, amp: 0.02, speed: 0.6, signs: { kind: 'ask', n: 1, move: 'float', size: 0.17 } },
  unimpressed: { base: pill(3.8, 1.12, 0.88), lobes: 2, amp: 0.01, speed: 0.4, signs: { kind: 'dots', n: 1, move: 'float', size: 0.17 } },
  fired_up: { base: pill(2.6, 1.02, 0.96), lobes: 5, amp: 0.025, speed: 3.4, flame: 0.4 },
  nervous: { base: round, lobes: 14, amp: 0.034, speed: 7, signs: { kind: 'drop', n: 3, move: 'fall', size: 0.1 } },
  sad: { base: shape((a) => 1 - 0.13 * Math.cos(a) - 0.02 * Math.cos(2 * a)), lobes: 2, amp: 0.014, speed: 0.5, signs: { kind: 'drop', n: 2, move: 'fall', size: 0.12 } },
  sly: { base: pill(1.55, 1.08, 1.02, 0.12), lobes: 2, amp: 0.026, speed: 0.9, signs: { kind: 'spark', n: 1, move: 'float', size: 0.16 } },
  calm: { base: round, lobes: 2, amp: 0.012, speed: 0.4, signs: { kind: 'ring', n: 3, move: 'grow', size: 1 } },
};

/** Tananing shu tuyg'udagi turishi: afisha (kuchsiz telefon) ham tuyg'uni bildiradi. */
export const POSE: Partial<Record<ViviCueFace, string>> = {
  curious: 'rotate(-4deg)', confused: 'rotate(4deg)', surprised: 'translateY(-1.5%) scale(1.04)', proud: 'translateY(-2%) scale(1.03)', excited: 'translateY(-1%) scale(1.03)',
  skeptical: 'rotate(4deg) translateX(-1%)', unimpressed: 'translateY(1.5%) scale(1.02,.97)', fired_up: 'scale(1.06)', nervous: 'scale(.97)', sad: 'translateY(2.5%) scale(.96)', sly: 'rotate(-3deg) translateX(1.5%)',
};
/** Gap boshidagi harakat: bir marta, ovoz bilan birga. */
const MOVE: Record<NonNullable<ViviCue['action']>, Keyframe[]> = {
  blink: [{ transform: 'none' }, { transform: 'scale(1.03,.96)', offset: 0.3 }, { transform: 'none' }],
  head_tilt: [{ transform: 'none' }, { transform: 'rotate(-6deg)', offset: 0.35 }, { transform: 'none' }],
  ear_perk: [{ transform: 'none' }, { transform: 'scale(.97,1.06)', offset: 0.3 }, { transform: 'none' }],
  hop: [{ transform: 'none' }, { transform: 'scale(1.05,.93)', offset: 0.16 }, { transform: 'translateY(-9%) scale(.97,1.04)', offset: 0.44 }, { transform: 'scale(1.04,.95)', offset: 0.72 }, { transform: 'none' }],
  giggle: [{ transform: 'none' }, { transform: 'translateY(-2.5%)', offset: 0.18 }, { transform: 'translateY(0)', offset: 0.36 }, { transform: 'translateY(-2%)', offset: 0.54 }, { transform: 'translateY(0)', offset: 0.72 }, { transform: 'none' }],
  tail_wag: [{ transform: 'none' }, { transform: 'rotate(3deg)', offset: 0.3 }, { transform: 'rotate(-3deg)', offset: 0.62 }, { transform: 'none' }],
  wave: [{ transform: 'none' }, { transform: 'rotate(5deg) translateX(1.5%)', offset: 0.25 }, { transform: 'rotate(-3deg)', offset: 0.55 }, { transform: 'none' }],
  nod: [{ transform: 'none' }, { transform: 'translateY(2.5%) scale(1.02,.96)', offset: 0.22 }, { transform: 'none', offset: 0.45 }, { transform: 'translateY(2%) scale(1.02,.97)', offset: 0.66 }, { transform: 'none' }],
  head_shake: [{ transform: 'none' }, { transform: 'translateX(-2.5%) rotate(-3deg)', offset: 0.22 }, { transform: 'translateX(2.5%) rotate(3deg)', offset: 0.5 }, { transform: 'translateX(-1.2%) rotate(-1deg)', offset: 0.76 }, { transform: 'none' }],
  lean_in: [{ transform: 'none' }, { transform: 'translateY(3%) scale(1.09)', offset: 0.4 }, { transform: 'none' }],
};
const OWN: Record<ViviCueFace, NonNullable<ViviCue['action']>> = {
  neutral: 'nod', happy: 'hop', amused: 'giggle', curious: 'lean_in', confused: 'head_tilt', surprised: 'ear_perk', supportive: 'nod', proud: 'hop', excited: 'hop',
  skeptical: 'lean_in', unimpressed: 'blink', fired_up: 'lean_in', nervous: 'head_shake', sad: 'head_shake', sly: 'lean_in', calm: 'nod',
};
/** AI ishora tanlagan bo'lsa — o'shani, bo'lmasa shu tuyg'uning o'z harakatini. */
export const moveOf = (cue: ViviCue): Keyframe[] => MOVE[cue.action ?? OWN[cue.face]];

export function MoodAura({ mode, mood, size }: { mode: AuraMode; mood: ViviCueFace; size: number }) {
  const cv = useRef<HTMLCanvasElement>(null), glow = useRef<HTMLSpanElement>(null);
  const how = useRef(mode), face = useRef(mood), repaint = useRef<() => void>(() => undefined);
  how.current = mode;
  face.current = mood;
  useEffect(() => repaint.current(), [mood, mode]);
  useEffect(() => {
    const c = cv.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const root = document.documentElement.classList, weak = root.contains('weak'), lite = weak || root.contains('lite');
    const still = reducedMotion(), dpr = Math.min(window.devicePixelRatio || 1, weak ? 1 : lite ? 1.5 : 2);
    c.width = c.height = Math.round(size * dpr);
    const W = c.width, C = W / 2, R = W * 0.31, gap = weak ? 48 : lite ? 30 : 15;
    const css = getComputedStyle(c);
    let paint: { a: string; b: string; ink: string; fill: CanvasGradient; font: string };
    const colours = () => {
      const [a, b, ink] = ['--m1', '--m2', '--m-ink'].map((k) => css.getPropertyValue(k).trim());
      const fill = ctx.createLinearGradient(C - R, C - R, C + R, C + R);
      fill.addColorStop(0, a); fill.addColorStop(1, b);
      paint = { a, b, ink, fill, font: css.getPropertyValue('--font-display') || 'sans-serif' };
    };
    colours();
    const cur = Float32Array.from(LOOKS[face.current].base), px = new Float32Array(N), py = new Float32Array(N);
    let amp = 0, mic = 0, lobe = LOOKS[face.current].amp, flame = LOOKS[face.current].flame ?? 0, pop = 0, seen = face.current, shown = 1, before: Look['signs'];
    let raf = 0, last = 0, t = still ? 1.4 : 0;

    const trace = (k: number) => {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const x = C + px[i % N] * k, y = C + py[i % N] * k, j = (i + 1) % N, mx = (x + C + px[j] * k) / 2, my = (y + C + py[j] * k) / 2;
        if (i) ctx.quadraticCurveTo(x, y, mx, my); else ctx.moveTo(mx, my);
      }
      ctx.closePath();
    };
    const glyph = (kind: Sign, x: number, y: number, s: number, turn: number, alpha: number) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(turn); ctx.globalAlpha = alpha; ctx.fillStyle = paint.ink;
      ctx.beginPath();
      if (kind === 'ask' || kind === 'bang') { ctx.font = `800 ${s * 1.7}px ${paint.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(kind === 'ask' ? '?' : '!', 0, 0); }
      else if (kind === 'dots') for (let i = -1; i <= 1; i++) { ctx.moveTo(i * s * 0.62 + s * 0.17, 0); ctx.arc(i * s * 0.62, 0, s * 0.17, 0, TAU); }
      else if (kind === 'heart') { ctx.moveTo(0, s * 0.62); ctx.bezierCurveTo(-s * 1.05, -s * 0.05, -s * 0.62, -s * 0.8, 0, -s * 0.28); ctx.bezierCurveTo(s * 0.62, -s * 0.8, s * 1.05, -s * 0.05, 0, s * 0.62); }
      else if (kind === 'drop') { ctx.moveTo(0, -s * 0.8); ctx.bezierCurveTo(s * 0.14, -s * 0.36, s * 0.5, -s * 0.06, s * 0.5, s * 0.26); ctx.arc(0, s * 0.26, s * 0.5, 0, Math.PI); ctx.bezierCurveTo(-s * 0.5, -s * 0.06, -s * 0.14, -s * 0.36, 0, -s * 0.8); }
      else {
        const tips = kind === 'star' ? 5 : 4, deep = kind === 'star' ? 0.5 : 0.3;
        for (let i = 0; i < tips * 2; i++) { const a = (i / (tips * 2)) * TAU - Math.PI / 2, r = s * (i % 2 ? deep : 1) * 0.72; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.2; ctx.strokeStyle = paint.ink; ctx.stroke();
      }
      ctx.fill();
      ctx.restore();
    };
    const signs = (g: Look['signs'], k: number) => {
      if (!g || k <= 0.01) return;
      for (let i = 0; i < g.n; i++) {
        const u = i / g.n, s = g.size * R * (0.86 + 0.28 * ((i * 0.618) % 1)) * (0.6 + 0.4 * k);
        if (g.move === 'grow') {
          const p = (t * 0.16 + u) % 1;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.5 * k; ctx.strokeStyle = paint.a; ctx.lineWidth = R * 0.016; trace(1.04 + p * 0.42); ctx.stroke(); ctx.globalAlpha = 1;
        } else if (g.move === 'orbit') {
          const a = u * TAU + t * 0.42, r = R * (1.27 + 0.05 * Math.sin(t * 1.6 + i * 2));
          glyph(g.kind, C + Math.sin(a) * r, C - Math.cos(a) * r, s, Math.sin(t * 1.3 + i) * 0.22, k);
        } else if (g.move === 'float') {
          const a = [0.72, -0.86, 1.9, -1.95][i % 4], r = R * (1.27 + 0.045 * Math.sin(t * 1.5 + i * 1.7));
          glyph(g.kind, C + Math.sin(a) * r, C - Math.cos(a) * r, s * (1 + 0.08 * Math.sin(t * 2.1 + i)), a * 0.16 + Math.sin(t * 1.1 + i) * 0.1, k);
        } else {
          // Ko'tariladi yoki tushadi: yon tomonlarda, maskotning yuzini to'smaydi.
          const p = (t * (g.move === 'rise' ? 0.26 : 0.38) + u) % 1, side = i % 2 ? 1 : -1, x = side * R * (1.13 + 0.1 * Math.sin(p * 5 + i * 2)), y = g.move === 'rise' ? R * (0.75 - p * 1.75) : R * (-0.72 + p * p * 1.35);
          glyph(g.kind, C + x, C + y, s, g.move === 'rise' ? side * 0.16 : 0, Math.min(1, Math.sin(p * Math.PI) * 1.6) * k);
        }
      }
    };

    const draw = (now: number) => {
      raf = 0;
      if (!still && now - last < gap) { raf = requestAnimationFrame(draw); return; }
      const dt = Math.min(80, now - last || 16), m = how.current, look = LOOKS[face.current], ease = still ? 1 : 1 - Math.exp(-dt / 130);
      last = now;
      if (!still) t += dt / 1000;
      if (seen !== face.current) { before = LOOKS[seen].signs; seen = face.current; shown = 0; pop = 1; }
      shown += (1 - shown) * ease * 0.7;
      pop *= still ? 0 : Math.exp(-dt / 170);
      const voice = still ? 0 : m === 'tutor' ? voiceLevel.out() : 0, mine = still ? 0 : m === 'user' ? voiceLevel.mic() : 0;
      amp += (voice - amp) * (voice > amp ? 0.5 : 0.2);
      mic += (mine - mic) * (mine > mic ? 0.45 : 0.12);
      lobe += (look.amp - lobe) * ease;
      flame += ((look.flame ?? 0) - flame) * ease;
      const breath = Math.sin(t * 1.5) * 0.012, big = 1 + breath + amp * 0.06 + pop * 0.07 + (m === 'think' ? -0.05 : 0);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU;
        cur[i] += (look.base[i] - cur[i]) * ease;
        let r = cur[i] * big + lobe * Math.sin(look.lobes * a + t * look.speed);
        // Ovoz: shakl o'z bo'laklari bo'yicha nafas oladi — tuyg'u shakli ovoz ostida ham bilinib turadi.
        r += amp * (0.05 + 0.035 * Math.sin(look.lobes * a + t * 6.5) + 0.03 * Math.sin(3 * a - t * 4.1)) + mic * 0.05 * (0.6 + 0.4 * Math.sin(8 * a - t * 6));
        px[i] = Math.sin(a) * r * R; py[i] = -Math.cos(a) * r * R;
        if (flame > 0.01 && py[i] < R * 0.35) {
          // Alanga: tillar yuqoriga cho'ziladi (radius bo'yicha emas), o'rtadagisi eng baland, har biri o'z maromida yonadi.
          const x = px[i] / R, k = x * 2.35 + 0.5 + 0.16 * Math.sin(t * 4.3 + x * 4), n = Math.floor(k), tip = Math.sin((k - n) * Math.PI) ** 1.35, up = Math.min(1, (R * 0.35 - py[i]) / (R * 0.8));
          const h = flame * up * tip * (1 - Math.min(0.62, Math.abs(x) * 0.6)) * (0.78 + 0.26 * Math.sin(t * 7.1 + n * 2.4) + amp * 0.2);
          px[i] += Math.sin(t * 5.3 + n * 1.9) * h * R * 0.16; py[i] -= h * R;
        }
      }
      ctx.clearRect(0, 0, W, W);
      if (look.signs?.move === 'grow' || before?.move === 'grow') { signs(before?.move === 'grow' ? before : undefined, 1 - shown); signs(look.signs?.move === 'grow' ? look.signs : undefined, shown); }
      ctx.fillStyle = paint.fill;
      ctx.globalAlpha = 0.16 + amp * 0.1 + mic * 0.14; trace(1.11 + amp * 0.06 + mic * 0.13); ctx.fill();
      ctx.globalAlpha = 0.5; trace(1); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.strokeStyle = paint.fill; ctx.lineWidth = R * (0.034 + amp * 0.03); ctx.lineJoin = 'round'; ctx.stroke();
      if (m === 'think' && !still) {
        // O'ylayotganda chegara bo'ylab yorug'lik yuradi.
        const len = TAU * R; ctx.save(); ctx.globalAlpha = 0.95; ctx.strokeStyle = paint.ink; ctx.lineCap = 'round'; ctx.lineWidth = R * 0.05; ctx.setLineDash([len * 0.11, len]); ctx.lineDashOffset = -((t * 0.42) % 1) * len; trace(1); ctx.stroke(); ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (before?.move !== 'grow') signs(before, 1 - shown);
      if (look.signs?.move !== 'grow') signs(look.signs, shown);
      if (shown > 0.985) before = undefined;
      if (glow.current) { glow.current.style.transform = `scale(${(1 + mic * 0.42 + amp * 0.16 + pop * 0.12).toFixed(3)})`; glow.current.style.opacity = (0.62 + mic * 0.38 + amp * 0.22).toFixed(3); }
      if (!still && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const go = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(draw); };
    repaint.current = () => { colours(); go(); };
    go();
    document.addEventListener('visibilitychange', go);
    return () => { cancelAnimationFrame(raf); raf = 1; repaint.current = () => undefined; document.removeEventListener('visibilitychange', go); };
  }, [size]);
  return (
    <>
      <span ref={glow} className="tk-glow" aria-hidden="true" />
      <canvas ref={cv} className="tk-aura" style={{ width: size, height: size }} aria-hidden="true" />
    </>
  );
}
