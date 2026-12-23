// Seriya oynasi (oylik taqvim, maqsad, mukofot) va haftalik yakun sahnasi. Hammasi haqiqiy xpByDay yozuvlaridan.
import { Item3D } from './Item3D';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { claimStreakGoal, setStreakGoal, STREAK_GOALS, streakActiveToday, streakGoalClaimed, type WeekRecap } from '../engine/game';
import { addDays, dayKey, daysBetween, parseDay } from '../engine/time';
import { haptic } from '../engine/haptic';
import { currentLang, dateLang } from '../i18n';
import { weekdayLabels } from '../screens/Result';
import { useStore } from '../state/store';
import { cbSound } from './Celebrate';
import { CountUp } from './CountUp';
import { Bar, Chevron, Seg } from './ui';
import { FriendsPanel } from './Friends';
import { ClubCard, StreakRepair } from './StreakScenes';
import { useFriends } from '../engine/friends';
import { Mascot3D } from '../mascot3d';
import { CoinIcon } from './TopBarIcons';
import { YearCard } from './YearStory';

const MONTHS_UZ = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
const monthName = (d: Date) => (currentLang() === 'uz' ? MONTHS_UZ[d.getMonth()] : new Intl.DateTimeFormat(dateLang(), { month: 'long' }).format(d));
export const monthLabel = (m: number) => monthName(new Date(2026, m, 1));

type Mark = 'on' | 'frozen' | '';

function MonthGrid() {
  const { state } = useStore();
  const [back, setBack] = useState(0);
  const [dir, setDir] = useState(1);
  const today = dayKey();
  const first = useMemo(() => {
    const d = parseDay(today);
    return new Date(d.getFullYear(), d.getMonth() - back, 1);
  }, [back, today]);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const firstKey = dayKey(first);
  const mark = (k: string): Mark => ((state.xpByDay[k] ?? 0) > 0 ? 'on' : state.frozenDays.includes(k) ? 'frozen' : '');
  const days = Array.from({ length: count }, (_, i) => {
    const key = addDays(firstKey, i);
    return { key, n: i + 1, mark: mark(key) };
  });
  const active = days.filter((d) => d.mark === 'on').length;
  const oldest = daysBetween(dayKey(new Date(state.createdAt)), firstKey) <= 0;
  const move = (n: number) => {
    setDir(n);
    setBack((b) => b - n);
  };
  return (
    <section className="ui-card st-cal">
      <header>
        <button type="button" className="ui-ibtn prev" aria-label="Oldingi oy" disabled={oldest} onClick={() => move(-1)}><Chevron /></button>
        <div><b>{`${monthName(first)} ${first.getFullYear()}`}</b><small>{`${active} kun o'qildi`}</small></div>
        <button type="button" className="ui-ibtn" aria-label="Keyingi oy" disabled={back === 0} onClick={() => move(1)}><Chevron /></button>
      </header>
      <div className="sk-days head" aria-hidden="true">{weekdayLabels().map((d) => <small key={d}>{d}</small>)}</div>
      <div className="sk-days" key={firstKey} style={{ '--dir': dir } as CSSProperties}>
        {Array.from({ length: lead }, (_, i) => <i key={`e${i}`} />)}
        {days.map((d, i) => {
          const col = (lead + i) % 7;
          // Yonma-yon faol kunlar bitta tasmaga ulanadi.
          const l = d.mark && col > 0 && days[i - 1]?.mark;
          const r = d.mark && col < 6 && days[i + 1]?.mark;
          return <span key={d.key} className={`${d.mark} ${l ? 'l' : ''} ${r ? 'r' : ''} ${d.key === today ? 'now' : ''}`}>{d.n}</span>;
        })}
      </div>
    </section>
  );
}

