// Maskotning gap pufakchasi. Bosishlarni to'smaydi, o'zi yopiladi, ekran chetidan chiqib ketmaydi.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export type BubbleSide = 'top' | 'left' | 'right';
const OUT_MS = 260;

export function MascotBubble({ text, id = 0, side = 'top', onClose }: { text: string | null; id?: number; side?: BubbleSide; onClose?: () => void }) {
  const [shown, setShown] = useState<{ text: string; id: number; out: boolean } | null>(null);
  useEffect(() => {
    if (text) { setShown({ text, id, out: false }); return; }
    setShown((s) => (s ? { ...s, out: true } : null));
    const t = window.setTimeout(() => setShown(null), OUT_MS);
    return () => clearTimeout(t);
  }, [text, id]);
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--dx', '0px');
    const r = el.getBoundingClientRect(), room = document.documentElement.clientWidth, pad = 12;
    const dx = r.left < pad ? pad - r.left : r.right > room - pad ? room - pad - r.right : 0;
    el.style.setProperty('--dx', `${Math.round(dx)}px`);
  }, [shown?.id, shown?.text]);
  if (!shown) return null;
  return <span ref={ref} key={shown.id} className={`m3-say m3-say-${side} ${shown.out ? 'out' : ''}`} role="status" onClick={onClose}><span>{shown.text}</span></span>;
}
