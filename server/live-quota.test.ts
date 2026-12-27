import { describe, expect, it } from 'vitest';
import { createLiveQuota, LIVE_WINDOW_MS, liveUseLine } from './live-quota.ts';

const MIN = 60_000;
function clock() {
  let t = 1_000_000;
  return { now: () => t, pass: (ms: number) => { t += ms; } };
}

describe('jonli rejim: bir kishiga soatiga 10 daqiqa', () => {
  it('counts only the connected time and keeps the rest for later in the hour', () => {
    const c = clock(), q = createLiveQuota(10, c.now);
    const id = q.start('u:1', q.leftMs('u:1'));
    c.pass(3 * MIN);
    q.end('u:1', id);
    c.pass(20 * MIN); // suhbat yo'q — vaqt yechilmaydi
    expect(q.leftMs('u:1')).toBe(7 * MIN);
    expect(q.leftMs('u:2')).toBe(10 * MIN);
  });

  it('opens again exactly one hour after the first live chat', () => {
    const c = clock(), q = createLiveQuota(10, c.now);
    expect(q.resetInMs('u:1')).toBe(0);
    q.end('u:1', q.start('u:1', 10 * MIN));
    const id = q.start('u:1', 10 * MIN);
    c.pass(10 * MIN);
    q.end('u:1', id);
    expect(q.leftMs('u:1')).toBe(0);
    expect(q.resetInMs('u:1')).toBe(50 * MIN);
    c.pass(50 * MIN - 1);
    expect(q.leftMs('u:1')).toBe(0);
    c.pass(1);
    expect(q.leftMs('u:1')).toBe(10 * MIN);
    expect(q.resetInMs('u:1')).toBe(0);
  });

  it('charges the granted time in full when the app never reports the end', () => {
    const c = clock(), q = createLiveQuota(10, c.now);
    q.start('u:1', 10 * MIN);
    c.pass(4 * MIN);
    expect(q.leftMs('u:1')).toBe(6 * MIN);
    c.pass(26 * MIN);
    expect(q.leftMs('u:1')).toBe(0);
  });

  it('a reconnect continues the same allowance, and a late report of the old connection changes nothing', () => {
    const c = clock(), q = createLiveQuota(10, c.now);
    const first = q.start('u:1', 10 * MIN);
    c.pass(4 * MIN);
    const second = q.start('u:1', q.leftMs('u:1'));
    q.end('u:1', first);
    c.pass(3 * MIN);
    expect(q.leftMs('u:1')).toBe(3 * MIN);
    q.end('u:1', second);
    q.end('u:1', second);
    expect(q.leftMs('u:1')).toBe(3 * MIN);
  });

  it('never grants more than the allowance inside one hour, however often the chat is reopened', () => {
    const c = clock(), q = createLiveQuota(10, c.now);
    let used = 0;
    for (let t = 0; t < LIVE_WINDOW_MS; t += 90_000) {
      const left = q.leftMs('u:1');
      if (left >= MIN) {
        const id = q.start('u:1', left);
        c.pass(Math.min(45_000, left));
        used += Math.min(45_000, left);
        q.end('u:1', id);
        c.pass(90_000 - Math.min(45_000, left));
      } else c.pass(90_000);
    }
    expect(used).toBeLessThanOrEqual(10 * MIN);
    expect(used).toBeGreaterThan(9 * MIN - 1);
  });
});

describe('Hozir gaplashayotganlar', () => {
  it("model bo'yicha sanaladi: tugagani, vaqti o'tgani va o'zi kirmaydi", () => {
    const c = clock(), q = createLiveQuota(10, c.now);
    const id = q.start('u:1', 5 * MIN, 'a');
    q.start('u:2', 5 * MIN, 'a');
    q.start('u:3', 5 * MIN, 'b');
    expect([q.people('a'), q.people('a', 'u:2'), q.people('b')]).toEqual([2, 1, 1]);
    expect(q.end('u:1', id)).toMatchObject({ model: 'a' });
    expect(q.end('u:1', id)).toBeNull();
    expect(q.people('a')).toBe(1);
    c.pass(6 * MIN);
    expect(q.people('a')).toBe(0);
  });

  it("log qatorida faqat sonlar; buzuq ma'lumot tashlab yuboriladi", () => {
    const r = { model: 'a', ms: 120_000 };
    expect(liveUseLine(r, [6, 36_000, 7000, 120])).toContain('daqiqasiga 18000');
    for (const x of [undefined, 'matn', [1, 2], [1, 'x', 3, 4], [1, -5, 3, 4]]) expect(liveUseLine(r, x)).toBe('Jonli suhbat tugadi: a, 120 s');
  });
});
