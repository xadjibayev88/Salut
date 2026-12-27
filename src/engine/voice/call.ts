// Ovozli suhbat boshqaruvchisi (React'dan mustaqil). Bosqichlar:
//   connecting → ready ⇄ user (gapiryapti) → thinking → speaking → ready … → ended
// Qotmaslik uchun: hamma narsa asinxron va bekor qilinadigan; birinchi gap tayyor bo'lishi bilan ovoz;
// keyingi gap ovozi oldindan yuklanadi; tarmoq uzilsa bir marta avtomatik qayta urinadi.
import { ROLES, type CharacterId, type ExplainLang, type RoleId } from '../../data/characters';
import { greetIn } from '../../data/greet';
import { answerLang, displayText, SentenceSplitter, talkStats } from './markers';
import { FluencyMeter } from './fluency';
import { voiceLevel } from './level';
import { Mic, type MicError } from './mic';
import { ReplyStream } from './reply';
import { cloudSttSupported, CloudStt, type Clip, type ReviewedStt, type SttError, type SttResult } from './stt';
import { TtsQueue } from './tts';
import { moodFromText, moodOf } from '../../shared/mood';
import { NEUTRAL_VIVI_CUE, validateViviCue, type ViviCue, type ViviCueFace } from '../../shared/vivi-cue';
import type { InputMode, SessionRecord, SttEngine } from './prefs';
import { clampVolume } from './volume';
import { askForAiConsent } from '../../state/ai-consent';

/**
 * Javob shuncha kutiladi, keyin savol bir marta o'zi qayta yuboriladi (server sekin modelni 3 s dan keyin boshqasi bilan almashtiradi,
 * shuning uchun bundan uzoq jimlik — tiqilib qolgan so'rov). Ikkinchi urinish uzunroq: serverning butun rejasini qamraydi.
 */
export const VOICE_REPLY_WATCHDOG_MS = 16_000;
export const VOICE_RETRY_WATCHDOG_MS = 26_000;
/** Bitta so'rovli yo'lda birinchi gap shuncha kutiladi, keyin o'sha yozuv eski yo'l bilan (avval matn, keyin javob) ketadi. */
export const TALK_WATCHDOG_MS = 9_000;
/** Bitta gapda javob shuncha marta oldindan so'raladi: o'ylab-o'ylab gapirsa, bepul limit behuda ketmasin. */
const MAX_EARLY = 2;
/** Shuncha marta ishlamasa, suhbat oxirigacha eski yo'l. */
const MAX_TALK_FAILS = 2;
/** Qayta urinish foydasiz bo'lgan xatolar: limit, rozilik, mavzu, sozlama. */
const FINAL_CODES = new Set(['ai_consent_required', 'voice_limit', 'daily_limit', 'ai_quota_exhausted', 'rate_limited', 'rate', 'blocked', 'config', 'auth', 'origin', 'bad_request', 'ai_kill_switch']);

export type Phase = 'connecting' | 'ready' | 'user' | 'review' | 'thinking' | 'speaking' | 'ended';
export type Notice =
  | 'weak'
  | 'reconnecting'
  | 'turnFailed'
  | 'nudgeSilence'
  | 'nudgeNoise'
  | 'tooLong'
  | 'ttsQuota'
  | 'sttFailed'
  | 'upstream'
  | 'rateLimited'
  | null;

export interface VoiceConfig {
  ai: boolean;
  stt: boolean;
  /** Server ovozli savolga bitta so'rovda, oqim bilan javob bera oladi. */
  talk?: boolean;
  tts: 'elevenlabs' | 'browser' | 'text';
  audioTags: boolean;
  /** Server o'zbekcha gapni o'zi o'qiy oladi. */
  uzVoice?: boolean;
  voices: { id: string; name: string }[];
  sessionMinutes: number;
  cooldownMinutes: number;
  /** Bepul: soatiga necha daqiqa (Super — null). */
  talkPerHour?: number | null;
  /** Bugun qolgan bepul xabarlar (Super — null). */
  messagesLeft?: number | null;
  messagesPerDay?: number | null;
  premium?: boolean;
  /** Gemini Live mavjudmi. */
  live?: boolean;
  /** Jonli rejimda shu soatda qolgan daqiqalar. */
  liveMinutes?: number;
  /** Jonli rejim: bir soatda jami necha daqiqa. */
  livePerHour?: number;
  /** Jonli vaqt necha ms dan keyin yangilanadi (0 — hali ishlatilmagan). */
  liveResetInMs?: number;
  /** Shu qurilma soati bo'yicha yangilanish vaqti (liveResetInMs dan hisoblanadi). */
  liveResetAt?: number;
  /** Reklama ko'rib olinadigan qo'shimcha daqiqalar (bugun qolgan soni). */
  rewardsLeft?: number;
  rewardMinutes?: number;
  /** Ovoz manbai: Super — ElevenLabs (Dilzoda), bepul — Gemini ovozi. */
  ttsTier?: 'elevenlabs' | 'gemini' | 'browser' | 'text';
}

