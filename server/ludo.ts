// Ludo xonalari (egasi buyrug'i, 2026-12-06): 4 kishigacha jonli o'yin. Holat server xotirasida (bitta Railway
// nusxasi), zar serverda tashlanadi, har o'zgarish SSE orqali hammaga yuboriladi.
// Xona kodi bilan do'stlar, «Tezkor o'yin» (20 soniyada odam topilmasa bo'sh joylarga ochiq «bot» belgili botlar)
// va botlar bilan o'ynash. Uzilib qolgan yoki ikki marta navbatini o'tkazib yuborgan o'yinchi o'rniga bot yuradi.
import { randomBytes, randomInt } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { botPick, legalMoves, move, newGame, roll, SEATS, type LudoEvent, type LudoState } from '../src/shared/ludo.ts';

export const TURN_MS = 15_000;
export const BOT_MS = 850;
export const QUICK_WAIT_MS = 20_000;
export const OFFLINE_MS = 20_000;
export const MISS_LIMIT = 2;
const IDLE_MS = 30 * 60_000;
const REACTIONS = ['👍', '😂', '😮', '😡', '🔥', '👋'];
const BOT_NAMES: [string, string][] = [['Aziz', '🦊'], ['Malika', '🐰'], ['Jasur', '🐻'], ['Nilu', '🐼'], ['Timur', '🐯'], ['Sevara', '🐨']];

interface Seat {
  pid: string;
  token: string;
  name: string;
  av: string;
  bot: boolean;
  /** Odam o'rniga bot yurmoqda (uzildi, chiqdi yoki navbatini o'tkazib yubordi). */
  auto: boolean;
  left: boolean;
  misses: number;
  stream: ServerResponse | null;
  goneAt: number | null;
}
type RoomPhase = 'lobby' | 'play' | 'done';
interface Room {
  code: string;
  open: boolean;
  host: number;
  seats: (Seat | null)[];
  phase: RoomPhase;
  game: LudoState | null;
  ev: LudoEvent | null;
  seq: number;
  deadline: number;
  timer: ReturnType<typeof setTimeout> | null;
  startAt: number;
  react: { seat: number; e: string; n: number } | null;
  touched: number;
}

const rooms = new Map<string, Room>();
const byPid = new Map<string, string>();

export function cleanName(v: unknown): string {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18) : '';
  return s || 'Mehmon';
}
const cleanAv = (v: unknown) => (typeof v === 'string' && v.length <= 8 && v.trim() ? v.trim() : '🙂');
const newId = () => randomBytes(9).toString('base64url');

function newCode(): string {
  for (let i = 0; i < 50; i++) {
    const c = String(randomInt(1000, 10000));
    if (!rooms.has(c)) return c;
  }
  return String(randomInt(10000, 100000));
}

function human(name: unknown, av: unknown): Seat {
  return { pid: newId(), token: newId(), name: cleanName(name), av: cleanAv(av), bot: false, auto: false, left: false, misses: 0, stream: null, goneAt: Date.now() };
}
function botSeat(r: Room): Seat {
  const used = new Set(r.seats.map((s) => s?.name));
  const [name, av] = BOT_NAMES.find(([n]) => !used.has(n)) ?? ['Bot', '🤖'];
  return { pid: newId(), token: newId(), name, av, bot: true, auto: true, left: false, misses: 0, stream: null, goneAt: null };
}

function makeRoom(open: boolean): Room {
  const r: Room = { code: newCode(), open, host: 0, seats: [null, null, null, null], phase: 'lobby', game: null, ev: null, seq: 0, deadline: 0, timer: null, startAt: 0, react: null, touched: Date.now() };
  rooms.set(r.code, r);
  return r;
}

const humans = (r: Room) => r.seats.filter((s): s is Seat => !!s && !s.bot && !s.left);

function seatIn(r: Room, s: Seat) {
  const i = r.seats.findIndex((x) => x === null);
  r.seats[i] = s;
  byPid.set(s.pid, r.code);
  return i;
}

