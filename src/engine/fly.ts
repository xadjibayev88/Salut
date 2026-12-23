// Uchib chiqadigan mukofot: «+10 XP» yozuvi yoki tangalar manbadan nishonga (masalan, yuqori satrdagi hisobga) uchadi.
// Alohida qatlamda, faqat transform/opacity (WAAPI) — ilova daraxtiga tegmaydi va qayta joylashtirmaydi.
import { uiMotionAllowed } from './motion';

const EASE = 'cubic-bezier(.16, 1, .3, 1)';
const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

function spawn(cls: string, at: { x: number; y: number }, html = ''): HTMLElement {
  const el = document.createElement('span');
  el.className = `ui-fly ${cls}`;
  el.dataset.noI18n = '';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = html;
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y}px`;
  document.body.appendChild(el);
  return el;
}

/** «+N XP» manbadan yuqoriga suzib chiqadi va so'nadi. */
export function flyXp(xp: number, from: Element | null | undefined): void {
  if (!from || xp <= 0 || !uiMotionAllowed() || !document.body.animate) return;
  const el = spawn('xp', center(from.getBoundingClientRect()), `+${xp} XP`);
  el.animate(
    [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(.7)' },
      { opacity: 1, transform: 'translate(-50%, -130%) scale(1)', offset: 0.35 },
      { opacity: 1, transform: 'translate(-50%, -170%) scale(1)', offset: 0.7 },
      { opacity: 0, transform: 'translate(-50%, -260%) scale(.95)' },
    ],
    { duration: 1100, easing: EASE },
  ).onfinish = () => el.remove();
}

/** Tangalar manbadan `target` ga uchadi; tugagach nishon bir marta yengil kattalashadi. */
export function flyCoins(amount: number, from: Element | null | undefined, target = '[data-coins]'): void {
  if (!from || amount <= 0 || !uiMotionAllowed() || !document.body.animate) return;
  const a = center(from.getBoundingClientRect());
  const goal = [...document.querySelectorAll(target)].find((e) => e.getBoundingClientRect().width > 0);
  const b = goal ? center(goal.getBoundingClientRect()) : { x: a.x, y: a.y - 160 };
  const n = Math.min(8, Math.max(3, Math.round(amount / 5)));
  for (let i = 0; i < n; i++) {
    const el = spawn('coin', a);
    const side = (i - (n - 1) / 2) * 16;
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(.5)' },
        { opacity: 1, transform: `translate(calc(-50% + ${side}px), calc(-50% - 34px)) scale(1)`, offset: 0.35 },
        { opacity: 1, transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(.6)`, offset: 0.95 },
        { opacity: 0, transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(.5)` },
      ],
      { duration: 850, delay: i * 45, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'backwards' },
    );
    anim.onfinish = () => {
      el.remove();
      if (i === n - 1) goal?.animate([{ transform: 'none' }, { transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 320, easing: EASE });
    };
  }
}
