import { describe, expect, it, vi } from 'vitest';
import { createLivePicker, LIVE_BUSY_MS, LIVE_MODELS, LIVE_MODELS_PAID, LIVE_TPM, liveCandidates, livePeople, liveWsUrl, pickLive, probeLive, voiceRefused } from './live-probe.ts';

type Handlers = { onopen?: () => void; onmessage?: (e: { data: unknown }) => void; onclose?: (e: { code: number; reason: string }) => void };

function fakeSocket(run: (s: Handlers & { sent: string[] }) => void) {
  const s: Handlers & { sent: string[]; send: (d: string) => void; close: () => void } = { sent: [], send: (d) => void s.sent.push(d), close: () => undefined };
  queueMicrotask(() => { s.onopen?.(); run(s); });
  return s;
}

const base = { apiKey: 'SECRET', setup: (model: string) => ({ model }), mint: vi.fn(async () => 'auth_tokens/x') };

describe('Jonli rejim sinovi', () => {
  it('setupComplete kelsa — ishlaydi', async () => {
    let s!: ReturnType<typeof fakeSocket>;
    const open = () => (s = fakeSocket((x) => x.onmessage?.({ data: '{"setupComplete":{}}' }))) as unknown as WebSocket;
    const r = await probeLive({ model: 'm', version: 'v1beta' }, { ...base, socket: open });
    expect(r.ok).toBe(true);
    expect(JSON.parse(s.sent[0])).toEqual({ setup: { model: 'm' } });
    expect(base.mint).toHaveBeenCalledWith('SECRET', 1, expect.anything(), expect.anything(), 'v1beta');
  });

  it('yopilish kodi va sababi qaytadi', async () => {
    const open = () => fakeSocket((x) => x.onclose?.({ code: 1008, reason: 'model not found' })) as unknown as WebSocket;
    const r = await probeLive({ model: 'm', version: 'v1alpha' }, { ...base, socket: open });
    expect(r).toMatchObject({ ok: false, code: 1008, reason: 'model not found' });
  });

  it('birinchi ishlagan nomzod tanlanadi, logga kalit tushmaydi', async () => {
    const logs: string[] = [];
    const picked = await pickLive(liveCandidates('a', ['b']), async (c) => ({ ...c, ok: c.model === 'b', code: 0, reason: 'x' }), (m) => logs.push(m));
    expect(picked).toEqual({ model: 'b', version: 'v1alpha' });
    expect(logs).toHaveLength(3);
    expect(logs.join()).not.toMatch(/SECRET|auth_tokens/);
    expect(await pickLive(liveCandidates('a', ['a']), async (c) => ({ ...c, ok: false, code: 1, reason: '' }), () => undefined)).toBeNull();
  });
});

describe('Jonli model tanlash', () => {
  it("kunlik 20 ta ulanishli model asosiy emas, oxirgi zaxira", () => {
    expect(LIVE_MODELS[0]).toBe('gemini-3.8-live');
    expect(LIVE_MODELS.at(-1)).toBe('gemini-live-1');
  });

  it("cheklangan model hammaga bir muddat chetlab o'tiladi, keyin qaytadi", () => {
    let t = 0;
    const p = createLivePicker('a', ['b', 'c'], () => t);
    expect(p.pick(undefined)?.model).toBe('a');
    expect(p.markBusy('a')).toBe(true);
    expect(p.pick(['a'])?.model).toBe('b');
    expect(p.pick([])?.model).toBe('b');
    t = LIVE_BUSY_MS;
    expect(p.pick([])?.model).toBe('a');
  });

  it("hammasi band bo'lsa ham ilova aytmagan model beriladi; hammasi aytilgan bo'lsa — null", () => {
    const p = createLivePicker('a', ['b'], () => 0);
    p.markBusy('a'); p.markBusy('b');
    expect(p.pick([])?.model).toBe('a');
    expect(p.pick(['a', 'b'])).toBeNull();
  });

  it("begona nom va buzuq so'rov hech narsani o'zgartirmaydi, sinov topgan versiya saqlanadi", () => {
    const p = createLivePicker('a', ['b'], () => 0);
    p.found({ model: 'b', version: 'v1beta', plain: true });
    for (const x of ['gpt; DROP', 5, null, { a: 1 }]) expect(p.markBusy(x)).toBe(false);
    expect(p.pick('b')).toEqual({ model: 'b', version: 'v1beta', plain: true });
    expect(p.pick(['b'])).toEqual({ model: 'a', version: 'v1alpha' });
  });
});

