// Liboslar va ularni ochish shartlari. Shart — faqat o'quvchining haqiqiy natijasi, pul yoki tasodif emas.
export type OutfitId = 'kozoynak' | 'sayyoh' | 'medal' | 'bayram' | 'qalpoq' | 'qish' | 'toj';
export type Progress = { lessons: number; streak: number; words: number; perfect: number; xp: number; month: number };
export type Outfit = { id: OutfitId; name: string; how: string; goal: number; value: (p: Progress) => number };

const WINTER = [11, 0, 1];
export const OUTFITS: readonly Outfit[] = [
  { id: 'kozoynak', name: 'Quyosh ko‘zoynagi', how: '3 ta dars tugating', goal: 3, value: (p) => p.lessons },
  { id: 'sayyoh', name: 'Sayyoh shlyapasi', how: '3 kunlik seriya', goal: 3, value: (p) => p.streak },
  { id: 'medal', name: 'Oltin medal', how: '5 ta xatosiz dars', goal: 5, value: (p) => p.perfect },
  { id: 'bayram', name: 'Bayram qalpog‘i', how: '7 kunlik seriya', goal: 7, value: (p) => p.streak },
  { id: 'qalpoq', name: 'Bitiruvchi qalpog‘i', how: '100 ta so‘z', goal: 100, value: (p) => p.words },
  { id: 'qish', name: 'Qishki qalpoq', how: 'Qishda ilovaga kiring', goal: 1, value: (p) => (WINTER.includes(p.month) ? 1 : 0) },
  { id: 'toj', name: 'Chempion toji', how: '5 000 XP to‘plang', goal: 5000, value: (p) => p.xp },
];
export const unlocked = (o: Outfit, p: Progress): boolean => o.value(p) >= o.goal;
