// Ovozlashtirish navbati (gap-gap bo'yicha, kechikishsiz):
//  - ElevenLabs (server /api/tts): har bir gap darhol yuklana boshlaydi (prefetch),
//    oldingisi tugashi bilan keyingisi uziluvsiz ijro etiladi.
//  - Brauzer (telefon) ovozi: bepul foydalanuvchilar uchun. Telefonda shu tilning ovozi bo'lmasa (Telegram Android),
//    chet tilidagi qismlar serverdagi bepul ovozdan (/api/say), o'zbekchasi esa serverdagi modeldan (/api/say-uz) olinadi.
//  - Super (Gemini) ovozi xato bersa yoki limiti tugasa — o'sha gap telefon ovozida o'qiladi, suhbat uzilmaydi.
// Barge-in: stop() hamma narsani darhol to'xtatadi.
import { askForAiConsent } from '../../state/ai-consent';
import { VoiceMeter, syllables, type MouthShape } from './level';
import { displayText, langSegments, speechText } from './markers';
import { clampVolume, gainOf } from './volume';
import type { ViviCueFace } from '../../shared/vivi-cue';

export type TtsEngine = 'elevenlabs' | 'browser' | 'text';

interface Item {
  raw: string;
  audio?: Promise<Blob | null>;
  ac?: AbortController;
}

function voiceFor(lang: string): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices();
  const l = lang.toLowerCase();
  const match = voices.filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith(l));
  return match.find((v) => /natural|neural|online|enhanced|premium|google/i.test(v.name)) ?? match[0] ?? null;
}

export function browserVoiceAvailable(lang: string): boolean {
  return !!voiceFor(lang);
}

/** 0,05 s jim 8 kHz WAV (data URI) — audio elementni foydalanuvchi bosganda «ochish» uchun. */
const SILENT_WAV = (() => {
  const n = 400;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  let bin = '';
  b.forEach((x) => (bin += String.fromCharCode(x)));
  return 'data:audio/wav;base64,' + btoa(bin);
})();

const TTS_WAIT_MS = 11_000;
/** Birinchi bo'lak kamida shuncha belgi: bir so'zlik «Zo'r!» o'ynab bo'lguncha davomi yuklanib ulgurmasdi va o'rtada jimlik qolardi. */
const FIRST_CHUNK = 40;

export class TtsQueue {
  private items: Item[] = [];
  private playing = false;
  private stopped = false;
  private el: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private vol = 1;
  private raf = 0;
  private url = '';
  private ended = false;
  engine: TtsEngine;
  /** '' — xarakterga mos ovoz (server tanlaydi). */
  voiceId = '';
  /** Kimning ovozida: server ovoz va ohangni shundan oladi. */
  character = '';
  /** Shu javobning tuyg'usi: server ovoz ohangini shunga moslaydi. */
  mood: ViviCueFace = 'neutral';
  rate = 1;
  explainLang = 'uz';
  audioTags = false;
  /** Server o'zbekcha o'qiy oladi (/api/say-uz): telefonda o'zbekcha ovoz bo'lmasa ishlatiladi. */
  uzServer = false;
  private uzClips = new Map<string, Promise<Blob | null>>();
  private uzStop = new AbortController();
  onSentence?: (raw: string) => void;
  onLevel?: (level: number, shape?: MouthShape) => void;
  onDrain?: () => void;
  onFail?: (code: 'tts_quota' | 'tts_failed') => void;
  /**
   * Birinchi gapdan keyingilarni bitta so'rovga birlashtirish (bepul Gemini ovozi daqiqasiga
   * bir necha so'rovga ruxsat beradi — gap-gap so'rash limitni darhol tugatadi).
   */
  merge = false;
  /** Matn butunlay chet tilida ([fr] belgisiz) — telefon ovoziga o'tganda shu tilda o'qiladi. */
  plainTarget = false;
  private pending = '';
  private pushed = 0;

  constructor(engine: TtsEngine) {
    this.engine = engine;
  }

  /** Ustoz ovozining balandligi (0.1–1) — o'ynab turgan gapga ham darhol ta'sir qiladi. */
  set volume(v: number) {
    this.vol = clampVolume(v);
    if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(gainOf(this.vol), this.ctx.currentTime, 0.03);
    else if (this.el) this.el.volume = gainOf(this.vol);
  }

  get busy(): boolean {
    return this.playing || this.items.length > 0;
  }

