// Tayyor rasm (model yuklanguncha yoki kuchsiz telefonda) ustidagi og'iz: shu rasmning o'zidan yasalgan shakllar ovozga qarab almashadi.
// Fayllar: tools/mascot3d/posters.cjs → lips.webp (qator — klip, ustun — shakl) va lips.json (rasmdagi joyi, 320×320 da).
import { voiceLevel, type MouthShape } from '../engine/voice/level';
import BOX from './lips.json';
import url from './lips.webp?url';

type Box = { row: number; x: number; y: number; w: number; h: number };
const MAP = BOX.clips as Record<string, Box>;
export const LIP_SHAPES = BOX.shapes;
export const hasLips = (clip: string): boolean => clip in MAP;

/** Balandlik va bo'g'in → ustun. 0 — og'iz yopiq. */
export function lipColumn(level: number, shape: MouthShape): number {
  if (level < 0.07) return 0;
  if (shape === 'o') return level < 0.5 ? 4 : 5;
  if (shape === 'e' && level < 0.62) return 6;
  return level < 0.32 ? 1 : level < 0.62 ? 2 : 3;
}

let sheet: Promise<HTMLImageElement> | null = null;
const load = (): Promise<HTMLImageElement> =>
  (sheet ??= new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => { sheet = null; no(new Error('lips')); };
    img.src = url;
  }));

/** Og'izni ovozga qarab chizib turadi; qaytgan funksiya to'xtatadi. */
export function startLips(canvas: HTMLCanvasElement, clip: string): () => void {
  const b = MAP[clip];
  const ctx = canvas.getContext('2d');
  let raf = 0;
  let live = true;
  let last = -1;
  if (b && ctx) void load().then((img) => {
    const step = (): void => {
      if (!live) return;
      raf = requestAnimationFrame(step);
      const i = lipColumn(voiceLevel.out(), voiceLevel.shape());
      if (i === last) return;
      last = i;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, i * BOX.cell[0], b.row * BOX.cell[1], b.w, b.h, b.x, b.y, b.w, b.h);
    };
    step();
  }).catch(() => undefined);
  return () => {
    live = false;
    cancelAnimationFrame(raf);
  };
}
