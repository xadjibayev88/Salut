// Pastki menyu — suyuq shisha (egasi 2026-12-26, Apexory bilan bir xil harakat). Tanlangan joydagi tomchi yangi bo'limga cho'zilib oqib
// boradi, barmoqni menyu bo'ylab surib ham bo'lim tanlanadi. `drop` li joyda jonli tomchi turadi: bosilsa Vivi bilan ovozli suhbat
// ochiladi (screens/voice). Tomchi doim o'rtada: Mashq va Turnir orasida (egasi 2026-12-27). Ko'rinishi: ui/shell.css.
import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { reducedMotion } from '../engine/reduce-motion';
import { haptic } from '../engine/tgui';
import { DockDrop } from '../ui/Drop';
import { useLens } from '../ui/lens';
import { usePressOpen } from '../voice/usePressOpen';
import { placeOf, slotAt, type Slot } from './dockSlots';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon: (on: boolean) => ReactNode;
  /** Jonli tomchi: bo'lim emas, ovozli suhbatni ochadi. */
  drop?: boolean;
}

const LABEL_PAD_PX = 4;
/** Shuncha piksel yonga surilsa — bosish emas, tomchini sudrash. */
const DRAG_PX = 9;

/** Bo'lim nomi. Tarjimada uzun bo'lsa («Tournament», «Упражнение») kesilmaydi — sig'adigan darajada kichrayadi. */
function Label({ text }: { text: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    const box = el?.closest('button');
    if (!el || !box) return;
    const fit = () => { el.style.transform = el.offsetWidth ? `scale(${Math.min(1, (box.clientWidth - LABEL_PAD_PX) / el.offsetWidth)})` : ''; };
    const ro = new ResizeObserver(fit); // tarjima matnni almashtirganda ham o'lchaydi
    ro.observe(el);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return <small ref={ref}>{text}</small>;
}

const move3 = (s: Slot, w: number) => `${s.c - w / 2}px 0`;

export function TabBar<T extends string>({ tabs, active, onSelect }: { tabs: readonly TabItem<T>[]; active: T; onSelect: (id: T) => void }) {
  const idx = tabs.findIndex((t) => t.id === active);
  const glass = useLens<HTMLElement>();
  const nav = useRef<HTMLElement | null>(null);
  const setNav = useCallback((el: HTMLElement | null) => { nav.current = el; glass(el); }, [glass]);
  const pill = useRef<HTMLSpanElement>(null);
  const slots = useRef<Slot[]>([]);
  const was = useRef(idx), now = useRef(idx);
  now.current = idx;
  const grab = useRef<{ x: number; id: number; on: boolean; at: number } | null>(null);
  const swallow = useRef(false);
  const ai = usePressOpen(() => { const t = tabs.find((x) => x.drop); if (t) onSelect(t.id); });

  /** Belgi tanlangan tugma ostiga aynan o'lchamida turadi. */
  const rest = useCallback(() => {
    const el = pill.current, s = slots.current[now.current];
    if (!el || !s) return;
    el.style.width = `${s.w}px`;
    el.style.translate = move3(s, s.w);
  }, []);
  useLayoutEffect(() => {
    const box = nav.current;
    if (!box) return;
    const measure = () => {
      slots.current = Array.from(box.querySelectorAll<HTMLElement>('.ui-tab')).map((b) => ({ c: b.offsetLeft + b.offsetWidth / 2, w: b.offsetWidth }));
      if (!grab.current?.on) rest();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [rest, tabs.length]);

  useLayoutEffect(() => {
    const el = pill.current, a = was.current, S = slots.current;
    was.current = idx;
    if (idx >= 0) rest();
    if (!el || !S.length || a === idx || a < 0 || idx < 0 || reducedMotion()) return;
    const from = el.dataset.from ? Number(el.dataset.from) : a; // sudrab kelingan bo'lsa — barmoq qo'ygan joydan
    delete el.dataset.from;
    const A = slotAt(S, from), B = S[idx], d = B.c - A.c, far = Math.abs(d) / 64, w = B.w;
    if (Math.abs(d) < 1) return;
    const at = (k: number) => move3({ c: A.c + d * k, w }, w);
    el.animate(
      [
        { translate: at(0), scale: `${A.w / w} 1`, easing: 'cubic-bezier(.4, 0, .6, 1)' },
        { translate: at(0.52), scale: `${1 + Math.min(0.62, far * 0.24)} .74`, offset: 0.36, easing: 'cubic-bezier(.2, .7, .3, 1)' },
        { translate: `${B.c - w / 2 + Math.sign(d) * 3}px 0`, scale: '.93 1.07', offset: 0.7, easing: 'ease-in-out' },
        { translate: at(1), scale: '1 1' },
      ],
      { duration: 440 + Math.min(4, far) * 40 },
    );
  }, [idx, rest]);

  const down = (e: PointerEvent) => { if (e.isPrimary && !e.button) grab.current = { x: e.clientX, id: e.pointerId, on: false, at: Math.max(0, idx) }; };
  const move = (e: PointerEvent) => {
    const g = grab.current, el = pill.current, box = nav.current;
    if (!g || !el || !box || g.id !== e.pointerId) return;
    if (!g.on) {
      if (Math.abs(e.clientX - g.x) < DRAG_PX) return;
      g.on = true;
      ai.cancel();
      box.setPointerCapture(e.pointerId);
      box.classList.add('drag');
    }
    const at = placeOf(slots.current, e.clientX - box.getBoundingClientRect().left);
    if (Math.round(at) !== Math.round(g.at)) haptic();
    g.at = at;
    el.style.translate = move3(slotAt(slots.current, at), el.offsetWidth);
  };
  const up = (e: PointerEvent) => {
    const g = grab.current, el = pill.current;
    grab.current = null;
    if (!g?.on || !el || !nav.current) return;
    nav.current.classList.remove('drag');
    swallow.current = true;
    window.setTimeout(() => { swallow.current = false; }, 60);
    const to = e.type === 'pointercancel' ? idx : Math.round(g.at);
    if (to === idx || to < 0 || tabs[to].drop) {
      const back = el.style.translate;
      rest();
      el.animate([{ translate: back, scale: '1.08 1.12' }, { translate: el.style.translate, scale: '1 1' }], { duration: 380, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    } else el.dataset.from = String(g.at);
    if (to !== idx && to >= 0) onSelect(tabs[to].id);
  };

  return (
    <nav
      ref={setNav} className="ui-dock" aria-label="Bo'limlar"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClickCapture={(e) => { if (swallow.current) { e.stopPropagation(); e.preventDefault(); } }}
    >
      <span ref={pill} className={`ui-dock-pill ${idx < 0 ? 'off' : ''}`} aria-hidden="true" />
      {tabs.map((t, i) => t.drop ? (
        <button key={t.id} type="button" className={`ui-tab ui-tab-ai ${ai.swell ? 'swell' : ''}`} aria-label="Vivi bilan ovozli suhbat" {...ai.press}>
          <DockDrop />
          <Label text={t.label} />
        </button>
      ) : (
        <button key={t.id} type="button" className={`ui-tab ${i === idx ? 'on' : ''}`} aria-current={i === idx ? 'page' : undefined} onClick={() => { haptic('light'); onSelect(t.id); }}>
          <span className="ui-tab-ico">{t.icon(i === idx)}</span>
          <Label text={t.label} />
        </button>
      ))}
    </nav>
  );
}
