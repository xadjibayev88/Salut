// Suhbatdagi katta Vivi. Har gapning tuyg'usi uning yuzida, qo'llarida va ortidagi aurada ko'rinadi: gap boshlanishidan oldin yuz almashadi,
// gapirganda og'zi ovozga mos harakatlanadi, o'quvchi gapirganda ham shu tuyg'uda tinglaydi va keyingi javobda o'zgaradi.
// Qaysi tuyg'uda qaysi emotsiya — mascot3d/events.ts da; shakl, turish va harakatlar — MoodAura.tsx da (uch ilovada bir xil).
import { useEffect, useRef, useState } from 'react';
import type { CharacterId } from '../data/characters';
import { reducedMotion } from '../engine/reduce-motion';
import { voiceLevel } from '../engine/voice/level';
import type { TalkPhase } from '../engine/voice/talk';
import { Mascot3D, type Emotion } from '../mascot3d';
import { RULES, TALK_BY, TALK_MOOD } from '../mascot3d/events';
import type { ViviCue } from '../shared/vivi-cue';
import { MoodAura, moveOf, POSE } from './MoodAura';
import type { Revenge } from './RevengeGame';

const EASE = 'cubic-bezier(.16,1,.3,1)';
const WAIT: Partial<Record<TalkPhase, Emotion>> = { connecting: 'thinking', thinking: 'thinking', review: 'curious', ended: 'goodbye' };

export function TalkMascot({ phase, cue, character, size, game }: { phase: TalkPhase; cue: ViviCue; character: CharacterId; size: number; game?: Revenge | null }) {
  const body = useRef<HTMLSpanElement>(null);
  const n = useRef(0);
  const [react, setReact] = useState<{ emotion: Emotion; key: string } | null>(null);
  const play = (emotion: Emotion): void => setReact({ emotion, key: `r${++n.current}` });
  const face = cue.face, talking = phase === 'speaking';

  // Gap boshi yoki gap ichida tuyg'u almashishi: tana bir marta siqilib-cho'zilib, shu tuyg'uning harakatini qiladi.
  useEffect(() => {
    if (!talking || reducedMotion()) return;
    body.current?.animate?.(moveOf(cue), { duration: 780, easing: EASE });
  }, [`${face}:${cue.action ?? ''}`, talking]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zarba: tegish tomonidan siltanadi va o'z reaksiyasini o'ynaydi.
  const hit = game?.hit;
  const ko = game?.ko;
  useEffect(() => {
    if (!hit) return;
    play(RULES[hit.heavy ? 'hitHard' : 'hit'].emotion);
    if (reducedMotion()) return;
    const push = hit.side * (hit.heavy ? -7 : -4);
    body.current?.animate?.([{ transform: 'none' }, { transform: `translateX(${push}%) rotate(${push}deg) scale(1.04,.95)`, offset: 0.22 }, { transform: 'none' }], { duration: hit.heavy ? 520 : 360, easing: EASE });
  }, [hit?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ko === 'respawn') play(RULES.gotUp.emotion);
  }, [ko]);

  // Kuchsiz telefonda jonli model o'rniga rasm turadi: tana ovoz balandligiga qarab yengil harakat qiladi, og'zi esa ochilib-yopiladi.
  const pulse = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!talking || reducedMotion()) return;
    let raf = 0, v = 0;
    const el = pulse.current;
    const step = () => {
      raf = requestAnimationFrame(step);
      if (!el) return;
      if (el.querySelector('.is-live')) { el.style.transform = ''; return; }
      v += (voiceLevel.out() - v) * 0.25;
      el.style.transform = `translateY(${(-v * 2.2).toFixed(2)}%) scale(${(1 - v * 0.012).toFixed(4)},${(1 + v * 0.028).toFixed(4)})`;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); if (el) el.style.transform = ''; };
  }, [talking]);

  const down = ko === 'down', mood = TALK_MOOD[face];
  const emotion: Emotion = down ? RULES.knockedOut.emotion : talking ? mood ?? TALK_BY[character] : WAIT[phase] ?? mood ?? (phase === 'listening' ? RULES.listen.emotion : 'smiling');
  const quiet = !talking && !down && !WAIT[phase] && !!mood;
  const aura = talking ? 'tutor' : phase === 'listening' ? 'user' : phase === 'thinking' || phase === 'connecting' ? 'think' : 'calm';
  return (
    <span className={`tk-vivi is-${phase}`} data-mood={face} style={{ width: size, height: size }}>
      <MoodAura mode={aura} mood={face} size={Math.round(size * 1.42)} />
      <span className="tk-pose" style={{ transform: ko ? undefined : POSE[face] }}>
        <span ref={pulse} className="tk-body"><span ref={body} className="tk-body">
          <Mascot3D emotion={emotion} react={down ? null : react} talking={talking && !down} quiet={quiet} loop={phase !== 'ended'} size={Math.round(size * 1.16)} />
        </span></span>
      </span>
    </span>
  );
}
