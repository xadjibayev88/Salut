// Sovg'a qutisi — 3D render (tools/hud3d, `gift`). Yo'lda bitta kadr; ochilish sahnasida 20 kadr bir marta o'ynaydi va tinch turadi.
import { useEffect, useRef, useState } from 'react';
import { uiMotionAllowed } from '../engine/motion';

const FRAMES = 20, COLS = 5, CELL = 400, MS = 640;
/** Vaqtga qarab kadr raqami (0 … 19). */
export const giftFrame = (ms: number) => Math.min(FRAMES - 1, Math.max(0, Math.floor((ms / MS) * FRAMES)));

/** Dars yo'lidagi quti: ochilgan bo'lsa — qopqog'i ochiq. */
export const GiftStill = ({ opened = false, className = '' }: { opened?: boolean; className?: string }) => (
  <img className={`gift-still ${className}`} src={`./hud/gift${opened ? '-opened' : ''}-1.webp`} alt="" width={216} height={216} draggable={false} />
);

/** Ochilish sahnasidagi quti. */
export function GiftOpen({ open }: { open: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let on = true;
    const im = new Image();
    im.onload = () => on && setImg(im);
    im.src = './hud/gift-open.webp';
    return () => { on = false; };
  }, []);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!img || !c) return;
    const draw = (f: number) => {
      c.clearRect(0, 0, CELL, CELL);
      c.drawImage(img, (f % COLS) * CELL, Math.floor(f / COLS) * CELL, CELL, CELL, 0, 0, CELL, CELL);
    };
    if (!open) return draw(0);
    if (!uiMotionAllowed()) return draw(FRAMES - 1);
    let id = 0, last = -1;
    const t0 = performance.now();
    const tick = (now: number) => {
      const f = giftFrame(now - t0);
      if (f !== last) draw((last = f));
      if (f < FRAMES - 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [img, open]);
  return <canvas ref={ref} className="gift-canvas" width={CELL} height={CELL} aria-hidden="true" />;
}
