// O'yinlar yadrosi: savollar, tezlik, ball, rekord va nutqni solishtirish. DOM yo'q — hammasi testlanadi (core.test.ts).
// Uchala til ilovasida bir xil fayl; ilovaga xos narsa faqat host.tsx da.
import type { GameState } from '../engine/game';

export type Rng = () => number;
/** w — o'rganilayotgan tildagi so'z, m — foydalanuvchi tilidagi ma'nosi. */
/** k — kursdagi o'zbekcha kalit; alt — ovoz aniqlagich boshqa yozuvda qaytarishi mumkin bo'lgan ko'rinishi (家族 / かぞく). */
export interface AWord { w: string; m: string; k: string; alt?: string }
export type GameId = 'lanes' | 'wheel' | 'cloud' | 'rain' | 'spar';
export const GAME_IDS: readonly GameId[] = ['lanes', 'wheel', 'cloud', 'rain', 'spar'];

export const LIVES = 3;
const FIRST_WORDS = 24;
const WORDS_PER_LEVEL = 8;
const ANSWERS_PER_LEVEL = 5;

export const shuffle = <T,>(a: readonly T[], r: Rng): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

// ---------- Savollar ----------
export interface Question { word: AWord; ask: string; options: string[]; answer: number; /** Variantlar o'rganilayotgan tildami. */ target: boolean }

export const levelOf = (correct: number) => Math.floor(correct / ANSWERS_PER_LEVEL);
/** Birinchi savollar kurs boshidagi so'zlardan, keyin doira kengayadi. Yaqinda chiqqan so'z takrorlanmaydi. */
export function nextWord(pool: readonly AWord[], correct: number, recent: readonly string[], r: Rng): AWord {
  const open = pool.slice(0, FIRST_WORDS + levelOf(correct) * WORDS_PER_LEVEL);
  const fresh = open.filter((w) => !recent.includes(w.w));
  const from = fresh.length ? fresh : open;
  return from[Math.floor(r() * from.length)];
}
/** Noto'g'ri variantlar: na so'zi, na ma'nosi to'g'ri javobga teng. */
export function makeQuestion(pool: readonly AWord[], word: AWord, target: boolean, r: Rng, n = 3): Question {
  const right = target ? word.w : word.m;
  const wrong: string[] = [];
  for (const x of shuffle(pool, r)) {
    if (wrong.length === n - 1) break;
    if (x.w === word.w || x.m === word.m) continue;
    const o = target ? x.w : x.m;
    if (!wrong.includes(o)) wrong.push(o);
  }
  const options = shuffle([right, ...wrong], r);
  return { word, ask: target ? word.m : word.w, options, answer: options.indexOf(right), target };
}

// ---------- Tezlik va ball ----------
/** Darvoza yetib kelguncha (ms): 5.2 s dan boshlanadi, 2.6 s dan tezlashmaydi — o'qishga ulgurish kerak. */
export const gateMs = (correct: number) => Math.max(2600, 5200 - levelOf(correct) * 320);
/** So'z yerga tushguncha (ms). Ovozda aytish uzoqroq vaqt oladi. */
export const dropMs = (correct: number, voice: boolean) => Math.max(voice ? 5200 : 3600, (voice ? 9000 : 6400) - levelOf(correct) * 420);
/** Ketma-ket to'g'ri javob ko'proq beradi: 10, har 5 tadan keyin +5, ko'pi 25. */
export const pointsFor = (combo: number) => Math.min(25, 10 + Math.floor(Math.max(0, combo - 1) / 5) * 5);

/** Uyqu buluti: 1 — uzoqda, 0 — yetib keldi. */
export const CLOUD_MS = 60_000;
const CLOUD_GRACE_MS = 2500;
export function cloudStep(gap: number, speaking: boolean, atMs: number, dtMs: number): number {
  const dt = Math.min(dtMs, 250) / 1000;
  if (speaking) return Math.min(1, gap + 0.16 * dt);
  if (atMs < CLOUD_GRACE_MS) return gap;
  return Math.max(0, gap - (0.1 + 0.08 * Math.min(1, atMs / CLOUD_MS)) * dt);
}

