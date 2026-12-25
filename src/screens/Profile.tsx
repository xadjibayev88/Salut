import { Item3D } from '../components/Item3D';
import { currentLang, dateLang, LANG_EVENT, LANGUAGES, type Lang } from '../i18n';
import { AchIcon } from '../components/Badges';
import { YearCard } from '../components/YearStory';
import { LeagueBadge } from '../components/LeagueBadge';
import { LevelMap } from '../components/LevelMap';
import { VideoShelf } from '../components/VideoShelf';
import { Ic } from '../components/Icons';
import { HoldButton } from '../components/Micro';
import { chooseLanguage } from '../i18n/choose';
import { ReviewForm } from '../components/SocialProof';
import { FingerIcon, PinSetupSheet } from '../components/PinLock';
import { bioAvailable, bioEnabled, bioLabel, disableBio, enableBio } from '../engine/biometric';
import { Folder } from '../components/Folder';
import { clearPin, hasPin, setPin, verifyPin } from '../engine/applock';
import { setThemePref } from '../engine/theme';
import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, clubTier, LEAGUES } from '../engine/game';
import { addDays, dayKey } from '../engine/time';
import { useStore } from '../state/store';
import { WeekStrip } from './Result';
import { AccountCard } from '../components/AccountCard';
import { Mascot } from '../components/Mascot';
import { Avatar, AvatarPicker } from '../components/Avatar';
import { useAccount } from '../state/account';
import { MotionSetting } from '../components/MotionSetting';
import { ReminderSetting } from '../components/ReminderSetting';
import { SettingRow, SoundSetting, Switch } from '../components/Setting';

