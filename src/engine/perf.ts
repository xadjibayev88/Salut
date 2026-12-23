// Qurilma darajasi. Avval bitta «lite» rejimi hamma narsani o'chirardi: Telegram'ning Android WebView'ida
// (asosiy platforma) birorta ham animatsiya ko'rinmasdi. Endi daraja ikkita:
//  lite — blur, og'ir soya va cheksiz bezak harakatlari yo'q; o'tishlar (transform/opacity) ishlaydi.
//         Barcha Android WebView'lar (ilova va Telegram) va o'zi yoqqanlar uchun.
//  weak — juda kuchsiz qurilma: siljish o'rniga faqat qisqa xiralashish, ketma-ket ochilish yo'q.
export type PerfTier = 'full' | 'lite' | 'weak';

export interface PerfInput {
  memory?: number;
  cores?: number;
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

export function initPerf(): void {
  const root = document.documentElement.classList;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const w = window as Window & { AndroidAuth?: unknown; AndroidAdMob?: unknown };
  const ua = webviewFromUa(navigator.userAgent);
  const webview = !!w.AndroidAuth || !!w.AndroidAdMob || ua.webview;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem('salut.lite');
  } catch {
    /* saqlash bloklangan */
  }
  const tier = perfTier({ memory: ua.low ? 2 : nav.deviceMemory, cores: navigator.hardwareConcurrency, webview, saved });
  if (webview && !/Telegram-Android/.test(navigator.userAgent)) root.add('app');
  if (tier !== 'full') root.add('lite');
  if (tier === 'weak') root.add('weak');
}
