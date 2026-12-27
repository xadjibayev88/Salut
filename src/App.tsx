import { SafeMount } from './components/pal/SafeMount';
import { LeagueBadge } from './components/LeagueBadge';
import { bindMascot, mascot } from './mascot3d';
import { SEARCH_EVENT, openSearch } from './components/openSearch';
import { Intro } from './components/Intro';
import { WelcomeBack } from './components/WelcomeBack';
import { telegramBack } from './engine/telegram';
import { whenCalm } from './engine/calm';
import { withCourse } from './data/course-content';
import { closeTopSheet, onSheetChange, sheetOpen } from './engine/leave';
import { loadVoice, openVoice, VOICE_EVENT } from './voice/open';
import { loadVoiceConfig } from './screens/voice/useTalkSetup';
import { SideAi } from './components/SideAi';
import { openAtTop } from './engine/scrollTop';
import { PaneGuard } from './components/Empty';
import { StreakSheet, WeekRecapScene } from './components/StreakSheet';
import { StreakWatcher } from './components/StreakScenes';
import { ShareHost } from './components/ShareSheet';
import { useFriends } from './engine/friends';
import { YearStory } from './components/YearStory';
import { markYearSeen, yearReview, yearUnseen } from './engine/year';
import { RewardScene } from './components/RewardScene';
import { freshOutfits } from './engine/mascot-progress';
import { wear } from './mascot3d';
import { BoltIcon, CoinIcon, FishIcon, FlagIcon, FlameIcon } from './components/TopBarIcons';
import { Ic } from './components/Icons';
import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { canEarnBack, COMEBACK_GEMS, comebackReady, daysAway, grantSuperFreeze, markRecapSeen, pendingLevel, pendingRecap, LEAGUES, MAX_HEARTS, msToNextHeart, streakActiveToday, xpLevel } from './engine/game';
import { dayKey } from './engine/time';
import { useStore } from './state/store';
import { useAccount } from './state/account';
import { Learn } from './screens/Learn';
import { Practice } from './screens/Practice';
import { Onboarding } from './screens/Onboarding';
import type { SessionConfig } from './screens/Session';
import { WeekStrip } from './screens/Result';
import { Mascot } from './components/Mascot';
import { TabIcon } from './components/TabIcons';
import { RewardedButton } from './components/RewardedButton';
import { QuestsCard } from './components/Quests';
import { AiConsentDialog } from './components/AiConsentDialog';
import { CountUp } from './components/CountUp';
import { TearDay } from './components/TearDay';
import { TabBar, type TabItem } from './components/TabBar';
import { PullToRefresh } from './components/PullToRefresh';
import { VoilaAssistant } from './components/VoilaAssistant';
// Og'ir sahifalar alohida yuklanadi (birinchi ochilish tezroq), bo'sh paytda oldindan olib qo'yiladi.
const loaders = {
  Tutor: withCourse(() => import('./screens/Tutor').then((m) => ({ default: m.Tutor }))),
  Leagues: () => import('./screens/Leagues').then((m) => ({ default: m.Leagues })),
  Profile: () => import('./screens/Profile').then((m) => ({ default: m.Profile })),
  Shop: () => import('./screens/Shop').then((m) => ({ default: m.Shop })),
  About: () => import('./screens/About').then((m) => ({ default: m.About })),
  Admin: () => import('./screens/Admin').then((m) => ({ default: m.Admin })),
  Session: withCourse(() => import('./screens/Session').then((m) => ({ default: m.Session }))),
};
const Tutor = lazy(loaders.Tutor);
const Leagues = lazy(loaders.Leagues);
const Profile = lazy(loaders.Profile);
const Shop = lazy(loaders.Shop);
const About = lazy(loaders.About);
const Admin = lazy(loaders.Admin);
const Games = lazy(withCourse(() => import('./screens/Games').then((m) => ({ default: m.Games }))));
const Dict = lazy(withCourse(() => import('./screens/Dict').then((m) => ({ default: m.Dict }))));
const Session = lazy(loaders.Session);
const Wardrobe = lazy(() => import('./screens/Wardrobe').then((m) => ({ default: m.Wardrobe })));
const SearchSheet = lazy(withCourse(() => import('./components/SearchSheet')));
const Voice = lazy(loadVoice);
if (typeof window !== 'undefined') {
  // Birinchi ekran, shrift va rasmlar navbatini egallamasin: qolgan sahifalar kodi keyin yuklanadi.
  whenCalm(() => [...Object.values(loaders), loadVoice].forEach((l) => void l().catch(() => undefined)));
}

