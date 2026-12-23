// Liga nishoni: qirrali tosh, tungi hoshiya va dafna. Har liganing o'z shakli va belgisi bor,
// liga ko'tarilgan sari dafna barglari ko'payadi, eng yuqorisida toj. Yorug'lik doim yuqori chapdan tushadi.
import { useId } from 'react';
import { LEAGUES } from '../engine/game';
import { Ic, type IconName } from './Icons';

type Pt = [number, number];
const GLYPH: readonly IconName[] = ['leaf', 'medal', 'gift', 'star', 'shield', 'bolt', 'target', 'heart', 'sparkle', 'crown'];
const LEAVES = [0, 2, 3, 4, 4, 5, 5, 6, 6, 7];
const NIGHT = '#0D0923';
const LOCKED = { color: '#7D78A6', color2: '#D3CFEA' };

const ring = (n: number, r: number, turn = 0, rx = r): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * rx, Math.sin(a) * r];
  });

/** Tosh shakllari — markaz (0, 0), radius taxminan 36. */
const SHAPES: Pt[][] = [
  ring(12, 34, 0.5),
  [[-19, -34], [19, -34], [33, -24], [33, 6], [20, 26], [0, 37], [-20, 26], [-33, 6], [-33, -24]],
  ring(6, 38),
  ring(8, 37, 0.5),
  [[0, -39], [23, -25], [35, 0], [23, 25], [0, 39], [-23, 25], [-35, 0], [-23, -25]],
  [[-17, -38], [17, -38], [30, -25], [30, 25], [17, 38], [-17, 38], [-30, 25], [-30, -25]],
  ring(10, 39, 0.5, 34),
  [[-20, -33], [0, -26], [20, -33], [36, -17], [34, 6], [0, 38], [-34, 6], [-36, -17]],
  [[-21, -32], [21, -32], [38, -11], [19, 17], [0, 38], [-19, 17], [-38, -11]],
  Array.from({ length: 16 }, (_, i): Pt => {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 31 : 40;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }),
];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};
const hex = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const pts = (p: Pt[], k = 1) => p.map(([x, y]) => `${(x * k).toFixed(1)},${(y * k).toFixed(1)}`).join(' ');

/** Qirraning rangi: yorug'likka qaragani oqaradi, teskarisi to'qlashadi. */
function facet(a: Pt, b: Pt, light: string, deep: string): string {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  let nx = b[1] - a[1];
  let ny = a[0] - b[0];
  if (nx * mx + ny * my < 0) [nx, ny] = [-nx, -ny];
  const s = (nx * -0.5 + ny * -0.86) / (Math.hypot(nx, ny) || 1);
  return s > 0 ? mix(hex(deep, light, 0.7), '#ffffff', s * 0.62) : mix(hex(deep, light, 0.45), NIGHT, -s * 0.5);
}

export function LeagueBadge({ tier, size, locked = false, live = false }: { tier: number; size: number; locked?: boolean; live?: boolean }) {
  const id = `lb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { color, color2 } = locked ? LOCKED : LEAGUES[tier];
  const gem = SHAPES[tier] ?? SHAPES[0];
  const table = 0.66;
  const leaves = LEAVES[tier] ?? 0;
  return (
    <span className={`ui-crest ${live ? 'live' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="-60 -60 120 120" width={size} height={size}>
        <defs>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={locked ? '#C9C4E6' : '#A594FF'} />
            <stop offset="1" stopColor={locked ? '#8E88B8' : '#7BA2FF'} />
          </linearGradient>
          <linearGradient id={`${id}t`} x1="0" y1="0" x2=".5" y2="1">
            <stop offset="0" stopColor={hex(color, color2, 0.18)} />
            <stop offset="1" stopColor={hex(color, NIGHT, 0.46)} />
          </linearGradient>
          <clipPath id={`${id}c`}><polygon points={pts(gem)} /></clipPath>
        </defs>
        {/* Dafna: pastdan yuqoriga ikki yon bo'ylab */}
        <g fill={`url(#${id}r)`}>
          {[1, -1].map((side) =>
            Array.from({ length: leaves }, (_, i) => {
              const a = 74 - i * 19;
              const r = 50;
              const x = Math.cos((a * Math.PI) / 180) * r;
              const y = Math.sin((a * Math.PI) / 180) * r;
              return <path key={`${side}${i}`} d="M0 9 C-6 4 -5.5 -4 0 -10 C5.5 -4 6 4 0 9 Z" transform={`scale(${side} 1) translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a - 90 + 112).toFixed(0)}) scale(${(1 - i * 0.05).toFixed(2)})`} />;
            }),
          )}
        </g>
        {/* Tungi hoshiya */}
        <polygon points={pts(gem, 1.14)} fill={locked ? '#5B5685' : NIGHT} stroke={`url(#${id}r)`} strokeWidth="2.4" strokeLinejoin="round" />
        {/* Qirralar */}
        {gem.map((p, i) => {
          const q = gem[(i + 1) % gem.length];
          const f = facet(p, q, color2, color);
          return <polygon key={i} points={pts([p, q, [q[0] * table, q[1] * table], [p[0] * table, p[1] * table]])} fill={f} stroke={f} strokeWidth=".5" strokeLinejoin="round" />;
        })}
        {/* Yuza va undagi yorug'lik */}
        <polygon points={pts(gem, table)} fill={`url(#${id}t)`} stroke="rgba(255,255,255,.5)" strokeWidth="1" strokeLinejoin="round" />
        <g clipPath={`url(#${id}c)`}>
          <polygon points="-44,-44 14,-44 -44,20" fill="#fff" opacity=".13" />
          {live && <polygon className="ui-crest-shine" points="-12,-50 6,-50 -10,50 -28,50" fill="#fff" opacity=".42" />}
        </g>
        {tier === 9 && <path d="M-15 -42 L-19 -57 L-8.5 -50 L0 -59 L8.5 -50 L19 -57 L15 -42 Z" fill={`url(#${id}r)`} stroke={locked ? '#5B5685' : NIGHT} strokeWidth="2" strokeLinejoin="round" />}
      </svg>
      <b><Ic name={GLYPH[tier] ?? 'crown'} size={Math.round(size * 0.27)} /></b>
      {locked && <i><Ic name="lock" size={13} /></i>}
    </span>
  );
}
