// Yutuq va kunlik vazifa belgilari: bitta belgi oilasi (Ic), emoji yo'q.
import { Ic, type IconName } from './Icons';

const ACH: Record<string, IconName> = {
  first: 'play', streak3: 'flame', streak7: 'calendar', streak30: 'shield', xp100: 'star', xp500: 'sparkle', xp2000: 'crown',
  perfect5: 'target', words50: 'book', words100: 'letters', unit1: 'check', course: 'compass', chat10: 'chat', chat100: 'mic', practice10: 'brain',
};
const QUEST: Record<string, IconName> = { xp: 'star', lessons: 'book', perfect: 'target', chat: 'chat', combo: 'bolt', practice: 'brain' };

export const AchIcon = ({ id, size = 24 }: { id: string; size?: number }) => <Ic name={ACH[id] ?? 'trophy'} size={size} />;
export const QuestIcon = ({ id, size = 22 }: { id: string; size?: number }) => <Ic name={QUEST[id] ?? 'target'} size={size} />;
