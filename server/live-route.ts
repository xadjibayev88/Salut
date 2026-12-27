// Gemini Live (bepul Gemini API rejimi): server faqat hamma shart bajarilganda bir martalik, qisqa muddatli
// ephemeral token beradi — API kalit brauzerga hech qachon chiqmaydi. Brauzer token bilan to'g'ridan-to'g'ri
// Gemini Live WebSocket'iga ulanadi. Tartib: yoqilganmi → manba → hisob → rozilik → kill switch → tezlik →
// shu soatdagi daqiqalar → so'rov tahlili → token.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { VIVI_CUE_ACTIONS, VIVI_CUE_FACES } from '../src/shared/vivi-cue.ts';
import type { AiSubject } from './ai-consent.ts';
import { LIVE_MIN_MS } from './live-quota.ts';
import { liveWsUrl, type LiveApiVersion, type LiveCandidate } from './live-probe.ts';

/** Mimika: faqat xavfsiz cue sxemasidagi qiymatlar (mijoz ham validateViviCue bilan qayta tekshiradi). */
export const LIVE_REACT_TOOL = Object.freeze({
  name: 'vivi',
  description: "Ekrandagi Vivi maskotining yuzi va imo-ishorasini o'zgartiradi. Har javobda gapirishdan oldin chaqir.",
  behavior: 'NON_BLOCKING',
  parameters: {
    type: 'OBJECT',
    properties: {
      face: { type: 'STRING', enum: [...VIVI_CUE_FACES] },
      gesture: { type: 'STRING', enum: ['none', ...VIVI_CUE_ACTIONS] },
    },
    required: ['face'],
  },
});

export interface LiveRouteDeps {
  enabled: () => boolean;
  originAllowed: (req: IncomingMessage) => boolean;
  subject: (req: IncomingMessage) => AiSubject | null;
  hasConsent: (subject: AiSubject) => boolean;
  killSwitchActive: () => boolean;
  rateLimited: (req: IncomingMessage) => string | null;
  /** Shu kishiga shu soatda qolgan jonli vaqt (Super uchun ham bir xil). */
  leftMs: (req: IncomingMessage) => number;
  /** Ulanish ochildi — vaqt hisobi boshlanadi; qaytgan id bilan ilova tugaganini bildiradi. */
  start: (req: IncomingMessage, maxMs: number, model: string) => string;
  readBody: (req: IncomingMessage, max: number) => Promise<unknown>;
  /** Tutor so'rovini tahlil qilib, Live tizim ko'rsatmasini qaytaradi; xato bo'lsa — matn. */
  instruction: (subject: AiSubject, body: unknown) => string | { text: string };
  mintToken: (minutes: number, signal: AbortSignal, version: LiveApiVersion) => Promise<string | null>;
  /** Shu ulanish uchun model (server/live-probe.ts): band bo'lganlari va ilova aytganlari chetlab o'tiladi; qolmasa null. */
  live: (body: unknown, req: IncomingMessage) => LiveCandidate | null;
  /** Asosiy ovoz va shu so'rov (xarakter, tanlangan ovoz) uchun ovoz. */
  voice: (body: unknown) => string;
  respond: (res: ServerResponse, status: number, body: unknown) => void;
}

/**
 * Ovozning asosiy tili. Berilmasa tayyor ovozlar inglizcha talaffuzga moslashadi (Google hujjati: live-api/capabilities),
 * o'zbekcha gap ham «inglizcha» eshitilardi. Fransuzcha so'zlarni ovoz o'zi fransuzcha o'qiydi.
 */
export const LIVE_LANGUAGE: Readonly<Record<string, string>> = Object.freeze({
  uz: 'uz', ru: 'ru', en: 'en-US', kk: 'kk', ky: 'ky', tg: 'tg', tr: 'tr', zh: 'zh-Hans', hi: 'hi', ko: 'ko', ja: 'ja', id: 'id',
});

/**
 * Google har gapda butun suhbatni qayta hisoblaydi (bepul tarifda daqiqasiga 65 000 token — hammaga umumiy).
 * Eski ovoz siqib turilsa, uzun suhbat limitni yeb qo'ymaydi va bir vaqtda ko'proq odam gaplasha oladi. Ko'rsatma doim to'liq qoladi.
 */
export const LIVE_MEMORY = Object.freeze({ triggerTokens: 8_000, slidingWindow: { targetTokens: 5_000 } });

/** Live sozlamasi — brauzer ham, serverning o'z sinovi ham aynan shuni yuboradi. */
export function liveSetup(o: { model: string; voice: string; instruction: string; react: boolean; manualVad: boolean; lang?: string }) {
  const languageCode = o.lang ? LIVE_LANGUAGE[o.lang] : undefined;
  return {
    model: `models/${o.model}`,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: o.voice } }, ...(languageCode ? { languageCode } : {}) } },
    systemInstruction: { parts: [{ text: o.instruction }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    contextWindowCompression: LIVE_MEMORY,
    ...(o.react ? { tools: [{ functionDeclarations: [LIVE_REACT_TOOL] }] } : {}),
    ...(o.manualVad ? { realtimeInputConfig: { automaticActivityDetection: { disabled: true } } } : {}),
  };
}

