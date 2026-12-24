// Yil yakuni hikoyasi: besh lavha, bitta maskot joyida qoladi, orqasidagi nur va matn almashadi.
// Naqsh manbasi: 21ar/open-ui, shots 2154, 2156, 2157. Sonlar engine/year.ts dan (faqat haqiqiy yozuvlar).
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { markYearSeen, yearReview, type YearReview } from '../engine/year';
import { addDays, daysBetween, parseDay } from '../engine/time';
import { haptic } from '../engine/haptic';
import { translateText } from '../i18n';
import { shareStreak } from '../engine/streak-card';
import { useStore } from '../state/store';
import { cbSound } from './Celebrate';
import { CountUp } from './CountUp';
import { Confetti } from './Confetti';
import { Chevron } from './ui';
import { Ic } from './Icons';
import { Mascot3D } from '../mascot3d';
import { poster } from '../mascot3d/posters';
import { monthLabel } from './StreakSheet';

const MOODS = ['greeting', 'excited', 'proud', 'book', 'trophy'] as const;
const LAST = MOODS.length - 1;
const SWIPE = 44;

/** Reyting qatoridagi belgi: necha o'rin ko'tarilgani. */
export function ClimbChip({ n }: { n: number }) {
  if (n < 1) return null;
  return (
    <span className="climb-up" role="img" aria-label={`+${n} o'rin`}>
      <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M6 10.2V2.4M2.6 5.6 6 2.2l3.4 3.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>{n}
    </span>
  );
}

/** Yil xaritasi: har kun bitta katak, ustun — hafta. Faol kunlar yonadi, oyma-oy ochiladi. */
function YearMap({ year }: { year: number }) {
  const { state } = useStore();
  const { off, months } = useMemo(() => {
    const first = `${year}-01-01`;
    const lead = (parseDay(first).getDay() + 6) % 7;
    const total = daysBetween(first, `${year}-12-31`) + 1;
    let dim = '';
    const lit = Array<string>(12).fill('');
    for (let i = 0; i < total; i++) {
      const day = addDays(first, i);
      const cell = `M${Math.floor((lead + i) / 7) * 6 + 2.4} ${((lead + i) % 7) * 6 + 2.4}h.01`;
      if ((state.xpByDay[day] ?? 0) > 0) lit[Number(day.slice(5, 7)) - 1] += cell;
      else dim += cell;
    }
    return { off: dim, months: lit };
  }, [year, state.xpByDay]);
  return (
    <svg className="yr-map" viewBox="0 0 323 47" aria-hidden="true">
      <path className="off" d={off} />
      {months.map((d, i) => d && <path key={i} className="on" d={d} style={{ '--i': i } as CSSProperties} />)}
    </svg>
  );
}

function Slide({ at, r }: { at: number; r: YearReview }) {
  if (at === 0) return (
    <>
      <h2>{`${r.year}-yildagi yo'lingiz`}</h2>
      <p>Shu yil nimalar qilganingizga birga qaraymiz.</p>
    </>
  );
  if (at === 1) {
    const top = r.months[r.topMonth];
    return (
      <>
        <strong className="yr-num gold"><CountUp value={r.xp} from={0} /> XP</strong>
        <p>{`Eng kuchli oyingiz: ${monthLabel(r.topMonth)}, ${top} XP.`}</p>
        <div className="yr-bars" aria-hidden="true">
          {r.months.map((v, i) => <i key={i} className={i === r.topMonth ? 'best' : v ? 'has' : ''} style={{ '--i': i, height: `${Math.max(5, (v / top) * 100)}%` } as CSSProperties} />)}
        </div>
      </>
    );
  }
  if (at === 2) return (
    <>
      <strong className="yr-num"><CountUp value={r.activeDays} from={0} /></strong>
      <p>{r.bestRun > 1 ? `kun o'qidingiz. Eng uzun ketma-ketlik: ${r.bestRun} kun.` : "kun o'qidingiz."}</p>
      <YearMap year={r.year} />
    </>
  );
  if (at === 3) return (
    <>
      <strong className="yr-num pink"><CountUp value={r.words} from={0} /></strong>
      <p>{`so'z bilan tanishdingiz va ${r.lessons} ta dars tugatdingiz.`}</p>
    </>
  );
  return (
    <>
      <h2>Bu natija sizniki</h2>
      <div className="yr-sum">
        <span className="gold"><b>{r.xp}</b><small>XP</small></span>
        <span><b>{r.activeDays}</b><small>faol kun</small></span>
        <span className="pink"><b>{r.words}</b><small>O'rganilgan so'z</small></span>
        <span><b>{r.lessons}</b><small>Tugatilgan dars</small></span>
      </div>
    </>
  );
}

