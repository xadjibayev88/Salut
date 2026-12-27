// Menyudagi tomchidan ochiladigan suhbat oynasi: qaysi sahifada bo'lmasin ustidan ochiladi va darhol tinglaydi. Yopilganda tomchiga yig'iladi
// (voice/fold.ts). Gaplashilgan bo'lsa, oyna ortida Vivi sahifasi ochilib, tahlil chiqadi. Suhbat hozir mumkin bo'lmasa — Vivi sahifasi sababini aytadi.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ic } from '../components/Icons';
import { createPortal } from 'react-dom';
import { SuperOfferModal } from '../components/SuperOffer';
import { reducedMotion } from '../engine/reduce-motion';
import type { Talk } from '../engine/voice/talk';
import { TalkScreen } from '../screens/voice/TalkScreen';
import { finishTalk, useTalkSetup } from '../screens/voice/useTalkSetup';
import { useStore } from '../state/store';
import { LiveDrop } from '../ui/Drop';
import '../ui/hori.css';
import { dropAway, foldScene, landDrop, liftDrop } from './fold';
import { putFinished } from './open';

/** Avval sahifa oyna ortida almashadi, keyin oyna yig'iladi. */
const SWAP_MS = 90;

export function VoiceWindow({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  const s = useTalkSetup();
  const [start, setStart] = useState<{ live: boolean } | null>(null);
  const [offer, setOffer] = useState(false);
  const leaving = useRef(false);

  const leave = useCallback((to?: string) => {
    if (leaving.current) return;
    leaving.current = true;
    if (to) location.hash = to;
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('.tk');
      if (!el || reducedMotion()) return onClose();
      void foldScene(el).then((flew) => { onClose(); if (flew) landDrop(); });
    }, to ? SWAP_MS : 0);
  }, [onClose]);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.over = 'ai';
    dropAway(true);
    const el = document.querySelector<HTMLElement>('.tk');
    if (el) liftDrop(el);
    const back = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.tk .modal-back')) leave(); };
    window.addEventListener('keydown', back);
    return () => { window.removeEventListener('keydown', back); dropAway(false); if (html.dataset.over === 'ai') delete html.dataset.over; };
  }, [leave]);

  const ready = !!s.config, live = s.liveMode, able = s.liveMode || (s.canTalk && !s.resting && s.customOk);
  useEffect(() => {
    if (!ready || start) return;
    if (able) setStart({ live }); else leave('#/tutor');
  }, [ready, able, live, start, leave]);
  useEffect(() => { if (!s.prefs.introSeen) s.setPrefs({ introSeen: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onEnded = useCallback((t: Talk) => {
    const f = finishTalk(t, s.config, state);
    if (f) putFinished(f);
    leave(f ? '#/tutor' : undefined);
  }, [s.config, state, leave]);

  if (!start || !s.options)
    return createPortal(
      <div className="tk hv plain is-connecting">
        <div className="hv-words" />
        <footer className="hv-foot">
          <div className="hv-bar">
            <i />
            <span className="hv-drop vs-drop"><LiveDrop size={108} think beat={0} /></span>
            <button type="button" className="hv-round hv-side" aria-label="Yopish" data-sfx="close" onClick={() => leave()}><Ic name="close" size={24} /></button>
          </div>
          <p className="hv-hint" role="status">Ulanmoqda…</p>
        </footer>
      </div>,
      document.body,
    );
  return (
    <>
      <TalkScreen options={{ ...s.options, live: start.live, callOk: s.canTalk && !s.resting }} prefs={s.prefs} liveState={s.liveState}
        onPrefs={s.setPrefs} onLocked={() => setOffer(true)} onEnded={onEnded} onUserTurn={s.onUserTurn} onLiveSpent={s.refresh} onHub={() => leave('#/tutor')} />
      {offer && createPortal(<SuperOfferModal reason="enter" onClose={() => setOffer(false)} />, document.body)}
    </>
  );
}
