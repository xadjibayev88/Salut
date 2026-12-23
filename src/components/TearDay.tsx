import { useEffect, useRef, useState, type ReactNode } from 'react';
import { uiMotionAllowed } from '../engine/motion';

/** Varaq yirtilib tushishi (design/streak.css dagi vaqt bilan bir xil). */
const TEAR_MS = 700;

/** Seriya kuni oshganda eski raqam kalendar varag'idek yirtilib tushadi (designspells: tear-off calendar g'oyasi).
    Varaq vaqt bo'yicha olib tashlanadi: animatsiya o'chirilgan telefonda eski raqam yangisini yopib qolmaydi. */
export function TearDay({ value, children }: { value: number; children: ReactNode }) {
  const prev = useRef(value);
  const [torn, setTorn] = useState<{ n: number; k: number } | null>(null);
  useEffect(() => {
    const was = prev.current;
    prev.current = value;
    // 0 dan boshlanishi — kun almashishi emas (hisob endi yuklandi yoki seriya yangi): yirtiladigan varaq yo'q.
    if (value > was && was > 0 && uiMotionAllowed()) setTorn({ n: was, k: Date.now() });
  }, [value]);
  useEffect(() => {
    if (!torn) return;
    const id = window.setTimeout(() => setTorn(null), TEAR_MS);
    return () => window.clearTimeout(id);
  }, [torn]);
  return (
    <span className="tear-day">
      {children}
      {torn && <span key={torn.k} className="tear-page" aria-hidden="true">{torn.n}</span>}
    </span>
  );
}