function GoalCard() {
  const { state, update } = useStore();
  const goal = STREAK_GOALS.find((g) => g.days === state.streakGoal);
  if (goal) {
    const done = state.streak >= goal.days;
    return (
      <section className="ui-card st-goal">
        <div className="ui-row-between"><b>Seriya maqsadi</b><span className="st-prize"><CoinIcon /> +{goal.gems}</span></div>
        <Bar value={state.streak / goal.days} tone="gold" label="Seriya maqsadi" />
        <div className="ui-row-between">
          <small>{`${Math.min(state.streak, goal.days)} / ${goal.days} kun`}</small>
          {!done && <button type="button" className="btn btn-text small" onClick={() => update((s) => ({ ...s, streakGoal: undefined }))}>O'zgartirish</button>}
        </div>
        {done && (
          <button type="button" className="btn btn-primary" onClick={() => { haptic('success'); cbSound('fanfare', 0.6); update((s) => claimStreakGoal(s)); }}>
            Mukofotni olish
          </button>
        )}
      </section>
    );
  }
  const open = STREAK_GOALS.filter((g) => !streakGoalClaimed(state, g.days));
  if (!open.length) return null;
  return (
    <section className="ui-card st-goal">
      <b>Necha kun ketma-ket o'qiysiz?</b>
      <div className="st-picks">
        {open.map((g) => (
          <button key={g.days} type="button" onClick={() => { haptic('light'); update((s) => setStreakGoal(s, g.days)); }}>
            <b>{g.days}</b><small>kun</small><span><CoinIcon /> {g.gems}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function StreakSheet({ onClose, start = 'me', onStudy }: { onClose: () => void; start?: 'me' | 'friends'; onStudy?: () => void }) {
  const { state } = useStore();
  const active = streakActiveToday(state);
  const [view, setView] = useState(start);
  const { data } = useFriends();
  const news = (data?.gifts.length ?? 0) + (data?.calls.length ?? 0);
  const study = () => {
    onClose();
    if (onStudy) onStudy();
    else location.hash = '#/learn';
  };
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet st-sheet" role="dialog" aria-modal="true" aria-label="Kunlik seriya" onClick={(e) => e.stopPropagation()}>
        <Seg className="st-tabs" role="tablist" aria-label="Kunlik seriya" at={view === 'me' ? 0 : 1}>
          <button type="button" role="tab" aria-selected={view === 'me'} className={view === 'me' ? 'on' : ''} onClick={() => setView('me')}>Seriyam</button>
          <button type="button" role="tab" aria-selected={view === 'friends'} className={view === 'friends' ? 'on' : ''} onClick={() => setView('friends')}><span>Do'stlar</span>{news > 0 && <em>{news}</em>}</button>
        </Seg>
        {view === 'friends' ? <FriendsPanel onStudy={study} /> : <>
        <div className={`st-hero ${active ? 'lit' : ''}`}>
          <div>
            <strong><CountUp value={state.streak} from={0} /></strong>
            <b>kunlik seriya</b>
            <p>{active ? 'Bugungi olov yondi. Ertaga ham davom eting.' : state.streak > 0 ? 'Bugun bitta dars qiling, seriya saqlanib qoladi.' : 'Bitta dars qiling va yangi seriyani boshlang.'}</p>
          </div>
          <Mascot3D size={140} emotion={active ? 'proud' : 'motivating'} />
        </div>
        <div className="st-facts">
          <span><Item3D name="flame" size={36} /><b>{state.longestStreak}</b><small>eng uzun seriya</small></span>
          <span><Item3D name="umbrella" size={36} /><b>{state.streakFreezes}</b><small>soyabon bor</small></span>
        </div>
        <StreakRepair onStudy={study} />
        <YearCard />
        <GoalCard />
        <ClubCard />
        <MonthGrid />
        </>}
        <button type="button" className={`btn ${view === 'me' ? 'btn-primary' : 'btn-ghost'} btn-lg`} onClick={onClose}>{view === 'me' ? 'Davom etish' : 'Yopish'}</button>
      </div>
    </div>,
    document.body,
  );
}

/** Haftalik yakun: ustunlar o'sadi, XP sanaladi, o'tgan haftaga nisbatan farq ko'rinadi. */
export function WeekRecapScene({ recap, onClose }: { recap: WeekRecap; onClose: () => void }) {
  useEffect(() => {
    haptic('success');
    cbSound('chime', 0.6);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => void (document.body.style.overflow = prev);
  }, []);
  const labels = weekdayLabels();
  const diff = recap.xp - recap.prevXp;
  const line = !recap.prevXp ? 'Yaxshi boshlanish! Yangi haftada davom etamiz.'
    : diff > 0 ? `Undan oldingi haftadan ${diff} XP ko'p.`
      : diff === 0 ? "Undan oldingi hafta bilan teng natija." : 'Yangi haftada yana kuchliroq boshlaymiz.';
  return createPortal(
    <div className="rw rw-week" role="dialog" aria-modal="true" aria-label="Hafta yakuni">
      <div className="rw-in">
        <Mascot3D size={170} emotion="trophy" />
        <small className="rw-kicker">Hafta yakuni</small>
        <h2 className="wk-xp"><CountUp value={recap.xp} from={0} /> XP</h2>
        <p>{line}</p>
        <div className="wk-bars" aria-hidden="true">
          {recap.days.map((d, i) => (
            <span key={d.day} className={d.day === recap.best.day ? 'best' : ''} style={{ '--i': i } as CSSProperties}>
              <i style={{ height: `${Math.max(4, (d.xp / recap.best.xp) * 100)}%` }} />
              <small>{labels[i]}</small>
            </span>
          ))}
        </div>
        <div className="rw-stats wk-stats">
          <span><b>{recap.activeDays}/7</b><small>faol kun</small></span>
          <span className="gold"><b>{recap.best.xp}</b><small>eng yaxshi kun, XP</small></span>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={onClose}>Yangi haftani boshlash</button>
      </div>
    </div>,
    document.body,
  );
}
