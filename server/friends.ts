// Do'stlar bilan birgalikdagi seriya. Do'stlik faqat taklif kodi orqali va ikkala tomon xohlagandagina bo'ladi.
// Do'stlar ko'radigani: birinchi ism, avatar, seriya va bugun dars qilgani. Email, familiya va ID hech qachon yuborilmaydi.
// Birgalikdagi seriya saqlanmaydi: har safar ikkala odamning haqiqiy dars kunlaridan hisoblanadi.
import { randomInt } from 'node:crypto';
import { progressStates } from './accounts.ts';
import { db, tx } from './db.ts';

export const MAX_FRIENDS = 30;
/** Soyabon sovg'asi narxi — do'kondagi bilan bir xil (engine/game.ts → FREEZE_COST). */
export const GIFT_COST = 200;
const DAY = 86_400_000;
const TZ = 5 * 3600_000; // Toshkent
/** O'xshash belgilar (0/O, 1/I/L) yo'q. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJ-KM-NP-Z2-9]{8}$/;

type Row = Record<string, unknown>;
type Fail = { ok: false; status: number; message: string };
const fail = (status: number, message: string): Fail => ({ ok: false, status, message });

let ready: unknown = null;
export function ensureFriends() {
  if (ready === db()) return db();
  db().exec(`
    CREATE TABLE IF NOT EXISTS friend_codes (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS friends (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL, UNIQUE (a, b), CHECK (a < b));
    CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
    CREATE TABLE IF NOT EXISTS friend_gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL, claimed_at INTEGER);
    CREATE INDEX IF NOT EXISTS friend_gifts_to ON friend_gifts(to_id, claimed_at);
    CREATE TABLE IF NOT EXISTS friend_calls (
      from_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL, PRIMARY KEY (from_id, to_id, day));
  `);
  ready = db();
  return db();
}

// ---------- Kunlar ----------

export const dayOf = (now: number) => new Date(now + TZ).toISOString().slice(0, 10);
export const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Bir odamning kunlari: dars qilgan va soyabon saqlagan. */
export interface Marks { on: Set<string>; frozen: Set<string> }

/** Ikkalasi ham dars qilgan ketma-ket kunlar. Bugun hali tugamagan bo'lsa, kecha tugagan qator saqlanib turadi; soyabon qatorni uzmaydi, lekin kun ham qo'shmaydi. */
export function sharedStreak(a: Marks, b: Marks, since: string, today: string): number {
  const both = (d: string) => a.on.has(d) && b.on.has(d);
  const kept = (d: string) => (a.on.has(d) || a.frozen.has(d)) && (b.on.has(d) || b.frozen.has(d));
  let n = 0;
  for (let d = both(today) ? today : shift(today, -1); d >= since; d = shift(d, -1)) {
    if (both(d)) n++;
    else if (!kept(d)) break;
  }
  return n;
}

