import { describe, expect, it } from 'vitest';
import { initialState } from './game';
import { fold, searchAll } from './search';

describe('qidiruv', () => {
  const s = initialState();
  it("diakritika va apostrofga qaramaydi", () => {
    expect(fold(" Café ")).toBe('cafe');
    expect(fold("Lug'at")).toBe(fold('Lugʻat'));
  });
  it("bo'sh so'rovda hech narsa qaytarmaydi", () => expect(searchAll(s, '  ')).toEqual([]));
  it("fransuzcha so'zni ham, tarjimasini ham topadi", () => {
    expect(searchAll(s, 'bonjour').some((h) => h.kind === 'lesson')).toBe(true);
    expect(searchAll(s, 'salom').length).toBeGreaterThan(0);
  });
  it("sahifalarni topadi", () => expect(searchAll(s, 'lugat')[0]).toMatchObject({ kind: 'page', id: 'dict' }));
  it("yopiq dars belgilanadi", () => {
    const hits = searchAll(s, 'bonjour', 50).filter((h) => h.kind === 'lesson');
    expect(hits.some((h) => h.kind === 'lesson' && !h.locked)).toBe(true);
  });
});
