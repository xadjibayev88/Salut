// Seriya oynasidagi «Do'stlar» bo'limi: birgalikdagi seriya, soyabon sovg'asi, chaqiruv va taklif. Hammasi haqiqiy yozuvlardan (server/friends.ts).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { acceptGift, canEarnBack, clubTierOf, FREEZE_COST, freezeSlots } from '../engine/game';
import { clearInvite, cleanCode, friendAct, inviteLink, loadFriends, peekFriend, pendingInvite, useFriends, type Friend } from '../engine/friends';
import { haptic } from '../engine/haptic';
import { copyText, shareText } from '../engine/share';
import { translateText } from '../i18n';
import { useStore } from '../state/store';
import { AuthScreen } from '../screens/Auth';
import { Avatar } from './Avatar';
import { cbSound } from './Celebrate';
import { CountUp } from './CountUp';
import { Ic } from './Icons';
import { Item3D } from './Item3D';
import { Mascot3D } from '../mascot3d';
import { CoinIcon } from './TopBarIcons';

/** Ro'yxatdagi avatar: emoji ham, rasm ham bir xil doirada turadi. */
const Face = ({ value, size, best = 0 }: { value?: string | null; size: number; best?: number }) => (
  <span className="fr-face" style={{ width: size, height: size }}><Avatar value={value} size={size} club={clubTierOf(best)} /></span>
);
const nameOf = (n: string) => n || "Do'stingiz";

function Invite({ onNote }: { onNote: (t: string) => void }) {
  const { data } = useFriends();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const share = () => {
    haptic('light');
    void shareText(translateText('Til o‘rganyapman. Keling, birga o‘qiymiz: ikkalamiz ham har kuni dars qilsak, umumiy seriyamiz o‘sadi.') ?? 'Til o‘rganyapman. Keling, birga o‘qiymiz: ikkalamiz ham har kuni dars qilsak, umumiy seriyamiz o‘sadi.', inviteLink(data)).then((r) => { if (r === 'copied') onNote('Havola nusxalandi'); });
  };
  const copy = async () => {
    const ok = await copyText(inviteLink(data));
    haptic(ok ? 'success' : 'light');
    onNote(ok ? 'Havola nusxalandi' : 'Nusxalab bo‘lmadi. Kodni o‘zingiz yozib yuboring.');
  };
  const add = async () => {
    setBusy(true);
    const r = await friendAct('add', { code });
    setBusy(false);
    if (!r.ok) return onNote(r.message);
    haptic('success');
    cbSound('chime', 0.5);
    setCode('');
    onNote(`${nameOf(r.name ?? '')} bilan do'st bo'ldingiz`);
  };
  return (
    <section className="ui-card fr-invite">
      <div className="ui-row-between">
        <span className="fr-code"><small>Sizning kodingiz</small><b data-no-i18n>{`${data.code.slice(0, 4)} ${data.code.slice(4)}`}</b></span>
        <button type="button" className="btn btn-ghost small" onClick={() => void copy()}>Nusxalash</button>
      </div>
      <button type="button" className="btn btn-primary btn-lg" onClick={share}><Ic name="share" size={20} /> Do'stni taklif qilish</button>
      <form onSubmit={(e) => { e.preventDefault(); if (code.length === 8 && !busy) void add(); }}>
        <input value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="Do'stingiz kodi" aria-label="Do'stingiz kodi" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={9} />
        <button type="submit" className="btn btn-ghost" disabled={code.length !== 8 || busy}>Qo'shish</button>
      </form>
    </section>
  );
}

