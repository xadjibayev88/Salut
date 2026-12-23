// O'quvchining haqiqiy natijasi → liboslarni ochish shartlari uchun raqamlar.
import type { Progress } from '../mascot3d';
import type { GameState } from './game';

export const outfitProgress = (s: GameState, now = new Date()): Progress => ({
  lessons: s.lessonsCompleted,
  streak: s.longestStreak,
  words: Object.keys(s.words).length,
  perfect: s.perfectLessons,
  xp: s.xp,
  month: now.getMonth(),
});
