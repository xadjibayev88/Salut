// Vivi ovozi — matnli suhbat, so'z chiplari va tahlil uchun.
// Super: server TTS (Gemini). Bepul: telefon ovozi (yoki serverdagi bepul ovoz, telefonda shu til bo'lmasa).
// Gemini ovozi limiti tugasa — jim qolmaydi, telefon ovoziga o'tadi.
import { onSpeechProgress, speakQueue, stopSpeaking } from '../audio';
import { syllables, voiceLevel, type MouthShape } from './level';
import { premiumVoiceNow } from './tier';
import { sayChunks, TtsQueue } from './tts';

let current: TtsQueue | null = null;

// Vivi og'zi ovozga bog'lanadi: 0 — jim, >0 — gapiryapti. Telefon ovozida balandlik yo'q, shuning uchun faqat «gapiryapti» belgisi.
const watchers = new Set<(level: number) => void>();
const tell = (level: number, shape?: MouthShape) => {
  voiceLevel.setOut(level, shape);
  watchers.forEach((f) => f(level));
};
let phone = false;
let mouth = 0;
/** Telefon ovozining balandligi berilmaydi: og'iz bo'g'inlarga o'xshab ochilib-yopiladi. */
const phoneMouth = (on: boolean) => {
  if (typeof requestAnimationFrame === 'undefined') return;
  cancelAnimationFrame(mouth);
  if (!on) return;
  const t0 = performance.now();
  const step = () => {
    mouth = requestAnimationFrame(step);
    const v = syllables(performance.now() - t0);
    voiceLevel.setOut(v.level, v.shape);
  };
  mouth = requestAnimationFrame(step);
};
onSpeechProgress((p) => {
  if (!phone) return;
  if (!p) phone = false;
  tell(p ? 0.5 : 0);
  phoneMouth(!!p);
});
export function onAiVoice(cb: (level: number) => void): () => void {
  watchers.add(cb);
  return () => watchers.delete(cb);
}

export function stopAiSpeak(): void {
  current?.dispose();
  current = null;
  phone = false;
  phoneMouth(false);
  tell(0);
  stopSpeaking();
}

const phoneSpeak = (list: string[]) => {
  phone = true;
  speakQueue(list.flatMap((p) => sayChunks(p)));
};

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
  q.onLevel = (l, shape) => { if (current === q) tell(l, shape); };
  q.unlock();
  for (const p of list) q.push(p);
  q.end();
}
