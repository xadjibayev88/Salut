import { useState } from 'react';
import { Ic } from './Icons';
import { SettingRow, Switch } from './Setting';
import { getMotionPref, setMotionPref } from '../engine/reduce-motion';

/** Profil → «Harakat»: odatiy yoki kamaytirilgan (siljish va sakrashlarsiz). */
export function MotionSetting() {
  const [on, setOn] = useState(getMotionPref() !== 'reduce');
  return (
    <SettingRow
      icon={<Ic name="sparkle" size={22} />}
      title="Harakat"
      note={on ? 'Odatiy — telefon sozlamasiga qarab' : 'Kamaytirilgan — siljish va sakrashlarsiz'}
      control={<Switch on={on} label="Harakat" onChange={(v) => { setOn(v); setMotionPref(v ? 'system' : 'reduce'); }} />}
    />
  );
}
