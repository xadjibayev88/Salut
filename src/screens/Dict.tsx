// Lug'at: tanlangan til uchun barcha so'zlar (lug'at bazasi + kurs + kasb so'zlari).
// Foydalanuvchi darajasidan boshlanadi; tepada ag'dariladigan 3D karta, pastda qidiruv va ro'yxat.
import { Art3D } from '../nx/Art3D';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DICT_LEVELS, TOPICS, dictFor, exampleFor, orderByLevel, searchDict, startLevel, type DictEntry, type DictLevel } from '../data/dict';
import { COURSE } from '../data/course';
import { speak, ttsSupported } from '../engine/audio';
import { useStore } from '../state/store';
import { Ic } from '../components/Icons';
import { Mascot } from '../components/Mascot';
import { SaveWord } from '../components/SaveWord';

const PAGE = 60;
/** Telegram ichida yengil tebranish (bo'lmasa — hech narsa). */
function haptic(_k: 'tap') {
  try { (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: { selectionChanged(): void } } } }).Telegram?.WebApp?.HapticFeedback?.selectionChanged(); } catch { /* yo'q */ }
}

function buildList(): DictEntry[] {
  const lang = 'fr' as const;
  const base = dictFor(lang);
  const seen = new Set(base.map((e) => e.word.toLowerCase()));
  const extra: DictEntry[] = [];
  for (const u of COURSE) {
    const level = (u.level === 'C2' ? 'C1' : u.level ?? 'A1') as DictLevel;
    for (const l of u.lessons)
      for (const w of l.words) {
        const k = w.fr.toLowerCase();
        if (!w.fr || !w.uz || seen.has(k)) continue;
        seen.add(k);
        extra.push({ uz: w.uz, word: w.fr, emoji: w.emoji ?? '', level, topic: 'kurs', ex: exampleFor(w.uz, lang) });
      }
  }
  return [...base, ...extra];
}

const topicName = (t: string) => TOPICS[t] ?? (t === 'kurs' ? 'Darslardan' : t);

/** Tugatilgan darslar soniga qarab taxminiy daraja (lug'at shu darajadan boshlanadi). */
function levelFromProgress(xp: number): string | undefined {
  if (xp >= 3000) return 'B1';
  if (xp >= 1200) return 'A2';
  if (xp >= 300) return 'A1';
  return undefined;
}

