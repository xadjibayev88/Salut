import { Item3D } from '../components/Item3D';
import { GiftOpen, GiftStill } from '../components/GiftBox';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { COURSE, type Cefr, type Unit } from '../data/course';
import { useCourseContent } from '../data/course-content';
import { buildPath, isLessonUnlocked, nodeState, spinWheel, type PathNode, type WheelPrize } from '../engine/game';
import { playSfx, speak } from '../engine/audio';
import { motionAllowed } from '../engine/motion';
import { useStore } from '../state/store';
import { Mascot } from '../components/Mascot';
import { AdSlot } from '../components/AdSlot';
import { Ic, type IconName } from '../components/Icons';
import { HomeHero } from '../components/HomeHero';
import { FlipSheet } from '../components/FlipSheet';
import type { SessionConfig } from './Session';

// Bosh sahifa: tepada bugungi holat va davom etish, pastida kurs — Parij metrosi xaritasi kabi. Har bo'lim — o'z rangli
// liniyasi, har dars — bekat. Tugagan va hali uzoq liniyalar bitta qatorga yig'iladi (bosilsa ochiladi).

const ROW = 108; // bekatlar orasidagi masofa (px)
// Metro xaritasi burilishlari: 0 — markaz, ±1 — yon yo'l. Chiziq faqat tik va 45° yuradi.
const TRACK = [0, 0, 1, 1, 0, 0, -1, -1];

export function Learn({ onStart }: { onStart: (c: SessionConfig) => void }) {
  const { state } = useStore();
  const [guide, setGuide] = useState<Unit | null>(null);
  const [sheet, setSheet] = useState<PathNode | null>(null);
  const [wheel, setWheel] = useState<PathNode | null>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const [peek, setPeek] = useState<Set<string>>(() => new Set());
  const firstLocked = COURSE.findIndex((u) => !isLessonUnlocked(state, u.lessons[0].id));
  const toActive = () => activeRef.current?.scrollIntoView({ block: 'center', behavior: motionAllowed() ? 'smooth' : 'auto' });

  // Pastki menyuda «Darslar» qayta bosilganda: joriy bekat ko'rinmasa — unga, ko'rinib tursa — sahifa boshiga.
  useEffect(() => {
    const on = () => {
      const r = activeRef.current?.getBoundingClientRect();
      if (r && r.top > 80 && r.bottom < window.innerHeight - 90) window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
      else toActive();
    };
    window.addEventListener('learn:focus', on);
    return () => window.removeEventListener('learn:focus', on);
  }, []);

  return (
    <div className="learn metro ui-stagger">
      <HomeHero onStart={onStart} onLocate={toActive} />
      {COURSE.map((u, ui) => {
        const locked = !isLessonUnlocked(state, u.lessons[0].id);
        const done = u.lessons.filter((l) => state.lessonsDone[l.id]).length;
        const lvl = u.level ?? 'A1';
        const levelStart = ui === 0 || (COURSE[ui - 1].level ?? 'A1') !== lvl;
        const full = done === u.lessons.length;
        const open = peek.has(u.id) || (!full && !(locked && firstLocked >= 0 && ui > firstLocked + 1));
        const toggle = () => setPeek((p) => {
          const next = new Set(p);
          if (!next.delete(u.id)) next.add(u.id);
          return next;
        });
        return (
          <Fragment key={u.id}>
            {levelStart && (
              <div className={`ml-level lv-${lvl}`}>
                <b>{lvl}</b>
                <span>
                  {LEVEL_NAMES[lvl]}
                  <small>{`${COURSE.filter((x) => (x.level ?? 'A1') === lvl).length} ta liniya`}</small>
                </span>
                {locked && ui > 0 && (
                  <button type="button" className="btn btn-ghost small" onClick={() => onStart({ kind: 'jump', level: lvl })}>
                    <Ic name="bolt" size={16} /> {lvl} ga sakrash
                  </button>
                )}
              </div>
            )}
            <section className={`ml-line ${locked ? 'locked' : ''} ${full ? 'full' : ''} ${open ? 'open' : ''}`} style={{ ['--unit' as string]: u.color }}>
              <header className="ml-head">
                <button type="button" className="ml-title" onClick={toggle} aria-expanded={open} disabled={open && !peek.has(u.id)}>
                  <span className="ml-num" aria-label={`Liniya ${ui + 1}`}>{ui + 1}</span>
                  <span className="ml-text">
                    <b>{u.title}</b>
                    <small>{open ? u.description : `${u.lessons.length} ta dars`}</small>
                  </span>
                  <span className="ml-count">{full ? <Ic name="check" size={18} /> : locked ? <Ic name="lock" size={18} /> : `${done}/${u.lessons.length}`}</span>
                </button>
                {open && (
                  <span className="ml-tools">
                    <button type="button" onClick={() => setGuide(u)}><Ic name="book" size={18} /> Qo'llanma</button>
                    <button type="button" onClick={() => (location.hash = '#/tutor')}><Ic name="chat" size={18} /> Vivi bilan mashq</button>
                  </span>
                )}
              </header>
              {open && <Track nodes={buildPath(ui)} onOpen={setSheet} onWheel={setWheel} onStart={onStart} activeRef={activeRef} />}
            </section>
          </Fragment>
        );
      })}
      <div className="ml-end">
        <Mascot emotion="trophy" size={150} />
        <p>Oxirgi bekat — C2. Félicitations !</p>
      </div>
      <AdSlot />
      {sheet && <NodeSheet node={sheet} onClose={() => setSheet(null)} onStart={onStart} />}
      {wheel && <BoxModal node={wheel} onClose={() => setWheel(null)} />}
      {guide && <GuideModal unit={guide} onClose={() => setGuide(null)} />}
    </div>
  );
}

