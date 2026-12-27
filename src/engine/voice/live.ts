// Gemini Live: real vaqtli ovozli suhbat. Brauzer to'g'ridan-to'g'ri Gemini bilan WebSocket orqali gaplashadi
// (server bergan bir martalik token bilan — API kalit brauzerga chiqmaydi). Mikrofon: PCM16 16 kHz,
// Vivi ovozi: PCM16 24 kHz. Gapni bo'lish, subtitrlar (transkripsiya), taymer va suhbat yozuvi.
import type { CharacterId, ExplainLang, RoleId } from '../../data/characters';
import type { InputMode, SessionRecord } from './prefs';
import { FluencyMeter } from './fluency';
import { VoiceMeter, voiceLevel } from './level';
import { quietMs } from './mic';
import { giveStream, takeStream } from './stream';
import { moodFromText } from '../../shared/mood';
import { displayText, talkStats } from './markers';
import { NEUTRAL_VIVI_CUE, validateViviCue, type ViviCue } from '../../shared/vivi-cue';
import type { SttResult } from './stt-result';
import { askForAiConsent } from '../../state/ai-consent';
import { gainOf } from './volume';
import { correction, heardAs, heardWrong } from './heard';

/** Live cue data uses the same strict versioned semantic contract as the rest of the app. */
export type LiveCue = ViviCue;

export type LivePhase = 'connecting' | 'listening' | 'speaking' | 'ended';

export interface LiveSnap {
  phase: LivePhase;
  turns: { role: 'user' | 'tutor'; text: string }[];
  liveUser: string;
  liveTutor: string;
  elapsedMs: number;
  limitMs: number;
  muted: boolean;
  error: string | null;
  endReason: 'user' | 'limit' | 'error' | null;
  /** Aloqa umuman o'rnatilmadi (sozlama qabul qilinmadi) — oddiy ovozli suhbatga o'tish mumkin. */
  neverConnected: boolean;
  /** Suhbat o'rtasida jonli aloqa tiklanmadi — shu suhbat oddiy rejimda davom etishi mumkin. */
  dropped: boolean;
  cue: LiveCue;
  /** O'quvchi hozir gapiryapti (ilova aniqlagan). */
  userTalking: boolean;
  /** O'quvchi gapirib bo'ldi, ustoz ovozi hali kelmadi. */
  thinking: boolean;
}

export interface ReviewedLiveTranscript {
  readonly sttResult: SttResult;
  readonly confirmedText: string;
  readonly userConfirmed: boolean;
}

export interface LiveOptions {
  character: CharacterId;
  role: RoleId;
  customRole: string;
  explicit: boolean;
  lang: ExplainLang;
  inputMode: InputMode;
  /** '' — xarakterga mos ovoz. */
  voiceId?: string;
  /** Ustoz ovozining balandligi, 0.1–1. */
  volume?: number;
  context: () => unknown;
  /** Oddiy suhbatdan o'tilganda: shu suhbatning avvalgi gaplari. */
  carry?: { role: 'user' | 'tutor'; text: string }[];
  /** Must be created only after the learner explicitly reviews and confirms a Cloud STT result. */
  reviewedTranscript?: ReviewedLiveTranscript;
}

/** Suhbat davomida almashtirsa bo'ladigan sozlamalar. Ovoz, xarakter va mavzu almashganda aloqa yangi ko'rsatma bilan qayta ochiladi. */
export type LiveTuning = Partial<Pick<LiveOptions, 'character' | 'role' | 'customRole' | 'explicit' | 'voiceId' | 'volume' | 'inputMode' | 'lang'>>;
type Token = { token?: string; wsUrl?: string; minutes?: number; session?: string; model?: string; setup?: unknown; code?: string; message?: string };

/** Uzilgan aloqa shu suhbatda necha marta o'zi tiklanadi. */
const MAX_RESUMES = 4;
/** Uzilishda saqlanadigan ovoz: ~60 soniya. */
const KEPT_CHUNKS = 1400;
/** Google sessiyani yopishidan oldin ogohlantiradi (goAway): gap tugashini shuncha kutamiz. */
const RESUME_WAIT_MS = 6000;
/** Ketma-ket shuncha marta tiklanmasa (yoki Google limiti tugasa) — kutib o'tirmasdan oddiy rejimga o'tiladi. */
const MAX_BROKEN = 2;
/** Google shu modelni cheklagan yoki qabul qilmagan (kvota, sozlama, model band): keyingi model bilan darhol davom etiladi. */
const MODEL_DOWN = new Set([1007, 1008, 1011, 1013]);
/** Bitta suhbatda model ko'pi bilan shuncha marta almashadi. */
const MAX_SWAPS = 4;
const RECAP_FROM = 12, RECAP_EVERY = 8, RECAP_FRESH = 6, RECAP_CHARS = 700;

/** O'quvchining eski gaplari bitta qisqa eslatmada: boshi (ism, maqsad) va oxiri qoladi. */
export function recapText(turns: readonly { role: string; text: string }[]): string {
  const old = turns.slice(0, -RECAP_FRESH).filter((t) => t.role === 'user').map((t) => t.text.trim().slice(0, 90)).filter(Boolean).join(' / ');
  if (!old) return '';
  const half = RECAP_CHARS / 2;
  return `[ESLATMA: javob berma] O'quvchi bu suhbatda avval aytgan: ${old.length > RECAP_CHARS ? `${old.slice(0, half)} … ${old.slice(-half)}` : old}`;
}
/** Vaqt tugaganda gap o'rtasida uzilmaydi: joriy gap tugashini ko'pi bilan shuncha kutamiz (token yana 1 daqiqa yashaydi). */
const LIMIT_GRACE_MS = 8000;
/** O'quvchi gapirib bo'lgach ustoz ovozi shuncha vaqtda kelmasa — savol qayta beriladi, keyin aloqa yangilanadi. */
export const LIVE_REPLY_MS = 9000;
/** Shuncha jimlikdan keyin gap tugagan hisoblanadi (uzun gapda biroz ko'proq kutiladi). Shoshilsa — tomchini bosadi. */
const LIVE_END_MS = 480;
/** Tuyg'u chaqiruviga javob shuncha kutiladi: ovoz boshlansa — jim tasdiq, boshlanmasa — «davom et» tasdig'i. */
const TOOL_WAIT_MS = 600;

