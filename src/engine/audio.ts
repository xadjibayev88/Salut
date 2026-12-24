// Fransuzcha talaffuz (Web Speech API) va ovoz effektlari (WebAudio sintez).
import { audioCtx, uiSound, type UiSound } from './uisound';

let frVoice: SpeechSynthesisVoice | null = null;

type NativeTts = { available(): boolean; speak(text: string, lang: string, rate: number, queue: boolean): void; stop(): void };
/** Android ilova (WebView) — telefonning TTS dvigateli ko'prik orqali (WebView'da speechSynthesis yo'q). */
const nativeTts = (): NativeTts | null => {
  if (typeof window === 'undefined') return null;
  const n = (window as unknown as { AndroidTts?: NativeTts }).AndroidTts;
  return n && typeof n.speak === 'function' ? n : null;
};
function webTts(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function ttsSupported(): boolean {
  return typeof Audio !== 'undefined' || !!nativeTts() || webTts();
}

function pickVoice() {
  if (!webTts()) return;
  const voices = window.speechSynthesis.getVoices();
  const fr = voices.filter((v) => v.lang?.toLowerCase().startsWith('fr'));
  // Yuqori sifatli (Google / Enhanced / Natural) ovozlarni afzal ko'ramiz.
  frVoice =
    fr.find((v) => /natural|enhanced|premium|google/i.test(v.name) && /fr-FR/i.test(v.lang)) ??
    fr.find((v) => /fr-FR/i.test(v.lang)) ??
    fr[0] ??
    null;
}

// Faqat brauzer ovozi bo'lsa (Android ilovada speechSynthesis yo'q — u yerda telefon TTS ko'prigi ishlaydi).
if (webTts()) {
  pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export function hasFrenchVoice(): boolean {
  return !!frVoice;
}

function localSpeak(text: string, rate = 0.9): void {
  const n = nativeTts();
  if (n) return n.speak(text, 'fr-FR', rate, false);
  if (!webTts()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  if (frVoice) u.voice = frVoice;
  u.rate = rate;
  u.pitch = 1;
  u.onboundary = (e) => emitProgress({ part: 0, frac: e.charIndex / Math.max(1, text.length) });
  u.onend = () => emitProgress(null);
  synth.speak(u);
}

/** Bir nechta fransuzcha iborani ketma-ket o'qiydi. */
function localQueue(parts: string[], rate = 0.9, offset = 0): void {
  const n = nativeTts();
  if (n && parts.length) return parts.forEach((p, i) => n.speak(p, 'fr-FR', rate, i > 0));
  if (!webTts() || !parts.length) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p);
    u.lang = 'fr-FR';
    if (frVoice) u.voice = frVoice;
    u.rate = rate;
    u.onboundary = (e) => emitProgress({ part: offset + i, frac: e.charIndex / Math.max(1, p.length) });
    if (i === parts.length - 1) u.onend = () => emitProgress(null);
    synth.speak(u);
  });
}

export function stopSpeaking(): void {
  token++;
  emitProgress(null);
  player?.pause();
  nativeTts()?.stop();
  if (webTts()) window.speechSynthesis.cancel();
}

// ---------- O'qilayotgan joy (karaoke uchun) ----------
// part — navbatdagi iboraning tartibi, frac — shu ibora qancha o'qilgani (0..1); null — o'qish tugadi/to'xtadi.
export type SpeechProgress = { part: number; frac: number } | null;
const progressSubs = new Set<(p: SpeechProgress) => void>();
export function onSpeechProgress(cb: (p: SpeechProgress) => void): () => void {
  progressSubs.add(cb);
  return () => void progressSubs.delete(cb);
}
function emitProgress(p: SpeechProgress) {
  progressSubs.forEach((cb) => cb(p));
}

// ---------- Server ovozi (keshlangan MP3) ----------
// So'z bosilganda avval serverdagi ovoz chalinadi: telefonda yoki brauzerda shu tilning ovozi o'rnatilmagan bo'lsa ham
// (Android, Telegram ichida tez-tez shunday) ovoz chiqadi. Server javob bermasa (internet yo'q) — qurilma ovozi.
let player: HTMLAudioElement | null = null;
let token = 0;

function playServer(text: string, rate: number, part = 0): Promise<boolean> {
  if (typeof Audio === 'undefined' || !text.trim()) return Promise.resolve(false);
  player ??= new Audio();
  const a = player;
  return new Promise((done) => {
    let settled = false;
    let raf = 0;
    const tick = () => {
      if (settled) return;
      if (a.duration > 0 && !a.paused) emitProgress({ part, frac: Math.min(1, a.currentTime / a.duration) });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      cancelAnimationFrame(raf);
      a.onended = null;
      a.onerror = null;
      done(ok);
    };
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    a.src = `./api/say?t=${encodeURIComponent(text)}`;
    a.playbackRate = rate < 0.75 ? 0.75 : 1;
    a.play().catch(() => finish(false));
  });
}

export function speak(raw: string, rate = 0.9): void {
  const text = raw;
  const my = ++token;
  void playServer(text, rate).then((ok) => {
    if (!ok && my === token) localSpeak(text, rate);
    else if (my === token) emitProgress(null);
  });
}

