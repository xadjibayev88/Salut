import { tgWebApp } from './telegram';

export type Haptic = 'light' | 'select' | 'medium' | 'success' | 'error';
type TgHaptic = { impactOccurred: (s: string) => void; notificationOccurred: (s: string) => void; selectionChanged?: () => void };
let lastAt = 0;
let lastResult = false;

/** Yengil tebranish: Telegram ichida — uning o'z API'si, boshqa joyda — navigator.vibrate. */
export function haptic(kind: Haptic = 'light'): void {
  const result = kind === 'success' || kind === 'error';
  const now = Date.now();
  // Umumiy bosish qatlami va sahifaning o'zi bir bosishga ikki marta tebratmasin.
  if (now - lastAt < 60 && (!result || lastResult)) return;
  lastAt = now;
  lastResult = result;
  try {
    const h = tgWebApp() as { HapticFeedback?: TgHaptic; isVersionAtLeast?: (v: string) => boolean } | null;
    if (h?.HapticFeedback && h.isVersionAtLeast?.('6.1')) {
      if (result) h.HapticFeedback.notificationOccurred(kind);
      else if (kind === 'select' && h.HapticFeedback.selectionChanged) h.HapticFeedback.selectionChanged();
      else h.HapticFeedback.impactOccurred(kind === 'medium' ? 'medium' : 'light');
      return;
    }
    navigator.vibrate?.(kind === 'success' ? [12, 40, 18] : kind === 'error' ? 60 : kind === 'medium' ? 12 : 8);
  } catch {
    /* tebranish yo'q */
  }
}
