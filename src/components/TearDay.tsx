import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Seriya kuni oshganda eski raqam kalendar varag'idek yirtilib tushadi (designspells: tear-off calendar g'oyasi). */
export function TearDay({ value, children }: { value: number; children: ReactNode }) {
  const prev = useRef(value);
  const [torn, setTorn] = useState<{ n: number; k: number } | null>(null);
  useEffect(() => {
    if (value > prev.current) setTorn({ n: prev.current, k: Date.now() });
    prev.current = value;
  }, [value]);
  return (
    <span className="tear-day">
      {children}
      {torn && (
        <span key={torn.k} className="tear-page" aria-hidden="true" onAnimationEnd={() => setTorn(null)}>
          {torn.n}
        </span>
      )}
    </span>
  );
}
