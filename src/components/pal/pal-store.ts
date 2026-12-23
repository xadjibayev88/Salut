// Sahnalardagi kayfiyat nomlari → 3D maskotning emotsiyasi.
import type { Emotion } from '../../mascot3d';

export type PalMood = 'idle' | 'happy' | 'cheer' | 'love' | 'sad' | 'shock' | 'think' | 'sleep' | 'wink' | 'listen' | 'talk' | 'curious'
  | 'angry' | 'proud' | 'laugh' | 'cool' | 'shy' | 'silly' | 'nervous' | 'star';

export const PAL_EMOTION: Record<PalMood, Emotion> = {
  idle: 'idle', happy: 'happy', cheer: 'celebrating', love: 'heart', sad: 'sad', shock: 'surprised', think: 'thinking', sleep: 'sleeping',
  wink: 'winking', listen: 'listening', talk: 'speaking', curious: 'curious', angry: 'motivating', proud: 'proud', laugh: 'laughing',
  cool: 'confident', shy: 'shy', silly: 'dancing', nervous: 'concerned', star: 'excited',
};
