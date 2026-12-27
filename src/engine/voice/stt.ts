// Nutqni aniqlash (STT): ikki dvigatel, bitta interfeys.
//  1) WebSpeechStt — brauzerning o'zi (Chrome/Edge/Safari): eng tez, oraliq subtitr bilan.
//  2) CloudStt — MediaRecorder + /api/stt (Gemini audio): har qanday brauzer, aralash tillar.
import { askForAiConsent } from '../../state/ai-consent';
import { reviewSttResult, type SttResult } from './stt-result';

export type { DetectedSpeechLanguage, SttResult, SttReviewMetadata, SttReviewReason } from './stt-result';
export { reviewSttResult } from './stt-result';

export type SttError = 'no-speech' | 'network' | 'denied' | 'quota' | 'failed' | 'too-long' | 'consent';

export interface Stt {
  readonly kind: 'browser' | 'cloud';
  start(lang: string): void;
  /** Gapni tugatish — yakuniy matn onFinal orqali keladi. */
  stop(): void;
  /** Bekor qilish — natija kelmaydi. */
  abort(): void;
  onPartial?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (e: SttError, message?: string) => void;
}

export interface ReviewedStt {
  readonly kind: 'cloud';
  start(lang: string): void;
  stop(): void;
  abort(): void;
  /** Tinglash paytida oldindan yozib turish (qo'lsiz rejim). */
  arm(): void;
  disarm(): void;
  /** Tugagan yozuvni matnga aylantirmasdan olish; `peek` — gap davom etayotganda shu paytgacha yozilgani. */
  onClip?: (clip: Clip) => void;
  peek?(): Promise<Clip | null>;
  transcribe?(clip: Clip): Promise<void>;
  onPartial?: (text: string) => void;
  onFinal?: (result: SttResult) => void;
  onError?: (e: SttError, message?: string) => void;
}

type SRInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function SR(): (new () => SRInstance) | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SRInstance) | undefined;
}

export function browserSttSupported(): boolean {
  return !!SR();
}

export class WebSpeechStt implements Stt {
  readonly kind = 'browser' as const;
  private rec: SRInstance | null = null;
  private finalText = '';
  private interim = '';
  private cancelled = false;
  private delivered = false;
  onPartial?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (e: SttError, message?: string) => void;

  start(lang: string) {
    const C = SR();
    if (!C) return this.onError?.('failed', 'Brauzer nutqni aniqlashni qo\'llamaydi');
    this.abort();
    this.cancelled = false;
    this.delivered = false;
    this.finalText = '';
    this.interim = '';
    const rec = new C();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let interim = '';
      let fin = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript;
        else interim += r[0].transcript;
      }
      this.finalText = fin;
      this.interim = interim;
      this.onPartial?.((fin + ' ' + interim).replace(/\s+/g, ' ').trim());
    };
    rec.onerror = (e) => {
      if (this.cancelled) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return; // onend hal qiladi
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.onError?.('denied');
      else if (e.error === 'network') this.onError?.('network');
      else this.onError?.('failed', e.error);
      this.delivered = true;
    };
    rec.onend = () => {
      if (this.cancelled || this.delivered) return;
      this.delivered = true;
      this.onFinal?.((this.finalText + ' ' + this.interim).replace(/\s+/g, ' ').trim());
    };
    this.rec = rec;
    try {
      rec.start();
    } catch {
      this.onError?.('failed');
    }
  }

  stop() {
    const rec = this.rec;
    try {
      rec?.stop();
    } catch {
      /* allaqachon to'xtagan */
    }
    // Ba'zi brauzerlar (va headless) stop()dan keyin onend yubormaydi — navbat osilib qolmasin.
    window.setTimeout(() => {
      if (this.rec !== rec || this.cancelled || this.delivered) return;
      rec?.onend?.();
    }, 1500);
  }

  abort() {
    this.cancelled = true;
    try {
      this.rec?.abort();
    } catch {
      /* e'tiborsiz */
    }
    this.rec = null;
  }
}

