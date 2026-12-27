import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VoiceCall, type CallOptions } from './call';
import type { Clip } from './stt';

const CLIP: Clip = { audio: 'b3Zveg==', mime: 'audio/webm', hint: 'auto' };
const line = (v: unknown) => new TextEncoder().encode(`data: ${JSON.stringify(v)}\n\n`);
const OK = [{ heard: 'Salom Vivi' }, { cue: { state: 'speaking', face: 'happy' } }, { t: 'Salom, Ali! ' }, { t: 'Bugun nima qilamiz? ' }, { done: true }];

/** Serverdan qo'lda boshqariladigan oqim. */
function stream() {
  let c!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (x) => { c = x; } });
  return { res: new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }), send: (...v: unknown[]) => v.forEach((x) => c.enqueue(line(x))), close: () => c.close() };
}
const whole = (events: unknown[]) => { const s = stream(); s.send(...events); s.close(); return s.res; };

interface Inner {
  stt: Record<string, ReturnType<typeof vi.fn>> & { onClip?: (c: Clip) => void };
  tts: { push: (s: string) => void; end: () => void; reset: () => void; stop: () => void; onSentence?: (s: string) => void; onDrain?: () => void };
  mic: { onPause?: () => void; onResume?: () => void; resetVad: () => void };
  startedAt: number; askEarly: () => Promise<void>; dropEarly: () => void; endUserTurn: () => void; beginUserTurn: () => void; reply: (s: unknown) => Promise<void>;
}
function talkCall(route: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (u: RequestInfo | URL, i?: RequestInit) => {
    const r = await route(String(u), i ?? {});
    return r;
  });
  vi.stubGlobal('fetch', fetchMock);
  const call = new VoiceCall({
    character: 'classic', role: 'free', customRole: '', lang: 'uz', voiceId: '', inputMode: 'handsfree', stt: 'cloud', micLang: 'uz-UZ', rate: 1, name: 'Ali', context: () => ({}),
    config: { ai: true, stt: true, talk: true, tts: 'browser', audioTags: false, voices: [], sessionMinutes: 10, cooldownMinutes: 0 },
  } as CallOptions);
  const i = call as unknown as Inner;
  i.startedAt = Date.now();
  // Haqiqiy setupStt: `onClip` qanday ulanishi ham tekshiriladi.
  vi.stubGlobal('MediaRecorder', class { static isTypeSupported = () => true; });
  (call as unknown as { setupStt: (p: string) => void }).setupStt('cloud');
  const real = i.stt as unknown as { transcribe: (c: Clip) => Promise<void> };
  const transcribe = vi.fn(real.transcribe.bind(real));
  Object.assign(i.stt, { peek: vi.fn(async () => CLIP), start: vi.fn(), stop: vi.fn(() => i.stt.onClip?.(CLIP)), abort: vi.fn(), arm: vi.fn(), disarm: vi.fn(), transcribe });
  const said: string[] = [];
  vi.spyOn(i.tts, 'push').mockImplementation((s) => { said.push(s); i.tts.onSentence?.(s); });
  vi.spyOn(i.tts, 'end').mockImplementation(() => undefined);
  vi.spyOn(i.tts, 'reset').mockImplementation(() => undefined);
  vi.spyOn(i.tts, 'stop').mockImplementation(() => undefined);
  const asked = (path: string) => fetchMock.mock.calls.filter((c) => String(c[0]).endsWith(path));
  const speak = () => { call.snap = { ...call.snap, phase: 'ready' }; i.beginUserTurn(); };
  return { call, i, said, asked, transcribe, speak };
}
const roles = (c: VoiceCall) => c.snap.turns.map((t) => `${t.role}: ${t.text}`);