function view(r: Room, you: number) {
  return {
    code: r.code,
    open: r.open,
    phase: r.phase,
    host: r.host,
    you,
    seq: r.seq,
    seats: r.seats.map((s) => (s ? { name: s.name, av: s.av, bot: s.bot, auto: s.auto && !s.bot, online: s.bot || !!s.stream, left: s.left } : null)),
    game: r.game,
    ev: r.ev,
    left: r.deadline ? Math.max(0, r.deadline - Date.now()) : 0,
    turnMs: TURN_MS,
    startIn: r.startAt ? Math.max(0, r.startAt - Date.now()) : 0,
    react: r.react,
  };
}

function push(r: Room) {
  r.seq++;
  r.touched = Date.now();
  r.seats.forEach((s, i) => {
    if (!s?.stream) return;
    try {
      s.stream.write(`data: ${JSON.stringify(view(r, i))}\n\n`);
    } catch {
      /* ulanish yopilgan */
    }
  });
}

function clearTimer(r: Room) {
  if (r.timer) clearTimeout(r.timer);
  r.timer = null;
}

function drop(r: Room) {
  clearTimer(r);
  for (const s of r.seats) {
    if (!s) continue;
    byPid.delete(s.pid);
    try { s.stream?.end(); } catch { /* yopilgan */ }
  }
  rooms.delete(r.code);
}

/** Navbat kimda bo'lsa, o'shanga mos taymer: bot tez yuradi, odamga 15 soniya. */
function schedule(r: Room) {
  clearTimer(r);
  r.deadline = 0;
  if (r.phase !== 'play' || !r.game || r.game.phase === 'done') return;
  const seat = r.seats[r.game.turn];
  if (!seat || seat.auto) {
    // Zar ko'rinib turishi uchun: yurish oldidan biroz kutiladi, zar tashlashdan oldin esa animatsiya tugashi uchun ko'proq.
    const wait = r.game.phase === 'move' ? BOT_MS : BOT_MS + (r.ev?.kind === 'move' ? 500 : 250);
    r.timer = setTimeout(() => act(r, false), wait);
  } else {
    r.deadline = Date.now() + TURN_MS;
    r.timer = setTimeout(() => act(r, true), TURN_MS);
  }
  r.timer.unref?.();
}

function apply(r: Room, res: { state: LudoState; ev: LudoEvent } | null): boolean {
  if (!res) return false;
  r.game = res.state;
  r.ev = res.ev;
  if (res.state.phase === 'done') r.phase = 'done';
  schedule(r);
  push(r);
  return true;
}

function act(r: Room, timeout: boolean) {
  r.timer = null;
  if (!r.game || r.phase !== 'play') return;
  const seat = r.seats[r.game.turn];
  if (timeout && seat && !seat.auto && ++seat.misses >= MISS_LIMIT) seat.auto = true;
  if (r.game.phase === 'roll') apply(r, roll(r.game, randomInt(1, 7)));
  else apply(r, move(r.game, botPick(r.game)));
}

function begin(r: Room) {
  r.startAt = 0;
  r.phase = 'play';
  r.ev = null;
  r.game = newGame(r.seats.map((s) => !!s));
  // Birinchi navbat tasodifiy o'yinchidan.
  const order = r.seats.flatMap((s, i) => (s ? [i] : []));
  r.game.turn = order[randomInt(order.length)];
  schedule(r);
  push(r);
}

function fillBots(r: Room) {
  while (r.seats.some((s) => s === null)) seatIn(r, botSeat(r));
}

type Joined = { pid: string; token: string; code: string; seat: number } | { error: string };

export function create(o: { name?: unknown; av?: unknown; bots?: unknown }): Joined {
  const r = makeRoom(false);
  const s = human(o.name, o.av);
  const seat = seatIn(r, s);
  if (o.bots === true) {
    fillBots(r);
    begin(r);
  }
  return { pid: s.pid, token: s.token, code: r.code, seat };
}