function pickMime(): string {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  for (const m of options) if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(m)) return m;
  return '';
}

export function cloudSttSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!pickMime();
}

async function blobToBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Yuborishga tayyor yozuv. */
export interface Clip { audio: string; mime: string; hint: 'auto' | 'uz' | 'fr' }

const hintOf = (lang: string): Clip['hint'] => (lang.startsWith('fr') ? 'fr' : lang.startsWith('uz') ? 'uz' : 'auto');

type Take = { rec: MediaRecorder; chunks: Blob[]; at: number; mime: string };
/** Oldindan yozish shuncha vaqtda yangilanadi va almashganda eskisi yana biroz turadi: gap boshi hech qachon kesilmaydi. */
const WARM_MS = 2600, WARM_KEEP_MS = 900;
/** Bitta so'rov shundan uzoq javob bermasa — bekor qilinadi va shu yozuv bir marta qayta yuboriladi. */
const STT_TIMEOUT_MS = 14_000;

export class CloudStt implements ReviewedStt {
  readonly kind = 'cloud' as const;
  private take: Take | null = null;
  private warm: Take | null = null;
  private older: Take | null = null;
  private warmTimer: ReturnType<typeof setTimeout> | undefined;
  private cancelled = false;
  private startedAt = 0;
  private ac: AbortController | null = null;
  private limitTimer = 0;
  onPartial?: (text: string) => void;
  onFinal?: (result: SttResult) => void;
  onError?: (e: SttError, message?: string) => void;
  /** Ustozning oxirgi gapi — server aniqroq tanishi uchun kontekst. */
  context: () => string = () => '';
  /** Berilsa, tugagan yozuv alohida matnga aylantirilmaydi — to'g'ridan-to'g'ri shu yerga beriladi. */
  onClip?: (clip: Clip) => void;
  private lang = 'auto';

  constructor(private stream: () => MediaStream | null, private maxMs = 60_000) {}

  private record(stream: MediaStream): Take {
    const mime = pickMime();
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
    const take: Take = { rec, chunks: [], at: Date.now(), mime: rec.mimeType || mime };
    rec.ondataavailable = (e) => { if (e.data.size) take.chunks.push(e.data); };
    rec.start(250);
    return take;
  }

  private drop(take: Take | null) {
    if (!take) return;
    take.rec.ondataavailable = null;
    take.rec.onstop = null;
    if (take.rec.state !== 'inactive') take.rec.stop();
  }

  /**
   * Qo'lsiz rejim: nutq aniqlangunicha ~0.2 s o'tadi, yozish o'shanda boshlansa birinchi bo'g'in yo'qoladi.
   * Shuning uchun tinglash paytida yozuv oldindan yoqiq turadi; gap boshlanmasa — tashlab yuboriladi, hech qayerga ketmaydi.
   */
  arm() {
    if (this.warm || this.take) return;
    const turn = () => {
      const stream = this.stream();
      if (!stream) return this.disarm();
      try {
        this.drop(this.older);
        this.older = this.warm;
        this.warm = this.record(stream);
        const old = this.older;
        if (old) globalThis.setTimeout(() => { if (this.older === old) { this.drop(old); this.older = null; } }, WARM_KEEP_MS);
        this.warmTimer = globalThis.setTimeout(turn, WARM_MS);
      } catch {
        this.disarm(); // bu telefon ikki yozuvni birga ko'tarmaydi — oddiy tartibda ishlaydi
      }
    };
    turn();
  }

  disarm() {
    clearTimeout(this.warmTimer);
    this.drop(this.warm);
    this.drop(this.older);
    this.warm = this.older = null;
  }

