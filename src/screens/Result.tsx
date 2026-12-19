import { currentLang } from '../i18n';
import { useEffect, useState } from 'react';
import { Ic } from '../components/Icons';
import { CoinIcon } from '../components/TopBarIcons';
import { FishIcon } from '../components/TopBarIcons';
import { ACHIEVEMENTS, type Reward } from '../engine/game';
import { dayKey, addDays, WEEKDAYS_SHORT, parseDay } from '../engine/time';
import { useStore } from '../state/store';
import { Mascot } from '../components/Mascot';
import { Celebrate, type CelebrateProps } from '../components/Celebrate';
import { Confetti } from '../components/Confetti';
import type { SessionConfig } from './Session';

type Step = 'summary' | 'streak' | 'achievements';

function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function Result({ reward, config, onDone }: { reward: Reward; config: SessionConfig; onDone: () => void }) {
  const { state } = useStore();
  const steps: Step[] = ['summary'];
  if (reward.streakExtended) steps.push('streak');
  if (reward.newAchievements.length) steps.push('achievements');
  const [i, setI] = useState(0);
  const step = steps[i];
  const xp = useCountUp(reward.xp);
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
  const next = () => (i + 1 < steps.length ? setI(i + 1) : onDone());

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Enter' && next();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const title = config.kind === 'lesson' ? 'Dars tugadi!' : config.kind === 'review' ? "Bo'lim takrorlandi!" : 'Mashq tugadi!';

  if (scene) return <div className="result"><Celebrate key={si} {...scene} variant="voila" onClose={() => setSi((n) => n + 1)} /></div>;
  if (!scene) return null;
  return (
    <div className="result">
      {step === 'summary' && (
        <>
          {reward.perfect && <Confetti />}
          <div className="result-hero">
            <Mascot mood="cheer" size={170} className="bounce-in" />
            <h1>{reward.perfect ? 'Mukammal!' : title}</h1>
            <p className="muted">{reward.perfect ? "Birorta ham xato qilmadingiz. C'est parfait !" : "Har bir dars sizni Parijga yaqinlashtiradi."}</p>
          </div>
          <div className="result-cards">
            <div className="rcard" style={{ ['--c' as string]: '#F5B400' }}>
              <div className="rcard-h">JAMI BALL</div>
              <div className="rcard-v"><Ic name="star" size={20} /> {xp}</div>
            </div>
            <div className="rcard" style={{ ['--c' as string]: '#22C55E' }}>
              <div className="rcard-h">ANIQLIK</div>
              <div className="rcard-v"><Ic name="target" size={20} /> {reward.accuracy}%</div>
            </div>
            <div className="rcard" style={{ ['--c' as string]: '#2B3A9B' }}>
              <div className="rcard-h">TANGA</div>
              <div className="rcard-v"><CoinIcon /> +{reward.gems}</div>
            </div>
          </div>
          {(reward.bonus.length > 0 || reward.heartBack || reward.goalReachedNow) && (
            <ul className="bonus-list">
              {reward.bonus.map((b) => (
                <li key={b.label}>
                  <Ic name="sparkle" size={16} /> {b.label} <b>+{b.xp} XP</b>
                </li>
              ))}
              {reward.heartBack && <li><FishIcon /> Mashq uchun +1 baliqcha</li>}
              {reward.goalReachedNow && <li><Ic name="target" size={16} /> Kunlik maqsad bajarildi!</li>}
            </ul>
          )}
        </>
      )}

      {step === 'streak' && (
        <div className="result-hero">
          <div className="flame-big"><Ic name="flame" size={64} /></div>
          <div className="streak-num">{state.streak}</div>
          <h1>kunlik seriya!</h1>
          <WeekStrip />
          <p className="muted">{state.streak === 1 ? "Ajoyib boshlanish! Ertaga ham qaytib keling." : `Ketma-ket ${state.streak} kun o'qiyapsiz. To'xtamang!`}</p>
        </div>
      )}

      {step === 'achievements' && (
        <div className="result-hero">
          <Confetti />
          <h1>Yangi yutuq!</h1>
          <div className="ach-unlocked">
            {reward.newAchievements.map((id) => {
              const a = ACHIEVEMENTS.find((x) => x.id === id)!;
              return (
                <div key={id} className="ach-big bounce-in">
                  <div className="ach-icon">{a.icon}</div>
                  <b>{a.title}</b>
                  <span className="muted">{a.desc}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="result-foot">
        <button type="button" className="btn btn-success btn-lg" onClick={next}>
          Davom etish
        </button>
      </div>
    </div>
  );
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
            <div className={`wd-dot ${active ? 'on' : frozen ? 'frozen' : ''}`}>{active ? '☀' : frozen ? '⛱' : ''}</div>
          </div>
        );
      })}
    </div>
  );
}
