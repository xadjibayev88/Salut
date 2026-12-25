// Yuqori panel belgilari. Tanga, olov, baliqcha va chaqmoq — 3D render (tools/hud3d → public/hud), ranglar MOTION.md dan.
// Tinch holatda qimirlamaydi: harakat faqat `play` qiymati o'zgarganda (hisob oshdi yoki kamaydi) bir marta o'ynaydi.

import { useEffect, useState } from 'react';
import { thrifty, whenCalm } from '../engine/calm';

/** Dumaloq Fransiya bayrog'i nishoni, ustida shisha yaltirog'i. */
export function FlagIcon() {
  return (
    <svg className="tbi tbi-flag" viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
      <defs>
        <clipPath id="tbi-flag-clip">
          <circle cx="14" cy="14" r="11.5" />
        </clipPath>
        <linearGradient id="tbi-flag-gloss" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath="url(#tbi-flag-clip)">
        <rect x="0" y="0" width="10.5" height="28" fill="#2B59E0" />
        <rect x="10.5" y="0" width="7" height="28" fill="#F8FAFF" />
        <rect x="17.5" y="0" width="10.5" height="28" fill="#EF3B4B" />
        <ellipse cx="14" cy="7" rx="11" ry="6" fill="url(#tbi-flag-gloss)" />
      </g>
      <circle cx="14" cy="14" r="12.25" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth="1.5" />
    </svg>
  );
}

type Hud = 'coin' | 'flame' | 'fish' | 'bolt';

/** Lentalar (har biri 28 kadr, 50–90 KB) birinchi ekran tinchigach yuklanadi; shungacha bitta kadr turadi. */
const strips = new Map<Hud, Promise<boolean>>();
const strip = (name: Hud) => {
  let p = strips.get(name);
  if (!p) {
    p = new Promise<boolean>((ok) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => { strips.delete(name); ok(false); }; im.src = `./hud/${name}.webp`; });
    strips.set(name, p);
  }
  return p;
};

/** `play` berilsa — ko'p kadrli lenta: ochilganda va qiymat o'zgarganda bir marta o'ynaydi. Berilmasa — bitta kadr. */
function Icon3D({ name, off = false, play }: { name: Hud; off?: boolean; play?: number }) {
  const [ready, setReady] = useState(false);
  const wants = play !== undefined && !off;
  useEffect(() => {
    if (!wants || ready || thrifty()) return;
    let on = true;
    const cancel = whenCalm(() => void strip(name).then((ok) => { if (on && ok) setReady(true); }));
    return () => { on = false; cancel(); };
  }, [wants, ready, name]);
  const live = wants && ready;
  const src = `./hud/${name}${off ? '-off' : ''}${live ? '' : '-1'}.webp`;
  return (
    <span className={`tbi ic3 tbi-${name} ${live ? 'live' : ''} ${off ? 'off' : ''}`} aria-hidden="true">
      <i key={play} style={{ backgroundImage: `url("${src}")` }} />
    </span>
  );
}

/** Oltin tanga: ikki tomonida Vivi. */
export const CoinIcon = ({ play }: { play?: number }) => <Icon3D name="coin" play={play} />;
/** Baliqcha (Vivi'ning «joni»); tugasa — rangsiz. */
export const FishIcon = ({ full = true, play }: { full?: boolean; play?: number }) => <Icon3D name="fish" off={!full} play={play} />;
/** Seriya olovi: bugun mashq qilinmagan bo'lsa — hali yonmagan. */
export const FlameIcon = ({ on, play }: { on: boolean; play?: number }) => <Icon3D name="flame" off={!on} play={play} />;
/** Ikki barobar XP chaqmog'i. */
export const BoltIcon = ({ play }: { play?: number }) => <Icon3D name="bolt" play={play} />;
