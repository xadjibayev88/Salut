import { afterEach, describe, expect, it } from 'vitest';
import { BASE, botPick, cellOf, FINISH, legalMoves, move, newGame, roll, type LudoState } from '../src/shared/ludo.ts';
import * as ludo from './ludo.ts';

const all = [true, true, true, true];
const withTokens = (st: LudoState, seat: number, toks: number[]): LudoState => ({ ...st, tokens: st.tokens.map((r, i) => (i === seat ? [...toks] : r)) });

describe('ludo rules', () => {
  it('leaves base only with a six, and a six gives another turn', () => {
    const g = newGame(all);
    const r1 = roll(g, 3)!;
    expect(r1.ev.kind).toBe('pass');
    expect(r1.state.turn).toBe(1);
    const r2 = roll(g, 6)!;
    expect(r2.ev.kind).toBe('roll');
    expect(legalMoves(r2.state)).toEqual([0, 1, 2, 3]);
    const m = move(r2.state, 0)!;
    expect(m.state.tokens[0][0]).toBe(0);
    expect(m.ev.extra).toBe(true);
    expect(m.state.turn).toBe(0);
  });

  it('three sixes in a row burn the turn', () => {
    let g = withTokens(newGame(all), 0, [5, BASE, BASE, BASE]);
    g = move(roll(g, 6)!.state, 0)!.state;
    g = move(roll(g, 6)!.state, 0)!.state;
    const third = roll(g, 6)!;
    expect(third.ev).toMatchObject({ kind: 'pass', reason: 'three-sixes' });
    expect(third.state.turn).toBe(1);
  });

  it('captures on a normal cell, not on a safe cell', () => {
    // Seat 0 at progress 2 (cell 2), seat 1 token at its progress 44 → cell (44+13)%52 = 5.
    let g = withTokens(newGame(all), 0, [2, BASE, BASE, BASE]);
    g = withTokens(g, 1, [44, BASE, BASE, BASE]);
    const m = move(roll(g, 3)!.state, 0)!;
    expect(m.ev.captured).toEqual([{ seat: 1, tok: 0, from: 44 }]);
    expect(m.state.tokens[1][0]).toBe(BASE);
    expect(m.ev.extra).toBe(true);
    // Cell 8 is a star: seat 1 at progress 47 → cell 8.
    let h = withTokens(newGame(all), 0, [5, BASE, BASE, BASE]);
    h = withTokens(h, 1, [47, BASE, BASE, BASE]);
    expect(cellOf(1, 47)).toBe(8);
    const s = move(roll(h, 3)!.state, 0)!;
    expect(s.ev.captured).toEqual([]);
    expect(s.state.tokens[1][0]).toBe(47);
  });

  it('needs the exact number to reach home', () => {
    const g = withTokens(newGame(all), 0, [53, FINISH, FINISH, FINISH]);
    expect(roll(g, 5)!.ev.kind).toBe('pass');
    const m = move(roll(g, 3)!.state, 0)!;
    expect(m.state.places).toEqual([0]);
    expect(m.state.turn).toBe(1);
  });

  it('two-player game ends when one finishes', () => {
    const g = withTokens(newGame([true, false, true, false]), 0, [55, FINISH, FINISH, FINISH]);
    const m = move(roll(g, 1)!.state, 0)!;
    expect(m.state.phase).toBe('done');
    expect(m.state.places).toEqual([0, 2]);
  });

  it('bots finish a full four-player game', () => {
    let g = newGame(all);
    let rnd = 7;
    for (let i = 0; i < 20000 && g.phase !== 'done'; i++) {
      rnd = (rnd * 1103515245 + 12345) % 2 ** 31;
      if (g.phase === 'roll') g = roll(g, 1 + ((rnd >> 16) % 6))!.state;
      else g = move(g, botPick(g))!.state;
    }
    expect(g.phase).toBe('done');
    expect([...g.places].sort()).toEqual([0, 1, 2, 3]);
  });

  it('bot prefers a capture', () => {
    let g = withTokens(newGame(all), 0, [2, 20, BASE, BASE]);
    g = withTokens(g, 1, [44, BASE, BASE, BASE]);
    expect(botPick(roll(g, 3)!.state)).toBe(0);
  });
});

describe('ludo rooms', () => {
  afterEach(() => ludo._reset());

  it('create, join, add bot and start', () => {
    const host = ludo.create({ name: 'Ali' });
    if ('error' in host) throw new Error();
    const guest = ludo.join({ code: host.code, name: 'Vali' });
    if ('error' in guest) throw new Error();
    expect(guest.seat).toBe(1);
    expect(ludo.start(guest.pid, guest.token)).toBe(false);
    expect(ludo.addBot(host.pid, host.token)).toBe(true);
    expect(ludo.start(host.pid, host.token)).toBe(true);
    const r = ludo._room(host.code)!;
    expect(r.phase).toBe('play');
    expect(r.game!.active).toEqual([true, true, true, false]);
    expect('error' in ludo.join({ code: host.code })).toBe(true);
  });

  it('only the player whose turn it is can roll', () => {
    const host = ludo.create({ name: 'Ali' });
    if ('error' in host) throw new Error();
    const guest = ludo.join({ code: host.code, name: 'Vali' });
    if ('error' in guest) throw new Error();
    ludo.start(host.pid, host.token);
    const r = ludo._room(host.code)!;
    r.game!.turn = 0;
    const [mine, other] = [host, guest];
    expect(ludo.doRoll(other.pid, other.token)).toBe(false);
    expect(ludo.doRoll(mine.pid, mine.token)).toBe(true);
  });

  it('a lone player cannot start, and leaving the lobby frees the seat', () => {
    const host = ludo.create({ name: 'Ali' });
    if ('error' in host) throw new Error();
    expect(typeof ludo.start(host.pid, host.token)).toBe('string');
    const guest = ludo.join({ code: host.code });
    if ('error' in guest) throw new Error();
    expect(ludo.leave(guest.pid, guest.token)).toBe(true);
    expect(ludo._room(host.code)!.seats[1]).toBeNull();
    expect(ludo.leave(host.pid, host.token)).toBe(true);
    expect(ludo._room(host.code)).toBeUndefined();
  });

  it('bots mode starts immediately with three bots', () => {
    const me = ludo.create({ name: 'Ali', bots: true });
    if ('error' in me) throw new Error();
    const r = ludo._room(me.code)!;
    expect(r.phase).toBe('play');
    expect(r.seats.filter((s) => s?.bot).length).toBe(3);
  });

  it('quick match puts players in the same open room', () => {
    const a = ludo.quick({ name: 'A' });
    const b = ludo.quick({ name: 'B' });
    if ('error' in a || 'error' in b) throw new Error();
    expect(a.code).toBe(b.code);
    const c = ludo.quick({ name: 'C' });
    const d = ludo.quick({ name: 'D' });
    if ('error' in c || 'error' in d) throw new Error();
    expect(ludo._room(a.code)!.phase).toBe('play');
  });
});
