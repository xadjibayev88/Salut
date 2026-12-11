import { generateKeyPairSync, sign } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';

process.env.SALUT_DB = ':memory:';
const { db } = await import('./db.ts');
const { collectStats, dashSigOk } = await import('./stats.ts');

const keys = generateKeyPairSync('ed25519');
const pub = (keys.publicKey.export({ format: 'der', type: 'spki' }) as Buffer).subarray(12).toString('base64');
const header = (ts: number, path = '/api/stats/peer') => `${ts}.${sign(null, Buffer.from(`${ts}:${path}`), keys.privateKey).toString('base64')}`;

describe('dashSigOk', () => {
  it('accepts a fresh signature for the same path', () => {
    const now = Date.now();
    expect(dashSigOk(header(now), '/api/stats/peer', now, pub)).toBe(true);
  });
  it('rejects old, wrong-path, malformed and default-key signatures', () => {
    const now = Date.now();
    expect(dashSigOk(header(now - 5 * 60_000), '/api/stats/peer', now, pub)).toBe(false);
    expect(dashSigOk(header(now, '/api/other'), '/api/stats/peer', now, pub)).toBe(false);
    expect(dashSigOk('nope', '/api/stats/peer', now, pub)).toBe(false);
    expect(dashSigOk(undefined, '/api/stats/peer', now, pub)).toBe(false);
    expect(dashSigOk(header(now), '/api/stats/peer', now)).toBe(false);
  });
});

describe('collectStats dashboard extras', () => {
  beforeEach(() => {
    db().exec('DELETE FROM identities; DELETE FROM progress; DELETE FROM users;');
  });
  it('splits users by sign-up method and fills 14-day series', () => {
    const now = Date.now();
    const add = db().prepare('INSERT INTO users (id, email, name, password_hash, google_sub, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    add.run('g1', 'a@x.uz', 'Ali Valiyev', null, 'sub1', now);
    add.run('e1', 'b@x.uz', 'Bek', 'hash', null, now - 3 * 86_400_000);
    add.run('t1', null, 'Tolib', null, null, now - 20 * 86_400_000);
    db().prepare('INSERT INTO identities (provider, subject, user_id) VALUES (?, ?, ?)').run('telegram', '42', 't1');
    db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?)').run('g1', '{}', now);
    const s = collectStats(now);
    expect(s.providers).toEqual({ google: 1, email: 1, telegram: 1 });
    expect(s.providers7d).toEqual({ google: 1, email: 1 });
    expect(s.signups14).toHaveLength(14);
    expect(s.signups14.at(-1)).toBe(1);
    expect(s.visitors14).toHaveLength(14);
    expect(s.learners).toBe(1);
    expect(s.active7d).toBe(1);
    expect(s.recent[0]).toEqual({ name: 'Ali', provider: 'google', at: now });
    expect(JSON.stringify(s.recent)).not.toContain('@');
  });
});
