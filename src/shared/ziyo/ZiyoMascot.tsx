// Yordamchi oynasidagi maskot: oynaning holati → 3D emotsiya.
import type { CSSProperties } from 'react';
import { Mascot3D, type Emotion } from '../../mascot3d';

export type ZiyoMood = 'idle' | 'happy' | 'listen' | 'think' | 'oops';
export type ZiyoVariant = 'ziyo' | 'safar' | 'apex' | 'gotopic' | 'voila';

type Props = {
  size?: number;
  mood?: ZiyoMood;
  variant?: ZiyoVariant;
  /** Har o'zgarganda joriy emotsiya boshidan o'ynaydi. */
  hop?: number;
  shake?: number;
  className?: string;
  label?: string;
  style?: CSSProperties;
};

const EMOTION: Record<ZiyoMood, Emotion> = { idle: 'idle', happy: 'smiling', listen: 'listening', think: 'thinking', oops: 'confused' };

export function ZiyoMascot({ size = 64, mood = 'idle', hop = 0, shake = 0, className = '', label, style }: Props) {
  return <Mascot3D emotion={EMOTION[mood]} size={size} turn={hop + shake} className={className} label={label} style={style} />;
}
