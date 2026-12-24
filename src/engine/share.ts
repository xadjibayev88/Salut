// Ulashish: rasm va matn. Telegram ichida brauzerning «ulashish» oynasi ishlamaydi, shuning uchun u yerda Telegram'ning o'z yo'llari
// ishlatiladi (chatga yuborish, hikoya, saqlash); boshqa joyda — telefonning ulashish oynasi yoki yuklab olish.
import { useSyncExternalStore } from 'react';
import { translateText } from '../i18n';
import { friendsState, inviteLink, loadFriends } from './friends';
import { inTelegramWebView, openTelegram, tgInitData, tgWebApp } from './telegram';

export interface ShareJob {
  /** Rasmni chizadi (JPEG). */
  draw: () => Promise<Blob>;
  width: number;
  height: number;
  name: string;
  text: string;
}
/** Telegram uchun serverga qo'yilgan rasm: ochiq havola va tayyor xabar. */
export interface Uploaded { url: string; msg: string | null; page?: string | null }
export type Shared = 'sent' | 'copied' | 'cancelled' | 'failed';

// ---------- Oyna ----------
let job: ShareJob | null = null;
const subs = new Set<() => void>();
const set = (j: ShareJob | null) => {
  job = j;
  subs.forEach((f) => f());
};
export const openShare = (j: ShareJob): void => set(j);
export const closeShare = (): void => set(null);
export const useShare = (): ShareJob | null => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => job);

// ---------- Havola ----------
/** Do'stlik kodi bo'lsa — taklif havolasi, aks holda ilova manzili. */
export async function appLink(): Promise<string> {
  if (friendsState().status === 'idle') await loadFriends().catch(() => undefined);
  const d = friendsState().data;
  if (d) return inviteLink(d);
  const site = (window as unknown as { VOILA_SITE?: { shareUrl?: string } }).VOILA_SITE?.shareUrl?.trim();
  return site || location.origin + location.pathname;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Telegram va eski WebView'da ruxsat bo'lmasligi mumkin — eski yo'l.
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;opacity:0;inset:0 auto auto 0';
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* nusxalab bo'lmadi */
    }
    t.remove();
    return ok;
  }
}

const tgShare = (url: string, text: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
/** Matn va havola: Telegram ichida — chat tanlash oynasi, telefonda — tizim oynasi, bo'lmasa — nusxalanadi. */
export async function shareText(text: string, url: string): Promise<Shared> {
  if (inTelegramWebView() && openTelegram(tgShare(url, text))) return 'sent';
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return 'sent';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(`${text}\n${url}`)) ? 'copied' : 'failed';
}
/** Telegram'ning ulashish sahifasi — istalgan joydan. */
export const shareInTelegram = (text: string, url: string): void => {
  if (!openTelegram(tgShare(url, text))) window.open(tgShare(url, text), '_blank', 'noopener');
};

// ---------- Rasm ----------
const base64 = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => no(new Error('rasm'));
  r.readAsDataURL(b);
});
/** Telegram rasmni faqat ochiq havoladan oladi: rasm serverga vaqtincha qo'yiladi. Bo'lmasa — null, matn bilan ulashiladi. */
export async function uploadCard(blob: Blob, j: ShareJob, link: string): Promise<Uploaded | null> {
  const initData = tgInitData();
  if (!initData) return null;
  try {
    const r = await fetch('./api/share', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ initData, image: await base64(blob), text: j.text, link, w: j.width, h: j.height, button: translateText('Ilovani ochish') ?? 'Ilovani ochish' }),
    });
    const b = (await r.json().catch(() => null)) as Uploaded | null;
    return r.ok && b && typeof b.url === 'string' ? b : null;
  } catch {
    return null;
  }
}

type Tg = {
  platform?: string;
  isVersionAtLeast?: (v: string) => boolean;
  shareMessage?: (id: string, cb?: (sent: boolean) => void) => void;
  shareToStory?: (url: string, p?: { text?: string }) => void;
  downloadFile?: (p: { url: string; file_name: string }, cb?: (ok: boolean) => void) => void;
};
const tgCan = (v: string, m: keyof Tg): Tg | null => {
  const tg = tgWebApp() as Tg | null;
  return tg && typeof tg[m] === 'function' && tg.isVersionAtLeast?.(v) ? tg : null;
};
export const canStory = (): boolean => !!tgCan('7.8', 'shareToStory') && /^(android|ios)/.test((tgWebApp() as Tg | null)?.platform ?? '');

/** Chatga: rasmli tayyor xabar, u bo'lmasa — matn va havola. */
export function sendToChat(up: Uploaded | null, text: string, link: string): Promise<Shared> {
  const tg = up?.msg ? tgCan('8.0', 'shareMessage') : null;
  const plain = () => shareText(up?.page ? `${text}\n${link}` : text, up?.page ?? link); // havolada rasm ko'rinadi
  if (!tg || !up?.msg) return plain();
  return new Promise((done) => {
    try {
      tg.shareMessage!(up.msg!, (sent) => done(sent ? 'sent' : 'cancelled'));
    } catch {
      void plain().then(done);
    }
  });
}
export function sendToStory(up: Uploaded, text: string): void {
  tgCan('7.8', 'shareToStory')?.shareToStory!(up.url, { text: text.slice(0, 200) });
}

const saveBlob = (blob: Blob, name: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
/** Rasmni saqlash: Telegram ichida — uning yuklab olish oynasi (eski versiyada telefon brauzeri), boshqa joyda — fayl. */
export function saveCard(up: Uploaded | null, blob: Blob, name: string): Promise<Shared> {
  if (!inTelegramWebView()) {
    saveBlob(blob, name);
    return Promise.resolve('sent');
  }
  if (!up) return Promise.resolve('failed');
  const url = `${up.url}&d=1`;
  const tg = tgCan('8.0', 'downloadFile');
  if (!tg) {
    (tgWebApp() as { openLink?: (u: string) => void } | null)?.openLink?.(url);
    return Promise.resolve('sent');
  }
  return new Promise((done) => tg.downloadFile!({ url, file_name: name }, (ok) => done(ok ? 'sent' : 'cancelled')));
}
/** Telefonning ulashish oynasi (rasm bilan). null — bu brauzerda yo'q. */
export function systemShare(blob: Blob, name: string, text: string, link: string): (() => Promise<Shared>) | null {
  if (inTelegramWebView() || !navigator.canShare) return null;
  const files = [new File([blob], name, { type: 'image/jpeg' })];
  if (!navigator.canShare({ files })) return null;
  return () => navigator.share({ files, text: `${text}\n${link}` }).then(() => 'sent' as const, (e: Error) => (e.name === 'AbortError' ? 'cancelled' : 'failed'));
}
