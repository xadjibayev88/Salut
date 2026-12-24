import { describe, expect, it, vi } from 'vitest';
import { liveCandidates, liveWsUrl, pickLive, probeLive, voiceRefused } from './live-probe.ts';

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
    const picked = await pickLive(liveCandidates('a', 'b'), async (c) => ({ ...c, ok: c.model === 'b', code: 0, reason: 'x' }), (m) => logs.push(m));
    expect(picked).toEqual({ model: 'b', version: 'v1alpha' });
    expect(logs).toHaveLength(3);
    expect(logs.join()).not.toMatch(/SECRET|auth_tokens/);
    expect(await pickLive(liveCandidates('a', 'a'), async (c) => ({ ...c, ok: false, code: 1, reason: '' }), () => undefined)).toBeNull();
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