  /** Yangi javob boshlanishi oldidan. */
  reset() {
    this.stop();
    this.stopped = false;
    this.ended = false;
    this.pending = '';
    this.pushed = 0;
  }

  push(raw: string) {
    if (this.stopped) return;
    if (this.merge && this.engine === 'elevenlabs') {
      // Birinchi bo'lak qisqa (tez boshlanadi); qolganlari ~260 belgigacha yig'iladi.
      this.pending = this.pending ? `${this.pending} ${raw}` : raw;
      if (this.pending.length < (this.pushed ? 260 : FIRST_CHUNK)) return;
      raw = this.pending;
      this.pending = '';
      this.pushed++;
    }
    this.items.push({ raw });
    this.prefetch();
    if (!this.playing) void this.next();
  }

  /** Javob matni tugadi — navbat bo'shaganda onDrain chaqiriladi. */
  end() {
    if (this.pending && !this.stopped) {
      const raw = this.pending;
      this.pending = '';
      this.items.push({ raw });
      this.prefetch();
      if (!this.playing) void this.next();
    }
    this.ended = true;
    if (!this.playing && !this.items.length) this.onDrain?.();
  }

  stop() {
    this.stopped = true;
    this.uzStop.abort();
    this.uzStop = new AbortController();
    this.uzClips.clear();
    for (const it of this.items) it.ac?.abort();
    this.items = [];
    this.playing = false;
    if (this.el) {
      this.el.pause();
      this.el.removeAttribute('src');
    }
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    cancelAnimationFrame(this.raf);
    this.onLevel?.(0);
  }

