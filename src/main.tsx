// Shriftlar ilovaning o'zidan beriladi (GDPR: foydalanuvchi IP'si Google'ga ketmaydi).
import { StrictMode } from 'react';
import { installVisitPing } from './engine/visit';
import { catchInvite } from './engine/friends';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppError } from './components/AppError';
import { StoreProvider } from './state/store';
import { AccountProvider } from './state/account';
import { AppLockGate } from './components/AppLockGate';
import { IconDefs } from './components/Icons';
import { installLeave } from './engine/leave';
import { Wall } from './ui/Wall';
// Uslublar: eski joylashuv pastki qatlamda (ui/eski.css), ustida «Aurora Shisha» (ui/*.css).
import './ui/eski.css';
import './ui/tokens.css';
import './ui/base.css';
import './ui/glass.css';
import './ui/controls.css';
import './ui/shell.css';
import './ui/screens.css';
import './ui/scenes.css';
import './ui/ilova.css';
import './ui/pin.css';
import { installKeyboardFlag } from './engine/keyboard';
import { initTelegramChrome } from './engine/telegram';
import { installSheetDrag } from './engine/sheetDrag';
import { installLiveTick } from './engine/liveTick';
import { installPress } from './engine/press';
import { initTheme } from './engine/theme';
import { initI18n } from './i18n';
import { initPerf } from './engine/perf';
import { initMotionPref } from './engine/reduce-motion';

installPress();

initMotionPref();

initTheme();
installSheetDrag();
installLeave();
installKeyboardFlag();
installLiveTick();
installVisitPing();
catchInvite();

// Qurilma darajasi: lite (blur va og'ir soyalar yo'q), weak (3D o'rniga rasm, faqat xiralashish).
initPerf();
initTelegramChrome();

// Interfeys tili: o'zbekchadan boshqa bo'lsa — lug'at yuklangach chiziladi (o'zbekcha matn «miltillamasin»).
void initI18n()
  .catch(() => undefined)
  .then(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <AppError>
        <StoreProvider>
          <AccountProvider>
            <Wall />
            <IconDefs />
            <AppLockGate>
              <App />
            </AppLockGate>
          </AccountProvider>
        </StoreProvider>
        </AppError>
      </StrictMode>,
    ),
  );

declare const __BUILD__: string;

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Versiya sw.js manzilida — har build'da yangi service worker o'rnatiladi va eski kesh o'chadi.
    navigator.serviceWorker.register(`./sw.js?v=${__BUILD__}`).catch(() => undefined);
  });
  // Eslatma: yangi service worker boshqaruvni olganda sahifani QAYTA YUKLAMAYMIZ — sahifa (index.html) har doim
  // tarmoqdan yangi olinadi, ya'ni allaqachon yangi versiyada. Avval bu yerdagi reload birinchi kirishda va har
  // deploydan keyin ilovani ikki marta ochardi (PIN ekrani ikki marta chiqardi).
}

// Yangi versiya chiqdimi? Ochilganda, ekranga qaytganda va har 5 daqiqada tekshiriladi.
if (import.meta.env.PROD) {
  let checking = false;
  const check = async () => {
    if (checking || document.visibilityState !== 'visible') return;
    checking = true;
    try {
      const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      const v = (await r.json()) as { build?: string };
      if (v.build && v.build !== __BUILD__) {
        // Dars yoki suhbat o'rtasida bo'lmasa — darhol yangilaymiz.
        // PIN ekrani ochiq bo'lsa ham kutamiz — aks holda qulf ekrani ikki marta chiqadi.
        const busy = document.querySelector('.call, .tk, .session, .vault, .modal-back:not(.bye)');
        if (!busy) {
          const reg = await navigator.serviceWorker?.getRegistration();
          await reg?.update().catch(() => undefined);
          location.reload();
        }
      }
    } catch {
      /* internet yo'q — keyinroq */
    } finally {
      checking = false;
    }
  };
  window.addEventListener('load', () => setTimeout(check, 1500));
  document.addEventListener('visibilitychange', check);
  setInterval(check, 5 * 60_000);
}
