// Dars tugaganda maskot fransuzcha maqtaydi — so'zlarni o'qiydigan o'sha ovoz bilan (engine/audio.ts speak).
import { useEffect } from 'react';
import { speak, stopSpeaking, ttsSupported } from './audio';

const WORDS = {
  perfect: ['Parfait !', 'Excellent !', 'Félicitations !'],
  done: ['Bravo !', 'Bien joué !', 'Super !'],
} as const;

/** Navbat bilan almashadi (o'tilgan darslar soniga qarab), tasodifiy emas. */
export function praiseWord(perfect: boolean, n: number): string {
  const list = WORDS[perfect ? 'perfect' : 'done'];
  return list[Math.max(0, Math.floor(n)) % list.length];
}

const AFTER_FANFARE_MS = 1600; // avval tantana ovozi tugaydi
/** Natija sahnasida bir marta aytadi; foydalanuvchi o'tib ketsa — aytilmaydi. */
export function usePraise(on: boolean, perfect: boolean, n: number, rate: number): void {
  useEffect(() => {
    if (!on || !ttsSupported()) return;
    let said = false;
    const t = window.setTimeout(() => { said = true; speak(praiseWord(perfect, n), rate); }, AFTER_FANFARE_MS);
    return () => { clearTimeout(t); if (said) stopSpeaking(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
