// Narx oshishi e'lonlari (egasi buyrug'i, 2026-12-11): 18-dekabrdan Voilà Super narxi 2 barobar.
// Har foydalanuvchiga bir marta; qayta ishga tushganda davom etadi. Faqat 10:00–21:00 (Toshkent).
import { db } from './db.ts';
import { hikeAt, priceUzs } from './billing.ts';

const TZ_MS = 5 * 3600_000;
const H = 3600_000;
const D = 24 * H;
const som = (n: number) => n.toLocaleString('ru-RU').replace(/ /g, ' ');

let ready: unknown = null;
function ensure() {
  if (ready === db()) return;
  db().exec(`CREATE TABLE IF NOT EXISTS broadcasts (id TEXT NOT NULL, user_id TEXT NOT NULL, sent_at INTEGER NOT NULL, PRIMARY KEY (id, user_id))`);
  db().exec(`CREATE TABLE IF NOT EXISTS broadcast_blocked (user_id TEXT PRIMARY KEY)`);
  ready = db();
}

/** «6 kun 5 soat» ko'rinishida qolgan vaqt. */
export function leftText(ms: number): string {
  if (ms <= 0) return '0 soat';
  const d = Math.floor(ms / D);
  const h = Math.floor((ms % D) / H);
  if (d >= 1) return `${d} kun${h ? ` ${h} soat` : ''}`;
  const m = Math.floor((ms % H) / 60_000);
  return `${h} soat${m ? ` ${m} daqiqa` : ''}`;
}

export interface Broadcast { id: string; from: number; to: number; text: (now: number) => string }

export function hikeBroadcasts(): Broadcast[] {
  const at = hikeAt();
  const price = (now: number) => `▫️ 1 hafta — <b>${som(priceUzs('week', now))}</b> → ${som(priceUzs('week', at))} so'm\n🔥 1 oy — <b>${som(priceUzs('month', now))}</b> → ${som(priceUzs('month', at))} so'm\n▫️ 3 oy — <b>${som(priceUzs('quarter', now))}</b> → ${som(priceUzs('quarter', at))} so'm`;
  return [
    {
      id: 'hike-announce-2026-12', from: 0, to: at - D,
      text: (now) => `📢 <b>Muhim e'lon: 18-dekabrdan Voilà Super narxi 2 barobar oshadi!</b>\n\nHozirgi narxda obuna bo'lib ulgurib qoling 👇\n\n${price(now)}\n\n⌛ Qoldi: <b>${leftText(at - now)}</b>\n\n🇫🇷 Super bilan: AI ustoz bilan cheksiz suhbat, jonli ovozli mashq, reklamasiz darslar.\n\nObuna bo'lganlar uchun narx o'zgarmaydi — muddati tugaguncha.`,
    },
    {
      id: 'hike-lastday-2026-12', from: at - D, to: at,
      text: (now) => `⏰ <b>Oxirgi kun! Ertadan Voilà Super narxi 2 barobar oshadi.</b>\n\n${price(now)}\n\n⌛ Qoldi: <b>${leftText(at - now)}</b>\n\nHozirgi narx bugun yarim tungacha amal qiladi 👇`,
    },
  ];
}

export function broadcastTargets(id: string, limit = 300): { chat: string; userId: string }[] {
  ensure();
  return db().prepare(`SELECT i.subject AS chat, i.user_id AS userId FROM identities i
      WHERE i.provider = 'telegram' AND NOT EXISTS (SELECT 1 FROM broadcast_blocked x WHERE x.user_id = i.user_id)
        AND NOT EXISTS (SELECT 1 FROM broadcasts b WHERE b.id = ? AND b.user_id = i.user_id) LIMIT ?`).all(id, limit) as { chat: string; userId: string }[];
}
export function markBroadcast(id: string, userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT OR IGNORE INTO broadcasts (id, user_id, sent_at) VALUES (?, ?, ?)').run(id, userId, now);
}
export function markBroadcastBlocked(userId: string) {
  ensure();
  db().prepare('INSERT OR IGNORE INTO broadcast_blocked (user_id) VALUES (?)').run(userId);
}
export function broadcastOpen(b: Broadcast, now = Date.now()): boolean {
  const hour = new Date(now + TZ_MS).getUTCHours();
  return now >= b.from && now < b.to && hour >= 10 && hour < 21;
}