export interface CallOptions {
  character: CharacterId;
  role: RoleId;
  customRole: string;
  /** Senzurasiz rejim (18+). */
  explicit?: boolean;
  lang: ExplainLang;
  voiceId: string;
  inputMode: InputMode;
  /** Gapirilgan matnni tasdiqlash oynasisiz darhol yuborish (sukut bo'yicha yoqilgan). */
  autoSend?: boolean;
  stt: SttEngine;
  micLang: string;
  /** Mikrofon tili «Avto»: Vivi javobiga qarab o'zi almashadi. */
  autoMic?: boolean;
  rate: number;
  /** Ustoz ovozining balandligi, 0.1–1. */
  volume?: number;
  name: string;
  context: () => unknown;
  config: VoiceConfig;
  /** Jonli rejimdan o'tilganda: shu suhbatning avvalgi gaplari. Qayta salomlashmaydi. */
  carry?: { role: 'user' | 'tutor'; text: string }[];
}

/** Suhbat davomida almashtirsa bo'ladigan sozlamalar. */
export type CallTuning = Partial<Pick<CallOptions, 'character' | 'role' | 'customRole' | 'explicit' | 'voiceId' | 'inputMode' | 'rate' | 'volume' | 'lang'>>;

export interface Turn {
  id: string;
  role: 'user' | 'tutor';
  text: string;
}

export interface Snapshot {
  phase: Phase;
  /** Rasm effekti: so'nggi [[img:...]] (key — har safar yangidan chiqishi uchun). */
  image: { q: string; key: number } | null;
  partial: string;
  /** STT natijasi: Vivi'ga yuborishdan oldin tahrirlash uchun. */
  draft: string;
  /** Metadata-only result remains available through retry; it is never a submitted user turn. */
  sttResult: SttResult | null;
  retryAvailable: boolean;
  live: string;
  /** Validated semantic cue; never parsed from learner-facing text or executable markers. */
  cue: ViviCue;
  turns: Turn[];
  notice: Notice;
  noticeText: string;
  error: MicError | 'ai' | 'stt' | 'consent' | null;
  elapsedMs: number;
  limitMs: number;
  tired: boolean;
  sttKind: 'cloud' | null;
  micLang: string;
  /** Qo'lsiz rejimda mikrofon vaqtincha o'chirilgan. */
  muted: boolean;
  endReason: 'user' | 'limit' | 'error' | null;
}

/** Nutqni matnga aylantirish shundan cho'zilsa, o'quvchiga aloqa sekinligi aytiladi. */
const STT_SLOW_MS = 5_000;

const uid = () => Math.random().toString(36).slice(2, 10);
const GREET_CUE: ViviCue = Object.freeze({ state: 'speaking', face: 'happy', action: 'wave' });

export class VoiceCall {
  snap: Snapshot;
  private mic = new Mic();
  private stt: ReviewedStt | null = null;
  private tts: TtsQueue;
  private ac: AbortController | null = null;
  private turnStart = 0;
  private heardAt = 0;
  private readonly fluency = new FluencyMeter();
  private speakingMs = 0;
  private startedAt = 0;
  private timer = 0;
  private turnTimer = 0;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private sttSlow: ReturnType<typeof setTimeout> | undefined;
  private bargeIns: number[] = [];
  private finishing = false;
  private disposed = false;
  private requestSeq = 0;
  private responseWaitingForDrain = false;
  private draftSubmitted = false;
  private draftTurnId: string | null = null;
  /** Gap tugashini kutmasdan so'ralgan javob: o'quvchi davom etsa bekor bo'ladi. */
  private early: ReplyStream | null = null;
  private earlies = 0;
  private guess = 0;
  private talkFails = 0;
  /** Aytilayotgan, lekin suhbat matniga hali yozilmagan javob. */
  private unsaved = '';
  readonly id = uid();
  onUpdate?: (s: Snapshot) => void;
  onUserTurn?: () => void;

