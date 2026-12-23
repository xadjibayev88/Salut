// Do'stlar: server bilan aloqa, taklif havolasi va umumiy holat (seriya oynasi, yuqori panel nuqtasi).
import { useSyncExternalStore } from 'react';
import { inTelegram, tgWebApp } from './telegram';

export interface Friend { id: number; name: string; avatar: string; streak: number; best: number; today: boolean; together: number; needsHelp: boolean; called: boolean; gifted: boolean }
export interface FriendsData { code: string; bot: string | null; max: number; cost: number; friends: Friend[]; gifts: { id: number; name: string }[]; calls: { id: number; name: string }[] }
export type FriendsState = { status: 'idle' | 'ready' | 'guest' | 'offline'; data: FriendsData | null };

let state: FriendsState = { status: 'idle', data: null };
const subs = new Set<() => void>();
const set = (s: FriendsState) => {
  state = s;
  subs.forEach((f) => f());
};
export const friendsState = () => state;
export function useFriends(): FriendsState {
  return useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, friendsState);
}

const NET = "Internetga ulanib bo'lmadi. Qayta urinib ko'ring.";
async function call<T>(path: string, body?: unknown): Promise<{ ok: boolean; status: number; body: T & { message?: string } }> {
  try {
    const r = await fetch(`./api/${path}`, body === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status, body: (await r.json().catch(() => ({}))) as T & { message?: string } };
  } catch {
    return { ok: false, status: 0, body: { message: NET } as T & { message?: string } };
  }
}

export async function loadFriends(): Promise<void> {
  const r = await call<FriendsData>('friends');
  if (r.ok && Array.isArray(r.body.friends)) set({ status: 'ready', data: r.body });
  else if (r.status === 401) set({ status: 'guest', data: null });
  // Vaqtincha uzilish: oldingi ro'yxat ekranda qoladi.
  else if (!state.data) set({ status: 'offline', data: null });
}

export type FriendAction = 'add' | 'remove' | 'gift' | 'claim' | 'call' | 'code';
/** Amal: muvaffaqiyatli bo'lsa ro'yxat yangilanadi; aks holda sababi qaytadi. */
export async function friendAct(kind: FriendAction, body: { id?: number; code?: string } = {}): Promise<{ ok: true; name?: string; cost?: number } | { ok: false; message: string }> {
  const r = await call<{ ok?: boolean; name?: string; cost?: number }>(`friends/${kind}`, body);
  if (r.ok && r.body.ok) {
    await loadFriends();
    return { ok: true, name: r.body.name, cost: r.body.cost };
  }
  return { ok: false, message: r.body.message || NET };
}
export const peekFriend = (code: string) => call<{ ok?: boolean; name?: string; avatar?: string; already?: boolean }>('friends/peek', { code });

export const getReminders = () => call<{ linked: boolean; on: boolean }>('reminders');
export const saveReminders = (on: boolean) => call<{ linked: boolean; on: boolean }>('reminders', { on });

// ---------- Taklif ----------

export const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
/** Bot bo'lsa — bot havolasi (ilova Telegram ichida, hisob bilan ochiladi), aks holda sayt havolasi. */
export const inviteLink = (d: Pick<FriendsData, 'code' | 'bot'>, origin = location.origin + location.pathname): string =>
  d.bot ? `https://t.me/${d.bot}?start=do_${d.code}` : `${origin.replace(/\/$/, '')}/?do=${d.code}`;

/** Ulashish: Telegram ichida — chat tanlash oynasi, telefonda — tizim oynasi, aks holda Telegram'ning ulashish sahifasi. */
export async function shareInvite(d: Pick<FriendsData, 'code' | 'bot'>, text: string): Promise<void> {
  const url = inviteLink(d);
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  const tg = tgWebApp() as { openTelegramLink?: (u: string) => void } | null;
  if (inTelegram() && tg?.openTelegramLink) return tg.openTelegramLink(tgUrl);
  if (navigator.share) return navigator.share({ text, url }).catch(() => undefined);
  window.open(tgUrl, '_blank', 'noopener');
}

const INVITE = 'friends.invite';
/** Havola bilan kelgan taklif (?do=KOD) yoki «do'stlar» oynasi (?friends=1): manzil tozalanadi, kod kirish tugaguncha saqlanadi. */
export function catchInvite(): void {
  try {
    const q = new URLSearchParams(location.search);
    const code = cleanCode(q.get('do') ?? '');
    const open = q.has('friends') || code.length === 8;
    if (!open) return;
    q.delete('do');
    q.delete('friends');
    history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
    localStorage.setItem(INVITE, code.length === 8 ? code : 'open');
  } catch {
    /* saqlash bloklangan — taklif kodini qo'lda yozish mumkin */
  }
}
/** Kutib turgan taklif: kod yoki 'open' (faqat oynani ochish). */
export function pendingInvite(): string | null {
  try {
    return localStorage.getItem(INVITE);
  } catch {
    return null;
  }
}
export function clearInvite(): void {
  try {
    localStorage.removeItem(INVITE);
  } catch {
    /* yo'q */
  }
}
