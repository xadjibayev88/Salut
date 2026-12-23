import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { backupDue, backupPassword, inspect, seal, sendBackup, unseal } from './backup.ts';
import { db, resetDbForTests } from './db.ts';
import { register } from './accounts.ts';

const PASS = 'sinov-paroli-1234567890';
const dir = mkdtempSync(join(tmpdir(), 'vlbk-test-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
beforeEach(() => resetDbForTests());

function user(name: string, xp: number) {
  const r = register(`${name}@t.uz`, '12345678', name);
  if (!r.ok) throw new Error('reg');
  db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?)').run(r.user.id, JSON.stringify({ xp }), 1);
}

describe('kunlik zaxira', () => {
  it('fayl bo\'laklanadi, ochiq matn chiqmaydi va buyruq bilan to\'liq tiklanadi', async () => {
    user('aziza', 120);
    user('bek', 90);
    const files: { name: string; data: Buffer; caption: string }[] = [];
    const r = await sendBackup('2026-12-22', PASS, async (name, data, caption) => void files.push({ name, data: Buffer.from(data), caption }), 1500);
    expect(r.parts).toBeGreaterThan(1);
    expect(files.map((f) => f.name)[0]).toBe('voila-2026-12-22.vlbk.01');
    const all = Buffer.concat(files.map((f) => f.data));
    expect(all.includes('aziza@t.uz')).toBe(false);
    expect(all.includes('SQLite format')).toBe(false);
    expect(files.some((f) => f.caption.includes(PASS))).toBe(false);

    const paths = files.map((f) => (writeFileSync(join(dir, f.name), f.data), join(dir, f.name)));
    const out = join(dir, 'tiklangan.db');
    const run = (pass: string) => execFileSync(process.execPath, ['server/restore-backup.ts', out, ...paths.slice().reverse()], { env: { ...process.env, BACKUP_PASSWORD: pass }, stdio: 'pipe' }).toString();
    expect(() => run('boshqa-parol-1234567890')).toThrow();
    expect(run(PASS)).toContain('2 foydalanuvchi · 2 progress');
    expect(inspect(out)).toEqual({ users: 2, progress: 2 });
    expect(() => run(PASS)).toThrow(); // mavjud fayl ustidan yozilmaydi
  }, 20_000);

  it('buzilgan yoki begona fayl ochilmaydi', async () => {
    const s = await seal(Buffer.from('salom'), PASS);
    expect((await unseal(s, PASS)).toString()).toBe('salom');
    s[s.length - 1] ^= 1;
    await expect(unseal(s, PASS)).rejects.toThrow();
    await expect(unseal(Buffer.alloc(200), PASS)).rejects.toThrow('zaxira fayli emas');
  });

  it('kuniga bir marta, 03:00 dan keyin; yuborish xato bersa belgilanmaydi', async () => {
    const at = (h: string) => Date.parse(`2026-12-22T${h}:00+05:00`);
    expect(backupDue(at('02:59'))).toBeNull();
    expect(backupDue(at('03:00'))).toBe('2026-12-22');
    await expect(sendBackup('2026-12-22', PASS, async () => { throw new Error('tarmoq'); })).rejects.toThrow('tarmoq');
    expect(backupDue(at('03:10'))).toBe('2026-12-22');
    await sendBackup('2026-12-22', PASS, async () => {});
    expect(backupDue(at('23:00'))).toBeNull();
    expect(backupDue(Date.parse('2026-12-23T03:00:00+05:00'))).toBe('2026-12-23');
  });

  it('parol yo\'q yoki qisqa bo\'lsa zaxira o\'chiq', () => {
    delete process.env.BACKUP_PASSWORD;
    expect(backupPassword()).toBeNull();
    process.env.BACKUP_PASSWORD = 'qisqa';
    expect(backupPassword()).toBeNull();
    process.env.BACKUP_PASSWORD = PASS;
    expect(backupPassword()).toBe(PASS);
  });
});
