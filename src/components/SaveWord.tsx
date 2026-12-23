// So'zni «Mening so'zlarim»ga qo'shish yoki olib tashlash. Saqlangan so'zlar mashqlarda takrorlanadi.
import { useStore } from '../state/store';
import { Ic } from './Icons';

export function SaveWord({ fr, uz }: { fr: string; uz: string }) {
  const { state, update } = useStore();
  const key = fr.toLowerCase();
  const saved = state.customWords.some((w) => w.fr.toLowerCase() === key);
  const toggle = () =>
    update((s) => ({
      ...s,
      customWords: saved ? s.customWords.filter((w) => w.fr.toLowerCase() !== key) : [...s.customWords, { fr, uz, addedAt: Date.now() }],
    }));
  return (
    <button type="button" className={`save-word ${saved ? 'on' : ''}`} aria-pressed={saved} aria-label={saved ? 'Saqlanganlardan olib tashlash' : "So'zni saqlash"} onClick={toggle}>
      <Ic name="heart" size={20} />
    </button>
  );
}
