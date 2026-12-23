import { useLayoutEffect, useRef } from 'react';

const HOLD_MS = 900;
const TOUCH = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const;

let release: (() => void) | null = null;

/** Ilovaning o'zi kerakli joyga surmoqchi bo'lsa (xatcho'p, savol, yangi xabar) — avval ushlashni bo'shatadi. */
export function freeScroll(): void { release?.(); }

/**
 * Sahifani tepasidan ochadi. Barmoq bilan tez surilgan sahifa almashgandan keyin ham inersiya bilan siljib turadi —
 * shuning uchun tepada qisqa vaqt ushlab turiladi. Foydalanuvchi ekranga tegsa, darhol qo'yib yuboriladi.
 */
export function openAtTop(): () => void {
  const top = () => { if (window.scrollY > 0) window.scrollTo(0, 0); };
  release?.();
  window.scrollTo(0, 0);
  let timer = 0;
  let raf = 0;
  const free = () => {
    if (release === free) release = null;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    window.removeEventListener('scroll', top);
    TOUCH.forEach((e) => window.removeEventListener(e, free));
  };
  // Vaqt sahifa ekranga chizilgandan keyin sanaladi: og'ir sahifa sekin chizilsa ham ushlash erta tugamaydi.
  raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { timer = window.setTimeout(free, HOLD_MS); }); });
  window.addEventListener('scroll', top, { passive: true });
  TOUCH.forEach((e) => window.addEventListener(e, free, { passive: true }));
  release = free;
  return free;
}

/** Ichki ko'rinish almashganda (o'yin, mashq, kitob, mavzu ochilganda yoki yopilganda) sahifa tepadan boshlanadi. */
export function useScrollTopOn(...deps: unknown[]): void {
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    return openAtTop();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
