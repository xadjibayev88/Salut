// Har emotsiyaning tayyor kadri (webp): model yuklanguncha va kuchsiz telefonda ko'rinadi.
import type { Emotion } from './emotions';

const FULL = import.meta.glob('./posters/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const BUST = import.meta.glob('./posters/bust/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const poster = (e: Emotion, bust = false): string =>
  bust ? BUST[`./posters/bust/${e}.webp`] ?? BUST['./posters/bust/idle.webp'] : FULL[`./posters/${e}.webp`] ?? FULL['./posters/idle.webp'];
