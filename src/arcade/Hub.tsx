// O'yinlar kartalari va tanlangan o'yinni ochish. Kartadagi rekord — faqat haqiqiy natija.
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Ic, type IconName } from '../components/Icons';
import { recordOf, type GameId } from './core';
import { useHost } from './host';

const VIEW = {
  lanes: lazy(() => import('./Lanes').then((m) => ({ default: m.Lanes }))),
  wheel: lazy(() => import('./Wheel').then((m) => ({ default: m.Wheel }))),
  cloud: lazy(() => import('./Cloud').then((m) => ({ default: m.Cloud }))),
  rain: lazy(() => import('./Rain').then((m) => ({ default: m.Rain }))),
  spar: lazy(() => import('./Spar').then((m) => ({ default: m.Spar }))),
};
export interface Tile { id: string; name: string; sub: string; chips: { icon: IconName; text: string }[]; onOpen: () => void; big?: boolean }
const MINE: { id: GameId; name: string; sub: string; chips: { icon: IconName; text: string }[]; unit?: string }[] = [
  { id: 'lanes', name: "Yo'lak poygasi", sub: "Yuguring va to'g'ri tarjima yozilgan darvozani tanlang.", chips: [{ icon: 'heart', text: '3 ta jon' }, { icon: 'mute', text: 'Mikrofonsiz' }] },
  { id: 'rain', name: "So'z yomg'iri", sub: "Xabar yerga tushguncha so'zni ovoz chiqarib ayting.", chips: [{ icon: 'heart', text: '3 ta jon' }, { icon: 'mic', text: 'Ovoz' }] },
  { id: 'wheel', name: 'Mavzu charxi', sub: 'Tasodifiy mavzuda 30 yoki 60 soniya gapiring.', chips: [{ icon: 'clock', text: '30–60 soniya' }, { icon: 'mic', text: 'Ovoz' }] },
  { id: 'cloud', name: 'Uyqu buluti', sub: "Jim qolmang: uyqu buluti Vivi'ga yaqinlashyapti.", chips: [{ icon: 'clock', text: '60 soniya' }, { icon: 'mic', text: 'Ovoz' }], unit: 'soniya' },
  { id: 'spar', name: 'Bahs ringi', sub: "Vivi bilan bahslashing: har yangi so'z — zarba.", chips: [{ icon: 'chat', text: '6 raund' }, { icon: 'sparkle', text: 'AI' }] },
];

export function Card({ id, name, sub, chips, best, wide, onOpen }: { id: string; name: string; sub: string; chips: { icon: IconName; text: string }[]; best?: string; wide?: boolean; onOpen: () => void }) {
  return (
    <button type="button" className={`ar-card c-${id} ${wide ? 'wide' : ''}`} onClick={onOpen}>
      <span className="ar-card-t"><b>{name}</b><small>{sub}</small></span>
      <img src={`./arcade/${id}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
      <span className="ar-card-b">
        {chips.map((c) => <span key={c.text}><Ic name={c.icon} size={15} />{c.text}</span>)}
        {best && <span className="rec"><Ic name="trophy" size={15} />{best}</span>}
        <i aria-hidden="true"><Ic name="play" size={22} /></i>
      </span>
    </button>
  );
}

export function Hub({ more = [], head }: { more?: Tile[]; head?: ReactNode }) {
  const host = useHost();
  const [open, setOpen] = useState<GameId | null>(null);
  const View = open && VIEW[open];
  return (
    <div className="ar-hub">
      {head}
      <div className="ar-grid ui-stagger">
        {MINE.map((g, i) => {
          const { best } = recordOf(host.state, g.id);
          return <Card key={g.id} {...g} wide={i === 0} best={best ? (g.unit ? `${best} ${g.unit}` : `Rekord ${best}`) : undefined} onOpen={() => { host.sfx('tap'); setOpen(g.id); }} />;
        })}
        {more.map((t) => <Card key={t.id} {...t} wide={t.big} onOpen={() => { host.sfx('tap'); t.onOpen(); }} />)}
      </div>
      {View && <Suspense fallback={null}><View onExit={() => setOpen(null)} /></Suspense>}
    </div>
  );
}
