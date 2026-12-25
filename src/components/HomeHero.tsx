// Bosh sahifaning yuqori qismi: Vivi, bugungi dars, kunlik maqsad va tez yo'llar.
import { COURSE } from '../data/course';
import { isLessonUnlocked } from '../engine/game';
import { dayKey } from '../engine/time';
import { useStore } from '../state/store';
import { Mascot3D } from '../mascot3d';
import { WeekStrip } from '../screens/Result';
import type { SessionConfig } from '../screens/Session';
import { Ic, type IconName } from './Icons';
import { openSearch } from './openSearch';

const MORNING = 5, DAY = 12, EVENING = 18, NIGHT = 23;
function greeting(hour: number): string {
  if (hour >= MORNING && hour < DAY) return 'Xayrli tong';
  if (hour >= DAY && hour < EVENING) return 'Xayrli kun';
  return hour >= EVENING && hour < NIGHT ? 'Xayrli kech' : 'Tungi dars';
}

const QUICK: readonly { icon: IconName; label: string; run: () => void }[] = [
  { icon: 'mic', label: 'Gapirish', run: () => { location.hash = '#/tutor'; } },
  { icon: 'brain', label: 'Takrorlash', run: () => { location.hash = '#/practice'; } },
  { icon: 'letters', label: "Lug'at", run: () => { location.hash = '#/dict'; } },
  { icon: 'search', label: 'Qidiruv', run: openSearch },
];

function nextLesson(done: Record<string, number>, unlocked: (id: string) => boolean) {
  for (const [i, u] of COURSE.entries()) {
    const lesson = u.lessons.find((l) => !done[l.id] && unlocked(l.id));
    if (lesson) return { line: i + 1, unit: u, lesson };
  }
  return null;
}

export function HomeHero({ onStart, onLocate }: { onStart: (c: SessionConfig) => void; onLocate: () => void }) {
  const { state } = useStore();
  const next = nextLesson(state.lessonsDone, (id) => isLessonUnlocked(state, id));
  const today = state.xpByDay[dayKey()] ?? 0;
  const share = Math.min(1, today / state.dailyGoal);
  const name = state.name.trim();
  return (
    <>
      <section className="hero" data-mascot-hero aria-label="Bugungi dars">
        <h1>{greeting(new Date().getHours())}{name && <>,<br />{name}</>}</h1>
        <div className="hero-text">
          {next && (
            <button type="button" className="hero-where" onClick={onLocate} style={{ ['--unit' as string]: next.unit.color }}>
              <span className="ml-num">{next.line}</span> {next.unit.title}
            </button>
          )}
        </div>
        <Mascot3D emotion="auto" size={216} interactive talks="left" className="hero-vivi" />
        {next ? (
          <button type="button" className="hero-go" onClick={() => onStart({ kind: 'lesson', lessonId: next.lesson.id })}>
            <span><small>{state.lessonsCompleted ? 'Davom etish' : 'Birinchi dars'}</small><b>{next.lesson.title}</b></span>
            <Ic name="play" size={20} />
          </button>
        ) : (
          <button type="button" className="hero-go" onClick={() => onStart({ kind: 'practice', mode: 'smart' })}>
            <span><small>Kurs tugagan</small><b>Takrorlash mashqi</b></span>
            <Ic name="play" size={20} />
          </button>
        )}
      </section>
      <section className="today">
        <div className="today-goal">
          <b>{share >= 1 ? 'Bugungi maqsad bajarildi' : 'Bugungi maqsad'}</b>
          <span>{today} / {state.dailyGoal} XP</span>
          <div className="bar" role="progressbar" aria-label="Kunlik maqsad" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${share})` }} /></div>
        </div>
        <WeekStrip />
      </section>
      <nav className="quick" aria-label="Tez yo'llar">
        {QUICK.map((q) => (
          <button key={q.label} type="button" onClick={q.run}><span><Ic name={q.icon} size={24} /></span>{q.label}</button>
        ))}
      </nav>
    </>
  );
}