describe("Odamlarni modellarga bo'lish", () => {
  it("birinchi modelda joy to'lsa — keyingisi, hammasi to'lsa — eng bo'shi", () => {
    const on: Record<string, number> = { a: 2, b: 0, c: 0 };
    const p = createLivePicker('a', ['b', 'c'], () => 0, () => 3), people = (m: string) => on[m];
    expect(p.pick([], people)?.model).toBe('a');
    on.a = 3;
    expect(p.pick([], people)?.model).toBe('b');
    on.b = 5; on.c = 4;
    expect(p.pick([], people)?.model).toBe('a');
    p.markBusy('a');
    expect(p.pick([], people)?.model).toBe('c');
  });

  it("pullik tarifda chegirmali model birinchi", () => {
    expect(LIVE_MODELS_PAID[0]).toBe('gemini-live-1');
    expect(livePeople(LIVE_TPM.paid)('gemini-live-1')).toBe(15);
    expect(livePeople(LIVE_TPM.free)('gemini-4-live')).toBe(2);
    expect([...LIVE_MODELS_PAID].sort()).toEqual([...LIVE_MODELS].sort());
  });

  it("sinov ovozli javobni kutadi va token sonini qaytaradi", async () => {
    const open = () => fakeSocket((x) => {
      x.onmessage?.({ data: '{"setupComplete":{}}' });
      x.onmessage?.({ data: '{"serverContent":{"modelTurn":{"parts":[{"inlineData":{"data":"AA"}}]}}}' });
      x.onmessage?.({ data: '{"serverContent":{"turnComplete":true},"usageMetadata":{"promptTokenCount": 2310}}' });
    }) as unknown as WebSocket;
    expect(await probeLive({ model: 'm', version: 'v1alpha' }, { ...base, ask: 'salom', socket: open })).toMatchObject({ ok: true, tokens: 2310 });
    const quota = () => fakeSocket((x) => { x.onmessage?.({ data: '{"setupComplete":{}}' }); x.onclose?.({ code: 1011, reason: 'quota' }); }) as unknown as WebSocket;
    expect(await probeLive({ model: 'm', version: 'v1alpha' }, { ...base, ask: 'salom', socket: quota })).toMatchObject({ ok: false, code: 1011 });
  });
});

describe('voiceRefused', () => {
  it("faqat sozlama xatosida ovoz o'chiriladi, kvota va tarmoq xatosida emas", () => {
    expect(voiceRefused({ ok: false, code: 1007 })).toBe(true);
    expect(voiceRefused({ ok: false, code: 1008 })).toBe(true);
    expect(voiceRefused({ ok: false, code: 1011 })).toBe(false);
    expect(voiceRefused({ ok: false, code: 0 })).toBe(false);
    expect(voiceRefused({ ok: true, code: 1000 })).toBe(false);
  });
});

describe('Content-Security-Policy', () => {
  it('brauzerga jonli suhbat WebSocket manziliga ulanishga ruxsat beradi', async () => {
    const { readFileSync } = await import('node:fs');
    const csp = /"connect-src ([^"]*)"/.exec(readFileSync(new URL('./main.ts', import.meta.url), 'utf8'))![1].split(' ');
    for (const v of ['v1alpha', 'v1beta'] as const) expect(csp).toContain(new URL(liveWsUrl(v)).origin);
  });
});
