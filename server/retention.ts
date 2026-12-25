// Kechki seriya eslatmasi (Telegram): kuniga ko'pi bilan bitta xabar, 18:00–21:00 (Toshkent).
// Kimga: Telegram orqali kirgan, eslatmani o'chirmagan va bugun hali dars qilmagan odamga.
//   • seriyasi tirik bo'lsa — har kuni boshqa matn bilan «bitta dars yetadi»;
//   • bir necha kun kirmagan bo'lsa — faqat 2, 4, 7, 14 va 30-kunda qisqa taklif (har kuni bezovta qilinmaydi).
// O'chirish: xabardagi tugma, /eslatma_off yoki ilovadagi Profil → «Seriya eslatmasi». Botni bloklaganlarga yozilmaydi.
import { db } from './db.ts';
import { ensureFriends, friendDone, friendList, learnerOf } from './friends.ts';
import { firstName, helpText, saverText } from './saver.ts';
import { cardAt, type DayCard } from './wordcard.ts';

const TZ_MS = 5 * 3600_000;
const H = 3600_000;
const D = 24 * H;
const BACK_DAYS = [2, 4, 7, 14, 30];

let ready: unknown = null;
function ensure() {
  if (ready === db()) return;
  db().exec(`CREATE TABLE IF NOT EXISTS retention (user_id TEXT PRIMARY KEY, last_sent INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, optout INTEGER NOT NULL DEFAULT 0)`);
  db().exec(`CREATE TABLE IF NOT EXISTS friend_tells (user_id TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
  ready = db();
}

const chatOf = (userId: string) => (db().prepare("SELECT subject FROM identities WHERE provider = 'telegram' AND user_id = ? LIMIT 1").get(userId) as { subject: string } | undefined)?.subject;
const optedOut = (userId: string) => (ensure(), !!(db().prepare('SELECT optout FROM retention WHERE user_id = ?').get(userId) as { optout: number } | undefined)?.optout);

/** Ilova sozlamasi uchun: Telegram ulanganmi va eslatma yoqilganmi. */
export function reminderState(userId: string): { linked: boolean; on: boolean } {
  const chat = chatOf(userId);
  return { linked: !!chat, on: !!chat && !optedOut(userId) };
}
export function setReminders(userId: string, on: boolean) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, optout) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET optout = excluded.optout').run(userId, on ? 0 : 1);
}
/** Xabar olishga rozi bo'lgan odamning Telegram chati (bo'lmasa null). */
export const reachable = (userId: string): string | null => (optedOut(userId) ? null : chatOf(userId) ?? null);

export function setReminderOptOut(chatId: string, off: boolean): boolean {
  const r = db().prepare("SELECT user_id FROM identities WHERE provider = 'telegram' AND subject = ?").get(chatId) as { user_id: string } | undefined;
  if (!r) return false;
  setReminders(r.user_id, !off);
  return true;
}

export type ReminderKind = 'streak' | 'comeback' | 'friend';
export interface Reminder { chat: string; userId: string; text: string; kind: ReminderKind; card?: DayCard | null }

/** Kechki oyna boshlangan vaqt yoki null. */
function eveningOf(now: number): number | null {
  const hour = new Date(now + TZ_MS).getUTCHours();
  return hour >= 18 && hour < 21 ? Math.floor((now + TZ_MS) / D) * D - TZ_MS + 18 * H : null;
}

const backText = (first: string, away: number) => [
  `👋 <b>${first}, Vivi sizni kutyapti.</b>\n\nBugun 3 daqiqalik dars bilan qaytishingiz mumkin.`,
  `🎁 <b>${first}, qaytganlarga sovg'a bor.</b>\n\nBitta dars qiling: ilova sizga tanga va soyabon beradi.`,
][away >= 7 ? 1 : 0];

/** Hozir yuborilishi kerak bo'lgan eslatmalar (ko'pi bilan `limit` ta). */
export function dueReminders(now = Date.now(), limit = 300): Reminder[] {
  ensure();
  const start = eveningOf(now);
  if (start === null) return [];
  const rows = db().prepare(`SELECT i.subject AS chat, u.id AS uid, u.name AS name FROM identities i
      JOIN users u ON u.id = i.user_id JOIN progress p ON p.user_id = u.id
      LEFT JOIN retention r ON r.user_id = u.id
      WHERE i.provider = 'telegram' AND COALESCE(r.optout, 0) = 0 AND COALESCE(r.last_sent, 0) < ? AND p.updated_at > ?
      LIMIT ?`).all(start, now - 32 * D, limit) as { chat: string; uid: string; name: string }[];
  const day = Math.floor((now + TZ_MS) / D);
  // Kun so'zi rasm-karta bo'lib shu xabarning o'zida boradi (alohida xabar yuborilmaydi).
  const card = cardAt(day);
  const word = card ? `\n\n📖 Kun so'zi: <b>${card.word.w}</b> — ${card.word.m}` : '';
  const out: Reminder[] = [];
  for (const r of rows) {
    const me = learnerOf(r.uid, now);
    if (me.today) continue;
    const first = firstName(me.name || r.name);
    if (me.streak > 0) {
      out.push({ chat: r.chat, userId: r.uid, kind: 'streak', text: saverText({ uid: r.uid, first, streak: me.streak, day, mascot: 'Vivi', friend: friendDone(r.uid, now) }) + word, card });
      continue;
    }
    const last = [...me.on].sort().pop();
    const away = last ? day - Math.floor(Date.parse(last) / D) : 0;
    if (BACK_DAYS.includes(away)) out.push({ chat: r.chat, userId: r.uid, kind: 'comeback', text: backText(first, away) + word, card });
  }
  return out;
}

/** Bugun dars qilgan odamga — do'stining soyaboni tugagan bo'lsa. Bir odamga ko'pi bilan 3 kunda bir marta. */
export function dueFriendHelp(now = Date.now(), limit = 200): Reminder[] {
  ensure();
  if (eveningOf(now) === null) return [];
  const rows = ensureFriends().prepare(`SELECT DISTINCT i.user_id AS uid, i.subject AS chat FROM identities i
      JOIN friends f ON f.a = i.user_id OR f.b = i.user_id
      LEFT JOIN retention r ON r.user_id = i.user_id LEFT JOIN friend_tells t ON t.user_id = i.user_id
      WHERE i.provider = 'telegram' AND COALESCE(r.optout, 0) = 0 AND COALESCE(t.at, 0) < ? LIMIT ?`).all(now - 3 * D, limit) as { uid: string; chat: string }[];
  const out: Reminder[] = [];
  for (const r of rows) {
    const me = learnerOf(r.uid, now);
    if (!me.today) continue;
    const f = friendList(r.uid, now).friends.find((x) => x.needsHelp && !x.gifted && x.streak >= 3);
    if (f) out.push({ chat: r.chat, userId: r.uid, kind: 'friend', text: helpText(firstName(me.name), f.name || "Do'stingiz", f.streak) });
  }
  return out;
}
export function markTold(userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT INTO friend_tells (user_id, at) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET at = excluded.at').run(userId, now);
}
export function markSent(userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, last_sent, sent) VALUES (?, ?, 1) ON CONFLICT(user_id) DO UPDATE SET last_sent = excluded.last_sent, sent = retention.sent + 1').run(userId, now);
}
/** Botni bloklagan (Telegram 403) — boshqa yozilmaydi. */
export const markBlocked = (userId: string) => setReminders(userId, false);
