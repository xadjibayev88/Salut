// Natija rasmini ulashish. Telegram ichidagi brauzer (WebView) na navigator.share, na fayl yuklashni biladi, shuning uchun
// rasm serverga vaqtincha qo'yiladi va bot «tayyor xabar» yasaydi (Bot API 8.0): ilova Telegram'ning chat tanlash oynasini ochadi.
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import { db } from './db.ts';

export const MAX_IMAGE = 900 * 1024;
const MAX_BODY = Math.ceil(MAX_IMAGE * 1.4) + 4096; // base64 va matn bilan
const KEEP_MS = 30 * 86_400_000;
const MAX_FILES = 1500;
const dir = () => join(resolve(process.env.SALUT_DATA_DIR ?? 'data'), 'share');

/** Faqat shu fayl yaratgan vaqtinchalik rasmlar tozalanadi: 30 kundan eski yoki eng yangi 1500 tadan ortig'i. */
export function sweepShares(now = Date.now()): void {
  const files = readdirSync(dir()).filter((f) => /^[a-f0-9]{24}\.jpg$/.test(f)).map((f) => ({ f, t: statSync(join(dir(), f)).mtimeMs })).sort((a, b) => b.t - a.t);
  files.forEach(({ f, t }, i) => { if (i >= MAX_FILES || now - t > KEEP_MS) unlinkSync(join(dir(), f)); });
}

export function saveShare(image: unknown): string | null {
  if (typeof image !== 'string' || image.length > MAX_BODY) return null;
  const buf = Buffer.from(image, 'base64');
  if (buf.length < 100 || buf.length > MAX_IMAGE || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null; // faqat JPEG
  mkdirSync(dir(), { recursive: true });
  const id = randomBytes(12).toString('hex');
  writeFileSync(join(dir(), `${id}.jpg`), buf);
  sweepShares();
  return id;
}

export function readShare(id: string): Buffer | null {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  try {
    return readFileSync(join(dir(), `${id}.jpg`));
  } catch {
    return null;
  }
}

const tgChat = (uid: string) => (db().prepare("SELECT subject FROM identities WHERE provider = 'telegram' AND user_id = ? LIMIT 1").get(uid) as { subject: string } | undefined)?.subject ?? null;

/** Tayyor xabar: rasm + ilovani ochadigan tugma. Foydalanuvchining o'zi chat tanlab yuboradi; bot hech kimga yozmaydi. */
export async function prepareMessage(o: { token: string; chat: string; photo: string; caption: string; app: string; bot: string }, send: typeof fetch = fetch): Promise<string | null> {
  if (!/^\d{3,20}$/.test(o.chat) || !o.photo.startsWith('https://')) return null;
  try {
    const r = await send(`https://api.telegram.org/bot${o.token}/savePreparedInlineMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        user_id: Number(o.chat), allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true,
        result: {
          type: 'photo', id: 'natija', photo_url: o.photo, thumbnail_url: o.photo, caption: o.caption,
          reply_markup: { inline_keyboard: [[{ text: o.app, url: `https://t.me/${o.bot}` }]] },
        },
      }),
    });
    const j = (await r.json()) as { ok?: boolean; result?: { id?: string }; description?: string };
    if (!j.ok) console.error('ulashish:', j.description);
    return j.ok ? j.result?.id ?? null : null;
  } catch (e) {
    console.error('ulashish:', e instanceof Error ? e.name : 'xato');
    return null;
  }
}

interface Deps {
  app: string;
  json: (res: ServerResponse, status: number, body: unknown) => void;
  readBody: (req: IncomingMessage, max: number) => Promise<unknown>;
  userOf: (req: IncomingMessage) => string | null;
  originOk: (req: IncomingMessage) => boolean;
  limited: (req: IncomingMessage) => string | null;
  /** Telegram initData sarlavhasidan foydalanuvchi ID'si (imzosi tekshirilgan) yoki null. */
  tgUser: (req: IncomingMessage) => string | null;
  origin: (req: IncomingMessage) => string;
  token: () => string;
  botName: () => string | null;
  send?: typeof fetch;
}

/** POST /api/share {image: base64 JPEG, text} → {page, msg}: page — oldindan ko'rinishli sahifa, msg — Telegram tayyor xabari. */
export function shareRoute(d: Deps): Record<string, (req: IncomingMessage, res: ServerResponse) => Promise<void>> {
  const post = async (req: IncomingMessage, res: ServerResponse) => {
    if (!d.originOk(req)) return d.json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const uid = d.userOf(req);
    const chat = d.tgUser(req) ?? (uid ? tgChat(uid) : null);
    if (!uid && !chat) return d.json(res, 401, { message: 'Avval hisobga kiring' });
    const limited = d.limited(req);
    if (limited) return d.json(res, 429, { message: limited });
    const b = ((await d.readBody(req, MAX_BODY).catch(() => null)) ?? {}) as { image?: unknown; text?: unknown };
    const id = saveShare(b.image);
    if (!id) return d.json(res, 400, { message: "Rasm noto'g'ri" });
    const page = `${d.origin(req)}/share/${id}`;
    const bot = d.botName(), token = d.token();
    const caption = typeof b.text === 'string' ? b.text.slice(0, 300) : '';
    const msg = bot && token && chat ? await prepareMessage({ token, chat, photo: `${page}.jpg`, caption, app: d.app, bot }, d.send) : null;
    d.json(res, 200, { page, msg });
  };
  return { 'POST /api/share': post };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** GET /share/<id>.jpg — rasm; GET /share/<id> — havola yuborilganda Telegram oldindan ko'rsatadigan sahifa. */
export function shareFile(path: string, o: { origin: string; app: string; bot: string | null }): { type: string; body: Buffer | string } | null {
  const m = /^\/share\/([a-f0-9]{24})(\.jpg)?$/.exec(path);
  const img = m && readShare(m[1]);
  if (!m || !img) return null;
  if (m[2]) return { type: 'image/jpeg', body: img };
  const src = `${o.origin}/share/${m[1]}.jpg`, app = esc(o.app), to = o.bot ? `https://t.me/${o.bot}` : o.origin;
  return {
    type: 'text/html; charset=utf-8',
    body: `<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${app}</title><meta property="og:title" content="${app}"><meta property="og:image" content="${esc(src)}"><meta property="og:image:width" content="1080"><meta property="og:image:height" content="1350"><meta name="twitter:card" content="summary_large_image"><style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;background:#0B0D24;font:700 17px system-ui,sans-serif}img{width:min(88vw,400px);border-radius:28px}a{padding:16px 34px;border-radius:99px;background:#fff;color:#14162E;text-decoration:none}</style><img src="${esc(src)}" alt="${app}"><a href="${esc(to)}">${app}</a></html>`,
  };
}
