// <Mascot3D emotion="greeting" size={160} /> — avval shu emotsiyaning tayyor rasmi, model yuklangach jonli 3D.
import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointer } from 'react';
import { mascot, useMascot } from './controller';
import { useDress } from './dress';
import { gestureSeconds, type Emotion } from './emotions';
import type { OutfitId } from './outfits';
import { canPlay, mount, onStopped, patch, setClip, unmount, type View } from './player';
import { hasLips, startLips } from './lips';
import { MascotBubble, type BubbleSide } from './MascotBubble';
import { poster } from './posters';
import { WHO } from './who';
import './mascot3d.css';

const LIVE_FROM_PX = 56;
const BUST_UNDER_PX = 84;
const TAPS: readonly Emotion[] = ['winking', 'laughing', 'heart', 'jumping', 'dancing', 'surprised'];
const TAP_CHAIN_MS = 2600;

export type Mascot3DProps = {
  /** 'auto' — ilovaning umumiy holati (controller). */
  emotion?: Emotion | 'auto';
  size?: number;
  /** Bosilganda o'zi javob beradi. */
  interactive?: boolean;
  onTap?: () => void;
  talks?: BubbleSide | false;
  /** Shu qiymat o'zgarganda emotsiya boshidan o'ynaydi. */
  turn?: number;
  dress?: OutfitId | null;
  frame?: 'full' | 'bust';
  level?: number | null;
  speed?: number;
  loop?: boolean;
  /** Gapiryapti: og'iz ovoz shinasidan (engine/voice/level.ts), imo-ishora esa `emotion` dan. */
  talking?: boolean;
  /** Yuzi `emotion` da qoladi, harakati orasida dam oladi (o'quvchi gapirayotganda). */
  quiet?: boolean;
  /** Bir martalik reaksiya: `key` o'zgarganda o'ynab, `emotion` ga qaytadi. */
  react?: { emotion: Emotion; key: string } | null;
  yaw?: number;
  live?: boolean;
  onRest?: () => void;
  className?: string;
  style?: CSSProperties;
  label?: string;
};

export const Mascot3D = memo(function Mascot3D({ emotion = 'idle', talks = false, ...p }: Mascot3DProps) {
  return emotion === 'auto' || talks ? <Linked emotion={emotion} talks={talks} {...p} /> : <Figure emotion={emotion} {...p} />;
});

function Linked({ emotion, talks, turn, ...p }: Mascot3DProps) {
  const s = useMascot();
  const auto = emotion === 'auto' || !emotion;
  return (
    <Figure {...p} emotion={auto ? s.emotion : emotion} turn={auto ? s.turn : turn}>
      {talks && <MascotBubble side={talks} text={s.say} id={s.sayId} />}
    </Figure>
  );
}

const clampYaw = (y: number): number => Math.min(WHO.yaw[1], Math.max(WHO.yaw[0], y));

