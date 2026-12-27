// Umumiy bosish, ovoz va tebranish qatlami shu nomlar bilan ishlaydi (Apexory bilan bir xil fayllar: ui/*, engine/press.ts …).
import { haptic as buzz } from './haptic';
import { uiSound } from './uisound';

let at = 0, wasResult = false;
/** Bir bosishga ikki marta tebranmaydi; natija (to'g'ri/xato) oddiy bosishdan ustun. */
export function haptic(kind: 'select' | 'light' | 'medium' | 'success' | 'error' = 'select'): void {
  const result = kind === 'success' || kind === 'error', now = Date.now();
  if (now - at < 60 && (!result || wasResult)) return;
  at = now;
  wasResult = result;
  buzz(result ? kind : 'light');
}
/** Muhim amal bajarildi yoki rad etildi: tebranish va ovoz birga. */
export const succeeded = (): void => { haptic('success'); uiSound('correct'); };
export const failed = (): void => { haptic('error'); uiSound('wrong'); };
