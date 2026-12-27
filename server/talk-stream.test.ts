import { describe, expect, it } from 'vitest';
import { createTalkStream, TalkReplyError } from './talk-stream.ts';

const read = (events: readonly string[]) => events.map((e) => JSON.parse(e.replace(/^data: /, '')) as Record<string, unknown>);
/** Model javobini mayda bo'laklarda beradi: qayerdan kesilishi oldindan ma'lum emas. */
function run(raw: string, size: number) {
  const live: string[] = [];
  const s = createTalkStream((e) => live.push(e));
  for (let i = 0; i < raw.length; i += size) s.push(raw.slice(i, i + size));
  const before = live.length;
  return { before, live: read(live), all: read([...live, ...s.finish()]) };
}
const reply = (heard: string, text: string) => JSON.stringify({ heard, cue: { state: 'speaking', face: 'happy' }, text });
const spoken = (events: Record<string, unknown>[]) => events.map((e) => e.t ?? '').join('').trim();

describe('ovozli savol javobi oqimi', () => {
  it("bo'laklar qanday kesilmasin: avval eshitilgan gap, keyin tuyg'u, keyin tugagan gaplar", () => {
    const text = 'Ajoyib savol! «Rahmat» — [fr]merci[/fr]. Endi "siz" ayting:\n[fr]merci bien[/fr] deb ko\'ring. Narxi 3.5 ming.';
    for (const size of [1, 3, 7, 1000]) {
      const { live, all } = run(reply('Rahmat fransuzcha qanday?', text), size);
      expect(all[0]).toEqual({ heard: 'Rahmat fransuzcha qanday?' });
      expect(all[1]).toMatchObject({ cue: { face: 'happy' } });
      expect(all.at(-1)).toEqual({ done: true });
      expect(spoken(all).replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));
      expect(live.some((e) => e.t === 'Ajoyib savol! ')).toBe(true);
      for (const e of all) if (typeof e.t === 'string') expect((e.t.match(/\[fr\]/g) ?? []).length).toBe((e.t.match(/\[\/fr\]/g) ?? []).length);
    }
  });

  it("birinchi gap butun javob tugamasidan uzatiladi", () => {
    const live: string[] = [];
    const s = createTalkStream((e) => live.push(e));
    s.push('{"heard":"Salom","cue":{"state":"speaking","face":"happy"},"text":"Salom! Bugun ni');
    expect(read(live)).toEqual([{ heard: 'Salom' }, { cue: expect.objectContaining({ face: 'happy' }) }, { t: 'Salom! ' }]);
  });

  it("shovqinga javob aytilmaydi", () => {
    const { all } = run('{"heard":"","cue":{"state":"speaking","face":"happy"},"text":"Eshitmadim. Qaytaring."}', 5);
    expect(all).toEqual([{ heard: '' }, { done: true }]);
  });

  it("eski buyruq belgilari o'quvchiga chiqmaydi, buzuq tuyg'u esa oddiyga aylanadi", () => {
    const { all } = run('{"heard":"Salom","cue":{"state":"x","face":"y"},"text":"[[do:wave]] Salom! [laughs] Yaxshimisiz?"}', 4);
    expect(spoken(all)).toBe('Salom! Yaxshimisiz?');
    expect(all[1]).toHaveProperty('cue.face', 'neutral');
  });

  it("uzilib qolgan javobning aytilgan qismi saqlanadi, javobsizi xato", () => {
    expect(spoken(run('{"heard":"Salom","cue":{"state":"speaking","face":"happy"},"text":"Salom! Bugun nima qil', 6).all)).toBe('Salom! Bugun nima qil');
    expect(() => run('{"heard":"Salom","cue":{"state":"speaking","face":"happy"},"text":""}', 6)).toThrow(TalkReplyError);
    expect(() => run('kechirasiz', 3)).toThrow(TalkReplyError);
  });
});