  constructor(private o: CallOptions) {
    this.tts = new TtsQueue(o.config.tts);
    this.tts.voiceId = o.voiceId;
    this.tts.character = o.character;
    this.tts.rate = o.rate;
    this.tts.volume = clampVolume(o.volume);
    this.tts.explainLang = o.lang;
    this.tts.audioTags = o.config.audioTags;
    this.tts.uzServer = !!o.config.uzVoice;
    // Bepul Gemini ovozida so'rovlar kam bo'lsin (daqiqalik limit) — gaplar birlashtiriladi.
    this.tts.merge = o.config.ttsTier === 'gemini';
    this.snap = {
      phase: 'connecting',
      image: null,
      partial: '',
      draft: '',
      sttResult: null,
      retryAvailable: false,
      live: '',
      cue: { ...NEUTRAL_VIVI_CUE },
      turns: [],
      notice: null,
      noticeText: '',
      error: null,
      elapsedMs: 0,
      limitMs: o.config.sessionMinutes * 60_000,
      tired: false,
      sttKind: null,
      micLang: o.micLang,
      muted: false,
      endReason: null,
    };
    this.tts.onSentence = () => this.set({ phase: 'speaking' });
    this.tts.onLevel = (l, shape) => voiceLevel.setOut(l, shape);
    this.tts.onDrain = () => {
      if (this.snap.phase === 'speaking' || (this.snap.phase === 'thinking' && this.responseWaitingForDrain)) {
        this.responseWaitingForDrain = false;
        this.toReady();
      }
    };
    // Gemini ovozi limiti tugasa TtsQueue telefon ovoziga o'tadi — suhbat uzilmaydi, xato ko'rsatilmaydi.
  }

  private set(p: Partial<Snapshot>) {
    if (this.disposed) return;
    this.snap = { ...this.snap, ...p };
    this.mic.guard = this.snap.phase === 'speaking';
    this.onUpdate?.(this.snap);
  }

  private notice(n: Notice, text = '', ms = 4500) {
    clearTimeout(this.noticeTimer);
    this.set({ notice: n, noticeText: text });
    if (n) this.noticeTimer = globalThis.setTimeout(() => this.set({ notice: null, noticeText: '' }), ms);
  }

  // ---------- Boshlash ----------

  async start() {
    this.tts.unlock();
    try {
      await this.mic.open();
    } catch (e) {
      return this.set({ error: (e as { code?: MicError }).code ?? 'unsupported', phase: 'ended', endReason: 'error' });
    }
    if (!this.o.config.ai) return this.set({ error: 'ai', phase: 'ended', endReason: 'error' });
    this.setupStt(this.o.stt);
    if (!this.stt) return this.set({ error: 'stt', phase: 'ended', endReason: 'error' });
    this.mic.onLevel = (l) => {
      const now = performance.now();
      const user = this.snap.phase === 'user';
      if (user) this.fluency.step(l > 0.24, now - this.heardAt);
      this.heardAt = now;
      voiceLevel.setMic(user ? l : 0);
    };
    this.mic.onSpeechStart = () => this.onVadStart();
    this.mic.onSpeechEnd = () => this.onVadEnd();
    this.mic.onPause = () => void this.askEarly();
    this.mic.onResume = () => this.dropEarly();
    this.mic.vadEnabled = this.o.inputMode === 'handsfree';
    this.startedAt = Date.now();
    this.timer = window.setInterval(() => this.tick(), 500);
    if (this.o.carry?.length) {
      this.set({ turns: this.o.carry.map((t) => ({ id: uid(), ...t })) });
      // Rejim almashganda javobsiz qolgan savol yo'qolmaydi: unga shu yerda javob beriladi.
      const last = this.snap.turns.at(-1)!;
      if (last.role === 'user') { this.draftTurnId = last.id; this.draftSubmitted = true; return void this.ask(last.text); }
      this.set({ phase: 'ready' });
      this.arm();
      return;
    }
    const role = ROLES.find((r) => r.id === this.o.role) ?? ROLES[0];
    const greet = greetIn(this.o.lang, role.id, this.o.name, role.voiceGreet(this.o.name));
    this.addTurn('tutor', greet);
    // Salomlashish: AI so'rovisiz (faqat o'quvchi gapirgandan keyin so'raladi), doim ovozda — jim boshlangan suhbat «ishlamayapti» deb tushuniladi.
    this.set({ phase: 'speaking', live: '', cue: GREET_CUE });
    this.tts.reset();
    this.tts.mood = GREET_CUE.face;
    this.tts.push(greet);
    this.tts.end();
  }

  private setupStt(_pref: SttEngine) {
    const canCloud = this.o.config.stt && cloudSttSupported();
    this.stt?.abort();
    if (!canCloud) {
      this.stt = null;
      this.set({ sttKind: null });
      return;
    }
    const stt = new CloudStt(() => this.mic.stream);
    stt.context = () => [...this.snap.turns].reverse().find((t) => t.role === 'tutor')?.text ?? '';
    stt.onPartial = (t) => this.set({ partial: t === '…' ? '' : t });
    stt.onFinal = (result) => void this.onFinal(result);
    stt.onError = (e, m) => this.onSttError(e, m);
    if (this.o.config.talk && this.o.autoSend !== false) stt.onClip = (clip) => void this.reply(new ReplyStream(clip, this.request()));
    this.stt = stt;
    this.set({ sttKind: 'cloud' });
  }

