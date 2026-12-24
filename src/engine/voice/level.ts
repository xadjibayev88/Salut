// Ovoz balandligi va og'iz shakli uchun yagona shina. React holatidan o'tmaydi: maskotning og'zi va atrofidagi to'lqin
// har kadrda shu yerdan o'qiydi, suhbat ekrani esa bekorga qayta chizilmaydi.

/** a — keng ochiq, o — dumaloq (o, u), e — yoyilgan (e, i). */
export type MouthShape = 'a' | 'o' | 'e';

let out = 0;
let mic = 0;
let shape: MouthShape = 'a';

export const voiceLevel = {
  /** Ustoz ovozi, 0..1 (0 — og'iz yopiq). */
  out: () => out,
  /** O'quvchi mikrofoni, 0..1. */
  mic: () => mic,
  shape: () => shape,
  setOut(level: number, s: MouthShape = shape) {
    out = clamp(level);
    shape = s;
  },
  setMic(level: number) {
    mic = clamp(level);
  },
  reset() {
    out = 0;
    mic = 0;
    shape = 'a';
  },
};
const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);

/** Balandlik o'lchab bo'lmaydigan ovoz (telefonning o'z ovozi): bo'g'inlarga o'xshash ochilib-yopilish. */
export function syllables(ms: number): { level: number; shape: MouthShape } {
  const t = ms / 1000;
  const beat = Math.abs(Math.sin(t * 7.9 + Math.sin(t * 2.3) * 1.7));
  const phrase = Math.max(0, Math.sin(t * 1.35 + 0.6) * 0.45 + 0.62);
  const level = Math.min(1, beat * beat * phrase);
  return { level: level < 0.12 ? 0 : level, shape: (['a', 'e', 'a', 'o'] as const)[Math.floor(t * 2.52) % 4] };
}

/** Energiya qaysi chastotada: past — «o/u», yuqori — «i/e», o'rta — «a». Chegaralar nutqning birinchi ikki formantasidan. */
export function shapeOf(low: number, mid: number, high: number): MouthShape {
  const sum = low + mid + high;
  if (sum <= 0) return 'a';
  if (high / sum > 0.34 && high > mid * 0.9) return 'e';
  if (low / sum > 0.56 && mid / sum < 0.3) return 'o';
  return 'a';
}

/** Tez ochiladi, sekinroq yopiladi — lab harakati shunday ko'rinadi. */
const ATTACK = 0.58;
const RELEASE = 0.26;
/** Shakl bir zumda sakramasligi uchun kamida shuncha turadi. */
const HOLD_MS = 90;

export class VoiceMeter {
  private env = 0;
  private floor = 0.02;
  private wave: Uint8Array;
  private bins: Uint8Array;
  private shape: MouthShape = 'a';
  private since = 0;
  constructor(private an: AnalyserNode, private rate = 48000) {
    this.wave = new Uint8Array(an.fftSize);
    this.bins = new Uint8Array(an.frequencyBinCount);
  }
  private band(from: number, to: number) {
    const hz = this.rate / this.an.fftSize;
    let s = 0;
    for (let i = Math.max(1, Math.round(from / hz)); i <= Math.min(this.bins.length - 1, Math.round(to / hz)); i++) s += this.bins[i];
    return s;
  }
  read(now: number): { level: number; shape: MouthShape } {
    this.an.getByteTimeDomainData(this.wave);
    let sum = 0;
    for (const v of this.wave) { const x = (v - 128) / 128; sum += x * x; }
    const rms = Math.sqrt(sum / this.wave.length);
    this.floor = Math.min(this.floor * 0.995 + rms * 0.005, 0.05);
    const target = Math.max(0, Math.min(1, (rms - this.floor * 1.2) * 5.5));
    this.env += (target - this.env) * (target > this.env ? ATTACK : RELEASE);
    if (this.env > 0.08 && now - this.since > HOLD_MS) {
      this.an.getByteFrequencyData(this.bins);
      const s = shapeOf(this.band(220, 620), this.band(700, 1350), this.band(1700, 3400));
      if (s !== this.shape) { this.shape = s; this.since = now; }
    }
    return { level: this.env < 0.03 ? 0 : this.env, shape: this.shape };
  }
}
