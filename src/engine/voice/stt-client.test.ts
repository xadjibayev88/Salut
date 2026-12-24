import { afterEach, describe, expect, it, vi } from 'vitest';
import { CloudStt } from './stt';
import type { SttResult } from './stt-result';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

type Take = { rec: MediaRecorder; chunks: Blob[]; at: number; mime: string };
interface Internal { take: Take | null; startedAt: number; finish: (take: Take, lang: string) => Promise<void> }

/** Bir soniyalik sun'iy yozuv: mikrofon ham, tarmoq ham ishlatilmaydi. */
function spoken(internal: Internal): Take {
  const take: Take = { rec: {} as MediaRecorder, chunks: [new Blob([new Uint8Array(1600)], { type: 'audio/webm' })], at: Date.now() - 1000, mime: 'audio/webm' };
  internal.take = take;
  internal.startedAt = Date.now() - 1000;
  return take;
}

const heard = (text: string) => new Response(JSON.stringify({ text, detectedLanguage: 'uz-UZ', confidence: 0.9, alternatives: [], reviewReasons: [] }), { status: 200, headers: { 'content-type': 'application/json' } });

describe('CloudStt typed response contract (mock transport)', () => {
  it('forwards transcript metadata and review reasons from a synthetic server response', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      text: 'Je veux un café',
      detectedLanguage: 'fr-FR',
      confidence: 0.12,
      alternatives: ['Je veux un gâteau'],
      reviewReasons: ['alternatives_conflict', 'language_mismatch'],
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const stt = new CloudStt(() => null);
    const onFinal = vi.fn<(result: SttResult) => void>();
    stt.onFinal = onFinal;
    const internal = stt as unknown as Internal;
    // Synthetic bytes stay inside this mocked client test; no provider or network is used.
    const take = spoken(internal);

    await internal.finish(take, 'uz-UZ');

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(onFinal).toHaveBeenCalledWith({
      text: 'Je veux un café',
      detectedLanguage: 'fr-FR',
      confidence: 0.12,
      alternatives: ['Je veux un gâteau'],
      reviewReasons: ['alternatives_conflict', 'language_mismatch'],
    });
  });

  it('rejects a plain-text-only legacy response instead of weakening the review gate', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ text: 'Bonjour' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const stt = new CloudStt(() => null);
    const onFinal = vi.fn();
    const onError = vi.fn();
    stt.onFinal = onFinal;
    stt.onError = onError;
    const internal = stt as unknown as Internal;
    const take = spoken(internal);

    await internal.finish(take, 'fr-FR');

    expect(onFinal).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith('failed', 'STT natijasi notoʻgʻri formatda');
  });
});

describe('CloudStt: bitta uzilish suhbatni to\'xtatmaydi', () => {
  const setup = (replies: (() => Promise<Response>)[]) => {
    const fetchMock = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => replies.shift()!());
    vi.stubGlobal('fetch', fetchMock);
    const stt = new CloudStt(() => null);
    const onFinal = vi.fn<(result: SttResult) => void>(), onError = vi.fn();
    stt.onFinal = onFinal;
    stt.onError = onError;
    return { fetchMock, stt, onFinal, onError, internal: stt as unknown as Internal };
  };

  it('tarmoq uzilsa yoki server band bo\'lsa, o\'sha yozuv bir marta qayta yuboriladi', async () => {
    for (const first of [async () => { throw new TypeError('network'); }, async () => new Response('{}', { status: 503 })]) {
      const { fetchMock, onFinal, onError, internal } = setup([first, async () => heard('Salom')]);
      await internal.finish(spoken(internal), 'auto');
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0]![1]!.body).toBe(fetchMock.mock.calls[1]![1]!.body);
      expect(onFinal).toHaveBeenCalledWith(expect.objectContaining({ text: 'Salom' }));
      expect(onError).not.toHaveBeenCalled();
    }
  });

  it('ikki marta uzilsa — xato bir marta aytiladi, limit xatosi esa qaytarilmaydi', async () => {
    const down = setup([async () => { throw new TypeError('network'); }, async () => { throw new TypeError('network'); }]);
    await down.internal.finish(spoken(down.internal), 'auto');
    expect(down.fetchMock).toHaveBeenCalledTimes(2);
    expect(down.onError).toHaveBeenCalledOnce();
    expect(down.onError).toHaveBeenCalledWith('network');

    const limited = setup([async () => new Response(JSON.stringify({ code: 'rate_limited' }), { status: 429 })]);
    await limited.internal.finish(spoken(limited.internal), 'auto');
    expect(limited.fetchMock).toHaveBeenCalledOnce();
    expect(limited.onFinal).not.toHaveBeenCalled();
  });

  it('javob juda kechiksa so\'rov bekor qilinib, qayta yuboriladi', async () => {
    vi.useFakeTimers();
    let n = 0;
    const fetchMock = vi.fn((_u: RequestInfo | URL, init?: RequestInit) => ++n > 1 ? Promise.resolve(heard('Salom')) : new Promise<Response>((_r, reject) => {
      init!.signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    }));
    vi.stubGlobal('fetch', fetchMock);
    const stt = new CloudStt(() => null);
    const onFinal = vi.fn<(result: SttResult) => void>();
    stt.onFinal = onFinal;
    const internal = stt as unknown as Internal;
    const done = internal.finish(spoken(internal), 'auto');
    await vi.advanceTimersByTimeAsync(20_000);
    await done;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onFinal).toHaveBeenCalledWith(expect.objectContaining({ text: 'Salom' }));
  });
});

describe('CloudStt: gapning boshi kesilmaydi', () => {
  class FakeRecorder {
    static made: FakeRecorder[] = [];
    static isTypeSupported = () => true;
    state = 'inactive';
    mimeType = 'audio/webm';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    constructor() { FakeRecorder.made.push(this); }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.onstop?.(); }
  }

  it('tinglash paytida yozuv oldindan yoqiladi va gap shu yozuvdan olinadi; jimlik hech qayerga ketmaydi', async () => {
    vi.useFakeTimers();
    FakeRecorder.made = [];
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    const fetchMock = vi.fn(async () => heard('Salom'));
    vi.stubGlobal('fetch', fetchMock);
    const stt = new CloudStt(() => ({}) as MediaStream);
    const onFinal = vi.fn<(result: SttResult) => void>();
    stt.onFinal = onFinal;

    stt.arm();
    await vi.advanceTimersByTimeAsync(6000); // jimlik: yozuv almashib turadi
    const warm = FakeRecorder.made.filter((r) => r.state === 'recording');
    expect(warm.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();

    stt.start('auto');
    const used = (stt as unknown as Internal).take!.rec as unknown as FakeRecorder;
    expect(warm).toContain(used);
    expect(FakeRecorder.made.filter((r) => r.state === 'recording')).toEqual([used]);

    used.ondataavailable!({ data: new Blob([new Uint8Array(1600)]) });
    await vi.advanceTimersByTimeAsync(900);
    stt.stop();
    await vi.waitFor(() => expect(onFinal).toHaveBeenCalledWith(expect.objectContaining({ text: 'Salom' })));

    stt.arm();
    stt.disarm();
    expect(FakeRecorder.made.every((r) => r.state === 'inactive')).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
