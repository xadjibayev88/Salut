// Sahna maskoti: kayfiyat nomi bo'yicha jonli 3D.
import type { CSSProperties } from 'react';
import { Mascot3D } from '../../mascot3d';
import { PAL_EMOTION, type PalMood } from './pal-store';

type Props = { size?: number; mood?: PalMood; level?: number; className?: string; style?: CSSProperties; label?: string };

export function Pal({ size = 96, mood = 'idle', level = 0, className = '', style, label }: Props) {
  return <Mascot3D emotion={PAL_EMOTION[mood]} size={size} level={mood === 'talk' ? level : null} frame="full" className={className} style={style} label={label} />;
}
