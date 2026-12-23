// Yil yakuni: hamma son foydalanuvchining o'z yozuvlaridan (xpByDay, words, lessonsCompleted). Boshqalar bilan taqqoslash yo'q.
import type { GameState } from './game';
import { addDays, dayKey, daysBetween } from './time';

export interface YearReview {
  year: number;
  xp: number;
  activeDays: number;
  /** Shu yil ichidagi eng uzun ketma-ketlik (soyabon saqlagan kunlar bilan). */
  bestRun: number;
  months: number[];
  /** Eng ko'p XP yig'ilgan oy, 0–11. */
  topMonth: number;
  words: number;
  lessons: number;
}

/** Hikoya 10-dekabrdan 15-yanvargacha ochiq turadi. */
const FROM_DAY = 10;
const TO_DAY = 15;
/** Shundan kam kun o'qilgan bo'lsa, aytadigan gap yo'q. */
export const MIN_DAYS = 3;

export function reviewYear(now = new Date()): number | null {
  if (now.getMonth() === 11 && now.getDate() >= FROM_DAY) return now.getFullYear();
  if (now.getMonth() === 0 && now.getDate() <= TO_DAY) return now.getFullYear() - 1;
  return null;
}

export function yearReview(s: Pick<GameState, 'xpByDay' | 'frozenDays' | 'words' | 'lessonsCompleted'>, now = new Date()): YearReview | null {
  const year = reviewYear(now);
  if (year === null) return null;
  const first = `${year}-01-01`;
  const last = year === now.getFullYear() ? dayKey(now) : `${year}-12-31`;
  const months = Array<number>(12).fill(0);
  let xp = 0, activeDays = 0, run = 0, bestRun = 0;
  for (let day = first, n = daysBetween(first, last); n >= 0; n--, day = addDays(day, 1)) {
    const v = s.xpByDay[day] ?? 0;
    if (v > 0) {
      xp += v;
      activeDays++;
      months[Number(day.slice(5, 7)) - 1] += v;
      bestRun = Math.max(bestRun, ++run);
    } else if (!s.frozenDays.includes(day)) run = 0;
  }
  if (activeDays < MIN_DAYS) return null;
  return { year, xp, activeDays, bestRun, months, topMonth: months.indexOf(Math.max(...months)), words: Object.keys(s.words).length, lessons: s.lessonsCompleted };
}

const seenKey = (year: number) => `year-${year}`;
/** O'zi bir marta ochiladi; keyin faqat karta orqali. */
export const yearUnseen = (s: Pick<GameState, 'once'>, year: number) => !s.once?.[seenKey(year)];
export const markYearSeen = (s: GameState, year: number, now = Date.now()): GameState => ({ ...s, once: { ...s.once, [seenKey(year)]: now } });
