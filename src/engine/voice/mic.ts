// Mikrofon: ruxsat, ovoz darajasi va ovoz faolligini aniqlash (VAD).
// Echo-cancellation yoqilgan — Vivi ovozi mikrofonga qaytib tushmasligi uchun.

export type MicError = 'denied' | 'notfound' | 'busy' | 'unsupported' | 'blocked';

export function micErrorCode(e: unknown): MicError {
  const name = (e as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'notfound';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'unsupported';
}

export interface VadOptions {
  /** Shovqindan necha marta baland bo'lsa — nutq. */
  ratio?: number;
  /** Nutq boshlandi deyish uchun minimal davomiylik (ms). */
  startMs?: number;
  /** Nutq tugadi deyish uchun jimlik (ms). */
  endMs?: number;
}

/** Gap tugadi deyish uchun jimlik: qisqa javobda tez, uzun gapda sabrliroq — o'quvchi o'ylab to'xtaganda gapi kesilmaydi. */
export const quietMs = (spokenMs: number, base = 800) => Math.min(base + 450, base + spokenMs * 0.09);

export class Mic {
  stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private raf = 0;
  private data = new Float32Array(1024);
  private noise = 0.006;
  private mins: number[] = [];
  private winSum = 0;
  private winN = 0;
  private winStart = 0;
  private speaking = false;
  private aboveSince = 0;
  private belowSince = 0;
  private spokeAt = 0;
  /** Shu gapning o'rtacha balandligi. */
  private voice = 0;
  level = 0;
  onLevel?: (level: number) => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  vad: Required<VadOptions> = { ratio: 3.2, startMs: 200, endMs: 800 };
  /** VAD vaqtincha o'chirilishi mumkin (masalan, bosib gapirish rejimida). */
  vadEnabled = true;
  /** Ustoz gapirayapti: karnaydagi o'z ovozi «o'quvchi gapirdi» deb tushunilmasin — chegara balandroq, faqat aniq gap uni bo'ladi. */
  guard = false;

  static supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  async open(): Promise<void> {
    if (this.stream) return;
    if (!Mic.supported()) throw Object.assign(new Error('unsupported'), { code: 'unsupported' as MicError });
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e) {
      throw Object.assign(new Error('mic'), { code: micErrorCode(e) });
    }
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new C();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.data = new Float32Array(this.analyser.fftSize);
    src.connect(this.analyser);
    const started = performance.now();
    this.winStart = started;
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(this.data);
      let sum = 0;
      for (let i = 0; i < this.data.length; i++) sum += this.data[i] * this.data[i];
      const rms = Math.sqrt(sum / this.data.length);
      const now = performance.now();
      // Shovqin darajasi = so'nggi ~2 soniyadagi eng past 100 ms'lik daraja (so'zlar orasidagi pauzalar).
      // O'quvchi boshidanoq gapirsa yoki fonda shovqin bo'lsa ham to'g'ri moslashadi.
      this.winSum += rms;
      this.winN++;
      if (now - this.winStart >= 100) {
        this.mins.push(this.winSum / this.winN);
        if (this.mins.length > 20) this.mins.shift();
        this.winSum = 0;
        this.winN = 0;
        this.winStart = now;
        const floor = Math.max(0.002, Math.min(...this.mins));
        this.noise = now - started < 600 ? floor : this.noise * 0.8 + floor * 0.2;
      }
      this.level = Math.min(1, rms / Math.max(0.02, this.noise * 8));
      this.onLevel?.(this.level);
      if (!this.vadEnabled) return;
      let threshold = this.guard && !this.speaking ? Math.max(0.055, this.noise * this.vad.ratio * 2) : Math.max(0.012, this.noise * this.vad.ratio);
      // To'xtovsiz uzun gapda «shovqin» gapning o'zidan o'lchanib qoladi — chegara gap balandligidan oshib, uni o'rtasida kesmasin.
      // Bir tekis fon (ventilyator, mashina) esa gap emas: unda cheklov yo'q va tinglash o'zi tugaydi.
      if (this.speaking && Math.max(...this.mins) > Math.min(...this.mins) * 1.6) threshold = Math.min(threshold, Math.max(0.012, this.voice * 0.4));
      if (rms > threshold) {
        this.voice = this.voice ? this.voice * 0.97 + rms * 0.03 : rms;
        this.belowSince = 0;
        if (!this.aboveSince) this.aboveSince = now;
        if (!this.speaking && now - this.aboveSince >= this.vad.startMs + (this.guard ? 120 : 0)) {
          this.speaking = true;
          this.spokeAt = this.aboveSince;
          this.voice = rms;
          this.onSpeechStart?.();
        }
      } else {
        this.aboveSince = 0;
        if (this.speaking) {
          if (!this.belowSince) this.belowSince = now;
          if (now - this.belowSince >= quietMs(this.belowSince - this.spokeAt, this.vad.endMs)) {
            this.speaking = false;
            this.onSpeechEnd?.();
          }
        }
      }
    };
    loop();
  }

  resetVad() {
    this.speaking = false;
    this.aboveSince = 0;
    this.belowSince = 0;
  }

  close() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.ctx?.close().catch(() => undefined);
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
  }
}
