import { describe, expect, it } from 'vitest';
import { saidWords, sizeOf } from './Said';

const marked = (t: string) => saidWords(t).filter((x) => x.fr).map((x) => x.w).join(' ');

describe('Vivining gapi', () => {
  it("belgilangan fransuzcha so'zlar ajraladi, texnik belgilar ko'rinmaydi", () => {
    const w = saidWords('Salom! [fr]Bonjour[/fr] deb ayting [[ans:fr]]');
    expect(w.map((x) => x.w).join(' ')).toBe('Salom! Bonjour deb ayting');
    expect(marked('Salom! [fr]Bonjour[/fr] deb ayting')).toBe('Bonjour');
  });
  it('jonli rejimda belgisiz kelgan fransuzcha gap ham topiladi', () => {
    expect(marked("Zo'r! Endi «Je voudrais un café, s'il vous plaît» deb ayting.")).toBe("«Je voudrais un café, s'il vous plaît»");
    expect(marked("«L'addition» — hisob degani.")).toBe("«L'addition»");
  });
  it("o'zbekcha so'zlar bo'yalmaydi", () => {
    expect(marked("Un va et bozorda bor, menga ham ber. Ma'no, ta'til, o'zbek, g'oya.")).toBe('');
    expect(marked('Kafeda qahva buyurtma qilamiz. Un kilo un oling.')).toBe('');
  });
  it('uzun javob kichrayadi', () => { expect([sizeOf(40), sizeOf(160), sizeOf(400)]).toEqual(['', 'mid', 'long']); });
});
