import { describe, expect, it } from 'vitest';
import { initialState } from './game';
import { markYearSeen, reviewYear, yearReview, yearUnseen } from './year';

const base = (xpByDay: Record<string, number>, frozenDays: string[] = []) => ({ ...initialState(), xpByDay, frozenDays });

describe('yil yakuni', () => {
  it('faqat 10-dekabr va 15-yanvar orasida', () => {
    expect(reviewYear(new Date(2026, 11, 9))).toBeNull();
    expect(reviewYear(new Date(2026, 11, 10))).toBe(2026);
    expect(reviewYear(new Date(2027, 0, 15))).toBe(2026);
    expect(reviewYear(new Date(2027, 0, 16))).toBeNull();
    expect(reviewYear(new Date(2026, 5, 1))).toBeNull();
  });
  it('faqat shu yil yozuvlarini qo\'shadi', () => {
    const s = base({ '2025-12-31': 500, '2026-11-30': 10, '2026-12-01': 20, '2026-12-02': 30, '2026-12-05': 0, '2027-01-02': 900 });
    const r = yearReview(s, new Date(2027, 0, 5))!;
    expect(r).toMatchObject({ year: 2026, xp: 60, activeDays: 3, bestRun: 3, topMonth: 11 });
    expect(r.months[10]).toBe(10);
  });
  it('soyabon saqlagan kun ketma-ketlikni uzmaydi, lekin faol kun emas', () => {
    const r = yearReview(base({ '2026-12-01': 5, '2026-12-03': 5, '2026-12-10': 5 }, ['2026-12-02']), new Date(2026, 11, 20))!;
    expect(r.activeDays).toBe(3);
    expect(r.bestRun).toBe(2);
  });
  it('uch kundan kam bo\'lsa ko\'rsatilmaydi', () => {
    expect(yearReview(base({ '2026-12-01': 5, '2026-12-02': 5 }), new Date(2026, 11, 20))).toBeNull();
  });
  it('ko\'rilgani belgilanadi', () => {
    const s = initialState();
    expect(yearUnseen(s, 2026)).toBe(true);
    expect(yearUnseen(markYearSeen(s, 2026), 2026)).toBe(false);
    expect(yearUnseen(markYearSeen(s, 2026), 2027)).toBe(true);
  });
});
