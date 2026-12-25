// Ko'rinishlar navbati: qaysi maskot ekranda, qaysi klip va vaqt. Three.js faqat birinchi jonli maskot kerak bo'lganda yuklanadi.
// Ishora tugagach maskot tinch turadi: chizish to'xtaydi, vaqti-vaqti bilan bir nafas oladi. Ko'rinmaydigani chizilmaydi.
import { whenCalm } from '../engine/calm';
import type { Engine } from './engine';
import { gestureSeconds, holds, meta, type Emotion } from './emotions';
import { reducedMotion } from '../engine/reduce-motion';
import { voiceLevel } from '../engine/voice/level';

const FADE_S = 0.28;
const REST_S = 5;
/** Suhbatda tinglash: yuz shu tuyg'uda qoladi, harakat esa bir aylanadi va dam oladi. */
const QUIET_S = 2.6;
const FPS = 30;
const SLOW_MS = 26;
const TOO_SLOW_MS = 90;
/** Sekin telefonda avval o'lcham kichraytiriladi; shunda ham ulgurmasa — tayyor rasm. */
const SMALL_PX = 340;
/** Birinchi kadrlarda model va shaderlar videokartaga yuklanadi: ular telefon tezligini ko'rsatmaydi. */
const WARMUP_FRAMES = 4;
let drawn = 0;
/** Kadr narxining silliqlangan o'rtachasi; isish kadrlari hisobga kirmaydi. */
export function nextCost(avg: number, ms: number, n: number): number {
  if (n <= WARMUP_FRAMES) return 0;
  return avg ? avg * 0.85 + ms * 0.15 : ms;
}
const REST: Emotion = 'idle';

export type View = {
  ctx: CanvasRenderingContext2D;
  clip: Emotion; t: number; prev: Emotion | null; prevT: number; fade: number;
  /** Ishora tugashiga qolgan vaqt (s); Infinity — ish davom etmoqda. */
  left: number; rest: number;
  visible: boolean; dirty: boolean;
  dress: string | null; bust: boolean; yaw: number; speed: number; loop: boolean;
  gaze: [number, number]; look: [number, number]; level: number | null;
  /** Gapiryapti: og'iz har kadrda ovozdan olinadi, maskot tinchimaydi. */
  talking: boolean;
  /** Tuyg'usi saqlanadi, lekin to'xtovsiz qimirlamaydi. */
  quiet?: boolean;
  onLive: () => void; onRest?: () => void;
};

const views = new Set<View>();
let engine: Engine | null = null;
let loading: Promise<Engine | null> | null = null;
let raf = 0;
let last = 0;
let cost = 0;
let stopped = false;
const onStop = new Set<() => void>();

export function canPlay(): boolean {
  if (stopped || typeof window === 'undefined' || reducedMotion()) return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData || /2g/.test(c?.effectiveType ?? '')) return false;
  return !document.documentElement.classList.contains('weak');
}

/** Qurilma eplay olmasa yoki WebGL uzilsa — hamma joyda tayyor rasm qoladi. */
function stop(): void {
  stopped = true;
  cancelAnimationFrame(raf);
  raf = 0;
  engine?.dispose();
  engine = null;
  onStop.forEach((f) => f());
}
export function onStopped(f: () => void): () => void {
  onStop.add(f);
  return () => void onStop.delete(f);
}

export function preload(): Promise<Engine | null> {
  if (!canPlay()) return Promise.resolve(null);
  loading ??= import('./engine')
    .then(({ Engine }) => {
      const canvas = document.createElement('canvas');
      canvas.addEventListener('webglcontextlost', stop, { once: true });
      return Engine.load(canvas);
    })
    .then((e) => {
      engine = e;
      wake();
      return e;
    })
    .catch(() => {
      // Tarmoq uzilishi doimiy emas: keyingi maskot yana urinadi.
      loading = null;
      return null;
    });
  return loading;
}

export function mount(canvas: HTMLCanvasElement, init: Pick<View, 'dress' | 'bust' | 'onLive'> & { clip: Emotion }): View | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const v: View = { ctx, ...init, t: 0, prev: null, prevT: 0, fade: 1, left: budget(init.clip, false), rest: 0, visible: false, dirty: true, yaw: 0, speed: 1, loop: false, gaze: [0, 0], look: [0, 0], level: null, talking: false };
  views.add(v);
  // Model og'ir: birinchi ekran chizilguncha maskotning tinch rasmi turadi.
  if (engine) wake(); else whenCalm(() => { if (views.has(v)) void preload(); });
  return v;
}
export const unmount = (v: View): void => void views.delete(v);

