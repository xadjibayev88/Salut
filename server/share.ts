// Ulashish (Telegram ichida): ilova chizgan rasm vaqtincha shu yerda turadi, chunki Telegram uni faqat ochiq havoladan oladi —
// chatga yuborish (savePreparedInlineMessage), hikoya va «saqlash» oynasi uchun. Bu nusxa xotirada ikki soat turadi; ochiq sahifa — share-page.ts.
// So'rov kimdan kelgani Telegram imzosi (initData) bilan tekshiriladi.
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const SHARE_TTL = 2 * 60 * 60_000;
export const SHARE_MAX_BYTES = 900 * 1024;
const MAX_ITEMS = 60;
const ID = /^[a-f0-9]{32}$/;

interface Deps {
  json: (res: ServerResponse, status: number, body: unknown) => void;
  readBody: (req: IncomingMessage, max?: number) => Promise<unknown>;
  originOk: (req: IncomingMessage) => boolean;
  limited: (req: IncomingMessage) => string | null;
  /** Imzoni tekshiradi; noto'g'ri bo'lsa — null. */
  telegramUser: (initData: string) => { id: string } | null;
  /** Bot API chaqiruvi. */
  telegram: (method: string, body: Record<string, unknown>) => Promise<unknown>;
  /** Rasmli ochiq sahifa; saqlab bo'lmasa — null. */
  page?: (data: Buffer, host: string) => string | null;
  fileName: string;
  button: string;
  now?: () => number;
}

type Route = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
interface Item { data: Buffer; until: number }

/** base64 → JPEG; boshqa narsa yoki juda katta fayl o'tmaydi. */
export function jpegOf(raw: unknown): Buffer | null {
  if (typeof raw !== 'string' || raw.length > SHARE_MAX_BYTES * 1.4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return null;
  const b = Buffer.from(raw, 'base64');
  const ok = b.length > 500 && b.length <= SHARE_MAX_BYTES && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
  return ok ? b : null;
}

const HOST = /^[a-z0-9.-]+(:\d{2,5})?$/i;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim().slice(0, max) : '');
/** Havola faqat shu sayt yoki t.me bo'lishi mumkin. */
export function linkOf(raw: unknown, host: string): string | null {
  try {
    const u = new URL(text(raw, 300));
    return u.protocol === 'https:' && (u.host === host || u.host === 't.me') ? u.href : null;
  } catch {
    return null;
  }
}

export function shareRoutes(d: Deps): Record<string, Route> {
  const now = d.now ?? Date.now;
  const items = new Map<string, Item>();
  const sweep = () => {
    for (const [k, v] of items) if (v.until < now() || items.size > MAX_ITEMS) items.delete(k);
  };
  return {
    'POST /api/share': async (req, res) => {
      if (!d.originOk(req)) return d.json(res, 403, { message: 'Ruxsat etilmagan manba' });
      const limited = d.limited(req);
      if (limited) return d.json(res, 429, { message: limited });
      const b = (await d.readBody(req, SHARE_MAX_BYTES * 1.5).catch(() => null)) as Record<string, unknown> | null;
      // Yangilanishdan oldin ochilgan ilova imzoni sarlavhada yuboradi.
      const init = b && typeof b.initData === 'string' ? b.initData : String(req.headers['x-tg-init'] ?? '');
      const user = init ? d.telegramUser(init.slice(0, 8192)) : null;
      if (!b || !user) return d.json(res, 401, { message: 'Telegram orqali oching' });
      const data = jpegOf(b.image);
      const host = String(req.headers.host ?? '');
      if (!data || !HOST.test(host)) return d.json(res, 400, { message: "Rasm noto'g'ri" });
      const id = randomBytes(16).toString('hex');
      items.set(id, { data, until: now() + SHARE_TTL });
      sweep();
      const url = `https://${host}/api/share/card.jpg?id=${id}`;
      const link = linkOf(b.link, host);
      // Tayyor xabar bo'lmasa ham (eski bot sozlamasi) rasm havolasi qaytadi — ilova oddiy yo'l bilan ulashadi.
      const msg = await d.telegram('savePreparedInlineMessage', {
        user_id: Number(user.id),
        allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true,
        result: {
          type: 'photo', id: id.slice(0, 32), photo_url: url, thumbnail_url: url,
          ...(Number(b.w) > 0 && Number(b.h) > 0 ? { photo_width: Math.round(Number(b.w)), photo_height: Math.round(Number(b.h)) } : {}),
          caption: text(b.text, 600),
          ...(link ? { reply_markup: { inline_keyboard: [[{ text: text(b.button, 40) || d.button, url: link }]] } } : {}),
        },
      }).then((r) => (typeof (r as { id?: unknown })?.id === 'string' ? (r as { id: string }).id : null)).catch(() => null);
      let page: string | null = null;
      try {
        page = d.page?.(data, host) ?? null;
      } catch (e) {
        console.error('ulashish sahifasi:', e instanceof Error ? e.name : 'xato'); // disk to'la bo'lsa ham rasm yuboriladi
      }
      d.json(res, 200, { url, msg, page });
    },
    'GET /api/share/card.jpg': (req, res) => {
      const q = new URL(req.url ?? '/', 'http://x').searchParams;
      const id = q.get('id') ?? '';
      const it = ID.test(id) ? items.get(id) : undefined;
      if (!it || it.until < now()) return d.json(res, 404, { message: 'Rasm eskirgan' });
      res.writeHead(200, {
        'content-type': 'image/jpeg', 'content-length': String(it.data.length), 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff',
        'access-control-allow-origin': 'https://web.telegram.org', 'cross-origin-resource-policy': 'cross-origin',
        ...(q.has('d') ? { 'content-disposition': `attachment; filename="${d.fileName}"` } : {}),
      });
      res.end(it.data);
    },
  };
}
