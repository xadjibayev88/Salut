// O'yinlardan XP: har to'g'ri javob uchun, kunlik chegara bilan (turnir adolatli qolishi uchun).
import { dayKey } from './time';
import { grantXp, type GameState } from './game';

export const GAME_XP_PER_WIN = 4;
export const GAME_XP_DAILY_CAP = 80;
export const gameXpFor = (correct: number): number => correct * GAME_XP_PER_WIN;
export function gameXpLeft(s: GameState, now = new Date()): number {
  return Math.max(0, GAME_XP_DAILY_CAP - (s.gameXpByDay?.[dayKey(now)] ?? 0));
}
export function applyGameXp(s: GameState, xp: number, now = new Date()): { state: GameState; xp: number } {
  const give = Math.max(0, Math.min(Math.round(xp), gameXpLeft(s, now)));
  if (!give) return { state: s, xp: 0 };
  const today = dayKey(now);
  return { state: { ...grantXp(s, give, now), gameXpByDay: { [today]: (s.gameXpByDay?.[today] ?? 0) + give } }, xp: give };
}