const LEVEL_NAMES: Record<Cefr, string> = {
  A1: "Boshlang'ich",
  A2: 'Elementar',
  B1: "O'rta",
  B2: "O'rtadan yuqori",
  C1: "Ilg'or",
  C2: 'Mukammal',
};

/** Bitta liniya: tik va 45° burilishli yo'l, halqa bekatlar, yonida bekat nomi. O'tilgan qism liniya rangida. */
function Track({
  nodes,
  onOpen,
  onWheel,
  onStart,
  activeRef,
}: {
  nodes: PathNode[];
  onOpen: (n: PathNode) => void;
  onWheel: (n: PathNode) => void;
  onStart: (c: SessionConfig) => void;
  activeRef: React.RefObject<HTMLButtonElement>;
}) {
  const { state } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(358);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth || 358);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const amp = Math.min(w * 0.23, 92);
  const at = nodes.map((_, i) => ({ x: Math.round(w / 2 + TRACK[i % TRACK.length] * amp), y: 58 + i * ROW, k: TRACK[i % TRACK.length] }));
  const states = nodes.map((n) => nodeState(state, n));
  const reached = states.reduce((a, st, i) => (st !== 'locked' ? i : a), -1);
  const rail = (k: number) =>
    at.slice(0, k + 1).reduce((d, p, i) => {
      if (!i) return `M${p.x} ${p.y}`;
      const a = at[i - 1];
      const turn = Math.abs(p.x - a.x);
      const straight = (ROW - turn) / 2;
      return turn ? `${d}V${a.y + straight}L${p.x} ${p.y - straight}V${p.y}` : `${d}V${p.y}`;
    }, '');
  const H = 58 + (nodes.length - 1) * ROW + 62;

  return (
    <div className="ml-track" ref={box} style={{ height: H }}>
      <svg className="ml-rail" width={w} height={H} aria-hidden="true">
        <path d={rail(nodes.length - 1)} className="rest" />
        {reached > 0 && <path d={rail(reached)} className="done" />}
        <path d={rail(nodes.length - 1)} className="core" />
      </svg>
      {nodes.map((n, i) => {
        const st = states[i];
        const p = at[i];
        const times = n.type === 'lesson' ? state.lessonsDone[n.id] ?? 0 : 0;
        const stars = n.type === 'lesson' ? Math.min(3, times) : n.type === 'review' && st === 'done' ? 3 : 0;
        const isNext = st === 'active' && n.type === 'lesson';
        const icon: IconName = n.type === 'lesson' ? LESSON_ICONS[(n.unitIndex + n.lessonIndex) % LESSON_ICONS.length] : 'trophy';
        const title = n.type === 'lesson' ? n.title : n.type === 'review' ? 'Yakuniy takrorlash' : 'Sirli quti';
        const side = p.k > 0 ? 'left' : p.k < 0 ? 'right' : i % 2 ? 'left' : 'right';
        return (
          <div key={n.id} className={`ml-stop ${st} t-${n.type} ${isNext ? 'next' : ''} to-${side}`} style={{ left: p.x, top: p.y } as CSSProperties}>
            <button
              type="button"
              className="ml-dot"
              ref={isNext ? activeRef : undefined}
              onClick={() => (n.type === 'chest' && st === 'active' ? onWheel(n) : onOpen(n))}
              aria-label={title}
            >
              {n.type === 'chest' ? <GiftStill className="ml-box" opened={st === 'done'} /> : <Ic name={st === 'locked' ? 'lock' : st === 'done' ? 'check' : icon} size={26} />}
            </button>
            <div className="ml-name">
              <b>{title}</b>
              {isNext ? (
                <button type="button" className="btn btn-primary small" onClick={() => onStart({ kind: 'lesson', lessonId: n.id })}>Boshlash</button>
              ) : stars > 0 ? (
                <span className="ml-stars" aria-label={`${stars} yulduz`}>
                  {[0, 1, 2].map((k) => <Ic key={k} name="star" size={14} className={k < stars ? 'on' : ''} />)}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NodeSheet({ node, onClose, onStart }: { node: PathNode; onClose: () => void; onStart: (c: SessionConfig) => void }) {
  const { state } = useStore();
  useCourseContent();
  const st = nodeState(state, node);
  const unit = COURSE[node.unitIndex];
  const times = node.type === 'lesson' ? state.lessonsDone[node.id] ?? 0 : 0;
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet lsheet" onClick={(e) => e.stopPropagation()} style={{ ['--unit' as string]: unit.color }}>
        {node.type === 'lesson' && (
          <>
            <span className="lsheet-badge">{`${node.lessonIndex + 1}-dars`}</span>
            <h3>{node.title}</h3>
            {st === 'locked' ? (
              <p className="muted">Bu bekatga yetish uchun oldingi darslarni tugating.</p>
            ) : (
              <>
                {times > 0 && <p className="muted">{`O'tilgan · ${times} marta — takrorlab yulduz yig'ing`}</p>}
                <div className="pop-words">
                  {unit.lessons[node.lessonIndex].words.map((w) => (
                    <button key={w.fr} type="button" onClick={() => speak(w.fr, state.settings.ttsRate)}>
                      <Ic name="speaker" size={15} /> {w.fr}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart({ kind: 'lesson', lessonId: node.id })}>
                  {st === 'done' ? 'Takrorlash · +10 XP' : 'Darsni boshlash · +10 XP'}
                </button>
              </>
            )}
          </>
        )}
        {node.type === 'review' && (
          <>
            <span className="lsheet-badge"><Item3D name="trophy" size={96} /></span>
            <h3>Yakuniy takrorlash</h3>
            <p className="muted">{st === 'locked' ? 'Avval liniyadagi barcha darslarni tugating.' : "Bo'limdagi hamma so'z va gaplarni mustahkamlang."}</p>
            {st !== 'locked' && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart({ kind: 'review', unitIndex: node.unitIndex })}>
                Takrorlashni boshlash · +15 XP
              </button>
            )}
          </>
        )}
        {node.type === 'chest' && (
          <>
            <GiftStill className="gift-sheet" opened={st === 'done'} />
            <h3>Sirli quti</h3>
            <p className="muted">{st === 'done' ? 'Bu quti allaqachon ochilgan.' : "Qutini ochish uchun oldingi bekatlardan o'ting."}</p>
          </>
        )}
        <button type="button" className="btn btn-text" onClick={onClose}>
          Yopish
        </button>
      </div>
    </div>,
    document.body,
  );
}

const PRIZE_FACE: Record<WheelPrize['kind'], { icon: React.ReactNode }> = {
  gems: { icon: <Item3D name="coin" size={132} /> },
  fish: { icon: <Item3D name="fish" size={132} /> },
  boost: { icon: <Item3D name="bolt" size={132} /> },
  freeze: { icon: <Item3D name="umbrella" size={132} /> },
};
const LESSON_ICONS: IconName[] = ['chat', 'book', 'headphones', 'pencil', 'mic', 'letters', 'puzzle', 'speaker'];
const prizeText = (p: WheelPrize) =>
  p.kind === 'gems' ? `+${p.amount} tanga` : p.kind === 'fish' ? `+${p.amount} baliqcha` : p.kind === 'boost' ? `2x XP · ${p.minutes} daqiqa` : '+1 seriya soyaboni';

/** Sirli quti: bosiladi → silkinadi → qopqoq otilib chiqadi, nurlar va uchqunlar → sovg'a ko'tariladi. Faqat transform/opacity. */
function BoxModal({ node, onClose }: { node: PathNode; onClose: () => void }) {
  const { state, update } = useStore();
  const [stage, setStage] = useState<'idle' | 'shake' | 'open'>('idle');
  const [result, setResult] = useState<WheelPrize | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const open = () => {
    if (stage !== 'idle') return;
    const r = spinWheel(state, node.id, Math.random());
    const fast = !motionAllowed();
    setStage('shake');
    if (navigator.vibrate) navigator.vibrate([10, 60, 10, 60, 10]);
    timers.current.push(
      window.setTimeout(() => {
        update(() => r.state);
        setResult(r.prize);
        setStage('open');
        playSfx('chest', state.settings.sound);
        if (navigator.vibrate) navigator.vibrate([25, 40, 40]);
      }, fast ? 30 : 750),
    );
  };

  return createPortal(
    <div className={`box-full bx-${stage}`} role="dialog" aria-modal="true" aria-label="Sirli quti" onClick={() => (result ? onClose() : open())}>
      <button type="button" className="box-x" onClick={(e) => { e.stopPropagation(); if (stage !== 'shake') onClose(); }} aria-label="Yopish">
        <Ic name="close" size={20} />
      </button>
      <small className="box-kicker">{result ? 'BONUS OCHILDI' : stage === 'idle' ? 'OCHISH UCHUN BOSING' : 'OCHILMOQDA…'}</small>
      <div className="box-stage">
        <span className="box-glow" aria-hidden="true" />
        <span className="box-beam" aria-hidden="true" />
        {result && <span className="gift-prize">{PRIZE_FACE[result.kind].icon}</span>}
        <GiftOpen open={stage === 'open'} />
      </div>
      <div className="box-foot">
        {result ? (
          <>
            <b className="gift-prize-text">{prizeText(result)}</b>
            <button type="button" className="btn btn-primary btn-lg" onClick={(e) => { e.stopPropagation(); onClose(); }}>
              Merci !
            </button>
          </>
        ) : (
          <p>Ichida — tanga, baliqcha, 2x XP yoki seriya soyaboni.</p>
        )}
      </div>
    </div>,
    document.body,
  );
}

function GuideModal({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  useCourseContent();
  const vocab = unit.lessons.flatMap((l) => l.words);
  const [sheet, setSheet] = useState<number | null>(null);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="sheet guide" onClick={(e) => e.stopPropagation()} style={{ ['--unit' as string]: unit.color }}>
        <div className="guide-head">
          <h3><Ic name="book" size={22} /> {unit.title}: qo'llanma</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish">
            <Ic name="close" size={18} />
          </button>
        </div>
        <div className="guide-body">
          {unit.guide.map((g) => (
            <div key={g.title} className="guide-card">
              <h4>{g.title}</h4>
              <p>{g.text}</p>
              {g.examples && (
                <ul>
                  {g.examples.map(([fr, uz]) => (
                    <li key={fr}>
                      <button type="button" className="ex-fr" onClick={() => speak(fr)}>
                        <Ic name="speaker" size={16} /> {fr}
                      </button>
                      <span>{uz}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <h4 className="vocab-h">Lug'at</h4>
          <div className="vocab-grid">
            {vocab.map((w, i) => (
                <button key={w.fr + w.uz} type="button" className="vocab" onClick={() => setSheet(i)}>
                  <b>{w.fr}</b>
                  <small>{w.uz}</small>
                </button>
              ))}
          </div>
          {sheet != null && vocab[sheet] && (
            <FlipSheet
              list={vocab.map((w) => ({ word: w.fr, uz: w.uz, tag: "Lug'at" }))}
              index={sheet}
              onIndex={setSheet}
              onClose={() => setSheet(null)}
              say={(t) => speak(t)}
              lang="fr"
            />
          )}
        </div>
      </div>
    </div>
  );
}
