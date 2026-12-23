// Vivi — ilovaning original maskoti: yoqimtoy parijlik mushukcha.
import { Mascot3D, type Emotion } from '../mascot3d';
import { validateViviCue, type ViviCue } from '../shared/vivi-cue';

export type Mood = 'happy' | 'sad' | 'cheer' | 'think' | 'sleep';

/** Eski «kayfiyat» va AI'dan kelgan cue → 3D Vivi'ning emotsiyasi. */
const MOOD: Record<Mood, Emotion> = { happy: 'smiling', sad: 'concerned', cheer: 'celebrating', think: 'curious', sleep: 'sleeping' };
const FACE: Record<ViviCue['face'], Emotion> = { neutral: 'idle', happy: 'happy', amused: 'laughing', curious: 'curious', confused: 'confused', surprised: 'surprised', supportive: 'encouraging', proud: 'proud' };
const ACTION: Partial<Record<NonNullable<ViviCue['action']>, Emotion>> = { giggle: 'laughing', hop: 'jumping', wave: 'greeting' };

export function emotionForCue(raw: unknown): Emotion {
  const cue = validateViviCue(raw);
  if (cue.state === 'speaking') return 'speaking';
  if (cue.state === 'listening') return 'listening';
  if (cue.state === 'thinking') return 'thinking';
  if (cue.ornament === 'heart') return 'heart';
  return (cue.action && ACTION[cue.action]) ?? FACE[cue.face];
}

/** Ilovadagi Vivi: `emotion` aniq emotsiya, `mood` — qisqa nom, `cue` — AI javobidagi (tekshiriladigan) belgi. */
export function Mascot({ mood = 'happy', emotion, size = 120, className = '', cue, level = 0, interactive, label }: {
  mood?: Mood;
  emotion?: Emotion;
  size?: number;
  className?: string;
  cue?: unknown;
  level?: number;
  interactive?: boolean;
  label?: string;
}) {
  const now = emotion ?? (cue !== undefined ? emotionForCue(cue) : MOOD[mood]);
  const talking = now === 'speaking' && Number.isFinite(level) && level > 0;
  return <Mascot3D emotion={now} size={size} className={`vivi ${className}`.trim()} level={talking ? Math.min(1, level) : null} interactive={interactive} label={label} />;
}