/** Ekran kengligi sharti (o'ng/chap panellar faqat kompyuterda chiziladi). */
function useMedia(q: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(q);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(q).matches,
    () => false,
  );
}

const Loading = () => <div className="ui-skel" aria-busy="true"><span /><span /><span /><span /><div className="ui-skel-vivi"><Mascot emotion="loading" size={132} /></div></div>;

/** Sahifa ichi: faqat id/onStart o'zgarsa chiziladi (ko'rsatish/yashirish uni qayta chizmaydi). */
/** Pastki menyuda yo'q sahifalar (TOPIK, Lug'at, Ilova haqida, Admin) uchun tepada «Orqaga» — qaysi bo'limga qaytadi. */
const BACK_TO: Partial<Record<Tab, Tab>> = { about: 'profile', admin: 'profile', wardrobe: 'profile', dict: 'practice', games: 'practice' };
const BACK_LABEL: Partial<Record<Tab, string>> = { practice: 'Mashqlar', profile: 'Profil', about: 'Biz haqimizda' };

const PaneBody = memo(function PaneBody({ id, onStart, onManageAiConsent }: { id: Tab; onStart: (c: SessionConfig) => void; onManageAiConsent: () => void }) {
  const backTo = BACK_TO[id];
  return (
    <PaneGuard><Suspense fallback={<Loading />}>
      {backTo && (
        <button
          type="button"
          className="back-pill"
          onClick={() => {
            stopSpeaking();
            location.hash = `#/${backTo}`;
          }}
        >
          <span className="back-pill-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg></span> {BACK_LABEL[backTo] ?? 'Orqaga'}
        </button>
      )}
      {id === 'learn' && <Learn onStart={onStart} />}
      {id === 'tutor' && <Tutor />}
      {id === 'practice' && <Practice onStart={onStart} />}
      {id === 'leagues' && <Leagues />}
      {id === 'profile' && <Profile onManageAiConsent={onManageAiConsent} />}
      {id === 'shop' && <Shop />}
      {id === 'about' && <About />}
      {id === 'admin' && <Admin />}
      {id === 'dict' && <Dict />}
      {id === 'games' && <Games />}
      {id === 'wardrobe' && <Wardrobe />}
    </Suspense></PaneGuard>
  );
});

type Dir = 'fwd' | 'back';

/**
 * Sahifa qatlami: ko'rinmaydiganlari o'chirilmaydi, faqat yashiriladi (shell.css: content-visibility) — qaytib
 * o'tish bir zumda. Eski sahifa darhol ketadi, yangisi yon tomondan sirpanib kiradi: ikki sahifa hech qachon
 * ustma-ust ko'rinmaydi. Kartalar faqat birinchi kirishda ketma-ket ochiladi (first). Harakat: design/motion.css.
 */
const Pane = memo(function Pane({ id, on, first, dir, onStart, onManageAiConsent }: { id: Tab; on: boolean; first: boolean; dir: Dir; onStart: (c: SessionConfig) => void; onManageAiConsent: () => void }) {
  return (
    <div className={`tab-pane page-${dir} ${first ? 'first' : ''}`} hidden={!on} aria-hidden={!on}>
      <div className="tab-pane-in">
        <PaneBody id={id} onStart={onStart} onManageAiConsent={onManageAiConsent} />
      </div>
    </div>
  );
}, (a, b) => a.on === b.on && a.id === b.id && (!b.on || (a.dir === b.dir && a.first === b.first)) && a.onStart === b.onStart && a.onManageAiConsent === b.onManageAiConsent);

