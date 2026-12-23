// Maskotning barcha emotsiyalari. emotions.json modeldan (GLB klip ro'yxati) chiqariladi: [davomiylik s, aylanadimi, o'zbekcha nomi].
import META from './emotions.json';

export type Emotion = keyof typeof META;
export type EmotionMeta = { seconds: number; loop: boolean; name: string };
const raw = META as unknown as Record<string, [number, number, string]>;

export const EMOTIONS = Object.keys(META) as Emotion[];
export const isEmotion = (v: unknown): v is Emotion => typeof v === 'string' && Object.prototype.hasOwnProperty.call(META, v);
export const meta = (e: Emotion): EmotionMeta => ({ seconds: raw[e][0], loop: raw[e][1] === 1, name: raw[e][2] });

/** Ish davom etayotgan holatlar: tugaguncha aylanadi. Qolganlari — ishora, bir-ikki marta o'ynab tinchiydi. */
const HOLD: ReadonlySet<string> = new Set(['thinking', 'deepThinking', 'listening', 'speaking', 'explaining', 'loading', 'searching', 'processing', 'sleeping']);
export const holds = (e: Emotion): boolean => HOLD.has(e);

const MIN_GESTURE_S = 2.2;
/** Ishora necha soniya o'ynaydi (butun aylanishlar soni bilan, yarmida uzilmaydi). */
export function gestureSeconds(e: Emotion): number {
  const m = meta(e);
  return m.loop ? Math.ceil(MIN_GESTURE_S / m.seconds) * m.seconds : m.seconds;
}

/** Muhimroq reaksiya past ustuvorlikdagisini to'xtatadi, teskarisi — yo'q. */
const PRIORITY: Partial<Record<string, number>> = { levelUp: 5, victory: 5, trophy: 5, achievement: 5, reward: 4, celebrating: 4, error: 4, warning: 4, success: 3, encouraging: 3, sad: 3, happy: 3 };
export const priorityOf = (e: Emotion): number => PRIORITY[e] ?? 2;
