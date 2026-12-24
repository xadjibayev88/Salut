// Suhbat ustidagi ovoz tugmasi: bosilsa sozlagich ochiladi, tegilmasa o'zi yopiladi.
import { useEffect, useState } from 'react';
import { Ic } from '../../components/Icons';
import { MIN_VOLUME } from '../../engine/voice/volume';

const CLOSE_MS = 4000;
export const percent = (v: number) => `${Math.round(v * 100)}%`;

export function VolumeKey({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(false), CLOSE_MS);
    return () => clearTimeout(t);
  }, [open, value]);
  return (
    <div className={`tk-vol ${open ? 'open' : ''}`}>
      {open && (
        <span className="tk-vol-in">
          <input type="range" min={MIN_VOLUME} max={1} step={0.05} value={value} aria-label="Ovoz balandligi" aria-valuetext={percent(value)} onChange={(e) => onChange(Number(e.target.value))} />
          <b data-no-i18n>{percent(value)}</b>
        </span>
      )}
      <button type="button" className="tk-ib" aria-expanded={open} aria-label="Ovoz balandligi" onClick={() => setOpen(!open)}><Ic name="speaker" size={20} /></button>
    </div>
  );
}
