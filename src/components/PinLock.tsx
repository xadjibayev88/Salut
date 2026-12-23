// PIN ekrani: tungi sahnada maskot kutib oladi. Har raqamda halqa choragi to'ladi, to'g'ri PINda qulf ochiladi va to'lqin yoyiladi,
// xatoda halqa qizarib yengil silkinadi. Maskotning yuzi faqat haqiqiy holatga qarab o'zgaradi. Kirish ham, profildagi PIN o'rnatish oynasi ham shu bitta ko'rinishda. Uslub: design/pin.css.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PIN_LENGTH } from '../engine/applock';
import { motionAllowed } from '../engine/motion';
import { haptic } from '../engine/haptic';
import { uiSound } from '../engine/uisound';
import { poster } from '../mascot3d/posters';
import type { Emotion } from '../mascot3d';

type Stage = 'input' | 'check' | 'error' | 'open';

export function PinPad({ title, subtitle, successTitle, onSubmit, onSuccess, footer, resetKey, instant = false, bio }: {
  title: string;
  subtitle: string;
  /** Berilsa — ochilgandan keyin sarlavha o'rnida ko'rinib turadi. */
  successTitle?: string;
  /** true — to'g'ri (animatsiya va onSuccess); string — xato matni. */
  onSubmit: (pin: string) => Promise<true | string>;
  onSuccess: () => void;
  footer?: React.ReactNode;
  /** O'zgarsa — kiritish tozalanadi (masalan «takrorlang» bosqichiga o'tganda). */
  resetKey?: string | number;
  /** Oraliq qadam (masalan, yangi PIN birinchi marta): qulf ochilish sahnasisiz darhol onSuccess. */
  instant?: boolean;
  /** Klaviaturaning chap pastidagi barmoq izi / Face ID tugmasi. */
  bio?: BioKey;
}) {
  const [pin, setPin] = useState('');
  const [stage, setStage] = useState<Stage>('input');
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    setPin('');
    setStage('input');
    setMessage('');
    input.current?.focus();
  }, [resetKey]);

  const submit = async (value: string) => {
    const live = motionAllowed();
    setStage('check');
    const started = Date.now();
    const res = await onSubmit(value);
    // To'rtinchi halqa choragi to'lib ulgursin, keyin natija ko'rinsin.
    at(Math.max(0, (live ? 160 : 0) - (Date.now() - started)), () => {
      if (res !== true) {
        setMessage(res);
        setStage('error');
        haptic('error');
        uiSound('wrong');
        at(live ? 1300 : 700, () => {
          setPin('');
          setStage('input');
          input.current?.focus();
        });
        return;
      }
      haptic('success');
      uiSound('correct');
      if (instant) return onSuccess();
      setStage('open');
      at((live ? 420 : 0) + (successTitle ? 700 : 0), onSuccess);
    });
  };

  // Raqam qo'shish/o'chirish — ekrandagi klaviatura va jismoniy klaviatura uchun umumiy.
  const type = (next: string) => {
    if (stage !== 'input' && stage !== 'error') return;
    const v = next.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPin(v);
    if (stage === 'error') {
      timers.current.splice(0).forEach(clearTimeout); // xato sahnasi yangi yozilgan raqamlarni o'chirib yubormasin
      setStage('input');
    }
    if (v.length > 0) setMessage('');
    if (v.length === PIN_LENGTH) void submit(v);
  };
  const press = (k: string) => {
    haptic('light');
    const from = stage === 'error' ? '' : pin;
    if (k === 'del') type(from.slice(0, -1));
    else type(from + k);
  };
  const busy = stage === 'check' || stage === 'open';

  return (
    <div className={`pk-card pk-${stage}`} onClick={() => !busy && input.current?.focus()}>
      <LockOrb stage={stage} filled={pin.length} />
      <h2>{stage === 'open' && successTitle ? successTitle : title}</h2>
      <p>{stage === 'open' && successTitle ? '' : message || subtitle}</p>
      <input
        ref={input}
        className="pk-field"
        value={pin}
        inputMode="none"
        autoComplete="one-time-code"
        pattern="\d*"
        maxLength={PIN_LENGTH}
        aria-label="PIN kod"
        autoFocus
        disabled={busy}
        onChange={(e) => type(e.target.value)}
      />
      {/* PIN hech qachon ochiq ko'rsatilmaydi (yonidagilar ko'rmasin) — faqat nuqta. */}
      <div className="pk-dots" aria-hidden="true">
        {Array.from({ length: PIN_LENGTH }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      <Keypad disabled={busy} canDelete={pin.length > 0} onPress={press} bio={bio} />
      <div className="pk-foot">{footer}</div>
    </div>
  );
}

interface BioKey { label: string; busy: boolean; run: () => void }

const FACES = { empty: 'smiling', typing: 'winking', check: 'winking', error: 'concerned', open: 'happy' } as const satisfies Record<string, Emotion>;

/** Maskot va qulf: har raqamda halqa choragi to'ladi, to'g'ri PINda qulf ochiladi. */
function LockOrb({ stage, filled }: { stage: Stage; filled: number }) {
  const face = FACES[stage === 'input' ? (filled ? 'typing' : 'empty') : stage];
  // Yuzlar oldindan yuklanadi: birinchi raqamda bo'sh joy ko'rinib qolmaydi.
  useEffect(() => { for (const e of new Set(Object.values(FACES))) new Image().src = poster(e, true); }, []);
  return (
    <div className="pk-orb" aria-hidden="true">
      <span className="pk-halo" />
      <span className="pk-wave" />
      <span className="pk-ball"><img key={face} src={poster(face, true)} alt="" draggable={false} /></span>
      <svg className="pk-ring" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r="62" />
        <circle cx="66" cy="66" r="62" className="fg" pathLength={100} style={{ strokeDashoffset: 100 - (stage === 'error' ? 100 : (filled / PIN_LENGTH) * 100) }} />
      </svg>
      <span className="pk-lock">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path className="pk-shackle" d="M8 11V8a4 4 0 0 1 8 0v3" />
          <rect x="5" y="11" width="14" height="9.5" rx="2.6" />
        </svg>
      </span>
    </div>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

/** Ekrandagi raqamli klaviatura: telefon klaviaturasi ochilishini kutmasdan bir bosishda kiritiladi. */
function Keypad({ onPress, disabled, canDelete, bio }: { onPress: (k: string) => void; disabled: boolean; canDelete: boolean; bio?: BioKey }) {
  const [hit, setHit] = useState<{ k: string; n: number } | null>(null);
  return (
    <div className="pk-pad" role="group" aria-label="Raqamlar">
      {KEYS.map((k, i) =>
        k === '' ? (
          bio ? (
            <button key="bio" type="button" className={`pk-key bio ${bio.busy ? 'busy' : ''}`} disabled={disabled || bio.busy} aria-label={`${bio.label} bilan ochish`} onClick={bio.run}>
              {/face/i.test(bio.label) && !/barmoq/i.test(bio.label) ? <FaceIcon size={32} /> : <FingerIcon size={34} />}
            </button>
          ) : (
            <span key={i} aria-hidden="true" />
          )
        ) : (
          <button
            key={k}
            type="button"
            className={`pk-key ${k === 'del' ? 'del' : ''} ${hit?.k === k ? 'hit' : ''}`}
            disabled={disabled || (k === 'del' && !canDelete)}
            aria-label={k === 'del' ? "O'chirish" : k}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault(); // fokus yashirin inputdan ketmasin
              setHit((h) => ({ k, n: (h?.n ?? 0) + 1 }));
              onPress(k);
            }}
            onClick={(e) => {
              if (e.detail === 0) onPress(k); // klaviatura (Enter/Space) bilan bosilganda
            }}
          >
            {hit?.k === k && <span key={hit.n} className="pk-ripple" aria-hidden="true" />}
            {k === 'del' ? (
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" />
                <path d="M17 9.5l-5 5M12 9.5l5 5" />
              </svg>
            ) : (
              <b>{k}</b>
            )}
          </button>
        ),
      )}
    </div>
  );
}

/** Ilova ochilganda PIN so'raydigan to'liq ekran. */
export function LockScreen({
  onUnlock,
  verify,
  onForgot,
  bio,
}: {
  onUnlock: () => void;
  verify: (pin: string) => Promise<true | string>;
  onForgot: () => void;
  /** Barmoq izi / Face ID yoqilgan bo'lsa: ochilishi bilan avtomatik so'raladi, tugma bilan qayta. */
  bio?: { label: string; run: () => Promise<true | string> };
}) {
  const [bioMsg, setBioMsg] = useState('');
  const [bioBusy, setBioBusy] = useState(false);
  const asked = useRef(false);
  const runBio = async () => {
    if (!bio || bioBusy) return;
    setBioBusy(true);
    setBioMsg('');
    const r = await bio.run();
    setBioBusy(false);
    if (r === true) {
      if (navigator.vibrate) navigator.vibrate(12);
      onUnlock();
    } else setBioMsg(r);
  };
  useEffect(() => {
    if (!bio || asked.current) return;
    asked.current = true;
    const t = window.setTimeout(() => void runBio(), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="pk" role="dialog" aria-modal="true" aria-label="Ilova qulfi">
      <PinPad
        title="PIN kodni kiriting"
        subtitle="Ilova shaxsiy PIN bilan himoyalangan."
        onSubmit={verify}
        onSuccess={onUnlock}
        bio={bio && { label: bio.label, busy: bioBusy, run: () => void runBio() }}
        footer={
          <>
            {bioMsg && <small className="pk-msg">{bioMsg}</small>}
            <button type="button" className="pk-link" onClick={onForgot}>
              PINni unutdingizmi?
            </button>
          </>
        }
      />
    </div>
  );
}

export function FaceIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8V6.5A2.5 2.5 0 0 1 6.500 4H8M16 4h1.500A2.500 2.500 0 0 1 20 6.500V8M20 16v1.500a2.500 2.500 0 0 1-2.500 2.500H16M8 20H6.500A2.500 2.500 0 0 1 4 17.500V16" />
      <path d="M9 9.500v1M15 9.500v1M12 9.500v3.500h-.8M9.300 15.500c1.600 1.300 3.800 1.300 5.400 0" />
    </svg>
  );
}

export function FingerIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 11v3.5a6 6 0 0 1-1.2 3.6" />
      <path d="M8.6 9.4A3.5 3.5 0 0 1 15.5 11v2.2c0 2.2-.6 4.3-1.6 6.1" />
      <path d="M6 13.5V11a6 6 0 0 1 10.6-3.9" />
      <path d="M18 10.4c.1.5.2 1 .2 1.6v1.4c0 1.7-.3 3.3-.8 4.8" />
      <path d="M8.9 15.6c-.3 1.4-.9 2.7-1.7 3.8" />
      <path d="M4.7 8.3A8 8 0 0 1 19 6.2" />
    </svg>
  );
}

