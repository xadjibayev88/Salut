// Konfetti: bitta canvas, MOTION.md ranglarida. Yuqoridan yumshoq tushadi — portlash va uchqun yo'q.
// Kuchsiz qurilmada va «Harakat: Kam»da umuman chizilmaydi; lite rejimda bo'laklar kamroq.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { uiMotionAllowed } from '../engine/motion';

const COLORS = ['#5A3FF0', '#A594FF', '#1F5EFF', '#FF9EC4', '#FFC53D', '#F5F3FF'];

export function Confetti({ count = 70 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g || !uiMotionAllowed()) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    c.width = w * dpr;
    c.height = h * dpr;
    g.scale(dpr, dpr);
    const n = document.documentElement.classList.contains('lite') ? Math.min(44, count) : count;
    const bits = Array.from({ length: n }, (_, i) => ({
      x: Math.random() * w,
      y: -20 - Math.random() * h * 0.5,
      v: 170 + Math.random() * 150,
      sway: 14 + Math.random() * 22,
      ph: Math.random() * 6.28,
      s: 6 + Math.random() * 6,
      r: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 5,
      round: i % 3 === 0, // doira va kvadrat
      color: COLORS[i % COLORS.length],
    }));
    const t0 = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, w, h);
      let alive = false;
      for (const b of bits) {
        const y = b.y + b.v * t;
        if (y > h + 20) continue;
        alive = true;
        g.save();
        g.globalAlpha = Math.min(1, Math.max(0, (h - y) / (h * 0.25)));
        g.translate(b.x + Math.sin(t * 2 + b.ph) * b.sway, y);
        g.rotate(b.r + b.vr * t);
        g.fillStyle = b.color;
        g.beginPath();
        if (b.round) g.arc(0, 0, b.s / 2, 0, 6.29);
        else g.rect(-b.s / 2, (-b.s / 2) * Math.cos(t * 4 + b.ph), b.s, b.s * Math.cos(t * 4 + b.ph));
        g.fill();
        g.restore();
      }
      if (alive) raf = requestAnimationFrame(draw);
      else g.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [count]);
  return createPortal(<canvas ref={ref} className="ui-confetti" aria-hidden="true" />, document.body);
}
