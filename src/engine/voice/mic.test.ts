import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Mic, quietMs } from './mic';

// Brauzersiz: mikrofon o'rnida berilgan balandlikdagi signal, vaqt — soxta soat.
let level = 0, frame: (() => void) | null = null, now = 0;
beforeEach(() => {
  level = 0.003; frame = null; now = 0;
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => { frame = f; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  vi.stubGlobal('window', { AudioContext: class {
    createMediaStreamSource() { return { connect: () => undefined }; }
    createAnalyser() { return { fftSize: 0, getFloatTimeDomainData: (d: Float32Array) => d.fill(level) }; }
    close = async () => undefined;
  } });
});
afterEach(() => vi.unstubAllGlobals());

async function listen() {
  const mic = new Mic(), said: string[] = [];
  mic.onSpeechStart = () => said.push(`+${Math.round(now)}`);
  mic.onSpeechEnd = () => said.push(`-${Math.round(now)}`);
  await mic.open();
  const run = (ms: number, l: number) => { level = l; for (const end = now + ms; now < end;) { now += 16; frame!(); } };
  /** Nutq: bo'g'inlar va ular orasidagi qisqa pasayishlar. */
  const talk = (ms: number) => { for (const end = now + ms; now < end;) { run(320, 0.08); run(120, 0.004); } };
  run(2500, 0.003);
  return { mic, said, run, talk };
}

describe('gap boshi va oxiri', () => {
  it('qisqa javobdan keyin tez, uzun gapdan keyin sabrliroq kutadi', async () => {
    expect(quietMs(400)).toBeLessThan(850);
    expect(quietMs(4000)).toBeGreaterThan(1100);
    expect(quietMs(60_000)).toBe(1250);
    const { said, run, talk } = await listen();
    talk(700); run(620, 0.003);
    expect(said).toHaveLength(1);
    run(300, 0.003);
    expect(said).toHaveLength(2);
    // Uzun gap ichidagi 1 soniyalik o'ylash pauzasi gapni kesmaydi.
    talk(5000); run(1000, 0.003); talk(1500);
    expect(said).toHaveLength(3);
    run(1400, 0.003);
    expect(said).toHaveLength(4);
  });

  it("to'satdan boshlangan bir tekis shovqin cheksiz tinglatib qo'ymaydi", async () => {
    const { said, run } = await listen();
    run(6000, 0.04);
    expect(said).toHaveLength(2);
  });

  it("ustoz gapirayotganda karnaydan qaytgan past ovoz uni bo'lmaydi, aniq gap esa bo'ladi", async () => {
    const { mic, said, run } = await listen();
    mic.guard = true;
    run(1500, 0.03);
    expect(said).toHaveLength(0);
    run(600, 0.12);
    expect(said).toHaveLength(1);
  });

  it("jimlik boshida javob oldindan so'raladi, davom etgan (past ovozda ham) gap uni bekor qiladi", async () => {
    const { mic, said, run, talk } = await listen();
    const marks: string[] = [];
    mic.onPause = () => marks.push('pauza');
    mic.onResume = () => marks.push('davom');
    talk(5000); // bo'g'inlar orasidagi qisqa jimlik pauza emas
    expect(marks).toEqual([]);
    run(450, 0.003);
    expect(marks).toEqual(['pauza']);
    run(200, 0.022); // gap oxiri past ovozda: nutq chegarasidan past, fondan baland
    expect(marks).toEqual(['pauza', 'davom']);
    run(450, 0.003);
    expect(marks).toEqual(['pauza', 'davom', 'pauza']);
    talk(600); run(1400, 0.003);
    expect(marks).toEqual(['pauza', 'davom', 'pauza', 'davom', 'pauza']);
    expect(said).toHaveLength(2);
  });
});
