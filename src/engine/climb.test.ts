import { describe, expect, it } from 'vitest';
import { climbedFrom, withMeAt } from './climb';

const rows = [{ id: 'a' }, { id: 'me', isMe: true }, { id: 'b' }, { id: 'c' }];
const ids = (r: { id: string }[]) => r.map((x) => x.id).join('');

describe("reytingda ko'tarilish", () => {
  it('eski tartibni tiklaydi', () => {
    expect(ids(withMeAt(rows, 4))).toBe('abcme');
    expect(ids(withMeAt(rows, 99))).toBe('abcme');
    expect(ids(withMeAt(rows, 1))).toBe('meabc');
    expect(withMeAt([{ id: 'x' }], 1)).toHaveLength(1);
  });
  it('faqat shu ligada va faqat ko\'tarilishda ishlaydi', () => {
    const raw = JSON.stringify({ board: 'w1:0', rank: 5 });
    expect(climbedFrom(raw, 'w1:0', 2, 10)).toBe(5);
    expect(climbedFrom(raw, 'w1:0', 2, 4)).toBe(4);
    expect(climbedFrom(raw, 'w1:0', 5, 10)).toBeNull();
    expect(climbedFrom(raw, 'w1:0', 7, 10)).toBeNull();
    expect(climbedFrom(raw, 'w2:0', 2, 10)).toBeNull();
    expect(climbedFrom(null, 'w1:0', 2, 10)).toBeNull();
    expect(climbedFrom('buzuq', 'w1:0', 2, 10)).toBeNull();
  });
});
