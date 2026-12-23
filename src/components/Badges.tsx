// Yutuq, kunlik vazifa va liga nishonlari: bitta belgi oilasi (Ic), emoji yo'q.
import type { CSSProperties } from 'react';
import { Ic, type IconName } from './Icons';
import { LEAGUES } from '../engine/game';

const ACH: Record<string, IconName> = {
  first: 'play', streak3: 'flame', streak7: 'calendar', streak30: 'shield', xp100: 'star', xp500: 'sparkle', xp2000: 'crown',
  perfect5: 'target', words50: 'book', words100: 'letters', unit1: 'check', course: 'compass', chat10: 'chat', chat100: 'mic', practice10: 'brain',
};
const QUEST: Record<string, IconName> = { xp: 'star', lessons: 'book', perfect: 'target', chat: 'chat', combo: 'bolt', practice: 'brain' };
const LEAGUE: readonly IconName[] = ['leaf', 'medal', 'medal', 'medal', 'shield', 'shield', 'star', 'heart', 'sparkle', 'crown'];

export const AchIcon = ({ id, size = 24 }: { id: string; size?: number }) => <Ic name={ACH[id] ?? 'trophy'} size={size} />;
export const QuestIcon = ({ id, size = 22 }: { id: string; size?: number }) => <Ic name={QUEST[id] ?? 'target'} size={size} />;

export const LeagueGlyph = ({ tier, size = 24 }: { tier: number; size?: number }) => <Ic name={LEAGUE[tier] ?? 'crown'} size={size} />;

/** Liga nishoni: liga ranglaridagi olti burchakli qalqon va bitta belgi. */
export function LeagueBadge({ tier, size = 28 }: { tier: number; size?: number }) {
  const t = Math.min(LEAGUES.length - 1, Math.max(0, tier));
  const l = LEAGUES[t];
  return (
    <span className="lg-badge" style={{ '--a': l.color, '--b': l.color2, width: size, height: size } as CSSProperties} role="img" aria-label={`${l.name} liga`}>
      <Ic name={LEAGUE[t]} size={Math.round(size * 0.54)} />
    </span>
  );
}
