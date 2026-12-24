// Nutq ravonligi: tezlik, pauza, «eee / haligi» kabi to'ldiruvchi so'zlar.
// Hammasi qurilmada, o'quvchining haqiqiy ovozi va gapidan hisoblanadi — taxminiy baho emas, o'lchangan son.
import type { ExplainLang } from '../../data/characters';

/** Gap ichida shundan uzun jimlik — pauza. */
export const PAUSE_MS = 700;

export interface SpeechNumbers {
  /** O'quvchi haqiqatan ovoz chiqargan vaqt (ms). */
  talkMs: number;
  /** Gap ichidagi pauzalar soni va eng uzuni. */
  pauses: number;
  longestMs: number;
  /** Eng uzun uzluksiz gapirgan bo'lagi (ms). */
  streakMs: number;
}

export class FluencyMeter {
  private n: SpeechNumbers = { talkMs: 0, pauses: 0, longestMs: 0, streakMs: 0 };
  private open = false;
  private spoke = false;
  private quiet = 0;
  private run = 0;
  /** O'quvchining navbati boshlandi / tugadi. Tugashdan oldingi jimlik pauza hisoblanmaydi. */
  turn(on: boolean) {
    this.open = on;
    this.spoke = false;
    this.quiet = 0;
    this.run = 0;
  }
  step(loud: boolean, ms: number) {
    if (!this.open || !(ms > 0) || ms > 1000) return;
    if (!loud) {
      if (this.spoke) this.quiet += ms;
      return;
    }
    if (this.quiet >= PAUSE_MS) {
      this.n.pauses++;
      this.n.longestMs = Math.max(this.n.longestMs, this.quiet);
      this.run = 0;
    }
    this.quiet = 0;
    this.spoke = true;
    this.run += ms;
    this.n.talkMs += ms;
    this.n.streakMs = Math.max(this.n.streakMs, this.run);
  }
  read = (): SpeechNumbers => ({ ...this.n });
}

export const addNumbers = (a: SpeechNumbers, b: SpeechNumbers): SpeechNumbers => ({
  talkMs: a.talkMs + b.talkMs,
  pauses: a.pauses + b.pauses,
  longestMs: Math.max(a.longestMs, b.longestMs),
  streakMs: Math.max(a.streakMs, b.streakMs),
});

/** Faqat har doim to'ldiruvchi bo'ladigan so'zlar: «like», «ben» kabi oddiy ma'nosi ham borlari sanalmaydi. */
const TARGET_FILLERS = ['euh', 'heu', 'euhm'];
const FILLERS: Record<ExplainLang, string[]> = {
  uz: ['eee', 'eem', 'mmm', 'haligi', 'anaqa', 'nima edi'],
  ru: ['эээ', 'эм', 'ммм', 'типа', 'короче', 'как бы', 'это самое'],
  en: ['um', 'umm', 'uh', 'uhm', 'erm', 'hmm', 'you know', 'i mean'],
  kk: ['эээ', 'ммм', 'әлгі', 'жаңағы'],
  ky: ['эээ', 'ммм', 'тиги', 'жанагы'],
  tg: ['эээ', 'ммм', 'ҳалиги'],
  tr: ['eee', 'ııı', 'şey', 'hani'],
  zh: ['嗯', '呃'],
  hi: ['उम', 'हम्म'],
  ko: ['음', '어', '으음'],
  ja: ['えっと', 'ええと', 'えーと'],
  id: ['eee', 'emm', 'anu'],
};
/** Bu tillarda so'zlar orasida bo'sh joy yo'q. */
const SOLID = new Set<ExplainLang>(['zh', 'ja']);
const LATIN = /[a-z]/;

const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\s'’-]/gu, ' ').replace(/\s+/g, ' ').trim();

export function countFillers(turns: string[], lang: ExplainLang): number {
  const list = [...new Set([...FILLERS[lang], ...TARGET_FILLERS])];
  return turns.reduce((n, t) => {
    const text = ` ${clean(t).replace(/ /g, '  ')} `;
    return n + list.reduce((k, f) => k + (text.split(SOLID.has(lang) && !LATIN.test(f) ? f : ` ${f.replace(/ /g, '  ')} `).length - 1), 0);
  }, 0);
}

export interface SpeechReport extends SpeechNumbers {
  /** Daqiqada aytilgan so'z; juda kam gapirilgan bo'lsa — null. */
  pace: number | null;
  fillers: number;
}

export function speechReport(turns: string[], numbers: SpeechNumbers, lang: ExplainLang): SpeechReport {
  const words = turns.flatMap((t) => clean(t).split(' ')).filter(Boolean);
  const minutes = numbers.talkMs / 60_000;
  return {
    ...numbers,
    pace: words.length >= 6 && numbers.talkMs >= 4000 ? Math.round(words.length / minutes) : null,
    fillers: countFillers(turns, lang),
  };
}

/**
 * Ravonlik bahosi 0–100: ravon gap — kam pauza, kam to'ldiruvchi so'z va uzunroq uzluksiz bo'laklar.
 * Tezlik bahoga kirmaydi: yangi o'rganayotgan odam sekin, lekin ravon gapirishi mumkin.
 */
export function fluencyScore(r: SpeechReport, turns: number): number | null {
  if (r.pace === null || turns < 2) return null;
  const minutes = Math.max(r.talkMs / 60_000, 0.1);
  const pauses = Math.min(35, (r.pauses / minutes) * 4);
  const fillers = Math.min(25, (r.fillers / minutes) * 4);
  const flow = Math.min(20, Math.max(0, 20 - (r.streakMs / 1000) * 2.5));
  return Math.round(Math.max(10, 100 - pauses - fillers - flow));
}