beforeEach(() => { vi.stubGlobal('window', globalThis); vi.stubGlobal('cancelAnimationFrame', vi.fn()); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('ovozli savol: bitta so\'rov, oqim bilan javob', () => {
  it("birinchi gap kelishi bilan aytiladi, javob tugashi kutilmaydi", async () => {
    const s = stream();
    const { call, i, said, asked, speak } = talkCall(() => s.res);
    speak(); i.endUserTurn();
    s.send(OK[0], OK[1], OK[2]);
    await vi.waitFor(() => expect(said).toEqual(['Salom, Ali!']));
    expect(roles(call)).toEqual(['user: Salom Vivi']);
    expect(call.snap.cue.face).toBe('happy');
    s.send(OK[3], OK[4]); s.close();
    await vi.waitFor(() => expect(roles(call)).toEqual(['user: Salom Vivi', 'tutor: Salom, Ali! Bugun nima qilamiz?']));
    expect(said).toEqual(['Salom, Ali!', 'Bugun nima qilamiz?']);
    expect(asked('/api/talk')).toHaveLength(1);
    expect(asked('/api/stt')).toHaveLength(0);
    expect(asked('/api/tutor')).toHaveLength(0);
    expect(JSON.parse(String(asked('/api/talk')[0][1]?.body))).toMatchObject({ audio: CLIP.audio, mime: 'audio/webm', mode: 'voice', scenario: 'free' });
    call.dispose();
  });

  it("jimlikda oldindan so'raladi va gap tugagach o'sha javob ishlatiladi — ikkinchi so'rov yo'q", async () => {
    const { call, i, said, asked, speak } = talkCall(() => whole(OK));
    speak(); await i.askEarly();
    await vi.waitFor(() => expect(asked('/api/talk')).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 10));
    expect(said).toEqual([]); // o'quvchi hali gapirishi mumkin
    expect(call.snap.turns).toEqual([]);
    i.endUserTurn();
    await vi.waitFor(() => expect(said).toHaveLength(2));
    expect(asked('/api/talk')).toHaveLength(1);
    expect(i.stt.stop).not.toHaveBeenCalled();
    call.dispose();
  });

  it("o'quvchi gapida davom etsa, oldingi so'rov bekor bo'ladi va butun gap yuboriladi", async () => {
    const signals: AbortSignal[] = [];
    const { call, i, said, asked, speak } = talkCall((_u, init) => { signals.push(init.signal!); return signals.length === 1 ? stream().res : whole(OK); });
    speak(); await i.askEarly(); i.dropEarly();
    expect(signals[0].aborted).toBe(true);
    i.endUserTurn();
    await vi.waitFor(() => expect(said).toHaveLength(2));
    expect(i.stt.stop).toHaveBeenCalledOnce();
    expect(asked('/api/talk')).toHaveLength(2);
    expect(roles(call)).toHaveLength(2);
    call.dispose();
  });

  it("bitta gapda ko'pi bilan ikki marta oldindan so'raydi", async () => {
    const { call, i, asked, speak } = talkCall(() => stream().res);
    speak();
    for (let n = 0; n < 5; n++) { await i.askEarly(); i.dropEarly(); }
    expect(asked('/api/talk')).toHaveLength(2);
    speak(); await i.askEarly();
    expect(asked('/api/talk')).toHaveLength(3); // yangi gapda hisob yangidan
    call.dispose();
  });

  it("shovqin bo'lsa matnga hech narsa yozilmaydi va tinglashga qaytadi", async () => {
    const { call, i, said, speak } = talkCall(() => whole([{ heard: '' }, { done: true }]));
    speak(); i.endUserTurn();
    await vi.waitFor(() => expect(call.snap.phase).toBe('ready'));
    expect(call.snap).toMatchObject({ turns: [], notice: 'nudgeSilence' });
    expect(said).toEqual([]);
    call.dispose();
  });

  it("yangi yo'l ishlamasa savol yo'qolmaydi: o'sha yozuv eski yo'l bilan ketadi, ikki xatodan keyin faqat eski yo'l", async () => {
    const { call, i, said, asked, transcribe, speak } = talkCall((u) => u.endsWith('/api/talk') ? new Response(JSON.stringify({ code: 'ai_upstream_error' }), { status: 503 })
      : u.endsWith('/api/stt') ? new Response(JSON.stringify({ text: 'Salom Vivi', detectedLanguage: 'uz-UZ', confidence: 0.9, alternatives: [], reviewReasons: [] }), { status: 200 })
        : whole(OK.slice(1)));
    for (let n = 1; n <= 2; n++) {
      speak(); i.endUserTurn();
      await vi.waitFor(() => expect(roles(call)).toHaveLength(2 * n));
    }
    expect(roles(call).slice(0, 2)).toEqual(['user: Salom Vivi', 'tutor: Salom, Ali! Bugun nima qilamiz?']);
    expect(transcribe).toHaveBeenCalledWith(CLIP);
    expect(said).toHaveLength(4);
    expect(i.stt.onClip).toBeUndefined();
    expect(asked('/api/talk')).toHaveLength(2);
    call.dispose();
  });

  it("eshitilgandan keyin uzilsa, savol qayta aytilmaydi: matni bilan javob olinadi", async () => {
    const { call, i, asked, speak } = talkCall((u) => u.endsWith('/api/talk') ? whole([OK[0], { error: 'ai_upstream_error', message: 'x' }]) : whole(OK.slice(1)));
    speak(); i.endUserTurn();
    await vi.waitFor(() => expect(roles(call)).toEqual(['user: Salom Vivi', 'tutor: Salom, Ali! Bugun nima qilamiz?']));
    expect(asked('/api/stt')).toHaveLength(0);
    expect(JSON.parse(String(asked('/api/tutor')[0][1]?.body))).toMatchObject({ message: 'Salom Vivi', history: [] });
    call.dispose();
  });

  it("aytila boshlagan javob uzilsa ham, tomchi bosilsa ham matnda bir marta qoladi", async () => {
    const cut = talkCall(() => whole([OK[0], OK[1], OK[2], { error: 'ai_upstream_error', message: 'x' }]));
    cut.speak(); cut.i.endUserTurn();
    await vi.waitFor(() => expect(roles(cut.call)).toEqual(['user: Salom Vivi', 'tutor: Salom, Ali!']));
    expect(cut.asked('/api/tutor')).toHaveLength(0);
    cut.call.dispose();
    const s = stream();
    const tap = talkCall(() => s.res);
    tap.speak(); tap.i.endUserTurn();
    s.send(OK[0], OK[1], OK[2]);
    await vi.waitFor(() => expect(tap.said).toHaveLength(1));
    tap.call.hush();
    expect(roles(tap.call)).toEqual(['user: Salom Vivi', 'tutor: Salom, Ali!']);
    expect(tap.call.snap.phase).toBe('ready');
    tap.call.dispose();
    const end = talkCall(() => whole(OK));
    end.speak(); end.i.endUserTurn();
    await vi.waitFor(() => expect(roles(end.call)).toHaveLength(2));
    end.call.hush();
    expect(roles(end.call)).toHaveLength(2);
    end.call.dispose();
  });

  it("limit tugasa eski yo'l ham urinilmaydi", async () => {
    const { call, i, asked, speak } = talkCall(() => new Response(JSON.stringify({ code: 'ai_quota_exhausted', message: 'Limit tugadi' }), { status: 429 }));
    speak(); i.endUserTurn();
    await vi.waitFor(() => expect(call.snap.phase).toBe('ready'));
    expect(call.snap).toMatchObject({ notice: 'rateLimited', noticeText: 'Limit tugadi' });
    expect(asked('/api/stt')).toHaveLength(0);
    call.dispose();
  });
});
