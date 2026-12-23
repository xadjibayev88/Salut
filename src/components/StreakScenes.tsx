// Seriyani saqlash: soyabon xabari, uzilgan seriyani qaytarish, «Olov klubi» va ularni navbat bilan ko'rsatadigan kuzatuvchi.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  buyFreeze, canEarnBack, canRepairStreak, CLUB_TIERS, clubTier, EARN_BACK_LESSONS, FREEZE_COST, freezeSlots, joinClub, lessonsToday, pendingClub, repairStreak, STREAK_REPAIR_COST,
} from '../engine/game';
import { pendingInvite, clearInvite, loadFriends } from '../engine/friends';
import { haptic } from '../engine/haptic';
import { useAccount } from '../state/account';
import { useStore } from '../state/store';
import { cbSound } from './Celebrate';
import { Item3D } from './Item3D';
import { Mascot3D } from '../mascot3d';
import { RewardScene } from './RewardScene';
import { StreakSheet } from './StreakSheet';
import { CoinIcon } from './TopBarIcons';

/** Uzilgan seriya: ikki yo'l — bugun ikkita mashq (bepul) yoki tanga bilan darhol. */
export function StreakRepair({ onStudy }: { onStudy?: () => void }) {
  const { state, update } = useStore();
  const { premium } = useAccount();
  if (!canRepairStreak(state) || !state.lostStreak) return null;
  const earn = canEarnBack(state);
  const done = Math.min(EARN_BACK_LESSONS, lessonsToday(state));
  const repair = () => {
    const r = repairStreak(state, premium);
    if (!r) return;
    haptic('success');
    cbSound('fanfare', 0.6);
    update(() => r);
  };
  const instant = (
    <button type="button" className={`btn ${earn ? 'btn-ghost' : 'btn-primary'}`} disabled={!premium && state.gems < STREAK_REPAIR_COST} onClick={repair}>
      {premium ? 'Darhol tiklash' : <><span>Tiklash</span> <CoinIcon /> <span>{STREAK_REPAIR_COST}</span></>}
    </button>
  );
  return (
    <section className="ui-card sb">
      <div className="sb-top">
        <Item3D name="flame-off" size={48} />
        <div>
          <b>{`${state.lostStreak.value} kunlik seriya uzildi`}</b>
          <small>{earn ? `Bugun ${EARN_BACK_LESSONS} ta dars yoki mashq qilsangiz, u bepul qaytadi.` : 'Ikki kun ichida tiklash mumkin.'}</small>
        </div>
      </div>
      {earn && (
        <div className="sb-steps" role="img" aria-label={`${done} / ${EARN_BACK_LESSONS}`}>
          {Array.from({ length: EARN_BACK_LESSONS }, (_, i) => <i key={i} className={i < done ? 'on' : ''} />)}
          <span>{`${done} / ${EARN_BACK_LESSONS}`}</span>
        </div>
      )}
      <div className={earn && onStudy ? 'fr-duo' : 'sb-one'}>
        {instant}
        {earn && onStudy && <button type="button" className="btn btn-primary" onClick={onStudy}>Darsga</button>}
      </div>
    </section>
  );
}

