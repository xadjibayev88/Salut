// Ovoz bilan yozish: avval AI aniqlash (o'zbekcha va fransuzcha aralash), bo'lmasa brauzerning o'zi.
import { useEffect, useMemo, useRef, useState } from 'react';
import { stopAiSpeak } from '../../engine/voice/aiSpeak';
import { CloudStt, cloudSttSupported } from '../../engine/voice/stt';

type SR = {
  lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
};
const host = typeof window === 'undefined' ? undefined : (window as unknown as Record<string, unknown>);
const SpeechRec = (host?.SpeechRecognition ?? host?.webkitSpeechRecognition) as (new () => SR) | undefined;
export type MicLang = 'uz-UZ' | 'fr-FR';
const MAX_MS = 60_000;

export function useMic({ input, setInput, focus, context }: { input: string; setInput: (t: string) => void; focus: () => void; context: () => string }) {
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<MicLang>('uz-UZ');
  const cloud = useMemo(() => cloudSttSupported() && !!navigator.mediaDevices?.getUserMedia, []);
  const ref = useRef<{ stt: CloudStt; stream: MediaStream } | null>(null);
  const rec = useRef<SR | null>(null);

  useEffect(() => () => {
    rec.current?.stop();
    ref.current?.stt.abort();
    ref.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function toggleCloud() {
    if (ref.current) {
      // Ikkinchi bosish: yozuv tugaydi va matnga aylantirishga yuboriladi.
      setListening(false);
      setBusy(true);
      ref.current.stt.stop();
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      setError("Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan ruxsat bering.");
      return;
    }
    const stt = new CloudStt(() => stream, MAX_MS);
    stt.context = context;
    const base = input ? `${input.trim()} ` : '';
    const done = () => {
      stream.getTracks().forEach((t) => t.stop());
      ref.current = null;
      setListening(false);
      setBusy(false);
    };
    stt.onFinal = (r) => {
      done();
      if (!r.text.trim()) return setError('Ovoz eshitilmadi. Mikrofonga yaqinroq, aniqroq gapiring.');
      setInput(base + r.text.trim());
      focus();
    };
    stt.onError = (e, m) => {
      if (e === 'too-long') return;
      done();
      setError(m ?? "Ovozni matnga aylantirib bo'lmadi. Qayta urinib ko'ring.");
    };
    ref.current = { stt, stream };
    stopAiSpeak();
    stt.start('auto');
    setError(null);
    setListening(true);
  }

  function toggleLocal() {
    if (!SpeechRec) return;
    if (listening) return rec.current?.stop();
    const r = new SpeechRec();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    const base = input ? `${input.trim()} ` : '';
    r.onresult = (e) => setInput(base + Array.from(e.results, (x) => x[0].transcript).join(''));
    r.onend = r.onerror = () => setListening(false);
    rec.current = r;
    stopAiSpeak();
    r.start();
    setListening(true);
  }

  return {
    supported: cloud || !!SpeechRec, cloud, listening, busy, error, lang,
    setLang, clearError: () => setError(null), stop: () => rec.current?.stop(),
    toggle: () => (cloud ? void toggleCloud() : toggleLocal()),
  };
}