  private tick() {
    const elapsed = Date.now() - this.startedAt;
    const limit = this.snap.limitMs;
    this.set({ elapsedMs: elapsed, tired: elapsed >= limit - 60_000 });
    if (elapsed >= limit && !this.finishing && (this.snap.phase === 'ready' || this.snap.phase === 'user')) this.end('limit');
    else if (elapsed >= limit + 45_000) this.end('limit'); // javob tugashini kutib ham bo'lmasa
  }

  // ---------- Foydalanuvchi navbati ----------

  /** Bosib gapirish: maskot yoki Space bosildi. */
  pressStart() {
    if (this.snap.phase === 'ended' || this.snap.phase === 'connecting') return;
    if (this.snap.phase === 'speaking' || this.snap.phase === 'thinking') this.interrupt();
    this.beginUserTurn();
  }

  /** Bosib gapirish: qo'yib yuborildi. */
  pressEnd() {
    if (this.snap.phase === 'user') this.endUserTurn();
  }

  private onVadStart() {
    if (this.o.inputMode !== 'handsfree') return;
    if (this.snap.phase === 'speaking') {
      // Barge-in: Vivi gapirayotganda o'quvchi gapira boshladi.
      const now = Date.now();
      this.bargeIns = [...this.bargeIns.filter((t) => now - t < 20_000), now];
      if (this.bargeIns.length >= 3) this.notice('nudgeNoise');
      this.interrupt();
      this.beginUserTurn();
    } else if (this.snap.phase === 'ready') this.beginUserTurn();
  }

  private onVadEnd() {
    if (this.o.inputMode === 'handsfree' && this.snap.phase === 'user') this.endUserTurn();
  }

  private beginUserTurn() {
    if (this.snap.phase === 'review') return;
    this.tts.stop();
    this.ac?.abort();
    this.dropEarly();
    this.earlies = 0;
    this.turnStart = Date.now();
    this.fluency.turn(true);
    this.set({ phase: 'user', partial: '', live: '', notice: null });
    // «Avtomatik»: til majburlanmaydi — Gemini o'zbekcha, maqsad til yoki aralash gapni o'zi aniqlaydi.
    this.stt?.start(this.o.autoMic ? 'auto' : this.snap.micLang);
    clearTimeout(this.turnTimer);
    this.turnTimer = window.setTimeout(() => {
      this.notice('tooLong');
      this.endUserTurn();
    }, 60_000);
  }

  private endUserTurn() {
    clearTimeout(this.turnTimer);
    if (this.snap.phase !== 'user') return;
    this.fluency.turn(false);
    voiceLevel.setMic(0);
    this.speakingMs += Date.now() - this.turnStart;
    this.set({ phase: 'thinking' });
    const early = this.early;
    this.early = null;
    this.guess++;
    if (early) {
      this.stt?.abort(); // yozuv yuborib bo'lingan, qolgani — jimlik
      return void this.reply(early);
    }
    this.stt?.stop();
    clearTimeout(this.sttSlow);
    this.sttSlow = globalThis.setTimeout(() => this.snap.phase === 'thinking' && this.notice('weak'), STT_SLOW_MS);
  }

  /** O'quvchi jim bo'ldi: gap tugaganiga ishonch hosil bo'lguncha javob tayyorlana boshlaydi. */
  private async askEarly() {
    if (this.snap.phase !== 'user' || this.early || this.earlies >= MAX_EARLY || !this.stt?.onClip || !this.stt.peek) return;
    const guess = ++this.guess;
    const clip = await this.stt.peek();
    if (!clip || guess !== this.guess || this.snap.phase !== 'user') return;
    this.earlies++;
    this.early = new ReplyStream(clip, this.request());
  }

  private dropEarly() {
    this.guess++;
    this.early?.abort();
    this.early = null;
  }

  private async onFinal(result: SttResult) {
    clearTimeout(this.sttSlow);
    const t = result.text.trim();
    if (this.snap.phase !== 'thinking' && this.snap.phase !== 'user') return;
    this.draftSubmitted = false;
    this.draftTurnId = null;
    if (!t) return this.unheard();
    this.set({ phase: 'review', draft: t, sttResult: result, retryAvailable: false, partial: '', live: '' });
    // Avto-yuborish: gapirgan matn tekshirish oynasisiz darhol Vivi'ga ketadi (suhbat matnida ko'rinadi).
    // Faqat «autoSend: false» bo'lsa, avvalgidek tasdiqlash oynasi qoladi.
    if (this.o.autoSend !== false) this.submitDraft(t);
  }

