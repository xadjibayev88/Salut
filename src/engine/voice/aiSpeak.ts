// Vivi ovozi — matnli suhbat, so'z chiplari va tahlil uchun.
// Super: server TTS (Gemini). Bepul: telefon ovozi (yoki serverdagi bepul ovoz, telefonda shu til bo'lmasa).
// Gemini ovozi limiti tugasa — jim qolmaydi, telefon ovoziga o'tadi.
import { speakQueue, stopSpeaking } from '../audio';
import { premiumVoiceNow } from './tier';
import { sayChunks, TtsQueue } from './tts';

let current: TtsQueue | null = null;

export function stopAiSpeak(): void {
  current?.dispose();
  current = null;
  stopSpeaking();
}

const phoneSpeak = (list: string[]) => speakQueue(list.flatMap((p) => sayChunks(p)));

/** Bir nechta bo'lakni bitta navbatda o'qiydi (oldingi ovozni to'xtatadi). */
export function aiSpeak(parts: string[], onQuota?: () => void): void {
  stopAiSpeak();
  const list = parts.map((p) => p.trim()).filter(Boolean);
  if (!list.length) return;
  if (!premiumVoiceNow()) return phoneSpeak(list);
  const q = new TtsQueue('elevenlabs');
  q.merge = true; // so'rovlar sonini tejaydi
  q.plainTarget = true;
  // Limit tugasa TtsQueue o'zi telefon ovoziga o'tadi — foydalanuvchiga xato ko'rsatilmaydi.
  void onQuota;
  current = q;
  q.unlock();
  for (const p of list) q.push(p);
  q.end();
}
