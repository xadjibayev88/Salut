// «Sizning darajangiz»: A1–C2 shkalasi, 5 ko'nikma diagrammasi va asosiy raqamlar.
// Hammasi o'quvchining o'z natijalaridan hisoblanadi (internetsiz). Fluently'dagi «Discover your real level» g'oyasi, o'zimizning kod.
import { useStore } from '../state/store';
import { dayKey } from '../engine/time';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const NAMES = ["Boshlang'ich", 'Elementar', "O'rta", "O'rtadan yuqori", 'Ilg\'or', 'Mukammal'];
const STEPS = [0, 150, 400, 900, 1700, 2800, 4000];

export function levelOf(points: number) {
  let i = 0;
  while (i < 5 && points >= STEPS[i + 1]) i++;
  const span = STEPS[i + 1] - STEPS[i];
  return { i, code: LEVELS[i], name: NAMES[i], within: Math.max(0, Math.min(1, (points - STEPS[i]) / span)) };
}

const clamp = (v: number) => Math.max(6, Math.min(100, Math.round(v)));

export function LevelMap({ onPractice }: { onPractice?: () => void }) {
  const { state } = useStore();
  const stats = Object.values(state.words);
  const active = stats.filter((w) => w.strength >= 3).length;
  const correct = stats.reduce((a, w) => a + w.correct, 0);
  const wrong = stats.reduce((a, w) => a + w.wrong, 0);
  const now = new Date();
  let days = 0;
  for (let d = 0; d < 30; d++) {
    const k = dayKey(new Date(now.getTime() - d * 86400000));
    if ((state.xpByDay[k] ?? 0) > 0) days++;
  }
  const points = active + state.lessonsCompleted * 8 + Math.min(300, state.chatMessages);
  const lv = levelOf(points);
  const mistakes = Object.keys(state.mistakes).length;
  const axes = [
    { k: "So'z boyligi", v: clamp((active / 600) * 100) },
    { k: 'Aniqlik', v: clamp(correct + wrong ? (correct / (correct + wrong)) * 100 : 0) },
    { k: 'Gapirish', v: clamp((state.chatMessages / 150) * 100) },
    { k: 'Mashq', v: clamp(((state.practiceDone + state.lessonsCompleted) / 60) * 100) },
    { k: 'Muntazamlik', v: clamp((days / 30) * 100) },
  ];
  const R = 74, C = 110;
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;
  };
  const ring = (f: number) => axes.map((_, i) => pt(i, R * f).join(',')).join(' ');
  const shape = axes.map((a, i) => pt(i, (R * a.v) / 100).join(',')).join(' ');
  return (
    <section className="lvm" aria-label="Sizning darajangiz">
      <div className="lvm-head">
        <small>Sizning darajangiz</small>
        <h3>
          {lv.name} <b>{lv.code}</b>
        </h3>
      </div>
      <div className="lvm-track" role="img" aria-label={`Daraja ${lv.code}, keyingi darajagacha ${Math.round(lv.within * 100)}%`}>
        {LEVELS.map((l, i) => (
          <span key={l} className={i < lv.i ? 'done' : i === lv.i ? 'cur' : ''} style={i === lv.i ? { ['--w' as string]: `${Math.round(lv.within * 100)}%` } : undefined}>
            <em>{l}</em>
          </span>
        ))}
      </div>
      <svg className="lvm-radar" viewBox="-14 -8 248 226" role="img" aria-label="Ko'nikmalar diagrammasi">
        <defs>
          <linearGradient id="lvmG" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6A45F5" />
            <stop offset="1" stopColor="#2A62F2" />
          </linearGradient>
        </defs>
        {[1, 0.66, 0.33].map((f) => (
          <polygon key={f} points={ring(f)} className="lvm-ring" />
        ))}
        {axes.map((_, i) => {
          const [x, y] = pt(i, R);
          return <line key={i} x1={C} y1={C} x2={x} y2={y} className="lvm-axis" />;
        })}
        <polygon points={shape} className="lvm-shape" />
        {axes.map((a, i) => {
          // Yon yozuvlar uchining tepasida, chetdan boshlanadi: uzun so'z («Регулярдуулук») ham kesilmaydi.
          const side = i === 1 ? 'end' : i === 4 ? 'start' : 'middle';
          const [px, py] = pt(i, side === 'middle' ? R + 24 : R);
          const x = side === 'middle' ? px : side === 'end' ? 234 : -14;
          const y = side === 'middle' ? py : py - 30;
          return (
            <g key={a.k} className="lvm-lab">
              <text x={x} y={y - 4} textAnchor={side} className="lvm-v">{a.v}%</text>
              <text x={x} y={y + 9} textAnchor={side} className="lvm-k">{a.k}</text>
            </g>
          );
        })}
      </svg>
      <div className="lvm-chips">
        <span><b>{active}</b> faol so'z</span>
        <span><b>{days}</b> kun faol (30 kunda)</span>
        <span><b>{mistakes}</b> xato kutmoqda</span>
      </div>
      {onPractice && (
        <button type="button" className="btn btn-primary lvm-go" onClick={onPractice}>
          Zaif joylarni mashq qilish
        </button>
      )}
    </section>
  );
}
