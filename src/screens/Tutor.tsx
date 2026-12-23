import { Seg } from '../components/ui';
import { useEffect, useState } from 'react';
import { Ic } from '../components/Icons';
import { HANDOFF_EVENT, takeTutorHandoff, type TutorHandoff } from '../engine/tutor-handoff';
import { TextChat } from './chat/TextChat';
import { VoiceHub } from './voice/VoiceHub';

const MODE_KEY = 'salut.tutor.mode';

export function Tutor() {
  const [mode, setMode] = useState<'voice' | 'text'>(() => {
    try {
      return localStorage.getItem(MODE_KEY) === 'text' ? 'text' : 'voice';
    } catch {
      return 'voice';
    }
  });
  const pick = (m: 'voice' | 'text') => {
    setMode(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* e'tiborsiz */
    }
  };
  // Vivi hamma uchun ochiq: bepul — telefon ovozi, Super — Gemini'ning tabiiy ovozi.
  // Maskot yordamchidan kelgan so'rov: kerakli rejim va mavzu bilan ochiladi.
  const [handoff, setHandoff] = useState<TutorHandoff | null>(null);
  useEffect(() => {
    const take = () => {
      const h = takeTutorHandoff();
      if (!h) return;
      pick(h.mode);
      if (h.mode === 'text') setHandoff({ ...h });
    };
    take();
    window.addEventListener(HANDOFF_EVENT, take);
    return () => window.removeEventListener(HANDOFF_EVENT, take);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="tutor-wrap">
      <Seg at={mode === 'voice' ? 0 : 1} className="tutor-mode-toggle" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'voice'} className={mode === 'voice' ? 'on' : ''} onClick={() => pick('voice')}>
          <Ic name="mic" size={16} /> Ovozli
        </button>
        <button type="button" role="tab" aria-selected={mode === 'text'} className={mode === 'text' ? 'on' : ''} onClick={() => pick('text')}>
          <Ic name="chat" size={16} /> Matn
        </button>
      </Seg>
      {mode === 'voice' ? <VoiceHub /> : <TextChat handoff={handoff} />}
    </div>
  );
}
