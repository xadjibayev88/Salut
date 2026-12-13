// So'z kartasi: pastdan chiqadigan oyna, bosilganda karta 3D aylanib tarjimasini ko'rsatadi (Safar AI Lug'at uslubi).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ic } from './Icons';

export interface FlipWord {
  word: string;
  uz: string;
  sub?: string;
  tag?: string;
}

export function FlipSheet({ list, index, onIndex, onClose, say, lang, extra }: {
  list: FlipWord[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  say: (w: string) => void;
  lang?: string;
  extra?: (w: FlipWord) => ReactNode;
}) {
  const e = list[index];
  const [open, setOpen] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const x0 = useRef<number | null>(null);
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => { html.style.overflow = prev; removeEventListener('keydown', k); };
  }, [onClose]);
  useEffect(() => { if (e) say(e.word); }, [e?.word]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!e) return null;
  const many = list.length > 1;
  const go = (d: 1 | -1) => { setDir(d); setOpen(false); onIndex((index + d + list.length) % list.length); };
  return createPortal(
    <div className="ws-scrim" onClick={onClose}>
      <div className="ws-panel" role="dialog" aria-modal="true" aria-label={e.word} onClick={(ev) => ev.stopPropagation()}
        onTouchStart={(ev) => { x0.current = ev.touches[0].clientX; }}
        onTouchEnd={(ev) => { const a = x0.current; x0.current = null; if (a == null || !many) return; const dx = ev.changedTouches[0].clientX - a; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); }}>
        <span className="ws-grip" aria-hidden="true" />
        <div className="ws-top">
          <span className="ws-tag">{e.tag ?? ''}</span>
          <button type="button" className="ws-close" onClick={onClose} aria-label="Yopish"><Ic name="close" size={20} /></button>
        </div>
        <div key={`${e.word}-${index}`} className={`ws-enter ${dir > 0 ? 'from-r' : 'from-l'}`}>
          <button type="button" className={`ws-flip ${open ? 'is-open' : ''}`} onClick={() => setOpen((o) => !o)} aria-label={open ? e.uz : `${e.word} — tarjimasini ko'rish`}>
            <span className="ws-face ws-front">
              <b lang={lang}>{e.word}</b>
              <small>Bosing — tarjimasi</small>
            </span>
            <span className="ws-face ws-back">
              <small>Tarjimasi</small>
              <b>{e.uz}</b>
              {e.sub && <i data-no-i18n>{e.sub}</i>}
              <i lang={lang}>{e.word}</i>
            </span>
          </button>
        </div>
        {extra && <div className="ws-extra">{extra(e)}</div>}
        <div className="ws-ctrl">
          <button type="button" className="ws-nav ws-say" onClick={() => say(e.word)} aria-label="Tinglash"><Ic name="speaker" size={20} /></button>
          {many && <span className="ws-idx">{index + 1} / {list.length}</span>}
          <span className="ws-gap" />
          {many && <button type="button" className="ws-nav ws-big" onClick={() => go(-1)} aria-label="Oldingi so'z">‹</button>}
          {many && <button type="button" className="ws-nav ws-big ws-next" onClick={() => go(1)} aria-label="Keyingi so'z">›</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
