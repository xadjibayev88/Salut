// Pastki menyudagi joylar: tomchi aynan o'rtada tursin deb chapdagi ikki bo'lim keng, o'ngdagi uchtasi torroq (ui/shell.css).
// Shuning uchun tanlangan joy belgisi foizda emas, tugmalarning o'lchangan markazidan yuradi.
export interface Slot { c: number; w: number }

/** Kasr o'rin (0 … n−1) → markaz va kenglik. */
export function slotAt(slots: readonly Slot[], at: number): Slot {
  const a = Math.max(0, Math.min(slots.length - 1, at)), i = Math.min(slots.length - 1, Math.floor(a)), n = slots[Math.min(slots.length - 1, i + 1)], s = slots[i], k = a - i;
  return { c: s.c + (n.c - s.c) * k, w: s.w + (n.w - s.w) * k };
}

/** Barmoqning joyi → kasr o'rin. */
export function placeOf(slots: readonly Slot[], x: number): number {
  if (!slots.length || x <= slots[0].c) return 0;
  for (let i = 1; i < slots.length; i++) if (x <= slots[i].c) return i - 1 + (x - slots[i - 1].c) / (slots[i].c - slots[i - 1].c || 1);
  return slots.length - 1;
}
