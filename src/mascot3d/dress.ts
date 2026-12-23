// Libos: o'quvchi ochgan va kiygan buyum. Shu telefonda saqlanadi, hamma ekrandagi maskotda bir xil ko'rinadi.
import { useSyncExternalStore } from 'react';
import { OUTFITS, type OutfitId } from './outfits';

const KEY = 'mascot.dress';
const isOutfit = (v: string | null): v is OutfitId => !!v && OUTFITS.some((o) => o.id === v);

function read(): OutfitId | null {
  try {
    const v = localStorage.getItem(KEY);
    return isOutfit(v) ? v : null;
  } catch {
    return null;
  }
}
let worn: OutfitId | null = typeof localStorage === 'undefined' ? null : read();
const subs = new Set<() => void>();

export function wear(id: OutfitId | null): void {
  worn = id;
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* saqlab bo'lmasa ham shu sessiyada kiyiladi */
  }
  subs.forEach((f) => f());
}
const get = (): OutfitId | null => worn;
export const useDress = (): OutfitId | null =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), get, get);