export interface TalkNumbers { talkMs: number; totalMs: number; pauses: number; longestMs: number }
/** Uzluksizlik 0–100: faqat ovozdan o'lchanadi (gapirilgan vaqt ulushi, minus uzun pauzalar). Juda kam gapirilsa — null. */
export function talkScore(n: TalkNumbers): number | null {
  if (n.talkMs < 3000 || n.totalMs <= 0) return null;
  const flow = Math.min(1, n.talkMs / (n.totalMs * 0.85)) * 100;
  return Math.max(1, Math.round(flow - Math.min(30, n.pauses * 3) - Math.min(15, Math.max(0, n.longestMs - 2000) / 400)));
}
export const PAUSE_MS = 700;
/** Har kadrda chaqiriladi: gapirilgan vaqt va pauzalarni yig'adi. Boshidagi va oxiridagi jimlik pauza emas. */
export class TalkMeter {
  n: TalkNumbers = { talkMs: 0, totalMs: 0, pauses: 0, longestMs: 0 };
  private quiet = 0;
  private spoke = false;
  step(speaking: boolean, dt: number) {
    if (!(dt > 0) || dt > 1000) return;
    this.n.totalMs += dt;
    if (!speaking) { if (this.spoke) this.quiet += dt; return; }
    if (this.quiet >= PAUSE_MS) { this.n.pauses++; this.n.longestMs = Math.max(this.n.longestMs, this.quiet); }
    this.quiet = 0;
    this.spoke = true;
    this.n.talkMs += dt;
  }
}

// ---------- Nutqni solishtirish ----------
const ARTICLE = /^(l'|d'|le |la |les |un |une |des |du |der |die |das |ein |eine |the |a |an |to |sich |se |s')/;
/** Harf kattaligi, tinish belgisi, urg'u belgisi va artikl farqi xato hisoblanmaydi. */
export function plain(s: string): string {
  const t = s.toLowerCase().replace(/[‘’ʻʼ`]/g, "'").normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
    .replace(/ł/g, 'l').replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{M}\p{N}'\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.replace(ARTICLE, '').trim();
}
const SOLID = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7a3]/;
/** Aytilgan gapda shu so'z bormi. Koreyscha va yaponchada bo'sh joy ahamiyatsiz, boshqa tillarda so'z to'liq bo'lishi kerak. */
export function heard(said: string, word: string): boolean {
  const w = plain(word), s = said.toLowerCase().normalize('NFC');
  if (!w) return false;
  if (SOLID.test(w)) return s.replace(/[\s.,!?。、]/g, '').includes(w.replace(/\s/g, ''));
  return ` ${plain(` ${said}`).replace(/[']/g, ' ')} `.includes(` ${w.replace(/[']/g, ' ')} `);
}

/** Aniqlagich matnni yig'ib boradi: yangi so'z tushganidan keyin aytilgan qismini ajratamiz. */
export function freshPart(text: string, before: string): string {
  if (!before) return text;
  if (text.startsWith(before)) return text.slice(before.length);
  let i = 0;
  while (i < text.length && text[i] === before[i]) i++;
  while (i > 0 && !/\s/.test(text[i - 1])) i--;
  return text.slice(i);
}
export const said = (text: string, x: AWord) => heard(text, x.w) || (!!x.alt && heard(text, x.alt));

/** Shu tildagi so'zlar: lotin yozuvida so'z, boshqa yozuvlarda — shu yozuvdagi bo'lak. */
export function targetWords(text: string, script: RegExp): string[] {
  return plain(` ${text}`).split(/[\s']+/).filter((w) => w.length > 0 && script.test(w));
}

// ---------- Bahs ringi ----------
export const SPAR_HP = 100;
export const SPAR_ROUNDS = 6;
/** Zarba kuchi: shu bahsda birinchi marta ishlatilgan so'zlar soni. Kamida 2 ta so'z bo'lmasa zarba yo'q. */
export function sparHit(words: readonly string[], used: ReadonlySet<string>): { dmg: number; fresh: string[] } {
  const all = [...new Set(words)];
  const fresh = all.filter((w) => !used.has(w));
  if (all.length < 2 || !fresh.length) return { dmg: 0, fresh };
  return { dmg: Math.min(36, 8 + fresh.length * 4), fresh };
}

// ---------- Rekord ----------
export interface GameRecord { best: number; plays: number }
export const recordOf = (s: GameState, id: GameId): GameRecord => s.arcade?.[id] ?? { best: 0, plays: 0 };
/** Rekord faqat haqiqiy natijadan yoziladi. */
export function saveResult(s: GameState, id: GameId, score: number): GameState {
  const old = recordOf(s, id);
  const best = Number.isFinite(score) ? Math.max(old.best, Math.round(score)) : old.best;
  return { ...s, arcade: { ...s.arcade, [id]: { best, plays: old.plays + 1 } } };
}
/** O'yin → XP uchun «to'g'ri javob»lar soni (kunlik chegara host'da). */
export function wins(id: GameId, v: { correct?: number; talkMs?: number; rounds?: number }): number {
  if (id === 'lanes' || id === 'rain') return v.correct ?? 0;
  if (id === 'spar') return v.rounds ?? 0;
  return Math.floor((v.talkMs ?? 0) / 10_000);
}
