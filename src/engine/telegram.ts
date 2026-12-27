// Telegram Mini App: kirish ma'lumoti (initData) Telegram URL'ning #tgWebAppData qismida keladi.
// index.html uni sahifa ochilishi bilan saqlab qo'yadi — Telegram skripti (telegram.org) sekin yoki
// umuman yuklanmasa ham ilova qotmaydi va avtomatik kirish ishlaydi.
type TgWebApp = {
  initData?: string;
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  openLink?: (url: string) => void;
  openTelegramLink?: (url: string) => void;
  isVersionAtLeast?: (v: string) => boolean;
  setHeaderColor?: (c: string) => void;
  setBackgroundColor?: (c: string) => void;
  setBottomBarColor?: (c: string) => void;
  disableVerticalSwipes?: () => void;
  BackButton?: { show: () => void; hide: () => void; onClick: (f: () => void) => void; offClick: (f: () => void) => void };
};

export function tgWebApp(): TgWebApp | null {
  return (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp ?? null;
}

export function tgInitData(): string {
  if (typeof window === 'undefined') return '';
  const fromSdk = tgWebApp()?.initData;
  if (fromSdk) return fromSdk;
  return (window as unknown as { __tgInitData?: string }).__tgInitData ?? '';
}

export const inTelegram = (): boolean => !!tgInitData();

/** Sahifa Telegram ichida ochilganmi (SDK hali yuklanmagan bo'lsa ham — URL'dagi tgWebApp belgisidan). */
export function inTelegramWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const tg = tgWebApp();
  if (tg?.platform && tg.platform !== 'unknown') return true;
  if ((window as unknown as { TelegramWebviewProxy?: unknown }).TelegramWebviewProxy) return true;
  return inTelegram() || /tgWebApp/.test(location.hash + location.search);
}

type Proxy = { postEvent?: (type: string, data: string) => void };
const proxy = (): Proxy | undefined => (window as unknown as { TelegramWebviewProxy?: Proxy }).TelegramWebviewProxy;

/** Ilovani botning asosiy ilovasi qilib qayta ochadi (t.me/<bot>?startapp=…): u yerda Telegram kim ekanini aytadi va kirish o'zi bo'ladi. */
export function reopenAsMain(bot: string): boolean {
  const path = `/${bot}?startapp=learn`, tg = tgWebApp();
  if (tg?.openTelegramLink) tg.openTelegramLink(`https://t.me${path}`);
  else if (proxy()?.postEvent) proxy()!.postEvent!('web_app_open_tg_link', JSON.stringify({ path_full: path }));
  else return false;
  return true;
}

const HOP = 'gt.hop', HOP_GAP_MS = 10 * 60_000;
/** Qayta ochish yordam bermagan bo'lsa ketma-ket takrorlanmasin: o'n daqiqada bir marta. */
export function mayHop(now = Date.now()): boolean {
  try {
    if (now - Number(localStorage.getItem(HOP) || 0) < HOP_GAP_MS) return false;
    localStorage.setItem(HOP, String(now));
    return true;
  } catch {
    return false;
  }
}

const OUT = 'gt.out';
/** Shu ochilishda odam o'zi chiqib ketgan: sahifa yangilansa ham o'z-o'zidan qaytadan kiritilmaydi. */
export function wentOut(set?: boolean): boolean {
  try {
    if (set === true) sessionStorage.setItem(OUT, '1');
    if (set === false) sessionStorage.removeItem(OUT);
    return sessionStorage.getItem(OUT) === '1';
  } catch {
    return false;
  }
}

/**
 * Havolani tashqi brauzerda ochadi. Telegram ichidagi WebView yuklab olish (masalan, APK) havolalarini
 * o'zi ochmaydi — Telegram.WebApp.openLink telefon brauzerini ochadi, yuklab olish o'sha yerda boshlanadi.
 * Telegram tashqarisida false qaytaradi (oddiy havola ishlayversin).
 */
