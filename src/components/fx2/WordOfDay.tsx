import { useMemo, useState } from 'react';
import { ALL_LESSONS } from '../../data/course';
import { useCourseContent } from '../../data/course-content';
import { speak, ttsSupported } from '../../engine/audio';
import { useStore } from '../../state/store';


// «Kun so'zi»: bosilganda ag'dariladi (old tomoni — chet tilda, orqasi — o'zbekcha),
// karnay bosilsa o'qib beradi, strelka keyingi so'zga o'tadi.
const DAY = () => Math.floor(Date.now() / 86_400_000);

export function WordOfDay() {
  const { state } = useStore();
  const ready = useCourseContent();
  // Matn to'liq kelguncha kutamiz: aks holda kun so'zi ko'z oldida almashib qolardi.
  const pool = useMemo(() => (ready ? ALL_LESSONS.flatMap((l) => l.words).filter((w) => w.fr && w.uz) : []), [ready]);
  const [shift, setShift] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!pool.length) return null;
  const w = pool[(DAY() * 7 + shift) % pool.length];
  const next = () => {
    setFlipped(false);
    setShift((s) => s + 1);
    // «Keyingisi» bosilganda yangi so'z darhol o'qib beriladi.
    const n = pool[(DAY() * 7 + shift + 1) % pool.length];
    if (n && ttsSupported()) speak(n.fr, state.settings.ttsRate);
  };
  return (
    <section className="wod" aria-label="Kun so'zi">
      <div className="wod-head">
        <small>{shift === 0 ? "Kun so'zi" : "Yana bir so'z"}</small>
        <span className="wod-lang">🇫🇷 Fransuz tili</span>
      </div>
      <button
        key={shift}
        type="button"
        className={`wod-card ${flipped ? 'is-flipped' : ''} ${shift ? 'wod-in' : ''}`}
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? `${w.uz} — chet tilda ko'rish` : `${w.fr} — tarjimasini ko'rish`}
      >
        <span className="wod-face wod-front">
          {w.emoji && <span className="wod-emoji" aria-hidden="true">{w.emoji}</span>}
          <b key={w.fr}>{w.fr}</b>
          <small>Tarjimasini ko'rish uchun bosing</small>
        </span>
        <span className="wod-face wod-back">
          <b>{w.uz}</b>
          <small>{w.fr}</small>
        </span>
      </button>
      <div className="wod-actions">
        {ttsSupported() && (
          <button type="button" className="wod-btn" onClick={() => speak(w.fr, state.settings.ttsRate)} aria-label="Tinglash">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" /></svg>
            Tinglash
          </button>
        )}
        <button type="button" className="wod-btn" onClick={next} aria-label="Keyingi so'z">
          Keyingisi
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
        </button>
      </div>
    </section>
  );
}
