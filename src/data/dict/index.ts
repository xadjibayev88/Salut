// Lug'at ma'lumoti: A1–B2 qatorlarini o'qiydi va joriy til uchun so'zlar ro'yxatini beradi.
export type TargetLang = 'de' | 'en' | 'fr' | 'ru' | 'ja' | 'pl';
import { A1 } from './a1';
import { A2 } from './a2';
import { B1 } from './b1';
import { C1 } from './c1';
import { EXAMPLES } from './examples';

export type DictLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export const DICT_LEVELS: DictLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export type DictEntry = {
  uz: string;
  level: DictLevel;
  topic: string;
  emoji: string;
  /** Maqsad tildagi so'z. */
  word: string;
  /** Yaponcha o'qilishi (faqat ja). */
  reading?: string;
  /** Misol gap: maqsad tilda, (yaponchada o'qilishi) va o'zbekcha. */
  ex?: { text: string; reading?: string; uz: string };
};

type Row = { uz: string; level: DictLevel; topic: string; emoji: string; t: Record<TargetLang, string>; jaR: string };

export const TOPICS: Record<string, string> = {
  salom: 'Salomlashish',
  oila: 'Oila',
  raqam: 'Raqamlar',
  vaqt: 'Vaqt',
  ovqat: 'Ovqat',
  uy: 'Uy-joy',
  shahar: 'Shahar',
  transport: 'Transport',
  ish: 'Ish',
  pul: 'Pul va bank',
  tana: 'Tana',
  sifat: 'Sifatlar',
  fel: "Fe'llar",
  rang: 'Ranglar',
  kiyim: 'Kiyim',
  havo: 'Ob-havo',
  salomatlik: 'Salomatlik',
  hujjat: 'Hujjatlar',
  his: "His-tuyg'u",
  soz: "Bog'lovchi so'zlar",
  huquq: 'Huquq',
  talim: "Ta'lim",
  jamiyat: 'Jamiyat',
};

function parse(src: string): Row[] {
  const out: Row[] = [];
  for (const line of src.split('\n')) {
    const p = line.split('|');
    if (p.length !== 11) continue;
    const [uz, level, topic, emoji, de, en, fr, ru, ja, jaR, pl] = p.map((s) => s.trim());
    if (!DICT_LEVELS.includes(level as DictLevel)) continue;
    out.push({ uz, level: level as DictLevel, topic, emoji, t: { de, en, fr, ru, ja, pl } as Record<TargetLang, string>, jaR });
  }
  return out;
}

let rows: Row[] | null = null;
function allRows(): Row[] {
  if (!rows) rows = [...parse(A1), ...parse(A2), ...parse(B1), ...parse(C1)];
  return rows;
}

type Ex = { uz: string; t: Record<TargetLang, string>; jaR: string };
let exMap: Map<string, Ex> | null = null;
function examples(): Map<string, Ex> {
  if (exMap) return exMap;
  exMap = new Map();
  for (const line of EXAMPLES.split('\n')) {
    const p = line.split('|').map((x) => x.trim());
    if (p.length !== 9) continue;
    const [key, uz, de, en, fr, ru, ja, jaR, pl] = p;
    exMap.set(key, { uz, t: { de, en, fr, ru, ja, pl } as Record<TargetLang, string>, jaR });
  }
  return exMap;
}

/** O'zbekcha so'z bo'yicha misol gap (bo'lsa). */
export function exampleFor(uz: string, lang: TargetLang): DictEntry['ex'] {
  const e = examples().get(uz);
  if (!e || !e.t[lang]) return undefined;
  return { text: e.t[lang], reading: lang === 'ja' ? e.jaR : undefined, uz: e.uz };
}

/** Joriy til uchun lug'at (takrorlarsiz). */
export function dictFor(lang: TargetLang): DictEntry[] {
  const seen = new Set<string>();
  const out: DictEntry[] = [];
  for (const r of allRows()) {
    const word = r.t[lang];
    if (!word || word === '—') continue;
    const key = `${r.uz}|${word}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ uz: r.uz, level: r.level, topic: r.topic, emoji: r.emoji, word, reading: lang === 'ja' ? r.jaR : undefined, ex: exampleFor(r.uz, lang) });
  }
  return out;
}

/** Reja darajasidan lug'at darajasiga: foydalanuvchi bilgan darajadan bir pog'ona yuqoridan boshlanadi. */
export function startLevel(plan: string | undefined): DictLevel {
  if (plan === 'A1') return 'A2';
  if (plan === 'A2') return 'B1';
  if (plan === 'B1') return 'B2';
  if (plan === 'B2') return 'C1';
  return 'A1';
}

/** Darajasi `from` bo'lganlar birinchi, keyin yuqorilari, oxirida pastlari. */
export function orderByLevel<T extends { level: DictLevel }>(list: T[], from: DictLevel): T[] {
  const i0 = DICT_LEVELS.indexOf(from);
  const rank = (l: DictLevel) => {
    const i = DICT_LEVELS.indexOf(l);
    return i >= i0 ? i - i0 : 10 + (i0 - i);
  };
  return [...list].sort((a, b) => rank(a.level) - rank(b.level));
}

/** Qidiruv: o'zbekcha yoki maqsad tildagi so'z bo'yicha, harf kattaligiga qaramay. */
export function searchDict(list: DictEntry[], q: string): DictEntry[] {
  const s = q.trim().toLowerCase();
  if (!s) return list;
  return list.filter((e) => e.uz.toLowerCase().includes(s) || e.word.toLowerCase().includes(s) || (e.reading ?? '').toLowerCase().includes(s));
}
