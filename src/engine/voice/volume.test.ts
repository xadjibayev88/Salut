import { describe, expect, it } from 'vitest';
import { clampVolume, defaultVolume, gainOf, MIN_VOLUME } from './volume';

describe('ustoz ovozining balandligi', () => {
  it("Android'da pastroqdan boshlanadi", () => {
    expect(defaultVolume('Mozilla/5.0 (Linux; Android 13; K) Telegram-Android/13.4.6')).toBeLessThan(defaultVolume('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'));
  });
  it('buzilgan yoki chegaradan chiqqan qiymat xavfsiz oraliqqa tushadi', () => {
    expect(clampVolume(0)).toBe(MIN_VOLUME);
    expect(clampVolume(7)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(defaultVolume());
    expect(clampVolume(undefined)).toBe(defaultVolume());
  });
  it("to'liq balandlikda ovoz o'zgarmaydi, yarmida ancha past", () => {
    expect(gainOf(1)).toBe(1);
    expect(gainOf(0.5)).toBeCloseTo(0.25);
  });
});