function Figure({ emotion, size = 120, interactive = false, onTap, turn = 0, dress, frame, level = null, speed = 1, loop = false, talking = false, quiet = false, react = null, yaw = 0, live: allowLive = true, onRest, className = '', style, label, children }: Omit<Mascot3DProps, 'emotion' | 'talks'> & { emotion: Emotion; children?: React.ReactNode }) {
  const worn = useDress();
  const wear = dress === undefined ? worn : dress;
  const bust = (frame ?? (size < BUST_UNDER_PX ? 'bust' : 'full')) === 'bust';
  const [own, setOwn] = useState<Emotion | null>(null);
  const now = own ?? emotion;
  const [back, setBack] = useState(0);
  const loops = (loop || talking || quiet) && !own;
  const box = useRef<HTMLSpanElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const [live, setLive] = useState(false);
  const [off, setOff] = useState(() => !canPlay());
  const runs = allowLive && !off && size >= LIVE_FROM_PX;
  const cb = useRef({ now, own, onRest });
  cb.current = { now, own, onRest };

  useEffect(() => {
    if (!runs || !cv.current || !box.current) return;
    const v = mount(cv.current, { clip: cb.current.now, dress: wear, bust, onLive: () => setLive(true) });
    if (!v) return;
    view.current = v;
    v.onRest = () => {
      if (cb.current.own) {
        setOwn(null);
        setBack((n) => n + 1);
      }
      cb.current.onRest?.();
    };
    const undo = onStopped(() => {
      setLive(false);
      setOff(true);
    });
    const io = new IntersectionObserver(([e]) => patch(v, { visible: e.isIntersecting }), { rootMargin: '40px' });
    io.observe(box.current);
    return () => {
      undo();
      io.disconnect();
      unmount(v);
      view.current = null;
      setLive(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs]);

  // Bir martalik reaksiya: jonli modelda o'zi tugaydi, tayyor rasmda — klip davomiyligicha turadi.
  useEffect(() => {
    if (!react) return setOwn(null); // reaksiya bekor qilindi (masalan, nokaut) — darhol asosiy holatga
    setOwn(react.emotion);
    if (view.current) setClip(view.current, react.emotion, true);
    if (runs) return;
    const t = window.setTimeout(() => setOwn(null), gestureSeconds(react.emotion) * 1000);
    return () => clearTimeout(t);
  }, [react?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const lips = useRef<HTMLCanvasElement>(null);
  const still = talking && !live && !bust && hasLips(now);
  useEffect(() => (still && lips.current ? startLips(lips.current, now) : undefined), [still, now]);

  useEffect(() => { if (view.current) setClip(view.current, now); }, [now, back]);
  useEffect(() => { if (view.current && turn) setClip(view.current, cb.current.now, true); }, [turn]);
  useEffect(() => { if (view.current) patch(view.current, { dress: wear, bust, speed, loop: loops, talking, quiet: quiet && !own, level, yaw: clampYaw(yaw) }); }, [wear, bust, speed, loops, talking, quiet, own, level, yaw, runs, size]);

  // Nigoh: barmoq yoki sichqoncha tomonga qaraydi (faqat katta maskot, tinch holatda sezilarli).
  useEffect(() => {
    if (!runs || bust) return;
    const on = (e: PointerEvent) => {
      const r = box.current?.getBoundingClientRect();
      if (!r || !view.current?.visible) return;
      const x = (e.clientX - r.left - r.width / 2) / window.innerWidth;
      const y = (e.clientY - r.top - r.height * 0.35) / window.innerHeight;
      patch(view.current, { gaze: [Math.max(-0.5, Math.min(0.5, x)), Math.max(-0.4, Math.min(0.4, y))] });
    };
    window.addEventListener('pointermove', on, { passive: true });
    window.addEventListener('pointerdown', on, { passive: true });
    return () => {
      window.removeEventListener('pointermove', on);
      window.removeEventListener('pointerdown', on);
    };
  }, [runs, bust]);

  const taps = useRef({ n: 0, at: 0 });
  const tap = () => {
    onTap?.();
    if (!interactive) return;
    const at = Date.now();
    const n = at - taps.current.at < TAP_CHAIN_MS ? (taps.current.n + 1) % TAPS.length : 0;
    taps.current = { n, at };
    setOwn(TAPS[n]);
    if (!runs) window.setTimeout(() => setOwn(null), TAP_CHAIN_MS);
    navigator.vibrate?.(8);
  };

  // Surib burish: chegaradan tashqariga chiqmaydi, qo'yib yuborilganda joyiga qaytadi.
  const drag = useRef<number | null>(null);
  const move = (e: RPointer) => {
    if (drag.current === null || !view.current) return;
    patch(view.current, { yaw: clampYaw(yaw - (e.clientX - drag.current) / size) });
  };
  const drop = () => {
    drag.current = null;
    if (view.current) patch(view.current, { yaw: clampYaw(yaw) });
  };

  const px = Math.round(size * Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 2));
  const touch = interactive || !!onTap;
  return (
    <span ref={box} className={`m3 ${live ? 'is-live' : ''} ${WHO.ground && !bust ? 'm3-ground' : ''} ${className}`} style={{ width: size, height: size, ...style }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label || touch || children ? undefined : true} data-emotion={now}>
      <img className="m3-still" src={poster(now, bust)} alt="" width={size} height={size} draggable={false} decoding="async" fetchPriority={size >= 100 ? 'high' : 'low'} />
      {still && <canvas ref={lips} className="m3-lips" width={320} height={320} />}
      {runs && <canvas ref={cv} className="m3-cv" width={px} height={px} />}
      {touch && (
        <button type="button" className="m3-tap" aria-label={WHO.name} onClick={tap} onPointerDown={(e) => { drag.current = e.clientX; }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onPointerLeave={drop} />
      )}
      {children}
    </span>
  );
}
export { mascot };
