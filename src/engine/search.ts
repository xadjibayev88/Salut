// Ilova bo'ylab qidiruv: darslar, so'zlar, bo'limlar. Hammasi telefonda, internetsiz ishlaydi.
import { COURSE } from '../data/course';
import { dictFor, searchDict } from '../data/dict';
import { isLessonUnlocked, type GameState } from './game';

export type Hit =
  | { kind: 'lesson'; id: string; title: string; sub: string; locked: boolean }
  | { kind: 'word'; id: string; title: string; sub: string }
  | { kind: 'page'; id: string; title: string; sub: string };

type Page = { id: string; title: string; sub: string; keys: string };
export const PAGES: readonly Page[] = [
  { id: 'tutor', title: 'Vivi bilan suhbat', sub: 'Ovozli yoki matnli', keys: 'chat ai ustoz gapirish suhbat ovoz savol' },
  { id: 'practice', title: 'Mashqlar', sub: 'Takrorlash, xatolar, tinglash', keys: 'takrorlash xato tinglash mashq' },
  { id: 'dict', title: "Lug'at", sub: "1600 dan ortiq so'z", keys: "lugat so'z tarjima soz dictionary" },
  { id: 'leagues', title: 'Turnir', sub: 'Haftalik liga va vazifalar', keys: 'liga reyting vazifa turnir' },
  { id: 'shop', title: "Do'kon va Super", sub: 'Tanga, baliqcha, obuna', keys: "dokon super obuna premium tanga tolov to'lov" },
  { id: 'profile', title: 'Profil', sub: 'Natijalar, yutuqlar, sozlamalar', keys: "sozlama hisob til mavzu parol pin yutuq statistika chiqish" },
  { id: 'wardrobe', title: 'Vivi garderobi', sub: 'Liboslar', keys: 'libos kiyim garderob maskot' },
  { id: 'about', title: 'Biz haqimizda', sub: 'Aloqa va ulashish', keys: 'aloqa yordam ulashish haqida' },
];

/** Bosh harf, apostrof va diakritika farqisiz: «café» = «cafe», «so'z» = «soz». */
export const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘ʻʼ`]/g, '').trim();

const LESSONS = COURSE.flatMap((u, i) => u.lessons.map((l) => ({ id: l.id, title: l.title, sub: `${i + 1}-liniya, ${u.title}`, key: fold(`${l.title} ${u.title} ${u.description} ${l.words.map((w) => `${w.fr} ${w.uz}`).join(' ')}`), head: fold(l.title) })));

export function searchAll(state: GameState, q: string, max = 6): Hit[] {
  const f = fold(q);
  if (!f) return [];
  const pages = PAGES.filter((p) => fold(`${p.title} ${p.keys}`).includes(f)).slice(0, 3).map((p): Hit => ({ kind: 'page', id: p.id, title: p.title, sub: p.sub }));
  const lessons = LESSONS.filter((l) => l.key.includes(f))
    .sort((a, b) => Number(b.head.includes(f)) - Number(a.head.includes(f)))
    .slice(0, max)
    .map((l): Hit => ({ kind: 'lesson', id: l.id, title: l.title, sub: l.sub, locked: !isLessonUnlocked(state, l.id) }));
  const words = searchDict(dictFor('fr'), q).slice(0, max).map((w): Hit => ({ kind: 'word', id: w.word, title: w.word, sub: w.uz }));
  return [...pages, ...lessons, ...words];
}

const RECENT_KEY = 'voila.search.recent';
const RECENT_MAX = 6;
export function recentSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
export function rememberSearch(q: string): void {
  const t = q.trim();
  if (t.length < 2) return;
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...recentSearches().filter((x) => fold(x) !== fold(t))].slice(0, RECENT_MAX)));
  } catch {
    /* saqlab bo'lmasa — tarixsiz ishlayveradi */
  }
}
