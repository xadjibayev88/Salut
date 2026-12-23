import { describe, expect, it } from 'vitest';
import { toBlocks } from './blocks';

describe('javob tuzilishi', () => {
  it("sarlavha, ro'yxat va paragraf", () => {
    expect(toBlocks('# Artikl\nMatn bir\nikki\n\n- un\n- une\n1. bir\n2) ikki')).toEqual([
      { kind: 'h', text: 'Artikl' },
      { kind: 'p', text: 'Matn bir\nikki' },
      { kind: 'list', ordered: false, start: 1, items: ['un', 'une'] },
      { kind: 'list', ordered: true, start: 1, items: ['bir', 'ikki'] },
    ]);
  });
  it("raqam bo'sh qatordan keyin davom etadi", () => {
    expect(toBlocks('1. bir\n\n2. ikki')).toEqual([{ kind: 'list', ordered: true, start: 1, items: ['bir', 'ikki'] }]);
  });
  it("oddiy matndagi chiziqcha va qalin yozuv ro'yxat emas", () => {
    expect(toBlocks('**Ha** - yaxshi')).toEqual([{ kind: 'p', text: '**Ha** - yaxshi' }]);
    expect(toBlocks('-5 daraja')[0].kind).toBe('p');
  });
  it("ko'p qatorli fransuzcha bo'lak uzilmaydi", () => {
    expect(toBlocks('[fr]Salut !\nÇa va ?[/fr]')).toEqual([{ kind: 'p', text: '[fr]Salut ! Ça va ?[/fr]' }]);
  });
});
