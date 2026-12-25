// So'z xotirasi: FSRS (github.com/open-spaced-repetition/ts-fsrs, MIT) — Anki ishlatadigan takrorlash usuli.
// Har so'z uchun barqarorlik (necha kunda eslash ehtimoli 90% ga tushadi) va qiyinlik saqlanadi: so'z unutilishidan oldin qaytadi.
// Eski yozuv (faqat 0–5 kuch) birinchi javobda shu hisobga o'tadi, natija yo'qolmaydi. Kuch darajasi (strength) avvalgidek yuritiladi.
import { createEmptyCard, fsrs, Rating, State, type Card } from 'ts-fsrs';
import type { WordStat } from './game';

const DAY = 86_400_000;
const f = fsrs({ enable_short_term: false, enable_fuzz: false, request_retention: 0.9, maximum_interval: 365 });
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Eski hisob: kuch 0 … 5 → 0,5 … 16 kun. */
const oldDays = (s: WordStat) => Math.max(0.25, 2 ** s.strength * 0.5);

function cardOf(s: WordStat): Card {
  const last = new Date(s.lastSeen), all = s.correct + s.wrong;
  return {
    ...createEmptyCard(last), last_review: last, state: State.Review, reps: Math.max(1, all), lapses: s.wrong, due: new Date(dueAt(s)),
    stability: s.st ?? oldDays(s), difficulty: s.df ?? Math.min(9, 5 + (all ? (s.wrong / all) * 4 : 0)),
  };
}

/** Javobdan keyingi xotira holati: barqarorlik (kun), qiyinlik (1–10) va keyingi takror vaqti. */
export function remember(s: WordStat | undefined, correct: boolean, now: number): Required<Pick<WordStat, 'st' | 'df' | 'due'>> {
  const at = new Date(now);
  const { card } = f.next(s ? cardOf(s) : createEmptyCard(at), at, correct ? Rating.Good : Rating.Again);
  return { st: r3(card.stability), df: r3(card.difficulty), due: card.due.getTime() };
}

/** So'zni hozir eslash ehtimoli, 0…1. */
export function recallNow(s: WordStat, now: number): number {
  if (now <= s.lastSeen) return 1;
  if (s.st == null) return 0.5 ** ((now - s.lastSeen) / DAY / oldDays(s));
  return f.get_retrievability(cardOf(s), new Date(now), false);
}

export const dueAt = (s: WordStat): number => s.due ?? s.lastSeen + oldDays(s) * DAY;

const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** Bugun takrorlanadimi? Hali mashq qilinmagan so'z ham bugunga tushadi. */
export const dueToday = (s: WordStat | undefined, now: number): boolean => !s || dayStart(dueAt(s)) <= dayStart(now);

/** Kunlar bo'yicha takrorlanadigan so'zlar soni: [bugun (kechikkanlari bilan), ertaga, …]. */
export function forecast(list: (WordStat | undefined)[], now: number, days = 7): number[] {
  const out = Array.from({ length: days }, () => 0);
  for (const s of list) {
    const d = dueToday(s, now) ? 0 : Math.round((dayStart(dueAt(s!)) - dayStart(now)) / DAY);
    if (d < days) out[d]++;
  }
  return out;
}
