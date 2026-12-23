import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { deleteUser, register } from './accounts.ts';
import { db, resetDbForTests } from './db.ts';
import { addFriend, callFriend, claimGift, cleanCode, dayOf, friendDone, friendList, giftFreeze, learnerOf, MAX_FRIENDS, myCode, peekCode, removeFriend, sharedStreak, shift } from './friends.ts';
import { friendRoutes } from './friend-routes.ts';
import { dueFriendHelp, dueReminders, markSent, markTold, reachable, reminderState, setReminders } from './retention.ts';
import { firstName, saverText } from './saver.ts';

const H = 3600_000;
const EVE = Date.parse('2026-12-23T14:00:00Z'); // 19:00 Toshkent
const today = dayOf(EVE);
beforeEach(() => resetDbForTests());

let n = 0;
function user(name: string, state: Record<string, unknown> = {}, chat?: string) {
  const r = register(`f${++n}@t.uz`, '12345678', name);
  if (!r.ok) throw new Error('reg');
  if (chat) db().prepare("INSERT INTO identities (provider, subject, user_id) VALUES ('telegram', ?, ?)").run(chat, r.user.id);
  save(r.user.id, state);
  return r.user.id;
}
const save = (uid: string, state: Record<string, unknown>, at = EVE - 20 * H) =>
  db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state = excluded.state').run(uid, JSON.stringify(state), at);
/** Oxirgi `count` kun dars qilgan; `ago` — oxirgi dars necha kun oldin. */
const days = (count: number, ago = 0) => Object.fromEntries(Array.from({ length: count }, (_, i) => [shift(today, -ago - i), 10]));
const active = (count: number, ago = 0, extra: Record<string, unknown> = {}) => ({ streak: count, longestStreak: count, lastActiveDay: shift(today, -ago), xpByDay: days(count, ago), gems: 500, streakFreezes: 0, ...extra });
const befriend = (a: string, b: string, at = EVE) => addFriend(a, myCode(b), at);

describe('shared streak', () => {
  const marks = (on: string[], frozen: string[] = []) => ({ on: new Set(on), frozen: new Set(frozen) });
  const d = (i: number) => shift('2026-12-23', -i);
  it('counts only days when both studied, since the friendship began', () => {
    const a = marks([d(0), d(1), d(2), d(3)]), b = marks([d(0), d(1), d(2)]);
    expect(sharedStreak(a, b, d(9), d(0))).toBe(3);
    expect(sharedStreak(a, b, d(1), d(0))).toBe(2);
  });
  it('keeps yesterday’s streak until today is over, and an umbrella bridges a day without adding one', () => {
    expect(sharedStreak(marks([d(1), d(2)]), marks([d(0), d(1), d(2)]), d(9), d(0))).toBe(2);
    expect(sharedStreak(marks([d(0), d(1), d(2)]), marks([d(0), d(2)], [d(1)]), d(9), d(0))).toBe(2);
    expect(sharedStreak(marks([d(0), d(1), d(2)]), marks([d(0), d(2)]), d(9), d(0))).toBe(1);
    expect(sharedStreak(marks([d(2)]), marks([d(2)]), d(9), d(0))).toBe(0);
  });
});

