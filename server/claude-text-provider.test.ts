import { describe, expect, it, vi } from 'vitest';
import type { AiProvider } from './ai-provider.ts';
import { CLAUDE_REJECTED_PAUSE_MS, CLAUDE_VOICE_BUDGET_MS, chatBody, claudeTextConfigFromEnv, withClaudeText } from './claude-text-provider.ts';

const prompt = {
  systemInstruction: 'Sen ustozsan.',
  contents: [{ role: 'user' as const, parts: [{ text: 'Salom' }] }, { role: 'model' as const, parts: [{ text: '{"text":"Salom!"}' }] }, { role: 'user' as const, parts: [{ text: 'Qalaysan?' }] }],
  generationConfig: { temperature: 0.75, maxOutputTokens: 700, responseSchema: { type: 'object' } },
};

function base(): AiProvider & { calls: number } {
  const b = {
    calls: 0,
    name: 'google-gemini-api' as const,
    serviceNames: ['google-gemini-api'] as const,
    async *streamTutor() { yield 'x'; },
    async generateJson() { b.calls++; return { text: 'gemini' }; },
    async transcribe() { return { segments: [] }; },
    async synthesize() { return { audio: new Uint8Array([1]), mimeType: 'audio/wav' as const }; },
  };
  return b;
}

const cfg = (over: Record<string, string> = {}) => claudeTextConfigFromEnv({ MIRAI_API_KEY: 'k', MIRAI_MODELS: 'claude-opus-5.5,claude-fable-5.1', ...over });
const reply = (content: string, status = 200) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

describe('Claude matn qatlami', () => {
  it('kalit bo‘lmasa provayder o‘zgarmaydi', () => {
    const b = base();
    expect(withClaudeText(b, claudeTextConfigFromEnv({}), fetch)).toBe(b);
  });

  it('standart modellar: Opus 5.5, keyin Fable', () => {
    expect(claudeTextConfigFromEnv({ MIRAI_API_KEY: 'k' }).models).toEqual(['claude-opus-5.5', 'claude-fable-5.1']);
  });

  it('Gemini so‘rovini chat xabarlariga aylantiradi', () => {
    const body = chatBody(prompt, 'claude-opus-5.5') as { messages: { role: string; content: string }[]; max_tokens: number };
    expect(body.messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(body.messages[0].content).toContain('JSON');
    expect(body.max_tokens).toBe(600);
  });

  it('Claude JSON javobini qaytaradi, ``` qobig‘ini olib tashlaydi', async () => {
    const urls: string[] = [];
    const p = withClaudeText(base(), cfg(), (async (u: string, init: RequestInit) => {
      urls.push(u);
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer k');
      return reply('```json\n{"text":"Bonjour!"}\n```');
    }) as typeof fetch);
    expect(await p.generateJson(prompt)).toEqual({ text: 'Bonjour!' });
    expect(urls).toEqual(['https://api.miraiapi.com/v1/chat/completions']);
  });

  it('birinchi model band bo‘lsa keyingisiga o‘tadi', async () => {
    const models: string[] = [];
    const p = withClaudeText(base(), cfg(), (async (_u: string, init: RequestInit) => {
      const m = JSON.parse(init.body as string).model as string;
      models.push(m);
      return m === 'claude-opus-5.5' ? reply('', 400) : reply('{"text":"fable"}');
    }) as typeof fetch);
    expect(await p.generateJson(prompt)).toEqual({ text: 'fable' });
    expect(models).toEqual(['claude-opus-5.5', 'claude-fable-5.1']);
  });

  it('Claude umuman ishlamasa Gemini javob beradi; ovoz Gemini’da qoladi', async () => {
    const b = base();
    const p = withClaudeText(b, cfg(), (async () => reply('bu json emas')) as typeof fetch);
    expect(await p.generateJson(prompt)).toEqual({ text: 'gemini' });
    expect(b.calls).toBe(1);
    expect((await p.synthesize({ text: 'a' })).audio).toEqual(new Uint8Array([1]));
  });

  it('tejash: uzun tarix qisqartiriladi, mayda vazifalar Gemini’da', async () => {
    const long = { ...prompt, contents: Array.from({ length: 20 }, (_, i) => ({ role: (i % 2 ? 'model' : 'user') as 'user' | 'model', parts: [{ text: `x${i}` }] })) };
    const body = chatBody(long, 'm') as { messages: { content: string }[] };
    expect(body.messages).toHaveLength(1 + 7);
    expect(body.messages.at(-1)!.content).toBe('x19');
    let fetched = 0;
    const b = base();
    const p = withClaudeText(b, cfg(), (async () => { fetched++; return reply('{"text":"c"}'); }) as typeof fetch);
    expect(await p.generateJsonLite!(prompt)).toEqual({ text: 'gemini' });
    expect(fetched).toBe(0);
  });

  it('kalit rad etilsa (401) bir muddat to‘g‘ridan-to‘g‘ri Gemini ishlaydi', async () => {
    const b = base();
    let calls = 0;
    let t = 1000;
    const p = withClaudeText(b, cfg(), (async () => { calls++; return reply('', 401); }) as unknown as typeof fetch, () => undefined, () => t);
    await p.generateJson(prompt);
    await p.generateJson(prompt);
    expect(calls).toBe(1); // ikkinchi model ham, ikkinchi so'rov ham bekorga urinmaydi
    expect(b.calls).toBe(2);
    t += CLAUDE_REJECTED_PAUSE_MS + 1;
    await p.generateJson(prompt);
    expect(calls).toBe(2);
    t += CLAUDE_REJECTED_PAUSE_MS + 1; // har rad etilganda dam uzayadi
    await p.generateJson(prompt);
    expect(calls).toBe(2);
    t += CLAUDE_REJECTED_PAUSE_MS * 6;
    await p.generateJson(prompt);
    expect(calls).toBe(3);
  });

  it('ovozli suhbatda sekin Claude kutilmaydi: qisqa vaqtdan keyin Gemini', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const b = base();
      const f = (async (_u: string, init: RequestInit) => { vi.setSystemTime(Date.now() + CLAUDE_VOICE_BUDGET_MS); void init; return reply('', 500); }) as unknown as typeof fetch;
      let n = 0;
      const p = withClaudeText(b, cfg(), ((u: string, i: RequestInit) => { n++; return (f as unknown as (u: string, i: RequestInit) => Promise<Response>)(u, i); }) as unknown as typeof fetch);
      await p.generateJson({ ...prompt, generationConfig: { maxOutputTokens: 320 } });
      expect(n).toBe(1); // ikkinchi modelga vaqt qolmadi
      expect(b.calls).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
