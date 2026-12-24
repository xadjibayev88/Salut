// So'z yomg'iri: xabar pufagi yerga tushguncha so'zni ayting (yoki tanlang). 3 ta jon.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ic } from '../components/Icons';
import { browserSttSupported, WebSpeechStt } from '../engine/voice/stt';
import { dropMs, freshPart, LIVES, makeQuestion, nextWord, pointsFor, said, type Question } from './core';
import { NUMBERS } from './gloss';
import { APP, say, useHost } from './host';
import { Avatar, Hearts, Intro, Result, Stage, useLater, useLoop } from './ui';

const TITLE = "So'z yomg'iri";
const SHOW_MS = 1700, REPLY_MS = 760;
type Phase = 'fall' | 'hit' | 'miss';

export function Rain({ onExit }: { onExit: () => void }) {
  const host = useHost();
  const canSpeak = browserSttSupported();
  const [voice, setVoice] = useState(canSpeak);
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'intro' | 'play' | 'end'>('intro');
  const [q, setQ] = useState<Question | null>(null);
  const [phase, setPhase] = useState<Phase>('fall');
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [heardText, setHeard] = useState('');
  const [x, setX] = useState(0);
  const g = useRef({ y: 0, right: 0, combo: 0, recent: [] as string[], missed: [] as Question['word'][], raw: '', before: '', busy: false, score: 0, lives: LIVES, on: false });
  const sky = useRef<HTMLDivElement>(null), drop = useRef<HTMLDivElement>(null), size = useRef({ h: 0, d: 0 });
  const stt = useRef<WebSpeechStt | null>(null);
  const later = useLater();
  const words = useMemo(() => (voice ? host.words.filter((w) => !NUMBERS.has(w.k)) : host.words), [voice, host.words]);
  const qRef = useRef(q);
  qRef.current = q;

  const next = () => {
    const s = g.current;
    const w = nextWord(words, s.right, s.recent, Math.random);
    s.recent = [w.w, ...s.recent].slice(0, 14);
    s.y = 0; s.busy = false; s.before = s.raw;
    setHeard('');
    setPhase('fall');
    setX(Math.random());
    setQ(makeQuestion(words, w, true, Math.random));
  };
  const end = () => { g.current.on = false; stt.current?.abort(); setStep('end'); };
  const win = () => {
    const s = g.current;
    if (s.busy || !s.on) return;
    s.busy = true; s.right++; s.combo++; s.score += pointsFor(s.combo);
    setScore(s.score); setPhase('hit'); host.sfx('correct');
    later(next, REPLY_MS);
  };
  const lose = () => {
    const s = g.current;
    if (s.busy || !s.on || !qRef.current) return;
    s.busy = true; s.combo = 0; s.lives--; s.missed.push(qRef.current.word);
    setLives(s.lives); setPhase('miss'); host.sfx('wrong');
    if (!stt.current) say(qRef.current.word.w); // tinglab turgan mikrofon o'z ovozimizni eshitib qolmasin
    later(s.lives <= 0 ? end : next, SHOW_MS);
  };

  const listen = () => {
    const r = new WebSpeechStt();
    stt.current = r;
    r.onPartial = (t) => {
      const s = g.current;
      s.raw = t;
      const part = freshPart(t, s.before);
      setHeard(part.trim());
      if (qRef.current && !s.busy && said(part, qRef.current.word)) win();
    };
    // Brauzer jimlikda o'zi to'xtaydi — o'yin davom etsa, yana yoqamiz.
    r.onFinal = () => { if (stt.current !== r || !g.current.on) return; g.current.raw = ''; g.current.before = ''; later(() => { if (stt.current === r && g.current.on) r.start(APP.stt()); }, 200); };
    r.onError = (e) => {
      if (stt.current !== r) return;
      stt.current = null;
      setVoice(false);
      setNote(e === 'denied' ? "Mikrofonga ruxsat yo'q, shuning uchun javobni bosib tanlang." : "Ovozni aniqlab bo'lmadi, shuning uchun javobni bosib tanlang.");
    };
    r.start(APP.stt());
  };
  const start = () => {
    g.current = { y: 0, right: 0, combo: 0, recent: [], missed: [], raw: '', before: '', busy: false, score: 0, lives: LIVES, on: true };
    setLives(LIVES); setScore(0); setNote(''); setStep('play');
    if (voice) listen(); else stt.current = null;
    next();
  };
  useEffect(() => () => { g.current.on = false; stt.current?.abort(); stt.current = null; }, []);
  useEffect(() => { const el = sky.current, d = drop.current; if (el && d) size.current = { h: el.clientHeight, d: d.offsetHeight }; }, [q, step]);

  useLoop(step === 'play' && phase === 'fall', (dt) => {
    const s = g.current;
    s.y += dt / dropMs(s.right, voice);
    if (drop.current) drop.current.style.transform = `translate3d(0, ${Math.min(1, s.y) * Math.max(0, size.current.h - size.current.d)}px, 0)`;
    if (s.y >= 1) lose();
  });

  if (step === 'intro') {
    const d = words.slice(8, 11);
    return (
      <Stage id="rain" title={TITLE} onExit={onExit}>
        <Intro title={TITLE} sub="Xabar yerga tushguncha so'zning tarjimasini ayting." best={host.record('rain').best} onPlay={start}
          rules={[voice ? { icon: 'mic', text: "So'zni ovoz chiqarib ayting" } : { icon: 'target', text: 'Uchta javobdan birini tanlang' }, { icon: 'heart', text: '3 ta jon, har safar tezroq tushadi' }]}
          demo={<div className="ar-rain-demo">{d.map((w, i) => <span key={w.w} className={`ar-bub d${i}`}><Avatar /><b data-no-i18n>{w.m}</b></span>)}{d[2] && <span className="ar-bub me" data-no-i18n><b>{d[2].w}</b></span>}</div>}>
          {canSpeak && (
            <div className="ar-pick" role="group" aria-label="Javob berish usuli">
              <button type="button" className={voice ? 'on' : ''} aria-pressed={voice} onClick={() => setVoice(true)}><Ic name="mic" size={18} />Ovoz bilan</button>
              <button type="button" className={voice ? '' : 'on'} aria-pressed={!voice} onClick={() => setVoice(false)}><Ic name="target" size={18} />Bosib tanlash</button>
            </div>
          )}
        </Intro>
      </Stage>
    );
  }
  if (step === 'end')
    return <Stage id="rain" title={TITLE} onExit={onExit}><Result id="rain" host={host} out={{ score: g.current.score, right: g.current.right, missed: g.current.missed, lines: [{ label: "To'g'ri javob", value: String(g.current.right) }] }} onAgain={start} onExit={onExit} /></Stage>;
  return (
    <Stage id="rain" title={TITLE} onExit={onExit} hud={<><Hearts left={lives} /><em>{score}</em></>}>
      <div className={`ar-sky is-${phase}`}>
        <div className="ar-fall" ref={sky}>
          {q && (
            <div className="ar-drop" ref={drop} key={`${q.word.w}${g.current.recent.length}${lives}${score}`} style={{ left: `${8 + x * 30}%`, transform: phase === 'fall' ? undefined : drop.current?.style.transform }}>
              {phase === 'hit' ? <span className="ar-bub me"><b data-no-i18n>{q.word.w}</b></span> : (
                <span className="ar-bub"><Avatar /><b data-no-i18n>{q.word.m}</b>{phase === 'miss' && <small data-no-i18n>{q.word.w}</small>}</span>
              )}
            </div>
          )}
        </div>
        <div className="ar-dockbar" aria-live="polite">
          {note && <p className="ar-note">{note}</p>}
          {voice ? (
            <><div className="ar-mic"><i className="ar-live" /><span data-no-i18n={heardText ? true : undefined}>{heardText || 'Tarjimasini ayting'}</span></div>
              <button type="button" className="ar-skip" onClick={lose} disabled={phase !== 'fall'}>Bilmayman</button></>
          ) : (
            <div className="ar-opts">{q?.options.map((o, i) => <button key={o} type="button" data-no-i18n disabled={phase !== 'fall'} className={phase === 'fall' ? '' : i === q.answer ? 'ok' : 'dim'} onClick={() => (i === q.answer ? win() : lose())}>{o}</button>)}</div>
          )}
        </div>
      </div>
    </Stage>
  );
}
