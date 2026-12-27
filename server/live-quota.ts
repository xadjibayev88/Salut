// Jonli rejim (Gemini Live) vaqti: har kishiga bir soatda cheklangan daqiqa (LIVE_MINUTES_PER_HOUR).
// Soat birinchi jonli suhbatdan ochiladi va 60 daqiqadan keyin yangilanadi. Faqat ulangan vaqt yechiladi:
// ilova suhbat tugaganini bildiradi, lekin vaqtni server o'zi o'lchaydi. Xabar kelmasa (ilova birdan yopilsa) —
// berilgan vaqtning hammasi ishlatilgan hisoblanadi.
import { randomUUID } from 'node:crypto';

export const LIVE_WINDOW_MS = 60 * 60_000;
/** Shundan kam qolsa yangi ulanish ochilmaydi: Google'ning kunlik so'rovi bir necha soniyaga sarflanmasin. */
export const LIVE_MIN_MS = 60_000;
const MAX_KEYS = 50_000;

interface LiveWindow {
  readonly from: number;
  usedMs: number;
  open: { readonly id: string; readonly at: number; readonly maxMs: number; readonly model: string } | null;
}

export function createLiveQuota(minutesPerHour: number, now: () => number = Date.now) {
  const windows = new Map<string, LiveWindow>();
  const limitMs = minutesPerHour * 60_000;
  const current = (key: string): LiveWindow | null => {
    const w = windows.get(key);
    return w && now() - w.from < LIVE_WINDOW_MS ? w : null;
  };
  const spentNow = (w: LiveWindow) => (w.open ? Math.min(Math.max(0, now() - w.open.at), w.open.maxMs) : 0);
  const close = (w: LiveWindow) => {
    w.usedMs += spentNow(w);
    w.open = null;
  };
  return {
    /** Shu soatda qolgan vaqt (qo'shimcha daqiqalar bilan). */
    leftMs(key: string, extraMs = 0): number {
      const w = current(key);
      return Math.max(0, limitMs + extraMs - (w ? w.usedMs + spentNow(w) : 0));
    },
    /** Vaqt necha ms dan keyin yangilanadi; hali ishlatilmagan bo'lsa — 0. */
    resetInMs(key: string): number {
      const w = current(key);
      return w ? LIVE_WINDOW_MS - (now() - w.from) : 0;
    },
    /** Ulanish ochildi. Oldingisi yopilmagan bo'lsa (qayta ulanish, xarakter almashishi) — o'sha yerda yopiladi. */
    start(key: string, maxMs: number, model = ''): string {
      let w = current(key);
      if (!w) windows.set(key, (w = { from: now(), usedMs: 0, open: null }));
      close(w);
      w.open = { id: randomUUID(), at: now(), maxMs, model };
      if (windows.size > MAX_KEYS) for (const [k, v] of windows) if (now() - v.from >= LIVE_WINDOW_MS) windows.delete(k);
      return w.open.id;
    },
    /** Suhbat tugadi. Kechikib kelgan eski xabar yangi ulanishni yopmaydi. */
    end(key: string, id: string): { readonly model: string; readonly ms: number } | null {
      const w = windows.get(key);
      if (w?.open?.id !== id) return null;
      const r = { model: w.open.model, ms: spentNow(w) };
      close(w);
      return r;
    },
    /** Shu modelda hozir gaplashayotganlar (o'zi hisobga kirmaydi: u qayta ulanayotgan bo'lishi mumkin). */
    people(model: string, except = ''): number {
      let n = 0;
      for (const [k, w] of windows) if (k !== except && w.open?.model === model && now() - w.open.at < w.open.maxMs) n++;
      return n;
    },
  };
}

/** Logga: suhbat aslida qancha token yedi. `use` — ilovadan: [javoblar, jami token, eng kattasi, soniya]; shaxsiy ma'lumot yo'q. */
export function liveUseLine(r: { readonly model: string; readonly ms: number }, use: unknown): string {
  const sec = Math.round(r.ms / 1000);
  const ok = Array.isArray(use) && use.length === 4 && use.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 1e8);
  if (!ok || !use[0] || !use[3]) return `Jonli suhbat tugadi: ${r.model}, ${sec} s`;
  const [n, sum, max, s] = (use as number[]).map(Math.round);
  return `Jonli suhbat tugadi: ${r.model}, ${sec} s, ${n} javob, ${sum} token (daqiqasiga ${Math.round((sum / Math.max(1, s)) * 60)}), eng kattasi ${max}`;
}
export type LiveQuota = ReturnType<typeof createLiveQuota>;
