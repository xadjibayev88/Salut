// Interfeys ovozlari: tugma, bo'lim, almashtirgich, oyna va natija. Bitta to'plam — public/sfx/ui (Pixabay, tools/sfx/ui_pack.py).
// Fayllar oldindan ochib qo'yiladi (dekodlangan), shuning uchun bosilganda kechikmaydi. Hech narsa tasodifiy emas:
// qaysi element bosilsa — o'sha turdagi ovoz. Profil → «Ovoz effektlari» o'chirilsa, hammasi jim.

export type UiSound = 'tap' | 'select' | 'tab' | 'on' | 'off' | 'open' | 'close' | 'correct' | 'complete' | 'wrong';

const DIR = './sfx/ui/';
const FILES = { tap: 'tap.wav', select: 'select.wav', tab: 'tab.wav', on: 'on.wav', off: 'off.wav', open: 'open.wav', close: 'close.wav', correct: 'correct.wav', complete: 'complete.mp3' } as const;
/** Interfeys ovozi past, natija ovozi balandroq. */
const GAIN: Record<UiSound, number> = { tap: 0.34, select: 0.26, tab: 0.36, on: 0.36, off: 0.32, open: 0.2, close: 0.18, correct: 0.6, complete: 0.65, wrong: 0.42 };
/** Bir bosishda ikki marta chalinmasin (umumiy qatlam va sahifaning o'zi). */
const GAP_MS = 70;

let enabled = true;
let ctx: AudioContext | null = null;
let loading = false;
let lastAt = 0;
const buffers = new Map<string, AudioBuffer>();

type Win = Window & { webkitAudioContext?: typeof AudioContext; webkitOfflineAudioContext?: typeof OfflineAudioContext };

/** Ilovada bitta audio kontekst: telefonlarda ularning soni cheklangan. */
export function audioCtx(): AudioContext | null {
  try {
    const C = window.AudioContext ?? (window as Win).webkitAudioContext;
    if (!C) return null;
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function setUiSound(on: boolean): void {
  enabled = on;
  if (on) preload();
}

function preload(): void {
  const O = window.OfflineAudioContext ?? (window as Win).webkitOfflineAudioContext;
  if (loading || !O) return;
  loading = true;
  const dec = new O(1, 1, 44100);
  for (const [name, file] of Object.entries(FILES)) {
    void fetch(DIR + file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => dec.decodeAudioData(b))
      .then((b) => buffers.set(name, b))
      .catch(() => undefined); // ovozsiz ham hammasi ishlaydi
  }
}

/** Ovoz chalindimi — yo'q bo'lsa (fayl hali kelmagan) chaqiruvchi o'zining zaxira ohangini chaladi. */
export function uiSound(kind: UiSound): boolean {
  if (!enabled) return false;
  const buf = buffers.get(kind === 'wrong' ? 'off' : kind);
  const c = buf && audioCtx();
  if (!buf || !c) return false;
  const now = performance.now();
  const soft = kind === 'tap' || kind === 'select' || kind === 'tab';
  if (soft && now - lastAt < GAP_MS) return true;
  lastAt = now;
  const src = c.createBufferSource();
  const g = c.createGain();
  src.buffer = buf;
  // Xato javob: o'sha yumshoq ikki nota, faqat pastroq — qo'pol emas, lekin farqi seziladi.
  src.playbackRate.value = kind === 'wrong' ? 0.62 : 1;
  g.gain.value = GAIN[kind];
  src.connect(g).connect(c.destination);
  src.start();
  return true;
}

const SILENT = '[data-sfx="off"], .call, .speaker, .hold-btn, input, textarea, select';
const SWITCH = '[role="switch"], .sw';
const PICK = '[role="radio"], [role="tab"], [role="option"], [aria-pressed], .ui-seg button, .seg button, .chip, .token, .choice, .option';
const CLOSE = '.box-x, .icon-btn[aria-label="Yopish"], .back-pill, [data-sfx="close"]';

/** Bosilgan elementga mos ovoz (null — jim: gapirish va qo'ng'iroqning o'z ovozi bor). */
export function soundFor(el: Element, dock = '.ui-dock'): UiSound | null {
  if (el.closest(SILENT)) return null;
  if (el.closest(dock)) return 'tab';
  if (el.matches(SWITCH) || el.querySelector(':scope > .sw')) return (el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed')) === 'true' ? 'off' : 'on';
  if (el.matches(CLOSE)) return 'close';
  return el.matches(PICK) ? 'select' : 'tap';
}

export function installUiSound(): void {
  if (typeof window === 'undefined') return;
  const idle = (window as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  const go = () => enabled && preload();
  if (idle) idle(go, { timeout: 3000 });
  else window.setTimeout(go, 1500);
}