  /** Hech narsa eshitilmadi — oynani ochmasdan qayta tinglashga qaytamiz. */
  private unheard() {
    this.notice('nudgeSilence');
    this.set({ partial: '', live: '' });
    this.toReady();
  }

  /** STT matnini tahrirlash oynasida saqlash. */
  setDraft(text: string) {
    if (this.snap.phase !== 'review') return;
    this.set({ draft: text });
  }

  /** Tahrirlangan matnni Vivi'ga yuborish; qayta urinishda user turn takrorlanmaydi. */
  submitDraft(text = this.snap.draft) {
    if (this.snap.phase !== 'review') return;
    const draft = text.trim();
    if (!draft) return;
    this.set({ draft, retryAvailable: false, partial: '', live: '', phase: 'thinking' });
    if (!this.draftSubmitted) {
      this.draftSubmitted = true;
      this.draftTurnId = uid();
      this.set({ turns: [...this.snap.turns, { id: this.draftTurnId, role: 'user', text: draft }] });
      this.onUserTurn?.();
    } else if (this.draftTurnId) {
      this.set({ turns: this.snap.turns.map((turn) => turn.id === this.draftTurnId ? { ...turn, text: draft } : turn) });
    }
    void this.ask(draft);
  }

  /** Discard the pending draft and return to listening without sending it. */
  discardDraft() {
    if (this.snap.phase !== 'review') return;
    if (this.draftTurnId) this.set({ turns: this.snap.turns.filter((turn) => turn.id !== this.draftTurnId) });
    this.draftSubmitted = false;
    this.draftTurnId = null;
    this.notice(null);
    this.set({ draft: '', sttResult: null, retryAvailable: false, live: '' });
    this.toReady();
  }

  /** Cancel a pending transcript and close the call without creating a user turn. */
  cancelDraft() {
    if (this.snap.phase !== 'review') return;
    this.draftSubmitted = false;
    this.draftTurnId = null;
    this.set({ draft: '', sttResult: null, retryAvailable: false });
    this.end('user');
  }

  private onSttError(e: SttError, message?: string) {
    clearTimeout(this.sttSlow);
    if (this.snap.phase === 'ended') return;
    if (e === 'denied') return this.set({ error: 'denied', phase: 'ended', endReason: 'error' });
    // Rozilik oynasi ochildi: mikrofon to'xtaydi, aks holda qo'lsiz rejim har gapda shu xatoni takrorlardi.
    if (e === 'consent') return this.stopForConsent();
    if (e === 'too-long') return this.notice('tooLong');
    this.notice(e === 'quota' ? 'rateLimited' : 'sttFailed', message ?? '');
    this.toReady();
  }

  private stopForConsent() {
    this.end('error');
    this.set({ error: 'consent' });
  }

  private toReady() {
    if (this.snap.phase === 'ended') return;
    this.mic.resetVad();
    this.set({ phase: 'ready', live: '' });
    this.arm();
    if (this.finishing || Date.now() - this.startedAt >= this.snap.limitMs) this.end('limit');
  }

  /** Navbat o'quvchida: qo'lsiz rejimda yozuv oldindan yoqiladi, gapining birinchi bo'g'ini ham yozilsin. */
  private arm() {
    if (this.o.inputMode === 'handsfree' && !this.snap.muted && this.snap.phase === 'ready') this.stt?.arm();
    else this.stt?.disarm();
  }

  // ---------- Vivi javobi ----------

  private history() {
    return this.snap.turns.filter((t) => t.id !== this.draftTurnId).slice(-20).map((t) => ({ role: t.role, text: t.text }));
  }

  /** Savoldan boshqa hammasi: rol, tarix, xotira. */
  private request() {
    return {
      scenario: this.o.role,
      history: this.history(),
      context: this.o.context(),
      mode: 'voice',
      character: this.o.character,
      lang: this.o.lang,
      customRole: this.o.customRole,
      explicit: !!this.o.explicit,
      audioTags: this.o.config.audioTags,
    };
  }

