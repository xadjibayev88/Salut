import { describe, expect, it } from 'vitest';
import { placeOf, slotAt } from './dockSlots';

const S = [{ c: 37, w: 74 }, { c: 111, w: 74 }, { c: 180, w: 62 }, { c: 236, w: 50 }, { c: 286, w: 50 }, { c: 336, w: 50 }];
describe('menyudagi joylar', () => {
  it('markaz va kenglik oraliqda tekis o\'zgaradi', () => {
    expect(slotAt(S, 1)).toEqual({ c: 111, w: 74 });
    expect(slotAt(S, 2.5)).toEqual({ c: 208, w: 56 });
    expect(slotAt(S, 9)).toEqual({ c: 336, w: 50 });
  });
  it('barmoq joyi va o\'rin bir-biriga qaytadi', () => {
    for (const at of [0, 0.4, 1.7, 3, 4.25, 5]) expect(placeOf(S, slotAt(S, at).c)).toBeCloseTo(at, 5);
    expect([placeOf(S, -20), placeOf(S, 900)]).toEqual([0, 5]);
  });
});
