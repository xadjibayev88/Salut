// Jonli rejim o'zini tekshiradi: server ishga tushganda Gemini Live'ga bir marta qisqa ulanib, sozlama qabul
// qilinishini ko'radi. Logga faqat model, API versiyasi va yopilish kodi yoziladi — kalit yoki token emas.
import { mintGeminiLiveToken } from './live-route.ts';

export type LiveApiVersion = 'v1alpha' | 'v1beta';
/** `plain` — bu model `languageCode` ni qabul qilmadi, sozlama usiz yuboriladi. */
export interface LiveCandidate { readonly model: string; readonly version: LiveApiVersion; readonly plain?: true }
/** `ms` — birinchi ovozgacha, `tokens` — shu javobda hisoblangan kirish tokenlari (ko'rsatma + savol). */
export interface LiveProbeResult extends LiveCandidate { readonly ok: boolean; readonly code: number; readonly reason: string; readonly ms?: number; readonly tokens?: number }

export const liveWsUrl = (version: LiveApiVersion): string =>
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${version}.GenerativeService.BidiGenerateContentConstrained`;

/**
 * Jonli modellar: birinchisi asosiy, qolganlari zaxira — har modelning Google'dagi cheklovi alohida.
 * `gemini-3.8-live` birinchi: 2026-12-27 sinovlarida har safar gapirdi, `gemini-4-live` esa ulanib, yarmida jim qoldi.
 * Bepul tarifda `gemini-live-1` butun ilovaga kuniga 20 ta ulanish beradi (ai.google.dev/gemini-api/docs/rate-limits), shuning uchun oxirida.
 */
export const LIVE_MODELS = ['gemini-3.8-live', 'gemini-4-live', 'gemini-live-1'] as const;
export const LIVE_MODEL_DEFAULT = LIVE_MODELS[0];
/** Pullik tarifda (LIVE_PAID=1) tartib boshqa: `gemini-live-1` takroriy kontekstga 95% chegirma beradi, qolganlarida chegirma yo'q. */
export const LIVE_MODELS_PAID = ['gemini-live-1', 'gemini-3.8-live', 'gemini-4-live'] as const;
/** Google cheklovi: har modelga daqiqasiga shuncha kirish tokeni (rate-limits sahifasi). Keyingi darajada — LIVE_TPM. */
export const LIVE_TPM = Object.freeze({ free: 65_000, paid: 250_000 });
/**
 * Modelga bir vaqtda nechta odam sig'adi. O'lchov (2026-12-27): uzoq suhbatda kontekst ~5 500 token, daqiqada ~3 javob.
 * `gemini-live-1` uni har javobda bir marta, qolgan modellar ikki marta sanaydi — shuning uchun unga ikki barobar ko'p sig'adi.
 */
export const livePeople = (tpm: number) => (model: string): number => Math.max(1, Math.round(tpm / (model === 'gemini-live-1' ? 16_500 : 33_000)));

/** Sinov tartibi: tanlangan model avval, keyin zaxiralar; hech biri til kodi bilan ochilmasa — shu tartib til kodisiz. */
export function liveCandidates(model: string, rest: readonly string[] = LIVE_MODELS): readonly LiveCandidate[] {
  const models = [...new Set([model, ...rest])];
  const all = models.flatMap((m) => (['v1alpha', 'v1beta'] as const).map((version): LiveCandidate => ({ model: m, version })));
  return [...all, ...all.map((c): LiveCandidate => ({ ...c, plain: true }))];
}

type SocketFactory = (url: string) => WebSocket;

export async function probeLive(
  c: LiveCandidate,
  deps: { apiKey: string; setup: (model: string, plain: boolean) => unknown; /** Berilsa — ovozli javob kelguncha kutiladi (cheklov ko'pincha shu yerda chiqadi). */ ask?: string; mint?: typeof mintGeminiLiveToken; socket?: SocketFactory; timeoutMs?: number },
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
    let asked = 0, ms = 0, tokens = 0;
    const timer = setTimeout(() => finish(done(false, 0, asked ? 'ovoz kelmadi' : 'javob kelmadi')), timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ setup: deps.setup(c.model, c.plain === true) }));
    ws.onmessage = async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : await new Response(ev.data as Blob).text();
      if (raw.includes('setupComplete')) {
        if (!deps.ask) return finish(done(true, 1000, 'ok'));
        asked = Date.now();
        return ws.send(JSON.stringify({ realtimeInput: { text: deps.ask } }));
      }
      if (!asked) return;
      if (!ms && raw.includes('"inlineData"')) ms = Math.max(1, Date.now() - asked);
      tokens = Number(/"promptTokenCount":\s*(\d+)/.exec(raw)?.[1] ?? tokens);
      if (ms && (tokens || raw.includes('"turnComplete"'))) finish({ ...done(true, 1000, 'ok'), ms, tokens });
    };
    ws.onclose = (ev) => finish(done(false, ev.code, ev.reason));
    ws.onerror = () => undefined; // sabab onclose'da keladi
  });
}

/** Birinchi ishlagan nomzod; hech biri ishlamasa null. */
export async function pickLive(candidates: readonly LiveCandidate[], probe: (c: LiveCandidate) => Promise<LiveProbeResult>, log: (msg: string) => void): Promise<LiveCandidate | null> {
  for (const c of candidates) {
    const r = await probe(c);
    log(`Jonli rejim sinovi: ${r.model} (${r.version}${r.plain ? ', til kodisiz' : ''}) — ${r.ok ? `ishlaydi${r.ms ? ` (birinchi ovoz ${(r.ms / 1000).toFixed(1)} s, ${r.tokens} token)` : ''}` : `ishlamadi: ${r.code} ${r.reason}`}`);
    if (r.ok) return { model: r.model, version: r.version, ...(r.plain ? { plain: true as const } : {}) };
  }
  return null;
}

/** Cheklovga tushgan model shuncha vaqt chetlab o'tiladi (Google cheklovi daqiqalik). */
export const LIVE_BUSY_MS = 90_000;

/**
 * Har ulanish uchun model tanlaydi. Google bittasini cheklasa, ilova buni aytadi: o'sha odam darhol keyingi modelda
 * davom etadi, boshqalar ham bir muddat zaxiradan boshlaydi — hech kim «limit tugadi» ga urilmaydi.
 * Limit har model uchun alohida: bittasida joy (`perModel`) to'lsa, yangi odam keyingisidan boshlaydi (avval bo'sh joy, cheklovga urilish emas).
 */
export function createLivePicker(model: string, rest: readonly string[] = LIVE_MODELS, now: () => number = Date.now, perModel: (model: string) => number = () => Infinity) {
  const models = [...new Set([model, ...rest])];
  const busy = new Map<string, number>();
  let first: LiveCandidate = { model, version: 'v1alpha' };
  return {
    first: () => first,
    /** Ishga tushishdagi sinov topgan model. */
    found(c: LiveCandidate) { first = c; },
    /** Begona nom yoki shakl hech narsani o'zgartirmaydi. */
    markBusy(name: unknown): boolean {
      if (typeof name !== 'string' || !models.includes(name)) return false;
      busy.set(name, now() + LIVE_BUSY_MS);
      return true;
    },
    /** `skip` — shu odamda hozirgina ishlamagan modellar. Hammasi o'tib bo'lingan bo'lsa null. */
    /** Hamma jonli model Google cheklovida: suhbatlar oddiy rejimga o'tyapti. */
    allBusy: (): boolean => [...new Set([first.model, ...models])].every((m) => (busy.get(m) ?? 0) > now()),
    pick(skip: unknown, people: (model: string) => number = () => 0): LiveCandidate | null {
      const bad = new Set(Array.isArray(skip) ? skip.slice(0, 8) : []);
      const free = [first, ...models.filter((m) => m !== first.model).map((m): LiveCandidate => ({ model: m, version: 'v1alpha' }))].filter((c) => !bad.has(c.model));
      const open = free.filter((c) => (busy.get(c.model) ?? 0) <= now());
      const least = open.length ? Math.min(...open.map((c) => people(c.model))) : 0;
      return open.find((c) => people(c.model) < perModel(c.model)) ?? open.find((c) => people(c.model) === least) ?? free[0] ?? null;
    },
  };
}

/** Model bu ovozni qabul qilmadi (1007/1008 — sozlama xato). Kvota yoki server xatosi (1011) vaqtinchalik: ovoz o'chirilmaydi. */
export const voiceRefused = (r: Pick<LiveProbeResult, 'ok' | 'code'>): boolean => !r.ok && (r.code === 1007 || r.code === 1008);