export function Dict() {
  const { state } = useStore();
  const all = useMemo(buildList, []);
  const [level, setLevel] = useState<DictLevel | 'all'>(() => 'all');
  const from = useMemo(() => startLevel(levelFromProgress(state.xp)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [topic, setTopic] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const topics = useMemo(() => [...new Set(all.map((e) => e.topic))], [all]);

  const list = useMemo(() => {
    let l = level === 'all' ? orderByLevel(all, from) : all.filter((e) => e.level === level);
    if (topic) l = l.filter((e) => e.topic === topic);
    return searchDict(l, q);
  }, [all, level, topic, q, from]);

  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [flip, setFlip] = useState(false);
  const cur = list.length ? list[Math.min(idx, list.length - 1)] : null;
  const go = (d: 1 | -1) => {
    if (!list.length) return;
    haptic('tap');
    setDir(d);
    setFlip(false);
    const n = (Math.min(idx, list.length - 1) + d + list.length) % list.length;
    setIdx(n);
    // Keyingi so'zga o'tganda uni avtomatik o'qib beradi (bosish — foydalanuvchi harakati, brauzer ruxsat beradi).
    if (ttsSupported()) speak(list[n].word, state.settings.ttsRate);
  };
  const touch = useRef<number | null>(null);
  const [sheet, setSheet] = useState<number | null>(null);
  const reset = () => { setIdx(0); setFlip(false); setLimit(PAGE); };
  const say = (w: string) => ttsSupported() && speak(w, state.settings.ttsRate);
  const counts = useMemo(() => Object.fromEntries(DICT_LEVELS.map((l) => [l, all.filter((e) => e.level === l).length])), [all]);

  return (
    <div className="page dict ui-stagger">
      <section className="dict-head">
        <h1 className="page-title with-art">Lug'at <Art3D kind="token" size={76} /></h1>
        <p><span>{`${all.length} ta so'z`}</span> · <span>Fransuz tili</span> · <span>{`${from} darajadan boshlab`}</span></p>
      </section>

      {cur && (
        <section className="dict-deck" aria-label="So'z kartasi">
          <div className="dict-stack" aria-hidden="true"><span /><span /></div>
          <button
            key={`${cur.word}-${idx}`}
            type="button"
            className={`dict-card ${flip ? 'is-flipped' : ''} ${dir > 0 ? 'from-r' : 'from-l'}`}
            onClick={() => { setFlip((f) => !f); haptic('tap'); }}
            onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
              const x0 = touch.current;
              touch.current = null;
              if (x0 == null) return;
              const dx = e.changedTouches[0].clientX - x0;
              if (Math.abs(dx) > 50) { e.preventDefault(); go(dx < 0 ? 1 : -1); }
            }}
            aria-label={flip ? cur.uz : `${cur.word} — tarjimasini ko'rish`}
          >
            <span className="dict-face dict-front">
              <span className="dict-meta"><em>{cur.level}</em>{topicName(cur.topic)}</span>
              {cur.emoji && <span className="dict-emoji" aria-hidden="true">{cur.emoji}</span>}
              <b>{cur.word}</b>
              {cur.reading && <i>{cur.reading}</i>}
              <small>Bosing — tarjimasi</small>
            </span>
            <span className="dict-face dict-back">
              <b>{cur.uz}</b>
              <small>{cur.word}</small>
              {cur.ex && <span className="dict-ex-mini">{cur.ex.text}</span>}
            </span>
          </button>
          <div className="dict-ctrl">
            {ttsSupported() && (
              <button type="button" className="dict-nav dict-say" onClick={() => say(cur.word)} aria-label="Tinglash"><Ic name="speaker" size={20} /></button>
            )}
            <SaveWord fr={cur.word} uz={cur.uz} />
            <span className="dict-pos">{Math.min(idx, list.length - 1) + 1} / {list.length}</span>
            <span className="dict-ctrl-gap" />
            <button type="button" className="dict-nav dict-big" onClick={() => go(-1)} aria-label="Oldingi so'z"><Ic name="back" size={20} /></button>
            <button type="button" className="dict-nav dict-big dict-next" onClick={() => go(1)} aria-label="Keyingi so'z"><Ic name="arrow" size={20} /></button>
          </div>
        </section>
      )}

      <label className="dict-search">
        <Ic name="search" size={18} />
        <input type="search" placeholder="Qidiruv" aria-label="So'z qidirish (o'zbekcha yoki chet tilda)" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} />
      </label>

      <div className="dict-chips" role="group" aria-label="Daraja">
        <button type="button" className={level === 'all' ? 'on' : ''} onClick={() => { setLevel('all'); reset(); }}>Hammasi</button>
        {DICT_LEVELS.map((l) => (
          <button key={l} type="button" className={level === l ? 'on' : ''} onClick={() => { setLevel(l); reset(); }}>
            {l} <small>{counts[l]}</small>
          </button>
        ))}
      </div>
      <div className="dict-chips dict-topics" role="group" aria-label="Mavzu">
        <button type="button" className={topic === '' ? 'on' : ''} onClick={() => { setTopic(''); reset(); }}>Barcha mavzular</button>
        {topics.map((t) => (
          <button key={t} type="button" className={topic === t ? 'on' : ''} onClick={() => { setTopic(t); reset(); }}>{topicName(t)}</button>
        ))}
      </div>

      {list.length === 0 && <div className="empty"><Mascot emotion="searching" size={130} /><p>Hech narsa topilmadi. Boshqacha yozib ko'ring.</p></div>}
      <ul className="dict-list">
        {list.slice(0, limit).map((e, i) => (
          <li key={`${e.word}-${i}`}>
            <button type="button" className={`dict-row ${i === idx ? 'on' : ''}`} onClick={() => { haptic('tap'); setSheet(i); }}>
              <span className="dict-row-e" aria-hidden="true">{e.emoji || '·'}</span>
              <span className="dict-row-t">
                <b>{e.word}</b>
                <small>{e.reading ? `${e.reading} · ` : ''}{e.uz}</small>
              </span>
              <em>{e.level}</em>
              {e.ex && <i className="dict-row-ex" aria-label="Misol gap bor">“”</i>}
            </button>
          </li>
        ))}
      </ul>
      {sheet != null && list[sheet] && (
        <WordSheet
          list={list}
          index={sheet}
          onIndex={setSheet}
          onClose={() => setSheet(null)}
          say={say}
          topicName={topicName}
        />
      )}
      {list.length > limit && (
        <button type="button" className="btn btn-ghost dict-more" onClick={() => setLimit((n) => n + PAGE * 2)}>
          Yana ko'rsatish ({list.length - limit})
        </button>
      )}
    </div>
  );
}

