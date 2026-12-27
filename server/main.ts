// Voilà! serves dist/ and keeps AI routes disabled until provider and shared-quota readiness are verified.
// AI credentials are server-only; no legacy provider fallback routes are registered.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compressible, encodeFor, warmCompressed } from './compress.ts';
import { telegramBotId } from './accounts.ts';
import { aiUsageToday, changePassword, exportAccount, finishReset, hasPassword, logoutEverywhere, mailReady, rateReply, resendMailer, startReset } from './account-security.ts';
import { collectStats, dashSigOk, recordVisit, statsTokenOk, type VisitSource } from './stats.ts';
import { sayAudio } from './say.ts';
import { uzSpeakable, uzVoice, uzVoiceOf } from './uz-voice.ts';
import { startTgLogin, takeTgLogin, tgLoginStatus } from './tglogin.ts';
import { clearCookie, createSessionToken, currentAiSubject, currentUserId, deleteUser, getProgress, leagueBoard, getUser, login, putProgress, register, sessionCookie, upsertGoogleUser, verifyGoogleIdToken, upsertSocialUser, verifyAppleIdToken, verifyFacebookToken, verifyTelegramLogin, verifyTelegramWebApp } from './accounts.ts';
import { activePlan, click, createCardOrder, createOrder, decideOrder, isAdmin, orderStatus, receiptOf, receiptOwner, reviewOrders, payme, paymeAuthError, paymeAuthorized, paymeInternalError, plansPayload } from './billing.ts';
import { adminChats, bot, botHasMainApp, botUsername, createLinkCode, startBot } from './bot.ts';
import { friendRoutes } from './friend-routes.ts';
import { shareRoutes } from './share.ts';
import { saveShare, shareFile } from './share-page.ts';
import { reminderState, setReminders } from './retention.ts';
import { decideReview, myReview, pendingReviews, publicReviews, recentPurchases, stats, submitReview } from './social.ts';
import { aiConfigProblems, loadAiRuntimeConfig } from './ai-config.ts';
import { AI_CONSENT_POLICY_VERSION, AI_PROVIDER_MODE, aiConsentRequirements, deleteAiMemory, getAiConsent, grantAiConsent, hasAiConsent, hasRouteConsent, revokeAiConsent, sanitizeTutorBodyForMemoryConsent } from './ai-consent.ts';
import { createAiConsentRoutes, createAiRoutes, deriveTrustedExternalOrigin, effectiveAiRouteReady, enabledAiRoutes, strictRequestOriginAllowed } from './ai-routes.ts';
import { createLimitWatch, keyTrace } from './limit-watch.ts';
import { abortAiUsage, aiUsageTotal, applyFreshKillSwitchFromEnv, isAiQuotaKillSwitchActive, isAiQuotaStorageReady, reserveAiUsage, settleAiUsage } from './ai-quota.ts';
import { createAiRouteOperations } from './ai-route-operations.ts';
import { createGoogleCloudProvider } from './google-cloud-provider.ts';
import { createGoogleAdcTokenSource } from './google-auth.ts';
import { createProviderCall, geminiApiProviderConfigFromEnv, googleProviderConfigFromEnv } from './ai-runtime.ts';
import { createGeminiApiProvider } from './gemini-api-provider.ts';
import { claudeTextConfigFromEnv, withClaudeText } from './claude-text-provider.ts';
import { createAiKeyAlerter } from './ai-alerts.ts';
import { createLiveQuota, liveUseLine } from './live-quota.ts';
import { createLiveEndRoute, createLiveTokenRoute, liveSetup, mintGeminiLiveToken } from './live-route.ts';
import { createLivePicker, LIVE_MODELS, LIVE_MODELS_PAID, LIVE_TPM, liveCandidates, livePeople, pickLive, probeLive, voiceRefused } from './live-probe.ts';
import { CHARACTERS, personaVoice, VOICE_CHOICES } from './personas.ts';
import { liveInstruction, parseTutorRequest } from './tutor.ts';
import { adsConfigScript, appAdsTxt, createKeyCache, verifySsv } from './admob-ssv.ts';
import { registerClientLogRoute, type RouteTable } from './client-log.ts';
import * as ludo from './ludo.ts';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist');
const env = process.env;
const AI_RUNTIME_CONFIG = loadAiRuntimeConfig(env);
const AI_CONFIG_PROBLEMS = aiConfigProblems(env);
const num = (k: string, d: number) => (Number(env[k]) > 0 ? Number(env[k]) : d);
const PORT = num('PORT', 8787);
const TRUST_PROXY = env.TRUST_PROXY === '1';
const SESSION_MIN = num('VOICE_SESSION_MINUTES', 10);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
};

// ---------- Xotiradagi limitlar (har bir yo'nalish uchun alohida) ----------
interface Bucket {
  perMinute: number;
  perDay: number;
}
const BUCKETS: Record<string, Bucket> = {
  feedback: { perMinute: 4, perDay: num('FEEDBACK_PER_DAY', 40) },
  reward: { perMinute: 6, perDay: 40 },
  auth: { perMinute: 10, perDay: 200 },
  tgcheck: { perMinute: 60, perDay: 3000 },
  visit: { perMinute: 6, perDay: 600 },
  ludo: { perMinute: 12, perDay: 300 },
  billing: { perMinute: 10, perDay: 100 },
  friends: { perMinute: 20, perDay: 600 },
  share: { perMinute: 20, perDay: 1500 },
  rate: { perMinute: 20, perDay: 300 },
  // O'zbekcha server ovozi: bir javob 2–5 gap. IP limiti keng (mobil operator).
  sayUz: { perMinute: 60, perDay: 1500 },
  sayUzIp: { perMinute: 400, perDay: 20_000 },
  // Hisob bo'yicha (IP emas: mobil operatorda yuzlab odam bitta IP'dan chiqadi). Zaxira modelga o'tish ham ulanish.
  live: { perMinute: 8, perDay: num('LIVE_TOKENS_PER_DAY', 200) },
};
const hits = new Map<string, number[]>();
const daily = new Map<string, { day: string; n: number }>();

function clientIp(req: IncomingMessage): string {
  // Proksi (Railway) haqiqiy IP'ni ro'yxat OXIRIGA qo'shadi; birinchi qiymatni mijoz o'zi yozishi mumkin (soxtalashtirish).
  const fwd = TRUST_PROXY ? String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean).pop() ?? '' : '';
  return fwd || req.socket.remoteAddress || 'unknown';
}

function take(bucket: string, ip: string, amount = 1, dayLimit?: number): string | null {
  const b = BUCKETS[bucket];
  const now = Date.now();
  const k = `${bucket}:${ip}`;
  const recent = (hits.get(k) ?? []).filter((t) => now - t < 60_000);
  // Belgilar kvotasi (dayLimit) daqiqalik hisobga qo'shilmaydi.
  if (!dayLimit && recent.length >= b.perMinute) return 'Juda tez — bir daqiqa nafas oling, keyin davom etamiz.';
  const today = new Date().toISOString().slice(0, 10);
  const dk = `${bucket}${dayLimit ? ':chars' : ''}:${ip}`;
  const d = daily.get(dk);
  const n = d && d.day === today ? d.n : 0;
  if (n + amount > (dayLimit ?? b.perDay)) return 'Bugungi limit tugadi. Ertaga davom etamiz — darslar esa ishlayveradi!';
  if (!dayLimit) {
    recent.push(now);
    hits.set(k, recent);
  }
  daily.set(dk, { day: today, n: n + amount });
  return null;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(k);
}, 120_000).unref();

// ---------- Yordamchilar ----------
function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage, max = 64 * 1024): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) throw Object.assign(new Error('too large'), { code: 'too_large' });
    chunks.push(c as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function originOk(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin || !req.headers.host) return true;
  try {
    return new URL(origin).host === req.headers.host || (env.ALLOWED_ORIGINS ?? '').split(',').includes(origin);
  } catch {
    return false;
  }
}

