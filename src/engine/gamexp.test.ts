import { describe, expect, it } from 'vitest';
import { applyGameXp, gameXpFor, gameXpLeft, GAME_XP_DAILY_CAP } from './gamexp';
import { initialState } from './game';

describe("o'yin XP'si", () => {
  const day = new Date('2026-12-24T09:00:00');
  it('kunlik chegaradan oshmaydi va ertasi kuni yangilanadi', () => {
    let s = initialState();
    const start = s.xp;
    let r = applyGameXp(s, gameXpFor(15), day);
    expect(r.xp).toBe(60);
    r = applyGameXp(r.state, gameXpFor(15), day);
    expect(r.xp).toBe(GAME_XP_DAILY_CAP - 60);
    s = r.state;
    expect(s.xp).toBe(start + GAME_XP_DAILY_CAP);
    expect(gameXpLeft(s, day)).toBe(0);
    expect(applyGameXp(s, 40, day)).toEqual({ state: s, xp: 0 });
    expect(gameXpLeft(s, new Date('2026-12-25T09:00:00'))).toBe(GAME_XP_DAILY_CAP);
  });
  it("noto'g'ri javobga XP yo'q", () => {
    const s = initialState();
    expect(applyGameXp(s, gameXpFor(0), day).state).toBe(s);
  });
});
