// Garderob: haqiqiy natija bilan ochiladigan liboslar. Tanlangan libos ilovaning hamma joyida ko'rinadi.
import { useState } from 'react';
import { Ic } from '../components/Icons';
import { outfitProgress } from '../engine/mascot-progress';
import { mascot, Mascot3D, OUTFITS, unlocked, useDress, wear, type OutfitId } from '../mascot3d';
import { useStore } from '../state/store';

export function Wardrobe() {
  const { state } = useStore();
  const worn = useDress();
  const [look, setLook] = useState<OutfitId | null>(worn);
  const [turn, setTurn] = useState(0);
  const progress = outfitProgress(state);
  const item = OUTFITS.find((o) => o.id === look);
  const open = !item || unlocked(item, progress);
  const pick = (id: OutfitId | null) => { setLook(id); setTurn((n) => n + 1); };
  const put = () => { wear(look); mascot.emit('dressed'); };

  return (
    <div className="page wardrobe ui-stagger">
      <h1 className="page-title">Vivi garderobi</h1>
      <section className="wd-stage">
        <Mascot3D emotion={open ? 'confident' : 'curious'} size={264} dress={look} turn={turn} interactive />
        <div className="wd-info">
          <b>{item?.name ?? 'O‘z ko‘rinishi'}</b>
          {item && !open && (
            <>
              <small>{item.how}: {Math.min(item.goal, item.value(progress))} / {item.goal}</small>
              <span className="bar"><i style={{ transform: `scaleX(${Math.min(1, item.value(progress) / item.goal)})` }} /></span>
            </>
          )}
          {open && (look === worn ? <small>Hozir kiyilgan</small> : <button type="button" className="btn btn-primary" onClick={put}>Kiyish</button>)}
        </div>
      </section>
      <ul className="wd-list">
        <li><button type="button" className={look === null ? 'on' : ''} aria-pressed={look === null} onClick={() => pick(null)}><Mascot3D emotion="idle" size={82} dress={null} frame="bust" live={false} /><span>O‘z ko‘rinishi</span></button></li>
        {OUTFITS.map((o) => {
          const ok = unlocked(o, progress);
          return (
            <li key={o.id}>
              <button type="button" className={`${look === o.id ? 'on' : ''} ${ok ? '' : 'shut'}`} aria-pressed={look === o.id} onClick={() => pick(o.id)}>
                <span className="wd-ico"><Ic name={ok ? (worn === o.id ? 'check' : 'hanger') : 'lock'} size={26} /></span>
                <span>{o.name}<small>{ok ? 'Ochilgan' : o.how}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
