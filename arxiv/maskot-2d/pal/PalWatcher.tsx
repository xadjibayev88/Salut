// Maskot foydalanuvchini kuzatadi (egasi 2026-12-19): har sahifada o'z kayfiyati, uzoq tinch qolsa uxlaydi,
// qaytib tegilsa cho'chib uyg'onadi, kerak paytda burchakdagi maskot yonida gap yozadi.
import { useEffect, useRef, useState } from 'react';
import { Pal, type PalKind } from './Pal';
import { createPortal } from 'react-dom';
import { palMood, palSay, palHush, startPalEyes, usePal, PAL_FACES, type PalMood } from './pal-store';
import { reducedMotion } from '../../engine/reduce-motion';

export type PalLine = { text: string; mood?: PalMood };
type Props = {
  app: string;
  /** Sahifa (hash) → kirganda kayfiyat va kunda bir marta aytiladigan gap. */
  pages: Record<string, { mood: PalMood; say?: string }>;
  /** Har daqiqada tekshiriladigan vaziyatlar: gap qaytarsa — aytiladi (bir xil gap kunda bir marta). */
  watch?: () => PalLine | null;
  hidden?: boolean;
  /** Qaysi maskot ilova bo'ylab uchib yuradi. */
  kind: PalKind;
};

const today = () => new Date().toISOString().slice(0, 10);
function once(key: string): boolean {
  try {
    const k = `pal.${key}`;
    if (localStorage.getItem(k) === today()) return false;
    localStorage.setItem(k, today());
    return true;
  } catch { return false; }
}

export function PalWatcher({ app, pages, watch, hidden, kind }: Props) {
  const pal = usePal();
  const asleep = useRef(false);
  const watchRef = useRef(watch);
  watchRef.current = watch;

  useEffect(() => { startPalEyes(); }, []);

  // Sahifa almashganda: kayfiyat va (kunda bir marta) salom gapi.
  useEffect(() => {
    const onRoute = () => {
      const id = location.hash.replace('#/', '').split(/[/?]/)[0] || Object.keys(pages)[0];
      const pg = pages[id];
      if (!pg) return;
      if (pg.say && once(`${app}.page.${id}`)) window.setTimeout(() => palSay(pg.say!, pg.mood), 900);
      else palMood(pg.mood, 2600);
    };
    onRoute();
    window.addEventListener('hashchange', onRoute);
    return () => window.removeEventListener('hashchange', onRoute);
  }, [app, pages]);

  // 40 soniya hech narsa qilinmasa — uxlaydi; tegilganda cho'chib uyg'onadi.
  useEffect(() => {
    let t = 0;
    const arm = () => {
      clearTimeout(t);
      if (asleep.current) {
        asleep.current = false;
        palMood('shock', 900);
      }
      t = window.setTimeout(() => { asleep.current = true; palMood('sleep'); }, 40_000);
    };
    arm();
    const evs = ['pointerdown', 'keydown', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, arm)); };
  }, []);

  // Vaziyatlarni kuzatish (eslatmalar, yangi signallar va h.k.).
  useEffect(() => {
    const check = () => {
      if (document.hidden) return;
      const line = watchRef.current?.();
      if (line && once(`${app}.say.${line.text}`)) palSay(line.text, line.mood ?? 'curious', 6500);
    };
    const first = window.setTimeout(check, 6000);
    const t = window.setInterval(check, 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [app]);

  return hidden ? null : <PalFlyer kind={kind} say={pal.say} sayId={pal.sayId} />;
}

const reduced = () => reducedMotion();

const TAPPABLE = 'button, a[href], [role="button"], input, textarea, select, label, .btn';
const BUBBLE_W = 240, BUBBLE_H = 74;

/** Maskot (va uning pufagi) egallaydigan joy — pozitsiya {x, y} uchun. */
function palRects(x: number, y: number, below: boolean) {
  const w = window.innerWidth;
  const bw = Math.min(BUBBLE_W, w - 32);
  const bx = x > w / 2 ? x + SIZE - bw : x;
  const bt = below ? y + 76 : y + SIZE - 76 - BUBBLE_H;
  return [
    { l: x, t: y, r: x + SIZE, b: y + SIZE },
    { l: bx, t: bt, r: bx + bw, b: bt + BUBBLE_H },
  ];
}

/** Ekrandagi bosiladigan narsalar bilan eng kam to'qnashadigan joy (hozirgi joy teng bo'lsa — o'zi). */
export function quietSpot(cur: { x: number; y: number }, home: { x: number; y: number }): { x: number; y: number; below: boolean } {
  const w = window.innerWidth, h = window.innerHeight;
  const targets: { l: number; t: number; r: number; b: number }[] = [];
  document.querySelectorAll<HTMLElement>(TAPPABLE).forEach((el) => {
    if (el.closest('.pal-fly')) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) return;
    targets.push({ l: r.left - 6, t: r.top - 6, r: r.right + 6, b: r.bottom + 6 });
  });
  const cost = (x: number, y: number, below: boolean) => {
    let c = 0;
    for (const a of palRects(x, y, below)) {
      if (a.t < 8 || a.l < 4 || a.r > w - 4 || a.b > h) c += 1e6;
      for (const t of targets) {
        const ix = Math.min(a.r, t.r) - Math.max(a.l, t.l), iy = Math.min(a.b, t.b) - Math.max(a.t, t.t);
        if (ix > 0 && iy > 0) c += ix * iy;
      }
    }
    return c;
  };
  const cands = [cur, home];
  for (let gy = 0; gy <= 24; gy++) for (let gx = 0; gx < 5; gx++) {
    cands.push({ x: 10 + (gx * (w - SIZE - 20)) / 4, y: 16 + (gy * Math.max(60, h - SIZE - 100)) / 24 });
  }
  let best = { ...cur, below: false }, bc = cost(cur.x, cur.y, false);
  for (const c of cands) for (const below of [false, true]) {
    const k = cost(c.x, c.y, below);
    if (k < bc - 1) { best = { x: c.x, y: c.y, below }; bc = k; }
  }
  return best;
}
const ARRIVE: PalMood[] = ['wink', 'love', 'curious', 'cheer', 'think', 'happy', 'listen', 'laugh', 'proud', 'star', 'cool', 'silly'];
const SIZE = 68;

