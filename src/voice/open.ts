// Vivi bilan ovozli suhbat (egasi 2026-12-26): menyudagi tomchi bir marta bosilsa, qaysi sahifada bo'lmasin suhbat oynasi ochiladi va
// darhol tinglaydi. Oyna — voice/VoiceWindow.tsx, suhbatning o'zi — screens/voice/TalkScreen.tsx.
import type { MemoryReviewTurn } from '../components/MemoryReviewDialog';
import type { SessionRecord } from '../engine/voice/prefs';

export const VOICE_EVENT = 'voila:voice';
export const openVoice = (): void => void window.dispatchEvent(new Event(VOICE_EVENT));
export const loadVoice = () => import('./VoiceWindow').then((m) => ({ default: m.VoiceWindow }));

/** Suhbat tugadi: tahlil Vivi sahifasida ochiladi (screens/voice/VoiceHub.tsx). */
export interface Finished { record: SessionRecord; offer: { memory: string; turns: MemoryReviewTurn[]; name: string } | null; limit: boolean }
export const FINISHED_EVENT = 'voila:voice-done';
let last: Finished | null = null;
export function putFinished(f: Finished): void {
  last = f;
  window.dispatchEvent(new Event(FINISHED_EVENT));
}
export function takeFinished(): Finished | null {
  const f = last;
  last = null;
  return f;
}
