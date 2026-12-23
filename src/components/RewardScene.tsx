// Maxsus mukofot sahnalari: mukammal dars, yangi Vivi darajasi, kunlik seriya olovi, yutuq oynasi.
// Bitta tungi sahna, to'rt xil markaz. Harakat: 350–600 ms, eksponensial tugash (MOTION.md). Uslub: design/reward.css.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Confetti } from './Confetti';
import { CountUp } from './CountUp';
import { GiftOpen } from './GiftBox';
import { Item3D } from './Item3D';
import { CoinIcon } from './TopBarIcons';
import { AchIcon } from './Badges';
import { Ic } from './Icons';
import { cbSound } from './Celebrate';
import { mascot, Mascot3D, type OutfitId } from '../mascot3d';
import type { Outfit } from '../mascot3d/outfits';
import { poster } from '../mascot3d/posters';
import { shareStreak } from '../engine/streak-card';
import { translateText } from '../i18n';
import { haptic } from '../engine/haptic';

export type RewardSceneProps =
  | { kind: 'perfect'; xp: number; gems: number; accuracy: number }
  | { kind: 'level'; level: number }
  | { kind: 'streak'; days: number; week?: ReactNode }
  | { kind: 'back'; days: number }
  | { kind: 'club'; days: number; slots: number }
  | { kind: 'comeback'; days: number; gems: number; freeze: boolean }
  | { kind: 'award'; id: string; title: string; desc: string }
  | { kind: 'outfit'; outfits: Outfit[] };

/** Seriya bosqichlari: shu kunlarda alohida sahna va ulashish rasmi chiqadi. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365, 500, 1000];

/** Olov: tashqi va ichki til alohida, sekin tebranadi. */
function Flame() {
  return (
    <svg className="rw-flame" viewBox="0 0 120 150" aria-hidden="true">
      <path className="out" d="M62 4C70 34 104 48 108 92C110 124 88 146 60 146S10 124 12 94C14 74 26 66 30 48C40 56 44 64 44 74C58 58 64 34 62 4Z" fill="var(--gold-fill)" />
      <path className="in" d="M62 66C66 84 84 92 84 114C84 130 74 140 60 140S36 130 36 114C36 104 42 98 46 90C50 94 52 98 52 104C58 94 62 82 62 66Z" fill="var(--night-3)" />
    </svg>
  );
}

