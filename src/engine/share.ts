// Ulashish: bitta joyda. Telegram ichidagi brauzer navigator.share va fayl yuklashni bilmaydi (tugma jim turib qolardi),
// shuning uchun u yerda Telegram'ning o'z oynasi ochiladi; telefon brauzerida — tizim oynasi; kompyuterda — yuklab olish.
import { inTelegramWebView, tgInitData, tgWebApp } from './telegram';

type ShareTg = {
  isVersionAtLeast?: (v: string) => boolean;
  openTelegramLink?: (url: string) => void;
  shareMessage?: (id: string, done?: (sent: boolean) => void) => void;
  onEvent?: (name: string, fn: (e?: { error?: string }) => void) => void;
  offEvent?: (name: string, fn: (e?: { error?: string }) => void) => void;
};
export type Shared = 'ok' | 'cancel' | 'copied' | 'saved';

/** Bot havolasi (public/site-config.js), bo'lmasa sayt manzili. */
export const appLink = (): string => {
  const cfg = (window as unknown as { VOILA_SITE?: { telegram?: string; shareUrl?: string } }).VOILA_SITE ?? {};
  return cfg.telegram?.trim() || cfg.shareUrl?.trim() || `${location.origin}${location.pathname}`;
};

export const chatLink = (url: string, text: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

/** t.me havolasini Telegram'ning o'zida ochadi; skript hali yuklanmagan bo'lsa — ilovaning o'z ko'prigi orqali. */
export function openTgLink(url: string): boolean {
  if (!inTelegramWebView()) return false;
  try {
    const tg = tgWebApp() as ShareTg | null;
    if (tg?.openTelegramLink) {
      tg.openTelegramLink(url);
      return true;
    }
    const u = new URL(url);
    const proxy = (window as unknown as { TelegramWebviewProxy?: { postEvent: (type: string, data: string) => void } }).TelegramWebviewProxy;
    if (proxy?.postEvent) {
      proxy.postEvent('web_app_open_tg_link', JSON.stringify({ path_full: u.pathname + u.search }));
      return true;
    }
  } catch {
    /* oddiy havola */
  }
  window.open(url, '_blank');
  return true;
}

/** Android ilova (APK) ichidagi WebView: tashqi havola telefonning o'zida ochiladi. */
const appWebView = () => /; wv\)/.test(navigator.userAgent);

export async function shareLink(text: string, url: string): Promise<Shared> {
  if (openTgLink(chatLink(url, text))) return 'ok';
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return 'ok';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancel';
    }
  }
  if (appWebView()) {
    window.open(chatLink(url, text), '_blank');
    return 'ok';
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
  } catch {
    window.prompt('Havolani nusxalang:', url);
  }
  return 'copied';
}

async function upload(image: Blob, text: string): Promise<{ page: string; msg: string | null } | null> {
  try {
    const data = await new Promise<string>((ok, no) => {
      const f = new FileReader();
      f.onload = () => ok(String(f.result).split(',')[1] ?? '');
      f.onerror = no;
      f.readAsDataURL(image);
    });
    const init = tgInitData();
    const r = await fetch('./api/share', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', ...(init ? { 'x-tg-init': init } : {}) },
      body: JSON.stringify({ image: data, text }),
    });
    return r.ok ? ((await r.json()) as { page: string; msg: string | null }) : null;
  } catch {
    return null;
  }
}

/** Telegram'ning «kimga yuborasiz?» oynasi. Ocholmasa (foydalanuvchi bekor qilganidan boshqa sabab) — `fallback`. */
function shareMessage(id: string, fallback: () => void): boolean {
  const tg = tgWebApp() as ShareTg | null;
  if (!tg?.shareMessage || !tg.isVersionAtLeast?.('8.0')) return false;
  const failed = (e?: { error?: string }) => {
    off();
    if (e?.error && e.error !== 'USER_DECLINED') fallback();
  };
  const off = () => {
    tg.offEvent?.('shareMessageFailed', failed);
    tg.offEvent?.('shareMessageSent', off);
  };
  try {
    tg.onEvent?.('shareMessageFailed', failed);
    tg.onEvent?.('shareMessageSent', off);
    tg.shareMessage(id);
    return true;
  } catch {
    off();
    return false;
  }
}

/** Rasm (JPEG) va qisqa matnni ulashadi. Har qanday holatda biror oyna ochiladi — tugma hech qachon jim qolmaydi. */
export async function sharePicture(file: File, text: string): Promise<Shared> {
  if (!inTelegramWebView()) {
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        return 'ok';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'cancel';
      }
    }
    if (!appWebView()) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return 'saved';
    }
  }
  const up = await upload(file, text);
  const asLink = () => shareLink(text, up?.page ?? appLink());
  if (up?.msg && shareMessage(up.msg, () => void asLink())) return 'ok';
  return asLink();
}
