// O'yinlarning umumiy qismlari: to'liq ekran, boshlash oynasi, yurakchalar, natija va kadr sikli.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Confetti } from '../components/Confetti';
import { Ic, type IconName } from '../components/Icons';
import { setImmersive } from '../engine/ads';
import type { MicError } from '../engine/voice/mic';
import { LIVES, type AWord, type GameId } from './core';
import { APP, Buddy, hush, say, type Host, type Mood } from './host';

/** Kadr sikli: `dt` ms (eng ko'pi 60 — ilova orqa fonda qolsa o'yin sakrab ketmaydi). */
export function useLoop(on: boolean, step: (dt: number) => void) {
  const fn = useRef(step);
  fn.current = step;
  useEffect(() => {
    if (!on) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(60, now - last));
      last = now;
      if (!document.hidden) fn.current(dt);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on]);
}

/** Kechiktirilgan ishlar: ekran yopilsa hammasi bekor bo'ladi. */
export function useLater() {
  const ids = useRef(new Set<number>());
  useEffect(() => { const s = ids.current; return () => s.forEach((t) => clearTimeout(t)); }, []);
  return useRef((f: () => void, ms: number) => { const t = window.setTimeout(() => { ids.current.delete(t); f(); }, ms); ids.current.add(t); }).current;
}

export const useReact = () => {
  const [r, set] = useState<{ mood: Mood; key: number }>();
  return [r, useRef((mood: Mood) => set((o) => ({ mood, key: (o?.key ?? 0) + 1 }))).current] as const;
};

export function Hearts({ left }: { left: number }) {
  return (
    <span className="ar-hearts" role="img" aria-label={`${left} ta jon`}>
      {Array.from({ length: LIVES }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width="20" height="20" className={i < left ? '' : 'off'} aria-hidden="true"><path d="M12 20.4S3.6 15.2 3.6 9.2A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.4 2.6c0 6-8.4 11.2-8.4 11.2z" /></svg>
      ))}
    </span>
  );
}

