// Super taklifi: Vivi ustozga kirganda (bepul foydalanuvchilar) va bepul ovozli suhbat tugaganda.
import { useAccount } from '../state/account';
import { createPortal } from 'react-dom';
import { Ic } from './Icons';
import { FishIcon } from './TopBarIcons';
import { Mascot } from './Mascot';

const PERKS: [React.ReactNode, string, string][] = [
  [<Ic key="a" name="mic" size={20} />, 'Tabiiy AI ovoz', "Vivi bilan bemalol, uzilishlarsiz va xatolarsiz gaplashasiz — 30 daqiqalik sessiyalar"],
  [<Ic key="b" name="chat" size={20} />, 'Cheksiz xabarlar', "Kuniga 30 ta emas — xohlagancha"],
  [<Ic key="c" name="shield" size={20} />, 'Reklamasiz', "Darslar va suhbat orasida reklama yo'q"],
  [<FishIcon key="d" />, 'Cheksiz baliqcha', "Xato qilsangiz ham darsdan chiqmaysiz"],
];

export function SuperBanner({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="super-banner" onClick={onOpen}>
      <span className="sb-badge">SUPER</span>
      <span className="sb-text">
        <b>Vivi bilan cheksiz gaplashing</b>
        <small>Bepul: telefon ovozi, kuniga 5 daqiqa suhbat</small>
      </span>
      <span className="sb-go">›</span>
    </button>
  );
}

export function SuperOfferModal({ reason = 'enter', onClose }: { reason?: 'enter' | 'limit'; onClose: () => void }) {
  const { me } = useAccount();
  const from = me.billing.plans.length ? Math.min(...me.billing.plans.map((p) => p.uzs)) : 0;
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet super-offer" onClick={(e) => e.stopPropagation()}>
        <Mascot emotion={reason === 'limit' ? 'sleepy' : 'motivating'} size={170} />
        <div className="super-badge">SUPER</div>
        <h3>{reason === 'limit' ? "Bugungi 5 daqiqa tugadi" : 'Vivi bilan cheklovsiz gaplashing'}</h3>
        <p className="muted">
          {reason === 'limit' ? "Suhbatni hoziroq davom ettirmoqchimisiz? Super bilan Vivi siz bilan istalgancha gaplashadi." : 'Tezroq o\'rganing — Super bilan hech qanday limit yo\'q.'}
        </p>
        <ul className="super-perks">
          {PERKS.map(([i, t, d]) => (
            <li key={t}>
              <span>{i}</span>
              <div>
                <b>{t}</b>
                <small>{d}</small>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            onClose();
            location.hash = '#/shop';
          }}
        >
          {from ? `Super olish — ${from.toLocaleString('ru-RU')} so'mdan` : 'Super olish'}
        </button>
        <button type="button" className="btn btn-text" onClick={onClose}>
          {reason === 'limit' ? 'Ertaga davom etaman' : 'Keyinroq'}
        </button>
      </div>
    </div>,
    document.body,
  );
}
