import { useEffect, useRef, useState } from 'react';
import { countValue, uiMotionAllowed as motionAllowed } from '../engine/motion';

/** Tor joy uchun: 12480 → 12.4K, 1250000 → 1.2M (pastga yaxlitlanadi). */
export const shortNum = (n: number) => (n < 10_000 ? String(n) : n < 1_000_000 ? `${n < 100_000 ? Math.floor(n / 100) / 10 : Math.floor(n / 1000)}K` : `${Math.floor(n / 100_000) / 10}M`);

/** Raqam o'zgarganda eski qiymatdan yangisiga «sanab» chiqadi (Count up). */
export function CountUp({ value, ms = 700, from: start, short = false }: { value: number; ms?: number; short?: boolean; /** Ochilganda shu sondan sanab chiqadi. */ from?: number }) {
  const init = start !== undefined && motionAllowed() ? start : value;
  const [shown, setShown] = useState(init);
  const fromRef = useRef(init);
  const shownRef = useRef(init);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    const prevTarget = fromRef.current;
    fromRef.current = value;
    if (prevTarget === value) return;
    const from = shownRef.current; // yarim yo'lda o'zgarsa — ko'rinib turgan sondan davom etadi
    if (!motionAllowed()) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    if (value > prevTarget) setBump((b) => b + 1);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = (now - t0) / ms;
      shownRef.current = countValue(from, value, t);
      setShown(shownRef.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);

  return (
    <span className={`count-up ${bump ? 'bumped' : ''}`} key={bump}>
      {short ? shortNum(shown) : shown}
    </span>
  );
}