  start(lang: string) {
    const stream = this.stream();
    if (!stream) return this.onError?.('failed', "Mikrofon ochilmagan");
    const ready = this.older ?? this.warm;
    if (ready === this.older) this.older = null; else this.warm = null;
    this.abort();
    this.cancelled = false;
    let take: Take;
    try {
      take = ready && ready.rec.state === 'recording' ? ready : this.record(stream);
    } catch {
      return this.onError?.('failed', 'Mikrofon yozuvi boshlanmadi');
    }
    this.take = take;
    this.lang = lang;
    take.rec.onstop = () => void this.finish(take, lang);
    this.startedAt = Date.now();
    this.onPartial?.('…');
    this.limitTimer = window.setTimeout(() => {
      this.onError?.('too-long');
      this.stop();
    }, this.maxMs);
  }

  /** Yozuvni yuboradi; tarmoq uzilsa, javob kechiksa yoki server band bo'lsa — o'sha yozuv bir marta qayta ketadi. */
  private async send(body: string): Promise<Response> {
    for (let last = false; ; last = true) {
      const ac = new AbortController();
      this.ac = ac;
      const timer = globalThis.setTimeout(() => ac.abort(), STT_TIMEOUT_MS);
      try {
        const res = await fetch('./api/stt', { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: ac.signal });
        if (last || res.status < 500) return res;
      } catch (e) {
        if (last || this.cancelled) throw e;
      } finally {
        clearTimeout(timer);
      }
      if (this.cancelled) throw new DOMException('Aborted', 'AbortError');
    }
  }

  private async finish(take: Take, lang: string) {
    clearTimeout(this.limitTimer);
    if (this.cancelled || this.take !== take) return;
    this.take = null;
    const mime = take.mime;
    const blob = new Blob(take.chunks, { type: mime });
    if (Date.now() - this.startedAt < 350 || blob.size < 1200) {
      const languageCodes = lang.startsWith('fr') ? ['fr-FR'] : lang.startsWith('uz') ? ['uz-UZ'] : [];
      return this.onFinal?.(reviewSttResult({ text: '', languageCodes }));
    }
    const clip: Clip = { audio: await blobToBase64(blob), mime: mime.split(';')[0], hint: hintOf(lang) };
    if (this.cancelled) return;
    if (this.onClip) return this.onClip(clip);
    await this.transcribe(clip);
  }

  /**
   * Gap hali davom etishi mumkin, lekin o'quvchi jim turibdi: shu paytgacha yozilgani (yozuv to'xtamaydi).
   * MP4 yozuvi to'xtatilmaguncha o'qilmaydi — unda oldindan yuborilmaydi.
   */
  async peek(): Promise<Clip | null> {
    const take = this.take;
    if (!take || take.rec.state !== 'recording' || !/webm|ogg/.test(take.mime) || Date.now() - this.startedAt < 350) return null;
    await new Promise<void>((resolve) => {
      const timer = globalThis.setTimeout(resolve, 150);
      take.rec.addEventListener('dataavailable', () => { clearTimeout(timer); resolve(); }, { once: true });
      take.rec.requestData();
    });
    if (this.take !== take || this.cancelled) return null;
    const blob = new Blob(take.chunks, { type: take.mime });
    if (blob.size < 1200) return null;
    return { audio: await blobToBase64(blob), mime: take.mime.split(';')[0], hint: hintOf(this.lang) };
  }