  /** Ovozli savolga bitta so'rovda javob: eshitilgan gap yoziladi, javobning birinchi gapi kelishi bilan aytiladi. */
  private async reply(stream: ReplyStream): Promise<void> {
    clearTimeout(this.sttSlow);
    const seq = ++this.requestSeq;
    this.ac?.abort();
    this.ac = stream.ac;
    this.tts.reset();
    this.tts.rate = this.o.rate;
    this.draftSubmitted = false;
    this.draftTurnId = null;
    this.unsaved = '';
    const mine = () => seq === this.requestSeq && this.snap.phase !== 'ended';
    const split = new SentenceSplitter();
    let heard = '';
    let cue: ViviCue = NEUTRAL_VIVI_CUE;
    let moody = false;
    const say = (sentence: string) => {
      if (!moody) {
        moody = true;
        const face = moodOf(cue.face, displayText(this.unsaved));
        this.set({ cue: Object.freeze({ ...cue, state: 'speaking', face }) });
        this.tts.mood = face;
      }
      this.tts.push(sentence);
    };
    const weak = globalThis.setTimeout(() => mine() && !this.unsaved && this.notice('weak'), 3500);
    const watchdog = globalThis.setTimeout(() => !this.unsaved && stream.abort(), TALK_WATCHDOG_MS);
    let fault: unknown = null;
    try {
      for await (const ev of stream.events()) {
        if (!mine()) return;
        if (ev.heard !== undefined) {
          heard = ev.heard.trim();
          if (!heard) return stream.abort(), this.unheard();
          this.draftSubmitted = true;
          this.draftTurnId = uid();
          this.set({ partial: '', turns: [...this.snap.turns, { id: this.draftTurnId, role: 'user', text: heard }] });
          this.onUserTurn?.();
        }
        if ('cue' in ev) cue = validateViviCue(ev.cue);
        if (ev.t) {
          clearTimeout(weak);
          this.unsaved += ev.t;
          this.set({ live: displayText(this.unsaved) });
          for (const s of split.push(ev.t)) say(s);
        }
      }
    } catch (e) {
      fault = e;
    } finally {
      clearTimeout(weak);
      clearTimeout(watchdog);
    }
    if (!mine()) return;
    // Javobning boshi aytib bo'lingan bo'lsa, oxiri uzilib qolgani suhbatni to'xtatmaydi.
    if (!this.unsaved.trim()) return this.replyFailed(stream.clip, heard, fault);
    for (const s of split.flush()) say(s);
    const said = this.unsaved.trim();
    this.unsaved = '';
    this.addTurn('tutor', said);
    this.autoMic(said);
    this.draftSubmitted = false;
    this.draftTurnId = null;
    this.responseWaitingForDrain = true;
    this.tts.end();
  }

  /** Bitta so'rovli yo'l ishlamadi: savol yo'qolmaydi, o'sha yozuv eski yo'l bilan ketadi. */
  private replyFailed(clip: Clip, heard: string, e: unknown): void {
    const failed = (e ?? {}) as { code?: string; message?: string };
    if (askForAiConsent(failed.code)) return this.stopForConsent();
    if (FINAL_CODES.has(failed.code ?? '') && failed.code !== 'bad_request') {
      this.notice('rateLimited', failed.message ?? '', 6000);
      return this.toReady();
    }
    if (++this.talkFails >= MAX_TALK_FAILS && this.stt) this.stt.onClip = undefined;
    this.notice('reconnecting');
    if (heard) return void this.ask(heard, true);
    if (!this.stt?.transcribe) return this.toReady();
    this.sttSlow = globalThis.setTimeout(() => this.snap.phase === 'thinking' && this.notice('weak'), STT_SLOW_MS);
    void this.stt.transcribe(clip);
  }

