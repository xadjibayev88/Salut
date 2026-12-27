// Menyudagi (telefon) va yon paneldagi (kompyuter) tomchi: bir marta bosilsa ham, bosib turilsa ham suhbat ochiladi (egasi 2026-12-27).
// Bosib turilganda barmoq ko'tarilishi kutilmaydi. Barmoq surilib ketsa — bekor.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { haptic } from '../engine/tgui';
import { popDrop } from '../ui/dropLive';

const HOLD_MS = 260;

export function usePressOpen(open: () => void) {
  const [swell, setSwell] = useState(false);
  const timer = useRef(0), held = useRef(false), go = useRef(open);
  go.current = open;
  const cancel = useCallback(() => { window.clearTimeout(timer.current); timer.current = 0; setSwell(false); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onPointerDown = useCallback((e: PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    held.current = false;
    setSwell(true);
    popDrop(0.7);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { held.current = true; setSwell(false); haptic('medium'); go.current(); }, HOLD_MS);
  }, []);
  const onClick = useCallback(() => {
    cancel();
    if (held.current) { held.current = false; return; } // bosib turilganda allaqachon ochilgan
    haptic('light');
    go.current();
  }, [cancel]);
  return { swell, cancel, press: { onPointerDown, onPointerUp: cancel, onPointerLeave: cancel, onPointerCancel: cancel, onClick, onContextMenu: (e: { preventDefault(): void }) => e.preventDefault() } };
}
