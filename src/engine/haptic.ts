import { tgWebApp } from './telegram';

/** Yengil tebranish: Telegram ichida — uning o'z API'si, boshqa joyda — navigator.vibrate. */
export function haptic(kind: 'light' | 'success' | 'error' = 'light'): void {
  try {
    const h = (tgWebApp() as { HapticFeedback?: { impactOccurred: (s: string) => void; notificationOccurred: (s: string) => void }; isVersionAtLeast?: (v: string) => boolean } | null);
    if (h?.HapticFeedback && h.isVersionAtLeast?.('6.1')) {
      if (kind !== 'light') h.HapticFeedback.notificationOccurred(kind);
      else h.HapticFeedback.impactOccurred('light');
      return;
    }
    navigator.vibrate?.(kind === 'success' ? [12, 40, 18] : kind === 'error' ? 60 : 8);
  } catch {
    /* tebranish yo'q */
  }
}