const AI_ALLOWED_ORIGINS = (env.ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
const aiTrustedOrigin = (req: IncomingMessage) => deriveTrustedExternalOrigin(req, {
  publicOrigin: env.PUBLIC_ORIGIN,
  trustProxy: TRUST_PROXY,
});
const aiRequestOriginAllowed = (req: IncomingMessage) =>
  strictRequestOriginAllowed(req, AI_ALLOWED_ORIGINS, aiTrustedOrigin(req));

function ludoAct(a: unknown, pid: unknown, token: unknown, v: unknown): boolean | string {
  switch (a) {
    case 'roll': return ludo.doRoll(pid, token);
    case 'move': return ludo.doMove(pid, token, v);
    case 'bot': return ludo.addBot(pid, token);
    case 'kick': return ludo.kickBot(pid, token, v);
    case 'start': return ludo.start(pid, token);
    case 'rematch': return ludo.rematch(pid, token);
    case 'react': return ludo.react(pid, token, v);
    case 'leave': return ludo.leave(pid, token);
    default: return false;
  }
}

const SHARE_APP = 'Voilà!';
const SECURITY: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'cross-origin-opener-policy': 'same-origin-allow-popups',
  'x-permitted-cross-domain-policies': 'none',
};

// Kontent xavfsizlik siyosati (CSP): faqat ruxsat etilgan manbalardan skript/ulanish; ichki skriptlar — xesh bilan.
const CSP_BASE = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self' https://checkout.paycom.uz https://checkout.test.paycom.uz https://my.click.uz",
  // Telegram Mini App (web.telegram.org) ichida ochilishi mumkin, boshqa saytlar iframe'ga ololmaydi.
  "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "connect-src 'self' https://*.wikipedia.org https://*.wikimedia.org https://accounts.google.com https://*.google.com https://*.googlesyndication.com https://*.doubleclick.net https://*.adtrafficquality.google https://telegram.org https://oauth.telegram.org wss://generativelanguage.googleapis.com",
  "frame-src 'self' https://accounts.google.com https://oauth.telegram.org https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://www.facebook.com https://appleid.apple.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  'upgrade-insecure-requests',
];
const SCRIPT_HOSTS = "https://accounts.google.com https://apis.google.com https://telegram.org https://oauth.telegram.org https://connect.facebook.net https://appleid.cdn-apple.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.gstatic.com https://*.doubleclick.net https://*.adtrafficquality.google";
const cspCache = new Map<string, string>();
function cspFor(html: string): string {
  const hit = cspCache.get(html);
  if (hit) return hit;
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const csp = [...CSP_BASE, `script-src 'self' ${hashes.join(' ')} ${SCRIPT_HOSTS}`].join('; ');
  cspCache.set(html, csp);
  return csp;
}

// ---------- Bepul foydalanuvchilar uchun kunlik limit ----------
// Super obunachilarda cheklov yo'q. Hisob bo'lsa — foydalanuvchi bo'yicha, mehmonlarda — IP bo'yicha.
const FREE_MSGS = num('FREE_MESSAGES_PER_DAY', 30);
// Ovozli suhbat (oddiy rejim): hammaga soatiga shuncha daqiqa bepul (egasi 2026-12-27). Super'da soatlik cheklov yo'q.
const TALK_MIN_PER_HOUR = num('TALK_MINUTES_PER_HOUR', 10);
const dailyUse = new Map<string, { day: string; n: number }>();
const tashkentDay = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
function quotaKey(req: IncomingMessage) {
  const uid = currentUserId(req);
  return uid ? `u:${uid}` : `ip:${clientIp(req)}`;
}
const isPremium = (req: IncomingMessage) => activePlan(currentUserId(req)).plan !== 'free';
/** Bugun qolgan bepul xabarlar (Super — null, ya'ni cheklovsiz). */
function freeLeft(req: IncomingMessage): number | null {
  if (isPremium(req)) return null;
  const r = dailyUse.get(quotaKey(req));
  return Math.max(0, FREE_MSGS - (r && r.day === tashkentDay() ? r.n : 0));
}
// Reklama ko'rib olingan qo'shimcha daqiqalar (kuniga REWARD_VIVI_PER_DAY marta, har biri REWARD_VIVI_MIN daqiqa).
const REWARD_VIVI_MIN = num('REWARD_VIVI_MINUTES', 2);
const REWARD_VIVI_PER_DAY = num('REWARD_VIVI_PER_DAY', 3);
const adBonus = new Map<string, { day: string; claims: number }>();
const rewardNonces = new Map<string, { key: string; at: number; ssv?: boolean }>();
const REWARD_MIN_WATCH_MS = num('REWARD_MIN_WATCH_SECONDS', 15) * 1000;
// REWARD_REQUIRE_SSV=1 — mukofot faqat Google SSV tasdiqlagandan keyin (AdMob'da SSV callback URL sozlangan bo'lsa).
const REWARD_REQUIRE_SSV = env.REWARD_REQUIRE_SSV === '1';
const ssvKeys = createKeyCache();
const ssvSeen = new Map<string, number>();
function bonusMin(req: IncomingMessage): number {
  const r = adBonus.get(quotaKey(req));
  return r && r.day === tashkentDay() ? r.claims * REWARD_VIVI_MIN : 0;
}
// Jonli rejim: bepul foydalanuvchiga soatiga shuncha daqiqa, faqat gaplashilgan vaqt yechiladi (server/live-quota.ts). Super — har suhbat LIVE_SUPER_MIN gacha.
const LIVE_MIN_PER_HOUR = num('LIVE_MINUTES_PER_HOUR', 5);
const liveQuota = createLiveQuota(LIVE_MIN_PER_HOUR);
const LIVE_SUPER_MIN = Math.max(SESSION_MIN, num('VOICE_SESSION_MINUTES_SUPER', 30));
const liveLeftMs = (req: IncomingMessage) => (isPremium(req) ? LIVE_SUPER_MIN * 60_000 : liveQuota.leftMs(quotaKey(req), bonusMin(req) * 60_000));
function bonusClaimsLeft(req: IncomingMessage): number {
  const r = adBonus.get(quotaKey(req));
  return Math.max(0, REWARD_VIVI_PER_DAY - (r && r.day === tashkentDay() ? r.claims : 0));
}

/** Yangi chek haqida admin Telegram'iga xabar (TELEGRAM_BOT_TOKEN + ADMIN_TELEGRAM_CHAT_ID bo'lsa). */
async function notifyAdmin(text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.ADMIN_TELEGRAM_CHAT_ID) return;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.ADMIN_TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    /* xabar yetmasa ham to'lov qabul qilinadi */
  }
}

// ---------- Yo'nalishlar ----------
const googleClientIds = () => (env.GOOGLE_CLIENT_ID ?? '').split(',').map((v) => v.trim()).filter(Boolean);
const isSecure = (req: IncomingMessage) =>
  (TRUST_PROXY && String(req.headers['x-forwarded-proto'] ?? '').startsWith('https')) || (env.PUBLIC_ORIGIN ?? '').startsWith('https://');
const publicOrigin = (req: IncomingMessage) => env.PUBLIC_ORIGIN || `${isSecure(req) ? 'https' : 'http'}://${req.headers.host ?? 'localhost'}`;

type AuthOut = { ok: true; user: NonNullable<ReturnType<typeof getUser>> } | { ok: false; status: number; message: string };
async function authRoute(req: IncomingMessage, res: ServerResponse, fn: (b: Record<string, unknown>) => AuthOut | Promise<AuthOut>) {
  if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
  const limited = take('auth', clientIp(req));
  if (limited) return json(res, 429, { message: limited });
  let body: Record<string, unknown>;
  try {
    body = (await readBody(req, 16 * 1024)) as Record<string, unknown>;
  } catch {
    return json(res, 400, { message: "So'rov noto'g'ri" });
  }
  const r = await fn(body ?? {});
  if (!r.ok) return json(res, r.status, { message: r.message });
  const token = createSessionToken(r.user.id);
  res.setHeader('set-cookie', sessionCookie(token, isSecure(req)));
  const sub = activePlan(r.user.id);
  // token — Android ilova uchun (cookie bilan birga Authorization: Bearer ham qabul qilinadi).
  json(res, 200, { user: r.user, plan: sub.plan, expiresAt: sub.expiresAt, token });
}

