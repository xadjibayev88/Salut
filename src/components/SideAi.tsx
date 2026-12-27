// Kompyuterda Vivi bilan ovozli suhbat: chap ustundagi jonli tomchi, telefondagidek Mashq va Turnir orasida (components/TabBar.tsx).
import { useMedia } from '../nx/useMedia';
import { DockDrop } from '../ui/Drop';
import { openVoice } from '../voice/open';
import { usePressOpen } from '../voice/usePressOpen';

export function SideAi() {
  const wide = useMedia('(min-width: 900px)');
  const { swell, press } = usePressOpen(openVoice);
  if (!wide) return null;
  return (
    <button type="button" className={`side-ai ${swell ? 'swell' : ''}`} aria-label="Vivi bilan ovozli suhbat" {...press}>
      <DockDrop />
      <span className="n"><b>Vivi AI</b><small>Bosing va gapiring</small></span>
    </button>
  );
}