/** Eski server javobi uchun zaxira; odatda manzilni server beradi (wsUrl). */
const WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained';
const CONNECT_TIMEOUT_MS = 12_000;

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Int16Array {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const u8 = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Int16Array(buf, 0, Math.floor(bin.length / 2));
}

/** Float32 [-1,1] → PCM16, kerak bo'lsa 16 kHz ga kamaytirib. */
function toPcm16(input: Float32Array, fromRate: number): Uint8Array {
  const ratio = fromRate / 16000;
  const len = Math.floor(input.length / ratio);
  const out = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    // Oyna bo'yicha o'rtacha (oddiy past chastotali filtr) — 48 kHz → 16 kHz da shovqin/buzilish bo'lmasin.
    const a = Math.floor(i * ratio);
    const b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b && j < input.length; j++) sum += input[j];
    const v = sum / (b - a);
    out[i] = Math.max(-1, Math.min(1, v)) * 0x7fff;
  }
  return new Uint8Array(out.buffer);
}

export class LiveSession {
  snap: LiveSnap;
  onUpdate?: (s: LiveSnap) => void;
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private ctxIn: AudioContext | null = null;
  private proc: ScriptProcessorNode | null = null;
  private ctxOut: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private nextTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private timer = 0;
  private connectTimer = 0;
  private raf = 0;
  private meter: VoiceMeter | null = null;
  /** Har ulanishda oshadi: eski aloqaning kechikkan xabarlari e'tiborsiz qoladi. */
  private epoch = 0;
  /** To'xtatilgan javobning kechikib kelayotgan qismi o'tkazib yuboriladi (navbat tugaguncha). */
  private quiet = false;
  private resumes = 0;
  private broken = 0;
  private replyTimer = 0;
  private asked = 0;
  private toolTimer = 0;
  private pendingTools: { id: string; name: string }[] = [];
  /** Ustoz shu javobida o'zi tuyg'u tanladimi, ovozi boshlandimi. */
  private reply = { mood: false, audio: false };
  private resumeAt = 0;
  private next: 'start' | 'resume' | 'switch' = 'start';
  /** Javobi hali kelmagan oxirgi gapning ovozi: aloqa uzilsa, qayta ulangach o'zi yuboriladi. */
  private kept: Uint8Array[] = [];
  private hold: { talking: boolean; ptt: boolean } | null = null;
  private readonly fluency = new FluencyMeter();
  private startedAt = 0;
  /** Shu ulanishning modeli; shu suhbatda ishlamaganlari va serverga aytiladigani. */
  private model = '';
  private skip = new Set<string>();
  private busy: { busy?: string; why?: number } = {};
  private swaps = 0;
  private recapAt = 0;
  /** Serverdagi vaqt hisobi uchun: shu ulanishning id'si. */
  private session = '';
  private speakingMs = 0;
  /** Google hisoblagan kirish tokenlari — serverga suhbat oxirida faqat sonlar boradi (limitni hisoblash uchun). */
  private use = { n: 0, sum: 0, max: 0 };
  private readonly id = `live-${Date.now()}`;

  constructor(private o: LiveOptions) {
    this.snap = { phase: 'connecting', turns: [...(o.carry ?? [])], liveUser: '', liveTutor: '', elapsedMs: 0, limitMs: 5 * 60_000, muted: false, error: null, endReason: null, neverConnected: false, dropped: false, cue: { ...NEUTRAL_VIVI_CUE }, userTalking: false, thinking: false };
    if (o.carry?.length) this.next = 'resume';
  }

  private set(p: Partial<LiveSnap>) {
    this.snap = { ...this.snap, ...p };
    this.onUpdate?.(this.snap);
  }

