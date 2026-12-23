// Parolni email orqali tiklash: 1) kod so'rash, 2) kod va yangi parol.
import { useState } from 'react';
import { accountApi, useAccount } from '../state/account';

const PASS_MIN = 8;

export function ResetPassword({ email: first, onDone, onBack }: { email: string; onDone: () => void; onBack: () => void }) {
  const { refresh } = useAccount();
  const [email, setEmail] = useState(first);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await accountApi<{ message?: string }>(sent ? 'auth/reset/finish' : 'auth/reset/start', { method: 'POST', body: JSON.stringify(sent ? { email, code, password } : { email }) });
    setBusy(false);
    if (!r.ok) return setError(r.body.message ?? "Serverga ulanib bo'lmadi");
    if (!sent) return setSent(true);
    await refresh();
    onDone();
  };

  return (
    <form onSubmit={submit} className="authx-fields">
      <p className="muted">{sent ? 'Agar bu email bilan parolli hisob bo‘lsa, 6 xonali kod yuborildi. Kod 15 daqiqa ishlaydi.' : 'Hisobingiz emailini yozing, tiklash kodini yuboramiz.'}</p>
      <label className="authx-input"><input type="email" required placeholder="Email manzil" aria-label="Email manzil" autoComplete="email" value={email} readOnly={sent} onChange={(e) => setEmail(e.target.value)} /></label>
      {sent && (
        <>
          <label className="authx-input"><input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="6 xonali kod" aria-label="6 xonali kod" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></label>
          <label className="authx-input"><input type="password" required minLength={PASS_MIN} autoComplete="new-password" placeholder="Yangi parol (kamida 8 ta belgi)" aria-label="Yangi parol" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        </>
      )}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button type="submit" className="authx-submit" disabled={busy}>{busy ? 'Kuting…' : sent ? 'Parolni yangilash' : 'Kodni yuborish'}</button>
      <button type="button" className="btn btn-text" onClick={onBack}>Kirishga qaytish</button>
    </form>
  );
}
