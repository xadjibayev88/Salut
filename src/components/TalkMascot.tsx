// Suhbatdagi katta Vivi: eshitganda qulog'ini tutadi, o'ylaganda o'ylaydi, har xarakter o'z harakati bilan gapiradi, og'zi esa
// ovozga mos ochiladi. Gapning tuyg'usi imo-ishora bo'lib o'ynaladi, o'yinda har zarbaga reaksiya bildiradi.
// Qaysi holatda qaysi emotsiya — mascot3d/events.ts da.
import { useEffect, useRef, useState } from 'react';
import type { CharacterId } from '../data/characters';
import { reducedMotion } from '../engine/reduce-motion';
import { voiceLevel } from '../engine/voice/level';
import type { TalkPhase } from '../engine/voice/talk';
import { Mascot3D, type Emotion } from '../mascot3d';
import { FEELING, RULES, TALK_BY } from '../mascot3d/events';
import type { ViviCue } from '../shared/vivi-cue';
import type { Revenge } from './RevengeGame';
import { VoiceRing } from './VoiceRing';

const EASE = 'cubic-bezier(.16,1,.3,1)';
const WAIT: Partial<Record<TalkPhase, Emotion>> = { connecting: 'thinking', thinking: 'thinking', review: 'curious', ended: 'goodbye', ready: 'smiling' };
const KO_UP = 'up';

export function TalkMascot({ phase, cue, character, size, game }: { phase: TalkPhase; cue: ViviCue; character: CharacterId; size: number; game?: Revenge | null }) {
  const body = useRef<HTMLSpanElement>(null);
  const n = useRef(0);
  const [react, setReact] = useState<{ emotion: Emotion; key: string } | null>(null);
  const play = (emotion: Emotion | undefined): void => { if (emotion) setReact({ emotion, key: `r${++n.current}` }); };

  // Gap ichida tuyg'u almashsa — o'sha tuyg'uning harakati bir marta, og'iz to'xtamaydi. Gap tugaganda oxirgi tuyg'u yana ko'rinadi.
  const told = useRef(cue);
  const was = useRef(phase);
  useEffect(() => {
    if (phase === 'speaking') {
      told.current = cue;
      play(cue.action === 'giggle' ? 'laughing' : FEELING[cue.face]);
    }
  }, [cue.face, cue.action, phase === 'speaking']); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (was.current === 'speaking' && phase === 'ready') play(FEELING[told.current.face]);
    was.current = phase;
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (ko === 'respawn') setReact({ emotion: RULES.gotUp.emotion, key: `${KO_UP}${++n.current}` });
  }, [ko]);

  // Kuchsiz telefonda jonli model o'rniga rasm turadi: tana ovoz balandligiga qarab yengil harakat qiladi, og'zi esa ochilib-yopiladi.
  const pulse = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (phase !== 'speaking' || reducedMotion()) return;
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
  }, [phase]);

  const down = ko === 'down';
  const emotion: Emotion = down ? RULES.knockedOut.emotion : phase === 'speaking' ? TALK_BY[character] : WAIT[phase] ?? RULES.listen.emotion;
  return (
    <span className={`tk-vivi is-${phase}`} style={{ width: size, height: size }}>
      <span className="tk-glow" aria-hidden="true" />
      <VoiceRing mode={phase === 'speaking' ? 'tutor' : phase === 'listening' ? 'user' : phase === 'thinking' || phase === 'connecting' ? 'think' : 'calm'} size={Math.round(size * 1.18)} />
      <span ref={pulse} className="tk-body"><span ref={body} className="tk-body">
        <Mascot3D emotion={emotion} react={down ? null : react} talking={phase === 'speaking' && !down} loop={phase !== 'ended'} size={Math.round(size * 1.16)} />
      </span></span>
    </span>
  );
}
