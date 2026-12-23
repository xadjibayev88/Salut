// Hisob xavfsizligi: parolni almashtirish va tiklash, barcha qurilmalardan chiqish, ma'lumotni yuklab olish, kunlik AI hisobi.
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { checkPassword, getProgress, getUser, hashPassword, revokeSessions, type AuthResult } from './accounts.ts';
import { activePlan } from './billing.ts';
import { db } from './db.ts';

type Fail = { ok: false; status: number; message: string };
const fail = (status: number, message: string): Fail => ({ ok: false, status, message });

const PASS_MIN = 8;
const PASS_MAX = 200;
const RESET_TTL_MS = 15 * 60_000;
const RESET_TRIES = 5;
const RESET_GAP_MS = 60_000;
const MAIL_TIMEOUT_MS = 8000;

function goodPassword(raw: unknown): string | null {
  const p = typeof raw === 'string' ? raw : '';
  return p.length >= PASS_MIN && p.length <= PASS_MAX ? p : null;
}
const passwordOf = (uid: string): string | null =>
  (db().prepare('SELECT password_hash AS h FROM users WHERE id = ?').get(uid) as { h: string | null } | undefined)?.h ?? null;

export const hasPassword = (uid: string): boolean => passwordOf(uid) !== null;

/** Eski parol to'g'ri bo'lsa almashtiradi. Boshqa barcha qurilmalardagi seanslar yopiladi. */
export function changePassword(uid: string, current: unknown, next: unknown): AuthResult {
  const user = getUser(uid);
  if (!user) return fail(401, 'Kirilmagan');
  const stored = passwordOf(uid);
  if (!stored) return fail(409, 'Bu hisobda parol yo‘q: Google yoki Telegram orqali kirasiz.');
  if (!checkPassword(typeof current === 'string' ? current.slice(0, PASS_MAX) : '', stored)) return fail(403, 'Hozirgi parol noto‘g‘ri');
  const password = goodPassword(next);
  if (!password) return fail(400, 'Yangi parol kamida 8 ta belgidan iborat bo‘lsin');
  db().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), uid);
  revokeSessions(uid);
  return { ok: true, user };
}

/** Barcha seanslar yopiladi; chaqirgan qurilma uchun yo'l kodi yangi token beradi. */
export function logoutEverywhere(uid: string): AuthResult {
  const user = getUser(uid);
  if (!user) return fail(401, 'Kirilmagan');
  revokeSessions(uid);
  return { ok: true, user };
}

/** Foydalanuvchining o'z ma'lumoti. Parol xeshi, tokenlar va to'lov chekining rasmi kirmaydi. */
export function exportAccount(uid: string): Record<string, unknown> | null {
  const user = getUser(uid);
  if (!user) return null;
  const all = (sql: string) => db().prepare(sql).all(uid);
  return {
    exportedAt: new Date().toISOString(),
    user,
    subscription: activePlan(uid),
    progress: getProgress(uid),
    aiConsents: all('SELECT scope, provider, policy_version, granted_at, revoked_at FROM ai_consents WHERE user_id = ?'),
    aiUsage: all('SELECT day, requests, tokens, stt_audio_seconds, tts_characters, tts_audio_seconds FROM ai_quota_usage WHERE subject_id = ? ORDER BY day'),
  };
}

const LIMITS = { requests: 'REQUESTS', stt_audio_seconds: 'STT_AUDIO_SECONDS', tts_characters: 'TTS_CHARACTERS' } as const;
type UsageKey = keyof typeof LIMITS;
/** Bugungi AI sarfi va shaxsiy kunlik chegara (chegara sozlanmagan bo'lsa — null). */
export function aiUsageToday(uid: string, env: NodeJS.ProcessEnv = process.env, now = Date.now()): Record<UsageKey, { used: number; limit: number | null }> {
  const day = new Date(now).toISOString().slice(0, 10);
  const row = db().prepare('SELECT requests, stt_audio_seconds, tts_characters FROM ai_quota_usage WHERE subject_id = ? AND day = ?').get(uid, day) as Record<UsageKey, number> | undefined;
  const entry = (k: UsageKey) => [k, { used: row?.[k] ?? 0, limit: Number(env[`VIVI_AI_MAX_SUBJECT_${LIMITS[k]}_PER_DAY`]) || null }] as const;
  return Object.fromEntries((Object.keys(LIMITS) as UsageKey[]).map(entry)) as Record<UsageKey, { used: number; limit: number | null }>;
}

