// Takrorlash rejasi: FSRS har so'zga hisoblagan muddat bo'yicha keyingi 7 kun. Birinchi ustun — bugun (kechikkanlari bilan).
import type { CSSProperties } from 'react';
import type { WordStat } from '../engine/game';
import { forecast } from '../engine/memory';
import { weekdayLabels } from '../screens/Result';

export function MemoryPlan({ stats, now }: { stats: (WordStat | undefined)[]; now: number }) {
  const plan = forecast(stats, now), top = Math.max(3, ...plan), labels = weekdayLabels(), first = (new Date(now).getDay() + 6) % 7;
  return (
    <div className="mp">
      <div className="mp-h">
        <b>Takrorlash rejasi</b>
        <span>{plan[0] ? `Bugun ${plan[0]} ta so'z` : 'Bugun hammasi esingizda'}</span>
      </div>
      <div className="mp-bars" aria-hidden="true">
        {plan.map((n, i) => (
          <span key={i} className={i ? '' : 'now'} style={{ '--i': i } as CSSProperties}>
            <b>{n || ''}</b>
            <i style={{ height: `${n ? Math.max(9, (n / top) * 100) : 4}%` }} />
            <small>{labels[(first + i) % 7]}</small>
          </span>
        ))}
      </div>
      <small className="mp-note">Har so'z unutilishidan oldin qaytadi.</small>
    </div>
  );
}
