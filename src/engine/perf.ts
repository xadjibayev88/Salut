// Qurilma darajasi. Avval bitta «lite» rejimi hamma narsani o'chirardi: Telegram'ning Android WebView'ida
// (asosiy platforma) birorta ham animatsiya ko'rinmasdi. Endi daraja ikkita:
//  lite — faqat shisha orqasi sindirilmaydi va xiralashtirilmaydi; tutun, rejim tugmasi va yorug'lik har telefonda jonli (egasi 2026-12-27).
//         O'zimizning APK va kam xotirali telefonda boshidan. Telegram va brauzerda birinchi aylantirish o'lchanadi:
//         kadrlar sekin chiqsa — shu yerda yoqiladi va eslab qolinadi (egasi 2026-12-26: Apexory bilan bir xil).
//  weak — juda kuchsiz qurilma: siljish o'rniga faqat qisqa xiralashish, ketma-ket ochilish yo'q.
/** Eski «salut.lite» o'qilmaydi: u hamma Telegram foydalanuvchisini yengil rejimda qoldirgan bo'lishi mumkin. */
const KEY = 'salut.lite.v3';
const KEEP_MS = 3 * 86_400_000;
export type PerfTier = 'full' | 'lite' | 'weak';

export interface PerfInput {
  memory?: number;
  cores?: number;
  /** O'zimizning Android ilovamiz (APK). */
  webview: boolean;
  /** localStorage «salut.lite»: '1' — yoqilgan, '0' — o'chirilgan. */
  saved: string | null;
}

export function perfTier({ memory = 8, cores = 8, webview, saved }: PerfInput): PerfTier {
  if (saved !== '0' && (memory <= 2 || cores <= 2)) return 'weak';
  if (webview || saved === '1') return 'lite';
  return saved !== '0' && (memory <= 3 || cores <= 3) ? 'lite' : 'full';
}

/**
 * Android WebView belgisi. Telegram endi «; wv)» yozmaydi, o'rniga UA oxirida o'zini va qurilma darajasini
 * aytadi: «Telegram-Android/13.4.6 (Samsung SM-A107F; Android 11; SDK 30; LOW)».
 */
export function webviewFromUa(ua: string): { webview: boolean; low: boolean } {
  const tg = /Telegram-Android\/[^(]*\(([^)]*)\)/.exec(ua);
  return { webview: !!tg || /; wv\)/.test(ua), low: !!tg && /;\s*LOW\s*$/.test(tg[1]) };
}

const FRAMES = 40;
/** O'rtacha kadr shundan uzun bo'lsa (≈42 kadr/s dan past) — og'ir. */
const SLOW_MS = 24;
/** Quvvat tejashda Android ekranni aniq 30 kadrga cheklaydi: kadrlar bir tekis 33 ms, bu sekinlik emas. */
const CAP_MS = 33.3, CAP_NEAR = 2.5, CAP_SPREAD = 5;
const at = (xs: number[], p: number): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * p)] ?? 0;
export const median = (xs: number[]): number => at(xs, 0.5);
/** Telefon ulgurmayaptimi (tejash cheklovi hisobga olinmaydi). */
export function struggles(xs: number[]): boolean {
  const m = median(xs);
  return m > SLOW_MS && !(Math.abs(m - CAP_MS) < CAP_NEAR && at(xs, 0.85) - at(xs, 0.15) < CAP_SPREAD);
}

/** Birinchi uch aylantirishda kadrlar o'lchanadi; sekin bo'lsa yengil rejim yoqiladi. */
function watchFrames(root: DOMTokenList): void {
  let runs = 0;
  const measure = () => {
    window.removeEventListener('scroll', measure);
    const xs: number[] = [];
    let last = 0;
    requestAnimationFrame(function step(t) {
      if (last) xs.push(t - last);
      last = t;
      if (xs.length < FRAMES) return void requestAnimationFrame(step);
      if (struggles(xs)) {
        root.add('lite');
        try { localStorage.setItem(KEY, String(Date.now())); } catch { /* saqlanmasa ham shu safar ishlaydi */ }
      } else if (++runs < 3) window.setTimeout(() => window.addEventListener('scroll', measure, { passive: true }), 4000);
    });
  };
  window.setTimeout(() => window.addEventListener('scroll', measure, { passive: true }), 3000); // ochilish paytidagi yuklama hisobga kirmasin
}

export function initPerf(): void {
  const root = document.documentElement.classList;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const w = window as Window & { AndroidAuth?: unknown; AndroidAdMob?: unknown };
  const ua = webviewFromUa(navigator.userAgent);
  const webview = !!w.AndroidAuth || !!w.AndroidAdMob || (ua.webview && !/Telegram-Android/.test(navigator.userAgent));
  let saved: string | null = null;
  try {
    {
      const v = localStorage.getItem(KEY);
      saved = v === '0' ? '0' : v && Date.now() - Number(v) < KEEP_MS ? '1' : null;
    }
  } catch {
    /* saqlash bloklangan */
  }
  const tier = perfTier({ memory: ua.low ? 2 : nav.deviceMemory, cores: navigator.hardwareConcurrency, webview, saved });
  if (webview) root.add('app');
  if (tier !== 'full') root.add('lite');
  if (tier === 'weak') root.add('weak');
  if (tier === 'full' && saved !== '0') watchFrames(root);
}
