import { useCallback, useEffect, useState } from 'react';
import { Ic } from '../components/Icons';
import { mascot } from '../mascot3d';
import { currentLang, dateLang } from '../i18n';
import { ACHIEVEMENTS, pendingLevel, type Reward } from '../engine/game';
import { dayKey, addDays, WEEKDAYS_SHORT, parseDay } from '../engine/time';
import { useStore } from '../state/store';
import { usePraise } from '../engine/praise';
import { Celebrate, type CelebrateProps } from '../components/Celebrate';
import { RewardScene, type RewardSceneProps } from '../components/RewardScene';
import type { SessionConfig } from './Session';

type Scene = { t: 'show'; p: CelebrateProps } | { t: 'reward'; p: RewardSceneProps };

/** Natija sahnalari navbati: dars → kunlik maqsad → seriya olovi → yangi daraja → yutuqlar. Har biri haqiqiy natijadan olinadi. */
export function Result({ reward, config, onDone }: { reward: Reward; config: SessionConfig; onDone: () => void }) {
  const { state, update } = useStore();
  const [scenes] = useState<Scene[]>(() => {
    const list: Scene[] = [];
    if (reward.perfect) list.push({ t: 'reward', p: { kind: 'perfect', xp: reward.xp, gems: reward.gems, accuracy: reward.accuracy } });
    else {
      const bonus = reward.bonus.reduce((n, b) => n + b.xp, 0);
      list.push({ t: 'show', p: {
        kind: 'lesson',
        earned: { xp: reward.xp, coins: reward.gems },
        badge: "ZO'R!",
        title: config.kind === 'lesson' ? 'Dars tugadi!' : config.kind === 'review' ? "Bo'lim takrorlandi!" : 'Mashq tugadi!',
        sub: 'Har bir dars sizni maqsadingizga bir qadam yaqinlashtiradi.',
        stats: [
          { label: 'XP', value: `+${reward.xp}`, color: '#FFC53D' },
          { label: 'Tanga', value: `+${reward.gems}`, color: '#FFC53D' },
          { label: 'Aniqlik', value: `${reward.accuracy}%`, color: '#A594FF' },
          ...(bonus ? [{ label: 'Bonus', value: `+${bonus}`, color: '#FFC53D' }] : []),
        ],
      } });
    }
    if (reward.goalReachedNow) list.push({ t: 'show', p: { kind: 'win', badge: 'MAQSAD!', title: 'Kunlik maqsad bajarildi!', sub: 'Bugungi rejangiz to‘liq bajarildi. Ertaga ham shu sur’atda davom etamiz.', stats: [{ label: 'Bugun', value: `${state.dailyGoal} ball`, color: '#FFC53D' }] } });
    if (reward.streakBack) list.push({ t: 'reward', p: { kind: 'back', days: reward.streakBack } });
    else if (reward.streakExtended) list.push({ t: 'reward', p: { kind: 'streak', days: state.streak, week: <WeekStrip /> } });
    const level = pendingLevel(state);
    if (level) list.push({ t: 'reward', p: { kind: 'level', level } });
    // Ko'p yutuq birga ochilsa — bitta oynada: ketma-ket oynalar charchatadi.
    const won = ACHIEVEMENTS.filter((a) => reward.newAchievements.includes(a.id));
    if (won.length > 2) list.push({ t: 'reward', p: { kind: 'award', id: won[0].id, title: `${won.length} ta yutuq ochildi`, desc: won.map((a) => a.title).join(', ') } });
    else won.forEach((a) => list.push({ t: 'reward', p: { kind: 'award', id: a.id, title: a.title, desc: a.desc } }));
    return list;
  });
  usePraise(state.settings.sound, !!reward.perfect, Object.keys(state.lessonsDone).length, state.settings.ttsRate);
  const [si, setSi] = useState(0);
  const scene = scenes[si];
  const next = useCallback(() => setSi((n) => n + 1), []);
  useEffect(() => {
    if (!scene) return onDone();
    // Ko'rsatilgan daraja eslab qolinadi — ilova qobig'i uni ikkinchi marta nishonlamaydi.
    if (scene.t === 'reward' && scene.p.kind === 'level') {
      const { level } = scene.p;
      update((s) => ({ ...s, levelSeen: level }));
    }
  }, [scene]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Asosiy sahifadagi Vivi ham shu natijani biladi (gap sahnaning o'zida aytiladi).
    mascot.emit(reward.newAchievements.length ? 'achievement' : reward.goalReachedNow ? 'goalReached' : reward.perfect ? 'perfect' : config.kind === 'lesson' ? 'lessonDone' : 'practiceDone', { quiet: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!scene) return null;
  return (
    <div className="result">
      {scene.t === 'show' ? <Celebrate key={si} {...scene.p} variant="voila" onClose={next} /> : <RewardScene key={si} scene={scene.p} onClose={next} />}
    </div>
  );
}

/** Hafta kunlari qisqa nomi: o'zbekcha — o'zimizniki, boshqa tillar — brauzer Intl (dushanbadan). */
export function weekdayLabels(): string[] {
  const lang = currentLang();
  if (lang === 'uz') return WEEKDAYS_SHORT;
  const f = new Intl.DateTimeFormat(dateLang(), { weekday: 'short' });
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
          <div key={d} className={`wd ${k === today ? 'today' : k > today ? 'next' : ''}`}>
            <span>{d}</span>
            <div className={`wd-dot ${active ? 'on' : frozen ? 'frozen' : ''}`}>{active ? <Ic name="flame" size={18} /> : frozen ? <Ic name="shield" size={16} /> : <em>{parseDay(k).getDate()}</em>}</div>
          </div>
        );
      })}
    </div>
  );
}
