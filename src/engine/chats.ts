// Vivi bilan suhbatlar ro'yxati: yangi, nomlash, qidirish, o'chirish. Telefonda saqlanadi.
// Eski ko'rinish (har mavzuga bitta suhbat, «salut.chat.v1») birinchi ochilishda ko'chiriladi; eski kalit o'chirilmaydi.
import { SCENARIOS, type ChatMessage, type Scenario } from './tutor';

export type Vote = 'up' | 'down';
export type StoredMessage = ChatMessage & { vote?: Vote };
export type Chat = { id: string; scenario: Scenario; title: string; named?: boolean; messages: StoredMessage[]; at: number };

const KEY = 'voila.chats.v2';
const OLD_KEY = 'salut.chat.v1';
const MAX_CHATS = 40;
export const MAX_MESSAGES = 60;
const TITLE_MAX = 44;

export const newId = (): string => Math.random().toString(36).slice(2, 10);
const isScenario = (v: unknown): v is Scenario => SCENARIOS.some((s) => s.id === v);

export function titleFrom(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > TITLE_MAX ? `${t.slice(0, TITLE_MAX - 1).trimEnd()}…` : t;
}
export const createChat = (scenario: Scenario, now = Date.now()): Chat => ({ id: newId(), scenario, title: '', messages: [], at: now });

function clean(v: unknown): Chat | null {
  const c = v as Partial<Chat> | null;
  if (!c || typeof c.id !== 'string' || !isScenario(c.scenario) || !Array.isArray(c.messages)) return null;
  const messages = c.messages.filter((m) => m && (m.role === 'user' || m.role === 'tutor') && typeof m.text === 'string');
  return { id: c.id, scenario: c.scenario, title: typeof c.title === 'string' ? c.title : '', named: !!c.named, messages, at: Number(c.at) || 0 };
}

export function migrate(raw: string | null, now = Date.now()): Chat[] {
  try {
    const old = JSON.parse(raw ?? '{}') as Record<string, ChatMessage[]>;
    return Object.entries(old)
      .filter(([s, m]) => isScenario(s) && Array.isArray(m) && m.length > 0)
      .map(([s, m]) => ({ id: newId(), scenario: s as Scenario, title: titleFrom(m.find((x) => x.role === 'user')?.text ?? ''), messages: m, at: m[m.length - 1].ts || now }));
  } catch {
    return [];
  }
}

export function loadChats(): Chat[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return migrate(localStorage.getItem(OLD_KEY));
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.map(clean).filter((c): c is Chat => !!c) : [];
  } catch {
    return [];
  }
}
export function saveChats(chats: readonly Chat[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(sortChats(chats).filter((c) => c.messages.length > 0).slice(0, MAX_CHATS)));
  } catch {
    /* xotira to'la — suhbat shu sessiyada qoladi */
  }
}

export const sortChats = (chats: readonly Chat[]): Chat[] => [...chats].sort((a, b) => b.at - a.at);

export function patchMessages(chat: Chat, fn: (m: StoredMessage[]) => StoredMessage[], now = Date.now()): Chat {
  const messages = fn(chat.messages).slice(-MAX_MESSAGES);
  const first = messages.find((m) => m.role === 'user')?.text ?? '';
  return { ...chat, messages, at: now, title: chat.named ? chat.title : titleFrom(first) };
}
export const renameChat = (chat: Chat, title: string): Chat => (title.trim() ? { ...chat, title: titleFrom(title), named: true } : chat);

export function findChats(chats: readonly Chat[], q: string): Chat[] {
  const f = q.trim().toLowerCase();
  const list = sortChats(chats).filter((c) => c.messages.length > 0);
  return f ? list.filter((c) => `${c.title} ${c.messages.map((m) => m.text).join(' ')}`.toLowerCase().includes(f)) : list;
}
