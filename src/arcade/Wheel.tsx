// Mavzu charxi: tasodifiy mavzu, 30 yoki 60 soniya gapirish. Natija faqat ovozdan o'lchangan sonlar.
import { useMemo, useRef, useState } from 'react';
import { Ic } from '../components/Icons';
import { TalkMeter, talkScore, targetWords, wins } from './core';
import { APP, Buddy, calm, say, useHost } from './host';
import { TOPICS, type Topic } from './topics';
import { clock, useVoice } from './voice';
import { Dots, Intro, MicFail, Result, Stage, useLater, useLoop } from './ui';

const TITLE = 'Mavzu charxi';
const SPIN_MS = 1900, ROW = 84;

export function Wheel({ onExit }: { onExit: () => void }) {
  const host = useHost(), v = useVoice(), later = useLater();
  const [step, setStep] = useState<'intro' | 'spin' | 'topic' | 'open' | 'talk' | 'end'>('intro');
  const [topic, setTopic] = useState<Topic>(TOPICS[0]);
  const [len, setLen] = useState(30);
  const [left, setLeft] = useState(30);
  const [talking, setTalking] = useState(false);
  const last = useRef('');
  const g = useRef({ at: 0, meter: new TalkMeter(), text: '' });
  // Lenta: bir necha marta takrorlangan mavzular, oxirgisi — tanlangani.
  const strip = useMemo(() => [...TOPICS, ...TOPICS].slice(0, 16).filter((t) => t !== topic).concat(topic), [topic]);
  const help = host.words.filter((w) => topic.k.includes(w.k)).slice(0, 4);

  const spin = () => {
    const from = TOPICS.filter((t) => t.id !== last.current);
    const t = from[Math.floor(Math.random() * from.length)];
    last.current = t.id;
    setTopic(t); setStep('spin'); host.sfx('tap');
    later(() => { setStep('topic'); host.sfx('match'); }, calm() ? 50 : SPIN_MS);
  };
  const talk = async () => {
    setStep('open');
    g.current = { at: 0, meter: new TalkMeter(), text: '' };
    setLeft(len); setTalking(false);
    if (await v.open(true)) setStep('talk'); else setStep((s) => (s === 'open' ? 'topic' : s));
  };
  const stop = () => { g.current.text = v.transcript(); v.close(); host.sfx('match'); setStep('end'); };
  useLoop(step === 'talk', (dt) => {
    const s = g.current, on = v.speaking();
    s.at += dt;
    s.meter.step(on, dt);
    if (talking !== on) setTalking(on);
    const n = Math.ceil(len - s.at / 1000);
    if (n !== left) setLeft(n);
    if (s.at >= len * 1000) stop();
  });

  if (v.error) return <Stage id="wheel" title={TITLE} onExit={onExit}><MicFail code={v.error} onRetry={talk} onExit={onExit} /></Stage>;
  if (step === 'intro')
    return (
      <Stage id="wheel" title={TITLE} onExit={onExit}>
        <Intro title={TITLE} sub="Charxni aylantiring va chiqqan mavzuda to'xtamay gapiring." best={host.record('wheel').best} onPlay={spin} label="Charxni aylantirish"
          rules={[{ icon: 'clock', text: '30 yoki 60 soniya' }, { icon: 'mic', text: "Ravonlik faqat ovozingizdan o'lchanadi" }, { icon: 'shield', text: "Ovozingiz saqlanmaydi" }]}
          demo={<img className="ar-art" src="./arcade/wheel.webp" alt="" />} />
      </Stage>
    );
  if (step === 'end') {
    const m = g.current.meter.n, score = talkScore(m), words = targetWords(g.current.text, APP.script());
    return (
      <Stage id="wheel" title={TITLE} onExit={onExit}>
        <Result id="wheel" host={host} onAgain={spin} onExit={onExit}
          out={score === null ? { score: 0, right: 0, void: true, title: 'Ovozingiz eshitilmadi', sub: "Mikrofonga yaqinroq gapirib, yana urinib ko'ring." }
            : { score, right: wins('wheel', m), missed: [], sub: topic.t, lines: [{ label: 'Gapirgan vaqtingiz', value: clock(m.talkMs) }, { label: 'Pauzalar', value: String(m.pauses) }, ...(words.length ? [{ label: "Turli so'zlar", value: String(new Set(words).size) }] : [])] }} />
      </Stage>
    );
  }
  const spun = step !== 'spin';
  return (
    <Stage id="wheel" title={TITLE} onExit={onExit} hud={step === 'talk' ? <em className="ar-clock">{clock(left * 1000)}</em> : undefined}>
      <div className={`ar-spinner is-${step}`}>
        {step !== 'talk' && (
          <div className="ar-reel" aria-live="polite">
            <div key={topic.id + String(spun)} className={spun ? 'still' : 'go'} style={{ ['--to' as string]: `${-(strip.length - 1) * ROW}px` }}>{strip.map((t, i) => <span key={i} aria-hidden={i < strip.length - 1}>{t.t}</span>)}</div>
          </div>
        )}
        {step === 'talk' && <h2 className="ar-topic">{topic.t}</h2>}
        <div className="ar-hero"><Buddy mood={step === 'talk' ? 'listen' : step === 'spin' ? 'think' : 'happy'} size={step === 'talk' ? 210 : 150} />{step === 'talk' && <svg className="ar-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" /><circle cx="50" cy="50" r="47" className="fg" pathLength={100} style={{ strokeDashoffset: 100 - (left / len) * 100 }} /></svg>}</div>
        <div className="ar-dockbar">
          {spun && <ul className="ar-asks">{topic.ask.map((a) => <li key={a}>{a}</li>)}</ul>}
          {spun && help.length > 0 && <div className="ar-help">{help.map((w) => <button key={w.w} type="button" disabled={step === 'talk'} onClick={() => say(w.w)} data-no-i18n><b>{w.w}</b><span>{w.m}</span></button>)}</div>}
          {(step === 'topic' || step === 'open') && (
            <>
              <div className="ar-pick" role="group" aria-label="Vaqt">{[30, 60].map((n) => <button key={n} type="button" className={len === n ? 'on' : ''} aria-pressed={len === n} onClick={() => setLen(n)}><Ic name="clock" size={18} />{n === 30 ? '30 soniya' : '60 soniya'}</button>)}</div>
              <div className="ar-row"><button type="button" className="ar-btn ghost" onClick={spin}><Ic name="refresh" size={20} />Boshqa mavzu</button><button type="button" className="ar-btn" disabled={step === 'open'} onClick={talk}><Ic name="mic" size={20} />Gapirish</button></div>
            </>
          )}
          {step === 'talk' && (
            <><div className="ar-mic"><i className={`ar-live ${talking ? 'on' : ''}`} /><span data-no-i18n={v.text ? true : undefined}>{v.text ? v.text.slice(-60) : talking ? 'Eshityapman' : 'Gapiring'}</span><Dots level={v.level} /></div>
              <button type="button" className="ar-skip" onClick={stop}>Tugatish</button></>
          )}
        </div>
      </div>
    </Stage>
  );
}
