// Bitta suhbat — ikki dvigatel: Gemini Live (LiveSession) va oddiy ovozli suhbat (VoiceCall).
// Ekran faqat shu sinf bilan ishlaydi: jonli rejimni yoqish-o'chirish, xarakter, ovoz va mavzuni almashtirish suhbatni uzmaydi —
// gaplar, vaqt va ravonlik ko'rsatkichlari bitta yozuvda qoladi.
import type { CharacterId, RoleId } from '../../data/characters';
import { personaLine } from '../../data/persona-lines';
import { NEUTRAL_VIVI_CUE, type ViviCue } from '../../shared/vivi-cue';
import { VoiceCall, type CallOptions, type Notice } from './call';
import { addNumbers, type SpeechNumbers } from './fluency';
import { LiveSession } from './live';
import { displayText, talkStats } from './markers';
import { spendTalk } from './prefs';
import type { InputMode, SessionRecord } from './prefs';
import type { SttResult } from './stt-result';

export type TalkPhase = 'connecting' | 'ready' | 'listening' | 'thinking' | 'speaking' | 'review' | 'ended';
export interface TalkSnap {
  live: boolean;
  phase: TalkPhase;
  cue: ViviCue;
  turns: { role: 'user' | 'tutor'; text: string }[];
  /** Hozir aytilayotgan gaplar. */
  tutorNow: string;
  userNow: string;
  draft: string;
  sttResult: SttResult | null;
  retryAvailable: boolean;
  image: { q: string; key: number } | null;
  notice: Notice;
  noticeText: string;
  error: string | null;
  elapsedMs: number;
  limitMs: number;
  muted: boolean;
  inputMode: InputMode;
  character: CharacterId;
  role: RoleId;
  customRole: string;
  voiceId: string;
  rate: number;
  endReason: 'user' | 'limit' | 'error' | null;
}
export type TalkTuning = Partial<Pick<CallOptions, 'character' | 'role' | 'customRole' | 'explicit' | 'voiceId' | 'inputMode' | 'rate' | 'volume'>>;

export interface TalkOptions extends CallOptions {
  live: boolean;
  /** Oddiy rejim hozir mumkinmi (bepul foydalanuvchining kunlik suhbati tugagan bo'lishi mumkin). */
  callOk: boolean;
}

const NO_NUMBERS: SpeechNumbers = { talkMs: 0, pauses: 0, longestMs: 0, streakMs: 0 };

export class Talk {
  snap: TalkSnap;
  onUpdate?: (s: TalkSnap) => void;
  onUserTurn?: () => void;
  /** Shu soatdagi jonli vaqt tugadi — suhbat oddiy rejimga o'tdi. */
  onLiveSpent?: () => void;
  readonly used = { live: false, call: false };
  private o: TalkOptions;
  private liveS: LiveSession | null = null;
  private call: VoiceCall | null = null;
  private before = { ms: 0, speakingMs: 0, numbers: NO_NUMBERS };
  private at = Date.now();
  /** Rejim almashganda ko'rsatilayotgan yozuv ('' — yo'q). */
  private swapNote = '';
  private readonly id = `talk-${Date.now()}`;

  constructor(o: TalkOptions) {
    this.o = { ...o };
    this.snap = {
      live: o.live, phase: 'connecting', cue: { ...NEUTRAL_VIVI_CUE }, turns: [], tutorNow: '', userNow: '', draft: '', sttResult: null, retryAvailable: false, image: null,
      notice: null, noticeText: '', error: null, elapsedMs: 0, limitMs: o.config.sessionMinutes * 60_000, muted: false, inputMode: o.inputMode, character: o.character, role: o.role,
      customRole: o.customRole, voiceId: o.voiceId, rate: o.rate, endReason: null,
    };
  }

  private set(p: Partial<TalkSnap>) {
    this.snap = { ...this.snap, ...p };
    this.onUpdate?.(this.snap);
  }

  /** Foydalanuvchi bosgan paytda chaqiriladi: telefon ovozni faqat shunda ochadi. */
  start() {
    this.at = Date.now();
    void (this.o.live ? this.openLive() : this.openCall());
  }

