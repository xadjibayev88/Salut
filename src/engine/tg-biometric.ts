// Telegram Mini App biometriyasi (Bot API 7.2, BiometricManager). Telegram ichidagi WebView'da WebAuthn ishlamaydi,
// shuning uchun barmoq izi / Face ID ni Telegram ilovasining o'zi so'raydi. Biometrik ma'lumot ilovaga kelmaydi.
import { inTelegramWebView, tgWebApp } from './telegram';

interface BiometricManager {
  isInited: boolean;
  isBiometricAvailable: boolean;
  biometricType: 'finger' | 'face' | 'unknown';
  isAccessRequested: boolean;
  isAccessGranted: boolean;
  init: (cb?: () => void) => unknown;
  requestAccess: (p: { reason?: string }, cb?: (granted: boolean) => void) => unknown;
  authenticate: (p: { reason?: string }, cb?: (ok: boolean, token?: string) => void) => unknown;
  updateBiometricToken: (token: string, cb?: (ok: boolean) => void) => unknown;
  openSettings: () => unknown;
}

const SDK_WAIT_MS = 4000;
const INIT_WAIT_MS = 3000;

function manager(): BiometricManager | null {
  const tg = tgWebApp() as (ReturnType<typeof tgWebApp> & { BiometricManager?: BiometricManager }) | null;
  return tg?.BiometricManager && tg.isVersionAtLeast?.('7.2') ? tg.BiometricManager : null;
}

/** Telegram skripti kechroq yuklanadi (async) — tayyor bo'lguncha qisqa kutiladi. Telegramdan tashqarida darhol null. */
async function ready(): Promise<BiometricManager | null> {
  if (typeof window === 'undefined' || !inTelegramWebView()) return null;
  for (let t = 0; !tgWebApp()?.isVersionAtLeast && t < SDK_WAIT_MS; t += 100) await new Promise((r) => setTimeout(r, 100));
  const m = manager();
  if (!m || m.isInited) return m;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), INIT_WAIT_MS);
    m.init(() => {
      clearTimeout(timer);
      resolve(m);
    });
  });
}

export async function tgBioAvailable(): Promise<boolean> {
  return !!(await ready())?.isBiometricAvailable;
}

export function tgBioLabel(): string | null {
  const type = manager()?.biometricType;
  return type === 'face' ? 'Face ID' : type === 'finger' ? 'Barmoq izi' : null;
}

/** Ruxsat so'raydi va shu qurilmaga kalit saqlaydi (saqlashning o'zi ham barmoq/yuzni tasdiqlatadi). */
export async function tgEnableBio(token: string): Promise<true | string> {
  const m = await ready();
  if (!m?.isBiometricAvailable) return 'Bu qurilmada barmoq izi yoki Face ID sozlanmagan.';
  if (!m.isAccessGranted) {
    // Avval rad etilgan bo'lsa, Telegram qayta so'ramaydi — faqat o'z sozlamasidan yoqiladi.
    if (m.isAccessRequested) {
      m.openSettings();
      return 'Ochilgan oynada biometriyaga ruxsat bering va qayta bosing.';
    }
    const granted = await new Promise<boolean>((r) => m.requestAccess({ reason: 'Voilà qulfini barmoq izi yoki yuz bilan ochish uchun' }, r));
    if (!granted) return 'Ruxsat berilmadi. PIN ishlashda davom etadi.';
  }
  const saved = await new Promise<boolean>((r) => m.updateBiometricToken(token, r));
  return saved || 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.';
}

export async function tgVerifyBio(token: string): Promise<true | string> {
  const m = await ready();
  if (!m?.isAccessGranted) return 'Biometriya mavjud emas — PIN bilan kiring.';
  const [ok, got] = await new Promise<[boolean, string | undefined]>((r) => m.authenticate({ reason: 'Voilà’ni ochish' }, (a, b) => r([a, b])));
  return (ok && got === token) || 'Bekor qilindi — PIN bilan kiring yoki qayta urining.';
}

export function tgForgetBio(): void {
  manager()?.updateBiometricToken('');
}