describe('friends', () => {
  it('needs the other person’s code; shares only a first name, avatar and streak', () => {
    const a = user('Aziza Karimova', active(5)), b = user('Bek Aliyev', active(3, 1, { avatar: '🦊' }));
    expect(addFriend(a, 'NOTACODE')).toMatchObject({ ok: false, status: 404 });
    expect(addFriend(a, myCode(a))).toMatchObject({ ok: false, status: 400 });
    expect(peekCode(a, myCode(b))).toEqual({ ok: true, name: 'Bek', avatar: '🦊', already: false });
    expect(befriend(a, b, EVE - 72 * H)).toEqual({ ok: true, name: 'Bek' });
    expect(befriend(b, a)).toEqual({ ok: true, name: 'Aziza' }); // takror qo'shilmaydi
    const list = friendList(a, EVE);
    expect(list.friends).toHaveLength(1);
    expect(list.friends[0]).toMatchObject({ name: 'Bek', streak: 3, today: false, needsHelp: true, together: 3 });
    expect(JSON.stringify(list)).not.toMatch(/Aliyev|Karimova|@t\.uz/);
    expect(JSON.stringify(list)).not.toContain(b);
  });
  it('accepts a code typed with spaces, dashes and small letters', () => {
    const a = user('A'), b = user('B');
    const c = myCode(b);
    expect(cleanCode(` ${c.slice(0, 4).toLowerCase()}-${c.slice(4)} `)).toBe(c);
    expect(addFriend(a, `${c.slice(0, 4).toLowerCase()} ${c.slice(4)}`).ok).toBe(true);
  });
  it('a renewed code cancels the old one', () => {
    const a = user('A'), b = user('B');
    const old = myCode(b);
    expect(myCode(b)).toBe(old);
    expect(myCode(b, true)).not.toBe(old);
    expect(addFriend(a, old).ok).toBe(false);
  });
  it('a broken streak shows as zero, umbrellas keep it', () => {
    const lost = user('L', active(9, 3)), kept = user('K', active(9, 3, { streakFreezes: 2 }));
    expect(learnerOf(lost, EVE).streak).toBe(0);
    expect(learnerOf(kept, EVE)).toMatchObject({ streak: 9, freezes: 0, best: 9 });
  });
  it('limits the list, removes a friend for both, and forgets a deleted account', () => {
    const a = user('A');
    const others = Array.from({ length: MAX_FRIENDS }, (_, i) => user(`U${i}`));
    others.forEach((u) => expect(befriend(a, u).ok).toBe(true));
    expect(befriend(a, user('X')).ok).toBe(false);
    const id = friendList(others[0], EVE).friends[0].id;
    expect(removeFriend(others[1], id).ok).toBe(false); // begona do'stlikni o'chira olmaydi
    expect(removeFriend(others[0], id).ok).toBe(true);
    expect(friendList(a, EVE).friends).toHaveLength(MAX_FRIENDS - 1);
    deleteUser(others[2]);
    expect(friendList(a, EVE).friends).toHaveLength(MAX_FRIENDS - 2);
  });
});

describe('umbrella gift and call', () => {
  it('needs coins, once a day per friend, and is claimed only once by its owner', () => {
    const a = user('Aziza', active(5)), b = user('Bek', active(4, 1)), poor = user('P', active(1, 0, { gems: 10 }));
    befriend(a, b); befriend(poor, b);
    const id = friendList(a, EVE).friends[0].id;
    expect(giftFreeze(poor, friendList(poor, EVE).friends[0].id, EVE)).toMatchObject({ ok: false, message: 'Tanga yetmaydi' });
    expect(giftFreeze(poor, id, EVE).ok).toBe(false);
    expect(giftFreeze(a, id, EVE)).toEqual({ ok: true, cost: 200 });
    expect(giftFreeze(a, id, EVE).ok).toBe(false);
    expect(friendList(a, EVE).friends[0]).toMatchObject({ gifted: true, needsHelp: false });
    const [gift] = friendList(b, EVE).gifts;
    expect(gift.name).toBe('Aziza');
    expect(claimGift(a, gift.id).ok).toBe(false);
    expect(claimGift(b, gift.id).ok).toBe(true);
    expect(claimGift(b, gift.id).ok).toBe(false);
  });
  it('a call goes once a day and never to someone who already studied', () => {
    const a = user('Aziza', active(5)), b = user('Bek', active(4, 1)), c = user('Dona', active(2));
    befriend(a, b); befriend(a, c);
    const row = (name: string) => friendList(a, EVE).friends.find((f) => f.name === name)!;
    expect(callFriend(a, row('Bek').id, EVE)).toEqual({ ok: true, to: b });
    expect(callFriend(a, row('Bek').id, EVE).ok).toBe(false);
    expect(row('Bek').called).toBe(true);
    expect(callFriend(a, row('Dona').id, EVE).ok).toBe(false);
    expect(friendList(b, EVE).calls.map((x) => x.name)).toEqual(['Aziza']);
    save(b, active(5));
    expect(friendList(b, EVE).calls).toEqual([]);
  });
});

