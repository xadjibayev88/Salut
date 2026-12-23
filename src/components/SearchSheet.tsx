// Umumiy qidiruv oynasi: dars, so'z yoki bo'limni topib, darhol ochadi. Topilmasa — Vivi'dan so'rash mumkin.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PAGES, recentSearches, rememberSearch, searchAll, type Hit } from '../engine/search';
import { handTutor } from '../engine/tutor-handoff';
import { speak } from '../engine/audio';
import { useStore } from '../state/store';
import { SaveWord } from './SaveWord';
import { Mascot } from './Mascot';
import { Ic, type IconName } from './Icons';
import type { SessionConfig } from '../screens/Session';

const ICON: Record<Hit['kind'], IconName> = { lesson: 'book', word: 'letters', page: 'compass' };
const PAGE_ICON: Record<string, IconName> = { tutor: 'chat', practice: 'brain', dict: 'letters', leagues: 'trophy', shop: 'crown', profile: 'user', wardrobe: 'hanger', about: 'info' };

export default function SearchSheet({ onClose, onStart }: { onClose: () => void; onStart: (c: SessionConfig) => void }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const late = useDeferredValue(q);
  const [recent] = useState(recentSearches);
  const hits = useMemo(() => searchAll(state, late), [state, late]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', k); };
  }, [onClose]);

  const open = (h: Hit) => {
    rememberSearch(q);
    if (h.kind === 'word') return speak(h.title, state.settings.ttsRate);
    onClose();
    if (h.kind === 'page') location.hash = `#/${h.id}`;
    else onStart({ kind: 'lesson', lessonId: h.id });
  };
  const ask = () => {
    rememberSearch(q);
    onClose();
    handTutor({ mode: 'text', scenario: 'free', text: q.trim() });
  };
  const typed = late.trim();

  return createPortal(
    <div className="find" role="dialog" aria-modal="true" aria-label="Qidiruv">
      <form className="find-bar" onSubmit={(e) => { e.preventDefault(); if (hits[0]) open(hits[0]); }}>
        <Ic name="search" size={22} />
        <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dars, so'z yoki bo'lim" aria-label="Qidiruv" enterKeyHint="search" />
        <button type="button" className="btn-text" onClick={onClose}>Yopish</button>
      </form>
      <div className="find-body">
        {!typed && (
          <>
            {recent.length > 0 && (
              <section>
                <h2>So'nggi qidiruvlar</h2>
                <div className="find-chips">{recent.map((r) => <button key={r} type="button" onClick={() => setQ(r)}><Ic name="history" size={16} /> {r}</button>)}</div>
              </section>
            )}
            <section>
              <h2>Bo'limlar</h2>
              <ul className="find-list">{PAGES.map((p) => <Row key={p.id} hit={{ kind: 'page', id: p.id, title: p.title, sub: p.sub }} onOpen={open} />)}</ul>
            </section>
          </>
        )}
        {typed && hits.length > 0 && <ul className="find-list">{hits.map((h) => <Row key={`${h.kind}:${h.id}`} hit={h} onOpen={open} />)}</ul>}
        {typed && hits.length === 0 && (
          <div className="find-none">
            <Mascot emotion="searching" size={150} />
            <p>«{typed}» topilmadi. Vivi'dan so'rab ko'ring.</p>
          </div>
        )}
        {typed && <button type="button" className="btn btn-ghost btn-lg find-ask" onClick={ask}><Ic name="chat" size={20} /> Vivi'dan so'rash</button>}
      </div>
    </div>,
    document.body,
  );
}

function Row({ hit, onOpen }: { hit: Hit; onOpen: (h: Hit) => void }) {
  const locked = hit.kind === 'lesson' && hit.locked;
  return (
    <li>
      <button type="button" onClick={() => onOpen(hit)} disabled={locked}>
        <span className="find-ico"><Ic name={locked ? 'lock' : (hit.kind === 'page' && PAGE_ICON[hit.id]) || ICON[hit.kind]} size={20} /></span>
        <span className="find-text"><b>{hit.title}</b><small>{hit.sub}</small></span>
        <Ic name={hit.kind === 'word' ? 'speaker' : 'arrow'} size={18} />
      </button>
      {hit.kind === 'word' && <SaveWord fr={hit.title} uz={hit.sub} />}
    </li>
  );
}