  private async ask(message: string, again = false): Promise<void> {
    const seq = ++this.requestSeq;
    this.ac?.abort();
    const ac = new AbortController();
    this.ac = ac;
    this.tts.reset();
    this.tts.rate = this.o.rate;
    // Tuyg'u saqlanadi: yangi javob kelgunicha maskot oxirgi gapining kayfiyatida qoladi.
    this.set({ phase: 'thinking', live: '' });
    const split = new SentenceSplitter();
    let acc = '';
    let cue: ViviCue = NEUTRAL_VIVI_CUE;
    let responseComplete = false;
    const weak = window.setTimeout(() => !acc && this.notice('weak'), 3500);
    let stalled = false;
    const watchdog = window.setTimeout(() => {
      if (!acc && !ac.signal.aborted) {
        stalled = true;
        ac.abort();
      }
    }, again ? VOICE_RETRY_WATCHDOG_MS : VOICE_REPLY_WATCHDOG_MS);
    try {
      const res = await fetch('./api/tutor', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...this.request(), message }),
        signal: ac.signal,
      });
      const ct = res.headers.get('content-type') ?? '';
      if (!res.ok || !ct.includes('text/event-stream') || !res.body) {
        const b = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
        throw Object.assign(new Error(b.message ?? 'upstream'), { code: b.code ?? 'upstream', http: res.status });
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        buf += dec.decode(value ?? new Uint8Array(), { stream: !done });
        let i: number;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i).replace(/^data:\s?/, '');
          buf = buf.slice(i + 2);
          if (!line) continue;
          const ev = JSON.parse(line) as { t?: string; cue?: unknown; done?: boolean; error?: string; message?: string };
          if (ev.error) throw Object.assign(new Error(ev.message ?? 'upstream'), { code: ev.error });
          if (ev.t) {
            clearTimeout(watchdog);
            // Qayta urinish ish berdi: «Aloqa uzildi» xabari darhol yo'qoladi.
            if (this.snap.notice === 'reconnecting') this.set({ notice: null, noticeText: '' });
            acc += ev.t;
            this.set({ live: displayText(acc) });
          }
          if (Object.prototype.hasOwnProperty.call(ev, 'cue')) cue = validateViviCue(ev.cue);
          if (ev.done) responseComplete = true;
        }
        if (done) break;
      }
      clearTimeout(weak);
      clearTimeout(watchdog);
      if (!responseComplete) throw Object.assign(new Error('Tutor response ended before done event'), { code: 'incomplete_response' });
      if (!acc.trim()) throw Object.assign(new Error('Tutor javobi bo‘sh. Qayta urinib ko‘ring.'), { code: 'empty_response' });
      if (ac.signal.aborted || seq !== this.requestSeq || this.snap.phase !== 'thinking') return;
      const face = moodOf(cue.face, displayText(acc));
      this.set({ cue: Object.freeze({ ...cue, state: 'speaking', face }) });
      this.tts.mood = face;
      for (const s of split.push(acc)) this.tts.push(s);
      for (const s of split.flush()) this.tts.push(s);
      this.addTurn('tutor', acc.trim());
      this.autoMic(acc);
      this.draftSubmitted = false;
      this.draftTurnId = null;
      this.set({ draft: '', sttResult: null, retryAvailable: false });
      this.responseWaitingForDrain = true;
      this.tts.end();
    } catch (e) {
      clearTimeout(weak);
      clearTimeout(watchdog);
      if (seq !== this.requestSeq || this.snap.phase === 'ended') return;
      const failed = e as { code?: string; http?: number; name?: string };
      if (ac.signal.aborted && !stalled) return;
      // Birinchi nosozlikni o'quvchi sezmaydi: o'sha savol bir marta o'zi qayta ketadi.
      if (!again && !FINAL_CODES.has(failed.code ?? '') && !(failed.http && failed.http < 500)) {
        this.notice('reconnecting');
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (seq !== this.requestSeq || (this.snap.phase as Phase) !== 'thinking') return;
        return this.ask(message, true);
      }
      if (stalled) {
        this.notice('upstream', 'Vivi javob bermadi — matnni tekshirib, qayta yuboring.', 6000);
        this.responseWaitingForDrain = false;
        this.set({ phase: this.draftSubmitted ? 'review' : 'ready', draft: this.draftSubmitted ? this.snap.draft || message : this.snap.draft, retryAvailable: this.draftSubmitted, live: '' });
        return;
      }
      const code = failed.code;
      this.set({ live: '' });
      this.tts.end();
      if (code === 'ai_consent_required') return this.stopForConsent();
      if (code === 'voice_limit') {
        // Bepul ovozli suhbat limiti tugadi — suhbat yakunlanadi (tahlil va dam olish ekrani).
        this.notice('upstream', (e as Error).message, 6000);
        return this.end('limit');
      }
      this.notice(code === 'rate_limited' || code === 'busy' ? 'rateLimited' : 'upstream', (e as Error).message, 6000);
      this.responseWaitingForDrain = false;
      if (this.draftSubmitted) this.set({ phase: 'review', draft: this.snap.draft || message, retryAvailable: true, live: '' });
      else this.toReady();
    }
  }

  /** Vivi gapini bo'lish: ovoz va oqim darhol to'xtaydi. */
  interrupt() {
    this.keepSaid();
    this.tts.stop();
    this.ac?.abort();
    this.requestSeq++;
    this.responseWaitingForDrain = false;
    this.set({ live: '' });
  }

  /** Yarmida bo'lingan javob ham suhbat matnida qoladi. */
  private keepSaid() {
    this.dropEarly();
    this.addTurn('tutor', this.unsaved.trim());
    this.unsaved = '';
  }

  /** Tomchi bosildi: Vivi jim bo'ladi va yana tinglaydi. */
  hush() {
    if (this.snap.phase !== 'speaking' && this.snap.phase !== 'thinking') return;
    this.interrupt();
    this.toReady();
  }

  private addTurn(role: 'user' | 'tutor', text: string) {
    if (!text) return;
    this.set({ turns: [...this.snap.turns, { id: uid(), role, text }] });
  }

  // ---------- Sozlamalar (suhbat davomida) ----------

  /** Avtomatik mikrofon tili: Vivi fransuzcha javob kutsa — fr-FR, aks holda asosiy til. */
  private autoMic(reply: string) {
    if (!this.o.autoMic) return;
    const want = answerLang(reply);
    if (!want) return;
    const next = want === 'fr' ? 'fr-FR' : this.o.micLang.startsWith('fr') ? 'uz-UZ' : this.o.micLang;
    if (next !== this.snap.micLang) this.set({ micLang: next });
  }

  setMicLang(lang: string) {
    this.set({ micLang: lang });
  }

  /** Xarakter, ovoz, mavzu yoki gapirish usuli suhbat uzilmasdan almashadi: keyingi javob yangi sozlamada bo'ladi. */
  tune(p: CallTuning) {
    this.o = { ...this.o, ...p };
    this.tts.voiceId = this.o.voiceId;
    this.tts.character = this.o.character;
    this.tts.rate = this.o.rate;
    this.tts.explainLang = this.o.lang;
    if (p.volume !== undefined) this.tts.volume = p.volume;
    if (p.inputMode) {
      this.dropTurn();
      if (this.snap.phase === 'user') this.toReady();
      this.set({ muted: false });
      this.listen();
    }
  }

  private listen() {
    this.mic.vadEnabled = this.o.inputMode === 'handsfree' && !this.snap.muted;
    this.mic.resetVad();
    this.arm();
  }

  /** Qo'lsiz rejimda tinglashni to'xtatib turish. */
  toggleMute() {
    if (this.snap.phase === 'ended') return;
    const muted = !this.snap.muted;
    if (muted && this.snap.phase === 'user') { this.dropTurn(); this.toReady(); }
    this.set({ muted });
    this.listen();
  }

  /** Tayyor gapni ustoz ovozida aytadi (AI so'rovisiz) — masalan, yangi xarakterning birinchi gapi. */
  say(text: string) {
    if (['ended', 'review', 'connecting'].includes(this.snap.phase)) return;
    this.dropTurn();
    this.interrupt();
    this.addTurn('tutor', text);
    this.speakAs(moodFromText(text));
    this.tts.reset();
    this.tts.push(text);
    this.tts.end();
  }

  private speakAs(face: ViviCueFace) {
    this.set({ phase: 'speaking', cue: Object.freeze({ state: 'speaking', face }) });
    this.tts.mood = face;
  }

  /** Oxirgi gapini qayta aytadi (AI so'rovisiz); `slow` — sekinroq. */
  replay(slow = false) {
    const last = [...this.snap.turns].reverse().find((t) => t.role === 'tutor');
    if (!last || !['ready', 'speaking', 'user'].includes(this.snap.phase)) return;
    this.dropTurn();
    this.interrupt();
    this.set({ phase: 'speaking' });
    this.tts.reset();
    this.tts.rate = slow ? Math.min(0.78, this.o.rate) : this.o.rate;
    this.tts.push(last.text);
    this.tts.end();
  }

  /** Tayyor so'rov («Sekinroq ayting», «Misol keltiring») — gapirmasdan yuboriladi. */
  sendText(text: string) {
    const t = text.trim();
    if (!t || !['ready', 'speaking', 'user'].includes(this.snap.phase)) return;
    this.dropTurn();
    this.interrupt();
    this.draftSubmitted = false;
    this.set({ phase: 'review', draft: t, sttResult: null, retryAvailable: false, partial: '' });
    this.submitDraft(t);
  }

  /** O'quvchi gapirayotgan bo'lsa — chala yozuv yuborilmaydi. */
  private dropTurn() {
    if (this.snap.phase !== 'user') return;
    this.dropEarly();
    clearTimeout(this.turnTimer);
    this.stt?.abort();
    this.fluency.turn(false);
    voiceLevel.setMic(0);
  }

  get tuning(): CallOptions {
    return this.o;
  }

  // ---------- Tugatish ----------

  end(reason: 'user' | 'limit' | 'error' = 'user') {
    if (this.snap.phase === 'ended') return;
    this.finishing = true;
    clearInterval(this.timer);
    clearTimeout(this.turnTimer);
    this.keepSaid();
    this.stt?.abort();
    this.tts.stop();
    this.ac?.abort();
    this.requestSeq++;
    this.responseWaitingForDrain = false;
    this.mic.close();
    voiceLevel.reset();
    this.set({ phase: 'ended', endReason: reason, partial: '', live: '' });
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
      turns: this.snap.turns.map((t) => ({ role: t.role, text: displayText(t.text) })),
      feedback: undefined,
    };
  }

  dispose() {
    this.end('user');
    this.tts.dispose();
    clearTimeout(this.noticeTimer);
    this.disposed = true;
  }
}
