import { describe, expect, it } from 'vitest';
import { EXPLAIN_LANGS, ROLES } from './characters';
import { GREET, greetIn } from './greet';

describe("AI ustozning birinchi gapi tanlangan tilda", () => {
  it("har til va rolda to'liq, belgilar qolib ketmaydi, o'zbekcha matn aralashmaydi", () => {
    for (const { id } of EXPLAIN_LANGS) {
      for (const r of ROLES) {
        for (const uz of [r.greet('Ali'), r.voiceGreet('Ali')]) {
          const s = greetIn(id, r.id, 'Ali', uz);
          if (id === 'uz') { expect(s).toBe(uz); continue; }
          expect(GREET[id][r.id], `${id}.${r.id}`).toBeTruthy();
          expect(s, `${id}.${r.id}`).not.toMatch(/\{[n01]\}|undefined/);
          expect(s.replace(/\[fr\].*?\[\/fr\]/gs, ''), `${id}.${r.id}`).not.toMatch(/xush kelibsiz|gaplashamiz|savol|ustoz\b|boshla/i);
          // maqsad tildagi har bir ibora o'z holicha qoladi
          const said = s.match(/\[fr\].*?\[\/fr\]/gs) ?? [];
          for (const p of said) expect(uz).toContain(p);
        }
      }
    }
  });

  it("ism bo'lmasa ortiqcha vergul chiqmaydi", () => {
    const free = ROLES.find((r) => r.id === 'free')!;
    expect(greetIn('en', 'free', '', free.greet(''))).toMatch(/^\[fr\]/);
    expect(greetIn('en', 'free', 'Ali', free.greet('Ali'))).toMatch(/^Ali, \[fr\]/);
  });
});
