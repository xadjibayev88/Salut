// Burchakdagi maskot: yordamchini ochadi, sahifa va vaziyatga qarab qisqa gap aytadi. Joyidan qo'zg'almaydi, ishora tugagach tinch turadi.
import { useEffect, useRef, useState } from 'react';
import { mascot, Mascot3D, useMascot, WHO, type MascotEvent } from '../mascot3d';

export type DockLine = { text: string; event?: MascotEvent };
type Props = {
  page: string;
  /** Sahifaga birinchi kirganda (kuniga bir marta) aytiladigan gap. */
  pages: Partial<Record<string, string>>;
  watch: () => DockLine | null;
  onOpen: () => void;
  hidden?: boolean;
};

const FIRST_CHECK_MS = 6000;
const CHECK_MS = 60_000;
const PAGE_LINE_MS = 1600;
const ROUTE_LOOKS_MS = [900, 2400] as const;
const TUCK_AFTER_PX = 24;
const SIZE = 72;
/** Gap pufakchasi egallaydigan joy (maskotning chap tomoni), maskot kengligi ulushida. */
const BUBBLE_COLUMNS = [-0.8, -1.5, -2.2, -2.9] as const;
const BUBBLE_ROWS = [0.35, 0.7, 1.05, 1.4, 1.75];
const HERO_TRIES = 8;
const HERO_RETRY_MS = 250;

function oncePerDay(id: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const k = `mascot.said.${id}`;
    if (localStorage.getItem(k) === day) return false;
    localStorage.setItem(k, day);
    return true;
  } catch {
    return false;
  }
}

/** Sahifada katta maskot ([data-mascot-hero]) ko'rinib turganda burchakdagisi yashirinadi: bir ekranda bitta Vivi. */
function useHeroVisible(page: string): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    let tries = HERO_TRIES;
    let timer = 0;
    // Sahifa kodi keyinroq yuklanishi mumkin: katta maskot chiqquncha bir necha marta qaraymiz.
    const find = () => {
      const el = document.querySelector('.tab-pane:not([hidden]) [data-mascot-hero]');
      if (el) return io.observe(el);
      setSeen(false);
      if (tries-- > 0) timer = window.setTimeout(find, HERO_RETRY_MS);
    };
    find();
    return () => { clearTimeout(timer); io.disconnect(); };
  }, [page]);
  return seen;
}

type Rest = '' | 'away' | 'tucked';
/** Pastga o'qiyotganda chetga chekinadi, tepaga qaytilganda ko'rinadi. Ostida tugma, havola yoki matn qolsa — butunlay chekinadi. */
function useRest(page: string): { rest: Rest; crowd: boolean } {
  const [away, setAway] = useState(false);
  const [tuck, setTuck] = useState(false);
  const [crowd, setCrowd] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let t = 0;
    let late = 0;
    setAway(false);
    const look = () => {
      const x = document.documentElement.clientWidth - SIZE * 0.62;
      const top = document.querySelector('.ui-dock')?.getBoundingClientRect().top || innerHeight;
      const words = (e: Element) => !!e.closest('.content') && [...e.childNodes].some((n) => n.nodeType === 3 && !!n.nodeValue?.trim());
      const busy = (e: Element) => { if (words(e)) return true; const b = e.closest('button, a, input, select, [role=tab]'); return !!b && !b.closest('.dock') && !!b.closest('.content'); };
      const taken = (dx: readonly number[], rows = [0.25, 0.6, 0.9]) => rows.some((k) => dx.some((d) => document.elementsFromPoint(x + d * SIZE, top - SIZE * k).some(busy)));
      setTuck(taken([-0.3, 0, 0.3]));
      setCrowd(taken(BUBBLE_COLUMNS, BUBBLE_ROWS));
    };
    const later = (ms: number) => { clearTimeout(t); t = window.setTimeout(look, ms); };
    const route = () => { later(ROUTE_LOOKS_MS[0]); clearTimeout(late); late = window.setTimeout(look, ROUTE_LOOKS_MS[1]); };
    const scroll = () => {
      later(180);
      const y = window.scrollY;
      if (Math.abs(y - last) < TUCK_AFTER_PX) return;
      setAway(y > last && y > 120);
      last = y;
    };
    route();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', route);
    document.addEventListener('click', route, { passive: true });
    return () => { clearTimeout(t); clearTimeout(late); window.removeEventListener('scroll', scroll); window.removeEventListener('resize', route); document.removeEventListener('click', route); };
  }, [page]);
  return { rest: away ? 'away' : tuck ? 'tucked' : '', crowd };
}

export function MascotDock({ page, pages, watch, onOpen, hidden }: Props) {
  const heroSeen = useHeroVisible(page);
  const { rest, crowd } = useRest(page);
  const { say } = useMascot();
  const quietRef = useRef(false);
  quietRef.current = !!rest || crowd;
  const watchRef = useRef(watch);
  watchRef.current = watch;

  useEffect(() => {
    const line = pages[page];
    if (!line) return;
    const t = window.setTimeout(() => {
      if (!mascot.get().say && !quietRef.current && oncePerDay(`page.${page}`)) mascot.speak(line);
    }, PAGE_LINE_MS);
    return () => clearTimeout(t);
  }, [page, pages]);

  useEffect(() => {
    const check = () => {
      if (document.hidden || mascot.get().say) return;
      const line = watchRef.current();
      if (!line || !oncePerDay(`watch.${line.event ?? line.text}`)) return;
      if (line.event) mascot.emit(line.event, { say: line.text });
      else mascot.speak(line.text);
    };
    const first = window.setTimeout(check, FIRST_CHECK_MS);
    const every = window.setInterval(check, CHECK_MS);
    return () => { clearTimeout(first); clearInterval(every); };
  }, []);

  // Ostida tugma yoki yozuv bo'lsa gap pufakchasi chiqmaydi: kartalar va tugmalarni to'smaydi.
  const talking = !!say && rest !== 'tucked' && !crowd;
  if (hidden || heroSeen) return null;
  return (
    <div className={`dock ${talking ? 'talks' : rest}`}>
      <Mascot3D emotion="auto" size={SIZE} frame="full" talks={talking ? 'left' : false} onTap={() => { mascot.speak(null); onOpen(); }} label={`${WHO.name}, yordamchini ochish`} />
    </div>
  );
}