  private openLive() {
    this.used.live = true;
    const s = new LiveSession({
      character: this.o.character, role: this.o.role, customRole: this.o.customRole, explicit: !!this.o.explicit, lang: this.o.lang, voiceId: this.o.voiceId,
      volume: this.o.volume, inputMode: this.o.inputMode, context: this.o.context, carry: this.snap.turns,
    });
    this.liveS = s;
    let users = this.snap.turns.filter((t) => t.role === 'user').length;
    s.onUpdate = (v) => {
      if (this.liveS !== s) return;
      const n = v.turns.filter((t) => t.role === 'user').length;
      if (n > users) for (; users < n; users++) this.onUserTurn?.();
      // Jonli rejim ochilmadi yoki o'rtada uzilib tiklanmadi — shu ekranning o'zida, shu joyidan oddiy rejim davom etadi.
      if (v.phase === 'ended' && (v.neverConnected || v.dropped) && this.o.callOk) return this.swap(false, 'Jonli rejim ulanmadi — oddiy rejimda davom etamiz.');
      // Shu soatdagi jonli vaqt tugadi — suhbat uzilmaydi, oddiy rejimda davom etadi.
      if (v.phase === 'ended' && v.endReason === 'limit' && this.o.callOk) {
        this.swap(false, 'Bu soatdagi jonli vaqt tugadi — oddiy rejimda davom etamiz.');
        return this.onLiveSpent?.();
      }
      this.set({
        live: true,
        phase: v.phase === 'ended' || v.phase === 'connecting' ? v.phase : v.userTalking ? 'listening' : v.phase === 'speaking' ? 'speaking' : v.thinking ? 'thinking' : 'ready',
        cue: v.cue, turns: v.turns, tutorNow: displayText(v.liveTutor), userNow: v.liveUser.trim(), draft: '', sttResult: null, retryAvailable: false, image: null,
        error: v.error, elapsedMs: this.before.ms + v.elapsedMs, limitMs: this.before.ms + v.limitMs, muted: v.muted, endReason: v.endReason,
      });
    };
    return s.start();
  }

  private openCall() {
    this.used.call = true;
    const c = new VoiceCall({ ...this.o, carry: this.snap.turns });
    this.call = c;
    let spent = 0;
    c.onUserTurn = () => this.onUserTurn?.();
    c.onUpdate = (v) => {
      // Bepul soatlik vaqt suhbat davomida yechiladi: ilova birdan yopilsa ham hisob to'g'ri qoladi.
      if (this.o.config.premium === false && (v.elapsedMs - spent >= 5000 || (v.phase === 'ended' && v.elapsedMs > spent))) { spendTalk(v.elapsedMs - spent); spent = v.elapsedMs; }
      if (this.call !== c) return;
      this.set({
        live: false, phase: v.phase === 'user' ? 'listening' : v.phase, cue: v.cue, turns: v.turns.map((t) => ({ role: t.role, text: t.text })),
        tutorNow: v.live, userNow: v.phase === 'user' ? v.partial : '', draft: v.draft, sttResult: v.sttResult, retryAvailable: v.retryAvailable, image: v.image,
        // Rejim almashgani haqidagi yozuv yangi dvigatelning birinchi yangilanishida o'chib ketmasin.
        ...(v.notice || (this.snap.notice && !this.swapNote) ? { notice: v.notice, noticeText: v.noticeText } : {}),
        error: v.error, elapsedMs: this.before.ms + v.elapsedMs, limitMs: this.before.ms + v.limitMs, muted: v.muted, endReason: v.endReason,
      });
    };
    return c.start();
  }

  /** Hozirgi dvigatelning hisobini saqlab, uni jimgina yopadi. */
  private close() {
    const r = this.liveS?.record() ?? this.call?.record();
    const l = this.liveS, c = this.call;
    this.liveS = null;
    this.call = null;
    l?.end('user');
    c?.dispose();
    if (r) this.before = { ms: this.before.ms + r.durationMs, speakingMs: this.before.speakingMs + r.speakingMs, numbers: addNumbers(this.before.numbers, r.numbers ?? NO_NUMBERS) };
  }

