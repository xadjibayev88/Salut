import { describe, expect, it } from 'vitest';
import { praiseWord } from './praise';

describe('maskot maqtovi', () => {
  it('navbat bilan almashadi, xatosiz dars uchun boshqa so\'zlar', () => {
    const done = [0, 1, 2].map((n) => praiseWord(false, n));
    const perfect = [0, 1, 2].map((n) => praiseWord(true, n));
    expect(new Set([...done, ...perfect]).size).toBe(6);
    expect(praiseWord(false, 3)).toBe(done[0]);
    expect(praiseWord(false, -1)).toBe(done[0]);
  });
});
