// Pastki menyu — ekran ustida suzuvchi panel. Faol bo'lim ostidagi tabletka yangi joyga sirpanadi
// (faqat transform — joylashuv qayta hisoblanmaydi, kuchsiz telefonda ham silliq).
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { haptic } from '../engine/haptic';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon: (on: boolean) => ReactNode;
}

const LABEL_PAD_PX = 12;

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

export function TabBar<T extends string>({ tabs, active, onSelect }: { tabs: readonly TabItem<T>[]; active: T; onSelect: (id: T) => void }) {
  const index = tabs.findIndex((t) => t.id === active);
  return (
    <>
      <i className="ui-dock-fade" aria-hidden="true" />
      <nav className="ui-dock" aria-label="Bo'limlar" style={{ '--tabs': tabs.length, '--i': Math.max(0, index) } as CSSProperties}>
        <span className={`ui-dock-pill ${index < 0 ? 'off' : ''}`} aria-hidden="true"><i /></span>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            className={`ui-tab ${i === index ? 'on' : ''}`}
            onClick={() => {
              haptic('light');
              onSelect(t.id);
            }}
            aria-current={i === index ? 'page' : undefined}
          >
            <span className="ui-tab-ico">{t.icon(i === index)}</span>
            <Label text={t.label} />
          </button>
        ))}
      </nav>
    </>
  );
}
