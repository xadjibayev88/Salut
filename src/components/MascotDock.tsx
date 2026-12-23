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
const PAGE_LINE_MS = 900;
const TUCK_AFTER_PX = 24;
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

/** Sahifa aylantirilgach maskot chetga yarim yashirinadi, matn va tugmalarni to'smaydi. */
function useScrolled(page: string): boolean {
  const [down, setDown] = useState(false);
  useEffect(() => {
    const f = () => setDown(window.scrollY > TUCK_AFTER_PX);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, [page]);
  return down;
}

export function MascotDock({ page, pages, watch, onOpen, hidden }: Props) {
  const heroSeen = useHeroVisible(page);
  const tucked = useScrolled(page);
  const { say } = useMascot();
  const watchRef = useRef(watch);
  watchRef.current = watch;

  useEffect(() => {
    const line = pages[page];
    if (!line) return;
    const t = window.setTimeout(() => {
      if (!mascot.get().say && oncePerDay(`page.${page}`)) mascot.speak(line);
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

  if (hidden || heroSeen) return null;
  return (
    <div className={`dock ${say ? 'talks' : tucked ? 'tucked' : ''}`}>
      <Mascot3D emotion="auto" size={76} frame="full" talks="left" onTap={() => { mascot.speak(null); onOpen(); }} label={`${WHO.name}, yordamchini ochish`} />
    </div>
  );
}