function Row({ f, open, onOpen, onNote }: { f: Friend; open: boolean; onOpen: () => void; onNote: (t: string) => void }) {
  const { state, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [open]);
  const run = async (kind: 'gift' | 'call' | 'remove') => {
    setBusy(true);
    const r = await friendAct(kind, { id: f.id });
    setBusy(false);
    if (!r.ok) return onNote(r.message);
    haptic('success');
    if (kind === 'gift') {
      cbSound('chime', 0.5);
      update((s) => ({ ...s, gems: Math.max(0, s.gems - (r.cost ?? FREEZE_COST)) }));
      onNote(`Soyabon ${nameOf(f.name)}ga yuborildi`);
    } else onNote(kind === 'call' ? `${nameOf(f.name)} chaqirildi` : `${nameOf(f.name)} ro'yxatdan olindi`);
  };
  const poor = state.gems < FREEZE_COST;
  return (
    <li className={`fr-row ${open ? 'open' : ''}`}>
      <button type="button" className="fr-main" aria-expanded={open} onClick={onOpen}>
        <Face value={f.avatar} size={46} best={f.best} />
        <span className="fr-t">
          <b data-no-i18n={f.name ? true : undefined}>{nameOf(f.name)}</b>
          <small className={f.today ? 'done' : ''}>{f.today ? 'Bugun dars qildi' : f.needsHelp ? 'Soyaboni tugagan, bugun hali dars qilmadi' : 'Bugun hali dars qilmadi'}</small>
        </span>
        <span className="fr-n" aria-label={`Birga ${f.together} kun`}><Item3D name={f.together > 0 ? 'flame' : 'flame-off'} size={26} /><b>{f.together}</b></span>
      </button>
      {open && (
        <div className="fr-acts">
          <p>{f.streak > 0 ? `Shaxsiy seriyasi: ${f.streak} kun. Eng uzuni: ${f.best} kun.` : `Hozir seriyasi yo'q. Eng uzuni: ${f.best} kun.`}</p>
          {!f.today && <button type="button" className="btn btn-ghost" disabled={busy || f.called} onClick={() => void run('call')}><Ic name="bell" size={18} /> {f.called ? 'Bugun chaqirilgan' : 'Darsga chaqirish'}</button>}
          <button type="button" className="btn btn-ghost" disabled={busy || f.gifted || poor} onClick={() => void run('gift')}>
            <Item3D name="umbrella" size={24} /> {f.gifted ? 'Soyabon yuborilgan' : poor ? 'Soyabon uchun tanga yetmaydi' : <><span>Soyabon yuborish</span> <CoinIcon /> <span>{FREEZE_COST}</span></>}
          </button>
          <button type="button" className="btn btn-text small" disabled={busy} onClick={() => (sure ? void run('remove') : setSure(true))}>{sure ? "Ha, ro'yxatdan olish" : "Ro'yxatdan olish"}</button>
        </div>
      )}
    </li>
  );
}

/** Havola orqali kelgan taklif: kim chaqirgani ko'rsatiladi, qo'shilishni foydalanuvchi o'zi tasdiqlaydi. */
function Incoming({ onNote }: { onNote: (t: string) => void }) {
  const [code] = useState(() => { const c = pendingInvite(); return c && c !== 'open' ? c : null; });
  const [who, setWho] = useState<{ name: string; avatar: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!code) return clearInvite();
    let on = true;
    void peekFriend(code).then((r) => {
      if (!on || r.status === 0 || r.status === 401) return; // keyingi safar yana so'raladi
      if (r.ok && !r.body.already) setWho({ name: r.body.name ?? '', avatar: r.body.avatar ?? '' });
      else {
        clearInvite();
        if (!r.ok) onNote(r.body.message ?? 'Taklif topilmadi');
      }
    });
    return () => { on = false; };
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!code || !who) return null;
  const close = () => { clearInvite(); setWho(null); };
  return (
    <section className="ui-card fr-in">
      <Face value={who.avatar} size={52} />
      <div><b>{`${nameOf(who.name)} sizni do'stlikka chaqiryapti`}</b><small>Qabul qilsangiz, birgalikdagi seriyangiz shu kundan boshlanadi.</small></div>
      <div className="fr-duo">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={close}>Keyinroq</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => {
          setBusy(true);
          const r = await friendAct('add', { code });
          setBusy(false);
          if (!r.ok) onNote(r.message);
          else { haptic('success'); cbSound('fanfare', 0.5); onNote(`${nameOf(who.name)} bilan do'st bo'ldingiz`); }
          close();
        }}>Qabul qilish</button>
      </div>
    </section>
  );
}

