// Maskot atrofidagi ovoz halqasi: ustoz gapirsa — uning ovozi, o'quvchi gapirsa — uning mikrofoni shu yerda ko'rinadi.
// Darajani shinadan o'zi o'qiydi (React qayta chizmaydi). Jim paytda tinch turadi va chizish to'xtaydi.
import { useEffect, useRef } from 'react';
import { voiceLevel } from '../engine/voice/level';
import { reducedMotion } from '../engine/reduce-motion';

const BARS = 72;
/** Har chiziqning o'z «balandligi»: halqa bir xil aylana emas, tirik to'lqinga o'xshaydi. Doimiy — har chizilishda bir xil. */
const GRAIN = Array.from({ length: BARS }, (_, i) => 0.42 + 0.58 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.61 + 0.8)));

export function VoiceRing({ mode, size }: { mode: 'tutor' | 'user' | 'think' | 'calm'; size: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const how = useRef(mode);
  how.current = mode;
  const wake = useRef<() => void>(() => undefined);
  useEffect(() => wake.current(), [mode]);
  useEffect(() => {
    const c = cv.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const weak = document.documentElement.classList.contains('weak');
    const dpr = Math.min(window.devicePixelRatio || 1, weak ? 1.5 : 2);
    c.width = c.height = Math.round(size * dpr);
    const css = getComputedStyle(c), a = css.getPropertyValue('--ring-a').trim(), b = css.getPropertyValue('--ring-b').trim(), u = css.getPropertyValue('--ring-user').trim();
    const R = c.width / 2, inner = R * 0.74, room = R * 0.24;
    const tutor = ctx.createLinearGradient(0, 0, c.width, c.height);
    tutor.addColorStop(0, a); tutor.addColorStop(1, b);
    const h = new Float32Array(BARS);
    let raf = 0, last = 0, phase = 0, amp = 0;
    const gap = weak ? 48 : 30, still = reducedMotion();
    const draw = (t: number) => {
      raf = 0;
      if (t - last < gap) { raf = requestAnimationFrame(draw); return; }
      const dt = Math.min(80, t - last || 16);
      last = t;
      const m = how.current, level = m === 'tutor' ? voiceLevel.out() : m === 'user' ? voiceLevel.mic() : 0;
      amp += (level - amp) * (level > amp ? 0.5 : 0.18);
      if (!still) phase += dt * (0.0006 + amp * 0.0022);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.strokeStyle = m === 'user' ? u : tutor;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, R * 0.017);
      let moving = m === 'tutor' || m === 'user';
      for (let i = 0; i < BARS; i++) {
        const k = i / BARS;
        const wave = 0.55 + 0.45 * Math.sin(k * Math.PI * 6 + phase * 9) * Math.cos(k * Math.PI * 4 - phase * 5);
        const run = m === 'think' && !still ? Math.max(0, 1 - Math.abs(((k - phase * 0.9) % 1 + 1) % 1 - 0.5) * 7) : 0;
        const to = m === 'think' ? 0.05 + run * 0.34 : 0.05 + amp * GRAIN[i] * wave;
        h[i] += (to - h[i]) * 0.42;
        if (Math.abs(to - h[i]) > 0.004) moving = true;
        const ang = k * Math.PI * 2 - Math.PI / 2, s = Math.sin(ang), co = Math.cos(ang), r2 = inner + Math.max(0.004, h[i]) * room;
        ctx.globalAlpha = 0.34 + Math.min(0.66, h[i] * 1.5);
        ctx.beginPath(); ctx.moveTo(R + co * inner, R + s * inner); ctx.lineTo(R + co * r2, R + s * r2); ctx.stroke();
      }
      if ((moving || (m === 'think' && !still)) && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
    wake.current = go;
    go();
    document.addEventListener('visibilitychange', go);
    return () => { cancelAnimationFrame(raf); raf = 1; wake.current = () => undefined; document.removeEventListener('visibilitychange', go); };
  }, [size]);
  return <canvas ref={cv} className="tk-ring" style={{ width: size, height: size }} aria-hidden="true" />;
}
