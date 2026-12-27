import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { createUzVoice, roomFor, UZ_MAX_CHARS, uzNumber, uzSpeakable, uzVoiceOf } from './uz-voice.ts';

function fake(answer = true) {
  const c = new EventEmitter() as EventEmitter & { send: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> };
  c.send = vi.fn((m: { id?: number }) => { if (answer && m.id) queueMicrotask(() => c.emit('message', { id: m.id, wav: new Uint8Array([1, 2, 3]) })); });
  c.kill = vi.fn();
  return c;
}
const how = { voice: 'm1', manner: 'warm' };

describe("o'zbekcha matnni o'qishga tayyorlash", () => {
  it('raqamlarni so\'zga aylantiradi', () => {
    expect(uzNumber(0)).toBe('nol');
    expect(uzNumber(1_250_000)).toBe('bir million ikki yuz ellik ming');
    expect(uzNumber(2026)).toBe('ikki ming yigirma olti');
    expect(uzSpeakable('Soat 14:30 da 25-dars, 50% tayyor.')).toBe("Soat o'n to'rt o'ttiz da yigirma beshinchi dars, ellik foiz tayyor.");
    expect(uzSpeakable('2-savol, 3-5 daqiqa, narxi 78 000 so‘m')).toBe("ikkinchi savol, uch-besh daqiqa, narxi yetmish sakkiz ming so'm");
  });
  it('belgi, emoji va teglarni olib tashlaydi, bo\'sh matn qaytarmaydi', () => {
    expect(uzSpeakable('**Zo‘r!** 😊 [laugh] davom etamiz')).toBe("Zo'r! davom etamiz");
    expect(uzSpeakable('…?!')).toBe('');
    expect(uzSpeakable(null)).toBe('');
    expect(uzSpeakable('soʻz '.repeat(200)).length).toBeLessThanOrEqual(UZ_MAX_CHARS);
  });
  it('xarakter va tuyg\'uga mos ovoz tanlaydi', () => {
    expect(uzVoiceOf('classic', 'neutral')).toEqual({ voice: 'm1', manner: 'warm' });
    expect(uzVoiceOf('strict', 'neutral')).toEqual({ voice: 'm1', manner: 'serious' });
    expect(uzVoiceOf('adult', 'amused')).toEqual({ voice: 'm1', manner: 'cheerful' });
  });
});

describe('ovoz jarayoni', () => {
  it('bitta jarayon hamma gapga xizmat qiladi va bekor tursa yopiladi', async () => {
    vi.useFakeTimers();
    const c = fake(); const spawn = vi.fn(() => c as unknown as ChildProcess);
    const v = createUzVoice({ available: true, spawn, idleMs: 1000 });
    expect(await v.speak('Salom', how)).toEqual(Buffer.from([1, 2, 3]));
    await v.speak('Xayr', how);
    expect(spawn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1100);
    expect(c.kill).toHaveBeenCalled();
    vi.useRealTimers();
  });
  it('takrorlangan gap qayta o‘qilmaydi', async () => {
    const c = fake(); const v = createUzVoice({ available: true, spawn: () => c as unknown as ChildProcess });
    const one = await v.speak('Zo‘r!', how);
    expect(await v.speak('Zo‘r!', how)).toBe(one);
    expect(c.send).toHaveBeenCalledTimes(1);
    v.stop();
  });
  it('jarayon yiqilsa kutayotganlar darhol javob oladi va u bir daqiqa qayta ochilmaydi', async () => {
    const c = fake(false); const spawn = vi.fn(() => c as unknown as ChildProcess);
    const v = createUzVoice({ available: true, spawn, log: () => {} });
    const p = v.speak('Salom', how);
    c.emit('exit', null, 'SIGKILL');
    expect(await p).toBeNull();
    expect(await v.speak('Yana', how)).toBeNull();
    expect(spawn).toHaveBeenCalledTimes(1);
  });
  it('model yo\'q yoki xotira tor bo\'lsa ishga tushmaydi, navbat cheklangan', async () => {
    const spawn = vi.fn(() => fake(false) as unknown as ChildProcess);
    expect(await createUzVoice({ available: false, spawn }).speak('a', how)).toBeNull();
    expect(await createUzVoice({ available: true, spawn, room: () => false, log: () => {} }).speak('a', how)).toBeNull();
    expect(spawn).not.toHaveBeenCalled();
    const v = createUzVoice({ available: true, spawn });
    for (let i = 0; i < 4; i++) void v.speak(`gap ${i}`, how);
    expect(v.busy()).toBe(true);
    for (let i = 4; i < 12; i++) void v.speak(`gap ${i}`, how);
    expect(await v.speak('ortiqcha', how)).toBeNull();
    v.stop();
  });
  it('konteyner chegarasidan joyni hisoblaydi', () => {
    const files = (max: string, anon: number) => (f: string) => (f === 'memory.max' ? max : `file 5\nanon ${anon}\n`);
    expect(roomFor(250, files('512', 200))).toBe(true);
    expect(roomFor(250, files('512', 300))).toBe(false);
    expect(roomFor(250, files('max', 300))).toBe(true);
    expect(roomFor(250, () => { throw new Error('yo\'q'); })).toBe(true);
  });
});