describe('streak messages', () => {
  it('never repeats a wording two evenings in a row and stays kind', () => {
    const seen = new Set<string>();
    for (let day = 100; day < 121; day++) {
      const t = saverText({ uid: 'u1', first: 'Aziza', streak: 5, day, mascot: 'Vivi' });
      expect(t).not.toBe(saverText({ uid: 'u1', first: 'Aziza', streak: 5, day: day + 1, mascot: 'Vivi' }));
      expect(t).not.toBe(saverText({ uid: 'u1', first: 'Aziza', streak: 5, day, mascot: 'Vivi', morning: true }));
      expect(t).not.toMatch(/yonib ketadi|yo'qotasiz|dangasa|uyat/i);
      seen.add(t);
    }
    expect(seen.size).toBe(7);
  });
  it('escapes names', () => {
    expect(firstName('<b>x</b> y')).toBe('&lt;b&gt;x&lt;/b&gt;');
    expect(firstName('  ')).toBe("do'stim");
  });
  it('mentions a friend who already studied, at most every third evening', () => {
    const a = user('Aziza', active(5, 1), '900'), b = user('Bek', active(6));
    befriend(a, b, EVE - 72 * H);
    expect(friendDone(a, EVE)).toEqual({ name: 'Bek', together: 3 });
    const hits = Array.from({ length: 9 }, (_, day) => saverText({ uid: a, first: 'Aziza', streak: 5, day, mascot: 'Vivi', friend: { name: 'Bek', together: 3 } })).filter((t) => t.includes('birgalikdagi'));
    expect(hits).toHaveLength(3);
  });
  it('asks a friend for help only in the evening, once in three days, and only if they studied and agreed', () => {
    const a = user('Aziza', active(5), '901'), b = user('Bek', active(12, 1));
    befriend(a, b, EVE - 72 * H);
    expect(dueFriendHelp(EVE - 8 * H)).toEqual([]);
    const [r] = dueFriendHelp(EVE);
    expect(r).toMatchObject({ chat: '901', userId: a, kind: 'friend' });
    expect(r.text).toContain('Bekning 12 kunlik');
    markTold(a, EVE);
    expect(dueFriendHelp(EVE + 24 * H)).toEqual([]);
    save(a, active(8, -3, { xpByDay: { [shift(today, 3)]: 10 } }));
    save(b, active(15, -2));
    expect(dueFriendHelp(EVE + 73 * H)).toHaveLength(1);
    setReminders(a, false);
    expect(dueFriendHelp(EVE + 73 * H)).toEqual([]);
  });
  it('the switch in the app and the bot are the same setting', () => {
    const a = user('Aziza', active(5, 1), '902'), b = user('Web', active(2, 1));
    expect(reminderState(a)).toEqual({ linked: true, on: true });
    expect(reminderState(b)).toEqual({ linked: false, on: false });
    expect(dueReminders(EVE).map((r) => r.chat)).toEqual(['902']);
    markSent(a, EVE);
    expect(dueReminders(EVE)).toEqual([]);
    setReminders(a, false);
    expect(reachable(a)).toBeNull();
    expect(reminderState(a)).toEqual({ linked: true, on: false });
    setReminders(a, true);
    expect(reachable(a)).toBe('902');
  });
});

describe('routes', () => {
  const call = async (key: string, over: Partial<Parameters<typeof friendRoutes>[0]> = {}, body: unknown = {}) => {
    let out = { status: 0, body: {} as Record<string, unknown> };
    const r = friendRoutes({
      json: (_, status, b) => { out = { status, body: b as Record<string, unknown> }; }, readBody: async () => body, userOf: () => null, originOk: () => true, limited: () => null,
      botName: () => 'b', notifyCall: () => undefined, reminders: { get: reminderState, set: setReminders }, ...over,
    });
    await r[key]({} as never, {} as never);
    return out;
  };
  it('needs a session, our own origin and a sane rate', async () => {
    const keys = Object.keys(friendRoutes({} as never));
    for (const k of keys) expect((await call(k)).status, k).toBe(401);
    for (const k of keys.filter((x) => x.startsWith('POST'))) {
      expect((await call(k, { originOk: () => false, userOf: () => 'x' })).status, k).toBe(403);
      expect((await call(k, { limited: () => 'sekin', userOf: () => 'x' })).status, k).toBe(429);
    }
  });
  it('a call reaches the friend with the caller’s first name', async () => {
    const a = user('Aziza Karimova', active(2)), b = user('Bek', {});
    befriend(a, b);
    const sent: string[][] = [];
    const id = ((await call('GET /api/friends', { userOf: () => a })).body.friends as { id: number }[])[0].id;
    const r = await call('POST /api/friends/call', { userOf: () => a, notifyCall: (...x) => void sent.push(x) }, { id });
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(sent).toEqual([[b, 'Aziza']]);
    expect((await call('POST /api/friends/add', { userOf: () => a }, null)).status).toBe(404);
  });
});