/** Bir nechta iborani ketma-ket o'qiydi. */
export function speakQueue(raw: string[], rate = 0.9): void {
  const parts = raw.filter((t) => t.trim());
  const my = ++token;
  void (async () => {
    for (let i = 0; i < parts.length; i++) {
      if (my !== token) return;
      if (!(await playServer(parts[i], rate, i))) {
        if (my === token) localQueue(parts.slice(i), rate, i);
        return;
      }
    }
    if (my === token) emitProgress(null);
  })();
}

// ---------- Effektlar ----------

const ac = audioCtx;

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.18) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** Chastotasi siljiydigan ohang (kulgi, nafas). */
function sweep(f0: number, f1: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** Qisqa shovqin (zarba, portlash) — filtrlangan oq shovqin. */
function noise(start: number, dur: number, freq = 900, gain = 0.3) {
  const c = ac();
  if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(c.currentTime + start);
}

export type Sfx = 'correct' | 'wrong' | 'complete' | 'tap' | 'chest' | 'match' | 'hit' | 'whack' | 'shot' | 'boom' | 'pop' | 'squeak' | 'fart' | 'sneeze' | 'spit' | 'punch' | 'slap' | 'drama' | 'laugh' | 'kiss';

/** To'plamda tayyor ovozi borlar — fayldan (engine/uisound.ts), qolgani shu yerda sintez qilinadi. */
const PACKED: Partial<Record<Sfx, UiSound>> = { correct: 'correct', wrong: 'wrong', complete: 'complete', tap: 'select', match: 'on' };

export function playSfx(kind: Sfx, enabled = true): void {
  if (!enabled) return;
  const packed = PACKED[kind];
  if (packed && uiSound(packed)) return;
  switch (kind) {
    case 'correct':
      tone(880, 0, 0.12, 'triangle');
      tone(1318.5, 0.09, 0.22, 'triangle');
      break;
    case 'match':
      tone(1046.5, 0, 0.1, 'triangle', 0.12);
      break;
    case 'wrong':
      tone(220, 0, 0.18, 'sawtooth', 0.08);
      tone(174.6, 0.12, 0.28, 'sawtooth', 0.08);
      break;
    case 'tap':
      tone(600, 0, 0.05, 'sine', 0.06);
      break;
    case 'hit':
      tone(110, 0, 0.18, 'sine', 0.35);
      noise(0, 0.12, 1400, 0.35);
      break;
    case 'whack':
      tone(160, 0, 0.12, 'square', 0.12);
      noise(0, 0.09, 3000, 0.3);
      break;
    case 'shot':
      noise(0, 0.16, 5000, 0.45);
      tone(70, 0, 0.15, 'sine', 0.3);
      break;
    case 'boom':
      noise(0, 0.9, 500, 0.6);
      tone(50, 0, 0.7, 'sine', 0.45);
      break;
    case 'pop':
      tone(500, 0, 0.06, 'sine', 0.2);
      tone(900, 0.03, 0.06, 'sine', 0.12);
      break;
    case 'squeak':
      tone(1200, 0, 0.08, 'triangle', 0.12);
      tone(1600, 0.06, 0.1, 'triangle', 0.1);
      break;
    case 'sneeze':
      // «Aaa… apchxi!» — ko'tariluvchi nafas, so'ng keskin shovqin portlashi.
      sweep(320, 620, 0, 0.45, 'triangle', 0.08);
      noise(0.5, 0.35, 4200, 0.55);
      noise(0.52, 0.2, 1200, 0.4);
      break;
    case 'spit':
      noise(0, 0.08, 2600, 0.25);
      noise(0.1, 0.22, 5200, 0.45);
      tone(1400, 0.12, 0.05, 'square', 0.05);
      break;
    case 'punch':
      noise(0, 0.12, 900, 0.7);
      tone(70, 0, 0.25, 'sine', 0.5);
      break;
    case 'slap':
      noise(0, 0.07, 6000, 0.6);
      noise(0.01, 0.12, 2400, 0.35);
      break;
    case 'drama':
      // «Dan-dan-daaan!»
      tone(196, 0, 0.22, 'sawtooth', 0.12);
      tone(185, 0.26, 0.22, 'sawtooth', 0.12);
      tone(146.8, 0.52, 1.1, 'sawtooth', 0.14);
      tone(73.4, 0.52, 1.1, 'sine', 0.2);
      break;
    case 'laugh':
      for (let i = 0; i < 5; i++) sweep(520 - i * 18, 380 - i * 18, i * 0.13, 0.1, 'triangle', 0.1);
      break;
    case 'kiss':
      sweep(900, 2200, 0, 0.09, 'sine', 0.12);
      noise(0.08, 0.04, 3000, 0.2);
      break;
    case 'fart':
      tone(90, 0, 0.45, 'sawtooth', 0.12);
      noise(0, 0.4, 300, 0.25);
      break;
    case 'chest':
    case 'complete':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.14));
      break;
  }
}

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* qo'llab-quvvatlanmaydi */
  }
}
