import { describe, expect, it, vi } from 'vitest';
import { createGeminiApiProvider, GEMINI_API_BASE } from './gemini-api-provider.ts';
import { loadAiRuntimeConfig } from './ai-config.ts';
import { aiProviderMode, policyVersionFor, routeRequirementsFor } from './ai-consent.ts';
import { geminiApiProviderConfigFromEnv } from './ai-runtime.ts';
import { createAiKeyAlerter } from './ai-alerts.ts';

const KEY = 'AIzaSyTEST_key_0123456789abcdef';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const textReply = (value: unknown) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });

function provider(responses: Response[], overrides = {}) {
  const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => responses.shift() ?? json({}, 500));
  const p = createGeminiApiProvider({
    apiKey: KEY,
    textModels: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
    ttsModels: ['gemini-3.8-flash-lite-tts'],
    voice: 'Leda',
    retryDelayMs: 0,
    ...overrides,
  }, fetchImpl as unknown as typeof fetch);
  return { p, fetchImpl };
}

describe('Gemini API (free) provider', () => {
  it('sends the key only in the x-goog-api-key header and parses JSON replies', async () => {
    const { p, fetchImpl } = provider([textReply({ text: 'Bonjour !', cue: { state: 'speaking', face: 'happy' } })]);
    await expect(p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'Salom' }] }] })).resolves.toMatchObject({ text: 'Bonjour !' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${GEMINI_API_BASE}/gemini-3.5-flash-lite:generateContent`);
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY);
  });

  it('retries an overloaded primary once, then uses the fallback; never retries a processed error', async () => {
    const x = { contents: [{ role: 'user' as const, parts: [{ text: 'x' }] }] };
    const busy = provider([json({}, 503), textReply({ uz: 'salom' })]);
    await expect(busy.p.generateJson(x)).resolves.toEqual({ uz: 'salom' });
    expect(busy.fetchImpl.mock.calls.map((c) => String(c[0]).includes('gemini-3.5-flash-lite'))).toEqual([true, true]);

    const twice = provider([json({}, 503), json({}, 503), textReply({ uz: 'salom' })]);
    await expect(twice.p.generateJson(x)).resolves.toEqual({ uz: 'salom' });
    expect(String(twice.fetchImpl.mock.calls[2][0])).toContain('gemini-3.1-flash-lite');

    const limited = provider([json({}, 429), textReply({ uz: 'salom' })]);
    await expect(limited.p.generateJson(x)).resolves.toEqual({ uz: 'salom' });
    expect(String(limited.fetchImpl.mock.calls[1][0])).toContain('gemini-3.1-flash-lite'); // no pointless repeat after 429

    const bad = provider([json({}, 400), textReply({ uz: 'salom' })]);
    await expect(bad.p.generateJson(x)).rejects.toMatchObject({ code: 'upstream_error' });
    expect(bad.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('gives each attempt its own time limit so a hung call falls through to the next step', async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      if (fetchImpl.mock.calls.length === 1) {
        return await new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
      }
      return textReply({ uz: 'salom' });
    });
    const p = createGeminiApiProvider({ apiKey: KEY, textModels: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'], ttsModels: [], voice: 'Leda', retryDelayMs: 0, textAttemptMs: 60 }, fetchImpl as unknown as typeof fetch);
    await expect(p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).resolves.toEqual({ uz: 'salom' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('starts the next model beside a silent one and drops the loser', async () => {
    const aborted: string[] = [];
    const fetchImpl = vi.fn((url: string, init?: RequestInit) => {
      if (!url.includes('gemini-3.5-flash-lite')) return Promise.resolve(textReply({ uz: 'zaxira' }));
      return new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => { aborted.push(url); reject(new Error('aborted')); }));
    });
    const p = createGeminiApiProvider({ apiKey: KEY, textModels: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'], ttsModels: [], voice: 'Leda', hedgeMs: 20, textAttemptMs: 5_000 }, fetchImpl as unknown as typeof fetch);
    const t0 = Date.now();
    await expect(p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).resolves.toEqual({ uz: 'zaxira' });
    expect(Date.now() - t0).toBeLessThan(1_000);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(aborted).toHaveLength(1);
  });

  it('does not double a fast answer, and lets another model finish a cut one', async () => {
    const fast = provider([textReply({ uz: 'tez' })], { hedgeMs: 20 });
    await expect(fast.p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).resolves.toEqual({ uz: 'tez' });
    expect(fast.fetchImpl).toHaveBeenCalledTimes(1);
    const cut = provider([json({ candidates: [{ content: { parts: [{ text: '{"uz":"yar' }] } }] }), textReply({ uz: 'butun' })]);
    await expect(cut.p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).resolves.toEqual({ uz: 'butun' });
    const broken = provider([json({ candidates: [] }), json({ candidates: [] })]);
    await expect(broken.p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('rests a model whose limit is used up instead of asking it again for every question', async () => {
    const x = { contents: [{ role: 'user' as const, parts: [{ text: 'x' }] }] };
    const asked = (f: { mock: { calls: unknown[][] } }) => f.mock.calls.map((c) => /models\/([^:]+)/.exec(String(c[0]))![1]);
    // Zaxira limiti tugagan: keyingi savollarda vaqt faqat asosiy modelga ketadi.
    const spare = provider([json({}, 503), json({}, 503), json({}, 429), textReply({ uz: 'bir' }), json({}, 503), json({}, 503), textReply({ uz: 'ikki' })]);
    await expect(spare.p.generateJson(x)).resolves.toEqual({ uz: 'bir' });
    await expect(spare.p.generateJson(x)).resolves.toEqual({ uz: 'ikki' });
    const LITE = 'gemini-3.5-flash-lite', OTHER = 'gemini-3.1-flash-lite';
    expect(asked(spare.fetchImpl)).toEqual([LITE, LITE, OTHER, LITE, LITE, LITE, LITE]);
    // Asosiysi tugagan bo'lsa — savol to'g'ridan-to'g'ri zaxiradan boshlanadi.
    const main = provider([json({}, 429), textReply({ uz: 'bir' }), textReply({ uz: 'ikki' })]);
    await main.p.generateJson(x);
    await main.p.generateJson(x);
    expect(asked(main.fetchImpl)).toEqual([LITE, OTHER, OTHER]);
  });

  it('asks a silent model once more beside itself when no spare is left', async () => {
    let n = 0;
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) => ++n === 1
      ? new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
      : Promise.resolve(textReply({ uz: 'ikkinchi' })));
    const p = createGeminiApiProvider({ apiKey: KEY, textModels: ['gemini-3.5-flash-lite'], ttsModels: [], voice: 'Leda', hedgeMs: 15, textAttemptMs: 5_000 }, fetchImpl as unknown as typeof fetch);
    await expect(p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).resolves.toEqual({ uz: 'ikkinchi' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('refuses to call Google without a usable key', async () => {
    const { p, fetchImpl } = provider([], { apiKey: '' });
    await expect(p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).rejects.toMatchObject({ code: 'auth_unavailable' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('transcribes browser audio with Gemini and tags mixed Uzbek/French for learner review', async () => {
    const { p, fetchImpl } = provider([textReply({ text: "Salom, je m'appelle Ali", language: 'mixed' })]);
    const result = await p.transcribe({ audio: new Uint8Array([1, 2, 3]), languageCode: 'uz-UZ', mimeType: 'audio/webm', autoLanguage: true });
    expect(result.segments[0].alternatives[0].transcript).toBe("Salom, je m'appelle Ali");
    expect(result.segments.map((s) => s.languageCode)).toEqual(['uz-UZ', 'fr-FR']);
    const body = JSON.parse(String((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.contents[0].parts[0].inlineData.mimeType).toBe('audio/webm');
  });

  it('wraps Gemini TTS PCM into WAV with the Uzbek delivery style', async () => {
    const pcm = Buffer.alloc(2400 * 2, 3);
    const { p, fetchImpl } = provider([
      json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] } }] }),
    ], { style: 'Speak warm Uzbek:' });
    const out = await p.synthesize({ text: 'Salom!' });
    expect(Buffer.from(out.audio).toString('ascii', 0, 4)).toBe('RIFF');
    const body = JSON.parse(String((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.contents[0].parts[0].text).toBe('Speak warm Uzbek:\n\nSalom!');
    expect(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe('Leda');
    expect(String(fetchImpl.mock.calls[0][0])).toContain('gemini-3.8-flash-lite-tts');
  });
});

describe('key problem alerts', () => {
  it('reports a daily quota only when every model refused on quota', async () => {
    const onKeyProblem = vi.fn();
    const quota = () => json({ error: { status: 'RESOURCE_EXHAUSTED', details: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] } }, 429);
    const a = provider([quota(), quota()], { onKeyProblem });
    await expect(a.p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).rejects.toMatchObject({ code: 'upstream_error' });
    expect(onKeyProblem).toHaveBeenCalledWith({ kind: 'quota', model: 'gemini-3.5-flash-lite', daily: true });
    onKeyProblem.mockClear();
    const b = provider([quota(), json({}, 503)], { onKeyProblem });
    await expect(b.p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).rejects.toThrow();
    expect(onKeyProblem).not.toHaveBeenCalled();
  });

  it('sends the persona voice and keeps the tone out of the spoken text', async () => {
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(60)]).toString('base64');
    const ok = () => json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: wav } }] } }] });
    const { p, fetchImpl } = provider([ok()]);
    await p.synthesize({ text: 'Salom!', voice: 'Charon', style: 'low and serious' });
    const body = JSON.parse(String((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.contents[0].parts[0]).toEqual({ text: 'Salom!', speechMetadata: { style: 'low and serious' } });
    expect(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe('Charon');

    // Model maydonni tanimasa — ohangsiz qayta so'raladi va keyingi gaplarda umuman yuborilmaydi.
    const b = provider([json({ error: { message: 'Unknown name' } }, 400), ok(), ok()]);
    await b.p.synthesize({ text: 'Bir', style: 'soft' });
    await b.p.synthesize({ text: 'Ikki', style: 'soft' });
    const sent = b.fetchImpl.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)).contents[0].parts[0]);
    expect(sent).toEqual([{ text: 'Bir', speechMetadata: { style: 'soft' } }, { text: 'Bir' }, { text: 'Ikki' }]);
  });

  it('reports a rejected key', async () => {
    const onKeyProblem = vi.fn();
    const { p } = provider([json({ error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }, 400)], { onKeyProblem });
    await expect(p.generateJson({ contents: [{ role: 'user', parts: [{ text: 'x' }] }] })).rejects.toMatchObject({ code: 'auth_unavailable' });
    expect(onKeyProblem).toHaveBeenCalledWith({ kind: 'invalid_key', model: 'gemini-3.5-flash-lite' });
  });

  it('sends one Telegram alert per problem kind per window', () => {
    let now = 0;
    const send = vi.fn();
    const alert = createAiKeyAlerter(send, () => now);
    expect(alert({ kind: 'quota', model: 'm', daily: true })).toBe(true);
    expect(alert({ kind: 'quota', model: 'm', daily: true })).toBe(false);
    expect(alert({ kind: 'invalid_key', model: 'm' })).toBe(true);
    now = 3 * 60 * 60 * 1000 + 1;
    expect(alert({ kind: 'quota', model: 'm' })).toBe(true);
    expect(send).toHaveBeenCalledTimes(3);
    expect(String(send.mock.calls[0][0])).toContain('kunlik');
    expect(String(send.mock.calls[0][0])).toContain('GEMINI_API_KEY');
    expect(String(send.mock.calls[0][0])).not.toMatch(/AIza|AQ\./);
  });
});

describe('free mode configuration and consent', () => {
  const quotas = Object.fromEntries([
    'REQUESTS', 'TOKENS', 'STT_AUDIO_SECONDS', 'TTS_CHARACTERS', 'TTS_AUDIO_SECONDS',
    'SUBJECT_REQUESTS', 'SUBJECT_TOKENS', 'SUBJECT_STT_AUDIO_SECONDS', 'SUBJECT_TTS_CHARACTERS', 'SUBJECT_TTS_AUDIO_SECONDS',
  ].map((k) => [`VIVI_AI_MAX_${k}_PER_DAY`, '100']));
  const freeEnv = {
    ...quotas,
    VIVI_AI_MAX_SPEND_USD_PER_DAY: '0.01',
    VIVI_AI_ENABLED: 'true',
    VIVI_AI_PROVIDER: 'google-gemini-api',
    VIVI_AI_MODEL: 'gemini-3.5-flash-lite',
    VIVI_AI_KILL_SWITCH: 'off',
    GEMINI_API_KEY: KEY,
  };

  it('enables with only an API key — no Cloud project, region, ADC or billing', () => {
    expect(loadAiRuntimeConfig(freeEnv).providerEnabled).toBe(true);
    expect(loadAiRuntimeConfig({ ...freeEnv, GEMINI_API_KEY: '' }).providerEnabled).toBe(false);
    expect(loadAiRuntimeConfig({ ...freeEnv, GEMINI_API_KEY: 'AQ.Ab8_new-format.example_key_value' }).providerEnabled).toBe(true);
    expect(loadAiRuntimeConfig({ ...freeEnv, VIVI_AI_MODEL: 'gemini-9-ultra' }).providerEnabled).toBe(false);
    expect(loadAiRuntimeConfig({ ...freeEnv, VIVI_AI_KILL_SWITCH: 'on' }).providerEnabled).toBe(false);
  });

  it('uses its own provider identity and policy version so Cloud consent never covers it', () => {
    expect(aiProviderMode(freeEnv)).toBe('gemini-api');
    expect(aiProviderMode({})).toBe('vertex');
    expect(policyVersionFor('gemini-api')).not.toBe(policyVersionFor('vertex'));
    const free = routeRequirementsFor('gemini-api');
    expect(Object.values(free).every((r) => r.provider === 'google-gemini-api')).toBe(true);
    expect(routeRequirementsFor('vertex')['POST /api/stt'].provider).toBe('google-cloud-speech-to-text');
  });

  it('defaults to flash TTS (lite as backup), Leda voice, and a refusal-only fallback text model', () => {
    const config = geminiApiProviderConfigFromEnv({ GEMINI_API_KEY: KEY });
    expect(config.textModels).toEqual(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash']);
    expect(geminiApiProviderConfigFromEnv({ GEMINI_API_KEY: KEY, GEMINI_FALLBACK_MODEL: 'gemini-3.6-flash' }).textModels).toEqual(['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite']);
    expect(config.ttsModels).toEqual(['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']);
    expect(config.voice).toBe('Leda');
  });
});