import { initAds, loadAdsense, maybeInterstitial, setImmersive } from './engine/ads';
import { stopSpeaking } from './engine/audio';

type Tab = 'learn' | 'tutor' | 'practice' | 'leagues' | 'profile' | 'shop' | 'about' | 'admin' | 'dict' | 'games' | 'wardrobe';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'learn', label: 'Darslar', icon: '🚇' },
  { id: 'practice', label: 'Mashq', icon: '🏋️' },
  { id: 'tutor', label: 'Vivi AI', icon: '🐱' }, // jonli tomchi: doim o'rtada
  { id: 'leagues', label: 'Turnir', icon: '🗼' },
  { id: 'shop', label: "Do'kon", icon: '🛍️' },
  { id: 'profile', label: 'Profil', icon: '👤' },
];

const TAB_ITEMS: readonly TabItem<Tab>[] = TABS.map((t) => ({ id: t.id, label: t.label, icon: (on: boolean) => <TabIcon id={t.id} on={on} />, drop: t.id === 'tutor' }));

function readTab(): Tab {
  const h = location.hash.replace('#/', '').split('?')[0] as Tab;
  return TABS.some((t) => t.id === h) || h === 'about' || h === 'admin' || h === 'dict' || h === 'games' || h === 'wardrobe' ? h : 'learn';
}

/** O'tgan hafta yakuni: haftada bir marta, boshqa oyna ochiq bo'lmaganda. */
function RecapWatcher({ hold }: { hold: boolean }) {
  const { state, update } = useStore();
  const [free, setFree] = useState(false);
  const recap = pendingRecap(state);
  // Yil yakuni: bir marta o'zi ochiladi, haftalik yakundan keyin.
  const review = recap ? null : yearReview(state);
  const year = review && yearUnseen(state, review.year) ? review : null;
  const waiting = !hold && !!(recap || year) && !free;
  useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(() => {
      if (!document.querySelector('.modal-back, .rw, .cb, .in, .zy-card, .find, .vault, .tk')) setFree(true);
    }, 1800);
    return () => window.clearInterval(id);
  }, [waiting]);
  if (hold || !free) return null;
  if (year) return <YearStory r={year} onClose={() => update((s) => markYearSeen(s, year.year))} />;
  if (!recap) return null;
  return <WeekRecapScene recap={recap} onClose={() => update((s) => markRecapSeen(s, recap.id))} />;
}

