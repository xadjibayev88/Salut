// Ulashish oynasi: rasmning o'zi ko'rinadi, pastda faqat shu telefonda haqiqatan ishlaydigan yo'llar turadi.
// Oyna istalgan sahna (yil yakuni, seriya) ustida ochiladi — bitta joydan: engine/share.ts → openShare().
import { Art3D } from '../nx/Art3D';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '../engine/haptic';
import { appLink, canStory, closeShare, copyText, saveCard, sendToChat, sendToStory, shareInTelegram, systemShare, uploadCard, useShare, type Shared, type ShareJob, type Uploaded } from '../engine/share';
import { inTelegramWebView } from '../engine/telegram';
import { Ic, type IconName } from './Icons';

interface Ready { blob: Blob; src: string; link: string; up: Uploaded | null }

function Sheet({ job }: { job: ShareJob }) {
  const tg = inTelegramWebView();
  const [ready, setReady] = useState<Ready | null>(null);
  const [broken, setBroken] = useState(false);
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true, src = '';
    void (async () => {
      try {
        const [blob, link] = await Promise.all([job.draw(), appLink()]);
        src = URL.createObjectURL(blob);
        if (!live) return URL.revokeObjectURL(src);
        setReady({ blob, src, link, up: null });
        // Rasm Telegram uchun serverga qo'yilguncha ham matn va havola bilan ulashsa bo'ladi.
        const up = tg ? await uploadCard(blob, job, link) : null;
        if (live && up) setReady({ blob, src, link, up });
      } catch {
        if (live) setBroken(true);
      }
    })();
    return () => { live = false; if (src) URL.revokeObjectURL(src); };
  }, [job, tg]);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    // Ostidagi sahna ham Escape'ni tinglaydi: avval shu oyna yopiladi.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); closeShare(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); opener?.focus?.({ preventScroll: true }); };
  }, []);

  const done = (r: Shared) => {
    haptic(r === 'failed' ? 'error' : r === 'cancelled' ? 'light' : 'success');
    setNote(r === 'copied' ? 'Havola nusxalandi' : r === 'failed' ? "Bo'lmadi. Havolani nusxalab yuboring." : '');
  };
  const link = ready?.link ?? '';
  const system = ready && systemShare(ready.blob, job.name, job.text, link);
  const main = () => {
    haptic('light');
    if (!ready) return;
    if (tg) void sendToChat(ready.up, job.text, link).then(done);
    else if (system) void system().then(done);
    else shareInTelegram(job.text, link);
  };
  const side: [IconName, string, () => void][] = !ready ? [] : [
    ...(ready.up && canStory() ? [['story', 'Hikoya', () => sendToStory(ready.up!, `${job.text}\n${link}`)] as [IconName, string, () => void]] : []),
    ...(system ? [['send', 'Telegram', () => shareInTelegram(job.text, link)] as [IconName, string, () => void]] : []),
    ...(ready.up || !tg ? [['download', 'Saqlash', () => void saveCard(ready.up, ready.blob, job.name).then(done)] as [IconName, string, () => void]] : []),
    ['copy', 'Havola', () => void copyText(`${job.text}\n${link}`).then((ok) => done(ok ? 'copied' : 'failed'))],
  ];
  return (
    <div className="modal-back sh-back" onClick={closeShare}>
      <div className="sheet sh" role="dialog" aria-modal="true" aria-label="Ulashish" tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn sh-x" aria-label="Yopish" onClick={closeShare}><Ic name="close" size={20} /></button>
        <h3>Ulashish</h3>
        <Art3D kind="rocket" size={84} className="sh-art" />
        <span className={`sh-pic ${ready ? 'on' : ''}`} style={{ aspectRatio: `${job.width} / ${job.height}` }}>
          {ready && <img src={ready.src} alt={job.text} data-no-i18n />}
        </span>
        {broken ? <p className="sh-note">Rasm tayyor bo'lmadi. Internetni tekshirib, qayta oching.</p> : (
          <>
            <button type="button" className="btn btn-primary btn-lg" disabled={!ready} onClick={main}>
              <Ic name={tg || !system ? 'send' : 'share'} size={20} /> {!ready ? 'Tayyorlanmoqda…' : tg ? 'Chatga yuborish' : system ? 'Ulashish' : "Telegram'da ulashish"}
            </button>
            <div className="sh-side">
              {side.map(([ic, label, run]) => (
                <button key={ic} type="button" onClick={() => { haptic('light'); run(); }}><span><Ic name={ic} size={22} /></span>{label}</button>
              ))}
            </div>
          </>
        )}
        <p className="sh-note" role="status">{note}</p>
      </div>
    </div>
  );
}

/** Ilova ildizida bir marta turadi. */
export function ShareHost() {
  const job = useShare();
  return job ? createPortal(<Sheet key={job.name} job={job} />, document.body) : null;
}