export function YearStory({ r, onClose }: { r: YearReview; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState(1);
  const from = useRef<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const go = useCallback((n: number) => {
    setAt((x) => {
      const next = Math.max(0, Math.min(LAST, x + n));
      if (next !== x) { haptic('light'); setDir(n); }
      return next;
    });
  }, []);
  useEffect(() => {
    cbSound('chime', 0.6);
    const opener = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [go, onClose]);
  const share = () => {
    haptic('light');
    const text = `${r.year}-yilda ${r.activeDays} kun o'qidim va ${r.xp} XP yig'dim. Siz ham qo'shiling!`;
    shareStreak(r.xp, `XP · ${r.year}`, poster('trophy'), translateText(text) ?? text);
  };
  // Surish: barmoq qo'yib yuborilganda bir qadam; qisqa bosish — o'ng tomoni oldinga, chap uchdan biri orqaga.
  const up = (x: number) => {
    if (from.current === null) return;
    const d = x - from.current;
    from.current = null;
    if (Math.abs(d) > SWIPE) go(d < 0 ? 1 : -1);
    else if (Math.abs(d) < 10) go(x < window.innerWidth / 3 ? -1 : 1);
  };
  return createPortal(
    <div className="rw yr" data-at={at} role="dialog" aria-modal="true" aria-label="Yil yakuni" tabIndex={-1} ref={root}>
      {MOODS.map((m, i) => <span key={m + i} className={`yr-glow g${i} ${i === at ? 'on' : ''}`} aria-hidden="true" />)}
      {at === LAST && <Confetti count={80} />}
      <header className="yr-top">
        <span className="yr-steps" role="progressbar" aria-valuemin={1} aria-valuemax={LAST + 1} aria-valuenow={at + 1} aria-label="Yil yakuni">
          {MOODS.map((m, i) => <i key={m + i} className={i <= at ? 'on' : ''} />)}
        </span>
        <button type="button" className="yr-x" aria-label="Yopish" onClick={onClose}><Ic name="close" size={20} /></button>
      </header>
      <div className="yr-stage" onPointerDown={(e) => { from.current = e.clientX; }} onPointerUp={(e) => up(e.clientX)} onPointerCancel={() => { from.current = null; }}>
        <div className="yr-hero">
          <span className={`yr-year ${at === 0 ? 'on' : ''}`} aria-hidden="true" data-no-i18n>{String(r.year).split('').map((c, i) => <i key={i} style={{ '--i': i } as CSSProperties}>{c}</i>)}</span>
          <Mascot3D size={Math.round(Math.min(250, window.innerHeight * (window.innerHeight < 601 ? .27 : .32)))} emotion={MOODS[at]} />
        </div>
        <div className="yr-text" key={at} style={{ '--dir': dir } as CSSProperties} aria-live="polite"><Slide at={at} r={r} /></div>
      </div>
      <footer className="yr-foot">
        {at < LAST ? (
          <button type="button" className="btn btn-primary btn-lg" onClick={() => go(1)}>{at === 0 ? 'Boshlash' : 'Davom etish'}</button>
        ) : (
          <>
            <button type="button" className="btn btn-primary btn-lg" onClick={share}>Ulashish</button>
            <button type="button" className="yr-end" onClick={onClose}>Yopish</button>
          </>
        )}
      </footer>
    </div>,
    document.body,
  );
}

/** Dekabr va yanvar boshida ko'rinadigan karta: hikoyani istalgan payt qayta ochadi. */
export function YearCard() {
  const { state, update } = useStore();
  const [open, setOpen] = useState(false);
  const r = yearReview(state);
  if (!r) return null;
  return (
    <>
      <button type="button" className="yr-card" onClick={() => { haptic('light'); setOpen(true); }}>
        <b className="yr-card-n" aria-hidden="true" data-no-i18n>{r.year}</b>
        <span><b>Yil yakuni</b><small>{`${r.activeDays} faol kun, ${r.xp} XP`}</small></span>
        <Chevron />
      </button>
      {open && <YearStory r={r} onClose={() => { setOpen(false); update((s) => markYearSeen(s, r.year)); }} />}
    </>
  );
}
