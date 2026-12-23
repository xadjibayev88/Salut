import { reducedMotion } from './reduce-motion';
// Harakatga ruxsat — bitta joyda. Kirish va o'tish animatsiyalari CSS'da (design/motion.css), JS faqat
// hisob-kitob talab qiladigan harakatlar (raqam sanash, FLIP) uchun shu yerdan so'raydi.

/** O'tishlar (transform/opacity). Faqat juda kuchsiz qurilmada yoki «Harakat: Kam» da o'chadi. */
export function uiMotionAllowed(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  return !document.documentElement.classList.contains('weak') && !reducedMotion();
}

/** Bezak harakatlari (cheksiz yoki ko'p elementli) — yengil rejimda ham o'chadi. */
export function motionAllowed(): boolean {
  return uiMotionAllowed() && !document.documentElement.classList.contains('lite');
}

/** Yumshoq tugash (ease-out-expo). */
export function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/** `from` dan `to` gacha oraliq qiymat, butun songa yaxlitlangan. */
export function countValue(from: number, to: number, t: number): number {
  return Math.round(from + (to - from) * easeOutExpo(Math.max(0, Math.min(1, t))));
}