  dispose() {
    this.stop();
    if (this.url) URL.revokeObjectURL(this.url);
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  /**
   * Ovoz faqat navbatdagi 2 ta gap uchun oldindan so'raladi (hozirgisi + keyingisi).
   * ElevenLabs tarifida bir vaqtdagi so'rovlar soni cheklangan — hammasini birdan so'rash 429 beradi.
   */
  private prefetch() {
    if (this.engine === 'browser' && this.serverUz()) {
      for (const [i, it] of this.items.slice(0, 2).entries()) for (const s of this.spoken(it.raw)) if (!s.fr) void this.uzClip(s.text, i > 0 || this.playing);
      return;
    }
    if (this.engine !== 'elevenlabs') return;
    const inflight = (this.playing ? 1 : 0) + 0;
    let budget = Math.max(0, 2 - inflight);
    for (const it of this.items) {
      if (budget <= 0) break;
      if (!it.audio) {
        it.ac = new AbortController();
        it.audio = this.fetchAudio(it.raw, it.ac);
      }
      budget--;
    }
  }

  private async fetchAudio(raw: string, ac: AbortController): Promise<Blob | null> {
    const text = speechText(raw, this.audioTags);
    if (!/[\p{L}\p{N}]/u.test(text)) return null;
    // Ovoz juda kechiksa jim kutmaymiz: shu gap telefon ovozida o'qiladi.
    const timer = globalThis.setTimeout(() => ac.abort(), TTS_WAIT_MS);
    try {
      const res = await fetch('./api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, raw: raw.slice(0, 900), voice: this.voiceId, ...(this.character ? { character: this.character } : {}), ...(this.mood !== 'neutral' ? { mood: this.mood } : {}) }),
        signal: ac.signal,
      });
      if (res.status === 429 || res.status === 503) {
        const b = (await res.json().catch(() => ({}))) as { code?: string };
        if (b.code === 'tts_quota' || b.code === 'ai_quota_exhausted') {
          this.onFail?.('tts_quota');
          return null;
        }
        this.onFail?.('tts_failed');
        return null;
      }
      if (res.status === 403) {
        const b = (await res.json().catch(() => ({}))) as { code?: string };
        // Rozilik yo'q (masalan, Telegram/Google orqali kirilgan, rozilik hali berilmagan) — oynani ochamiz.
        askForAiConsent(b.code);
        this.onFail?.('tts_failed');
        return null;
      }
      if (!res.ok) throw new Error(`tts ${res.status}`);
      return await res.blob();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') this.onFail?.('tts_failed');
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async next() {
    const item = this.items.shift();
    if (!item || this.stopped) {
      this.playing = false;
      if (this.ended && !this.stopped) this.onDrain?.();
      return;
    }
    this.playing = true;
    if (this.engine === 'elevenlabs' && !item.audio) {
      item.ac = new AbortController();
      item.audio = this.fetchAudio(item.raw, item.ac);
    }
    this.prefetch(); // keyingi gap ovozi shu gap ijro etilayotganda tayyorlanadi
    try {
      if (this.engine === 'elevenlabs' && item.audio) {
        const blob = await item.audio;
        if (this.stopped) return;
        if (blob) {
          // "Gapirmoqda" holati faqat audio ijro etilayotganda o'zgaradi.
          this.onSentence?.(item.raw);
          await this.playBlob(blob);
        } else if (!this.stopped) {
          // Gemini ovozi kelmadi (limit yoki tarmoq) — jim qolmaymiz, telefon ovozida o'qiymiz.
          this.onSentence?.(item.raw);
          await this.speakBrowser(item.raw);
        }
      } else if (this.engine === 'browser') {
        this.onSentence?.(item.raw);
        await this.speakBrowser(item.raw);
      }
    } catch {
      /* bitta gap xatosi butun javobni to'xtatmaydi */
    }
    if (!this.stopped) void this.next();
  }

  private ensureAudio(): HTMLAudioElement {
    if (this.el) return this.el;
    const el = new Audio();
    el.preload = 'auto';
    this.el = el;
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new C();
      const src = this.ctx.createMediaElementSource(el);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.gain = this.ctx.createGain();
      this.gain.gain.value = gainOf(this.vol);
      // Og'iz harakati balandlikka bog'liq emas: o'lchov sozlagichdan oldin.
      src.connect(this.analyser);
      this.analyser.connect(this.gain);
      this.gain.connect(this.ctx.destination);
    } catch {
      this.analyser = this.gain = null;
      el.volume = gainOf(this.vol);
    }
    return el;
  }

  /** Foydalanuvchi bosgan paytda chaqiriladi (iOS audio cheklovlari uchun). */
  unlock() {
    const el = this.ensureAudio();
    void this.ctx?.resume();
    // Mobil brauzerlar audio'ni faqat bosish paytida «ochadi»: manbasiz play() hech narsani ochmaydi,
    // shuning uchun qisqa jim WAV bilan o'ynatamiz — keyin (TTS javobi kelganda) ijro bloklanmaydi.
    if (!el.src) el.src = SILENT_WAV;
    el.muted = true;
    void el.play().catch(() => undefined).finally(() => {
      el.pause();
      el.muted = false;
    });
  }

  private playBlob(blob: Blob): Promise<void> {
    const el = this.ensureAudio();
    void this.ctx?.resume();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(blob);
    el.src = this.url;
    el.playbackRate = this.rate;
    // Og'iz ovozga mos: balandligi va shakli (a / o / e) shu lahzadagi tovushdan. Analizator bo'lmasa — bo'g'inlarga o'xshash to'lqin.
    const meterOf = this.analyser ? new VoiceMeter(this.analyser, this.ctx?.sampleRate) : null;
    const t0 = performance.now();
    const meter = () => {
      this.raf = requestAnimationFrame(meter);
      const now = performance.now();
      const v = meterOf ? meterOf.read(now) : syllables(now - t0);
      this.onLevel?.(v.level, v.shape);
    };
    return new Promise((resolve) => {
      const done = () => {
        cancelAnimationFrame(this.raf);
        this.onLevel?.(0);
        el.onended = el.onerror = el.onpause = null;
        resolve();
      };
      el.onended = done;
      el.onerror = done;
      el.onpause = () => {
        if (this.stopped) done();
      };
      void el.play().then(meter, done);
    });
  }

  /** O'zbekcha qismni hammaga server o'qiydi — telefonda o'zbekcha ovoz bo'lsa ham (egasi 2026-12-27); u kelmasa telefon ovozi zaxirada. */
  private serverUz(): boolean {
    return this.uzServer && this.explainLang === 'uz';
  }

  private spoken(raw: string): { fr: boolean; text: string }[] {
    let clean = displayText(raw).replace(/\*\*/g, '');
    if (this.plainTarget) return [{ fr: true, text: clean }];
    // Koreyscha so'z ovozda eshitiladi: undan keyingi «(annyeong)» o'qilishi takror o'qilmaydi.
    if (this.serverUz()) clean = clean.replace(/(\[\/fr\])\s*\([^)]{1,80}\)/gi, '$1');
    return langSegments(clean);
  }