export function RewardScene({ scene, onClose, onWear }: { scene: RewardSceneProps; onClose: () => void; onWear?: (id: OutfitId) => void }) {
  useEffect(() => {
    haptic('success');
    mascot.emit(scene.kind === 'level' ? 'levelUp' : scene.kind === 'perfect' ? 'perfect' : 'achievement', { quiet: true });
    cbSound(['level', 'back', 'club'].includes(scene.kind) ? 'fanfare' : 'chime', 0.6);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => e.key === 'Enter' && onClose();
    window.addEventListener('keydown', k);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', k);
    };
  }, [scene, onClose]);

  const big = scene.kind === 'streak' && STREAK_MILESTONES.includes(scene.days);
  const [sharing, setSharing] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (scene.kind !== 'comeback') return;
    const t = window.setTimeout(() => setOpen(true), 620);
    return () => clearTimeout(t);
  }, [scene.kind]);
  const share = async () => {
    if (scene.kind !== 'streak') return;
    setSharing(true);
    await shareStreak(scene.days, translateText('kun ketma-ket fransuz tili') ?? 'kun ketma-ket fransuz tili', poster('proud')).catch(() => undefined);
    setSharing(false);
  };
  const title =
    scene.kind === 'perfect' ? 'Mukammal dars!' : scene.kind === 'level' ? `${scene.level}-daraja!` : scene.kind === 'streak' ? (big ? `${scene.days} kun ketma-ket!` : 'Kunlik seriya') : scene.kind === 'outfit' ? scene.outfits[0].name
      : scene.kind === 'back' ? 'Seriyangiz qaytdi!' : scene.kind === 'club' ? (scene.days === 7 ? 'Olov klubiga xush kelibsiz!' : `Olov klubi: ${scene.days} kun`) : scene.kind === 'comeback' ? 'Qaytganingizdan xursandmiz!' : scene.title;
  const sub =
    scene.kind === 'perfect' ? "Barcha javoblar birinchi urinishda to'g'ri."
      : scene.kind === 'level' ? "Vivi siz bilan birga o'sdi. Keyingi bosqich ochildi."
        : scene.kind === 'outfit' ? "Yangi libos ochildi. Uni profildagi garderobda istalgan payt almashtirasiz."
        : scene.kind === 'back' ? "Uni bugungi mashqlaringiz bilan o'zingiz qaytardingiz."
        : scene.kind === 'club' ? (scene.days === 7 ? "7 kun ketma-ket o'qidingiz. Uchinchi soyabon o'rni va avataringizga oltin halqa ochildi." : "Yangi bosqichga yetdingiz. Soyabonlaringiz to'ldirildi.")
        : scene.kind === 'comeback' ? "Birinchi darsni qildingiz. Bu sovg'a yangi boshlanish uchun."
        : big ? "Bu bosqichga har kungi mehnat bilan yetdingiz. Do'stlaringizga ham ko'rsating!"
        : scene.kind === 'streak' ? (scene.days === 1 ? 'Olov yondi. Ertaga ham qaytib keling.' : "Olov o'chmasin — ertaga ham davom etamiz.")
          : scene.desc;

  return createPortal(
    <div className={`rw rw-${scene.kind}`} role="dialog" aria-modal="true" aria-label={title}>
      {(scene.kind === 'perfect' || scene.kind === 'level' || scene.kind === 'outfit' || scene.kind === 'back' || scene.kind === 'club' || big) && <Confetti count={80} />}
      <div className="rw-in">
        <div className="rw-hero">
          {scene.kind === 'perfect' && (
            <>
              <svg className="rw-ring" viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="100" className="bg" /><circle cx="110" cy="110" r="100" className="fg" pathLength={100} /></svg>
              <Mascot3D emotion="victory" size={190} />
            </>
          )}
          {scene.kind === 'level' && (
            <>
              <span className="rw-jamo" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>
              <Mascot3D emotion="levelUp" size={210} />
            </>
          )}
          {scene.kind === 'streak' && (
            <>
              <span className="rw-flameback"><Flame /></span>
              <Mascot3D emotion="excited" size={big ? 220 : 190} />
              <b className="rw-days"><CountUp value={scene.days} from={Math.max(0, scene.days - 1)} /></b>
            </>
          )}
          {scene.kind === 'back' && (
            <>
              <span className="rw-flameback"><Flame /></span>
              <Mascot3D emotion="victory" size={210} />
              <b className="rw-days"><CountUp value={scene.days} from={0} /></b>
            </>
          )}
          {scene.kind === 'club' && (
            <>
              <span className="rw-emblem"><Item3D name="flame" size={118} /><b>{scene.days}</b></span>
              <span className="rw-side"><Mascot3D emotion="excited" size={130} /></span>
            </>
          )}
          {scene.kind === 'comeback' && (
            <>
              <span className="rw-gift"><GiftOpen open={open} /></span>
              <span className="rw-side"><Mascot3D emotion="greeting" size={120} /></span>
            </>
          )}
          {scene.kind === 'outfit' && <Mascot3D emotion="confident" dress={scene.outfits[0].id} size={240} />}
          {scene.kind === 'award' && (
            <>
              <span className="rw-medal"><i><AchIcon id={scene.id} size={64} /></i></span>
              <span className="rw-side"><Mascot3D emotion="excited" size={130} /></span>
            </>
          )}
        </div>
        {scene.kind === 'award' && <small className="rw-kicker">Yangi yutuq</small>}
        {scene.kind === 'outfit' && <small className="rw-kicker">Yangi libos</small>}
        {scene.kind === 'club' && <small className="rw-kicker">Olov klubi</small>}
        {scene.kind === 'level' && <small className="rw-kicker">Yangi daraja</small>}
        <h2>{title}</h2>
        <p>{sub}</p>
        {scene.kind === 'perfect' && (
          <div className="rw-stats">
            <span className="gold"><Ic name="star" size={18} /> <b>+<CountUp value={scene.xp} from={0} /></b><small>XP</small></span>
            <span className="gold"><CoinIcon /> <b>+<CountUp value={scene.gems} from={0} /></b><small>tanga</small></span>
            <span><Ic name="target" size={18} /> <b>{scene.accuracy}%</b><small>Aniqlik</small></span>
          </div>
        )}
        {scene.kind === 'club' && (
          <div className="rw-stats two">
            <span className="gold"><Item3D name="umbrella" size={34} /> <b>{`${scene.slots} / ${scene.slots}`}</b><small>soyabon</small></span>
            <span className="gold"><Item3D name="medal" size={34} /> <b>{scene.days}</b><small>kunlik bosqich</small></span>
          </div>
        )}
        {scene.kind === 'comeback' && (
          <div className={`rw-stats ${scene.freeze ? 'two' : 'one'}`}>
            <span className="gold"><CoinIcon /> <b>+<CountUp value={scene.gems} from={0} /></b><small>tanga</small></span>
            {scene.freeze && <span className="gold"><Item3D name="umbrella" size={34} /> <b>+1</b><small>soyabon</small></span>}
          </div>
        )}
        {scene.kind === 'streak' && scene.week}
        {big && <button type="button" className="btn btn-ghost btn-lg" disabled={sharing} onClick={() => void share()}><Ic name="share" size={20} /> Rasmni ulashish</button>}
        {scene.kind === 'outfit' && <button type="button" className="btn btn-ghost btn-lg" onClick={() => { onWear?.(scene.outfits[0].id); onClose(); }}>Hozir kiydirish</button>}
        <button type="button" className="btn btn-primary btn-lg" onClick={onClose}>Davom etish</button>
      </div>
    </div>,
    document.body,
  );
}
