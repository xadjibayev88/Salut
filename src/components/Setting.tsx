// Sozlamalar ro'yxatining bitta qatori: belgi, nom, izoh va o'ngda boshqaruv. Ko'rinish: design/settings.css.
import type { ReactNode } from 'react';
import { useStore } from '../state/store';
import { setUiSound, uiSound } from '../engine/uisound';
import { Ic } from './Icons';

export function SettingRow({ icon, title, note, control, below, tone = '' }: { icon: ReactNode; title: ReactNode; note?: ReactNode; control?: ReactNode; below?: ReactNode; tone?: '' | 'gold' | 'blue' | 'pink' }) {
  return (
    <div className={`set-row ${tone}`}>
      <span className="set-ic" aria-hidden="true">{icon}</span>
      <span className="set-t">
        <b>{title}</b>
        {note && <small>{note}</small>}
      </span>
      {control}
      {below && <div className="set-below">{below}</div>}
    </div>
  );
}

export function Switch({ on, label, onChange, children }: { on: boolean; label: string; onChange: (on: boolean) => void; children?: ReactNode }) {
  return (
    <button type="button" role="switch" className="set-sw" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span>{children}</span>
    </button>
  );
}

/** Tugma, bo'lim va javob ovozlari. O'zgarish darhol eshitiladi. */
export function SoundSetting() {
  const { state, update } = useStore();
  const on = state.settings.sound;
  const set = (v: boolean) => {
    setUiSound(v);
    if (v) uiSound('on');
    update((s) => ({ ...s, settings: { ...s.settings, sound: v } }));
  };
  return (
    <SettingRow
      icon={<Ic name="speaker" size={22} />}
      tone="pink"
      title="Ovoz effektlari"
      note={on ? 'Tugma va javob ovozlari yoqilgan' : "Tugma va javob ovozlari o'chiq"}
      control={<Switch on={on} label="Ovoz effektlari" onChange={set} />}
    />
  );
}
