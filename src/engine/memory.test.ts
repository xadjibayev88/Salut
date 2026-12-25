import { describe, expect, it } from 'vitest';
import { updateWord, wordRecall, type WordStat } from './game';
import { dueAt, dueToday, forecast } from './memory';

const DAY = 86_400_000;
const T = new Date(2026, 11, 1, 12).getTime();
/** So'z har safar aynan muddati kelganda to'g'ri javob oladi. */
const learn = (n: number) => {
  let s: WordStat | undefined, at = T;
  const gaps: number[] = [];
  for (let i = 0; i < n; i++) { s = updateWord(s, true, at); gaps.push((dueAt(s) - at) / DAY); at = dueAt(s); }
  return { s: s!, gaps };
};

describe('FSRS xotira', () => {
  it("to'g'ri javoblarda oraliq o'sib boradi, muddatda eslash ~90%", () => {
    const { s, gaps } = learn(5);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
    expect(gaps[0]).toBeGreaterThanOrEqual(1);
    expect(gaps[4]).toBeGreaterThan(20);
    expect(wordRecall(s, dueAt(s))).toBeCloseTo(0.9, 1);
    expect(s.strength).toBe(5);
  });
  it("xato javob so'zni tez qaytaradi va qiyinligini oshiradi", () => {
    const { s } = learn(4), bad = updateWord(s, false, dueAt(s));
    expect(dueAt(bad) - dueAt(s)).toBeLessThan((dueAt(s) - s.lastSeen) / 3);
    expect(bad.df!).toBeGreaterThan(s.df!);
    expect(bad.strength).toBe(s.strength - 2);
  });
  it("bir kunda qayta-qayta to'g'ri javob oraliqni sun'iy oshirmaydi", () => {
    let s = updateWord(undefined, true, T);
    const first = dueAt(s);
    for (let i = 1; i < 6; i++) s = updateWord(s, true, T + i * 60_000);
    expect(dueAt(s) - first).toBeLessThan(2 * DAY);
  });
  it("eski yozuv yo'qolmaydi: hisob birinchi javobda yangisiga o'tadi", () => {
    const old: WordStat = { strength: 3, correct: 6, wrong: 1, lastSeen: T };
    expect(wordRecall(old, T + 4 * DAY)).toBeCloseTo(0.5, 5);
    expect(dueAt(old)).toBe(T + 4 * DAY);
    const s = updateWord(old, true, T + 4 * DAY);
    expect(s).toMatchObject({ strength: 4, correct: 7, wrong: 1 });
    expect(dueAt(s)).toBeGreaterThan(T + 8 * DAY);
  });
  it('kunlik reja: kechikkan va yangi so\'zlar bugunga, qolgani o\'z kuniga', () => {
    const at = (d: number): WordStat => ({ strength: 1, correct: 1, wrong: 0, lastSeen: T, st: 2, df: 5, due: T + d * DAY });
    expect(forecast([undefined, at(-3), at(0), at(1), at(1), at(6), at(7), at(40)], T)).toEqual([3, 2, 0, 0, 0, 0, 1]);
    expect(dueToday(at(1), T)).toBe(false);
    expect(dueToday(undefined, T)).toBe(true);
  });
});
