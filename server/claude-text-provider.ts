// Matnli javoblar uchun asosiy model: Claude (MiraiAPI orqali, OpenAI bilan mos API).
// Ovoz (STT/TTS) va Live o'zgarmaydi — ular Gemini'da qoladi. Claude ishlamasa yoki noto'g'ri JSON
// qaytarsa, so'rov avvalgidek Gemini'ga o'tadi, shuning uchun foydalanuvchi uchun hech narsa uzilmaydi.
// Kalit faqat serverda, MIRAI_API_KEY muhit o'zgaruvchisida turadi.
import type { AiPrompt, AiProvider } from './ai-provider.ts';

export interface ClaudeTextConfig {
  readonly apiKey?: string;
  readonly baseUrl: string;
  /** Tartib bo'yicha sinaladi: birinchisi asosiy, keyingilari zaxira. */
  readonly models: readonly string[];
  /** Har bir urinish uchun vaqt chegarasi (ms). */
  readonly attemptMs: number;
  /** Claude uchun umumiy vaqt (ms): undan keyin Gemini'ga yetarli vaqt qolsin (marshrut chegarasi 30 s). */
  readonly budgetMs: number;
}

export function claudeTextConfigFromEnv(env: NodeJS.ProcessEnv): ClaudeTextConfig {
  const models = (env.MIRAI_MODELS ?? env.MIRAI_MODEL ?? 'claude-opus-5.5,claude-fable-5.1')
    .split(',').map((m) => m.trim()).filter(Boolean);
  const ms = Number(env.MIRAI_ATTEMPT_MS);
  const budget = Number(env.MIRAI_BUDGET_MS);
  return Object.freeze({
    apiKey: env.MIRAI_API_KEY?.trim() || undefined,
    baseUrl: (env.MIRAI_BASE_URL ?? 'https://api.miraiapi.com/v1').replace(/\/+$/, ''),
    models: Object.freeze([...new Set(models)]),
    attemptMs: ms > 0 ? ms : 15_000,
    budgetMs: budget > 0 ? budget : 20_000,
  });
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseJson(text: string): unknown {
  const t = text.replace(/^﻿/, '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error('invalid json');
  }
}

/** Gemini uslubidagi so'rovni OpenAI chat/completions tanasiga aylantiradi. */
/** Claude'ga yuboriladigan suhbat tarixi (xabarlar soni) va javob uzunligi chegarasi — kvotani tejash uchun. */
export const CLAUDE_HISTORY_TURNS = 7;
export const CLAUDE_MAX_OUTPUT_TOKENS = 600;

export function chatBody(prompt: AiPrompt, model: string): Record<string, unknown> {
  const gc = (prompt.generationConfig ?? {}) as Record<string, unknown>;
  const schema = gc.responseSchema;
  const jsonRule = '\n\nJAVOB FORMATI: faqat bitta JSON obyekt qaytar — undan oldin yoki keyin hech qanday matn, izoh yoki ``` belgisi bo\'lmasin.'
    + (schema ? `\nJSON quyidagi sxemaga mos bo'lsin:\n${JSON.stringify(schema)}` : '');
  const messages = [
    { role: 'system', content: `${prompt.systemInstruction ?? ''}${jsonRule}`.trim() },
    // Tejash: Claude'ga faqat oxirgi CLAUDE_HISTORY_TURNS ta xabar (joriy xabar bilan) yuboriladi.
    ...prompt.contents.slice(-CLAUDE_HISTORY_TURNS).map((c) => ({
      role: c.role === 'model' ? 'assistant' : 'user',
      content: c.parts.map((p) => p.text).join('\n'),
    })),
  ];
  const maxTokens = typeof gc.maxOutputTokens === 'number' ? gc.maxOutputTokens : 1024;
  return {
    model,
    messages,
    // Tejash: chiqish tokenlari eng qimmat qism — so'ralgandan oshirilmaydi va 600 bilan cheklanadi.
    max_tokens: Math.min(CLAUDE_MAX_OUTPUT_TOKENS, Math.max(200, maxTokens)),
    ...(typeof gc.temperature === 'number' ? { temperature: Math.min(1, gc.temperature) } : {}),
  };
}

export async function claudeGenerateJson(cfg: ClaudeTextConfig, prompt: AiPrompt, signal: AbortSignal | undefined, fetchImpl: typeof fetch): Promise<unknown> {
  if (!cfg.apiKey || /\s/.test(cfg.apiKey)) throw new Error('no key');
  let last: unknown = new Error('no models');
  const end = Date.now() + cfg.budgetMs;
  for (const model of cfg.models) {
    if (signal?.aborted) throw signal.reason ?? new Error('aborted');
    const left = end - Date.now();
    if (left < 2_000) break;
    const attempt = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(Math.min(cfg.attemptMs, left))]);
    try {
      const res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify(chatBody(prompt, model)),
        signal: attempt,
      });
      if (!res.ok) {
        last = Object.assign(new Error(`claude HTTP ${res.status}`), { status: res.status });
        continue;
      }
      const j: unknown = await res.json();
      const choice = isRecord(j) && Array.isArray(j.choices) ? j.choices[0] : undefined;
      const content = isRecord(choice) && isRecord(choice.message) ? choice.message.content : undefined;
      if (typeof content !== 'string' || !content.trim()) {
        last = new Error('empty');
        continue;
      }
      const parsed = parseJson(content);
      if (!isRecord(parsed)) {
        last = new Error('not an object');
        continue;
      }
      return parsed;
    } catch (e) {
      if (signal?.aborted) throw e;
      last = e;
    }
  }
  throw last;
}

/**
 * Asosiy provayderning matnli qismini Claude bilan almashtiradi; ovoz usullari o'zgarmaydi.
 * Kalit berilmagan bo'lsa, provayder qanday bo'lsa shunday qaytadi.
 */
export function withClaudeText(base: AiProvider, cfg: ClaudeTextConfig, fetchImpl: typeof fetch, log: (msg: string) => void = () => {}): AiProvider {
  if (!cfg.apiKey || cfg.models.length === 0) return base;
  const generateJson = async (prompt: AiPrompt, signal?: AbortSignal): Promise<unknown> => {
    try {
      return await claudeGenerateJson(cfg, prompt, signal, fetchImpl);
    } catch (e) {
      if (signal?.aborted) throw e;
      const err = e as { status?: number; message?: string };
      log(`Claude matn javobi ishlamadi (${err.status ?? err.message ?? 'xato'}), Gemini'ga o'tildi.`);
      return base.generateJson(prompt, signal);
    }
  };
  return Object.freeze({
    name: base.name,
    serviceNames: base.serviceNames,
    streamTutor: base.streamTutor.bind(base),
    generateJson,
    // Tarjima, fikr-mulohaza va xotira kabi mayda vazifalar Claude kvotasini yemasin — ular Gemini'da.
    generateJsonLite: base.generateJson.bind(base),
    transcribe: base.transcribe.bind(base),
    synthesize: base.synthesize.bind(base),
  });
}