/** «Olov klubi»: 7 kunlik seriyadan keyin ochiladi. Bosqichlar eng uzun seriya bo'yicha. */
export function ClubCard() {
  const { state } = useStore();
  const tier = clubTier(state);
  const next = CLUB_TIERS[tier];
  return (
    <section className="ui-card cl">
      <div className="ui-row-between"><b>Olov klubi</b>{tier > 0 && <span className="cl-pill">A'zosiz</span>}</div>
      <ol className="cl-steps">
        {CLUB_TIERS.map((d, i) => (
          <li key={d} className={i < tier ? 'on' : i === tier ? 'next' : ''}><span><Item3D name={i < tier ? 'flame' : 'flame-off'} size={34} /></span><b>{d}</b><small>kun</small></li>
        ))}
      </ol>
      <p>{!tier ? `${CLUB_TIERS[0]} kun ketma-ket o'qisangiz, uchinchi soyabon o'rni va avataringizga oltin halqa ochiladi.`
        : next ? `Uchinchi soyabon o'rni va oltin halqa sizniki. ${next} kunlik bosqichda soyabonlaringiz yana to'ldiriladi.`
          : 'Hamma bosqichdan o\'tdingiz. Uchinchi soyabon o\'rni va oltin halqa doim sizniki.'}</p>
    </section>
  );
}

function FreezeNotice({ onClose }: { onClose: () => void }) {
  const { state, update } = useStore();
  const { days, streak } = state.freezeUsed ?? { days: 1, streak: state.streak };
  const slots = freezeSlots(state);
  const refill = buyFreeze(state);
  useEffect(() => { haptic('success'); cbSound('chime', 0.5); }, []);
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet fz" role="dialog" aria-modal="true" aria-label="Soyabon seriyangizni saqladi" onClick={(e) => e.stopPropagation()}>
        <div className="fz-hero"><Mascot3D size={150} emotion="happy" /><Item3D name="umbrella" size={92} /></div>
        <h3>{`${streak} kunlik seriyangiz joyida`}</h3>
        <p>{days === 1 ? "Kecha dars bo'lmadi, soyabon o'sha kunni yopib turdi." : `${days} kun dars bo'lmadi, soyabonlar o'sha kunlarni yopib turdi.`}</p>
        <div className="fz-slots" role="img" aria-label={`${state.streakFreezes} / ${slots}`}>
          {Array.from({ length: slots }, (_, i) => <span key={i} className={i < state.streakFreezes ? 'on' : ''}><Item3D name="umbrella" size={34} /></span>)}
          <small>{state.streakFreezes ? `${state.streakFreezes} ta soyabon qoldi` : 'Soyabon qolmadi'}</small>
        </div>
        {refill && (
          <button type="button" className="btn btn-ghost btn-lg" onClick={() => { haptic('success'); update((s) => buyFreeze(s) ?? s); }}>
            <span>Soyabonni to'ldirish</span> <CoinIcon /> <span>{FREEZE_COST}</span>
          </button>
        )}
        <button type="button" className="btn btn-primary btn-lg" onClick={onClose}>Davom etish</button>
      </div>
    </div>,
    document.body,
  );
}

const BUSY = '.modal-back, .rw, .cb, .in, .zy-card, .find, .pk, .lock-screen, .auth-full, .box-full';

/** Seriya voqealari bittadan, boshqa oyna yo'q paytda ko'rsatiladi: soyabon → qaytish sovg'asi → klub → do'st taklifi. */
export function StreakWatcher({ hold, onStudy }: { hold: boolean; onStudy: () => void }) {
  const { state, update } = useStore();
  const { me } = useAccount();
  const [invite, setInvite] = useState(() => pendingInvite());
  const [free, setFree] = useState(false);
  const club = pendingClub(state);
  const uid = me.user?.id;
  useEffect(() => { if (uid) void loadFriends(); }, [uid]);
  const what = state.freezeUsed ? 'freeze' : state.comeback ? 'comeback' : club !== null ? 'club' : invite ? 'friends' : null;
  useEffect(() => {
    if (hold || !what || free) return;
    const id = window.setInterval(() => { if (!document.querySelector(BUSY)) setFree(true); }, 900);
    return () => window.clearInterval(id);
  }, [hold, what, free]);
  const done = useCallback((fn: (s: typeof state) => typeof state) => {
    setFree(false);
    update(fn);
  }, [update]);
  const closeComeback = useCallback(() => done((s) => ({ ...s, comeback: undefined })), [done]);
  const closeClub = useCallback(() => done((s) => joinClub(s)), [done]);
  const back = state.comeback;
  const slots = freezeSlots(state);
  const [scene, setScene] = useState<Parameters<typeof RewardScene>[0]['scene'] | null>(null);
  useEffect(() => {
    if (!free || hold) return setScene(null);
    if (what === 'comeback' && back) setScene({ kind: 'comeback', ...back });
    else if (what === 'club' && club) setScene({ kind: 'club', days: club, slots });
    else setScene(null);
  }, [free, hold, what]); // eslint-disable-line react-hooks/exhaustive-deps
  if (hold || !free || !what) return null;
  if (what === 'freeze') return <FreezeNotice onClose={() => done((s) => ({ ...s, freezeUsed: undefined }))} />;
  if (what === 'friends') return <StreakSheet start="friends" onStudy={onStudy} onClose={() => { setFree(false); setInvite(null); if (pendingInvite() === 'open') clearInvite(); }} />;
  return scene && <RewardScene scene={scene} onClose={what === 'club' ? closeClub : closeComeback} />;
}
