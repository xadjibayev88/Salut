// Og'ir narsalar (3D model, maskot kliplari, ko'p kadrli belgilar) birinchi ekranga xalaqit bermasin:
// avval matn, tugma va maskotning tinch rasmi chiqadi, qolgani brauzer bo'shaganda yuklanadi.

type Net = { saveData?: boolean; effectiveType?: string };

/** Foydalanuvchi trafikni tejayapti yoki aloqa juda sekin (2G): ixtiyoriy yuklamalar kerak emas. */
export function thrifty(net: Net | undefined = (globalThis.navigator as (Navigator & { connection?: Net }) | undefined)?.connection): boolean {
  return Boolean(net && (net.saveData || /(^|-)2g$/.test(net.effectiveType ?? '')));
}

const SETTLE_MS = 1400; // sahifa yuklangach bo'limlar va shriftlar joylashib oladigan vaqt
let calm = false;
const waiting = new Set<() => void>();

function open() {
  if (calm) return;
  calm = true;
  const jobs = [...waiting];
  waiting.clear();
  jobs.forEach((f) => f());
}

let armed = false;
function arm() {
  if (armed) return;
  armed = true;
  const later = () => window.setTimeout(() => {
    const idle = (window as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (idle) idle(open, { timeout: 1500 }); else open();
  }, SETTLE_MS);
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
}

/** Birinchi ekran tinchigach ishga tushiradi; ilova allaqachon tinch bo'lsa — darhol. Qaytgan funksiya bekor qiladi. */
export function whenCalm(run: () => void): () => void {
  if (calm) { run(); return () => {}; }
  waiting.add(run);
  arm();
  return () => void waiting.delete(run);
}
