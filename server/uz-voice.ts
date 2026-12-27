// Bepul foydalanuvchi uchun o'zbekcha ovoz: telefonda o'zbekcha ovoz bo'lmasa, gapni server o'zi o'qiydi (POST /api/say-uz).
// Model — Gapiring Edge v2 (gapi.uz; kodi MIT, ovozi CC BY 4.0). Tashqariga hech narsa yuborilmaydi, limit va token yo'q.
import { fork, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const UZ_MAX_CHARS = 320;
const IDLE_MS = 3 * 60_000;
const JOB_MS = 12_000;
const MAX_QUEUE = 12;
const BUSY_AT = 4;
/** Takrorlanadigan qisqa gaplar («Zo'r!», salom) qayta o'qilmaydi. */
const CACHE_BYTES = 10 * 1024 * 1024;
const RETRY_MS = 60_000;
/** Ovoz jarayoni band qiladigan xotira va xavfsizlik zaxirasi. */
const NEED_BYTES = 255 * 1024 * 1024;

const ONES = ['nol', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"];
const TENS = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];
export function uzNumber(n: number): string {
  if (n < 10) return ONES[n];
  const out: string[] = [];
  let rest = n;
  for (const [size, word] of [[1e9, 'milliard'], [1e6, 'million'], [1e3, 'ming'], [100, 'yuz']] as const) {
    const k = Math.floor(rest / size);
    if (!k) continue;
    out.push(k === 1 && size <= 1000 ? word : `${uzNumber(k)} ${word}`);
    rest %= size;
  }
  if (rest >= 10) out.push(TENS[Math.floor(rest / 10)]);
  if (rest % 10) out.push(ONES[rest % 10]);
  return out.join(' ');
}
const ordinal = (w: string) => (/[aeiou]$/.test(w) ? `${w}nchi` : `${w}inchi`);

/** Model raqam va belgilarni o'qimaydi: hammasi so'zga aylantiriladi. */
export function uzSpeakable(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let t = raw.replace(/\[[^\]]*\]/g, ' ').replace(/[*_#`~<>|]/g, ' ').replace(/[ʻʼ‘’′`]/g, "'").replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, ' ');
  t = t.replace(/(\d)[ \u00a0](?=\d{3}(?!\d))/g, '$1');
  t = t.replace(/(\d{1,2}):(\d{2})(?!\d)/g, (_, h: string, m: string) => `${uzNumber(+h)}${+m ? ` ${uzNumber(+m)}` : ''}`);
  t = t.replace(/\$\s?(\d+)/g, '$1 dollar').replace(/(\d)\s?%/g, '$1 foiz').replace(/%/g, ' foiz');
  t = t.replace(/(\d+)\s?[-–]\s?(\d+)/g, (_, a: string, b: string) => (a.length < 10 && b.length < 10 ? `${uzNumber(+a)}-${uzNumber(+b)}` : `${a} ${b}`));
  t = t.replace(/(\d{1,9})-(?=\p{L})/gu, (_, d: string) => `${ordinal(uzNumber(+d))} `);
  t = t.replace(/(\d{1,9})[.,](\d{1,3})(?!\d)/g, (_, a: string, b: string) => `${uzNumber(+a)} butun ${uzNumber(+b)}`);
  t = t.replace(/\d+/g, (d) => (d.length < 10 ? uzNumber(+d) : [...d].map((x) => ONES[+x]).join(' ')));
  t = t.replace(/&/g, ' va ').replace(/\+/g, ' plyus ').replace(/=/g, ' teng ').replace(/\s*\/\s*/g, ' yoki ');
  t = t.replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').trim();
  if (t.length > UZ_MAX_CHARS) t = t.slice(0, UZ_MAX_CHARS).replace(/\s+\S*$/, '');
  return /\p{L}/u.test(t) ? t : '';
}

const CHEERFUL = new Set(['happy', 'amused', 'excited', 'proud', 'fired_up', 'surprised']);
const SOFT = new Set(['supportive', 'sad', 'nervous']);
/** Hamma xarakterda erkak ovozi (egasi 2026-12-27), faqat ohang o'zgaradi. */
export function uzVoiceOf(character: unknown, mood: unknown): { voice: 'm1'; manner: string } {
  const manner = CHEERFUL.has(String(mood)) ? 'cheerful' : SOFT.has(String(mood)) ? 'empathetic' : character === 'strict' ? 'serious' : character === 'kind' ? 'soothing' : 'warm';
  return { voice: 'm1', manner };
}

/** Konteynerda ovoz jarayoniga joy bormi (cgroup). O'qib bo'lmasa — bor deb olinadi. */
export function roomFor(need: number, read = (f: string) => readFileSync(`/sys/fs/cgroup/${f}`, 'utf8')): boolean {
  try {
    const max = Number(read('memory.max'));
    const anon = Number(/^anon (\d+)/m.exec(read('memory.stat'))?.[1]);
    return !Number.isFinite(max) || !Number.isFinite(anon) || max - anon > need;
  } catch {
    return true;
  }
}

interface Job { done: (wav: Buffer | null) => void }
type Spawn = () => ChildProcess;

export interface UzHow { voice: string; manner: string; later?: boolean }
export interface UzVoice {
  readonly available: boolean;
  warm(): void;
  /** `later` — oldindan so'ralgan keyingi gap: birinchi gaplar undan oldin o'qiladi. */
  speak(text: string, how: UzHow): Promise<Buffer | null>;
  /** Navbat uzun: telefonida o'zbekcha ovozi bor odam hozir o'sha ovozdan foydalansin. */
  busy(): boolean;
  /** Keshsiz o'qish. */
  make(text: string, how: UzHow): Promise<Buffer | null>;
  stop(): void;
}

export function createUzVoice(opt: { available: boolean; spawn: Spawn; room?: () => boolean; idleMs?: number; log?: (s: string) => void }): UzVoice {
  const log = opt.log ?? console.log;
  let child: ChildProcess | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let blockedUntil = 0;
  let seq = 0;
  const jobs = new Map<number, Job>();
  const ready = new Map<string, Promise<Buffer | null>>();
  let kept = 0;
  const drop = (c: ChildProcess) => {
    if (child !== c) return;
    child = null;
    clearTimeout(idle);
    for (const j of [...jobs.values()]) j.done(null);
  };
  const rest = () => {
    clearTimeout(idle);
    idle = setTimeout(() => { const c = child; if (c) { drop(c); c.kill(); } }, opt.idleMs ?? IDLE_MS);
    idle.unref?.();
  };
  const start = (): ChildProcess | null => {
    if (child) return child;
    if (!opt.available || Date.now() < blockedUntil) return null;
    if (opt.room && !opt.room()) {
      blockedUntil = Date.now() + RETRY_MS;
      log("O'zbekcha ovoz: xotirada joy yetmadi, bir daqiqadan keyin yana sinaladi");
      return null;
    }
    const c = opt.spawn();
    child = c;
    c.on('message', (m: { id?: number; wav?: Uint8Array; error?: string }) => {
      if (m.error) log(`O'zbekcha ovoz xatosi: ${m.error}`);
      if (m.id) jobs.get(m.id)?.done(m.wav ? Buffer.from(m.wav) : null);
    });
    c.on('error', () => { blockedUntil = Date.now() + RETRY_MS; drop(c); });
    c.on('exit', (code, signal) => {
      if (child === c) { blockedUntil = Date.now() + RETRY_MS; log(`O'zbekcha ovoz to'xtadi (${signal ?? code})`); }
      drop(c);
    });
    return c;
  };
  return {
    available: opt.available,
    warm() { if (start()) rest(); },
    busy: () => jobs.size >= BUSY_AT,
    speak(text, how) {
      const key = `${how.voice}|${how.manner}|${text}`;
      const had = ready.get(key);
      if (had) { ready.delete(key); ready.set(key, had); return had; }
      const job = this.make(text, how);
      ready.set(key, job);
      void job.then((wav) => {
        if (!wav) return void ready.delete(key);
        kept += wav.length;
        for (const [k, p] of ready) {
          if (kept <= CACHE_BYTES) break;
          if (k === key) continue;
          ready.delete(k);
          void p.then((w) => { kept -= w?.length ?? 0; });
          break;
        }
      });
      return job;
    },
    make(text, how) {
      if (jobs.size >= MAX_QUEUE) return Promise.resolve(null);
      const c = start();
      if (!c) return Promise.resolve(null);
      rest();
      const id = ++seq;
      return new Promise((resolve) => {
        const timer = setTimeout(() => { try { c.send({ cancel: id }); } catch { /* yopilgan */ } done(null); }, JOB_MS);
        const done = (wav: Buffer | null) => { clearTimeout(timer); jobs.delete(id); resolve(wav); };
        jobs.set(id, { done });
        try { c.send({ id, text, ...how }); } catch { done(null); }
      });
    },
    stop() { const c = child; if (c) { drop(c); c.kill(); } },
  };
}

const DIR = process.env.UZ_VOICE_DIR ?? fileURLToPath(new URL('./uz-voice/model', import.meta.url));
export const uzVoice = createUzVoice({
  available: process.env.UZ_VOICE !== '0' && existsSync(`${DIR}/flow_lm_main_int8.onnx`),
  room: () => roomFor(NEED_BYTES),
  spawn: () => fork(fileURLToPath(new URL('./uz-voice/worker.mjs', import.meta.url)), [], {
    serialization: 'advanced',
    execArgv: ['--max-old-space-size=64', '--max-semi-space-size=1'],
    // Kalitlar bu jarayonga berilmaydi.
    env: { PATH: process.env.PATH, UZ_VOICE_DIR: DIR, ORT_DISABLE_TELEMETRY: '1', NODE_NO_WARNINGS: '1' },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  }),
});
