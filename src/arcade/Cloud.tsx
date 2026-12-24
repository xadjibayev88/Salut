// Uyqu buluti: gapirib tursangiz bulut uzoqlashadi, jim qolsangiz yaqinlashadi. Ball — bardosh bergan soniyalar.
import { useMemo, useRef, useState } from 'react';
import { CLOUD_MS, cloudStep, shuffle, TalkMeter, wins } from './core';
import { Buddy, useHost } from './host';
import { TOPICS } from './topics';
import { clock, useVoice } from './voice';
import { Dots, Intro, MicFail, Result, Stage, useLater, useLoop, useReact } from './ui';

const TITLE = 'Uyqu buluti';
const ASK_MS = 12_000;

export function Cloud({ onExit }: { onExit: () => void }) {
  const host = useHost(), v = useVoice(), later = useLater();
  const [step, setStep] = useState<'intro' | 'open' | 'play' | 'sleep' | 'end'>('intro');
  const [sec, setSec] = useState(0);
  const [near, setNear] = useState(false);
  const [talking, setTalking] = useState(false);
  const [react, play] = useReact();
  const g = useRef({ gap: 0.75, at: 0, meter: new TalkMeter(), goal: false });
  const cloud = useRef<HTMLDivElement>(null);
  const asks = useMemo(() => shuffle(TOPICS.flatMap((t) => t.ask), Math.random), [step === 'open']); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setStep('open');
    g.current = { gap: 0.75, at: 0, meter: new TalkMeter(), goal: false };
    setSec(0); setNear(false); setTalking(false);
    if (await v.open(false)) setStep('play'); else setStep((s) => (s === 'open' ? 'intro' : s));
  };
  const stop = (asleep: boolean) => { v.close(); if (!asleep) return setStep('end'); setStep('sleep'); later(() => setStep('end'), 2200); };

  useLoop(step === 'play', (dt) => {
    const s = g.current, on = v.speaking();
    s.at += dt;
    s.meter.step(on, dt);
    s.gap = cloudStep(s.gap, on, s.at, dt);
    if (cloud.current) cloud.current.style.transform = `translate3d(0, ${(-(s.gap) * 34).toFixed(2)}vh, 0) scale(${(1.12 - s.gap * 0.3).toFixed(3)})`;
    if (talking !== on) setTalking(on);
    const n = Math.floor(s.at / 1000);
    if (n !== sec) setSec(n);
    if (near !== s.gap < 0.32) setNear(s.gap < 0.32);
    if (!s.goal && s.at >= CLOUD_MS) { s.goal = true; host.sfx('complete'); play('cheer'); }
    if (s.gap <= 0) stop(true);
  });

  if (v.error) return <Stage id="cloud" title={TITLE} onExit={onExit}><MicFail code={v.error} onRetry={start} onExit={onExit} /></Stage>;
  if (step === 'intro' || step === 'open')
    return (
      <Stage id="cloud" title={TITLE} onExit={onExit}>
        <Intro title={TITLE} sub="Gapirib tursangiz, Vivi uyg'oq turadi. Jim qolsangiz, uyqu buluti yaqinlashadi." best={host.record('cloud').best} unit="soniya" onPlay={start} label={step === 'open' ? 'Mikrofon yoqilmoqda…' : undefined}
          rules={[{ icon: 'mic', text: "Istalgan mavzuda to'xtamay gapiring" }, { icon: 'target', text: 'Maqsad: 60 soniya' }, { icon: 'shield', text: 'Ovozingiz yozib olinmaydi va yuborilmaydi' }]}
          demo={<img className="ar-art" src="./arcade/cloud.webp" alt="" />} />
      </Stage>
    );
  if (step === 'end') {
    const m = g.current.meter.n, s = Math.floor(g.current.at / 1000), quiet = m.talkMs < 2000;
    return (
      <Stage id="cloud" title={TITLE} onExit={onExit}>
        <Result id="cloud" host={host} unit="soniya" onAgain={start} onExit={onExit}
          out={quiet ? { score: 0, right: 0, void: true, title: "Ovozingiz eshitilmadi", sub: "Mikrofonga yaqinroq gapirib, yana urinib ko'ring." }
            : { score: s, right: wins('cloud', m), lines: [{ label: 'Gapirgan vaqtingiz', value: clock(m.talkMs) }, { label: 'Pauzalar', value: String(m.pauses) }] }} />
      </Stage>
    );
  }
  const ask = asks[Math.floor((sec * 1000) / ASK_MS) % asks.length];
  return (
    <Stage id="cloud" title={TITLE} onExit={onExit} hud={<em className="ar-clock">{clock(sec * 1000)}</em>}>
      <div className={`ar-night ${near ? 'near' : ''} ${step === 'sleep' ? 'asleep' : ''}`}>
        <div className="ar-fog" ref={cloud}><img src="./arcade/sleep-cloud.webp" alt="" draggable={false} /></div>
        <div className="ar-hero"><Buddy mood={step === 'sleep' ? 'sleep' : talking ? 'listen' : near ? 'oops' : 'rest'} react={react} size={190} /></div>
        <div className="ar-dockbar">
          <p className="ar-q" key={ask}>{step === 'sleep' ? 'Vivi uxlab qoldi. Yaxshi harakat qildingiz!' : ask}</p>
          <div className="ar-mic"><i className={`ar-live ${talking ? 'on' : ''}`} /><span>{talking ? 'Eshityapman' : near ? 'Gapiring, bulut yaqinlashdi!' : 'Gapiring'}</span><Dots level={v.level} /></div>
          <button type="button" className="ar-skip" onClick={() => stop(false)} disabled={step === 'sleep'}>Tugatish</button>
        </div>
      </div>
    </Stage>
  );
}