export interface Learner extends Marks { name: string; avatar: string; streak: number; best: number; freezes: number; gems: number; today: boolean }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** O'quvchining haqiqiy holati (Safar'da — hamma til kurslari birga: qaysi kursda bo'lsa ham dars qilgan kuni hisoblanadi). */
export function learnerOf(uid: string, now = Date.now()): Learner {
  const u = db().prepare('SELECT name FROM users WHERE id = ?').get(uid) as { name: string } | undefined;
  const today = dayOf(now);
  const out: Learner = { name: '', avatar: '', streak: 0, best: 0, freezes: 0, gems: 0, today: false, on: new Set(), frozen: new Set() };
  for (const raw of progressStates(uid)) {
    const s = (raw && typeof raw === 'object' ? raw : {}) as Row;
    for (const d of Object.keys((s.xpByDay as Row) ?? {})) out.on.add(d);
    for (const d of Array.isArray(s.frozenDays) ? s.frozenDays : []) out.frozen.add(String(d));
    const last = typeof s.lastActiveDay === 'string' ? s.lastActiveDay : '';
    const freezes = num(s.streakFreezes);
    // Ilova ochilmagan kunlar: soyabon yetsa seriya turadi, yetmasa — uzilgan.
    const missed = last ? Math.max(0, Math.round((Date.parse(today) - Date.parse(last)) / DAY) - 1) : 0;
    const streak = last && missed <= freezes ? num(s.streak) : 0;
    if (streak > out.streak || (!out.streak && freezes > out.freezes)) out.freezes = Math.max(0, freezes - missed);
    out.streak = Math.max(out.streak, streak);
    out.best = Math.max(out.best, num(s.longestStreak));
    out.gems = Math.max(out.gems, num(s.gems));
    out.name ||= String(s.name ?? '').trim();
    const av = typeof s.avatar === 'string' && s.avatar.length <= 400 && !s.avatar.startsWith('data:') && !/[<>"']/.test(s.avatar) ? s.avatar : '';
    out.avatar ||= av;
  }
  out.today = out.on.has(today);
  out.name = (out.name || String(u?.name ?? '').trim()).split(/\s+/)[0].slice(0, 16);
  return out;
}

// ---------- Kod va do'stlik ----------

const pair = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const cleanCode = (raw: unknown) => String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

export function myCode(uid: string, fresh = false): string {
  const d = ensureFriends();
  const old = d.prepare('SELECT code FROM friend_codes WHERE user_id = ?').get(uid) as { code: string } | undefined;
  if (old && !fresh) return old.code;
  for (let i = 0; ; i++) {
    try {
      const code = newCode();
      d.prepare('INSERT INTO friend_codes (user_id, code, created_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET code = excluded.code, created_at = excluded.created_at').run(uid, code, Date.now());
      return code;
    } catch (e) {
      if (i > 4) throw e; // kod to'qnashuvi deyarli bo'lmaydi
    }
  }
}

const ownerOf = (code: string) => (CODE.test(code) ? (ensureFriends().prepare('SELECT user_id AS id FROM friend_codes WHERE code = ?').get(code) as { id: string } | undefined)?.id : undefined);
const count = (uid: string) => (ensureFriends().prepare('SELECT COUNT(*) AS n FROM friends WHERE a = ? OR b = ?').get(uid, uid) as { n: number }).n;

/** Taklif havolasi ochilganda: kim chaqirgani (faqat ism va avatar). */
export function peekCode(uid: string, raw: unknown): { ok: true; name: string; avatar: string; already: boolean } | Fail {
  const who = ownerOf(cleanCode(raw));
  if (!who) return fail(404, "Bunday kod topilmadi. Do'stingizdan yangi kod so'rang.");
  if (who === uid) return fail(400, "Bu sizning o'z kodingiz. Uni do'stingizga yuboring.");
  const l = learnerOf(who);
  return { ok: true, name: l.name, avatar: l.avatar, already: !!ensureFriends().prepare('SELECT 1 FROM friends WHERE a = ? AND b = ?').get(...pair(uid, who)) };
}

export function addFriend(uid: string, raw: unknown, now = Date.now()): { ok: true; name: string } | Fail {
  const who = ownerOf(cleanCode(raw));
  if (!who) return fail(404, "Bunday kod topilmadi. Do'stingizdan yangi kod so'rang.");
  if (who === uid) return fail(400, "Bu sizning o'z kodingiz. Uni do'stingizga yuboring.");
  const name = learnerOf(who, now).name;
  if (ensureFriends().prepare('SELECT 1 FROM friends WHERE a = ? AND b = ?').get(...pair(uid, who))) return { ok: true, name };
  if (count(uid) >= MAX_FRIENDS) return fail(400, `Do'stlar soni ${MAX_FRIENDS} tadan oshmaydi`);
  if (count(who) >= MAX_FRIENDS) return fail(400, "Do'stingizning ro'yxati to'la");
  ensureFriends().prepare('INSERT OR IGNORE INTO friends (a, b, created_at) VALUES (?, ?, ?)').run(...pair(uid, who), now);
  return { ok: true, name };
}

/** Do'stlik raqami faqat shu ikki odamga tegishli bo'lsa ishlaydi. */
function other(uid: string, id: unknown): { who: string; since: number } | null {
  const r = ensureFriends().prepare('SELECT a, b, created_at AS since FROM friends WHERE id = ? AND (a = ? OR b = ?)').get(Number(id) || 0, uid, uid) as { a: string; b: string; since: number } | undefined;
  return r ? { who: r.a === uid ? r.b : r.a, since: r.since } : null;
}

export function removeFriend(uid: string, id: unknown): { ok: true } | Fail {
  if (!other(uid, id)) return fail(404, "Do'st topilmadi");
  ensureFriends().prepare('DELETE FROM friends WHERE id = ?').run(Number(id));
  return { ok: true };
}

export interface FriendRow { id: number; name: string; avatar: string; streak: number; best: number; today: boolean; together: number; needsHelp: boolean; called: boolean; gifted: boolean }

const GIFT_OPEN = 'SELECT COUNT(*) AS n FROM friend_gifts WHERE to_id = ? AND claimed_at IS NULL';
const CALLED = 'SELECT 1 FROM friend_calls WHERE from_id = ? AND to_id = ? AND day = ?';
const giftedToday = (uid: string, who: string, now: number) =>
  !!ensureFriends().prepare('SELECT 1 FROM friend_gifts WHERE from_id = ? AND to_id = ? AND created_at >= ?').get(uid, who, Date.parse(`${dayOf(now)}T00:00:00Z`) - TZ);

export function friendList(uid: string, now = Date.now()) {
  const d = ensureFriends();
  const today = dayOf(now);
  const me = learnerOf(uid, now);
  const rows = d.prepare('SELECT id, a, b, created_at AS since FROM friends WHERE a = ? OR b = ? ORDER BY id').all(uid, uid) as { id: number; a: string; b: string; since: number }[];
  const friends = rows.map((r): FriendRow => {
    const who = r.a === uid ? r.b : r.a;
    const f = learnerOf(who, now);
    const waiting = (d.prepare(GIFT_OPEN).get(who) as { n: number }).n;
    return {
      id: r.id, name: f.name, avatar: f.avatar, streak: f.streak, best: f.best, today: f.today,
      together: sharedStreak(me, f, dayOf(r.since), today),
      needsHelp: f.streak >= 2 && !f.today && f.freezes === 0 && waiting === 0,
      called: !!d.prepare(CALLED).get(uid, who, today),
      gifted: giftedToday(uid, who, now),
    };
  }).sort((x, y) => y.together - x.together || y.streak - x.streak || x.id - y.id);
  const from = (sql: string, ...args: (string | number)[]) => (d.prepare(sql).all(...args) as { id: number; who: string }[]).map((g) => ({ id: g.id, name: learnerOf(g.who, now).name }));
  return {
    code: myCode(uid), max: MAX_FRIENDS, cost: GIFT_COST, friends,
    gifts: from('SELECT id, from_id AS who FROM friend_gifts WHERE to_id = ? AND claimed_at IS NULL ORDER BY id LIMIT 10', uid),
    // Bugun dars qilib bo'lgan odamga chaqiruv ko'rsatilmaydi.
    calls: me.today ? [] : from('SELECT c.rowid AS id, c.from_id AS who FROM friend_calls c WHERE c.to_id = ? AND c.day = ? LIMIT 5', uid, today),
  };
}

// ---------- Soyabon sovg'asi va chaqiruv ----------

export function giftFreeze(uid: string, id: unknown, now = Date.now()): { ok: true; cost: number } | Fail {
  return tx(() => {
    const o = other(uid, id);
    if (!o) return fail(404, "Do'st topilmadi");
    if (giftedToday(uid, o.who, now)) return fail(400, "Bugun shu do'stingizga soyabon yuborgansiz");
    if ((ensureFriends().prepare(GIFT_OPEN).get(o.who) as { n: number }).n > 0) return fail(400, "Do'stingizda ochilmagan sovg'a bor");
    if (learnerOf(uid, now).gems < GIFT_COST) return fail(400, 'Tanga yetmaydi');
    ensureFriends().prepare('INSERT INTO friend_gifts (from_id, to_id, created_at) VALUES (?, ?, ?)').run(uid, o.who, now);
    return { ok: true as const, cost: GIFT_COST };
  });
}

/** Sovg'a faqat bir marta olinadi. */
export function claimGift(uid: string, id: unknown, now = Date.now()): { ok: true } | Fail {
  const r = ensureFriends().prepare('UPDATE friend_gifts SET claimed_at = ? WHERE id = ? AND to_id = ? AND claimed_at IS NULL').run(now, Number(id) || 0, uid);
  return r.changes ? { ok: true } : fail(404, "Sovg'a topilmadi yoki olib bo'lingan");
}

/** «Birga o'qiymizmi?» — bir do'stga kuniga bir marta. Telegram ulangan bo'lsa, xabar uchun chat ham qaytadi. */
export function callFriend(uid: string, id: unknown, now = Date.now()): { ok: true; to: string } | Fail {
  const o = other(uid, id);
  if (!o) return fail(404, "Do'st topilmadi");
  if (learnerOf(o.who, now).today) return fail(400, "Do'stingiz bugun dars qilib bo'lgan");
  const r = ensureFriends().prepare('INSERT OR IGNORE INTO friend_calls (from_id, to_id, day) VALUES (?, ?, ?)').run(uid, o.who, dayOf(now));
  return r.changes ? { ok: true, to: o.who } : fail(400, "Bugun shu do'stingizni chaqirgansiz");
}

/** Kechki eslatma uchun: bugun dars qilib bo'lgan do'st va birgalikdagi seriya (eng uzuni). */
export function friendDone(uid: string, now = Date.now()): { name: string; together: number } | null {
  const best = friendList(uid, now).friends.find((f) => f.today && f.together > 0);
  return best ? { name: best.name, together: best.together } : null;
}
