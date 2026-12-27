// Mikrofon oqimi: bir marta berilgan ruxsat butun ochilishga yetadi (egasi 2026-12-26: «doim so'rayapti»). Telegram har getUserMedia
// so'rovida ruxsat oynasini qaytadan chiqaradi. Shuning uchun u yerda suhbat tugaganda oqim yopilmaydi, faqat o'chirib qo'yiladi: ovoz
// olinmaydi va hech qayerga ketmaydi. Ilova orqaga o'tsa (AWAY_MS), uzoq ishlatilmasa (KEEP_MS) yoki yopilsa — butunlay yopiladi.
// Oddiy brauzer ruxsatni o'zi eslab qoladi: u yerda suhbat bilan mikrofon ham yopiladi.
import { tgInitData } from '../telegram';

const KEEP_MS = 15 * 60_000, AWAY_MS = 12_000;
const WANT: MediaStreamConstraints = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } };
let kept: MediaStream | null = null, idle: ReturnType<typeof setTimeout> | undefined, away: ReturnType<typeof setTimeout> | undefined, watching = false;

/** Oqim suhbatdan keyin ham saqlanadimi: ruxsatni har safar qayta so'raydigan joyda. */
export const keepsMic = (): boolean => typeof window !== 'undefined' && (!!(window as unknown as { TelegramWebviewProxy?: unknown }).TelegramWebviewProxy || !!tgInitData());
const stop = (s: MediaStream | null): void => s?.getTracks().forEach((t) => t.stop());

/** Saqlab turilgan mikrofonni butunlay yopadi. */
export function closeKept(): void {
  clearTimeout(idle);
  stop(kept);
  kept = null;
}
function watch(): void {
  if (watching || typeof document === 'undefined' || !document.addEventListener) return;
  watching = true;
  document.addEventListener('visibilitychange', () => {
    clearTimeout(away);
    if (document.hidden && kept) away = setTimeout(closeKept, AWAY_MS);
  });
  window.addEventListener('pagehide', closeKept);
}

/** Tayyor oqim bo'lsa — o'sha, bo'lmasa brauzerdan so'raydi (rad etilsa xatosi tashqariga chiqadi). */
export async function takeStream(): Promise<MediaStream> {
  const s = kept, tracks = s?.getTracks() ?? [];
  kept = null;
  clearTimeout(idle);
  if (s && tracks.length && tracks.every((t) => t.readyState === 'live')) {
    tracks.forEach((t) => { t.enabled = true; });
    return s;
  }
  stop(s);
  return navigator.mediaDevices.getUserMedia(WANT);
}

/** Suhbat tugadi: oqim yo yopiladi, yo jim holda saqlanadi. */
export function giveStream(s: MediaStream | null): void {
  if (!s) return;
  if (!keepsMic() || document.hidden) return stop(s);
  closeKept();
  s.getTracks().forEach((t) => { t.enabled = false; });
  kept = s;
  watch();
  idle = setTimeout(closeKept, KEEP_MS);
}
