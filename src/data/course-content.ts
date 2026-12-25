// Darslarning so'z va gaplari birinchi ekrandan keyin yuklanadi. Kerak bo'lgan sahifa `withCourse` yoki `useCourseContent` bilan kutadi.
import { useEffect, useSyncExternalStore } from 'react';
import { COURSE } from './course';
import { fillUnits } from './course-split.mjs';

let ready = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();

export function courseContent(): Promise<void> {
  loading ??= import('virtual:course-full')
    .then((m) => {
      const full = m.default;
      if (full) fillUnits(COURSE, full);
      ready = true;
      subs.forEach((f) => f());
    })
    .catch((e) => { loading = null; throw e; }); // aloqa uzilgan bo'lsa keyingi safar qayta urinadi
  return loading;
}

/** Dars matni kerak bo'lgan sahifa: kodi va matni birga kelgach ochiladi. */
export const withCourse = <T,>(load: () => Promise<T>) => (): Promise<T> => Promise.all([load(), courseContent()]).then(([m]) => m);

const sub = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };
/** Bosh paketdagi bo'laklar uchun: matn kelganda qayta chiziladi. */
export function useCourseContent(): boolean {
  const ok = useSyncExternalStore(sub, () => ready, () => ready);
  useEffect(() => { if (!ok) void courseContent().catch(() => undefined); }, [ok]);
  return ok;
}
