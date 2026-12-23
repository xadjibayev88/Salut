// Hisob xavfsizligi oynasi: parolni almashtirish, barcha qurilmalardan chiqish, ma'lumotni yuklab olish, bugungi AI hisobi.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { currentLang } from '../i18n';
import { mascot } from '../mascot3d';
import { accountApi, useAccount } from '../state/account';
import { useStore } from '../state/store';
import { loadChats } from '../engine/chats';
import { Ic, type IconName } from './Icons';

type Usage = Record<'requests' | 'stt_audio_seconds' | 'tts_characters', { used: number; limit: number | null }>;
type Note = { ok: boolean; text: string };
const PASS_MIN = 8;

export function AccountSecurity({ onClose }: { onClose: () => void }) {
  const { me, refresh } = useAccount();
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  useEffect(() => {
    void accountApi<Usage>('ai/usage').then((r) => r.ok && setUsage(r.body));
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const post = async (path: string, body: object, done: string): Promise<boolean> => {
    setBusy(true);
    setNote(null);
    const r = await accountApi<{ message?: string }>(path, { method: 'POST', body: JSON.stringify(body) });
    setBusy(false);
    setNote({ ok: r.ok, text: r.ok ? done : r.body.message ?? "Serverga ulanib bo'lmadi. Qayta urinib ko'ring." });
    if (r.ok) mascot.emit('saved');
    return r.ok;
  };

  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet security" role="dialog" aria-modal="true" aria-label="Hisob xavfsizligi" onClick={(e) => e.stopPropagation()}>
        <h3>Hisob xavfsizligi</h3>
        {note && <p className={note.ok ? 'form-ok' : 'auth-error'} role="status">{note.text}</p>}
        {me.hasPassword
          ? <PasswordForm busy={busy} onSubmit={(current, next) => post('account/password', { current, next }, 'Parol almashtirildi. Boshqa qurilmalardan chiqarildingiz.')} />
          : <p className="muted">Bu hisobga Google yoki Telegram orqali kirasiz, alohida parol yo'q.</p>}
        <Row icon="logout" title="Boshqa qurilmalardan chiqish" sub="Shu qurilma ochiq qoladi, qolgan hammasi yopiladi.">
          <button type="button" className="btn btn-ghost small" disabled={busy} onClick={() => void post('account/logout-all', {}, 'Boshqa barcha qurilmalardan chiqarildi.').then((ok) => (ok ? refresh() : undefined))}>Chiqarish</button>
        </Row>
        <ExportRow onNote={setNote} />
        {usage && <UsageList usage={usage} />}
        <button type="button" className="btn btn-text" onClick={onClose}>Yopish</button>
      </div>
    </div>,
    document.body,
  );
}

function Row({ icon, title, sub, children }: { icon: IconName; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="sec-row">
      <Ic name={icon} size={22} />
      <span><b>{title}</b><small>{sub}</small></span>
      {children}
    </div>
  );
}

function PasswordForm({ busy, onSubmit }: { busy: boolean; onSubmit: (current: string, next: string) => Promise<boolean> }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  return (
    <form
      className="sec-pass"
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit(current, next).then((ok) => {
          if (!ok) return;
          setCurrent('');
          setNext('');
        });
      }}
    >
      <label>Hozirgi parol<input className="text-input" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
      <label>Yangi parol<input className="text-input" type="password" autoComplete="new-password" required minLength={PASS_MIN} value={next} onChange={(e) => setNext(e.target.value)} /></label>
      <button type="submit" className="btn btn-primary" disabled={busy || !current || next.length < PASS_MIN}>Parolni almashtirish</button>
    </form>
  );
}

/** Serverdagi va shu qurilmadagi ma'lumot bitta JSON faylga yig'iladi. */
export function ExportRow({ onNote }: { onNote: (n: Note) => void }) {
  const { state } = useStore();
  const { me } = useAccount();
  const save = async () => {
    const server = me.user ? await accountApi<unknown>('account/export') : null;
    if (server && !server.ok) return onNote({ ok: false, text: "Ma'lumotni olib bo'lmadi. Birozdan keyin qayta urinib ko'ring." });
    const file = new Blob([JSON.stringify({ app: 'Voilà', account: server?.body ?? null, device: { progress: state, chats: loadChats() } }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = `voila-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    onNote({ ok: true, text: "Fayl yuklab olindi. Unda natijalaringiz va suhbatlaringiz bor." });
  };
  return (
    <Row icon="download" title="Ma'lumotlarimni yuklab olish" sub="Natija, so'zlar va suhbatlar bitta faylda.">
      <button type="button" className="btn btn-ghost small" onClick={() => void save()}>Yuklash</button>
    </Row>
  );
}

function UsageList({ usage }: { usage: Usage }) {
  const n = new Intl.NumberFormat(currentLang());
  const rows = [
    { label: 'Vivi javoblari', ...usage.requests },
    { label: 'Tinglangan ovoz, soniya', ...usage.stt_audio_seconds },
    { label: 'O‘qilgan matn, belgi', ...usage.tts_characters },
  ];
  return (
    <section className="sec-usage" aria-label="Bugungi AI hisobi">
      <h4>Bugungi AI hisobi</h4>
      {rows.map((r) => (
        <div key={r.label}>
          <span>{r.label}</span>
          <b>{n.format(r.used)}{r.limit ? ` / ${n.format(r.limit)}` : ''}</b>
          {!!r.limit && <span className="bar"><i style={{ transform: `scaleX(${Math.min(1, r.used / r.limit)})` }} /></span>}
        </div>
      ))}
    </section>
  );
}