  private askToken = () => fetch('./api/live/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      scenario: this.o.role,
      message: '[SUHBAT BOSHLANDI] jonli suhbat',
      character: this.o.character,
      voice: this.o.voiceId ?? '',
      lang: this.o.lang,
      customRole: this.o.customRole,
      explicit: this.o.explicit,
      react: false, // tuyg'u funksiyasi har javobdan oldin qo'shimcha bir borib-kelish qilardi: endi ohang gapning o'zidan olinadi (moodFromSpeech)
      vad: 'manual',
      history: this.snap.turns.slice(-8).map((t) => ({ role: t.role, text: t.text.slice(0, 600) })),
      context: this.o.context(),
      skip: [...this.skip],
      ...this.busy,
    }),
  });

  private async token(): Promise<Token | null> {
    try {
      // Tarmoq bir lahza uzilsa — bir marta qayta uriniladi.
      const r = await this.askToken().catch(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return this.askToken();
      });
      const tok = (await r.json().catch(() => ({}))) as Token;
      const limited = tok.code === 'voice_limit' || tok.code === 'daily_limit';
      if (!askForAiConsent(tok.code) && r.status >= 500) { if (this.startedAt) this.drop(); else this.failConnect(); return null; }
      if (!r.ok || !tok.token) { this.fail(tok.message ?? "Jonli rejimga ulanib bo'lmadi.", limited ? 'limit' : 'error'); return null; }
      this.session = tok.session ?? '';
      this.model = tok.model ?? '';
      this.busy = {};
      return tok;
    } catch {
      this.fail("Internetga ulanib bo'lmadi.");
      return null;
    }
  }

  async start() {
    // Avval ruxsat (AI roziligi) tekshiriladi, mikrofon faqat shundan keyin ochiladi
    const tok = await this.token();
    if (!tok || this.snap.phase === 'ended') return;
    this.set({ limitMs: (tok.minutes ?? 5) * 60_000 });
    try {
      this.stream = await takeStream();
    } catch {
      return this.fail('Mikrofonga ruxsat berilmadi.');
    }
    if (this.over()) return giveStream(this.stream); // ruxsat oynasi turganda ekran yopilgan
    // Qurilmaning o'z chastotasi (ba'zi telefonlar majburiy 24 kHz ni qo'llamaydi); bufer 24 kHz — brauzer o'zi o'giradi.
    this.ctxOut = new AudioContext();
    this.gain = this.ctxOut.createGain();
    this.analyser = this.ctxOut.createAnalyser();
    this.analyser.fftSize = 512;
    this.gain.gain.value = gainOf(this.o.volume);
    // Og'iz harakati balandlikka bog'liq emas: o'lchov sozlagichdan oldin.
    this.analyser.connect(this.gain);
    this.gain.connect(this.ctxOut.destination);

    // Sahifa yopilsa ham suhbat to'g'ri tugaydi (va hisobot yuboriladi).
    window.addEventListener('pagehide', () => this.end('user'), { once: true });
    this.connect(tok);
  }

  private over = () => this.snap.phase === 'ended';

  private connect(tok: Token) {
    const epoch = ++this.epoch;
    const mine = () => epoch === this.epoch && !this.over();
    const base = tok.wsUrl?.startsWith('wss://generativelanguage.googleapis.com/') ? tok.wsUrl : WS_URL;
    const ws = new WebSocket(`${base}?access_token=${encodeURIComponent(tok.token ?? '')}`);
    this.ws = ws;
    let open = false;
    ws.onopen = () => ws.send(JSON.stringify({ setup: tok.setup }));
    ws.onmessage = (ev) => { open = true; if (mine()) void this.onMessage(ev, mine); };
    // Google javob bermay qolsa, «Ulanmoqda…»da abadiy turib qolmaydi.
    clearTimeout(this.connectTimer);
    this.connectTimer = window.setTimeout(() => { if (mine()) this.lost(); }, CONNECT_TIMEOUT_MS);
    ws.onerror = () => { if (mine() && !open) this.lost(); };
    ws.onclose = (e) => {
      if (!mine()) return;
      if (e.code === 1000 && this.startedAt && open) this.end('user');
      else this.lost(e.code, e.reason);
    };
  }

  /** Aloqa uzildi. Suhbat boshlanmagan bo'lsa — oddiy rejimga o'tiladi, boshlangan bo'lsa — to'xtagan joyidan o'zi davom etadi. */
  private lost(code = 0, reason = '') {
    if (this.over()) return;
    if (code) this.stats.errors.push(`ws:${code}`);
    if (this.startedAt && this.snap.elapsedMs >= this.snap.limitMs - 5000) return this.fail('Suhbat vaqti tugadi.', 'limit');
    // Model cheklandi yoki ochilmadi — suhbat uzilmaydi, keyingi model bilan davom etadi. Jim turgani uchun yopilgani bunga kirmaydi.
    if (this.model && ((MODEL_DOWN.has(code) && !/inactivity/i.test(reason)) || /quota|exhausted/i.test(reason)) && this.swaps++ < MAX_SWAPS) {
      this.skip.add(this.model);
      this.busy = { busy: this.model, why: code };
      return void this.reopen(this.startedAt ? 'resume' : 'first');
    }
    if (!this.startedAt) return this.failConnect();
    if (/quota|exhausted|billing/i.test(reason) || ++this.broken > MAX_BROKEN || this.resumes++ >= MAX_RESUMES) return this.drop();
    void this.reopen('resume');
  }

  /** Model ulangan, lekin ovoz bermayapti (Google'da bo'lib turadi): suhbat keyingi modelda davom etadi. */
  private silent() {
    if (!this.model || this.swaps++ >= MAX_SWAPS) return this.lost();
    this.stats.errors.push('silent');
    this.skip.add(this.model);
    this.busy = { busy: this.model, why: 0 };
    void this.reopen('resume');
  }

  /**
   * Google eski ovozni siqib tashlaydi, ustoz esa suhbat boshida aytilganini (ism, maqsad) unutmasligi kerak:
   * har RECAP_EVERY gapda o'quvchining eski gaplari qisqa matn bo'lib qo'shiladi — ovozdan ancha arzon, javob ham so'ramaydi.
   */
  private recap() {
    const { turns } = this.snap;
    if (turns.length < RECAP_FROM || turns.length - this.recapAt < RECAP_EVERY) return;
    const text = recapText(turns);
    if (!text) return;
    this.recapAt = turns.length;
    this.ws?.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: false } }));
  }

  /** Jonli aloqa tiklanmadi: suhbat uzilmaydi — Talk uni shu joyidan oddiy rejimda davom ettiradi. */
  private drop() {
    this.set({ dropped: true });
    this.fail("Jonli aloqa uzildi — qayta urinib ko'ring.");
  }

  /** Yangi token bilan qayta ulanadi: mikrofon, vaqt va suhbat matni joyida qoladi, ustoz oxirgi gaplarni biladi. */
  private async reopen(how: 'resume' | 'switch' | 'first') {
    this.epoch++;
    this.resumeAt = 0;
    this.recapAt = 0; // yangi aloqa faqat oxirgi gaplarni biladi
    if (how !== 'first') this.next = how;
    clearTimeout(this.connectTimer);
    const old = this.ws;
    this.ws = null;
    try {
      old?.close(1000);
    } catch {
      /* allaqachon yopilgan */
    }
    // Gap o'rtasida yoki javobni kutayotganda uzilsa — hech narsa yo'qolmaydi (resend).
    this.hold = how === 'resume' && (this.vad.on || this.snap.thinking) ? { talking: this.vad.on, ptt: this.vad.ptt } : null;
    if (!this.hold) this.kept = [];
    if (this.hold?.talking) this.set({ liveUser: '' });
    this.vad.on = false;
    this.vad.ptt = false;
    this.vad.pre = [];
    this.fluency.turn(false);
    this.stopPlayback();
    this.flush();
    this.awaitReply(false);
    clearTimeout(this.toolTimer);
    this.pendingTools = [];
    this.set({ phase: 'connecting', userTalking: false, thinking: false });
    const at = this.epoch;
    const tok = await this.token();
    if (tok && at === this.epoch && !this.over()) this.connect(tok);
  }

  /** Uzilishda javobsiz qolgan gapni qayta yuboradi; o'quvchi hali gapirayotgan bo'lsa — o'sha gap davom etadi. */
  private resend(): boolean {
    const h = this.hold, last = this.snap.turns.at(-1), kept = this.kept;
    this.hold = null;
    if (!h) return false;
    if (!h.talking && last?.role === 'user') this.say(last.text);
    else if (kept.length) {
      this.ws?.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
      this.kept = [];
      for (const c of kept) this.sendAudio(c);
      if (h.talking) {
        Object.assign(this.vad, { on: true, ptt: h.ptt, quiet: 0 });
        this.fluency.turn(true);
        this.set({ userTalking: true });
        return true;
      }
      this.ws?.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
    } else return false;
    this.set({ thinking: true });
    this.awaitReply(true);
    return true;
  }

  /** Aytilib bo'lgan, lekin hali yozilmagan gaplarni suhbat matniga qo'shadi. */
  private flush() {
    if (this.snap.liveUser.trim()) this.pushSpoken();
    if (this.snap.liveTutor.trim()) this.pushTurn('tutor', this.snap.liveTutor.trim());
    this.set({ liveUser: '', liveTutor: '' });
  }

  /** Xarakter, ovoz, mavzu yoki gapirish usulini suhbat ichida almashtiradi. */
  tune(p: LiveTuning) {
    const before = this.o;
    this.o = { ...before, ...p };
    if (p.volume !== undefined && this.gain && this.ctxOut) this.gain.gain.setTargetAtTime(gainOf(p.volume), this.ctxOut.currentTime, 0.03);
    if (p.inputMode && p.inputMode !== before.inputMode) {
      if (this.vad.on) this.activity(false);
      this.vad.ptt = false;
      this.vad.pre = [];
    }
    const again = (['character', 'role', 'customRole', 'explicit', 'voiceId', 'lang'] as const).some((k) => (this.o[k] ?? '') !== (before[k] ?? ''));
    if (again && this.startedAt && !this.over()) void this.reopen('switch');
  }

  get tuning(): LiveOptions {
    return this.o;
  }

  /** Tayyor so'rov («Sekinroq ayting», «Misol keltiring») — gapirmasdan yuboriladi. */
  sendText(text: string) {
    const t = text.trim();
    if (!t || !this.ready()) return;
    if (this.vad.on) this.activity(false);
    this.vad.ptt = false;
    this.stopPlayback();
    this.flush();
    this.pushTurn('user', t);
    this.kept = [];
    this.set({ thinking: true });
    this.say(t);
    this.asked = 0;
    this.awaitReply(true);
  }

  private ready = () => !!this.ws && this.ws.readyState === WebSocket.OPEN && this.snap.phase !== 'connecting' && !this.over();
  private say(text: string) {
    this.ws?.send(JSON.stringify({ realtimeInput: { text } }));
  }

  private async onMessage(ev: MessageEvent, mine: () => boolean) {
    const raw = typeof ev.data === 'string' ? ev.data : await (ev.data as Blob).text();
    if (!mine()) return;
    let m: {
      setupComplete?: unknown;
      goAway?: unknown;
      usageMetadata?: { promptTokenCount?: number };
      toolCall?: { functionCalls?: { id: string; name: string; args?: Record<string, string> }[] };
      serverContent?: {
        modelTurn?: { parts?: { inlineData?: { data: string; mimeType?: string } }[] };
        outputTranscription?: { text?: string };
        inputTranscription?: { text?: string };
        interrupted?: boolean;
        turnComplete?: boolean;
      };
    };
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    this.stats.msgs++;
    const spent = m.usageMetadata?.promptTokenCount;
    if (spent) this.use = { n: this.use.n + 1, sum: this.use.sum + spent, max: Math.max(this.use.max, spent) };
    if (m.setupComplete) {
      clearTimeout(this.connectTimer);
      const first = !this.startedAt;
      if (first) {
        this.startedAt = Date.now();
        this.startMic();
        this.timer = window.setInterval(() => this.tick(), 500);
        this.loop();
      }
      this.heard = false;
      this.set({ phase: 'listening' });
      // Yangi suhbatda ustoz o'zi salomlashadi; almashtirilganda yangi xarakterida davom etadi; uzilishdan keyin jim kutadi.
      if (this.resend()) return;
      const how = this.next;
      if (how === 'resume' && this.snap.turns.length) return;
      const ask = how === 'switch' ? '[SOZLAMA ALMASHDI]' : '[SUHBAT BOSHLANDI]';
      this.say(ask);
      this.set({ thinking: true });
      // Qo'riqchi: ustoz ovozi kelmasa (odatda 1 soniyada keladi) — kutib o'tirmasdan keyingi model.
      window.setTimeout(() => {
        if (mine() && !this.heard) this.silent();
      }, 5000);
      return;
    }
    // Google sessiyani yopmoqchi: gap tugashi bilan uzilmasdan qayta ulanamiz.
    if (m.goAway) { this.resumeAt = Date.now() + RESUME_WAIT_MS; return; }
    if (m.toolCall?.functionCalls?.length) {
      this.stats.tools++;
      this.pendingTools.push(...m.toolCall.functionCalls.map((f) => ({ id: f.id, name: f.name })));
      if (this.reply.audio) this.answerTools();
      else {
        clearTimeout(this.toolTimer);
        this.toolTimer = window.setTimeout(() => { if (mine()) this.answerTools(); }, TOOL_WAIT_MS);
      }
      for (const f of m.toolCall.functionCalls) {
        try {
          this.react(f.args ?? {});
        } catch (e) {
          this.stats.errors.push(`react:${(e as Error).message}`.slice(0, 80));
        }
      }
      return;
    }
    const sc = m.serverContent;
    if (!sc) return;
    if (this.quiet) { if (sc.turnComplete || sc.interrupted) { this.quiet = false; this.reply = { mood: false, audio: false }; } return; }
    if (sc.interrupted) {
      // O'quvchi gapni bo'ldi — Vivi darhol jim bo'ladi.
      this.stopPlayback();
      if (this.snap.liveTutor) this.pushTurn('tutor', `${this.snap.liveTutor}…`);
      this.set({ liveTutor: '', phase: 'listening' });
    }
    for (const p of sc.modelTurn?.parts ?? [])
      if (p.inlineData?.data) {
        this.heard = true;
        this.broken = 0;
        this.asked = 0;
        this.kept = [];
        this.awaitReply(false);
        if (!this.reply.audio) {
          this.reply.audio = true;
          this.answerTools();
        }
        if (this.snap.thinking) this.set({ thinking: false });
        this.stats.audio++;
        this.play(fromBase64(p.inlineData.data));
      }
    if (sc.inputTranscription?.text) {
      // Vivi gapira boshlasa, o'quvchining gapi yakunlangan hisoblanadi.
      this.stats.heardUser = true;
      this.set({ liveUser: this.snap.liveUser + sc.inputTranscription.text });
      if (this.snap.liveUser.length < 400) this.guessCueOnce();
    }
    if (sc.outputTranscription?.text) {
      if (this.snap.liveUser.trim()) {
        this.pushSpoken();
        this.set({ liveUser: '' });
      }
      this.set({ liveTutor: this.snap.liveTutor + sc.outputTranscription.text });
      this.moodFromSpeech();
    }
    if (sc.turnComplete) {
      // Faqat tuyg'u chaqirildi-yu, gap aytilmadi: «davom et» tasdig'i yuboriladi va ovoz kutiladi.
      if (this.pendingTools.length && !this.reply.audio) return this.answerTools();
      this.flush();
      this.reply = { mood: false, audio: false };
      if (this.snap.thinking) this.set({ thinking: false });
      if (!this.vad.on) this.recap();
    }
  }

  /**
   * Tuyg'u chaqiruvini tasdiqlaydi. Ovoz allaqachon ketayotgan bo'lsa — jim (SILENT), aks holda ustoz gapini ikkinchi marta aytardi;
   * ovoz hali yo'q bo'lsa — WHEN_IDLE: model shu tasdiqdan keyin gapira boshlaydi.
   */
  private answerTools() {
    clearTimeout(this.toolTimer);
    const calls = this.pendingTools;
    this.pendingTools = [];
    if (!calls.length || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const scheduling = this.reply.audio ? 'SILENT' : 'WHEN_IDLE';
    this.ws.send(JSON.stringify({ toolResponse: { functionResponses: calls.map((f) => ({ ...f, response: { ok: true }, scheduling })) } }));
  }

  /** Ustoz tuyg'u tanlamasdan gapirsa — tuyg'u aytayotgan gapining o'zidan olinadi. */
  private moodFromSpeech() {
    if (this.reply.mood || this.snap.liveTutor.length < 8) return;
    const face = moodFromText(displayText(this.snap.liveTutor));
    if (face === 'neutral') return;
    this.reply.mood = true;
    this.set({ cue: Object.freeze({ state: 'speaking', face }) });
  }

  /** Qo'riqchi: savolga ovoz kelmasa — avval savol matn bilan qayta beriladi, bu ham yordam bermasa aloqa yangilanadi. */
  private awaitReply(on: boolean) {
    clearTimeout(this.replyTimer);
    if (!on) return;
    const at = this.epoch;
    this.replyTimer = window.setTimeout(() => {
      if (at !== this.epoch || this.over() || this.vad.on || this.sources.size) return;
      const said = this.snap.liveUser.trim() || (this.snap.turns[this.snap.turns.length - 1]?.role === 'user' ? this.snap.turns[this.snap.turns.length - 1]!.text : '');
      // Hech qanday so'z eshitilmagan — shovqin bo'lgan: tinglashda davom etamiz.
      if (!said) return this.set({ thinking: false });
      this.stats.errors.push('no_reply');
      if (this.asked++) return this.silent();
      this.say(said);
      this.awaitReply(true);
    }, LIVE_REPLY_MS);
  }

  // ---------- Gapni aniqlash (ilova tomonida) ----------
  // Ba'zi telefonlarda Gemini'ning avtomatik aniqlagichi nutqni sezmaydi, shuning uchun gap boshlanishi/tugashini
  // ilovaning o'zi aniqlaydi va activityStart/activityEnd yuboradi. «Bosib gapirish» tugmasi ham shu orqali ishlaydi.
  private vad = { on: false, ptt: false, floor: 0.01, loud: 0, quiet: 0, len: 0, pre: [] as Uint8Array[] };

  private keep(pcm: Uint8Array) {
    this.kept.push(pcm);
    if (this.kept.length > KEPT_CHUNKS) this.kept.shift();
  }

  private sendAudio(pcm: Uint8Array) {
    this.keep(pcm);
    this.ws?.send(JSON.stringify({ realtimeInput: { audio: { data: toBase64(pcm), mimeType: 'audio/pcm;rate=16000' } } }));
  }

  /** Gap boshlandi / tugadi — Gemini'ga signal. */
  private activity(start: boolean) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (start === this.vad.on) return;
    this.vad.on = start;
    this.vad.len = 0;
    this.vad.quiet = 0;
    this.asked = 0;
    if (start) this.quiet = false;
    this.awaitReply(!start);
    this.reply = { mood: false, audio: false };
    if (start) {
      this.kept = [];
      // Vivi gapirayotgan bo'lsa — darhol jim bo'ladi (gapni bo'lish).
      if (this.sources.size) {
        this.stopPlayback();
        if (this.snap.liveTutor) this.pushTurn('tutor', `${this.snap.liveTutor}…`);
        this.set({ liveTutor: '' });
      }
      this.ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
      // Gap boshi kesilib qolmasin: oxirgi ~0.4 s ni ham yuboramiz.
      for (const c of this.vad.pre) this.sendAudio(c);
      this.vad.pre = [];
    } else {
      this.ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
      void this.rewrite([...this.kept]);
    }
    this.fluency.turn(start);
    this.set({ userTalking: start, thinking: !start });
  }

  private vadStep(rms: number, chunkMs: number, pcm: Uint8Array) {
    const v = this.vad;
    this.fluency.step(rms > Math.max(0.012, v.floor * 2.6), chunkMs);
    // PTT must never be activated by microphone level (including speaker echo).
    // Audio is sent only after the user explicitly toggles PTT on.
    if (this.o.inputMode === 'ptt') {
      // Shovqin darajasi bu rejimda ham o'lchanadi: pauzalar shundan ajratiladi.
      v.floor = rms < v.floor ? v.floor * 0.7 + rms * 0.3 : v.floor + (rms - v.floor) * 0.003;
      if (!v.on) return;
      this.sendAudio(pcm);
      v.len += chunkMs;
      return;
    }
    const playing = this.sources.size > 0;
    // Shovqin darajasi: tez pasayadi, sekin ko'tariladi.
    v.floor = rms < v.floor ? v.floor * 0.7 + rms * 0.3 : v.floor + (rms - v.floor) * 0.003;
    // Vivi gapirayotganda karnay ovozi mikrofonga tushmasligi uchun chegara balandroq.
    const thr = playing ? Math.max(0.07, v.floor * 7) : Math.max(0.014, v.floor * 3.2);
    if (v.on) {
      this.sendAudio(pcm);
      v.len += chunkMs;
      if (v.ptt) return;
      v.quiet = rms < thr * 0.75 ? v.quiet + chunkMs : 0;
      if (v.quiet > quietMs(v.len - v.quiet, LIVE_END_MS) || v.len > 45_000) this.activity(false);
      return;
    }
    v.pre.push(pcm);
    if (v.pre.length > Math.ceil(400 / chunkMs)) v.pre.shift();
    v.loud = rms > thr ? v.loud + chunkMs : 0;
    if (v.loud >= (playing ? 260 : 120)) this.activity(true);
  }

  /** Tomchi bir marta bosildi. */
  poke() {
    if (!this.ready()) return;
    if (this.vad.on) { this.vad.ptt = false; this.activity(false); return; }
    if (this.sources.size) return this.hush();
    if (this.o.inputMode === 'ptt') return this.togglePushToTalk();
    this.toggleMute();
  }

  /** Bosib turilgan paytda jimlik gapni tugatmaydi: faqat qo'yib yuborilganda yuboriladi. */
  press(on: boolean) {
    if (!this.ready()) return;
    if (on) {
      if (this.snap.muted) this.set({ muted: false });
      this.vad.ptt = true;
      if (!this.vad.on) this.activity(true);
    } else if (this.vad.ptt) {
      this.vad.ptt = false;
      if (this.vad.on) this.activity(false);
    }
  }

  /** Hori jim bo'ladi: shu javobning qolgan ovozi ham chalinmaydi. */
  private hush() {
    this.quiet = true;
    this.stopPlayback();
    if (this.snap.liveTutor.trim()) this.pushTurn('tutor', `${this.snap.liveTutor.trim()}…`);
    this.set({ liveTutor: '', phase: 'listening' });
  }

  /** Push-to-talk is click-to-toggle so a pointer release cannot cut speech off. */
  togglePushToTalk() {
    if (this.o.inputMode !== 'ptt' || this.snap.phase === 'ended' || this.snap.phase === 'connecting') return;
    if (this.vad.ptt) {
      this.vad.ptt = false;
      if (this.vad.on) this.activity(false);
      return;
    }
    if (this.snap.muted) this.set({ muted: false });
    // Do not leak audio captured before the user deliberately activates PTT.
    this.vad.pre = [];
    this.vad.ptt = true;
    if (!this.vad.on) this.activity(true);
  }

  /** Old Live function-call payloads are translated only at this strict semantic boundary. */
  private react(a: Record<string, string>) {
    const state = this.snap.phase === 'speaking' ? 'speaking' : this.snap.phase === 'listening' ? 'listening' : 'idle';
    const neutralize = () => this.set({ cue: { ...NEUTRAL_VIVI_CUE } });
    try {
      if (typeof a !== 'object' || a === null || Array.isArray(a)) return neutralize();
      const prototype = Object.getPrototypeOf(a) as object | null;
      if (prototype !== Object.prototype && prototype !== null) return neutralize();
      const keys = Reflect.ownKeys(a);
      if (keys.some((key) => typeof key !== 'string' || !['face', 'gesture'].includes(key))) return neutralize();
      const descriptors = Object.getOwnPropertyDescriptors(a) as Record<string, PropertyDescriptor>;
      if (keys.some((key) => !('value' in (descriptors[key as string] ?? {})))) return neutralize();
      const face = descriptors.face?.value;
      const gesture = descriptors.gesture?.value;
      if (typeof face !== 'string') return neutralize();
      const cue = validateViviCue({ state, face, ...(gesture !== undefined && gesture !== 'none' ? { action: gesture } : {}) });
      this.reply.mood = cue.face !== 'neutral';
      this.set({ cue });
    } catch {
      this.set({ cue: { ...NEUTRAL_VIVI_CUE } });
    }
  }

  private guessed = '';
  private heard = false;
  /** Texnik hisobot (shaxsiy ma'lumotsiz) — telefonlarda nosozlikni topish uchun. */
  private stats = { msgs: 0, audio: 0, tools: 0, micChunks: 0, micPeak: 0, heardUser: false, errors: [] as string[], rateIn: 0, rateOut: 0, outState: '' };
  private guessCueOnce() {
    // Bir gapda bir marta: o'quvchi ChatGPT'ni tilga olsa — rashk (model chaqirmasa ham).
    const u = this.snap.liveUser;
    if (this.guessed && u.startsWith(this.guessed)) return;
    if (/(chatgpt|chat gpt|duolingo)/i.test(u)) {
      this.guessed = u;
      this.react({ face: 'surprised', gesture: 'head_tilt' });
    }
  }

  private pushTurn(role: 'user' | 'tutor', text: string) {
    this.set({ turns: [...this.snap.turns, { role, text }].slice(-60) });
  }

  /**
   * O'quvchining gapini o'zimiz ham yozamiz. Yozuv ekranda to'g'rilanadi; Google gapni butunlay boshqacha eshitgan
   * bo'lsa (o'zbekchani nemischa yoki turkcha deb), xato javob to'xtaydi va model aslida aytilgan gapga javob beradi.
   */
  private spoken: { text: string | null; google: string; turn: LiveSnap['turns'][number] | null } = { text: null, google: '', turn: null };
  private pushSpoken() {
    const s = this.spoken;
    s.google = this.snap.liveUser;
    this.pushTurn('user', s.text ?? this.snap.liveUser.trim());
    s.turn = this.snap.turns[this.snap.turns.length - 1] ?? null;
    this.correct(s);
  }
  private async rewrite(chunks: Uint8Array[]) {
    const mine: typeof this.spoken = (this.spoken = { text: null, google: '', turn: null });
    if (this.o.lang !== 'uz') return;
    const text = await heardAs(chunks, displayText(this.snap.turns.filter((t) => t.role === 'tutor').pop()?.text ?? ''));
    if (!text) return;
    mine.text = text;
    if (mine.turn) this.set({ turns: this.snap.turns.map((t) => (t === mine.turn ? (mine.turn = { ...t, text }) : t)) });
    this.correct(mine);
  }
  private correct(s: typeof this.spoken) {
    if (!s.text || !s.google || s !== this.spoken || this.vad.on || !this.ready() || !heardWrong(s.google, s.text)) return;
    s.google = ''; // bir gap bir marta tuzatiladi
    this.stats.errors.push('misheard');
    // Model hali gapirayotgan bo'lsa, xato javobning qolgani ham chalinmaydi.
    this.quiet = this.reply.audio;
    this.stopPlayback();
    const at = s.turn ? this.snap.turns.indexOf(s.turn) : -1;
    this.set({ liveTutor: '', thinking: true, ...(at >= 0 ? { turns: this.snap.turns.slice(0, at + 1) } : {}) });
    // Oddiy matn modelni o'zi to'xtatadi (sinov 2026-12-27: 0,9 s da yangi javob). activityStart/End ichida yuborilsa ulanish 1007 bilan uziladi.
    this.say(correction(s.text));
    this.asked = 0;
    this.awaitReply(true);
  }

  private startMic() {
    if (!this.stream) return;
    // Mikrofon qurilmaning o'z chastotasida; 16 kHz ga toPcm16 o'giradi.
    this.ctxIn = new AudioContext();
    this.stats.rateIn = this.ctxIn.sampleRate;
    this.stats.rateOut = this.ctxOut?.sampleRate ?? 0;
    void this.ctxIn.resume().catch(() => undefined);
    const src = this.ctxIn.createMediaStreamSource(this.stream);
    const proc = this.ctxIn.createScriptProcessor(2048, 1, 1);
    const rate = this.ctxIn.sampleRate;
    const chunkMs = (2048 / rate) * 1000;
    proc.onaudioprocess = (e) => {
      const ch = e.inputBuffer.getChannelData(0);
      // Qayta ulanayotganda ham o'quvchining gapi yozib boriladi; ulanish tayyor bo'lmaguncha hech narsa yuborilmaydi.
      if (!this.ready()) { if (this.hold?.talking && !this.snap.muted) this.keep(toPcm16(ch, rate)); return; }
      let peak = 0;
      let sq = 0;
      for (let i = 0; i < ch.length; i += 4) {
        const a = Math.abs(ch[i]);
        if (a > peak) peak = a;
        sq += ch[i] * ch[i];
      }
      const rms = Math.sqrt(sq / (ch.length / 4));
      voiceLevel.setMic(this.snap.muted || (this.o.inputMode === 'ptt' && !this.vad.on) ? 0 : Math.min(1, peak * 2.5));
      this.stats.micPeak = Math.max(this.stats.micPeak, peak);
      this.stats.micChunks++;
      if (this.snap.muted) {
        if (this.vad.on && !this.vad.ptt) this.activity(false);
        return;
      }
      if (peak > 0.04 && this.vad.on) this.speakingMs += chunkMs;
      const pcm = toPcm16(ch, rate);
      this.vadStep(rms, chunkMs, pcm);
    };
    src.connect(proc);
    proc.connect(this.ctxIn.destination);
    this.proc = proc;
  }

  private play(pcm: Int16Array) {
    const ctx = this.ctxOut;
    if (!ctx || !this.analyser || !pcm.length) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const buf = ctx.createBuffer(1, pcm.length, 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(this.analyser);
    const at = Math.max(ctx.currentTime + 0.03, this.nextTime);
    s.start(at);
    this.nextTime = at + buf.duration;
    this.sources.add(s);
    s.onended = () => this.sources.delete(s);
    if (this.snap.phase !== 'speaking') this.set({ phase: 'speaking' });
  }

  private stopPlayback() {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* allaqachon tugagan */
      }
    }
    this.sources.clear();
    this.nextTime = 0;
  }

  private loop() {
    this.meter = this.analyser && this.ctxOut ? new VoiceMeter(this.analyser, this.ctxOut.sampleRate) : null;
    const step = () => {
      if (this.over()) return;
      const playing = this.ctxOut ? this.nextTime > this.ctxOut.currentTime : false;
      const v = playing ? this.meter?.read(performance.now()) : undefined;
      voiceLevel.setOut(v?.level ?? 0, v?.shape);
      const phase: LivePhase = playing ? 'speaking' : 'listening';
      if (this.snap.phase !== 'connecting' && phase !== this.snap.phase) this.set({ phase });
      if (this.resumeAt && this.snap.phase !== 'connecting' && ((!playing && !this.vad.on && !this.snap.thinking) || Date.now() > this.resumeAt)) void this.reopen('resume');
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private tick() {
    const elapsedMs = Date.now() - this.startedAt;
    this.set({ elapsedMs });
    if (elapsedMs < this.snap.limitMs) return;
    const talking = this.snap.phase === 'speaking' || this.vad.on || this.snap.thinking;
    if (!talking || elapsedMs >= this.snap.limitMs + LIMIT_GRACE_MS) this.end('limit');
  }

  toggleMute() {
    const muted = !this.snap.muted;
    if (muted) {
      this.vad.pre = [];
      this.vad.ptt = false;
      if (this.vad.on) this.activity(false);
    }
    voiceLevel.setMic(0);
    this.set({ muted });
  }

  /** Jonli rejim ochilmadi: xabar beramiz, VoiceHub oddiy ovozli suhbatni boshlaydi. */
  private failConnect() {
    if (this.snap.phase === 'ended') return;
    this.set({ neverConnected: true });
    this.fail('Jonli rejim ulanmadi — oddiy ovozli suhbatga o‘tamiz.');
  }

  private fail(message: string, reason: 'error' | 'limit' = 'error') {
    this.set({ error: message });
    this.end(reason);
  }

  end(reason: 'user' | 'limit' | 'error' = 'user') {
    if (this.snap.phase === 'ended') return;
    try {
      const body = JSON.stringify({
        event: 'live_end', reason, error: this.snap.error, secs: Math.round(this.snap.elapsedMs / 1000), ...this.stats,
        micPeak: Math.round(this.stats.micPeak * 1000) / 1000, outState: this.ctxOut?.state, ua: navigator.userAgent.slice(0, 120),
      });
      navigator.sendBeacon?.('./api/client-log', new Blob([body], { type: 'application/json' }));
    } catch {
      /* hisobot yetmasa ham bo'ladi */
    }
    this.release();
    clearInterval(this.timer);
    clearTimeout(this.connectTimer);
    clearTimeout(this.replyTimer);
    clearTimeout(this.toolTimer);
    cancelAnimationFrame(this.raf);
    this.flush();
    this.epoch++;
    try {
      this.ws?.close(1000);
    } catch {
      /* e'tiborsiz */
    }
    this.ws = null;
    this.proc?.disconnect();
    giveStream(this.stream);
    this.stopPlayback();
    void this.ctxIn?.close().catch(() => undefined);
    void this.ctxOut?.close().catch(() => undefined);
    voiceLevel.reset();
    this.set({ phase: 'ended', endReason: reason, thinking: false, userTalking: false });
  }

  /** Server faqat ulangan vaqtni yechishi uchun suhbat tugaganini bildiradi (sahifa yopilayotganda ham yetib boradi). */
  private release() {
    if (!this.session) return;
    const body = new Blob([JSON.stringify({ session: this.session, use: [this.use.n, this.use.sum, this.use.max, Math.round(this.snap.elapsedMs / 1000)] })], { type: 'application/json' });
    this.session = '';
    try {
      if (!navigator.sendBeacon?.('./api/live/end', body)) void fetch('./api/live/end', { method: 'POST', body, keepalive: true }).catch(() => undefined);
    } catch {
      /* xabar bormasa, server berilgan vaqtni to'liq ishlatilgan deb hisoblaydi */
    }
  }

  record(): SessionRecord {
    const userTurns = this.snap.turns.filter((t) => t.role === 'user').map((t) => t.text);
    return {
      id: this.id,
      at: this.startedAt || Date.now(),
      character: this.o.character,
      role: this.o.role,
      durationMs: this.snap.elapsedMs,
      speakingMs: this.speakingMs,
      stats: talkStats(userTurns),
      numbers: this.fluency.read(),
      turns: this.snap.turns,
      feedback: undefined,
    };
  }
}
