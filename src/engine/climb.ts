// Reytingda ko'tarilish: oxirgi ko'rilgan o'rin shu qurilmada saqlanadi. O'rin yaxshilangan bo'lsa, ro'yxat avval eski
// tartibda chiziladi, qatorim ko'ringach yangi joyiga siljiydi. Naqsh manbasi: 21ar/open-ui, shots 0877, 1410.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { uiMotionAllowed } from './motion';

const KEY = 'voila.climb';
const MOVE_MS = 600;
const HOLD_MS = 450;
type Row = { id: string; isMe?: boolean };

/** Mening qatorimni `rank`-o'ringa qo'yib beradi, qolganlar tartibi o'zgarmaydi. */
export function withMeAt<T extends Row>(rows: T[], rank: number): T[] {
  const me = rows.find((r) => r.isMe);
  if (!me) return rows;
  const rest = rows.filter((r) => r !== me);
  const at = Math.max(0, Math.min(rest.length, rank - 1));
  return [...rest.slice(0, at), me, ...rest.slice(at)];
}

/** Saqlangan yozuvdan eski o'rin: faqat shu hafta va shu liga uchun, faqat ko'tarilish bo'lsa. */
export function climbedFrom(raw: string | null, board: string, rank: number, size: number): number | null {
  try {
    const v = JSON.parse(raw ?? 'null') as { board?: string; rank?: number } | null;
    if (!v || v.board !== board || typeof v.rank !== 'number') return null;
    const old = Math.min(v.rank, size);
    return old > rank ? old : null;
  } catch {
    return null;
  }
}

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (board: string, rank: number) => { try { localStorage.setItem(KEY, JSON.stringify({ board, rank })); } catch { /* saqlanmasa — animatsiya bo'lmaydi */ } };

/** `ready` — serverdan haqiqiy ro'yxat kelgan. `hidden` — ro'yxatda ko'rinmaydigan birinchi o'rinlar soni (shohsupa). */
export function useClimb<T extends Row>(list: RefObject<HTMLElement>, rows: T[], board: string, ready: boolean, layout: string, hidden = 0) {
  const rank = rows.findIndex((r) => r.isMe) + 1;
  const [from, setFrom] = useState<number | null>(null);
  const [gained, setGained] = useState(0);
  const started = useRef('');
  useLayoutEffect(() => {
    if (!ready || !rank || rows.length < 2) return;
    if (started.current !== board) {
      started.current = board;
      const old = climbedFrom(read(), board, rank, rows.length);
      if (old) {
        if (uiMotionAllowed() && rank > hidden) setFrom(old);
        else setGained(old - rank);
      }
    }
    save(board, rank);
  }, [ready, rank, rows.length, board, hidden]);

  // Qatorim ekranda ko'ringandan keyin siljiydi — aks holda foydalanuvchi hech narsa ko'rmay qoladi.
  useEffect(() => {
    if (from === null) return;
    const me = list.current?.querySelector('.me');
    const done = () => { setGained(Math.max(0, from - rank)); setFrom(null); };
    if (!me || typeof IntersectionObserver === 'undefined') { done(); return; }
    let t = 0;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(t);
      if (e.isIntersecting) t = window.setTimeout(done, HOLD_MS);
    }, { threshold: 0.9 });
    io.observe(me);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [from, rank, list]);

  const shown = from === null ? rows : withMeAt(rows, from);

  // Tartib o'zgarganda (ko'tarilish yoki jonli yangilanish) har qator eski joyidan yangisiga siljiydi.
  const order = `${layout}|${shown.map((r) => r.id).join()}`;
  const last = useRef<{ order: string; layout: string; top: Map<string, number> } | null>(null);
  useLayoutEffect(() => {
    // Yashirin tabda o'lcham yo'q: keyingi ko'rinishda noldan boshlanadi.
    if (!list.current?.offsetParent) { last.current = null; return; }
    const els = [...(list.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [])];
    const top = new Map(els.map((el) => [el.dataset.id!, el.offsetTop]));
    const prev = last.current;
    last.current = { order, layout, top };
    if (!prev || prev.layout !== layout || prev.order === order || !uiMotionAllowed()) return;
    for (const el of els) {
      const was = prev.top.get(el.dataset.id!);
      const dy = was === undefined ? 0 : was - el.offsetTop;
      if (!dy || !el.animate) continue;
      const me = el.classList.contains('me');
      if (me) el.classList.add('climbing');
      const a = el.animate([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: MOVE_MS, easing: 'cubic-bezier(.16, 1, .3, 1)' });
      if (me) a.onfinish = a.oncancel = () => el.classList.remove('climbing');
    }
  }, [order, layout, list]);

  return { shown, gained };
}
