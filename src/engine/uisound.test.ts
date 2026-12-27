import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { soundFor, uiSound } from './uisound';

/** DOM'siz element: `is` — o'zi mos keladigan, `inside` — ota-onasi mos keladigan selektor bo'laklari. */
const el = (is: string[], attrs: Record<string, string> = {}, inside: string[] = []): Element => {
  const hit = (sel: string, list: string[]) => sel.split(',').some((s) => list.includes(s.trim()));
  return {
    matches: (s: string) => hit(s, is),
    closest: (s: string) => (hit(s, [...is, ...inside]) ? {} : null),
    querySelector: () => null,
    getAttribute: (n: string) => attrs[n] ?? null,
  } as unknown as Element;
};

describe('interface sounds', () => {
  it('gives every kind of control its own sound', () => {
    expect(soundFor(el([]))).toBe('tap');
    expect(soundFor(el(['[role="tab"]']))).toBe('select');
    expect(soundFor(el(['[data-sfx="close"]']))).toBe('close');
    expect(soundFor(el(['.btn-primary']))).toBe('main');
    expect(soundFor(el([], {}, ['.ui-dock']))).toBe('tab');
  });
  it('tells switching on from switching off', () => {
    expect(soundFor(el(['[role="switch"]'], { 'aria-checked': 'false' }))).toBe('on');
    expect(soundFor(el(['[role="switch"]'], { 'aria-checked': 'true' }))).toBe('off');
  });
  it('stays silent where speech is played or recorded', () => {
    expect(soundFor(el(['.speaker']))).toBeNull();
    expect(soundFor(el(['.dict-say']))).toBeNull();
    expect(soundFor(el([], {}, ['[data-sfx="off"]']))).toBeNull();
  });
  it('reports that nothing was played until the files are ready', () => {
    expect(uiSound('tap')).toBe(false);
  });
  it('ships every sound file it names', () => {
    const src = readFileSync(new URL('./uisound.ts', import.meta.url), 'utf8');
    const list = src.slice(src.indexOf('const FILES'), src.indexOf('} as const'));
    const files = [...list.matchAll(/: '([a-z]+)'/g)].map((m) => `${m[1]}.wav`);
    expect(files.length).toBe(14);
    for (const f of files) expect(existsSync(new URL(`../../public/sfx/ui/${f}`, import.meta.url)), f).toBe(true);
  });
});