  private swap(live: boolean, notice = '') {
    this.close();
    this.o.live = live;
    this.swapNote = notice;
    this.set({ live, phase: 'connecting', error: null, endReason: null, tutorNow: '', userNow: '', draft: '', image: null, muted: false, notice: notice ? 'upstream' : null, noticeText: notice });
    if (notice) globalThis.setTimeout(() => {
      if (this.swapNote !== notice) return;
      this.swapNote = '';
      if (this.snap.noticeText === notice) this.set({ notice: null, noticeText: '' });
    }, 4500);
    void (live ? this.openLive() : this.openCall());
  }

  /** Gemini Live'ni suhbat ichida yoqish / o'chirish. */
  setLive(on: boolean) {
    if (on === this.snap.live || this.snap.phase === 'ended') return;
    this.swap(on);
  }

  tune(p: TalkTuning) {
    const was = this.o.character;
    this.o = { ...this.o, ...p };
    this.set({ character: this.o.character, role: this.o.role, customRole: this.o.customRole, voiceId: this.o.voiceId, inputMode: this.o.inputMode, rate: this.o.rate });
    this.liveS?.tune(p);
    this.call?.tune(p);
    // Oddiy rejimda yangi xarakter o'zini darhol o'z ovozida bildiradi (AI so'rovisiz); jonli rejimda buni modelning o'zi qiladi.
    if (this.call && p.character && p.character !== was) this.call.say(personaLine(p.character, this.o.lang));
  }

  talkStart() {
    if (this.liveS) { if (this.snap.phase !== 'listening') this.liveS.togglePushToTalk(); } else this.call?.pressStart();
  }
  talkStop() {
    if (this.liveS) { if (this.snap.phase === 'listening') this.liveS.togglePushToTalk(); } else this.call?.pressEnd();
  }
  /** Tomchi bir marta bosildi: gapirayotgan bo'lsa gap darhol yuboriladi, Hori gapirayotgan bo'lsa to'xtaydi, aks holda mikrofon o'chib-yonadi. */
  poke() {
    if (this.liveS) return this.liveS.poke();
    const p = this.snap.phase;
    if (p === 'listening') this.call?.pressEnd();
    else if (p === 'speaking') this.call?.hush();
    else if (this.o.inputMode === 'ptt') this.call?.pressStart();
    else this.call?.toggleMute();
  }
  /** Bosib turib gapirish — har ikkala rejimda. */
  hold(on: boolean) {
    if (this.liveS) this.liveS.press(on);
    else if (on) this.call?.pressStart();
    else this.call?.pressEnd();
  }
  toggleMute() {
    if (this.liveS) this.liveS.toggleMute();
    else this.call?.toggleMute();
  }
  /** Oxirgi gapni takrorlash: oddiy rejimda AI so'rovi ketmaydi, jonli rejimda modeldan so'raladi. */
  replay(ask: string, slow: boolean) {
    if (this.liveS) this.liveS.sendText(ask);
    else this.call?.replay(slow);
  }
  sendText(text: string) {
    if (this.liveS) this.liveS.sendText(text);
    else this.call?.sendText(text);
  }
  setDraft(text: string) { this.call?.setDraft(text); }
  submitDraft() { this.call?.submitDraft(); }
  discardDraft() { this.call?.discardDraft(); }
  cancelDraft() { this.call?.cancelDraft(); }

  end(reason: 'user' | 'limit' = 'user') {
    if (this.liveS) this.liveS.end(reason);
    else this.call?.end(reason);
  }
  dispose() {
    this.onUpdate = undefined;
    this.onLiveSpent = undefined;
    this.liveS?.end('user');
    this.call?.dispose();
  }

  record(): SessionRecord {
    const r = this.liveS?.record() ?? this.call?.record();
    const turns = this.snap.turns.map((t) => ({ role: t.role, text: displayText(t.text) }));
    return {
      id: this.id, at: this.at, character: this.o.character, role: this.o.role,
      durationMs: this.before.ms + (r?.durationMs ?? 0),
      speakingMs: this.before.speakingMs + (r?.speakingMs ?? 0),
      stats: talkStats(turns.filter((t) => t.role === 'user').map((t) => t.text)),
      numbers: addNumbers(this.before.numbers, r?.numbers ?? NO_NUMBERS),
      turns,
      feedback: undefined,
    };
  }
}