export function join(o: { code?: unknown; name?: unknown; av?: unknown }): Joined {
  const code = typeof o.code === 'string' ? o.code.trim() : '';
  const r = rooms.get(code);
  if (!r) return { error: 'Bunday xona topilmadi' };
  if (r.phase !== 'lobby') return { error: "Bu xonada o'yin allaqachon boshlangan" };
  if (!r.seats.includes(null)) return { error: "Xona to'la (4/4)" };
  const s = human(o.name, o.av);
  const seat = seatIn(r, s);
  push(r);
  return { pid: s.pid, token: s.token, code: r.code, seat };
}

/** Tezkor o'yin: ochiq xonaga qo'shiladi yoki yangisini ochadi; 20 soniyada bo'sh joylarga botlar. */
export function quick(o: { name?: unknown; av?: unknown }): Joined {
  let r = [...rooms.values()].find((x) => x.open && x.phase === 'lobby' && x.seats.includes(null));
  if (!r) {
    r = makeRoom(true);
    const room = r;
    room.startAt = Date.now() + QUICK_WAIT_MS;
    room.timer = setTimeout(() => {
      room.timer = null;
      if (room.phase !== 'lobby' || !rooms.has(room.code)) return;
      fillBots(room);
      begin(room);
    }, QUICK_WAIT_MS);
    room.timer.unref?.();
  }
  const s = human(o.name, o.av);
  const seat = seatIn(r, s);
  if (!r.seats.includes(null)) {
    clearTimer(r);
    begin(r);
  } else push(r);
  return { pid: s.pid, token: s.token, code: r.code, seat };
}

function auth(pid: unknown, token: unknown): { r: Room; s: Seat; i: number } | null {
  if (typeof pid !== 'string' || typeof token !== 'string') return null;
  const code = byPid.get(pid);
  const r = code ? rooms.get(code) : undefined;
  if (!r) return null;
  const i = r.seats.findIndex((s) => s?.pid === pid);
  const s = r.seats[i];
  if (!s || s.token !== token || s.left) return null;
  return { r, s, i };
}

/** Odam o'zi harakat qildi — bot nazorati olib tashlanadi. */
function wake(s: Seat) {
  s.auto = false;
  s.misses = 0;
}

export function doRoll(pid: unknown, token: unknown): boolean {
  const a = auth(pid, token);
  if (!a || a.r.phase !== 'play' || !a.r.game || a.r.game.turn !== a.i || a.r.game.phase !== 'roll') return false;
  wake(a.s);
  return apply(a.r, roll(a.r.game, randomInt(1, 7)));
}

export function doMove(pid: unknown, token: unknown, tok: unknown): boolean {
  const a = auth(pid, token);
  if (!a || a.r.phase !== 'play' || !a.r.game || a.r.game.turn !== a.i || typeof tok !== 'number') return false;
  if (!legalMoves(a.r.game).includes(tok)) return false;
  wake(a.s);
  return apply(a.r, move(a.r.game, tok));
}

export function addBot(pid: unknown, token: unknown): boolean {
  const a = auth(pid, token);
  if (!a || a.r.phase !== 'lobby' || a.r.host !== a.i || !a.r.seats.includes(null)) return false;
  seatIn(a.r, botSeat(a.r));
  push(a.r);
  return true;
}

export function kickBot(pid: unknown, token: unknown, seat: unknown): boolean {
  const a = auth(pid, token);
  if (!a || a.r.phase !== 'lobby' || a.r.host !== a.i || typeof seat !== 'number') return false;
  const s = a.r.seats[seat];
  if (!s?.bot) return false;
  byPid.delete(s.pid);
  a.r.seats[seat] = null;
  push(a.r);
  return true;
}

export function start(pid: unknown, token: unknown): boolean | string {
  const a = auth(pid, token);
  if (!a || a.r.phase !== 'lobby' || a.r.host !== a.i) return false;
  if (a.r.seats.filter(Boolean).length < 2) return "Kamida 2 o'yinchi kerak — do'stingizni chaqiring yoki bot qo'shing";
  clearTimer(a.r);
  begin(a.r);
  return true;
}

