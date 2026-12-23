// Butun ilovaga tegishli haqiqiy voqealar: ochilish, uzoq tanaffusdan qaytish, tinch qolish, internet.
import { mascot } from './controller';

const SEEN_KEY = 'mascot.seenAt';
const AWAY_MS = 2 * 86_400_000;
const LEFT_MS = 10 * 60_000;
const IDLE_MS = 45_000;

function lastSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}
function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now()));
  } catch {
    /* saqlab bo'lmasa — salom har safar oddiy bo'ladi */
  }
}

export function bindMascot(): () => void {
  const seen = lastSeen();
  mascot.emit(seen && Date.now() - seen > AWAY_MS ? 'welcomeBack' : 'appOpen');
  markSeen();
  let left = 0;
  let asleep = false;
  let timer = 0;
  const sleep = () => {
    if (mascot.current() !== 'idle') return;
    asleep = true;
    mascot.emit('inactive');
  };
  const touch = () => {
    clearTimeout(timer);
    if (asleep) {
      asleep = false;
      mascot.emit('browse');
      mascot.emit('wake');
    }
    timer = window.setTimeout(sleep, IDLE_MS);
  };
  const vis = () => {
    if (document.hidden) {
      left = Date.now();
      markSeen();
      return;
    }
    if (left && Date.now() - left > LEFT_MS) mascot.emit('welcomeBack', { quiet: true });
    left = 0;
    touch();
  };
  const offline = () => mascot.emit('offline');
  const online = () => mascot.emit('online');
  const touches = ['pointerdown', 'keydown', 'scroll'] as const;
  touch();
  touches.forEach((e) => window.addEventListener(e, touch, { passive: true }));
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('offline', offline);
  window.addEventListener('online', online);
  return () => {
    clearTimeout(timer);
    touches.forEach((e) => window.removeEventListener(e, touch));
    document.removeEventListener('visibilitychange', vis);
    window.removeEventListener('offline', offline);
    window.removeEventListener('online', online);
  };
}
