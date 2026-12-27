import { beforeEach, describe, expect, it, vi } from 'vitest';
import { spendTalk, talkLeft } from './prefs';

const box = new Map<string, string>();
beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) }); });
describe('bepul ovozli suhbat: soatiga 10 daqiqa', () => {
  const t0 = 1_800_000_000_000, min = 60_000;
  it('bir necha suhbat vaqti qo‘shiladi, tugasa soat o‘tgach yana ochiladi', () => {
    expect(talkLeft(10, t0)).toEqual({ leftMs: 10 * min, restUntil: 0 });
    spendTalk(4 * min, t0 + 4 * min);
    expect(talkLeft(10, t0 + 5 * min)).toEqual({ leftMs: 6 * min, restUntil: 0 });
    spendTalk(6 * min, t0 + 20 * min);
    expect(talkLeft(10, t0 + 20 * min)).toEqual({ leftMs: 0, restUntil: t0 + 60 * min });
    expect(talkLeft(10, t0 + 60 * min)).toEqual({ leftMs: 10 * min, restUntil: 0 });
  });
  it('reklama daqiqalari shu soatga qo‘shiladi', () => {
    spendTalk(10 * min, t0);
    expect(talkLeft(12, t0).leftMs).toBe(2 * min);
  });
});
