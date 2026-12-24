import { describe, expect, it } from 'vitest';
import { initialState } from '../engine/game';
import { cloudStep, dropMs, freshPart, gateMs, heard, makeQuestion, nextWord, pointsFor, recordOf, saveResult, shuffle, sparHit, TalkMeter, talkScore, targetWords } from './core';
import { gloss, GLOSS_KEYS, GLOSS_LANGS } from './gloss';
import { APP, pool } from './host';

const seq = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("o'yin savollari", () => {
  it("har tilda yetarli so'z bor va bitta so'z ikki marta kirmaydi", () => {
    for (const l of ['uz', ...GLOSS_LANGS]) {
      const p = pool(l);
      expect(p.length, l).toBeGreaterThanOrEqual(36);
      expect(new Set(p.map((x) => x.w)).size).toBe(p.length);
      expect(p.every((x) => x.w && x.m)).toBe(true);
    }
  });
  it('variantlar har xil, faqat bittasi to\'g\'ri', () => {
    const r = seq();
    const p = pool('en');
    for (let i = 0; i < 400; i++) {
      const w = nextWord(p, i % 60, [], r);
      const q = makeQuestion(p, w, i % 2 === 0, r);
      expect(new Set(q.options).size).toBe(3);
      expect(q.options[q.answer]).toBe(i % 2 === 0 ? w.w : w.m);
      const same = p.filter((x) => (q.target ? x.m : x.w) === q.ask).map((x) => (q.target ? x.w : x.m));
      expect(q.options.filter((o) => same.includes(o))).toHaveLength(1);
    }
  });
  it("yaqinda chiqqan so'z takrorlanmaydi", () => {
    const p = pool('uz');
    const recent = p.slice(0, 20).map((x) => x.w);
    const r = seq();
    for (let i = 0; i < 50; i++) expect(recent).not.toContain(nextWord(p, 0, recent, r).w);
  });
  it("lug'at to'liq: har qatorda 11 til", () => {
    for (const k of GLOSS_KEYS) for (const l of GLOSS_LANGS) expect(gloss(k, l), `${k} ${l}`).toBeTruthy();
    expect(gloss('Rahmat', 'en')).toBe('thank you');
    expect(gloss("yo'q so'z", 'en')).toBeNull();
  });
  it('aralashtirish hech narsani yo\'qotmaydi', () => expect(shuffle([1, 2, 3, 4], seq()).sort()).toEqual([1, 2, 3, 4]));
});

describe('tezlik, ball va ovoz', () => {
  it("tezlashadi, lekin o'qib bo'lmaydigan darajaga yetmaydi", () => {
    expect(gateMs(0)).toBeGreaterThan(gateMs(20));
    expect(gateMs(9999)).toBe(2600);
    expect(dropMs(9999, true)).toBeGreaterThan(dropMs(9999, false));
    expect([1, 5, 6, 11, 99].map(pointsFor)).toEqual([10, 10, 15, 20, 25]);
  });
  it('bulut jimlikda yaqinlashadi, gapirganda chekinadi', () => {
    expect(cloudStep(0.6, true, 9000, 200)).toBeGreaterThan(0.6);
    expect(cloudStep(0.6, false, 9000, 200)).toBeLessThan(0.6);
    expect(cloudStep(0.6, false, 500, 200)).toBe(0.6);
    expect(cloudStep(0.001, false, 9000, 250)).toBe(0);
  });
  it('uzluksizlik faqat haqiqiy ovozdan', () => {
    const m = new TalkMeter();
    for (let i = 0; i < 100; i++) m.step(i < 40 || i >= 60, 100);
    expect(m.n).toEqual({ talkMs: 8000, totalMs: 10000, pauses: 1, longestMs: 2000 });
    expect(talkScore(m.n)).toBe(91);
    expect(talkScore({ talkMs: 900, totalMs: 30000, pauses: 0, longestMs: 0 })).toBeNull();
  });
});

describe('nutqni solishtirish', () => {
  it("so'z gap ichida topiladi, bo'lagi hisoblanmaydi", () => {
    expect(heard('저는 물 을 마셔요', '물')).toBe(true);
    expect(heard("C'est la Mère.", 'la mère')).toBe(true);
    expect(heard('un homme', "l'homme")).toBe(true);
    expect(heard('catalogue', 'cat')).toBe(false);
    expect(heard('Das ist ein Mädchen', 'das Mädchen')).toBe(true);
    expect(heard('йод', 'иод')).toBe(false);
    expect(heard('', 'cat')).toBe(false);
  });
  it('ilovadagi har so\'z o\'z aytilishiga mos keladi', () => {
    for (const x of pool('uz')) expect(heard(x.w, x.w), x.w).toBe(true);
  });
  it("oldingi so'zdan keyingi qism ajratiladi", () => {
    expect(freshPart('hello water', 'hello')).toBe(' water');
    expect(freshPart('hello wa', '')).toBe('hello wa');
    expect(freshPart('hallo water', 'hello')).toBe('hallo water');
  });
  it("faqat o'rganilayotgan til hisoblanadi", () => {
    expect(targetWords('12 !!', APP.script())).toEqual([]);
    expect(targetWords(pool('uz')[0].w, APP.script()).length).toBeGreaterThan(0);
  });
});

describe('bahs va rekord', () => {
  it("takrorlangan so'z zarba bermaydi", () => {
    expect(sparHit(['a', 'b', 'c'], new Set()).dmg).toBe(20);
    expect(sparHit(['a', 'b'], new Set(['a', 'b'])).dmg).toBe(0);
    expect(sparHit(['a'], new Set()).dmg).toBe(0);
    expect(sparHit('abcdefghijkl'.split(''), new Set()).dmg).toBe(36);
  });
  it('rekord pasaymaydi, o\'yinlar soni oshadi', () => {
    let s = initialState();
    s = saveResult(s, 'lanes', 120);
    s = saveResult(s, 'lanes', 40);
    s = saveResult(s, 'lanes', NaN);
    expect(recordOf(s, 'lanes')).toEqual({ best: 120, plays: 3 });
    expect(recordOf(s, 'rain')).toEqual({ best: 0, plays: 0 });
  });
});