/** Revansh: o'sha xona, o'sha o'yinchilar (chiqib ketganlar o'rni bo'shaydi). */
export function rematch(pid: unknown, token: unknown): boolean {
  const a = auth(pid, token);
  if (!a || a.r.phase !== 'done' || a.r.host !== a.i) return false;
  a.r.seats = a.r.seats.map((s) => {
    if (s && s.left) byPid.delete(s.pid);
    return s && !s.left ? { ...s, auto: s.bot, misses: 0 } : null;
  });
  a.r.phase = 'lobby';
  a.r.game = null;
  a.r.ev = null;
  push(a.r);
  return true;
}

export function react(pid: unknown, token: unknown, e: unknown): boolean {
  const a = auth(pid, token);
  if (!a || typeof e !== 'number' || !REACTIONS[e]) return false;
  const now = Date.now();
  if (now - (a.r.react && a.r.react.seat === a.i ? a.r.react.n : 0) < 1200) return false;
  a.r.react = { seat: a.i, e: REACTIONS[e], n: now };
  push(a.r);
  return true;
}

function vacate(r: Room, i: number) {
  const s = r.seats[i];
  if (!s) return;
  if (r.phase === 'lobby') {
    byPid.delete(s.pid);
    r.seats[i] = null;
  } else {
    s.left = true;
    s.auto = true;
    try { s.stream?.end(); } catch { /* yopilgan */ }
    s.stream = null;
  }
  if (humans(r).length === 0) return drop(r);
  if (r.host === i) r.host = r.seats.findIndex((x) => !!x && !x.bot && !x.left);
  if (r.phase === 'play' && r.game?.turn === i) schedule(r);
  push(r);
}

export function leave(pid: unknown, token: unknown): boolean {
  const a = auth(pid, token);
  if (!a) return false;
  vacate(a.r, a.i);
  return true;
}

export function stream(pid: unknown, token: unknown, res: ServerResponse, headers: Record<string, string>): boolean {
  const a = auth(pid, token);
  if (!a) return false;
  const { r, s } = a;
  res.writeHead(200, { ...headers, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', connection: 'keep-alive' });
  res.write('retry: 1500\n\n');
  try { s.stream?.end(); } catch { /* eski ulanish */ }
  s.stream = res;
  s.goneAt = null;
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch { /* yopildi */ } }, 15_000);
  ping.unref?.();
  res.on('close', () => {
    clearInterval(ping);
    if (s.stream !== res) return;
    s.stream = null;
    s.goneAt = Date.now();
    push(r);
  });
  push(r);
  return true;
}

/** Har 5 soniyada: uzilganlar o'rniga bot, eski xonalarni tozalash. */
function sweep(now = Date.now()) {
  for (const r of [...rooms.values()]) {
    if (now - r.touched > IDLE_MS) {
      drop(r);
      continue;
    }
    r.seats.forEach((s, i) => {
      if (!s || s.bot || s.left || s.stream || s.goneAt === null) return;
      if (now - s.goneAt < OFFLINE_MS) return;
      if (r.phase === 'lobby') vacate(r, i);
      else if (!s.auto) {
        s.auto = true;
        if (r.game?.turn === i) schedule(r);
        push(r);
      }
    });
    if (rooms.has(r.code) && r.phase !== 'lobby' && humans(r).every((s) => !s.stream && s.goneAt !== null && now - s.goneAt > 5 * 60_000)) drop(r);
  }
}
const sweeper = setInterval(() => sweep(), 5000);
sweeper.unref?.();

/** Testlar uchun. */
export function _reset() {
  for (const r of [...rooms.values()]) drop(r);
}
export const _room = (code: string) => rooms.get(code);
export const _sweep = sweep;
export const SEAT_COUNT = SEATS;
