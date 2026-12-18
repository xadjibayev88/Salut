// Ziyo yordamchidan AI ustozga o'tish: qaysi rejim (ovozli/matn), qaysi mavzu va (bo'lsa) birinchi xabar.
// Ustoz sahifasi hali ochilmagan bo'lishi mumkin, shuning uchun so'rov sessionStorage'da kutadi.
import type { Scenario } from './tutor';

export type TutorHandoff = { mode: 'voice' | 'text'; scenario?: Scenario; text?: string };

const KEY = 'voila.tutor.handoff';
export const HANDOFF_EVENT = 'voila:tutor-handoff';

export function handTutor(h: TutorHandoff): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    /* e'tiborsiz */
  }
  window.dispatchEvent(new Event(HANDOFF_EVENT));
  if (location.hash !== '#/tutor') location.hash = '#/tutor';
}

export function takeTutorHandoff(): TutorHandoff | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const h = JSON.parse(raw) as TutorHandoff;
    return h && (h.mode === 'voice' || h.mode === 'text') ? h : null;
  } catch {
    return null;
  }
}
