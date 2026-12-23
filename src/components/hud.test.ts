import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shortNum } from './CountUp';
import { giftFrame } from './GiftBox';
import { ITEM_NAMES } from './Item3D';

describe('yuqori panel', () => {
  it("katta sonlarni oshirib ko'rsatmaydi", () => {
    expect([0, 655, 9999, 10_000, 12_480, 99_999, 100_000, 999_999, 1_250_000].map(shortNum)).toEqual(['0', '655', '9999', '10K', '12.4K', '99.9K', '100K', '999K', '1.2M']);
  });
  it('hamma belgi fayllari bor', () => {
    for (const n of ['coin', 'flame', 'fish', 'bolt', 'coin-1', 'flame-1', 'fish-1', 'bolt-1', 'flame-off-1', 'fish-off-1']) expect(existsSync(`public/hud/${n}.webp`), n).toBe(true);
  });
  it('3D buyumlar va quti fayllari bor', () => {
    for (const n of [...ITEM_NAMES.map((x) => `${x}-1`), 'gift-opened-1', 'gift-open']) expect(existsSync(`public/hud/${n}.webp`), n).toBe(true);
  });
  it("quti kadrlari bir marta o'ynab, oxirgisida to'xtaydi", () => {
    expect([-5, 0, 320, 639, 640, 9999].map(giftFrame)).toEqual([0, 0, 10, 19, 19, 19]);
  });
  it('sahifa almashganda eski joy tiklanmaydi', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    expect(app).toContain('useLayoutEffect(openAtTop, [tab])');
    expect(app).not.toContain('scrolls.current');
  });
});
