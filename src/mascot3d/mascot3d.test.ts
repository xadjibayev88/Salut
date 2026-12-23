import { nextCost } from './player';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MascotController } from './controller';
import { EMOTIONS, gestureSeconds, holds, meta } from './emotions';
import { RULES, type MascotEvent } from './events';
import { OUTFITS, unlocked } from './outfits';

const here = (p: string): string => join('src/mascot3d', p);
/** GLB sarlavhasidagi JSON: model haqiqatan ham suyakli, morfli va hamma klipli ekanini o'qiymiz. */
function glb() {
  const b = readFileSync(here('models/' + readdirSync(here('models')).find((f) => f.endsWith('.glb'))));
  expect(b.toString('ascii', 0, 4)).toBe('glTF');
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}

describe('3D maskot modeli', () => {
  const g = glb();
  const clips = new Set<string>(g.animations.map((a: { name: string }) => a.name));

  it('kamida 50 emotsiya, har biriga alohida klip va poster', () => {
    expect(EMOTIONS.length).toBeGreaterThanOrEqual(50);
    for (const e of EMOTIONS) {
      expect(clips.has(e), e).toBe(true);
      expect(existsSync(here(`./posters/${e}.webp`)), `poster: ${e}`).toBe(true);
      expect(meta(e).seconds).toBeGreaterThan(0.3);
      expect(meta(e).name.length).toBeGreaterThan(1);
    }
  });

  it('suyak va yuz morflari bor, har klip bittadan ko‘p bo‘g‘inni harakatlantiradi', () => {
    expect(g.skins.length).toBeGreaterThan(0);
    expect(g.meshes.some((m: { primitives: { targets?: unknown[] }[] }) => m.primitives.some((p) => (p.targets?.length ?? 0) > 0))).toBe(true);
    for (const a of g.animations) expect(new Set(a.channels.map((c: { target: { node: number } }) => c.target.node)).size, a.name).toBeGreaterThan(3);
  });

  it('har libosning modeldagi qismi bor', () => {
    const nodes = new Set(g.nodes.map((n: { name?: string }) => n.name));
    for (const o of OUTFITS) expect(nodes.has(`libos_${o.id}`), o.id).toBe(true);
  });

  it('CSP uchun WASM ishlatilmaydi', () => {
    expect(readFileSync(here('./vendor/meshopt-decoder.js'), 'utf8')).not.toMatch(/WebAssembly\.(instantiate|compile|Module)/);
  });
});

describe('maskot voqealari', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('har voqea mavjud emotsiyaga bog‘langan va zanjir tugaydi', () => {
    for (const [name, r] of Object.entries(RULES)) {
      expect(EMOTIONS, name).toContain(r.emotion);
      const seen = new Set<string>([name]);
      for (let n = r.then; n; n = RULES[n].then) { expect(seen.has(n), `halqa: ${name}`).toBe(false); seen.add(n); }
    }
  });

  it('reaksiya bir marta o‘ynab, tinch holatga qaytadi', () => {
    const m = new MascotController();
    m.emit('correct');
    expect(m.get()).toMatchObject({ emotion: 'thumbsUp', reacting: true });
    vi.advanceTimersByTime(gestureSeconds('thumbsUp') * 1000 + 10);
    expect(m.get()).toMatchObject({ emotion: 'idle', reacting: false });
  });

  it('muhim reaksiyani kichigi bosib o‘tmaydi', () => {
    const m = new MascotController();
    m.emit('achievement');
    expect(m.emit('tap')).toBe(false);
    expect(m.get().emotion).toBe('achievement');
  });

  it('xatodan keyin albatta dalda beradi', () => {
    const m = new MascotController();
    m.emit('wrong');
    vi.advanceTimersByTime(gestureSeconds('concerned') * 1000 + 10);
    expect(m.get().emotion).toBe('encouraging');
  });

  it('kutish holati ish tugaguncha turadi', () => {
    const m = new MascotController();
    m.emit('question');
    vi.advanceTimersByTime(60_000);
    expect(m.get().emotion).toBe('thinking');
    expect(holds('thinking')).toBe(true);
    m.emit('answered');
    vi.advanceTimersByTime(20_000);
    expect(m.get().emotion).toBe('idle');
  });

  it('gaplar uyaltirmaydi', () => {
    for (const e of Object.keys(RULES) as MascotEvent[]) expect(RULES[e].say ?? '').not.toMatch(/uyat|yomon|dangasa|ahmoq/i);
  });

  it('liboslar faqat natija bilan ochiladi', () => {
    const zero = { lessons: 0, streak: 0, words: 0, perfect: 0, xp: 0, month: 5 };
    for (const o of OUTFITS) expect(unlocked(o, zero), o.id).toBe(false);
    for (const o of OUTFITS) expect(unlocked(o, { lessons: 1e5, streak: 1e5, words: 1e5, perfect: 1e5, xp: 1e6, month: 0 }), o.id).toBe(true);
  });
});

describe('kadr narxi', () => {
  it('birinchi (yuklash) kadri sekin bo\'lsa ham jonli 3D o\'chmaydi', () => {
    const avg = [600, 180, 60, 20, 9, 10, 9, 11, 10, 9].reduce((a, ms, i) => nextCost(a, ms, i + 1), 0);
    expect(avg).toBeLessThan(15);
  });
  it('doim sekin telefon aniqlanadi', () => {
    const avg = Array.from({ length: 14 }, () => 200).reduce((a, ms, i) => nextCost(a, ms, i + 1), 0);
    expect(avg).toBeGreaterThan(90);
  });
});