export function Profile({ onManageAiConsent }: { onManageAiConsent: () => void }) {
  const { state, update, reset } = useStore();
  const [name, setName] = useState(state.name);
  const [picking, setPicking] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const { me, premium } = useAccount();
  const words = Object.keys(state.words).length;
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const c = new Date(state.createdAt);
  // Sana ilova tilida: o'zbekcha — qo'lda, boshqalar — brauzer Intl formati.
  const since = currentLang() === 'uz' ? `${c.getFullYear()}-yil ${MONTHS[c.getMonth()]}` : new Intl.DateTimeFormat(dateLang(), { year: 'numeric', month: 'long' }).format(c);
  const sinceLabel = currentLang() === 'uz' ? `${since}dan beri` : `${since} dan beri`;

  // So'nggi 14 kun XP grafigi
  const today = dayKey();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const max = Math.max(state.dailyGoal, ...days.map((d) => state.xpByDay[d] ?? 0));
  const weekXp = state.league.weeklyXp; // dushanbadan beri (turnir haftasi bilan bir xil)

  return (
    <div className="page ui-stagger">
      {/* Profil kartasi: avatar, ism, chiplar; pastida ixcham hisob qatori */}
      <section
        className={`pf-hero ${accOpen ? 'acc-open' : ''}`}
        onClick={(e) => {
          // Avatar, ism maydoni va tugmalar o'z ishini qiladi; kartaning qolgan joyi hisob qatorini ochadi/yopadi.
          if ((e.target as HTMLElement).closest('button, input, a, .acc-line')) return;
          setAccOpen((v) => !v);
        }}
      >
        <div className="pf-top">
          <button type="button" className="avatar-big pf-avatar" onClick={() => setPicking(true)} aria-label="Avatarni o'zgartirish">
            <Avatar value={state.avatar} size={76} club={clubTier(state)} />
            <span className="avatar-edit"><Ic name="pencil" size={14} /></span>
          </button>
          <div className="pf-id">
            <input className="name-input" value={name} placeholder="Ismingiz" onChange={(e) => setName(e.target.value)} onBlur={() => update((s) => ({ ...s, name: name.trim() }))} />
            <p className="muted">{sinceLabel}</p>
            <div className="pf-chips">
              {premium && <span className="pf-chip plus"><Ic name="crown" size={14} /> SUPER</span>}
              <span className="pf-chip"><LeagueBadge tier={state.league.tier} size={18} /> {`${LEAGUES[state.league.tier].name} liga`}</span>
              <span className="pf-chip"><Ic name="star" size={14} /> {`${state.xp} XP`}</span>
            </div>
          </div>
        </div>
        <div className="pf-acc" {...(accOpen ? {} : { inert: '' })}>
          <div className="pf-acc-inner">
            <AccountCard onManageAiConsent={onManageAiConsent} />
          </div>
        </div>
        <button type="button" className="pf-acc-toggle" aria-expanded={accOpen} aria-label="Hisob ma'lumotlari" onClick={() => setAccOpen((v) => !v)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </section>

      {picking && <AvatarPicker value={state.avatar} googlePhoto={me.user?.avatar} onPick={(v) => update((s) => ({ ...s, avatar: v }))} onClose={() => setPicking(false)} />}

      {me.admin && (
        <a className="btn btn-ghost admin-link" href="#/admin">
          Admin: to'lov cheklari
        </a>
      )}

      <YearCard />
      <h2 className="section-title">Statistika</h2>
      <div className="pf-stats">
        {[
          [<Item3D name={state.streak > 0 ? 'flame' : 'flame-off'} size={40} />, state.streak, 'Kunlik seriya', '#f59e0b'],
          [<Item3D name="star" size={40} />, state.xp, 'Jami XP', '#eab308'],
          [<Item3D name="book" size={40} />, words, "O'rganilgan so'z", '#6366f1'],
          [<Item3D name="medal" size={40} />, state.longestStreak, 'Eng uzun seriya', '#f97316'],
          [<Item3D name="check" size={40} />, state.perfectLessons, 'Xatosiz dars', '#ef4444'],
          [<LeagueBadge tier={state.league.tier} size={40} />, LEAGUES[state.league.tier].name, 'Turnir ligasi', '#22c55e'],
        ].map(([ico, val, label, c]) => (
          <div key={String(label)} className="pf-stat" style={{ ['--c' as string]: String(c) }}>
            <span className="pf-stat-ico">{ico}</span>
            <b>{val}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>

      <h2 className="section-title">Shu hafta</h2>
      <LevelMap onPractice={() => { location.hash = '#/practice'; }} />
      <section className="pf-week">
        <div className="pf-week-head">
          <span>
            <strong><b>{weekXp}</b> XP</strong>
            <small>bu hafta</small>
          </span>
          <span className="pf-goal"><Ic name="target" size={14} /> {`Kunlik maqsad: ${state.dailyGoal} XP`}</span>
        </div>
        <WeekStrip />
      <div className="xp-chart" aria-label="So'nggi 14 kunlik XP">
        <div className="xp-bars">
          {days.map((d) => {
            const v = state.xpByDay[d] ?? 0;
            return (
              <div key={d} className="xp-col" title={`${d}: ${v} XP`}>
                <div className={`xp-bar ${v >= state.dailyGoal ? 'goal' : ''}`} style={{ height: `${(v / max) * 100}%` }} />
              </div>
            );
          })}
          <div className="xp-goal" style={{ bottom: `${(state.dailyGoal / max) * 100}%` }}>
            <span>{`maqsad ${state.dailyGoal}`}</span>
          </div>
        </div>
        <div className="xp-labels">
          {days.map((d) => (
            <small key={d}>{Number(d.slice(8))}</small>
          ))}
        </div>
      </div>
      </section>

      <Folder
        className="ach-folder"
        icon={<Item3D name="trophy" size={42} />}
        title="Yutuqlar"
        summary={`${ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length} / ${ACHIEVEMENTS.length} ochilgan`}
      >
        {ACHIEVEMENTS.map((a) => {
          const p = Math.min(a.goal, a.progress(state));
          const done = !!state.achievements[a.id];
          return (
            <div key={a.id} className={`ach ${done ? 'done' : ''}`}>
              <div className="ach-icon"><AchIcon id={a.id} /></div>
              <div className="ach-body">
                <b>{a.title}</b>
                <small>{a.desc}</small>
                <div className="ach-bar">
                  <i style={{ width: `${(p / a.goal) * 100}%` }} />
                </div>
              </div>
              <span className="ach-count">
                {p}/{a.goal}
              </span>
            </div>
          );
        })}
      </Folder>

      <a className="wardrobe-link" href="#/wardrobe">
        <Mascot emotion="confident" size={84} />
        <span><b>Vivi garderobi</b><small>Yutuqlaringiz ochgan liboslarni kiydiring</small></span>
        <Ic name="arrow" size={20} />
      </a>

      <div className="set-folders">
        <Folder className="set-all" icon={<Ic name="gear" size={22} />} title="Sozlamalar" summary="Til, ko'rinish, eslatma va PIN">
          <div className="settings">
            <LanguageSetting />
            <ThemeSetting />
            <SoundSetting />
            <MotionSetting />
            <ReminderSetting />
            <PinSetting />
          </div>
        </Folder>
        <Folder className="set-all" icon={<Ic name="star" size={22} />} title="Fikringiz" summary="Ilovaga baho va izoh">
          <div className="rv-profile"><ReviewForm /></div>
        </Folder>
      </div>

      <VideoShelf title="Ilova haqida videolar" />
      <a className="btn btn-ghost btn-lg about-link" href="#/about">
        <Ic name="info" size={18} /> Biz haqimizda · ijtimoiy tarmoqlar · ulashish
      </a>
      <p className="legal-links">
        <a href="./privacy.html" target="_blank" rel="noreferrer">Maxfiylik siyosati</a> · <a href="./terms.html" target="_blank" rel="noreferrer">Foydalanish shartlari</a>
      </p>
      <div className="reset-zone">
        <HoldButton holdingLabel="O'chirilmoqda — qo'yib yubormang…" ms={1600} onDone={reset}>
          Progressni o'chirish — bosib turing
        </HoldButton>
        <small className="muted">Ball, seriya, so'zlar va yutuqlar qaytarib bo'lmaydigan tarzda o'chadi.</small>
      </div>
    </div>
  );
}

/** Ilova (interfeys) tili — 12 til. Tanlansa sahifa darhol shu tilga o'tadi. */
function LanguageSetting() {
  const [lang, setL] = useState<Lang>(() => currentLang());
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent<Lang>).detail);
    window.addEventListener(LANG_EVENT, on);
    return () => window.removeEventListener(LANG_EVENT, on);
  }, []);
  const cur = LANGUAGES.find((l) => l.id === lang) ?? LANGUAGES[0];
  return (
    <Folder className="setting-folder lang-folder" icon={<Ic name="globe" size={22} />} title="Ilova tili" summary={<span data-no-i18n>{cur.flag} {cur.name}</span>}>
      {LANGUAGES.map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={lang === l.id} className={`lang-chip ${lang === l.id ? 'on' : ''}`} onClick={() => void chooseLanguage(l.id)} data-no-i18n>
          <span className="lang-flag">{l.flag}</span>
          <b>{l.name}</b>
          {lang === l.id && <span className="lang-tick"><Ic name="check" size={16} /></span>}
        </button>
      ))}
    </Folder>
  );
}