export function FriendsPanel({ onStudy }: { onStudy: () => void }) {
  const { state, update } = useStore();
  const { status, data } = useFriends();
  const [auth, setAuth] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => void loadFriends(), []);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(''), 3600);
    return () => clearTimeout(t);
  }, [note]);

  if (status === 'guest')
    return (
      <section className="ui-card fr-empty">
        <Mascot3D size={130} emotion="greeting" />
        <b>Do'stlar bilan birga o'qing</b>
        <p>Umumiy seriya hisobingizda saqlanadi, shuning uchun avval kirish kerak.</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => setAuth(true)}>Kirish yoki ro'yxatdan o'tish</button>
        {auth && createPortal(<AuthScreen initial="register" onDone={() => { setAuth(false); void loadFriends(); }} onSkip={() => setAuth(false)} />, document.body)}
      </section>
    );
  if (status === 'offline')
    return (
      <section className="ui-card fr-empty">
        <Mascot3D size={120} emotion="thinking" />
        <b>Internet yo'q</b>
        <p>Do'stlar ro'yxati internet bilan ochiladi. Shaxsiy seriyangiz joyida.</p>
        <button type="button" className="btn btn-primary" onClick={() => void loadFriends()}>Qayta urinish</button>
      </section>
    );
  if (!data) return <div className="fr-wait" role="status" aria-label="Yuklanmoqda"><i /><i /><i /></div>;

  const best = data.friends[0];
  const full = state.streakFreezes >= freezeSlots(state) && !canEarnBack(state);
  const claim = async (id: number) => {
    setBusy(true);
    const r = await friendAct('claim', { id });
    setBusy(false);
    if (!r.ok) return setNote(r.message);
    haptic('success');
    cbSound('chime', 0.6);
    const { saved } = acceptGift(state);
    update((s) => acceptGift(s).state);
    setNote(saved ? `Soyabon ${saved} kunlik seriyangizni qaytardi` : "Soyabon zaxiraga qo'shildi");
  };
  return (
    <div className="fr">
      {best ? (
        <div className={`fr-hero ${best.together > 0 ? 'lit' : ''}`}>
          <Face value={state.avatar} size={64} best={state.longestStreak} />
          <div className="fr-mid"><Item3D name={best.together > 0 ? 'flame' : 'flame-off'} size={58} /><strong><CountUp value={best.together} from={0} /></strong><small>kun birga</small></div>
          <Face value={best.avatar} size={64} best={best.best} />
          <p>{best.together > 0 ? `${nameOf(best.name)} bilan eng uzun umumiy seriyangiz.` : `${nameOf(best.name)} bilan ikkalangiz ham dars qilgan kundan umumiy seriya boshlanadi.`}</p>
        </div>
      ) : (
        <div className="fr-hero none">
          <div><b>Birga o'qish osonroq</b><p>Do'stingiz bilan ikkalangiz ham dars qilgan har kun umumiy seriyaga qo'shiladi.</p></div>
          <Mascot3D size={118} emotion="greeting" />
        </div>
      )}
      <p className={`fr-note ${note ? 'on' : ''}`} role="status">{note}</p>
      <Incoming onNote={setNote} />
      {data.gifts.map((g) => (
        <section key={`g${g.id}`} className="ui-card fr-in">
          <Item3D name="umbrella" size={52} />
          <div><b>{`${nameOf(g.name)} sizga soyabon yubordi`}</b><small>{full ? "Hozir soyabonlaringiz to'la. Bittasi ishlatilgach olasiz." : 'Bir kun dars qilolmasangiz, seriyangizni saqlaydi.'}</small></div>
          <button type="button" className="btn btn-primary" disabled={busy || full} onClick={() => void claim(g.id)}>Olish</button>
        </section>
      ))}
      {data.calls.map((c) => (
        <section key={`c${c.id}`} className="ui-card fr-in">
          <Item3D name="book" size={52} />
          <div><b>{`${nameOf(c.name)} sizni bugungi darsga chaqiryapti`}</b><small>Bitta dars yoki mashq yetadi.</small></div>
          <button type="button" className="btn btn-primary" onClick={onStudy}>Boshlash</button>
        </section>
      ))}
      {data.friends.length > 0 && (
        <ul className="ui-card fr-list">
          {data.friends.map((f) => <Row key={f.id} f={f} open={open === f.id} onOpen={() => setOpen((v) => (v === f.id ? null : f.id))} onNote={setNote} />)}
        </ul>
      )}
      <Invite onNote={setNote} />
      <p className="fr-safe">
        Do'stlaringiz faqat ismingiz, avataringiz va seriyangizni ko'radi.{' '}
        <button type="button" onClick={async () => { const r = await friendAct('code'); setNote(r.ok ? 'Kod yangilandi. Eski havola endi ishlamaydi.' : r.message); }}>Kodni yangilash</button>
      </p>
    </div>
  );
}