export function createLiveTokenRoute(d: LiveRouteDeps) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (!d.enabled()) return d.respond(res, 503, { code: 'live_disabled', message: 'Jonli rejim hozircha o‘chiq. Oddiy suhbatda davom eting.' });
    if (!d.originAllowed(req)) return d.respond(res, 403, { code: 'origin', message: 'Ruxsat etilmagan manba.' });
    const subject = d.subject(req);
    if (!subject) return d.respond(res, 401, { code: 'auth', message: 'Jonli suhbat uchun hisobga kiring.' });
    if (!d.hasConsent(subject)) {
      return d.respond(res, 403, { code: 'ai_consent_required', scope: 'live_session', message: 'Jonli suhbat uchun «Vivi AI va maxfiylik» bo‘limida rozilik bering.' });
    }
    if (d.killSwitchActive()) return d.respond(res, 503, { code: 'ai_kill_switch', message: 'AI so‘rovlari vaqtincha o‘chirilgan.' });
    const limited = d.rateLimited(req);
    if (limited) return d.respond(res, 429, { code: 'rate', message: limited });
    const left = d.leftMs(req);
    if (left < LIVE_MIN_MS) return d.respond(res, 429, { code: 'voice_limit', message: 'Bu soatdagi jonli vaqt tugadi.' });

    let body: unknown;
    try {
      body = await d.readBody(req, 64 * 1024);
    } catch {
      return d.respond(res, 400, { code: 'bad_request', message: 'So‘rov noto‘g‘ri.' });
    }
    const instr = d.instruction(subject, body);
    if (typeof instr !== 'string') return d.respond(res, 400, { code: 'bad_request', message: instr.text });

    // Soniyagacha aniq: qayta ulanganda qoldiq yo'qolmaydi.
    const minutes = Math.floor(left / 1000) / 60;
    const pick = d.live(body, req);
    if (!pick) return d.respond(res, 503, { code: 'busy', message: 'Jonli rejim hozir band — oddiy suhbatda davom eting.' });
    const { model, version, plain } = pick;
    let token: string | null = null;
    try {
      token = await d.mintToken(minutes, AbortSignal.timeout(15_000), version);
    } catch {
      token = null;
    }
    if (!token) return d.respond(res, 503, { code: 'upstream', message: 'Jonli rejimga ulanib bo‘lmadi — oddiy suhbatda davom eting.' });
    const session = d.start(req, left, model);
    const b = (body ?? {}) as { react?: unknown; vad?: unknown; lang?: unknown };
    d.respond(res, 200, {
      token,
      minutes,
      session,
      model,
      wsUrl: liveWsUrl(version),
      setup: liveSetup({ model, voice: d.voice(body), instruction: instr, react: b.react === true, manualVad: b.vad === 'manual', ...(!plain && typeof b.lang === 'string' ? { lang: b.lang } : {}) }),
    });
  };
}

export interface LiveEndDeps {
  originAllowed: (req: IncomingMessage) => boolean;
  readBody: (req: IncomingMessage, max: number) => Promise<unknown>;
  end: (req: IncomingMessage, session: string, use: unknown) => void;
  respond: (res: ServerResponse, status: number, body: unknown) => void;
}

/** Jonli suhbat tugadi: faqat haqiqatan ulangan vaqt yechiladi (vaqtni server o'lchaydi, mijoz aytgani emas). */
export function createLiveEndRoute(d: LiveEndDeps) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (!d.originAllowed(req)) return d.respond(res, 403, { code: 'origin', message: 'Ruxsat etilmagan manba.' });
    const body = (await d.readBody(req, 1024).catch(() => null)) as { session?: unknown; use?: unknown } | null;
    if (typeof body?.session !== 'string' || !body.session) return d.respond(res, 400, { code: 'bad_request', message: 'So‘rov noto‘g‘ri.' });
    d.end(req, body.session, body.use);
    d.respond(res, 200, { ok: true });
  };
}

/** Gemini API'dan bir martalik ephemeral token (uses: 1). Kalit faqat server sarlavhasida. */
export async function mintGeminiLiveToken(apiKey: string, minutes: number, signal: AbortSignal, fetchImpl: typeof fetch = fetch, version: LiveApiVersion = 'v1alpha'): Promise<string | null> {
  const r = await fetchImpl(`https://generativelanguage.googleapis.com/${version}/auth_tokens`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      uses: 1,
      expireTime: new Date(Date.now() + (minutes + 1) * 60_000).toISOString(),
      newSessionExpireTime: new Date(Date.now() + 90_000).toISOString(),
    }),
    signal,
  });
  const t = (await r.json().catch(() => ({}))) as { name?: unknown };
  return r.ok && typeof t.name === 'string' && t.name ? t.name : null;
}
