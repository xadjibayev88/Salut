// Suhbatlar ro'yxati: qidirish, ochish, nomlash, o'chirish (qaytarish bilan), yangi suhbat.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ic } from '../../components/Icons';
import { Mascot } from '../../components/Mascot';
import { currentLang } from '../../i18n';
import { findChats, type Chat } from '../../engine/chats';
import { SCENARIOS } from '../../engine/tutor';

type Props = { chats: Chat[]; current: string; onOpen: (id: string) => void; onNew: () => void; onRename: (id: string, title: string) => void; onDelete: (id: string) => void; onClose: () => void };

const when = (t: number): string => {
  const d = new Date(t);
  const today = d.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(currentLang(), today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' }).format(d);
};

export function ChatList({ chats, current, onOpen, onNew, onRename, onDelete, onClose }: Props) {
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const list = findChats(chats, q);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const save = () => {
    if (editing) onRename(editing.id, editing.title);
    setEditing(null);
  };
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet chats" role="dialog" aria-modal="true" aria-label="Suhbatlar" onClick={(e) => e.stopPropagation()}>
        <div className="chats-head">
          <h3>Suhbatlar</h3>
          <button type="button" className="btn btn-primary small" onClick={onNew}><Ic name="plus" size={18} /> Yangi</button>
        </div>
        <input className="text-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suhbatlardan qidirish" aria-label="Suhbatlardan qidirish" />
        {list.length === 0 && (
          <div className="chats-none">
            <Mascot emotion={q ? 'searching' : 'speaking'} size={120} />
            <p>{q ? 'Hech narsa topilmadi.' : 'Hali suhbat yo‘q. Birinchi savolingizni yozing.'}</p>
          </div>
        )}
        <ul>
          {list.map((c) => {
            const topic = SCENARIOS.find((s) => s.id === c.scenario)?.title;
            if (editing?.id === c.id)
              return (
                <li key={c.id} className="editing">
                  <form onSubmit={(e) => { e.preventDefault(); save(); }}>
                    <input className="text-input" autoFocus value={editing.title} maxLength={60} aria-label="Suhbat nomi" onChange={(e) => setEditing({ id: c.id, title: e.target.value })} />
                    <button type="submit" className="icon-btn" aria-label="Saqlash"><Ic name="check" size={20} /></button>
                  </form>
                </li>
              );
            return (
              <li key={c.id} className={c.id === current ? 'on' : ''}>
                <button type="button" className="chats-open" onClick={() => onOpen(c.id)}>
                  <b data-no-i18n>{c.title || topic}</b>
                  <small><span>{topic}</span> · {when(c.at)}</small>
                </button>
                <button type="button" className="icon-btn" aria-label="Nomini o‘zgartirish" onClick={() => setEditing({ id: c.id, title: c.title })}><Ic name="pencil" size={18} /></button>
                <button type="button" className="icon-btn" aria-label="Suhbatni o‘chirish" onClick={() => onDelete(c.id)}><Ic name="trash" size={18} /></button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
