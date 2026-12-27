import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import type { AiSubject } from './ai-consent.ts';
import { createAiRouteOperations } from './ai-route-operations.ts';
import { createAiRoutes, type AiRouteDependencies } from './ai-routes.ts';
import { createGeminiApiProvider } from './gemini-api-provider.ts';
import { createProviderCall } from './ai-runtime.ts';
import { withClaudeText } from './claude-text-provider.ts';

const ROUTE = 'POST /api/talk';
const AUDIO = Buffer.from('ovoz-yozuvi').toString('base64');
const ASK = { scenario: 'free', audio: AUDIO, mime: 'audio/webm', hint: 'auto', history: [{ role: 'tutor', text: 'Salom!' }, { role: 'user', text: 'Salom' }, { role: 'tutor', text: 'Yaxshimisiz?' }], context: { name: 'Ali' }, character: 'classic', lang: 'uz' };
const REPLY = JSON.stringify({ heard: 'Yaxshi, rahmat', cue: { state: 'speaking', face: 'happy' }, text: 'Zo\'r! Davom etamiz.' });

const sse = (text: string) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\r\n\r\n`;
/** Google oqimi: matn bo'laklab keladi, `gap` — bo'laklar orasidagi kutish. */
function google(raw: string, { size = 9, gap = 0, first = 0, die = false } = {}) {
  return (init?: RequestInit) => new Response(new ReadableStream<Uint8Array>({
    async start(c) {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      init?.signal?.addEventListener('abort', () => { try { c.error(new Error('aborted')); } catch { /* yopilgan */ } });
      try {
        if (first) await wait(first);
        for (let i = 0; i < raw.length; i += size) { if (gap) await wait(gap); c.enqueue(new TextEncoder().encode(sse(raw.slice(i, i + size)))); }
        if (die) await wait(20);
        if (die) c.error(new Error('uzildi')); else { c.enqueue(new TextEncoder().encode('data: {"candidates":[{"finishReason":"STOP"}]}\r\n\r\n')); c.close(); }
      } catch { /* bekor qilingan */ }
    },
  }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
}
type Answer = (init?: RequestInit) => Response;
function provider(answers: Answer[], over = {}) {
  const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => (answers.shift() ?? (() => new Response('{}', { status: 500 })))(init));
  const p = createGeminiApiProvider({ apiKey: 'AIzaSyTEST_key_0123456789abcdef', textModels: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'], ttsModels: [], voice: 'Leda', retryDelayMs: 0, ...over }, fetchImpl as unknown as typeof fetch);
  return { p, fetchImpl };
}

const operations = createAiRouteOperations({ geminiAudioHints: true });
async function ask(answers: Answer[], over: { body?: unknown; hasConsent?: AiRouteDependencies['hasConsent']; provider?: object } = {}) {
  const { p, fetchImpl } = provider(answers, over.provider);
  const settle = vi.fn(() => ({ ok: true as const, replayed: false, overrun: false }));
  const reserve = vi.fn((_s: AiSubject, usage: never) => ({ ok: true as const, replayed: false, reservation: { requestId: 'r', subjectId: 'u', day: 'd', reservedUsage: usage } }));
  const out = { status: 0, type: '', frames: [] as string[] };
  let closed: () => void = () => {};
  const res = {
    writableEnded: false,
    writeHead(status: number, headers: Record<string, string>) { out.status = status; out.type = headers['content-type'] ?? ''; },
    write(chunk: string) { out.frames.push(chunk); return true; },
    end(this: { writableEnded: boolean }) { this.writableEnded = true; },
    on: (_e: string, f: () => void) => { closed = f; },
    removeListener: () => {},
  };
  const routes = createAiRoutes({
    policyVersion: 'v', subject: () => ({ kind: 'account', userId: 'u' }), hasConsent: over.hasConsent ?? (() => true), configReady: () => true, killSwitchActive: () => false,
    readBody: async () => over.body ?? ASK, respond: (r, status, body) => { out.status = status; out.frames.push(JSON.stringify(body)); r.end(); },
    quota: { reserveAiUsage: reserve as never, settleAiUsage: settle, abortAiUsage: settle }, requestId: () => 'r', operations,
    providerCall: (route, _name, payload, signal, onText) => createProviderCall(p)(route, 'google-gemini-api', payload, signal, onText),
  });
  const done = Promise.resolve(routes[ROUTE]({ headers: {} } as IncomingMessage, res as unknown as ServerResponse));
  return { out, done, fetchImpl, settle, reserve, close: () => closed(), events: () => out.frames.map((f) => JSON.parse(f.replace(/^data: /, '')) as Record<string, unknown>) };
}

describe('ovozli savolga bitta so\'rovda javob', () => {
  it("Google'ga bitta so'rov: ovoz oxirgi xabarda, javob oqim bilan qaytadi", async () => {
    const t = await ask([google(REPLY)]);
    await t.done;
    expect(t.fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = t.fetchImpl.mock.calls[0];
    expect(url).toContain('gemini-3.5-flash-lite:streamGenerateContent?alt=sse');
    const body = JSON.parse(String(init?.body));
    expect(body.contents.at(-1)).toMatchObject({ role: 'user', parts: [{ inlineData: { mimeType: 'audio/webm', data: AUDIO } }, { text: expect.any(String) }] });
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(['user', 'model', 'user']);
    expect(body.systemInstruction.parts[0].text).toContain('"heard" qoidalari');
    expect(body.generationConfig.responseSchema.propertyOrdering).toEqual(['heard', 'cue', 'text']);
    expect(t.out).toMatchObject({ status: 200, type: 'text/event-stream; charset=utf-8' });
    expect(t.events()).toEqual([{ heard: 'Yaxshi, rahmat' }, { cue: expect.objectContaining({ face: 'happy' }) }, { t: 'Zo\'r! ' }, { t: 'Davom etamiz. ' }, { done: true }]);
    expect(t.settle).toHaveBeenCalledOnce();
  });

  it("birinchi gap javob tugashidan oldin yetib boradi", async () => {
    const t = await ask([google(REPLY, { size: 12, gap: 15 })]);
    await vi.waitFor(() => expect(t.events().some((e) => e.t)).toBe(true), { interval: 3 });
    expect(t.events().some((e) => e.done)).toBe(false);
    await t.done;
    expect(t.events().at(-1)).toEqual({ done: true });
  });

  it("sekin model yonida keyingisi boshlanadi, ikki javob aralashmaydi", async () => {
    const t = await ask([google(REPLY.replace('Zo', 'SEKIN'), { first: 120 }), google(REPLY)], { provider: { hedgeMs: 15 } });
    await t.done;
    expect(t.fetchImpl).toHaveBeenCalledTimes(2);
    expect(String(t.fetchImpl.mock.calls[1][0])).toContain('gemini-3.6-flash');
    expect(t.out.frames.join('')).not.toContain('SEKIN');
    expect(t.events().filter((e) => 'heard' in e)).toHaveLength(1);
  });

  it("band model darhol almashadi; hammasi ishlamasa oddiy xato", async () => {
    const busy: Answer = () => new Response('{}', { status: 429 });
    const t = await ask([busy, google(REPLY)]);
    await t.done;
    expect(t.events().at(-1)).toEqual({ done: true });
    const none = await ask([busy, busy]);
    await none.done;
    expect(none.out.status).toBe(503);
    expect(none.events()).toEqual([expect.objectContaining({ code: 'ai_upstream_error' })]);
  });

  it("Google «bandman» desa kutib o'tirmay qayta so'raladi, jim qolgan so'rov yonida yangisi boshlanadi", async () => {
    const over: Answer = () => new Response('{}', { status: 503 });
    const t = await ask([over, google(REPLY)]);
    await t.done;
    expect(t.fetchImpl.mock.calls.map((c) => /models\/([^:]+)/.exec(String(c[0]))![1])).toEqual(['gemini-3.5-flash-lite', 'gemini-3.6-flash']);
    const silent = await ask([google(REPLY, { first: 3_000 }), google(REPLY, { first: 3_000 }), google(REPLY)], { provider: { hedgeMs: 15 } });
    await silent.done;
    expect(silent.fetchImpl).toHaveBeenCalledTimes(3);
    expect(silent.events().at(-1)).toEqual({ done: true });
    expect(silent.events().filter((e) => 'heard' in e)).toHaveLength(1);
  });

  it("oxirgi marta tez javob bergan model keyingi savolda birinchi so'raladi", async () => {
    const over: Answer = () => new Response('{}', { status: 503 });
    const { p, fetchImpl } = provider([over, google(REPLY), google(REPLY)], { talkModels: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'] });
    const call = { prompt: { contents: [{ role: 'user' as const, parts: [{ text: 'x' }] }] }, audio: new Uint8Array([1]), mimeType: 'audio/webm' };
    await p.talk!(call, () => {});
    await p.talk!(call, () => {});
    expect(fetchImpl.mock.calls.map((c) => /models\/([^:]+)/.exec(String(c[0]))![1])).toEqual(['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite']);
  });

  it("javob yarmida uzilsa, xato oqim ichida aytiladi va boshqa model boshidan boshlamaydi", async () => {
    const t = await ask([google(REPLY.slice(0, -8), { die: true }), google(REPLY)]);
    await t.done;
    expect(t.fetchImpl).toHaveBeenCalledTimes(1);
    expect(t.events().at(-1)).toMatchObject({ error: 'ai_upstream_error' });
  });

  it("o'quvchi gapida davom etib so'rovni bekor qilsa, Google'dagi ish ham to'xtaydi", async () => {
    const t = await ask([google(REPLY, { first: 5_000 })]);
    await vi.waitFor(() => expect(t.fetchImpl).toHaveBeenCalled());
    t.close();
    await t.done;
    expect(t.fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(t.out.frames).toHaveLength(0);
  });

  it("ovoz va suhbat uchun ikkala rozilik ham kerak; buzuq yozuv qabul qilinmaydi", async () => {
    const seen: unknown[] = [];
    const t = await ask([google(REPLY)], { hasConsent: (_s, r) => { seen.push(r.scope, ...(r.also ?? []).map((g) => g.scope)); return false; } });
    await t.done;
    expect(seen).toEqual(['microphone_stt', 'text_tutor']);
    expect(t.out.status).toBe(403);
    for (const body of [{ ...ASK, audio: '' }, { ...ASK, mime: 'text/html' }, { ...ASK, scenario: 'x' }]) {
      const bad = await ask([google(REPLY)], { body });
      await bad.done;
      expect(bad.out.status).toBe(400);
      expect(bad.fetchImpl).not.toHaveBeenCalled();
    }
  });

  it("Claude yoqilgan bo'lsa ham ovozli yo'l saqlanadi", () => {
    const { p } = provider([]);
    expect(withClaudeText(p, { apiKey: 'k', baseUrl: 'https://x', models: ['m'], attemptMs: 1, budgetMs: 1 }, fetch).talk).toBeTypeOf('function');
  });
});
