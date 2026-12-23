// O'quvchining haqiqiy natijasi → liboslarni ochish shartlari uchun raqamlar.
import { OUTFITS, unlocked, type Outfit, type Progress } from '../mascot3d/outfits';
import type { GameState } from './game';

export const outfitProgress = (s: GameState, now = new Date()): Progress => ({
  lessons: s.lessonsCompleted,
  streak: s.longestStreak,
  words: Object.keys(s.words).length,
  perfect: s.perfectLessons,
  xp: s.xp,
  month: now.getMonth(),
});

/** Yangi ochilgan, hali ko'rsatilmagan liboslar. */
export const freshOutfits = (s: GameState, now?: Date): Outfit[] => {
  const p = outfitProgress(s, now);
  return OUTFITS.filter((o) => unlocked(o, p) && !(s.outfitsSeen ?? []).includes(o.id));
};