/** To'liq ekran. Pastki menyu va reklama yashiriladi; Escape — chiqish. */
export function Stage({ id, title, hud, onExit, children }: { id: GameId; title: string; hud?: ReactNode; onExit: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const exit = useRef(onExit);
  exit.current = onExit;
  useEffect(() => {
    setImmersive(true);
    const back = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') exit.current(); };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); setImmersive(false); hush(); back?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className={`ar ar-${id}`} ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}>
      <header className="ar-top">
        <button type="button" className="ar-x" onClick={onExit} aria-label="Yopish"><Ic name="close" size={22} /></button>
        <div><b>{title}</b>{hud && <span className="ar-hud">{hud}</span>}</div>
        <i />
      </header>
      {children}
    </div>,
    document.body,
  );
}

export interface Rule { icon: IconName; text: string }
export function Intro({ title, sub, rules, best, unit, demo, onPlay, children, label = "O'ynash" }: { title: string; sub: string; rules: Rule[]; best: number; unit?: string; demo: ReactNode; onPlay: () => void; children?: ReactNode; label?: string }) {
  return (
    <div className="ar-intro">
      <div className="ar-demo" aria-hidden="true">{demo}</div>
      <section className="ar-sheet">
        <h2>{title}</h2>
        <p>{sub}</p>
        <ul>
          {rules.map((r) => <li key={r.text}><Ic name={r.icon} size={20} /><span>{r.text}</span></li>)}
          <li className="ar-best"><Ic name="trophy" size={20} />{best > 0 ? <span>Rekord: <b>{best}</b>{unit && <> {unit}</>}</span> : <span>Hali rekord yo'q. Birinchisini qo'ying!</span>}</li>
        </ul>
        {children}
        <button type="button" className="ar-btn" onClick={onPlay}><Ic name="play" size={20} />{label}</button>
      </section>
    </div>
  );
}

export interface Outcome { score: number; right: number; missed?: AWord[]; lines?: { label: string; value: string }[]; title?: string; sub?: string; extra?: ReactNode; /** Hech narsa o'lchanmadi: rekord ham, XP ham yozilmaydi. */ void?: boolean }
export function Result({ id, host, out, unit, onAgain, onExit }: { id: GameId; host: Host; out: Outcome; unit?: string; onAgain: () => void; onExit: () => void }) {
  const [r, setR] = useState<{ xp: number; best: number; fresh: boolean } | null>(null);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const old = host.record(id).best;
    const fresh = !out.void && out.score > old;
    setR({ xp: out.void ? 0 : host.finish(id, out.score, out.right), best: Math.max(old, out.void ? 0 : out.score), fresh });
    if (fresh) host.sfx('complete');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null;
  const missed = [...new Map((out.missed ?? []).map((w) => [w.w, w])).values()].slice(0, 8);
  return (
    <div className="ar-end">
      {r.fresh && <Confetti />}
      <div className="ar-end-in">
        <Buddy mood="rest" react={{ mood: r.fresh ? 'win' : out.right > 0 ? 'happy' : 'cheer', key: 1 }} size={148} />
        <h2>{out.title ?? (r.fresh ? 'Yangi rekord!' : out.right > 0 ? "Zo'r o'yin!" : 'Yana bir urinib ko‘ring')}</h2>
        {out.sub && <p>{out.sub}</p>}
        {!out.void && <div className="ar-score"><strong>{out.score}</strong><span>{unit ?? 'ball'}</span></div>}
        <dl className="ar-lines">
          {out.lines?.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{l.value}</dd></div>)}
          {!out.void && <div><dt>Rekord</dt><dd>{r.best}</dd></div>}
          {!out.void && r.xp > 0 && <div className="xp"><dt>XP</dt><dd>+{r.xp}</dd></div>}
        </dl>
        {!out.void && r.xp === 0 && out.right > 0 && <p className="ar-small">Bugungi o'yin XP'si to'lgan. Rekord baribir yoziladi.</p>}
        {missed.length > 0 && (
          <section className="ar-missed">
            <h3>Shu so'zlarni takrorlang</h3>
            {missed.map((w) => (
              <button key={w.w} type="button" onClick={() => say(w.w)} aria-label={`Eshitish: ${w.w}`}><Ic name="speaker" size={20} /><b data-no-i18n>{w.w}</b><span data-no-i18n>{w.m}</span></button>
            ))}
          </section>
        )}
        {out.extra}
      </div>
      <footer><button type="button" className="ar-btn ghost" onClick={onExit}>O'yinlarga</button><button type="button" className="ar-btn" onClick={onAgain}><Ic name="refresh" size={20} />Yana o'ynash</button></footer>
    </div>
  );
}

const MIC: Record<MicError, string> = {
  denied: "Mikrofonga ruxsat berilmadi. Sozlamalarda shu ilova uchun mikrofonni yoqing va qayta urinib ko'ring.",
  blocked: "Mikrofonga ruxsat berilmadi. Sozlamalarda shu ilova uchun mikrofonni yoqing va qayta urinib ko'ring.",
  notfound: "Mikrofon topilmadi. Uni ulang va qayta urinib ko'ring.",
  busy: "Mikrofon boshqa ilovada band. Uni yoping va qayta urinib ko'ring.",
  unsupported: "Bu brauzer mikrofonni qo'llamaydi. Chrome yoki Safari'da ochib ko'ring.",
};
export function MicFail({ code, onRetry, onExit }: { code: MicError; onRetry: () => void; onExit: () => void }) {
  return (
    <div className="ar-end"><div className="ar-end-in mid"><Buddy mood="rest" size={148} /><h2>Mikrofon kerak</h2><p>{MIC[code] ?? MIC.unsupported}</p></div>
      <footer><button type="button" className="ar-btn ghost" onClick={onExit}>O'yinlarga</button><button type="button" className="ar-btn" onClick={onRetry}>Qayta urinish</button></footer>
    </div>
  );
}

/** Mikrofon darajasi: nuqtalar ovozga qarab ko'tariladi (haqiqiy daraja). */
export function Dots({ level }: { level: () => number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLoop(true, () => { const l = level(); ref.current?.childNodes.forEach((n, i) => { (n as HTMLElement).style.transform = `scaleY(${(1 + l * [2, 3.4, 4.4, 3, 1.8][i]).toFixed(2)})`; }); });
  return <span className="ar-dots" ref={ref} aria-hidden="true"><i /><i /><i /><i /><i /></span>;
}
export const Avatar = () => <img className="ar-av" src={APP.avatar} alt="" width={40} height={40} draggable={false} />;