/** Maskot ilova bo'ylab uchib yuradi: har bir necha soniyada yangi joyga egri yo'l bilan uchadi,
 *  yetib borgach biror hissiyot ko'rsatadi. Bosilsa — yordamchi ochiladi. Gap bo'lsa, joyida turib gapiradi. */
function PalFlyer({ kind, say, sayId }: { kind: PalKind; say: string | null; sayId: number }) {
  const still = reduced();
  const spot = () => {
    const w = window.innerWidth, h = window.innerHeight;
    return { x: 10 + Math.random() * Math.max(40, w - SIZE - 20), y: 96 + Math.random() * Math.max(60, h - SIZE - 300) };
  };
  const home = () => ({ x: window.innerWidth - SIZE - 14, y: window.innerHeight - SIZE - 150 });
  const [pos, setPos] = useState(home);
  const [flying, setFlying] = useState(false);
  const flyingRef = useRef(false);
  flyingRef.current = flying;
  const [left, setLeft] = useState(false);
  const [below, setBelow] = useState(false);
  const sayRef = useRef(say);
  sayRef.current = say;

  useEffect(() => {
    document.documentElement.classList.add('pal-fly-on');
    return () => document.documentElement.classList.remove('pal-fly-on');
  }, []);

  useEffect(() => {
    if (still) return;
    let t = 0;
    const hop = () => {
      t = window.setTimeout(() => {
        if (!document.hidden && !sayRef.current && !document.querySelector('.zy-card, .cb, .in')) {
          setPos((p) => {
            const n = Math.random() < 0.3 ? home() : spot();
            setLeft(n.x < p.x);
            return n;
          });
          setFlying(true);
          window.setTimeout(() => { setFlying(false); palMood(ARRIVE[Math.floor(Math.random() * ARRIVE.length)], 2600); }, 2300);
        }
        hop();
      }, 7000 + Math.random() * 6000);
    };
    hop();
    const onResize = () => setPos(home());
    window.addEventListener('resize', onResize);
    return () => { clearTimeout(t); window.removeEventListener('resize', onResize); };
  }, [still]);

  // Gapirishdan oldin: pufak tugma yoki havola ustiga tushmasin — bo'sh joyni tanlab, o'sha yerga uchib boradi.
  useEffect(() => {
    if (!say) return;
    setPos((p) => {
      const q = quietSpot(p, home());
      setBelow(q.below);
      const n = { x: q.x, y: q.y };
      if (n.x === p.x && n.y === p.y) return p;
      if (!still) {
        setLeft(n.x < p.x);
        setFlying(true);
        window.setTimeout(() => setFlying(false), 2300);
      }
      return n;
    });
    // Sahifa siljisa, ostidagi tugmalar ham siljiydi — pufak yo'qoladi.
    const off = () => palHush();
    window.addEventListener('scroll', off, { capture: true, passive: true, once: true });
    return () => window.removeEventListener('scroll', off, { capture: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sayId, !!say]);

  const [covered, setCovered] = useState(false);
  // Tasodifiy qiliqlar: tebranish, sakrash, aylanish, siqilish, raqs (Duolingo uslubi).
  const [fx, setFx] = useState('');
  useEffect(() => {
    if (still) return;
    const FX = ['wiggle', 'jump', 'spin', 'squish', 'dance', 'wave', 'clap', 'hug', 'point', 'shrug', 'flex', 'salute', 'bow', 'peek', 'hop', 'wave', 'jump'];
    let t = 0;
    const tick = () => {
      t = window.setTimeout(() => {
        if (!document.hidden && !flyingRef.current && !sayRef.current) {
          setFx(FX[Math.floor(Math.random() * FX.length)]);
          // Har qiliqqa tasodifiy yuz: 20 yuz × 17 harakat = 300+ xil holat.
          if (Math.random() < 0.75) palMood(PAL_FACES[Math.floor(Math.random() * 17)], 1900);
          window.setTimeout(() => setFx(''), 1700);
        }
        tick();
      }, 3200 + Math.random() * 3200);
    };
    tick();
    return () => clearTimeout(t);
  }, [still]);
  useEffect(() => {
    const id = window.setInterval(() => setCovered(!!document.querySelector('.zy-card, .cb, .in')), 400);
    return () => clearInterval(id);
  }, []);
  const open = () => { palHush(); setFx('squish'); window.setTimeout(() => (document.querySelector('.zy-launch') as HTMLElement | null)?.click(), 260); };
  const bubbleLeft = pos.x > window.innerWidth / 2;
  return createPortal(
    <div className={`pal-fly ${covered ? 'pal-covered' : ''} ${flying ? 'pal-flying' : fx ? `pal-fx-${fx}` : ''} ${left ? 'pal-left' : ''}`} style={{ transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)` }}>
      {say && (
        <button key={sayId} type="button" className={`pal-say ${bubbleLeft ? 'pal-say-l' : 'pal-say-r'}${below ? ' pal-say-below' : ''}`} onClick={open}>{say}</button>
      )}
      <button type="button" className="pal-fly-btn" onClick={open} aria-label="Yordamchini ochish">
        <span className="pal-fly-tilt"><Pal kind={kind} size={SIZE} /></span>
      </button>
    </div>,
    document.body,
  );
}
