// Yopilayotgan oyna birdan yo'qolib qolmaydi: React uni olib tashlagan zahoti tuguni qaytarib qo'yiladi va `.bye` sinfi bilan
// o'z yo'liga chiqib ketadi (ui/shell.css). Shu joyda oyna ochiqligi ham belgilanadi: `html[data-sheet]` — orqadagi sahifa chekinadi.
// Barmoq bilan tortib yopilgan oyna (`data-gone`, engine/sheetDrag.ts) ikkinchi marta o'ynalmaydi. Yopiq bo'limdagi oyna sanalmaydi.
import { reducedMotion } from './reduce-motion';

const LEAVING: [string, number][] = [['.modal-back', 260], ['.vs', 220], ['.vault', 420], ['.toast', 260]];
const OPEN = '.modal-back:not(.bye)';

const sheets = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(OPEN)].filter((x) => !x.closest('[hidden]'));
let count = 0;
const subs = new Set<(now: number, was: number) => void>();
export const sheetOpen = (): boolean => count > 0;
/** Ochiq oynalar soni o'zgarganda chaqiriladi. */
export function onSheetChange(fn: (now: number, was: number) => void): () => void {
  subs.add(fn);
  return () => void subs.delete(fn);
}
/** Eng ustki oyna. */
export const topSheet = (): HTMLElement | null => sheets().pop() ?? null;
/** «Orqaga» bosilganda: ochiq oyna bo'lsa, o'zining yopish mantig'i (fonni bosish) ishlaydi. */
export function closeTopSheet(): boolean {
  const s = topSheet();
  s?.click();
  return !!s;
}

const relevant = (n: Node): boolean => n instanceof HTMLElement && (n.matches('.modal-back, .vs, .vault, .toast') || !!n.querySelector('.modal-back'));

export function installLeave(): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const html = document.documentElement;
  const mark = () => {
    const was = count;
    count = sheets().length;
    if (count > 0 !== (html.dataset.sheet === '1')) {
      if (count) { html.style.setProperty('--sy', `${window.scrollY}px`); html.dataset.sheet = '1'; } else delete html.dataset.sheet;
    }
    if (was !== count) subs.forEach((f) => f(count, was));
  };
  new MutationObserver((list) => {
    let look = false;
    for (const m of list) {
      for (const n of Array.from(m.removedNodes)) {
        if (!relevant(n)) continue;
        look = true;
        const el = n as HTMLElement;
        if (el.classList.contains('bye') || el.dataset.gone === '1' || el.isConnected) continue;
        const ms = LEAVING.find(([s]) => el.matches(s))?.[1];
        if (!ms || reducedMotion() || document.hidden || html.classList.contains('is-locked')) continue;
        el.dataset.gone = '1';
        el.querySelectorAll('iframe, video, audio').forEach((x) => x.remove());
        el.classList.add('bye');
        el.inert = true;
        el.setAttribute('aria-hidden', 'true');
        document.body.appendChild(el);
        window.setTimeout(() => el.remove(), ms);
      }
      if (!look) for (const n of Array.from(m.addedNodes)) if (relevant(n)) { look = true; break; }
    }
    if (look) mark();
  }).observe(document.body, { childList: true, subtree: true });
}