// ---------- Parolni tiklash (email orqali 6 xonali kod) ----------
// Xat Resend API orqali ketadi: RESEND_API_KEY va MAIL_FROM. Sozlanmagan bo'lsa, ilova tiklashni taklif qilmaydi.

export const mailReady = (env: NodeJS.ProcessEnv = process.env): boolean => !!env.RESEND_API_KEY?.trim() && !!env.MAIL_FROM?.trim();
export type Mailer = (to: string, subject: string, text: string) => Promise<boolean>;

export const resendMailer = (env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): Mailer => async (to, subject, text) => {
  try {
    const r = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
    });
    if (!r.ok) console.warn(`Email yuborilmadi: HTTP ${r.status}`);
    return r.ok;
  } catch (e) {
    console.warn(`Email yuborilmadi: ${(e as Error).name}`);
    return false;
  }
};

const table = () => db().exec(`CREATE TABLE IF NOT EXISTS password_resets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
)`);
const codeHash = (uid: string, code: string): string => createHash('sha256').update(`${uid}:${code}`).digest('hex');
const emailOf = (raw: unknown): string => String(raw ?? '').trim().toLowerCase().slice(0, 254);
const accountBy = (email: string) => db().prepare('SELECT id FROM users WHERE email = ? AND password_hash IS NOT NULL').get(email) as { id: string } | undefined;

/** Email ro'yxatda bor-yo'qligi javobdan bilinmaydi: natija har doim bir xil. */
export async function startReset(emailRaw: unknown, mail: Mailer, now = Date.now()): Promise<void> {
  table();
  const email = emailOf(emailRaw);
  const account = accountBy(email);
  if (!account) return;
  const last = db().prepare('SELECT created_at AS t FROM password_resets WHERE user_id = ?').get(account.id) as { t: number } | undefined;
  if (last && now - last.t < RESET_GAP_MS) return;
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  db().prepare('INSERT OR REPLACE INTO password_resets (user_id, code_hash, tries, created_at, expires_at) VALUES (?, ?, 0, ?, ?)').run(account.id, codeHash(account.id, code), now, now + RESET_TTL_MS);
  await mail(email, `Parolni tiklash kodi: ${code}`, `Parolni tiklash kodi: ${code}\n\nKod 15 daqiqa ishlaydi. Agar buni siz so'ramagan bo'lsangiz, xatga e'tibor bermang: parolingiz o'zgarmaydi.`);
}

const BAD_CODE = 'Kod noto‘g‘ri yoki muddati o‘tgan';
export function finishReset(emailRaw: unknown, codeRaw: unknown, passwordRaw: unknown, now = Date.now()): AuthResult {
  table();
  const password = goodPassword(passwordRaw);
  if (!password) return fail(400, 'Yangi parol kamida 8 ta belgidan iborat bo‘lsin');
  const account = accountBy(emailOf(emailRaw));
  const row = account && (db().prepare('SELECT code_hash AS h, tries, expires_at AS e FROM password_resets WHERE user_id = ?').get(account.id) as { h: string; tries: number; e: number } | undefined);
  if (!account || !row || row.e <= now || row.tries >= RESET_TRIES) return fail(400, BAD_CODE);
  const given = Buffer.from(codeHash(account.id, String(codeRaw ?? '').trim().slice(0, 12)), 'hex');
  if (!timingSafeEqual(given, Buffer.from(row.h, 'hex'))) {
    db().prepare('UPDATE password_resets SET tries = tries + 1 WHERE user_id = ?').run(account.id);
    return fail(400, BAD_CODE);
  }
  db().prepare('DELETE FROM password_resets WHERE user_id = ?').run(account.id);
  db().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), account.id);
  revokeSessions(account.id);
  return { ok: true, user: getUser(account.id)! };
}

// ---------- Vivi javobiga baho ----------
/** Faqat kunlik son saqlanadi: matn, suhbat va foydalanuvchi yozilmaydi. */
export function rateReply(vote: unknown, scenario: unknown, now = Date.now()): boolean {
  if (vote !== 'up' && vote !== 'down') return false;
  const topic = typeof scenario === 'string' && /^[a-z]{2,16}$/.test(scenario) ? scenario : 'free';
  db().exec('CREATE TABLE IF NOT EXISTS reply_votes (day TEXT NOT NULL, scenario TEXT NOT NULL, vote TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, scenario, vote))');
  db().prepare('INSERT INTO reply_votes (day, scenario, vote, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, scenario, vote) DO UPDATE SET n = n + 1').run(new Date(now).toISOString().slice(0, 10), topic, vote);
  return true;
}
