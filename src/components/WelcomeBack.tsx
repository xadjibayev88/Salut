// Ilova qaytib ochilganda maskot sahnasi (egasi 2026-12-19): oxirgi kirishdan 20 soatdan ko'p o'tgan bo'lsa.
import { useEffect, useState } from 'react';
import { Celebrate, preloadCelebrateSounds, setCelebrateMuted } from './Celebrate';
import type { ZiyoVariant } from '../shared/ziyo/ZiyoMascot';

const GAP_MS = 20 * 3600 * 1000;

type Lost = { value: number; day: string } | null | undefined;
/** Uzoq tanaffusdan keyingi birinchi dars sovg'asi (engine/game.ts → comebackReady). */
type Gift = { days: number; gems: number } | null;

export function WelcomeBack({ app, variant, hidden, title, sub, lost, muted, earn, gift, skip }: { app: string; variant: ZiyoVariant; hidden?: boolean; title?: string; sub?: (days: number) => string; lost?: Lost; muted?: boolean; /** Uzilgan seriya bugungi mashqlar bilan bepul qaytadimi. */ earn?: boolean; gift?: Gift; /** Boshqa xabar chiqadi — oddiy «qaytdingiz» sahnasi kerak emas. */ skip?: boolean }) {
  const [away, setAway] = useState(0);
  useEffect(() => { setCelebrateMuted(!!muted); }, [muted]);
  useEffect(() => { const t = window.setTimeout(() => void preloadCelebrateSounds(), 2500); return () => clearTimeout(t); }, []);
  // Seriya uzilgani — bir uzilish uchun bir marta, «qaytdingiz» sahnasi o'rniga ko'rsatiladi.
  const [lostShow, setLostShow] = useState<Lost>(null);
  useEffect(() => {
    if (!lost) return;
    const key = `${app}.lostSeen`;
    let seen = '';
    try { seen = localStorage.getItem(key) || ''; } catch { /* yo'q */ }
    const id = `${lost.day}:${lost.value}`;
    if (seen === id) return;
    try { localStorage.setItem(key, id); } catch { /* yo'q */ }
    setLostShow(lost);
  }, [app, lost]);
  useEffect(() => {
    const key = `${app}.lastOpen`;
    const now = Date.now();
    let last = 0;
    try {
      last = Number(localStorage.getItem(key) || 0);
      localStorage.setItem(key, String(now));
    } catch { /* yo'q */ }
    if (!skip && last && now - last > GAP_MS) setAway(Math.max(1, Math.round((now - last) / 86_400_000)));
    const t = window.setInterval(() => { try { localStorage.setItem(key, String(Date.now())); } catch { /* yo'q */ } }, 60_000);
    return () => clearInterval(t);
  }, [app]); // eslint-disable-line react-hooks/exhaustive-deps
  if (hidden) return null;
  if (lostShow) {
    return (
      <Celebrate
        kind="loss"
        variant={variant}
        badge=""
        title={`${lostShow.value} kunlik seriya uzildi`}
        sub={earn ? 'Hech qisi yo‘q, hamma bilan bo‘ladi. Bugun 2 ta dars yoki mashq qilsangiz, seriyangiz bepul qaytadi.' : 'Hech qisi yo‘q, hamma bilan bo‘ladi. Bugun yangi seriyani boshlaymiz.'}
        stats={earn ? [{ label: 'Seriya', value: `${lostShow.value} kun`, color: '#FFC53D' }, { label: 'Qaytarish uchun', value: '2 ta dars', color: '#A594FF' }] : [{ label: 'Seriya', value: `${lostShow.value} kun`, color: '#FFC53D' }]}
        cta="Bugun davom etaman"
        onClose={() => { setLostShow(null); setAway(0); }}
      />
    );
  }
  if (!away) return null;
  return (
    <Celebrate
      kind="welcome"
      variant={variant}
      badge=""
      title={title ?? "Qaytdingizmi?! Sizni kutgan edim!"}
      stats={gift ? [{ label: 'Birinchi dars uchun', value: `+${gift.gems}`, color: '#FFC53D' }, { label: 'Soyabon', value: '+1', color: '#A594FF' }] : undefined}
      sub={gift ? `${gift.days} kun ko‘rishmadik. Bugun bitta dars qiling, sizni sovg‘a kutyapti.` : sub ? sub(away) : away > 1 ? `${away} kun ko‘rishmadik. Kichik qadamdan boshlaymiz — bugun 5 daqiqa yetadi.` : 'Kecha ko‘rishmadik. Bugun 5 daqiqa ajratsangiz, odatingiz uzilmaydi.'}
      cta="Boshladik!"
      onClose={() => setAway(0)}
    />
  );
}