/** So'z ustiga bosilganda pastdan chiqadigan oyna: chet tilda so'z, bosilsa tarjimasi va misol gap. */
function WordSheet({ list, index, onIndex, onClose, say, topicName }: {
  list: DictEntry[]; index: number; onIndex: (i: number) => void; onClose: () => void;
  say: (w: string) => void; topicName: (t: string) => string;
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
  useEffect(() => { say(e.word); }, [e.word]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (d: 1 | -1) => { haptic('tap'); setDir(d); setOpen(false); const n = (index + d + list.length) % list.length; onIndex(n); say(list[n].word); };
  return createPortal(
    <div className="ws-scrim" onClick={onClose}>
      <div className="ws-panel" role="dialog" aria-modal="true" aria-label={e.word} onClick={(ev) => ev.stopPropagation()}
        onTouchStart={(ev) => { x0.current = ev.touches[0].clientX; }}
        onTouchEnd={(ev) => { const a = x0.current; x0.current = null; if (a == null) return; const dx = ev.changedTouches[0].clientX - a; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); }}>
        <span className="ws-grip" aria-hidden="true" />
        <div className="ws-top">
          <span className="dict-meta-inline"><em>{e.level}</em>{topicName(e.topic)}</span>
          <button type="button" className="ws-close" onClick={onClose} aria-label="Yopish"><Ic name="close" size={20} /></button>
        </div>
        <div key={`${e.word}-${index}`} className={`ws-enter ${dir > 0 ? 'from-r' : 'from-l'}`}>
          <button type="button" className={`ws-flip ${open ? 'is-open' : ''}`} onClick={() => { setOpen((o) => !o); haptic('tap'); }} aria-label={open ? e.uz : `${e.word} — tarjimasini ko'rish`}>
            <span className="ws-face ws-front">
              {e.emoji && <span className="ws-emoji" aria-hidden="true">{e.emoji}</span>}
              <b>{e.word}</b>
              {e.reading && <i>{e.reading}</i>}
              <small>Bosing — tarjimasi</small>
            </span>
            <span className="ws-face ws-back">
              <small>Tarjimasi</small>
              <b>{e.uz}</b>
              <i>{e.word}</i>
            </span>
          </button>
        </div>
        {e.ex && (
          <div className="ws-ex">
            <small>Misol</small>
            <button type="button" className="ws-ex-text" onClick={() => say(e.ex!.text)}>
              <b>{e.ex.text}</b>
              {e.ex.reading && <i>{e.ex.reading}</i>}
              <span>{e.ex.uz}</span>
            </button>
          </div>
        )}
        <div className="dict-ctrl">
          <button type="button" className="dict-nav dict-say" onClick={() => say(e.word)} aria-label="Tinglash"><Ic name="speaker" size={20} /></button>
          <SaveWord fr={e.word} uz={e.uz} />
          <span className="dict-pos">{index + 1} / {list.length}</span>
          <span className="dict-ctrl-gap" />
          <button type="button" className="dict-nav dict-big" onClick={() => go(-1)} aria-label="Oldingi so'z"><Ic name="back" size={20} /></button>
          <button type="button" className="dict-nav dict-big dict-next" onClick={() => go(1)} aria-label="Keyingi so'z"><Ic name="arrow" size={20} /></button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
