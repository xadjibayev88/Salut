// Jonli rejim o'zini tekshiradi: server ishga tushganda Gemini Live'ga bir marta qisqa ulanib, sozlama qabul
// qilinishini ko'radi. Logga faqat model, API versiyasi va yopilish kodi yoziladi — kalit yoki token emas.
import { mintGeminiLiveToken } from './live-route.ts';

export type LiveApiVersion = 'v1alpha' | 'v1beta';
/** `plain` — bu model `languageCode` ni qabul qilmadi, sozlama usiz yuboriladi. */
export interface LiveCandidate { readonly model: string; readonly version: LiveApiVersion; readonly plain?: true }
export interface LiveProbeResult extends LiveCandidate { readonly ok: boolean; readonly code: number; readonly reason: string }

export const liveWsUrl = (version: LiveApiVersion): string =>
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${version}.GenerativeService.BidiGenerateContentConstrained`;

/** Google hozir tavsiya qiladigan barqaror jonli model va undan oldingisi (zaxira). */
export const LIVE_MODEL_DEFAULT = 'gemini-live-1';
export const LIVE_MODEL_PREVIOUS = 'gemini-3.8-live';

/** Sinov tartibi: tanlangan model avval, keyin zaxira model; hech biri til kodi bilan ochilmasa — shu tartib til kodisiz. */
export function liveCandidates(model: string, fallbackModel = model === LIVE_MODEL_DEFAULT ? LIVE_MODEL_PREVIOUS : LIVE_MODEL_DEFAULT): readonly LiveCandidate[] {
  const models = [...new Set([model, fallbackModel])];
  const all = models.flatMap((m) => (['v1alpha', 'v1beta'] as const).map((version): LiveCandidate => ({ model: m, version })));
  return [...all, ...all.map((c): LiveCandidate => ({ ...c, plain: true }))];
}

type SocketFactory = (url: string) => WebSocket;

export async function probeLive(
  c: LiveCandidate,
  deps: { apiKey: string; setup: (model: string, plain: boolean) => unknown; mint?: typeof mintGeminiLiveToken; socket?: SocketFactory; timeoutMs?: number },
): Promise<LiveProbeResult> {
  const timeoutMs = deps.timeoutMs ?? 12_000;
  const done = (ok: boolean, code: number, reason: string): LiveProbeResult => ({ ...c, ok, code, reason: reason.slice(0, 160) });
  let token: string | null = null;
  try {
    token = await (deps.mint ?? mintGeminiLiveToken)(deps.apiKey, 1, AbortSignal.timeout(timeoutMs), fetch, c.version);
  } catch {
    token = null;
  }
  if (!token) return done(false, 0, 'token olinmadi');
  const access = token;
  return new Promise((resolve) => {
    const ws = (deps.socket ?? ((u) => new WebSocket(u)))(`${liveWsUrl(c.version)}?access_token=${encodeURIComponent(access)}`);
    const finish = (r: LiveProbeResult) => {
      clearTimeout(timer);
      try { ws.close(1000); } catch { /* yopilgan */ }
      resolve(r);
    };
    const timer = setTimeout(() => finish(done(false, 0, 'javob kelmadi')), timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ setup: deps.setup(c.model, c.plain === true) }));
    ws.onmessage = async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : await new Response(ev.data as Blob).text();
      if (raw.includes('setupComplete')) finish(done(true, 1000, 'ok'));
    };
    ws.onclose = (ev) => finish(done(false, ev.code, ev.reason));
    ws.onerror = () => undefined; // sabab onclose'da keladi
  });
}

/** Birinchi ishlagan nomzod; hech biri ishlamasa null. */
export async function pickLive(candidates: readonly LiveCandidate[], probe: (c: LiveCandidate) => Promise<LiveProbeResult>, log: (msg: string) => void): Promise<LiveCandidate | null> {
  for (const c of candidates) {
    const r = await probe(c);
    log(`Jonli rejim sinovi: ${r.model} (${r.version}${r.plain ? ', til kodisiz' : ''}) — ${r.ok ? 'ishlaydi' : `ishlamadi: ${r.code} ${r.reason}`}`);
    if (r.ok) return { model: r.model, version: r.version, ...(r.plain ? { plain: true as const } : {}) };
  }
  return null;
}

/** Model bu ovozni qabul qilmadi (1007/1008 — sozlama xato). Kvota yoki server xatosi (1011) vaqtinchalik: ovoz o'chirilmaydi. */
export const voiceRefused = (r: Pick<LiveProbeResult, 'ok' | 'code'>): boolean => !r.ok && (r.code === 1007 || r.code === 1008);