export function openExternal(url: string): boolean {
  if (!inTelegramWebView()) return false;
  const abs = new URL(url, location.href).href;
  const tg = tgWebApp();
  try {
    if (tg?.openLink) {
      tg.openLink(abs);
      return true;
    }
  } catch {
    /* pastdagi zaxira yo'l */
  }
  // SDK (telegram.org) yuklanmagan bo'lsa ham Telegram ilovasi o'z ko'prigini beradi.
  const w = window as unknown as {
    TelegramWebviewProxy?: { postEvent: (type: string, data: string) => void };
    external?: { notify?: (msg: string) => void };
  };
  const data = JSON.stringify({ url: abs });
  try {
    if (w.TelegramWebviewProxy?.postEvent) {
      w.TelegramWebviewProxy.postEvent('web_app_open_link', data);
      return true;
    }
    if (typeof w.external?.notify === 'function') {
      w.external.notify(JSON.stringify({ eventType: 'web_app_open_link', eventData: { url: abs } }));
      return true;
    }
  } catch {
    /* oddiy yo'l */
  }
  window.open(abs, '_blank');
  return true;
}

/** t.me havolasini Telegram'ning o'zida ochadi (chat tanlash, bot, kanal). Telegram tashqarisida — false. */
export function openTelegram(url: string): boolean {
  if (!inTelegramWebView() || !url.startsWith('https://t.me/')) return false;
  const tg = tgWebApp();
  try {
    if (tg?.openTelegramLink) {
      tg.openTelegramLink(url);
      return true;
    }
    // Telegram skripti yuklanmagan bo'lsa ham ilovaning o'z ko'prigi bor.
    const proxy = (window as unknown as { TelegramWebviewProxy?: { postEvent: (type: string, data: string) => void } }).TelegramWebviewProxy;
    if (!proxy) return false;
    proxy.postEvent('web_app_open_tg_link', JSON.stringify({ path_full: url.slice('https://t.me'.length) }));
    return true;
  } catch {
    return false;
  }
}

const atLeast = (tg: TgWebApp, v: string): boolean => {
  try {
    return !!tg.isVersionAtLeast?.(v);
  } catch {
    return false;
  }
};

/** SDK async yuklanadi — tayyor bo'lgach bir marta chaqiradi (10 soniyagacha kutadi). Bekor qilish funksiyasini qaytaradi. */
export function whenTelegram(fn: (tg: TgWebApp) => void): () => void {
  if (typeof window === 'undefined' || !inTelegramWebView()) return () => undefined;
  const ready = () => {
    const tg = tgWebApp();
    if (!tg?.isVersionAtLeast) return false;
    fn(tg);
    return true;
  };
  if (ready()) return () => undefined;
  let n = 0;
  const t = window.setInterval(() => (ready() || ++n > 40) && window.clearInterval(t), 250);
  return () => window.clearInterval(t);
}

/** Telegram oynasining sarlavha, fon va pastki chizig'i ilova rangida bo'ladi. */
export function paintTelegram(color: string): void {
  whenTelegram((tg) => {
    try {
      if (atLeast(tg, '6.9')) tg.setHeaderColor?.(color);
      if (atLeast(tg, '6.1')) tg.setBackgroundColor?.(color);
      if (atLeast(tg, '7.10')) tg.setBottomBarColor?.(color);
    } catch {
      /* eski Telegram — rang o'zgarmaydi */
    }
  });
}

/**
 * Mini App oynasi: pastga surish Telegram'ni yopib yubormasin — ro'yxat aylantirish, «tortib yangilash»
 * va pastki oynani tortib yopish aynan shu harakat bilan ishlaydi (Bot API 7.7+).
 */
export function initTelegramChrome(): void {
  if (typeof window === 'undefined' || !inTelegramWebView()) return;
  document.documentElement.classList.add('tg');
  whenTelegram((tg) => {
    try {
      if (atLeast(tg, '7.7')) tg.disableVerticalSwipes?.();
    } catch {
      /* eski Telegram */
    }
  });
}

/** Telegram'ning «orqaga» tugmasi: `on` bo'lsa ko'rinadi va `fn` ni chaqiradi. Tozalash funksiyasini qaytaradi. */
export function telegramBack(on: boolean, fn: () => void): () => void {
  let bound: TgWebApp['BackButton'];
  const cancel = whenTelegram((tg) => {
    const b = tg.BackButton;
    if (!b || !atLeast(tg, '6.1')) return;
    // Telegram'ning o'z tugmasi bo'lgan joyda ilovadagi «Orqaga» takrorlanmaydi.
    document.documentElement.classList.toggle('tg-back', on);
    if (!on) return b.hide();
    bound = b;
    b.onClick(fn);
    b.show();
  });
  return () => {
    cancel();
    bound?.offClick(fn);
  };
}