type SetupStep = 'current' | 'new' | 'confirm';

/** PIN o'rnatish / o'zgartirish / o'chirish oynasi. */
export function PinSetupSheet({
  mode,
  onClose,
  verifyCurrent,
  save,
  remove,
}: {
  mode: 'set' | 'change' | 'off';
  onClose: (changed: boolean) => void;
  verifyCurrent: (pin: string) => Promise<true | string>;
  save: (pin: string) => Promise<void>;
  remove: () => void;
}) {
  const [step, setStep] = useState<SetupStep>(mode === 'set' ? 'new' : 'current');
  const [first, setFirst] = useState('');
  const [round, setRound] = useState(0);
  const go = (s: SetupStep) => {
    setStep(s);
    setRound((r) => r + 1);
  };

  const pad =
    step === 'current' ? (
      <PinPad
        key="current"
        title="Joriy PIN kod"
        subtitle={mode === 'off' ? "PINni o'chirish uchun joriy kodni kiriting." : 'Avval joriy PIN kodni kiriting.'}
        successTitle={mode === 'off' ? "PIN o'chirildi" : 'Tasdiqlandi'}
        instant={mode !== 'off'}
        onSubmit={async (pin) => {
          const r = await verifyCurrent(pin);
          if (r === true && mode === 'off') remove();
          return r;
        }}
        onSuccess={() => (mode === 'off' ? onClose(true) : go('new'))}
      />
    ) : step === 'new' ? (
      <PinPad
        key={`new-${round}`}
        title="Yangi PIN o'ylab toping"
        subtitle="4 ta raqam. Uni faqat siz bilasiz — ilova ochilganda so'raladi."
        instant
        onSubmit={async (pin) => {
          if (/^(\d)\1{3}$/.test(pin) || pin === '1234' || pin === '4321') return "Juda oson PIN — boshqasini tanlang.";
          setFirst(pin);
          return true;
        }}
        onSuccess={() => go('confirm')}
      />
    ) : (
      <PinPad
        key={`confirm-${round}`}
        title="PINni takrorlang"
        subtitle="Tasdiqlash uchun shu PINni yana bir marta kiriting."
        successTitle="PIN o'rnatildi"
        onSubmit={async (pin) => {
          if (pin !== first) {
            window.setTimeout(() => go('new'), 900);
            return "PINlar mos kelmadi — qaytadan boshlaymiz.";
          }
          await save(pin);
          return true;
        }}
        onSuccess={() => onClose(true)}
      />
    );

  // Portal: oyna profil sozlamalari ichida chizilsa, ota blokning backdrop-filter'i position:fixed'ni
  // o'sha blokka qamab, kartani qirqib qo'yardi. body'ga chizilganda har doim to'liq ekran.
  return createPortal(
    <div className="pk" role="dialog" aria-modal="true" aria-label="PIN sozlamasi">
      {pad}
      <button type="button" className="pk-link" onClick={() => onClose(false)}>
        Bekor qilish
      </button>
    </div>,
    document.body,
  );
}
