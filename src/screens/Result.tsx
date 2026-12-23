import { currentLang } from '../i18n';
import { useEffect, useState } from 'react';
import { Ic } from '../components/Icons';
import { mascot } from '../mascot3d';
import { ACHIEVEMENTS, type Reward } from '../engine/game';
import { dayKey, addDays, WEEKDAYS_SHORT, parseDay } from '../engine/time';
import { useStore } from '../state/store';
import { Celebrate, type CelebrateProps } from '../components/Celebrate';
import type { SessionConfig } from './Session';

export function Result({ reward, config, onDone }: { reward: Reward; config: SessionConfig; onDone: () => void }) {
  const { state } = useStore();
  // Maskot sahnalari navbati: dars → kunlik maqsad → seriya bosqichi → yangi yutuqlar.
  const [scenes] = useState<CelebrateProps[]>(() => {
    const list: CelebrateProps[] = [{
      kind: 'lesson',
      badge: reward.perfect ? 'MUKAMMAL!' : "ZO'R!",
      title: reward.perfect ? 'Birorta ham xato yo‘q!' : (config.kind === 'lesson' ? 'Dars tugadi!' : config.kind === 'review' ? "Bo'lim takrorlandi!" : 'Mashq tugadi!'),
      sub: reward.perfect ? 'Barcha javoblar birinchi urinishda to‘g‘ri. Shunday davom eting!' : 'Har bir dars sizni maqsadingizga bir qadam yaqinlashtiradi.',
      stats: [
        { label: 'BALL', value: `+${reward.xp}`, color: '#FFC83D' },
        { label: 'ANIQLIK', value: `${reward.accuracy}%`, color: '#34D399' },
        ...(reward.bonus.length ? [{ label: 'BONUS', value: `+${reward.bonus.reduce((n, b) => n + b.xp, 0)}`, color: '#60A5FA' }] : []),
      ],
    }];
    if (reward.goalReachedNow) list.push({ kind: 'win', badge: 'MAQSAD!', title: 'Kunlik maqsad bajarildi!', sub: 'Bugungi rejangiz to‘liq bajarildi. Ertaga ham shu sur’atda davom etamiz.', stats: [{ label: 'BUGUN', value: `${state.dailyGoal} ball`, color: '#FFC83D' }] });
    if (reward.streakExtended && [3, 7, 14, 30, 50, 100, 200, 365].includes(state.streak)) list.push({ kind: 'league', badge: '', title: `${state.streak} kunlik seriya!`, sub: `Ketma-ket ${state.streak} kun o‘qidingiz. Odat shakllandi — uzmang!`, stats: [{ label: 'SERIYA', value: `${state.streak} kun`, color: '#FB923C' }] });
    for (const id of reward.newAchievements.slice(0, 2)) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (a) list.push({ kind: 'win', badge: 'YUTUQ!', title: a.title, sub: a.desc, stats: [] });
    }
    return list;
  });
  const [si, setSi] = useState(0);
  const scene = scenes[si];
  useEffect(() => { if (!scene) onDone(); }, [scene]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Asosiy sahifadagi Vivi ham shu natijani biladi (gap sahnaning o'zida aytiladi).
    mascot.emit(reward.newAchievements.length ? 'achievement' : reward.goalReachedNow ? 'goalReached' : reward.perfect ? 'perfect' : config.kind === 'lesson' ? 'lessonDone' : 'practiceDone', { quiet: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!scene) return null;
  return <div className="result"><Celebrate key={si} {...scene} variant="voila" onClose={() => setSi((n) => n + 1)} /></div>;
}

/** Hafta kunlari qisqa nomi: o'zbekcha — o'zimizniki, boshqa tillar — brauzer Intl (dushanbadan). */
function weekdayLabels(): string[] {
  const lang = currentLang();
  if (lang === 'uz') return WEEKDAYS_SHORT;
  const f = new Intl.DateTimeFormat(lang, { weekday: 'short' });
  // 2024-01-01 — dushanba
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(2024, 0, 1 + i)).replace(/\.$/, '').slice(0, 3));
}

export function WeekStrip() {
  const { state } = useStore();
  const today = dayKey();
  const dow = (parseDay(today).getDay() + 6) % 7;
  const monday = addDays(today, -dow);
  return (
    <div className="week-strip">
      {weekdayLabels().map((d, i) => {
        const k = addDays(monday, i);
        const active = (state.xpByDay[k] ?? 0) > 0;
        const frozen = state.frozenDays.includes(k);
        return (
          <div key={d} className={`wd ${k === today ? 'today' : ''}`}>
            <span>{d}</span>
            <div className={`wd-dot ${active ? 'on' : frozen ? 'frozen' : ''}`}>{active ? <Ic name="flame" size={18} /> : frozen ? <Ic name="shield" size={16} /> : null}</div>
          </div>
        );
      })}
    </div>
  );
}