function ThemeSetting() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme !== 'light');
  const [moved, setMoved] = useState(0);
  const toggle = () => {
    // Mavzu almashganda ranglar keskin emas, yumshoq o'tadi.
    const html = document.documentElement;
    html.classList.add('theme-anim');
    setThemePref(dark ? 'light' : 'dark');
    setDark(html.dataset.theme !== 'light');
    setMoved((n) => n + 1);
    window.setTimeout(() => html.classList.remove('theme-anim'), 700);
  };
  return (
    <SettingRow
      icon={<Ic name="palette" size={22} />}
      tone="gold"
      title="Ko'rinish"
      note={dark ? 'Tungi rejim' : 'Kunduzgi rejim'}
      control={<button type="button" className={`lgt ${dark ? 'is-dark' : 'is-light'}`} role="switch" aria-checked={dark} aria-label={dark ? 'Tungi rejim — kunduzgiga o‘tish' : 'Kunduzgi rejim — tungiga o‘tish'} onClick={toggle}>
        <span className="lgt-track" aria-hidden="true">
          <span key={moved} className="lgt-knob">
            <svg className="lgt-sun" viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="4.4" fill="currentColor" /><g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" /></g></svg>
            <svg className="lgt-moon" viewBox="0 0 24 24" width="14" height="14"><path d="M19.6 14.8A8 8 0 0 1 9.2 4.4a8 8 0 1 0 10.4 10.4z" fill="currentColor" /></svg>
          </span>
        </span>
      </button>}
    />
  );
}

