// Safar AI: qaysi tilni o'rganishni tanlash (birinchi ochilishda va Profil'dan).
import { setTargetLang, targetLang, TARGET_ORDER, TARGETS, type TargetLang } from '../langs';
import './target-picker.css';

export function TargetPicker({ onClose }: { onClose?: () => void }) {
  const current = targetLang();
  const pick = (code: TargetLang) => {
    if (!TARGETS[code].ready) return;
    if (code === current && onClose) return onClose();
    setTargetLang(code);
  };
  return (
    <div className="tp" data-no-i18n>
      <div className="tp-head">
        <div className="tp-brand">Safar <b>AI</b></div>
        <h1>Qaysi tilni o'rganamiz?</h1>
        <p>Chet elda ishlash va yashash uchun — o'zbek tilida, AI ustoz bilan.</p>
      </div>
      <div className="tp-list">
        {TARGET_ORDER.map((code) => {
          const t = TARGETS[code];
          return (
            <button key={code} type="button" className={`tp-item${t.ready ? '' : ' is-soon'}${onClose && code === current ? ' is-on' : ''}`} onClick={() => pick(code)} disabled={!t.ready}>
              <span className="tp-flag" aria-hidden>{t.flag}</span>
              <span className="tp-text">
                <b>{t.name}</b>
                <small>{t.ready ? t.where : 'Tez kunda'}</small>
              </span>
              <span className="tp-hello" lang={t.locale}>{t.hello}</span>
            </button>
          );
        })}
      </div>
      {onClose && (
        <button type="button" className="btn btn-lg" onClick={onClose}>
          Orqaga
        </button>
      )}
    </div>
  );
}