async function clickRoute(req: IncomingMessage, res: ServerResponse, action: 0 | 1) {
  let raw = '';
  for await (const c of req) {
    raw += c;
    if (raw.length > 16 * 1024) return json(res, 413, { error: -8, error_note: 'Too large' });
  }
  const body = Object.fromEntries(new URLSearchParams(raw)) as Record<string, string>;
  try {
    json(res, 200, click(body, action));
  } catch (e) {
    console.error('click', e);
    json(res, 200, { error: -7, error_note: 'Failed to update order' });
  }
}

const routeHandlers: RouteTable = Object.freeze(registerClientLogRoute({
  // Reklama boshlanishidan oldin: bir martalik chipta (kamida 15 s o'tgach, faqat shu foydalanuvchi ishlatadi).
  'POST /api/reward/start': (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('reward', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const nonce = randomBytes(18).toString('base64url');
    rewardNonces.set(nonce, { key: quotaKey(req), at: Date.now() });
    if (rewardNonces.size > 20_000) for (const [k, v] of rewardNonces) if (Date.now() - v.at > 15 * 60_000) rewardNonces.delete(k);
    json(res, 200, { nonce });
  },

  // AdMob SSV callback: AdMob → Ad units → Rewarded → "Server-side verification" URL: https://<domen>/api/admob/ssv
  'GET /api/admob/ssv': async (req, res) => {
    const raw = (req.url ?? '').split('?')[1] ?? '';
    // AdMob konsoli URL'ni tekshirganda parametrsiz so'rov yuboradi — 200 qaytariladi.
    if (!raw.includes('signature=')) return json(res, 200, { ok: true });
    const keyId = new URLSearchParams(raw.slice(raw.indexOf('&signature=') + 1)).get('key_id') ?? '';
    const key = await ssvKeys(keyId);
    const r = verifySsv(raw, () => key);
    if (!r.ok) return json(res, 403, { ok: false, reason: r.reason });
    const tx = r.transactionId ?? '';
    if (tx && ssvSeen.has(tx)) return json(res, 200, { ok: true, duplicate: true });
    if (tx) ssvSeen.set(tx, Date.now());
    if (ssvSeen.size > 50_000) for (const [k, at] of ssvSeen) if (Date.now() - at > 86_400_000) ssvSeen.delete(k);
    const n = r.customData ? rewardNonces.get(r.customData) : undefined;
    if (n) n.ssv = true;
    json(res, 200, { ok: true });
  },

  // Reklama (rewarded video) oxirigacha ko'rilgach: Vivi bilan qo'shimcha daqiqalar.
  'POST /api/reward/vivi': async (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('reward', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const nb = (await readBody(req, 1024).catch(() => ({}))) as { nonce?: unknown };
    const n = typeof nb.nonce === 'string' ? rewardNonces.get(nb.nonce) : undefined;
    if (typeof nb.nonce === 'string') rewardNonces.delete(nb.nonce);
    const age = n ? Date.now() - n.at : -1;
    // Google SSV tasdiqlagan bo'lsa — darhol; aks holda (sayt / SSV sozlanmagan) — kamida REWARD_MIN_WATCH_SECONDS o'tgan bo'lishi kerak.
    const watched = !!n && (n.ssv === true || (!REWARD_REQUIRE_SSV && age >= REWARD_MIN_WATCH_MS));
    if (!n || n.key !== quotaKey(req) || !watched || age > 10 * 60_000) return json(res, 403, { code: 'reward_invalid', message: "Reklama oxirigacha ko'rilmadi" });
    if (bonusClaimsLeft(req) <= 0) return json(res, 429, { code: 'limit', message: "Bugungi reklama mukofotlari tugadi — ertaga yana ko'ring" });
    const k = quotaKey(req);
    const day = tashkentDay();
    const r = adBonus.get(k);
    adBonus.set(k, { day, claims: (r && r.day === day ? r.claims : 0) + 1 });
    json(res, 200, { ok: true, minutes: REWARD_VIVI_MIN, left: bonusClaimsLeft(req) });
  },

  // ---------- Ijtimoiy isbot (faqat haqiqiy ma'lumot) ----------
  'GET /api/social': (_req, res) => {
    const st = stats();
    const support = (env.SUPPORT_TELEGRAM ?? '').replace(/^@/, '').trim() || botUsername() || '';
    res.setHeader('cache-control', 'public, max-age=60');
    json(res, 200, { ...publicReviews(), recent: recentPurchases(), users: st.users, supers: st.supers, support: /^[A-Za-z0-9_]{4,32}$/.test(support) ? support : null });
  },

  'GET /api/reviews/mine': (req, res) => {
    const uid = currentUserId(req);
    json(res, 200, { review: uid ? myReview(uid) : null });
  },

  'POST /api/reviews': async (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Izoh qoldirish uchun hisobga kiring' });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('billing', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const b = (await readBody(req, 4096).catch(() => ({}))) as { rating?: unknown; text?: unknown };
    const r = submitReview(uid, b.rating, b.text);
    if (!r.ok) return json(res, r.status, { message: r.message });
    void bot()?.notifyReview(r.id, Number(b.rating), String(b.text ?? '').slice(0, 400), getUser(uid)?.name ?? '');
    json(res, 200, { ok: true, status: 'pending' });
  },

  'GET /api/admin/reviews': (req, res) => {
    const uid = currentUserId(req);
    if (!uid || !isAdmin(uid)) return json(res, 403, { message: "Ruxsat yo'q" });
    json(res, 200, { reviews: pendingReviews() });
  },

  'POST /api/admin/review': async (req, res) => {
    const uid = currentUserId(req);
    if (!uid || !isAdmin(uid)) return json(res, 403, { message: "Ruxsat yo'q" });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const b = (await readBody(req).catch(() => ({}))) as { id?: unknown; action?: unknown };
    const ok = decideReview(Number(b.id), b.action === 'approve');
    console.log('audit', JSON.stringify({ at: new Date().toISOString(), admin: uid, review: Number(b.id), action: b.action === 'approve' ? 'approve' : 'reject', ok }));
    json(res, ok ? 200 : 409, { ok });
  },

  // Statistika: ilova ochilganda va har 5 daqiqada — anonim qurilma ID (mehmonlar ham sanaladi).
  // Ludo (4 kishilik jonli o'yin): xona → SSE oqim → zar/yurish. Holat server xotirasida (ludo.ts).
  'POST /api/ludo/join': async (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'origin' });
    const limited = take('ludo', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const b = (await readBody(req, 1024).catch(() => ({}))) as { name?: unknown; av?: unknown; code?: unknown; mode?: unknown };
    const uid = currentUserId(req);
    const user = uid ? getUser(uid) : null;
    const who = { name: user?.name || b.name, av: b.av };
    const r = b.mode === 'quick' ? ludo.quick(who) : b.mode === 'bots' ? ludo.create({ ...who, bots: true }) : b.mode === 'create' ? ludo.create(who) : ludo.join({ ...who, code: b.code });
    if ('error' in r) return json(res, 404, { message: r.error });
    json(res, 200, r);
  },
  'GET /api/ludo/events': (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    if (!ludo.stream(u.searchParams.get('pid'), u.searchParams.get('token'), res, SECURITY)) json(res, 404, { message: "o'yin topilmadi" });
  },
  'POST /api/ludo/act': async (req, res) => {
    if (!originOk(req)) return json(res, 403, { ok: false });
    const b = (await readBody(req, 512).catch(() => ({}))) as { pid?: unknown; token?: unknown; a?: unknown; v?: unknown };
    const r = ludoAct(b.a, b.pid, b.token, b.v);
    json(res, 200, typeof r === 'string' ? { ok: false, message: r } : { ok: r });
  },

  'POST /api/visit': async (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    if (take('visit', clientIp(req))) return json(res, 429, { ok: false });
    const b = (await readBody(req, 1024).catch(() => ({}))) as { d?: unknown; s?: unknown };
    const src: VisitSource = b.s === 'app' || b.s === 'tg' ? b.s : 'web';
    json(res, 200, { ok: recordVisit(String(b.d ?? ''), currentUserId(req), src) });
  },

  // Ikkinchi ilovaning boti shu raqamlarni oladi (umumiy STATS_TOKEN bilan).
  'GET /api/stats/peer': (req, res) => {
    if (!statsTokenOk(req.headers.authorization) && !dashSigOk(req.headers['x-apex-dash'], '/api/stats/peer')) return json(res, 403, { message: "Ruxsat yo'q" });
    json(res, 200, collectStats());
  },

  'GET /api/health': (_q, res) => {
    const ai = aiRoutesEffectivelyReady();
    json(res, 200, {
      ok: true,
      ai,
      model: ai ? AI_RUNTIME_CONFIG.model : null,
      exhausted: [],
      // Names only (never values) of what keeps Vivi AI closed, for hosts without log access.
      ...(ai ? {} : { aiProblems: [
        ...AI_CONFIG_PROBLEMS,
        ...(isAiQuotaStorageReady() ? [] : ['VIVI_AI_QUOTA_STORE_SHARED_DURABLE_VERIFIED (yoki baza)']),
        ...(isAiQuotaKillSwitchActive() && !AI_CONFIG_PROBLEMS.includes('VIVI_AI_KILL_SWITCH') ? ['bazadagi kill switch (npm run ai:on)'] : []),
      ] }),
    });
  },

  'GET /api/voice/config': (req, res) => {
    const premium = isPremium(req);
    const aiReady = aiRoutesEffectivelyReady();
    // Voice is advertised only when the matching Google service was explicitly verified by the operator.
    // Gemini API mode transcribes and speaks with the same key; Vertex needs each service verified.
    const sttReady = aiReady && (AI_PROVIDER_MODE === 'gemini-api' || process.env.VIVI_STT_VERIFIED === 'true');
    const ttsServerReady = aiReady && (AI_PROVIDER_MODE === 'gemini-api' || process.env.VIVI_TTS_VERIFIED === 'true');
    // Gemini ovozi (va Gemini Live) — faqat Super obunachilar va adminlar uchun; bepul — telefon ovozi.
    const superVoice = !superOnly() || superAllowed(req);
    const ttsReady = ttsServerReady && superVoice;
    if (aiReady && !ttsReady) uzVoice.warm(); // suhbat oynasi ochildi: birinchi gap model yuklanishini kutmasin
    json(res, 200, {
      ai: aiReady,
      aiProvider: aiReady ? AI_RUNTIME_CONFIG.provider : null,
      stt: sttReady,
      sttProvider: sttReady ? (AI_PROVIDER_MODE === 'gemini-api' ? 'google-gemini-api' : 'google-cloud-speech-to-text') : null,
      // 'elevenlabs' is the client's name for the server-audio engine; the server speaks via Gemini TTS.
      tts: ttsReady ? 'elevenlabs' : aiReady ? 'browser' : 'text',
      ttsTier: ttsReady ? 'gemini' : aiReady ? 'browser' : 'text',
      ttsProvider: ttsReady ? (AI_PROVIDER_MODE === 'gemini-api' ? 'google-gemini-api' : 'google-agent-platform') : null,
      audioTags: false,
      uzVoice: uzVoice.available,
      talk: sttReady && !!googleProvider.talk,
      voices: ttsReady || liveReady() ? [{ name: 'Xarakterga mos', id: '' }, ...VOICE_CHOICES.map((id) => ({ name: id, id }))] : [],
      sessionMinutes: premium ? Math.max(SESSION_MIN, num('VOICE_SESSION_MINUTES_SUPER', 30)) : TALK_MIN_PER_HOUR + bonusMin(req),
      talkPerHour: premium ? null : TALK_MIN_PER_HOUR,
      rewardMinutes: REWARD_VIVI_MIN,
      rewardsLeft: premium ? 0 : bonusClaimsLeft(req),
      cooldownMinutes: premium ? 0 : 60, // faqat hali yangilanmagan ilovalar uchun; yangisi soatini o'zi hisoblaydi (prefs.ts)
      messagesLeft: freeLeft(req),
      live: liveReady() && superVoice,
      liveMinutes: liveReady() && superVoice ? Math.floor(liveLeftMs(req) / 60_000) : 0,
      ...(premium ? {} : { livePerHour: LIVE_MIN_PER_HOUR, liveResetInMs: liveQuota.resetInMs(quotaKey(req)) }),
      messagesPerDay: premium ? null : FREE_MSGS,
      premium,
      superRequired: false,
      superVoice,
    });
  },

  // Lug'at so'zining ovozi (bosganda): keshlangan MP3. Telefonda ovoz dvigateli bo'lmasa ham ishlaydi.
  'GET /api/say': async (req, res) => {
    const buf = await sayAudio(new URL(req.url ?? '/', 'http://x').searchParams.get('t'));
    if (!buf) return json(res, 503, { message: 'Ovoz hozir olinmadi' });
    res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': buf.byteLength, 'cache-control': 'public, max-age=31536000, immutable' });
    res.end(buf);
  },
  // Telefonda o'zbekcha ovoz bo'lmaganda ustozning o'zbekcha gapi: serverdagi model o'qiydi (token sarflanmaydi).
  'POST /api/say-uz': async (req, res) => {
    const limited = take('sayUzIp', clientIp(req)) ?? take('sayUz', quotaKey(req));
    if (limited) return json(res, 429, { message: limited });
    const b = ((await readBody(req, 8 * 1024).catch(() => null)) ?? {}) as { text?: unknown; character?: unknown; mood?: unknown };
    const text = uzSpeakable(b.text);
    if (!text) return json(res, 400, { message: "Matn yo'q" });
    // Bitta yadro bir vaqtda ~5 suhbatga yetadi: gavjum paytda ovozi bor telefonlar o'zi gapiradi, navbat ovozi yo'qlarga qoladi.
    if ((b as { spare?: unknown }).spare === true && uzVoice.busy()) return json(res, 503, { message: 'Ovoz navbati band' });
    const buf = await uzVoice.speak(text, { ...uzVoiceOf(b.character, b.mood), later: (b as { later?: unknown }).later === true });
    if (!buf) return json(res, 503, { message: 'Ovoz hozir olinmadi' });
    res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': buf.byteLength, 'cache-control': 'no-store' });
    res.end(buf);
  },
  'GET /api/me': (req, res) => {
    const uid = currentUserId(req);
    const user = uid ? getUser(uid) : null;
    const sub = activePlan(user?.id ?? null);
    json(res, 200, { user, plan: sub.plan, expiresAt: sub.expiresAt, googleClientId: googleClientIds()[0] ?? null,
      // Boshqa kirish usullari: faqat sozlanganlari mijozga ko'rinadi (maxfiy kalitlar yuborilmaydi).
      auth: {
        appleClientId: (env.APPLE_CLIENT_ID ?? '').split(',')[0]?.trim() || null,
        facebookAppId: env.FACEBOOK_APP_SECRET ? env.FACEBOOK_APP_ID || null : null,
        telegramBot: env.TELEGRAM_BOT_TOKEN ? botUsername() || env.TELEGRAM_BOT_USERNAME || null : null,
        // Botning ochiq raqamli ID'si (token ':' dan oldingi qismi) — maxfiy emas; Telegram.Login.auth uchun kerak.
        telegramBotId: telegramBotId(env.TELEGRAM_BOT_TOKEN),
        // Botda «Main Mini App» yoqilgan: ilova o'zini bir marta qayta ochib, hisobga o'zi kiradi (engine/telegram.ts).
        telegramApp: botHasMainApp(),
        passwordReset: mailReady(),
      },
      admin: user ? isAdmin(user.id) : false,
      hasPassword: user ? hasPassword(user.id) : false,
      billing: { ...plansPayload(), telegram: !!botUsername() && plansPayload().providers.includes('card') } });
  },

  'POST /api/auth/register': (req, res) =>
    authRoute(req, res, (b) => register(b.email, b.password, b.name)),

  'POST /api/auth/login': (req, res) => authRoute(req, res, (b) => login(b.email, b.password)),

  'POST /api/auth/google': (req, res) =>
    authRoute(req, res, async (b) => {
      const ids = googleClientIds();
      if (!ids.length) return { ok: false, status: 503, message: 'Google bilan kirish sozlanmagan' } as const;
      try {
        const p = await verifyGoogleIdToken(String(b.credential ?? ''), ids);
        return { ok: true, user: upsertGoogleUser(p.sub, p.email, p.name, p.picture) } as const;
      } catch {
        return { ok: false, status: 401, message: "Google tokeni tasdiqlanmadi — qayta urinib ko'ring" } as const;
      }
    }),

  'POST /api/auth/apple': (req, res) =>
    authRoute(req, res, async (b) => {
      const ids = (env.APPLE_CLIENT_ID ?? '').split(',').map((v) => v.trim()).filter(Boolean);
      if (!ids.length) return { ok: false, status: 503, message: 'Apple bilan kirish sozlanmagan' } as const;
      try {
        const p = await verifyAppleIdToken(String(b.idToken ?? ''), ids);
        // Apple ismni faqat birinchi kirishda (mijozga) beradi.
        const name = typeof b.name === 'string' ? b.name.slice(0, 40) : '';
        return { ok: true, user: upsertSocialUser('apple', p.sub, p.email, name, null) } as const;
      } catch {
        return { ok: false, status: 401, message: "Apple tokeni tasdiqlanmadi — qayta urinib ko'ring" } as const;
      }
    }),

  'POST /api/auth/facebook': (req, res) =>
    authRoute(req, res, async (b) => {
      if (!env.FACEBOOK_APP_ID || !env.FACEBOOK_APP_SECRET) return { ok: false, status: 503, message: 'Facebook bilan kirish sozlanmagan' } as const;
      try {
        const p = await verifyFacebookToken(String(b.accessToken ?? ''), env.FACEBOOK_APP_ID, env.FACEBOOK_APP_SECRET);
        return { ok: true, user: upsertSocialUser('facebook', p.id, p.email, p.name, p.picture) } as const;
      } catch {
        return { ok: false, status: 401, message: "Facebook orqali kirib bo'lmadi — qayta urinib ko'ring" } as const;
      }
    }),

  'POST /api/auth/telegram': (req, res) =>
    authRoute(req, res, async (b) => {
      if (!env.TELEGRAM_BOT_TOKEN) return { ok: false, status: 503, message: 'Telegram bilan kirish sozlanmagan' } as const;
      try {
        if (typeof b.loginCode === 'string') {
          const uid = takeTgLogin(b.loginCode);
          const user = uid ? getUser(uid) : null;
          return user ? ({ ok: true, user } as const) : ({ ok: false, status: 401, message: "Telegram'da tasdiqlanmadi — qayta urinib ko'ring" } as const);
        }
        const p = typeof b.initData === 'string' ? verifyTelegramWebApp(b.initData, env.TELEGRAM_BOT_TOKEN) : verifyTelegramLogin((b.data ?? {}) as Record<string, unknown>, env.TELEGRAM_BOT_TOKEN);
        return { ok: true, user: upsertSocialUser('telegram', p.id, null, p.name, p.avatar) } as const;
      } catch {
        return { ok: false, status: 401, message: "Telegram ma'lumoti tasdiqlanmadi — qayta urinib ko'ring" } as const;
      }
    }),

  // Telegram orqali kirish (brauzer): kod → bot tasdiqlaydi → sayt /check bilan kutadi → POST /api/auth/telegram { loginCode }.
  'POST /api/auth/telegram/start': (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const bot = botUsername();
    if (!bot) return json(res, 503, { message: 'Telegram bilan kirish sozlanmagan' });
    const limited = take('auth', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    json(res, 200, { code: startTgLogin(), bot });
  },

  'GET /api/auth/telegram/check': (req, res) => {
    const limited = take('tgcheck', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const code = new URL(req.url ?? '/', 'http://x').searchParams.get('code') ?? '';
    json(res, 200, { status: tgLoginStatus(code.slice(0, 40)) });
  },

  'POST /api/auth/logout': (req, res) => {
    res.setHeader('set-cookie', clearCookie(isSecure(req)));
    json(res, 200, { ok: true });
  },

  'POST /api/account/password': (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    return authRoute(req, res, (b) => changePassword(uid, b.current, b.next));
  },

  'POST /api/account/logout-all': (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    return authRoute(req, res, () => logoutEverywhere(uid));
  },

  'GET /api/account/export': (req, res) => {
    const limited = take('auth', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const uid = currentUserId(req);
    const data = uid ? exportAccount(uid) : null;
    if (!data) return json(res, 401, { message: 'Kirilmagan' });
    json(res, 200, data);
  },

  'GET /api/ai/usage': (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    json(res, 200, aiUsageToday(uid));
  },

  // Email bor-yo'qligi javobdan ham, vaqtidan ham bilinmaydi: xat fonda yuboriladi.
  'POST /api/auth/reset/start': async (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('auth', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    if (!mailReady()) return json(res, 503, { message: 'Parolni email orqali tiklash hali sozlanmagan' });
    let body: { email?: unknown };
    try {
      body = (await readBody(req, 4 * 1024)) as typeof body;
    } catch {
      return json(res, 400, { message: "So'rov noto'g'ri" });
    }
    void startReset(body?.email, resendMailer()).catch((e) => console.warn(`Parol tiklash: ${(e as Error).name}`));
    json(res, 200, { ok: true });
  },

  'POST /api/auth/reset/finish': (req, res) => authRoute(req, res, (b) => finishReset(b.email, b.code, b.password)),

  'POST /api/tutor/rate': async (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('rate', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    try {
      const b = (await readBody(req, 1024)) as { vote?: unknown; scenario?: unknown };
      json(res, rateReply(b?.vote, b?.scenario) ? 200 : 400, {});
    } catch {
      json(res, 400, { message: "So'rov noto'g'ri" });
    }
  },

  'DELETE /api/account': (req, res) => {
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    deleteUser(uid);
    res.setHeader('set-cookie', clearCookie(isSecure(req)));
    json(res, 200, { ok: true });
  },

  'GET /api/league': (req, res) => {
    const week = new URL(req.url ?? '/', 'http://x').searchParams.get('week') ?? '';
    json(res, 200, { rows: leagueBoard(week, currentUserId(req)) });
  },

  'GET /api/progress': (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    json(res, 200, getProgress(uid) ?? { state: null, updatedAt: 0 });
  },

  'PUT /api/progress': async (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    let body: { state?: unknown; updatedAt?: unknown };
    try {
      body = (await readBody(req, 512 * 1024)) as typeof body;
    } catch {
      return json(res, 413, { message: 'Progress juda katta' });
    }
    const r = putProgress(uid, body.state, body.updatedAt);
    json(res, r.ok ? 200 : r.status, r);
  },

  // ---------- Obuna va to'lovlar ----------
  'POST /api/billing/order': async (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: "Obuna uchun avval hisobga kiring" });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('billing', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const b = (await readBody(req).catch(() => ({}))) as { plan?: unknown; provider?: unknown };
    const r = createOrder(uid, b.plan, b.provider, publicOrigin(req));
    if ('error' in r) return json(res, (r as { status: number }).status, { message: r.error });
    json(res, 200, r);
  },

  // Karta orqali to'lov: chek yuklanadi, admin tasdiqlaydi.
  'POST /api/billing/card': async (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Obuna uchun avval hisobga kiring' });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const limited = take('billing', clientIp(req));
    if (limited) return json(res, 429, { message: limited });
    const b = (await readBody(req, 4_500_000).catch(() => ({}))) as { plan?: unknown; receipt?: unknown; kind?: unknown };
    const r = createCardOrder(uid, b.plan, b.receipt, b.kind === 'visa' ? 'visa' : 'card');
    if ('error' in r) return json(res, (r as { status: number }).status, { message: r.error });
    const b2 = bot();
    if (b2) void b2.notifyReceipt(r.id, r.plan, r.amountUzs, `${getUser(uid)?.name ?? ''} · ${getUser(uid)?.email ?? uid} (ilova)`, b.receipt as string);
    else void notifyAdmin(`🧾 Yangi chek: #${r.id} · ${r.plan} · ${r.amountUzs.toLocaleString('ru-RU')} so'm · ${getUser(uid)?.email ?? uid}\n${publicOrigin(req)}/#/admin`);
    json(res, 200, r);
  },

  // Admin paneli (public/admin-dashboard.html): sayt sessiyasi yoki Telegram bot ichidagi Mini App (initData + admin chat ID).
  'GET /api/admin/dashboard': (req, res) => {
    const uid = currentUserId(req);
    let ok = !!uid && isAdmin(uid);
    if (!ok) {
      const init = String(req.headers['x-tg-init'] ?? '');
      try {
        ok = !!init && !!env.TELEGRAM_BOT_TOKEN && adminChats().includes(verifyTelegramWebApp(init, env.TELEGRAM_BOT_TOKEN).id);
      } catch {
        ok = false;
      }
    }
    if (!ok) return json(res, 403, { message: "Ruxsat yo'q" });
    json(res, 200, { at: Date.now(), 'voila': collectStats() });
  },
  'GET /api/admin/orders': (req, res) => {
    const uid = currentUserId(req);
    if (!uid || !isAdmin(uid)) return json(res, 403, { message: "Ruxsat yo'q" });
    const status = new URL(req.url ?? '/', 'http://x').searchParams.get('status') || 'review';
    json(res, 200, { orders: reviewOrders(['review', 'paid', 'rejected'].includes(status) ? status : 'review') });
  },

  'GET /api/admin/receipt': (req, res) => {
    const uid = currentUserId(req);
    if (!uid || !isAdmin(uid)) return json(res, 403, { message: "Ruxsat yo'q" });
    const data = receiptOf(Number(new URL(req.url ?? '/', 'http://x').searchParams.get('id')));
    const m = data && /^data:([^;]+);base64,(.*)$/.exec(data);
    if (!m) return json(res, 404, { message: 'Chek topilmadi' });
    // Chek fayli alohida «qum qutisi»da ochiladi — ichida skript bo'lsa ham ishlamaydi.
    res.writeHead(200, { 'content-type': m[1], 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'", 'content-disposition': 'inline' });
    res.end(Buffer.from(m[2], 'base64'));
  },

  'POST /api/admin/order': async (req, res) => {
    const uid = currentUserId(req);
    if (!uid || !isAdmin(uid)) return json(res, 403, { message: "Ruxsat yo'q" });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const b = (await readBody(req).catch(() => ({}))) as { id?: unknown; action?: unknown };
    const orderUser = (receiptOwner(Number(b.id)));
    const ok = decideOrder(Number(b.id), b.action === 'approve');
    console.log('audit', JSON.stringify({ at: new Date().toISOString(), admin: uid, order: Number(b.id), action: b.action === 'approve' ? 'approve' : 'reject', ok }));
    if (!ok) return json(res, 409, { message: "Buyurtma allaqachon ko'rib chiqilgan yoki topilmadi" });
    if (orderUser && b.action !== 'approve') void bot()?.notifyDecision(orderUser, false);
    json(res, 200, { ok: true });
  },

  // Telegram bot orqali to'lash: hisobni bog'laydigan bir martalik havola.
  'POST /api/billing/telegram': (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: "Avval hisobga kiring" });
    if (!originOk(req)) return json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const name = botUsername();
    if (!name) return json(res, 503, { message: "Telegram bot hali sozlanmagan" });
    json(res, 200, { url: `https://t.me/${name}?start=pay_${createLinkCode(uid)}` });
  },

  'GET /api/billing/order': (req, res) => {
    const uid = currentUserId(req);
    if (!uid) return json(res, 401, { message: 'Kirilmagan' });
    const id = Number(new URL(req.url ?? '/', 'http://x').searchParams.get('id'));
    const status = Number.isSafeInteger(id) ? orderStatus(uid, id) : null;
    if (!status) return json(res, 404, { message: 'Buyurtma topilmadi' });
    const sub = activePlan(uid);
    json(res, 200, { status, plan: sub.plan, expiresAt: sub.expiresAt });
  },

  // Payme va Click webhook'lari: o'z imzosi bilan himoyalangan (cookie/origin talab qilinmaydi).
  'POST /api/billing/payme': async (req, res) => {
    let body: { id?: unknown; method?: unknown; params?: Record<string, unknown> } = {};
    try {
      body = (await readBody(req, 32 * 1024)) as typeof body;
    } catch {
      /* bo'sh */
    }
    const id = body.id ?? null;
    if (!paymeAuthorized(req.headers.authorization)) return json(res, 200, { id, error: paymeAuthError() });
    try {
      json(res, 200, { id, ...payme(String(body.method ?? ''), body.params ?? {}) });
    } catch (e) {
      console.error('payme', e);
      json(res, 200, { id, error: paymeInternalError() });
    }
  },
  'POST /api/billing/click/prepare': (req, res) => clickRoute(req, res, 0),
  'POST /api/billing/click/complete': (req, res) => clickRoute(req, res, 1),
}, {
  isRateLimited: (req) => Boolean(take('feedback', clientIp(req))),
  readBody,
  respond: json,
}));

// The Google transport (server-only ADC), quota reservation middleware and route operations are installed.
// Routes still stay closed until the operator config (VIVI_AI_*), shared durable quota store attestation and
// kill switch all pass — see `.env.example`.
const AI_QUOTA_RESERVATION_MIDDLEWARE_READY = true;
if (applyFreshKillSwitchFromEnv(process.env)) console.log("AI: yangi bazada kill switch VIVI_AI_KILL_SWITCH=off bo'yicha o'chirildi.");
const AI_ROUTE_OPERATIONS_READY = true;
const GOOGLE_PROVIDER_CONFIG = googleProviderConfigFromEnv(process.env);
const GOOGLE_TTS_VOICE = AI_PROVIDER_MODE === 'gemini-api'
  ? geminiApiProviderConfigFromEnv(process.env).voice
  : GOOGLE_PROVIDER_CONFIG.textToSpeech?.voice ?? 'Leda';
// VIVI_AI_PROVIDER=google-gemini-api → no-cost Gemini Developer API (AI Studio key); otherwise billed Vertex.
const limitWatch = createLimitWatch({ app: 'Voilà', usage: aiUsageTotal, send: (html) => bot()?.notifyAdmins(html) });
const baseGoogleProvider = AI_PROVIDER_MODE === 'gemini-api'
  ? createGeminiApiProvider({
    ...geminiApiProviderConfigFromEnv(process.env),
    // Limit reached / key rejected → Telegram message to ADMIN_TELEGRAM_CHAT_ID (or admin accounts linked to the bot).
    onKeyProblem: createAiKeyAlerter((html) => bot()?.notifyAdmins(html)),
    watch: limitWatch,
  }, fetch)
  : createGoogleCloudProvider(GOOGLE_PROVIDER_CONFIG, {
    auth: createGoogleAdcTokenSource(),
    fetchImpl: fetch,
  });
// Matnli javoblar: Claude (MIRAI_API_KEY berilgan bo'lsa: Opus 5.5 → Fable) → ishlamasa Gemini. Ovoz Gemini'da qoladi.
const googleProvider = withClaudeText(baseGoogleProvider, claudeTextConfigFromEnv(process.env), fetch, (m) => console.warn(m));
function aiRoutesEffectivelyReady(): boolean {
  return effectiveAiRouteReady({
    providerReady: AI_RUNTIME_CONFIG.providerEnabled,
    quotaMiddlewareReady: AI_QUOTA_RESERVATION_MIDDLEWARE_READY,
    sharedDurableStoreReady: isAiQuotaStorageReady(),
    operationsReady: AI_ROUTE_OPERATIONS_READY,
    killSwitchActive: isAiQuotaKillSwitchActive(),
  });
}
const aiRouteOperations = createAiRouteOperations({ geminiAudioHints: AI_PROVIDER_MODE === 'gemini-api' });
const aiRouteHandlers = createAiRoutes({
  policyVersion: AI_CONSENT_POLICY_VERSION,
  subject: currentAiSubject,
  hasConsent: hasRouteConsent,
  configReady: () => AI_RUNTIME_CONFIG.providerEnabled,
  killSwitchActive: isAiQuotaKillSwitchActive,
  requestOriginAllowed: aiRequestOriginAllowed,
  sanitizeBody: (route, subject, body) => route === 'POST /api/tutor' || route === 'POST /api/talk'
    ? sanitizeTutorBodyForMemoryConsent(subject, body)
    : body,
  deadlineMs: num('VIVI_AI_ROUTE_DEADLINE_MS', 30_000),
  cancellationGraceMs: num('VIVI_AI_CANCEL_GRACE_MS', 1_000),
  readBody,
  respond: json,
  quota: { reserveAiUsage, settleAiUsage, abortAiUsage },
  requestId: () => randomBytes(18).toString('base64url'),
  operations: aiRouteOperations,
  providerCall: createProviderCall(googleProvider),
});
const consentRouteHandlers = createAiConsentRoutes({
  policyVersion: AI_CONSENT_POLICY_VERSION,
  subject: currentAiSubject,
  getConsent: getAiConsent,
  grantConsent: grantAiConsent,
  requirements: aiConsentRequirements,
  revokeConsent: revokeAiConsent,
  deleteMemory: deleteAiMemory,
  readBody,
  respond: json,
  allowedOrigins: AI_ALLOWED_ORIGINS,
  trustedOrigin: aiTrustedOrigin,
});
const gatedAiRoutes = enabledAiRoutes(aiRouteHandlers, {
  providerEnabled: aiRoutesEffectivelyReady(),
  quotaReservationReady: AI_QUOTA_RESERVATION_MIDDLEWARE_READY,
});
// Gemini Live: faqat bepul Gemini API rejimida, AI to'liq yoqilganda va LIVE_DISABLED=1 bo'lmaganda.
// LIVE_PAID=1 — Google'da to'lov yoqilgandan keyin: arzonroq model birinchi, bir modelga ko'proq odam.
const LIVE_PAID = env.LIVE_PAID === '1';
const LIVE_ORDER = LIVE_PAID ? LIVE_MODELS_PAID : LIVE_MODELS;
const LIVE_MODEL = env.GEMINI_LIVE_MODEL || LIVE_ORDER[0];
const LIVE_PER_MODEL = livePeople(Number(env.LIVE_TPM) || (LIVE_PAID ? LIVE_TPM.paid : LIVE_TPM.free));
// Kalit faqat AI sozlamalari modulidan olinadi (main.ts o'zi provayder kalitlarini o'qimaydi).
const LIVE_API_KEY = geminiApiProviderConfigFromEnv(process.env).apiKey ?? '';
function liveReady(): boolean {
  return AI_PROVIDER_MODE === 'gemini-api' && env.LIVE_DISABLED !== '1' && !!LIVE_API_KEY && aiRoutesEffectivelyReady();
}
const livePicker = createLivePicker(LIVE_MODEL, LIVE_ORDER, Date.now, LIVE_PER_MODEL);
const liveVoicesOff = new Set<string>();
/** Sinov haqiqiy ko'rsatma bilan: bir javob necha token yeyishi logda ko'rinadi. */
function probeInstruction(): string {
  const p = parseTutorRequest({ scenario: 'free', message: 'jonli suhbat', mode: 'voice', lang: 'uz', character: 'classic', history: [], context: {} });
  return typeof p === 'string' ? 'Sen Vivi.' : liveInstruction(p, false);
}
/** Ishga tushganda bir marta: Live haqiqatan ulanadimi, qaysi model/versiya bilan (natija logda). */
async function checkLive(): Promise<void> {
  if (!liveReady() || env.LIVE_PROBE === '0') return;
  const picked = await pickLive(liveCandidates(LIVE_MODEL, LIVE_ORDER), (c) => probeLive(c, {
    apiKey: LIVE_API_KEY,
    ask: '[SUHBAT BOSHLANDI]',
    setup: (model, plain) => liveSetup({ model, voice: GOOGLE_TTS_VOICE, instruction: probeInstruction(), react: false, manualVad: true, ...(plain ? {} : { lang: 'uz' }) }),
  }), (m) => console.log(m));
  if (!picked) return;
  livePicker.found(picked);
  // Ovozlarni sinash har ishga tushishda 6–8 ta jonli ulanishni yeydi (bepul kvota foydalanuvchilarga kerak) — faqat so'ralganda.
  if (env.LIVE_PROBE_VOICES !== '1') return;
  for (const voice of new Set([...CHARACTERS.map((c) => personaVoice(c, '', GOOGLE_TTS_VOICE)), ...VOICE_CHOICES])) {
    const r = await probeLive(picked, {
      apiKey: LIVE_API_KEY,
      setup: (model, plain) => liveSetup({ model, voice, instruction: 'Sen Vivi.', react: false, manualVad: true, ...(plain ? {} : { lang: 'uz' }) }),
    });
    if (voiceRefused(r)) { liveVoicesOff.add(voice); console.log(`Jonli ovoz «${voice}» qabul qilinmadi: ${r.code} ${r.reason}`); }
    // Kvota tugagan bo'lsa sinov to'xtaydi: qolgan urinishlar foydalanuvchilarga kerak.
    else if (!r.ok && r.code === 1011) { console.log(`Jonli ovoz sinovi to'xtatildi: ${r.code} ${r.reason}`); return; }
  }
}
/** Shu so'rovdagi xarakter yoki qo'lda tanlangan ovoz; model qabul qilmagani — asosiy ovoz. */
function liveVoice(body: unknown): string {
  const b = (body ?? {}) as Record<string, unknown>;
  const voice = personaVoice(b.character, b.voice, GOOGLE_TTS_VOICE);
  return liveVoicesOff.has(voice) ? GOOGLE_TTS_VOICE : voice;
}
const liveTokenRoute = createLiveTokenRoute({
  enabled: liveReady,
  originAllowed: aiRequestOriginAllowed,
  subject: currentAiSubject,
  hasConsent: (subject) => hasAiConsent(subject, 'live_session', 'google-gemini-api'),
  killSwitchActive: isAiQuotaKillSwitchActive,
  rateLimited: (req) => take('live', quotaKey(req)),
  leftMs: liveLeftMs,
  start: (req, maxMs, model) => liveQuota.start(quotaKey(req), maxMs, model),
  readBody,
  instruction: (subject, body) => {
    const raw = (body ?? {}) as Record<string, unknown>;
    const parsed = parseTutorRequest(sanitizeTutorBodyForMemoryConsent(subject, { ...raw, message: typeof raw.message === 'string' && raw.message ? raw.message : 'jonli suhbat', mode: 'voice' }));
    return typeof parsed === 'string' ? { text: parsed } : liveInstruction(parsed, (body as { react?: unknown } | null)?.react === true);
  },
  mintToken: (minutes, signal, version) => mintGeminiLiveToken(LIVE_API_KEY, minutes, signal, fetch, version),
  live: (body, req) => {
    const b = (body ?? {}) as { skip?: unknown; busy?: unknown; why?: unknown };
    if (livePicker.markBusy(b.busy)) console.log(`Jonli rejim: ${String(b.busy)} band (${typeof b.why === 'number' ? b.why : '?'}), zaxira modelga o'tildi`);
    if (b.busy && livePicker.allBusy()) limitWatch.liveGone();
    return livePicker.pick(b.skip, (m) => liveQuota.people(m, quotaKey(req)));
  },
  voice: liveVoice,
  respond: json,
});
const liveEndRoute = createLiveEndRoute({
  originAllowed: originOk,
  readBody,
  end: (req, session, use) => {
    const r = liveQuota.end(quotaKey(req), session);
    if (r) console.log(liveUseLine(r, use));
  },
  respond: json,
});
const social = friendRoutes({
  json, readBody, originOk,
  userOf: currentUserId,
  limited: (req) => take('friends', clientIp(req)),
  botName: botUsername,
  notifyCall: (to, from) => void bot()?.notifyCall(to, from),
  reminders: { get: reminderState, set: setReminders },
});
const share = shareRoutes({
  json, readBody, originOk,
  limited: (req) => take('share', clientIp(req)),
  telegramUser: (initData) => {
    try {
      return env.TELEGRAM_BOT_TOKEN ? verifyTelegramWebApp(initData, env.TELEGRAM_BOT_TOKEN) : null;
    } catch {
      return null;
    }
  },
  telegram: async (method, body) => {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    return ((await r.json()) as { result?: unknown }).result;
  },
  page: (data, host) => `https://${host}/share/${saveShare(data)}`,
  fileName: 'voila.jpg',
  button: "😺 Voilà'ni ochish",
});
const routes = Object.freeze({ ...routeHandlers, ...social, ...share, ...consentRouteHandlers, ...gatedAiRoutes });

// ---------- Statik fayllar ----------
async function serveStatic(req: IncomingMessage, res: ServerResponse) {
  let urlPath: string;
  try {
    urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {
    return json(res, 400, { message: "Manzil noto'g'ri" }); // buzilgan % kod yoki «//»: ushlanmasa butun server yiqiladi
  }
  let file = normalize(join(ROOT, urlPath));
  if (!file.startsWith(ROOT)) return json(res, 403, { message: 'forbidden' });
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    file = join(ROOT, 'index.html'); // SPA fallback
  }
  // Video: Range so'rovlari (206) — telefonlar videoni bo'laklab yuklaydi, iPhone busiz o'ynatmaydi.
  if (extname(file) === '.mp4') {
    try {
      const size = (await stat(file)).size;
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
      const start = m && m[1] ? Number(m[1]) : m && m[2] ? Math.max(0, size - Number(m[2])) : 0;
      const end = m && m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
      if (m && (start >= size || start > end)) {
        res.writeHead(416, { 'content-range': `bytes */${size}` });
        return res.end();
      }
      res.writeHead(m ? 206 : 200, {
        ...SECURITY,
        'content-type': 'video/mp4',
        'accept-ranges': 'bytes',
        'content-length': String(end - start + 1),
        'cache-control': 'public, max-age=86400',
        ...(m ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}),
      });
      if (req.method === 'HEAD') return res.end();
      createReadStream(file, { start, end }).pipe(res);
    } catch {
      json(res, 404, { message: 'topilmadi' });
    }
    return;
  }
  try {
    const data = await readFile(file);
    const isHtml = extname(file) === '.html';
    // Brotli/gzip — telefonga 3–4 barobar kam ma'lumot (Railway o'zi siqmaydi).
    const { body, encoding } = await encodeFor(file, data, req.headers['accept-encoding']);
    res.writeHead(200, {
      ...SECURITY,
      ...(isHtml ? { 'content-security-policy': cspFor(data.toString('utf8')) } : {}),
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      ...(compressible(file, data.length) ? { vary: 'accept-encoding' } : {}),
      ...(encoding ? { 'content-encoding': encoding } : {}),
      'content-length': String(body.length),
      'cache-control': file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...(extname(file) === '.apk' ? { 'content-disposition': 'attachment; filename="Voila.apk"' } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    json(res, 404, { message: 'topilmadi' });
  }
}

// Vivi (suhbat, nutqni tanish, tarjima, xotira) hamma uchun ochiq — bepul foydalanuvchilar telefon ovozida eshitadi.
// Gemini'ning tabiiy ovozi (/api/tts) va Gemini Live — faqat Super obunachilar va adminlar uchun.
// AI_SUPER_ONLY=0 bilan o'chirish mumkin.
const SUPER_ONLY_ROUTES = new Set(['POST /api/tts', 'POST /api/live/token']);
const superOnly = () => (process.env.AI_SUPER_ONLY ?? '1').trim() !== '0';
function superAllowed(req: IncomingMessage): boolean {
  const uid = currentUserId(req);
  return isPremium(req) || (!!uid && isAdmin(uid));
}

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  const routeKey = `${req.method} ${path}`;
  if (SUPER_ONLY_ROUTES.has(routeKey) && superOnly() && !superAllowed(req)) {
    return json(res, 402, { code: 'super_required', message: 'Tabiiy AI ovoz va jonli rejim — Super obunachilar uchun.' });
  }
  // Gemini Live: o'z darvozasi bor (rejim/rozilik/limit); shartlar bajarilmasa — token berilmaydi.
  if (routeKey === 'POST /api/live/token') {
    return void liveTokenRoute(req, res).catch(() => {
      if (!res.headersSent) json(res, 500, { message: 'Server xatosi' });
    });
  }
  if (routeKey === 'POST /api/live/end') {
    return void liveEndRoute(req, res).catch(() => {
      if (!res.headersSent) json(res, 500, { message: 'Server xatosi' });
    });
  }
  const route = routes[routeKey];
  if (route) {
    return void Promise.resolve(route(req, res)).catch(() => {
      if (!res.headersSent) json(res, 500, { message: 'Server xatosi' });
    });
  }
  if (path.startsWith('/api/')) return json(res, 404, { message: 'topilmadi' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { message: 'method' });
  const shared = path.startsWith('/share/') ? shareFile(path, { origin: publicOrigin(req), app: SHARE_APP, bot: botUsername() || null }) : null;
  if (shared) {
    res.writeHead(200, { ...SECURITY, 'content-type': shared.type, 'cache-control': 'public, max-age=86400' });
    return void res.end(req.method === 'HEAD' ? undefined : shared.body);
  }
  // Reklama ID'lari Railway Variables'dan (ADMOB_*): berilmasa — public/ads-config.js va public/app-ads.txt ishlaydi.
  const adsText = path === '/ads-config.js' ? adsConfigScript(env, 'SALUT_ADS') : path === '/app-ads.txt' ? appAdsTxt(env) : null;
  if (adsText !== null) {
    res.writeHead(200, { ...SECURITY, 'content-type': path.endsWith('.js') ? MIME['.js'] : 'text/plain; charset=utf-8', 'cache-control': 'no-cache' });
    return void res.end(adsText);
  }
  void serveStatic(req, res);
});
server.keepAliveTimeout = 65_000;

console.log(`Kunlik AI chegarasi: hammaga ${AI_RUNTIME_CONFIG.quota.requestsPerDay} so'rov, ${AI_RUNTIME_CONFIG.quota.tokensPerDay} token, ${AI_RUNTIME_CONFIG.quota.sttAudioSecondsPerDay} s nutq; bir kishiga ${AI_RUNTIME_CONFIG.quota.subjectRequestsPerDay} so'rov, ${AI_RUNTIME_CONFIG.quota.subjectTokensPerDay} token, ${AI_RUNTIME_CONFIG.quota.subjectSttAudioSecondsPerDay} s nutq`);
startBot();
limitWatch.start();
if (LIVE_API_KEY) void keyTrace(LIVE_API_KEY).then((t) => console.log(`Gemini kaliti izi: ${t.key}, loyiha izi: ${t.project ?? 'nomalum'}`));
warmCompressed(ROOT);
setTimeout(() => void checkLive().catch(() => undefined), 3000).unref();
server.listen(PORT, () =>
  console.log(`Voilà! server: http://localhost:${PORT} · AI: ${aiRoutesEffectivelyReady()
    ? `yoqilgan (${AI_PROVIDER_MODE === 'gemini-api' ? 'Gemini API, bepul' : 'Google Cloud Vertex'} · ${AI_RUNTIME_CONFIG.model})`
    : "o'chiq (.env.example va `npm run ai:status` ni tekshiring)"}`),
);