  private uzClip(text: string, later = false): Promise<Blob | null> {
    const had = this.uzClips.get(text);
    if (had) return had;
    const job = fetchUz(text, this.character, this.mood, this.uzStop.signal, !!voiceFor('uz'), later);
    this.uzClips.set(text, job);
    return job;
  }

  private async speakBrowser(raw: string): Promise<void> {
    const segs = this.spoken(raw);
    const mainVoice = voiceFor(this.explainLang);
    const frVoice = voiceFor('fr');
    if (!segs.some((s) => /[\p{L}\p{N}]/u.test(s.text))) return;
    let spoke = false;
    for (const s of segs) {
      if (this.stopped) break;
      if (!/[\p{L}\p{N}]/u.test(s.text)) continue;
      if (s.fr) {
        if (frVoice) {
          await this.speakUtterance(s.text, frVoice, 'fr-FR', Math.min(1, this.rate * 0.92));
          spoke = true;
        } else {
          // Telefonda shu tilning ovozi yo'q — serverdagi bepul ovoz (keshlanadi).
          for (const chunk of sayChunks(s.text)) {
            if (this.stopped) break;
            const blob = await fetchSay(chunk, 'fr');
            if (!blob || this.stopped) continue;
            await this.playBlob(blob);
            spoke = true;
          }
        }
      } else {
        const blob = this.serverUz() ? await this.uzClip(s.text) : null;
        if (this.stopped) break;
        if (blob) await this.playBlob(blob);
        else if (mainVoice) await this.speakUtterance(s.text, mainVoice, mainVoice.lang, this.rate);
        else continue;
        spoke = true;
      }
    }
    // Hech narsa o'qilmadi (telefonda o'zbekcha ovoz yo'q) — matn ko'rinib turadi, qisqa pauza.
    if (!spoke && !this.stopped) await new Promise((r) => setTimeout(r, Math.min(2500, 60 * raw.length)));
  }

  private speakUtterance(text: string, voice: SpeechSynthesisVoice, lang: string, rate: number): Promise<void> {
    if (typeof speechSynthesis === 'undefined') return Promise.resolve();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = lang;
      u.rate = rate;
      u.volume = this.vol;
      // Brauzer ovozida audio signal yo'q — og'iz bo'g'in ritmida harakatlanadi, so'z chegarasida urg'u.
      let boost = 0;
      const t0 = performance.now();
      const anim = () => {
        this.raf = requestAnimationFrame(anim);
        boost *= 0.86;
        const v = syllables(performance.now() - t0);
        this.onLevel?.(Math.min(1, v.level * 0.85 + boost), v.shape);
      };
      const done = () => {
        cancelAnimationFrame(this.raf);
        this.onLevel?.(0);
        resolve();
      };
      u.onstart = () => {
        cancelAnimationFrame(this.raf);
        anim();
      };
      u.onboundary = () => {
        boost = 0.35;
      };
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
    });
  }
}

/** /api/say 160 belgigacha qabul qiladi — matn gap/vergul chegarasida bo'laklanadi. */
export function sayChunks(text: string, max = 150): string[] {
  const out: string[] = [];
  let cur = '';
  for (const piece of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?;:,。！？、])\s*/u)) {
    if (!piece) continue;
    if ((cur ? cur.length + 1 : 0) + piece.length <= max) {
      cur = cur ? `${cur} ${piece}` : piece;
      continue;
    }
    if (cur) out.push(cur);
    cur = '';
    let rest = piece;
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max) > max / 2 ? rest.lastIndexOf(' ', max) : max;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    cur = rest;
  }
  if (cur) out.push(cur);
  return out;
}

/** `later` — hozir emas, keyingi gap: javobi endi boshlanayotgan odam navbatda oldinroq turadi.
 * `spare` — telefonda ham o'zbekcha ovoz bor: server gavjum yoki sekin bo'lsa kutib o'tirilmaydi. */
async function fetchUz(text: string, character: string, mood: string, signal: AbortSignal, spare: boolean, later: boolean): Promise<Blob | null> {
  try {
    const res = await fetch('./api/say-uz', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, character, mood, spare, later }), signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(spare ? 5_000 : 13_000)]) : signal });
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob.size > 300 ? blob : null;
  } catch {
    return null;
  }
}

async function fetchSay(text: string, lang: string): Promise<Blob | null> {
  try {
    const res = await fetch(`./api/say?t=${encodeURIComponent(text)}&l=${encodeURIComponent(lang)}`);
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob.size > 300 ? blob : null;
  } catch {
    return null;
  }
}
