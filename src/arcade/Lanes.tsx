// Yo'lak poygasi: uchta darvoza yaqinlashadi, to'g'ri tarjima yozilgan yo'lakka o'ting. 3 ta jon, mikrofonsiz.
import { useEffect, useRef, useState } from 'react';
import { gateMs, LIVES, makeQuestion, nextWord, pointsFor, type Question } from './core';
import { Buddy, calm, say, useHost } from './host';
import { drawRoad, loadSprites, type RoadLook } from './road';
import { Hearts, Intro, Result, Stage, useLater, useLoop, useReact } from './ui';

const TITLE = "Yo'lak poygasi";
const SHOW_MS = 1500, NEXT_MS = 420;

export function Lanes({ onExit }: { onExit: () => void }) {
  const host = useHost();
  const [step, setStep] = useState<'intro' | 'play' | 'end'>('intro');
  const [q, setQ] = useState<Question | null>(null);
  const [lane, setLane] = useState(1);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [shown, setShown] = useState<null | 'ok' | 'no'>(null);
  const [react, play] = useReact();
  const cv = useRef<HTMLCanvasElement>(null);
  const look = useRef<RoadLook | null>(null);
  const later = useLater();
  const g = useRef({ z: 1, road: 0, right: 0, combo: 0, n: 0, lane: 1, recent: [] as string[], missed: [] as Question['word'][], hold: 0, score: 0, lives: LIVES, on: false });

  const go = (l: number) => { const v = Math.max(0, Math.min(2, l)); if (v !== g.current.lane && !g.current.hold) { g.current.lane = v; setLane(v); host.sfx('tap'); } };
  const next = () => {
    const s = g.current;
    const w = nextWord(host.words, s.right, s.recent, Math.random);
    s.recent = [w.w, ...s.recent].slice(0, 14);
    s.z = 1; s.hold = 0; s.n++;
    setShown(null);
    setQ(makeQuestion(host.words, w, s.n % 2 === 0, Math.random));
  };
  const start = () => {
    g.current = { z: 1, road: 0, right: 0, combo: 0, n: 0, lane: 1, recent: [], missed: [], hold: 0, score: 0, lives: LIVES, on: true };
    setLane(1); setLives(LIVES); setScore(0); setStep('play');
    next();
  };
  const arrive = () => {
    const s = g.current;
    if (!q) return;
    s.hold = 1;
    if (s.lane === q.answer) {
      s.right++; s.combo++; s.score += pointsFor(s.combo);
      setScore(s.score); setShown('ok'); host.sfx('correct');
      if (s.combo % 5 === 0) play('cheer');
      later(next, NEXT_MS);
    } else {
      s.combo = 0; s.lives--; s.missed.push(q.word);
      setLives(s.lives); setShown('no'); host.sfx('wrong'); play('oops'); say(q.word.w);
      later(s.lives <= 0 ? () => { s.on = false; setStep('end'); } : next, SHOW_MS);
    }
  };

  useEffect(() => {
    if (step !== 'play') return;
    void loadSprites().then((s) => { look.current = s; });
    const c = cv.current;
    if (!c) return;
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') go(g.current.lane - 1); else if (e.key === 'ArrowRight') go(g.current.lane + 1); else if (['1', '2', '3'].includes(e.key)) go(+e.key - 1); };
    window.addEventListener('keydown', k);
    return () => { ro.disconnect(); window.removeEventListener('keydown', k); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  useLoop(step === 'play', (dt) => {
    const s = g.current;
    const speed = dt / gateMs(s.right);
    if (!(shown === 'no')) { s.road += speed * 7; s.z -= speed; }
    if (!s.hold && s.z <= 0) arrive();
    const ctx = cv.current?.getContext('2d');
    if (ctx) drawRoad(ctx, calm() ? 0 : s.road, s.z, look.current, shown === 'no' && q ? q.answer : -1);
  });

  const swipe = useRef<number | null>(null);
  if (step === 'intro')
    return (
      <Stage id="lanes" title={TITLE} onExit={onExit}>
        <Intro title={TITLE} sub="Vivi yuguradi, siz yo'lakni tanlaysiz: to'g'ri tarjima yozilgan darvozadan o'ting." best={host.record('lanes').best} onPlay={start}
          rules={[{ icon: 'arrow', text: "Yo'lakni bosing yoki chapga va o'ngga suring" }, { icon: 'heart', text: '3 ta jon, har safar tezroq' }]}
          demo={<img className="ar-art" src="./arcade/lanes.webp" alt="" />} />
      </Stage>
    );
  if (step === 'end')
    return <Stage id="lanes" title={TITLE} onExit={onExit}><Result id="lanes" host={host} out={{ score: g.current.score, right: g.current.right, missed: g.current.missed, lines: [{ label: "To'g'ri javob", value: String(g.current.right) }] }} onAgain={start} onExit={onExit} /></Stage>;
  return (
    <Stage id="lanes" title={TITLE} onExit={onExit} hud={<><Hearts left={lives} /><em>{score}</em></>}>
      <div className="ar-run" onPointerDown={(e) => { swipe.current = e.clientX; }} onPointerUp={(e) => { const d = swipe.current === null ? 0 : e.clientX - swipe.current; swipe.current = null; if (Math.abs(d) > 28) go(g.current.lane + Math.sign(d)); }}>
        <canvas ref={cv} aria-hidden="true" />
        {q && (
          <div className="ar-ask" key={g.current.n}>
            <strong data-no-i18n>{q.ask}</strong>
            <div className="ar-gates">
              {q.options.map((o, i) => (
                <button key={o} type="button" data-no-i18n className={`l${i} ${lane === i ? 'on' : ''} ${shown ? (i === q.answer ? 'ok' : i === lane ? 'no' : 'dim') : ''}`} aria-pressed={lane === i} onClick={() => go(i)}>{o}</button>
              ))}
            </div>
          </div>
        )}
        <div className="ar-hero" style={{ transform: `translate3d(${(lane - 1) * 30}vw, 0, 0)` }}><Buddy mood="run" react={react} size={132} /></div>
        <div className="ar-tap" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} onClick={() => go(i)} />)}</div>
      </div>
    </Stage>
  );
}