const budget = (e: Emotion, loop: boolean): number => (loop || holds(e) ? Infinity : e === REST ? 0 : gestureSeconds(e));

export function setClip(v: View, clip: Emotion, restart = false): void {
  if (v.clip === clip && !restart) return;
  Object.assign(v, { prev: v.clip, prevT: v.t, fade: 0, clip, t: 0, left: budget(clip, v.loop), rest: 0, dirty: true });
  wake();
}
export function patch(v: View, p: Partial<Pick<View, 'dress' | 'bust' | 'yaw' | 'speed' | 'loop' | 'gaze' | 'level' | 'talking' | 'visible' | 'quiet'>>): void {
  if (v.quiet && p.quiet === false) v.rest = 0; // gap boshlandi — dam olayotgan maskot darhol uyg'onadi
  Object.assign(v, p, { dirty: true });
  if (p.loop !== undefined) v.left = budget(v.clip, p.loop);
  wake();
}

export function wake(): void {
  if (!raf && engine && !document.hidden) {
    last = 0;
    raf = requestAnimationFrame(tick);
  }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);

/** Bitta ko'rinishni dt soniyaga suradi. true — chizish kerak. */
export function advance(v: View, dt: number): boolean {
  const near = [0, 1].map((i) => v.look[i] + (v.gaze[i] - v.look[i]) * Math.min(1, dt * 8)) as [number, number];
  const looking = Math.abs(near[0] - v.look[0]) + Math.abs(near[1] - v.look[1]) > 0.002;
  v.look = near;
  if (v.talking) v.rest = 0;
  if (v.rest > 0) {
    v.rest -= dt;
    const draw = v.dirty || looking;
    v.dirty = false;
    return draw;
  }
  const s = meta(v.clip).seconds;
  if (v.fade < 1) {
    v.fade = Math.min(1, v.fade + dt / FADE_S);
    if (v.fade === 1) v.prev = null;
  }
  const t = v.t + dt * v.speed;
  // Bir martalik klip (masalan, hayrat) eng ifodali paytida, aylanma klip esa aylanish oxirida dam oladi.
  const nap = meta(v.clip).loop ? s : s * 0.45;
  if (v.quiet && !v.talking && v.t < nap && t >= nap) {
    Object.assign(v, { t: meta(v.clip).loop ? 0 : nap, rest: QUIET_S, dirty: false });
    return true;
  }
  v.left -= dt * v.speed;
  v.dirty = false;
  if (v.clip === REST && t >= s) {
    v.t = 0;
    if (!v.loop && !v.talking) v.rest = REST_S;
    return true;
  }
  if (v.left <= 0 && v.clip !== REST) {
    Object.assign(v, { prev: v.clip, prevT: meta(v.clip).loop ? t % s : s, fade: 0, clip: REST, t: 0, left: 0 });
    v.onRest?.();
    return true;
  }
  v.t = meta(v.clip).loop || v.loop ? t % s : Math.min(t, s);
  return true;
}

function tick(now: number): void {
  raf = 0;
  if (!engine || document.hidden) return;
  const step = cost > SLOW_MS ? 2 / FPS : 1 / FPS;
  const dt = last ? (now - last) / 1000 : step;
  let any = false;
  if (!last || dt >= step - 0.004) {
    last = now;
    for (const v of views) {
      if (!v.visible) continue;
      any = true;
      if (!advance(v, Math.min(dt, 0.1))) continue;
      const a = performance.now();
      try {
        engine.draw(v.ctx, { clip: v.clip, time: v.t, prev: v.prev, prevTime: v.prevT, mix: ease(v.fade), dress: v.dress, bust: v.bust, yaw: v.yaw, gazeX: v.look[0], gazeY: v.look[1], level: v.level, lips: v.talking ? { level: voiceLevel.out(), shape: voiceLevel.shape() } : null });
      } catch {
        stop();
        return;
      }
      cost = nextCost(cost, performance.now() - a, ++drawn);
      v.onLive();
    }
    if (drawn > WARMUP_FRAMES + 8 && cost > TOO_SLOW_MS) {
      if (engine.limit <= SMALL_PX) return stop();
      engine.limit = SMALL_PX;
      cost = 0;
      drawn = 0;
    }
  } else any = [...views].some((v) => v.visible);
  if (any) raf = requestAnimationFrame(tick);
}
const ease = (k: number): number => 1 - (1 - k) ** 3;
export const frameCost = (): number => cost;
