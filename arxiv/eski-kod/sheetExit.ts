// Oynalar yumshoq yopilsin: React oynani darhol DOM'dan olib tashlaydi, shu sabab uning nusxasi (bosilmaydigan)
// 240 ms davomida pastga sirpanib so'nadi. Bitta joyda — har bir oynaning o'z kodi o'zgarmaydi.
import { uiMotionAllowed } from './motion';

const OUT_MS = 240;

/** Hozir ochiq turgan eng ustki oyna (yopilayotgan nusxalar sanalmaydi). */
const topSheet = () => [...document.querySelectorAll<HTMLElement>('.modal-back:not(.ui-modal-out)')].pop() ?? null;
let open = false;
const subs = new Set<() => void>();
export const sheetOpen = () => open;
export function onSheetChange(fn: () => void): () => void {
  subs.add(fn);
  return () => void subs.delete(fn);
}
/** «Orqaga» bosilganda: ochiq oyna bo'lsa, o'zining yopish mantig'i (fonni bosish) ishlaydi. */
export function closeTopSheet(): boolean {
  const s = topSheet();
  s?.click();
  return !!s;
}

export function installSheetExit(): void {
  if (typeof MutationObserver === 'undefined') return;
  const mo = new MutationObserver((list) => {
    for (const m of list)
      for (const n of m.removedNodes) {
        if (!(n instanceof HTMLElement) || !n.classList.contains('modal-back') || n.classList.contains('ui-modal-out')) continue;
        // Barmoq bilan tortib yopilgan oyna allaqachon ekrandan chiqib bo'lgan.
        if ((n.querySelector('.sheet') as HTMLElement | null)?.style.transform.includes('110%')) continue;
        if (!uiMotionAllowed() || document.hidden) continue;
        const ghost = n.cloneNode(true) as HTMLElement;
        ghost.querySelectorAll('iframe, video, audio, canvas, script').forEach((el) => el.remove());
        ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        ghost.classList.add('ui-modal-out');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        document.body.appendChild(ghost);
        window.setTimeout(() => ghost.remove(), OUT_MS);
      }
    if (!!topSheet() === open) return;
    open = !open;
    subs.forEach((f) => f());
  });
  mo.observe(document.body, { childList: true, subtree: true });
}
