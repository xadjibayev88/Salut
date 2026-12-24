// O'yinlarning Voilà'ga ulanishi: so'zlar, ovoz, maskot, rekord va XP. Boshqa fayllar (core, gloss, o'yinlar) uch ilovada bir xil.
import { useMemo } from 'react';
import { ALL_LESSONS } from '../data/course';
import { playSfx, speak, stopSpeaking, vibrate, type Sfx } from '../engine/audio';
import { applyGameXp, gameXpFor, gameXpLeft, GAME_XP_DAILY_CAP } from '../engine/gamexp';
import { reducedMotion } from '../engine/reduce-motion';
import { currentLang } from '../i18n';
import { Mascot3D, type Emotion } from '../mascot3d';
import { useStore } from '../state/store';
import { recordOf, saveResult, type AWord, type GameId } from './core';
import { gloss } from './gloss';

export const APP = {
  buddy: 'Vivi',
  code: () => 'fr',
  /** AI bahsida aytiladigan til nomi. */
  language: () => 'fransuz',
  stt: () => 'fr-FR',
  script: () => /\p{Script=Latin}/u,
  avatar: './arcade/avatar.webp',
};

/** O'yin so'zlari: kursdagi tartibda, ma'nosi foydalanuvchi tilida. Bir ma'noga bitta so'z. */
export function pool(lang: string): AWord[] {
  const out: AWord[] = [];
  const seen = new Set<string>();
  for (const l of ALL_LESSONS) for (const x of l.words) {
    if (gloss(x.uz, 'en') === null || !APP.script().test(x.fr)) continue;
    const m = gloss(x.uz, lang === APP.code() ? 'uz' : lang);
    if (!m || seen.has(`m${m}`) || seen.has(`w${x.fr}`)) continue;
    seen.add(`m${m}`).add(`w${x.fr}`);
    out.push({ w: x.fr, m, k: x.uz.toLowerCase() });
  }
  return out;
}

export const say = (text: string) => speak(text, 0.9);
export { stopSpeaking as hush, reducedMotion as calm };

export type Mood = 'rest' | 'run' | 'happy' | 'cheer' | 'oops' | 'think' | 'listen' | 'talk' | 'hit' | 'hitHard' | 'ko' | 'win' | 'sleep';
const CLIP: Record<Mood, Emotion> = {
  rest: 'smiling', run: 'excited', happy: 'happy', cheer: 'encouraging', oops: 'surprised', think: 'thinking', listen: 'listening', talk: 'speaking',
  hit: 'surprised', hitHard: 'shocked', ko: 'sleeping', win: 'victory', sleep: 'sleeping',
};
const ROOM = 1.3;
/** Maskot: `mood` — turg'un holat, `react` — voqeaga bir martalik javob. */
export function Buddy({ mood, react, size, hero = false }: { mood: Mood; react?: { mood: Mood; key: number }; size: number; hero?: boolean }) {
  // Tayyor kadrda maskot atrofida bo'sh joy bor: joyi o'zgarmay, o'zi kattaroq chiziladi.
  const px = Math.round(size * ROOM);
  return <Mascot3D emotion={CLIP[mood]} react={react ? { emotion: CLIP[react.mood], key: `${react.key}` } : null} size={px} style={{ margin: (size - px) / 2 }} loop={mood === 'run' || mood === 'listen' || mood === 'sleep'} talking={mood === 'talk'} interactive={hero} />;
}

export function useHost() {
  const { state, update } = useStore();
  const lang = currentLang();
  const words = useMemo(() => pool(lang), [lang]);
  const { sound } = state.settings;
  return {
    state, words,
    record: (id: GameId) => recordOf(state, id),
    sfx: (k: Sfx) => { playSfx(k, sound); if (k === 'wrong') vibrate(40); },
    xpToday: GAME_XP_DAILY_CAP - gameXpLeft(state),
    xpCap: GAME_XP_DAILY_CAP,
    /** Natijani yozadi va haqiqatan berilgan XP'ni qaytaradi (kunlik chegara bilan). */
    finish(id: GameId, score: number, right: number): number {
      const xp = applyGameXp(state, gameXpFor(right)).xp;
      update((s) => applyGameXp(saveResult(s, id, score), gameXpFor(right)).state);
      return xp;
    },
  };
}
export type Host = ReturnType<typeof useHost>;
