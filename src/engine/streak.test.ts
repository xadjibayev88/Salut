import { describe, expect, it } from 'vitest';
import {
  acceptGift, applySession, buyFreeze, canEarnBack, clubTier, COMEBACK_GEMS, comebackReady, daysAway, freezeSlots, initialState, joinClub, lessonsToday, pendingClub, reconcileStreak,
  type GameState, type SessionResult,
} from './game';

const day = (d: number, h = 12) => new Date(2026, 10, d, h);
const lesson: SessionResult = { kind: 'practice', total: 5, firstTryCorrect: 5, mistakesCount: 0, bestCombo: 5, durationMs: 200_000, wordResults: [], mistakeRefs: [], fixedRefs: [] };
const study = (s: GameState, now: Date) => applySession(s, lesson, now);
const streak = (value: number, last: string, over: Partial<GameState> = {}): GameState => ({ ...initialState(day(1).getTime()), streak: value, longestStreak: value, lastActiveDay: last, gems: 1000, ...over });

describe('umbrella notice', () => {
  it('tells how many days it covered, only when it was really used', () => {
    const s = reconcileStreak(streak(9, '2026-11-03', { streakFreezes: 2 }), day(6));
    expect(s).toMatchObject({ streak: 9, streakFreezes: 0, freezeUsed: { days: 2, streak: 9 }, frozenDays: ['2026-11-04', '2026-11-05'] });
    expect(reconcileStreak(streak(9, '2026-11-05'), day(6)).freezeUsed).toBeUndefined();
  });
});

describe('earning the streak back', () => {
  const lost = () => reconcileStreak(streak(12, '2026-11-04'), day(6));
  it('two sessions in one day bring it back for free', () => {
    let s = lost();
    expect(s).toMatchObject({ streak: 0, lostStreak: { value: 12, day: '2026-11-06', from: '2026-11-04' } });
    const first = study(s, day(6));
    expect(first.reward.streakBack).toBeUndefined();
    expect(lessonsToday(first.state, day(6))).toBe(1);
    const second = study(first.state, day(6, 13));
    s = second.state;
    expect(second.reward.streakBack).toBe(13);
    expect(s).toMatchObject({ streak: 13, longestStreak: 13, lostStreak: null, frozenDays: ['2026-11-05'] });
    expect(study(s, day(6, 14)).reward.streakBack).toBeUndefined();
    expect(study(s, day(7)).state.streak).toBe(14);
  });
  it('one session a day is not enough, and the chance ends after two days', () => {
    let s = study(lost(), day(6)).state;
    s = study(s, day(7)).state;
    expect(s.streak).toBe(2);
    expect(canEarnBack(s, day(8))).toBe(true);
    expect(canEarnBack(s, day(9))).toBe(false);
  });
  it('a streak left weeks ago cannot be earned back with lessons', () => {
    const s = reconcileStreak(streak(12, '2026-11-01'), day(20));
    expect(canEarnBack(s, day(20))).toBe(false);
    expect(study(study(s, day(20)).state, day(20, 13)).state.streak).toBe(1);
  });
});

describe('a friend’s umbrella', () => {
  it('saves a streak that has just broken, otherwise goes to the stock', () => {
    const broken = reconcileStreak(streak(8, '2026-11-04'), day(6));
    expect(acceptGift(broken, day(6))).toMatchObject({ saved: 8, state: { streak: 8, lostStreak: null, streakFreezes: 0, gems: 1000 } });
    expect(acceptGift(streak(3, '2026-11-06'), day(6))).toMatchObject({ saved: 0, state: { streakFreezes: 1 } });
    expect(acceptGift(streak(3, '2026-11-06', { streakFreezes: 2 }), day(6)).state.streakFreezes).toBe(2);
  });
});

describe('coming back after a long break', () => {
  it('gives coins and an umbrella once, with the first lesson', () => {
    const s = reconcileStreak(streak(4, '2026-11-02'), day(12));
    expect(daysAway(s, day(12))).toBe(10);
    expect(comebackReady(s, day(12))).toBe(true);
    const r = study(s, day(12));
    expect(r.state).toMatchObject({ comeback: { days: 10, gems: COMEBACK_GEMS, freeze: true }, streakFreezes: 1, streak: 1 });
    expect(r.state.gems).toBe(1000 + COMEBACK_GEMS + r.reward.gems);
    const again = study(r.state, day(12, 13));
    expect(again.state.gems).toBe(r.state.gems + again.reward.gems);
    expect(comebackReady(again.state, day(13))).toBe(false);
  });
  it('a short break or a brand-new learner gets the usual path', () => {
    expect(comebackReady(streak(4, '2026-11-02'), day(8))).toBe(false);
    expect(study(initialState(day(1).getTime()), day(1)).state.comeback).toBeUndefined();
  });
});

describe('flame club', () => {
  it('opens at 7 days, adds a third umbrella slot and never closes', () => {
    expect(clubTier(streak(6, '2026-11-06'))).toBe(0);
    const s = streak(7, '2026-11-06');
    expect(freezeSlots(s)).toBe(3);
    expect(pendingClub(s)).toBe(7);
    const joined = joinClub(s);
    expect(joined.streakFreezes).toBe(3);
    expect(pendingClub(joined)).toBeNull();
    expect(joinClub({ ...joined, streakFreezes: 0 }).streakFreezes).toBe(0); // ikkinchi marta bermaydi
    const broke = { ...joined, streak: 0 };
    expect(clubTier(broke)).toBe(1);
  });
  it('a long-time learner sees only the highest step', () => {
    const s = streak(120, '2026-11-06');
    expect(pendingClub(s)).toBe(100);
    expect(pendingClub(joinClub(s))).toBeNull();
    expect(pendingClub({ ...joinClub(s), longestStreak: 365 })).toBe(365);
  });
  it('the shop sells the third umbrella only to members', () => {
    expect(buyFreeze(streak(3, '2026-11-06', { streakFreezes: 2 }))).toBeNull();
    expect(buyFreeze(streak(9, '2026-11-06', { streakFreezes: 2 }))?.streakFreezes).toBe(3);
  });
});
