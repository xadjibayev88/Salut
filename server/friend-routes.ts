// Do'stlar va eslatma sozlamasi yo'llari. Hammasi faqat kirgan foydalanuvchi uchun; o'zgartiradigan so'rovlar o'z saytimizdan bo'lishi shart.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { addFriend, callFriend, claimGift, friendList, giftFreeze, learnerOf, myCode, peekCode, removeFriend } from './friends.ts';

interface Deps {
  json: (res: ServerResponse, status: number, body: unknown) => void;
  readBody: (req: IncomingMessage) => Promise<unknown>;
  userOf: (req: IncomingMessage) => string | null;
  originOk: (req: IncomingMessage) => boolean;
  /** Limitdan oshsa — xabar, aks holda null. */
  limited: (req: IncomingMessage) => string | null;
  botName: () => string | null;
  /** Do'stning Telegramiga chaqiruv yuboradi (ulangan va eslatma yoqilgan bo'lsa). */
  notifyCall: (toUserId: string, fromName: string) => void;
  reminders: { get: (uid: string) => { linked: boolean; on: boolean }; set: (uid: string, on: boolean) => void };
}

type Route = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
type Body = { code?: unknown; id?: unknown; on?: unknown };
type Out = { ok: boolean; status?: number };

export function friendRoutes(d: Deps): Record<string, Route> {
  const get = (fn: (uid: string, req: IncomingMessage) => unknown): Route => (req, res) => {
    const uid = d.userOf(req);
    if (!uid) return d.json(res, 401, { message: 'Avval hisobga kiring' });
    d.json(res, 200, fn(uid, req));
  };
  const post = (fn: (uid: string, body: Body) => Out): Route => async (req, res) => {
    if (!d.originOk(req)) return d.json(res, 403, { message: 'Ruxsat etilmagan manba' });
    const uid = d.userOf(req);
    if (!uid) return d.json(res, 401, { message: 'Avval hisobga kiring' });
    const limited = d.limited(req);
    if (limited) return d.json(res, 429, { message: limited });
    const raw = await d.readBody(req).catch(() => null);
    const r = fn(uid, (raw && typeof raw === 'object' ? raw : {}) as Body);
    d.json(res, r.ok ? 200 : r.status ?? 400, r);
  };
  return {
    'GET /api/friends': get((uid) => ({ ...friendList(uid), bot: d.botName() })),
    'POST /api/friends/peek': post((uid, b) => peekCode(uid, b.code)),
    'POST /api/friends/add': post((uid, b) => addFriend(uid, b.code)),
    'POST /api/friends/remove': post((uid, b) => removeFriend(uid, b.id)),
    'POST /api/friends/gift': post((uid, b) => giftFreeze(uid, b.id)),
    'POST /api/friends/claim': post((uid, b) => claimGift(uid, b.id)),
    'POST /api/friends/code': post((uid) => ({ ok: true, code: myCode(uid, true) })),
    'POST /api/friends/call': post((uid, b) => {
      const r = callFriend(uid, b.id);
      if (!r.ok) return r;
      d.notifyCall(r.to, learnerOf(uid).name);
      return { ok: true };
    }),
    'GET /api/reminders': get((uid) => d.reminders.get(uid)),
    'POST /api/reminders': post((uid, b) => {
      d.reminders.set(uid, b.on === true);
      return { ok: true, ...d.reminders.get(uid) };
    }),
  };
}