const APP_NAME = 'Voilà';

/** Shaxsiy PIN: qo'yilsa, ilova ochilganda «OTP» uslubidagi qulf ekrani PIN so'raydi. */
function PinSetting() {
  const [on, setOn] = useState(hasPin);
  const [sheet, setSheet] = useState<null | 'set' | 'change' | 'off'>(null);
  const verifyCurrent = async (pin: string): Promise<true | string> => {
    const r = await verifyPin(pin);
    return r.ok ? true : r.waitMs ? `Juda ko'p urinish. ${Math.ceil(r.waitMs / 1000)} soniya kuting.` : "Noto'g'ri PIN.";
  };
  return (
    <>
    <SettingRow
      icon={<Ic name="lock" size={22} />}
      tone="blue"
      title="Kirish paroli (PIN)"
      note={on ? 'Yoqilgan — ilova ochilganda PIN so‘raladi.' : 'O‘chiq. Shaxsiy 4 xonali PIN qo‘ying.'}
      below={!on ? <button type="button" className="btn btn-primary small" onClick={() => setSheet('set')}>PIN qo'yish</button> : (
        <>
          <button type="button" className="btn btn-ghost small" onClick={() => setSheet('change')}>O'zgartirish</button>
          <button type="button" className="btn btn-ghost small danger" onClick={() => setSheet('off')}>O'chirish</button>
        </>
      )}
    />
      {sheet && (
        <PinSetupSheet
          mode={sheet}
          verifyCurrent={verifyCurrent}
          save={setPin}
          remove={() => {
            clearPin();
            disableBio();
          }}
          onClose={() => {
            setSheet(null);
            setOn(hasPin());
          }}
        />
      )}
    {on && <BioSetting />}
    </>
  );
}

/** Barmoq izi / Face ID: PIN yoqilgan bo'lsa, qulfni bir tegishda ochish (PIN zaxira bo'lib qoladi). */
function BioSetting() {
  const [can, setCan] = useState(false);
  const [bio, setBio] = useState(bioEnabled);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void bioAvailable().then(setCan);
  }, []);
  if (!can) return null;
  const label = bioLabel();
  const toggle = async () => {
    setMsg('');
    if (bio) {
      disableBio();
      setBio(false);
      return;
    }
    const r = await enableBio(APP_NAME);
    if (r === true) setBio(true);
    else setMsg(r);
  };
  return (
    <SettingRow
      icon={<FingerIcon size={22} />}
      title={`${label} bilan ochish`}
      note={msg || (bio ? 'Yoqilgan — ilova ochilganda bir tegishda ochiladi.' : 'PIN o‘rniga barmoq izi yoki yuz bilan oching.')}
      control={<Switch on={bio} label={`${label} bilan ochish`} onChange={() => void toggle()} />}
    />
  );
}