  /** Yozuvni matnga aylantirish (natija `onFinal` ga). */
  async transcribe(clip: Clip) {
    this.cancelled = false;
    try {
      const res = await this.send(JSON.stringify({ ...clip, context: this.context().slice(-600) }));
      const body = (await res.json().catch(() => ({}))) as { text?: unknown; detectedLanguage?: unknown; confidence?: unknown; alternatives?: unknown; reviewReasons?: unknown; code?: string; message?: string };
      if (this.cancelled) return;
      if (askForAiConsent(body.code)) return this.onError?.('consent', body.message);
      if (!res.ok) return this.onError?.(res.status === 429 ? 'quota' : 'failed', body.message);
      const detectedLanguage = body.detectedLanguage === 'uz-UZ' || body.detectedLanguage === 'fr-FR' || body.detectedLanguage === 'unknown'
        ? body.detectedLanguage
        : null;
      const alternatives = Array.isArray(body.alternatives) && body.alternatives.every((value) => typeof value === 'string')
        ? body.alternatives as string[]
        : null;
      const allowedReasons = new Set(['confidence_missing', 'alternatives_conflict', 'language_unknown', 'code_switch', 'language_mismatch', 'possible_noise', 'target_phrase_mismatch', 'empty_transcript']);
      const reviewReasons = Array.isArray(body.reviewReasons) && body.reviewReasons.every((value) => typeof value === 'string' && allowedReasons.has(value))
        ? body.reviewReasons as SttResult['reviewReasons']
        : null;
      const confidenceValid = body.confidence === undefined || (typeof body.confidence === 'number' && Number.isFinite(body.confidence) && body.confidence >= 0 && body.confidence <= 1);
      if (typeof body.text !== 'string' || !detectedLanguage || !alternatives || !reviewReasons || !confidenceValid) {
        return this.onError?.('failed', 'STT natijasi notoʻgʻri formatda');
      }
      this.onFinal?.({
        text: body.text,
        detectedLanguage,
        ...(typeof body.confidence === 'number' ? { confidence: body.confidence } : {}),
        alternatives,
        reviewReasons,
      });
    } catch (e) {
      if (!this.cancelled) this.onError?.((e as Error).name === 'AbortError' ? 'failed' : 'network');
    }
  }

  stop() {
    if (this.take && this.take.rec.state !== 'inactive') this.take.rec.stop();
  }

  abort() {
    this.cancelled = true;
    clearTimeout(this.limitTimer);
    this.ac?.abort();
    this.drop(this.take);
    this.take = null;
    this.disarm();
  }
}

/**
 * Gibrid aniqlash: brauzer STT (tez) + parallel yozib olish (zaxira).
 * Brauzer bo'sh natija qaytarsa yoki xato bersa, lekin o'quvchi gapirgan bo'lsa (spokeHint),
 * o'sha yozuv AI'ga yuboriladi va keyingi replikalar to'g'ridan-to'g'ri AI bilan aniqlanadi.
 * Natijada hech bir replika yo'qolmaydi, ishlaydigan brauzerda esa kechikish qo'shilmaydi.
 */
export class HybridStt implements Stt {
  private web = new WebSpeechStt();
  private cloud: CloudStt;
  private broken = false;
  private settled = false;
  onPartial?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (e: SttError, message?: string) => void;
  /** Tashqaridan: shu replika davomida nutq eshitildimi (mikrofon darajasi bo'yicha). */
  spokeHint: () => boolean = () => false;
  onDegrade?: () => void;

  constructor(stream: () => MediaStream | null) {
    this.cloud = new CloudStt(stream);
    this.web.onPartial = (t) => this.onPartial?.(t);
    this.web.onFinal = (t) => {
      if (this.settled) return;
      if (t.trim() || !this.spokeHint()) {
        this.settled = true;
        this.cloud.abort();
        this.onFinal?.(t);
      } else this.fallback();
    };
    this.web.onError = (e, m) => {
      if (this.settled) return;
      if (e === 'too-long') return this.onError?.(e, m);
      this.fallback();
    };
    this.cloud.onPartial = () => undefined;
    this.cloud.onFinal = (t) => {
      if (this.settled) return;
      this.settled = true;
      this.onFinal?.(t.text);
    };
    this.cloud.onError = (e, m) => {
      if (this.settled) return;
      this.settled = true;
      this.onError?.(e, m);
    };
  }

  get kind(): 'browser' | 'cloud' {
    return this.broken ? 'cloud' : 'browser';
  }

  private fallback() {
    if (!this.broken) {
      this.broken = true;
      this.onDegrade?.();
    }
    this.onPartial?.('');
    this.cloud.stop(); // yozuv AI'ga yuboriladi
  }

  start(lang: string) {
    this.settled = false;
    this.cloud.start(lang);
    if (!this.broken) this.web.start(lang);
  }

  stop() {
    if (this.broken) this.cloud.stop();
    else this.web.stop();
  }

  abort() {
    this.settled = true;
    this.web.abort();
    this.cloud.abort();
  }
}