/** Yangi ochilgan libos: bir marta ko'rsatiladi. Yangilanishgacha to'plangan natijalar uchun ham bitta sahna chiqadi. */
function OutfitWatcher({ hold }: { hold: boolean }) {
  const { state, update } = useStore();
  const fresh = freshOutfits(state);
  const ids = fresh.map((r) => r.id).join();
  const scene = useMemo(() => ({ kind: 'outfit' as const, outfits: fresh.slice(-1) }), [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => update((s) => ({ ...s, outfitsSeen: [...new Set([...(s.outfitsSeen ?? []), ...freshOutfits(s).map((r) => r.id)])] })), [update]);
  if (hold || !fresh.length || pendingLevel(state) !== null) return null;
  return <RewardScene scene={scene} onClose={close} onWear={(id) => wear(id)} />;
}

function LevelWatcher({ hold }: { hold: boolean }) {
  const { state, update } = useStore();
  const { level } = xpLevel(state.xp);
  useEffect(() => {
    if (state.levelSeen === undefined) update((s) => (s.levelSeen === undefined ? { ...s, levelSeen: xpLevel(s.xp).level } : s));
  }, [state.levelSeen, update]);
  const close = useCallback(() => update((s) => ({ ...s, levelSeen: xpLevel(s.xp).level })), [update]);
  if (hold || pendingLevel(state) === null) return null;
  return <RewardScene scene={{ kind: 'level', level }} onClose={close} />;
}

export function App() {
  const { state } = useStore();
  const { premium, sync, loaded } = useAccount();
  const [tab, setTab] = useState<Tab>(readTab);
  // Bir marta ochilgan sahifalar xotirada qoladi (qayta chizilmaydi) — qaytib o'tish bir zumda.
  const [visited, setVisited] = useState<Tab[]>(() => [readTab()]);
  useEffect(() => setVisited((v) => (v.includes(tab) ? v : [...v, tab])), [tab]);
  // Asosiy bo'limlar foydalanuvchi bo'sh turganda birma-bir oldindan chizib qo'yiladi (yashirin) —
  // keyin pastki menyudan o'tish faqat ko'rsatish bo'ladi, qotmaydi (ayniqsa Android ilovada).
  useEffect(() => {
    const order: Tab[] = ['tutor', 'practice', 'leagues', 'shop', 'profile', 'learn'];
    const idle = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 200));
    let i = 0;
    let timer = 0;
    const step = () => {
      const next = order[i++];
      if (!next) return;
      idle(() => {
        setVisited((v) => (v.includes(next) ? v : [...v, next]));
        timer = window.setTimeout(step, 700);
      }, { timeout: 3000 });
    };
    timer = window.setTimeout(step, 2500);
    return () => clearTimeout(timer);
  }, []);
  // Har bir sahifa har doim tepasidan ochiladi (oldingi joy eslab qolinmaydi).
  useLayoutEffect(openAtTop, [tab]);
  useLayoutEffect(() => { document.documentElement.dataset.tab = tab; }, [tab]); // fon har bo'limda sal suriladi (ui/base.css)
  const [session, setSession] = useState<SessionConfig | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [aiConsentOpen, setAiConsentOpen] = useState(false);
  const [aiConsentNeeded, setAiConsentNeeded] = useState(false);
  useEffect(() => {
    const on = () => {
      setAiConsentNeeded(true);
      setAiConsentOpen(true);
    };
    window.addEventListener('ai-consent-needed', on);
    return () => window.removeEventListener('ai-consent-needed', on);
  }, []);
  const [finding, setFinding] = useState(false);
  const closeSearch = useCallback(() => setFinding(false), []);
  useEffect(() => {
    const on = () => setFinding(true);
    window.addEventListener(SEARCH_EVENT, on);
    return () => window.removeEventListener(SEARCH_EVENT, on);
  }, []);
  // 3D Vivi ilovaning haqiqiy voqealariga ulanadi (ochilish, qaytish, tinchlik, internet).
  useEffect(() => (state.onboarded ? bindMascot() : undefined), [state.onboarded]);
  const wasPremium = useRef(premium);
  useEffect(() => {
    if (premium && !wasPremium.current && loaded) mascot.emit('premium');
    wasPremium.current = premium;
  }, [premium, loaded]);
  const openAiConsent = useCallback(() => setAiConsentOpen(true), []);
  // Vivi bilan ovozli suhbat: menyudagi yoki yon paneldagi tomchi ochadi (voice/open.ts).
  const [voice, setVoice] = useState(false);
  const closeVoice = useCallback(() => setVoice(false), []);
  useEffect(() => {
    const on = () => setVoice(true);
    window.addEventListener(VOICE_EVENT, on);
    return () => window.removeEventListener(VOICE_EVENT, on);
  }, []);
  useEffect(() => whenCalm(() => void loadVoiceConfig()), []);

  const tabNow = useRef(tab);
  tabNow.current = tab;
  useEffect(() => {
    const on = () => switchTo.current(readTab());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Boshqa sahifaga o'tilganda o'qilayotgan ovoz (tinglash, lug'at, dialog) to'xtaydi.
  useEffect(() => stopSpeaking(), [tab]);
  // Dars/mashq ochiq bo'lsa, telefonning «orqaga» tugmasi ilovadan chiqarmaydi — darsni yopadi.
  const sessionOpen = useRef(false);
  useEffect(() => {
    const on = () => {
      if (!sessionOpen.current) return;
      sessionOpen.current = false;
      stopSpeaking();
      setSession(null);
    };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);

  // Reklama: obuna holatiga qarab yoqiladi/o'chiriladi; dars paytida banner yashiriladi.
  useEffect(() => {
    void initAds(premium);
    if (!premium) loadAdsense();
  }, [premium]);
  useEffect(() => setImmersive(!!session), [session]);
  const { update } = useStore();
  useEffect(() => {
    if (premium && state.onboarded) update((s) => grantSuperFreeze(s));
  }, [premium, state.onboarded, update]);

  const wide = useMedia('(min-width: 1180px)');
  const [dir, setDir] = useState<Dir>('fwd');
  // Kartalar ketma-ket ochilishi — har sahifada faqat birinchi kirishda.
  const [seen, setSeen] = useState<readonly Tab[]>([]);
  // Menyudagi tanlov sahifadan oldin yonadi: og'ir sahifa chizilayotganda ham tugma darhol javob beradi.
  const [picked, setPicked] = useState<Tab | null>(null);
  const pending = useRef(0);
  useEffect(() => () => cancelAnimationFrame(pending.current), []);
  // Menyu, havola va «orqaga» — hammasi shu bitta yo'ldan o'tadi.
  const switchTo = useRef<(t: Tab) => void>(() => {});
  switchTo.current = (t) => {
    const cur = tabNow.current;
    if (t === cur) return;
    const from = TABS.findIndex((x) => x.id === (BACK_TO[cur] ?? cur));
    const to = TABS.findIndex((x) => x.id === (BACK_TO[t] ?? t));
    const deeper = Number(!!BACK_TO[t]) - Number(!!BACK_TO[cur]);
    setDir((from === to ? deeper >= 0 : to > from) ? 'fwd' : 'back');
    setSeen((v) => (v.includes(cur) ? v : [...v, cur]));
    setPicked(null);
    setVisited((v) => (v.includes(t) ? v : [...v, t]));
    setTab(t);
  };
  const go = (t: Tab) => {
    cancelAnimationFrame(pending.current);
    if (t === tabNow.current) {
      setPicked(null);
      // Darslar xaritasi pastdan tepaga — qayta bosilganda tepaga emas, joriy darsga qaytamiz.
      if (t === 'learn') window.dispatchEvent(new Event('learn:focus'));
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // Avval menyu chiziladi (1 kadr), keyin sahifa almashadi. Tez-tez bosilsa — faqat oxirgi tanlov ochiladi.
    setPicked(t);
    pending.current = requestAnimationFrame(() => {
      pending.current = requestAnimationFrame(() => {
        history.replaceState(null, '', `#/${t}`);
        window.dispatchEvent(new Event('tab:change'));
        switchTo.current(t);
      });
    });
  };

  const startRef = useRef<(c: SessionConfig) => void>(() => {});
  const stableStart = useCallback((c: SessionConfig) => startRef.current(c), []);
  const start = (c: SessionConfig) => {
    if (c.kind !== 'practice' && state.hearts <= 0 && !state.unlimitedHearts && !premium) {
      setBlocked(true);
      return;
    }
    stopSpeaking();
    if (!sessionOpen.current) {
      sessionOpen.current = true;
      history.pushState({ session: 1 }, '', location.href);
    }
    setSession(c);
  };
  startRef.current = start;

  // Telegram'ning «orqaga» tugmasi: ochiq oyna → yopiladi (ilova emas), dars → yopiladi, ichki sahifa → o'z bo'limiga qaytadi.
  const parent = BACK_TO[tab];
  const sheet = useSyncExternalStore(onSheetChange, sheetOpen);
  useEffect(
    () =>
      telegramBack(sheet || voice || finding || !!session || !!parent, () => {
        if (closeTopSheet()) return;
        if (voice) return void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        if (finding) return setFinding(false);
        if (sessionOpen.current) history.back();
        else if (parent) location.hash = `#/${parent}`;
        else setSession(null);
      }),
    [session, parent, sheet, voice, finding],
  );

  // Kompyuterda Escape — eng ustki oynani yopadi.
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) closeTopSheet(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  // Tanishuvda «A2/B1/B2» tanlangan bo'lsa — darhol o'sha darajaga qisqa test (o'tsa, oldingi darslar ochiladi).
  useEffect(() => {
    if (!state.onboarded) return;
    let lvl: string | null = null;
    try {
      lvl = localStorage.getItem('voila.pendingJump');
      if (lvl) localStorage.removeItem('voila.pendingJump');
    } catch {
      /* e'tiborsiz */
    }
    if (lvl === 'A2' || lvl === 'B1' || lvl === 'B2') setSession({ kind: 'jump', level: lvl });
  }, [state.onboarded]);

  if (!state.onboarded) return <><Onboarding /><Intro app="voila" variant="voila" color="#5A46E6" name="Voilà" desc="Fransuz tilini o‘zbek tilida o‘rgatadigan yordamchingiz. Har kuni yangi so‘z, talaffuz va qisqa darslar." lines={["Bonjour!", "Fransuzcha o‘qishni o‘rgataman", "Har kuni bitta yangi so‘z", "Kuniga 5 daqiqa yetadi"]} note="Vivi AI menyuning o'rtasida: bir marta bosing va gaplashing" /></>;
  if (session)
    return (
      <Suspense fallback={<Loading />}>
      <Session
        config={session}
        onExit={(completed?: boolean) => {
          stopSpeaking();
          setSession(null);
          if (sessionOpen.current) {
            sessionOpen.current = false;
            if ((history.state as { session?: number } | null)?.session) history.back();
          }
          if (completed) void maybeInterstitial();
        }}
      />
      </Suspense>
    );

  return (
    <div className={`shell ${tab === 'tutor' ? 'tutor-mode' : ''}`}>
      <nav className="sidebar">
        <div className="logo">
          <Mascot size={38} mood="happy" className="logo-cat" /> Voilà!
        </div>
        {TABS.map((t) => t.id === 'tutor' ? <SideAi key={t.id} /> : (
          <button key={t.id} type="button" className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => go(t.id)}>
            <span className="nav-icon"><TabIcon id={t.id} on={tab === t.id} /></span>
            <span>{t.label}</span>
          </button>
        ))}
        <button type="button" className={`nav-item ${tab === 'about' ? 'active' : ''}`} onClick={() => go('about')}>
          <span className="nav-icon"><Ic name="info" size={22} /></span>
          <span>Biz haqimizda</span>
        </button>
      </nav>

      <div className="main ui-main">
        <TopBar onShop={() => go('shop')} onProfile={() => go('profile')} />
        <div className="content">
            {visited.map((id) => (
              <Pane key={id} id={id} on={id === tab} first={!seen.includes(id)} dir={dir} onStart={stableStart} onManageAiConsent={openAiConsent} />
            ))}
        </div>
      </div>

      {wide && (
        <aside className="rightbar">
          <SidePanels onGo={go} />
        </aside>
      )}

      <TabBar
        tabs={TAB_ITEMS}
        active={BACK_TO[picked ?? tab] === 'about' ? 'profile' : BACK_TO[picked ?? tab] ?? picked ?? tab}
        onSelect={(t) => (t === 'tutor' ? openVoice() : go(t))}
      />
      {voice && <Suspense fallback={null}><Voice onClose={closeVoice} /></Suspense>}
      <PullToRefresh onRefresh={sync} disabled={tab === 'tutor' || voice || !!blocked || aiConsentOpen} />
      {finding && <Suspense fallback={null}><SearchSheet onClose={closeSearch} onStart={stableStart} /></Suspense>}
      <SafeMount><WelcomeBack app="voila" variant="voila" hidden={!!blocked || voice} lost={state.lostStreak} earn={canEarnBack(state)} gift={comebackReady(state) ? { days: daysAway(state), gems: COMEBACK_GEMS } : null} skip={!!state.freezeUsed} muted={!state.settings.sound} /></SafeMount>
      <SafeMount><VoilaAssistant hidden={tab === 'tutor' || voice || !!blocked || aiConsentOpen} /></SafeMount>

      {blocked && (
        <div className="modal-back" onClick={() => setBlocked(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <Mascot emotion="sad" size={170} />
            <h3>Baliqchalar tugadi</h3>
            <p className="muted">Keyingi baliqcha {Math.ceil((msToNextHeart(state) ?? 0) / 60000)} daqiqada tayyor bo'ladi. Mashq qilib baliqcha ishlab oling yoki do'kondan to'ldiring.</p>
            <RewardedButton compact onGranted={() => setBlocked(false)} />
            <button type="button" className="btn btn-primary btn-lg" onClick={() => { setBlocked(false); setSession({ kind: 'practice', mode: 'smart' }); }}>
              Mashq qilish · +1 baliqcha
            </button>
            <button type="button" className="btn btn-text" onClick={() => { setBlocked(false); go('shop'); }}>
              Do'konga o'tish
            </button>
          </div>
        </div>
      )}
      <SafeMount><ShareHost /></SafeMount>
      <SafeMount><StreakWatcher hold={tab !== 'learn' || voice || !!blocked || aiConsentOpen || finding} onStudy={() => go('learn')} /></SafeMount>
      <SafeMount><RecapWatcher hold={tab !== 'learn' || voice || !!blocked || aiConsentOpen || finding} /></SafeMount>
      <SafeMount><LevelWatcher hold={voice || tab === 'tutor' || tab === 'games' || !!blocked || aiConsentOpen || finding} /></SafeMount>
      <SafeMount><OutfitWatcher hold={tab !== 'learn' || voice || !!blocked || aiConsentOpen || finding} /></SafeMount>
      <AiConsentDialog open={aiConsentOpen} preselectAll={aiConsentNeeded} onClose={() => (setAiConsentOpen(false), setAiConsentNeeded(false))} />
    </div>
  );
}

/** Shrink header: sahifa pastga surilganda yuqori panel ixchamlashadi. */
function useScrolledPast(px: number): boolean {
  const [past, setPast] = useState(() => typeof window !== 'undefined' && window.scrollY > px);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      // Gisterezis: chegarada (px atrofida) panel ixcham ↔ oddiy bo'lib qaltiramasin.
      raf = requestAnimationFrame(() => setPast((was) => (was ? window.scrollY > px * 0.55 : window.scrollY > px * 1.45)));
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
    };
  }, [px]);
  return past;
}

/** «∞» belgisi shriftga bog'liq emas: hamma telefonda bir xil qalinlikda. */
const InfinityMark = () => (
  <svg className="ui-inf" viewBox="0 0 26 14" width="22" height="12" role="img" aria-label="∞"><path d="M13 7C10.6 3.6 8.8 2 6.4 2a5 5 0 0 0 0 10C8.8 12 10.6 10.4 13 7s4.2-5 6.6-5a5 5 0 0 1 0 10C17.2 12 15.4 10.4 13 7z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /></svg>
);

function TopBar({ onShop, onProfile }: { onShop: () => void; onProfile: () => void }) {
  const { state } = useStore();
  const { premium } = useAccount();
  const [streakOpen, setStreakOpen] = useState(false);
  const active = streakActiveToday(state);
  const compact = useScrolledPast(28);
  const boosted = state.xpBoostUntil > Date.now();
  const { data } = useFriends();
  const news = !!data && data.gifts.length + data.calls.length > 0;
  const full = state.unlimitedHearts || premium || state.hearts > 0;
  return (
    <header className={`ui-top ${compact ? 'compact' : ''}`}>
      <button type="button" className="ui-top-flag" title="Fransuz tili" aria-label="Fransuz tili" onClick={onProfile}><FlagIcon /></button>
      <button type="button" className="ui-top-find" onClick={openSearch} aria-label="Qidiruv"><Ic name="search" size={20} /></button>
      {/* Hamyon: seriya, tanga va baliqcha — 3D belgi tabletka chetidan chiqib turadi. */}
      <div className={`ui-wallet ${boosted ? 'boosted' : ''}`}>
        {boosted && <span className="ui-w boost" title="Ikki barobar XP faol"><BoltIcon play={0} /> <b>2x</b></span>}
        <button type="button" className={`ui-w streak ${active ? 'on' : ''}`} title="Kunlik seriya" onClick={() => setStreakOpen(true)}>
          {news && <i className="st-news" aria-label="Do'stingizdan xabar bor" />}
          <FlameIcon on={active} play={state.streak} /> <b><TearDay value={state.streak}><CountUp value={state.streak} /></TearDay></b>
        </button>
        <button type="button" className="ui-w gems" data-coins title="Tangalar" onClick={onShop}>
          <CoinIcon play={state.gems} /> <b><CountUp value={state.gems} short /></b>
        </button>
        <button type="button" className={`ui-w heart ${full ? '' : 'empty'}`} title="Baliqchalar (xato qilsangiz kamayadi)" onClick={onShop}>
          <FishIcon full={full} play={state.hearts} /> {state.unlimitedHearts || premium ? <InfinityMark /> : <b>{state.hearts}</b>}
        </button>
      </div>
      {streakOpen && <StreakSheet start={news ? 'friends' : 'me'} onClose={() => setStreakOpen(false)} />}
    </header>
  );
}

function SidePanels({ onGo }: { onGo: (t: Tab) => void }) {
  const { state } = useStore();
  const todayXp = state.xpByDay[dayKey()] ?? 0;
  const p = Math.min(1, todayXp / state.dailyGoal);
  const lg = LEAGUES[state.league.tier];
  return (
    <>
      <div className="panel" onClick={() => onGo('leagues')}>
        <div className="panel-h">
          <b>Turnir</b>
          <span className="link">Ko'rish</span>
        </div>
        <div className="panel-row">
          <LeagueBadge tier={state.league.tier} size={52} />
          <span><b>{lg.name}</b><br /><small className="muted">{state.league.weeklyXp} XP · <span>Bu hafta</span></small></span>
        </div>
      </div>
      <div className="panel">
        <div className="panel-h">
          <b>Kunlik maqsad</b>
          <span className="muted">
            {todayXp}/{state.dailyGoal} XP
          </span>
        </div>
        <div className="goal-row">
          <span className="panel-big"><Ic name={p >= 1 ? 'medal' : 'bolt'} size={34} /></span>
          <div className="progress small">
            <div className="progress-fill gold" style={{ width: `${Math.max(4, p * 100)}%` }} />
          </div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-h">
          <b>Kunlik seriya</b>
          <span className="muted"><Ic name="shield" size={16} /> {state.streakFreezes}</span>
        </div>
        <WeekStrip />
      </div>
      {state.hearts < MAX_HEARTS && !state.unlimitedHearts && (
        <div className="panel">
          <div className="panel-h">
            <b>Baliqchalar</b>
          </div>
          <div className="hearts-row">{Array.from({ length: MAX_HEARTS }, (_, i) => <FishIcon key={i} full={i < state.hearts} />)}</div>
        </div>
      )}
      <div className="panel quests-panel">
        <QuestsCard />
      </div>
      <div className="panel tip">
        <Mascot mood="happy" size={64} />
        <p>
          <b>Maslahat:</b> so'zning ustiga bosing — tarjimasi va talaffuzi chiqadi.
        </p>
      </div>
    </>
  );
}
