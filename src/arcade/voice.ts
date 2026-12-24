// Gapirish o'yinlari uchun mikrofon: gapiryaptimi (VAD), ovoz darajasi va — brauzer bera olsa — aytilgan matn.
// Ovoz hech qayerga yuborilmaydi va yozib olinmaydi; matn brauzerning o'z aniqlagichidan keladi.
import { useEffect, useRef, useState } from 'react';
import { Mic, type MicError } from '../engine/voice/mic';
import { browserSttSupported, WebSpeechStt } from '../engine/voice/stt';
import { APP } from './host';

export function useVoice() {
  const mic = useRef<Mic | null>(null), stt = useRef<WebSpeechStt | null>(null), speaking = useRef(false), done = useRef(''), now = useRef('');
  const [error, setError] = useState<MicError | null>(null);
  const [text, setText] = useState('');
  const all = () => `${done.current} ${now.current}`.trim();
  const close = () => {
    const s = stt.current;
    stt.current = null;
    s?.abort();
    mic.current?.close();
    mic.current = null;
    speaking.current = false;
  };
  useEffect(() => close, []);
  const open = async (transcribe: boolean): Promise<boolean> => {
    close();
    done.current = ''; now.current = '';
    setText(''); setError(null);
    const m = new Mic();
    m.vad = { ratio: 2.8, startMs: 120, endMs: 450 };
    m.onSpeechStart = () => { speaking.current = true; };
    m.onSpeechEnd = () => { speaking.current = false; };
    mic.current = m;
    try { await m.open(); } catch (e) { m.close(); if (mic.current === m) { mic.current = null; setError((e as { code?: MicError }).code ?? 'unsupported'); } return false; }
    if (mic.current !== m) { m.close(); return false; } // ruxsat kutilayotganda ekran yopildi
    if (transcribe && browserSttSupported()) {
      const r = new WebSpeechStt();
      stt.current = r;
      r.onPartial = (t) => { now.current = t; setText(all()); };
      r.onFinal = (t) => { done.current = `${done.current} ${t}`.trim(); now.current = ''; if (stt.current === r) window.setTimeout(() => { if (stt.current === r) r.start(APP.stt()); }, 150); };
      r.onError = () => { if (stt.current === r) stt.current = null; }; // matnsiz ham o'yin ishlaydi: vaqt mikrofondan o'lchanadi
      r.start(APP.stt());
    }
    return true;
  };
  return { open, close, error, text, transcript: all, speaking: () => speaking.current, level: () => mic.current?.level ?? 0 };
}
export const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
