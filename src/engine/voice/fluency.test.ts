import { describe, expect, it } from 'vitest';
import { FluencyMeter, countFillers, fluencyScore, speechReport } from './fluency';
import { shapeOf, syllables, voiceLevel } from './level';

const run = (m: FluencyMeter, loud: boolean, ms: number) => { for (let i = 0; i < ms; i += 50) m.step(loud, 50); };

describe('nutq ravonligi', () => {
  it('gap ichidagi uzun jimlikni pauza deydi, boshi va oxiridagini — yo\'q', () => {
    const m = new FluencyMeter();
    run(m, true, 1000); // navbat ochilmagan — hisoblanmaydi
    m.turn(true);
    run(m, false, 1500);
    run(m, true, 2000);
    run(m, false, 300);
    run(m, true, 1000);
    run(m, false, 1200);
    run(m, true, 1000);
    run(m, false, 2000);
    m.turn(false);
    expect(m.read()).toEqual({ talkMs: 4000, pauses: 1, longestMs: 1200, streakMs: 3000 });
  });
  it('to\'ldiruvchi so\'zlarni ikki tilda ham sanaydi, so\'z ichidagisini sanamaydi', () => {
    expect(countFillers(['Haligi, men euh café xohlayman', 'Demakki yaxshi'], 'uz')).toBe(2);
    expect(countFillers(['Um, um, I like coffee, you know'], 'en')).toBe(3);
    expect(countFillers(['嗯我想喝咖啡'], 'zh')).toBe(1);
  });
  it('tezlik haqiqiy gapdan chiqadi', () => {
    const r = speechReport(['Je voudrais un café', 'merci beaucoup'], { talkMs: 6000, pauses: 0, longestMs: 0, streakMs: 5000 }, 'uz');
    expect(r).toMatchObject({ pace: 60, fillers: 0 });
    expect(fluencyScore(r, 2)).toBeGreaterThan(85);
  });
  it('juda qisqa gapga baho qo\'yilmaydi', () => {
    const r = speechReport(['Oui'], { talkMs: 500, pauses: 0, longestMs: 0, streakMs: 500 }, 'uz');
    expect(r.pace).toBeNull();
    expect(fluencyScore(r, 1)).toBeNull();
  });
});

describe('ovoz shinasi', () => {
  it('chegaradan chiqmaydi va og\'iz shaklini chastotadan topadi', () => {
    voiceLevel.setOut(4);
    expect(voiceLevel.out()).toBe(1);
    voiceLevel.setOut(Number.NaN);
    expect(voiceLevel.out()).toBe(0);
    expect(shapeOf(80, 15, 5)).toBe('o');
    expect(shapeOf(40, 20, 45)).toBe('e');
    expect(shapeOf(45, 45, 10)).toBe('a');
  });
  it('telefon ovozida og\'iz ochilib-yopilib turadi', () => {
    const l = Array.from({ length: 120 }, (_, i) => syllables(i * 33).level);
    expect(l.filter((x) => x === 0).length).toBeGreaterThan(15);
    expect(Math.max(...l)).toBeGreaterThan(0.7);
  });
});
